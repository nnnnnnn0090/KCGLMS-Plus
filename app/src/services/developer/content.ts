/**
 * 開発者からのお知らせとアンケートの JSON を取得して、形を整える。
 */

import { APP_LANGUAGES, type AppLanguage } from '../../domain/i18n/languages';
import {
  DEVELOPER_NOTICE_JSON_URL,
  DEVELOPER_SURVEY_JSON_URL,
  DEVELOPER_SURVEY_RESPONSE_URL,
} from '../../contract/origins';
import { buildClientTelemetryHeaders } from '../extension/client-identity';
import { isPortalDistributionBuild } from '../../contract/distribution-build';

/** お知らせ 1 件の、言語ごとの表示内容 */
export interface DeveloperNoticeI18n {
  /** 言語 → 件名と本文（その言語の文がなければ日本語の欄の文） */
  byLang: Record<AppLanguage, { title: string; message: string }>;
  /** 文が用意されている言語（日本語の欄があれば先頭） */
  langOptions: AppLanguage[];
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

/**
 * お知らせの本文を読むキー。日本語は `title` / `message`（古い形の `message_ja` も読む）、
 * ほかの言語は `title_<id>` / `message_<id>`。
 */
function rawTitle(json: Record<string, unknown>, id: AppLanguage): string {
  return id === 'ja' ? '' : str(json[`title_${id}`]);
}

function rawMessage(json: Record<string, unknown>, id: AppLanguage): string {
  if (id === 'ja') return str(json.message) || str(json.message_ja);
  return str(json[`message_${id}`]);
}

/** お知らせを表示する言語。表示言語の文がなければ、日本語、英語、最初にある言語の順に選ぶ */
export function preferredNoticeLang(
  preferred: AppLanguage,
  notice: DeveloperNoticeI18n | null,
): AppLanguage {
  if (!notice?.langOptions.length) return preferred;
  if (notice.langOptions.includes(preferred)) return preferred;
  if (notice.langOptions.includes('ja')) return 'ja';
  if (notice.langOptions.includes('en')) return 'en';
  return notice.langOptions[0] ?? preferred;
}

/** リロードのたびに最新を取る（ブラウザ・CDN キャッシュを避ける） */
export async function fetchDeveloperNoticeJson(): Promise<Response> {
  const url = new URL(DEVELOPER_NOTICE_JSON_URL);
  url.searchParams.set('_', String(Date.now()));

  if (!isPortalDistributionBuild()) {
    url.searchParams.set('contentOnly', '1');
    return fetch(url.toString(), { method: 'GET', cache: 'no-store' });
  }

  return fetch(url.toString(), {
    method: 'GET',
    cache: 'no-store',
    headers: await buildClientTelemetryHeaders('GET', '/notice_md.json'),
  });
}

function hasRawNoticeText(json: Record<string, unknown>, id: AppLanguage): boolean {
  return !!(rawTitle(json, id) || rawMessage(json, id));
}

/**
 * お知らせ JSON を言語ごとの表示内容にする。日本語がなければ、最初にある言語を日本語欄の代わりに使う。
 * どの言語にも文がなければ null（お知らせなし）。
 */
export function parseDeveloperNoticeJson(
  json: Record<string, unknown>,
): DeveloperNoticeI18n | null {
  const secondary = APP_LANGUAGES.filter((id) => id !== 'ja' && hasRawNoticeText(json, id));
  const ownTitle = str(json.title);
  const ownMessage = rawMessage(json, 'ja');
  const fallback = !ownTitle && !ownMessage ? secondary[0] : undefined;
  const titleJa = fallback ? rawTitle(json, fallback) : ownTitle;
  const messageJa = fallback ? rawMessage(json, fallback) : ownMessage;
  const hasJa = titleJa.length > 0 || messageJa.length > 0;
  if (!hasJa && secondary.length === 0) return null;

  const byLang = {} as Record<AppLanguage, { title: string; message: string }>;
  for (const id of APP_LANGUAGES) {
    byLang[id] =
      id === 'ja'
        ? { title: titleJa, message: messageJa }
        : { title: rawTitle(json, id) || titleJa, message: rawMessage(json, id) || messageJa };
  }
  const langOptions: AppLanguage[] = hasJa ? ['ja', ...secondary] : [...secondary];
  return { byLang, langOptions };
}

/**
 * 表示しているお知らせの内容を表す短いキー。利用者が折りたたんだときのキーと比べ、
 * 内容が変わっていたらまた開いて表示する（同期されるので、本文ではなくハッシュにする）。
 */
export function developerNoticeContentKey(entry: { title: string; message: string }): string {
  const text = `${entry.title}\n${entry.message}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${(hash >>> 0).toString(36)}.${text.length.toString(36)}`;
}

// ─── Survey ───────────────────────────────────────────────────────────────

/** アンケートの質問の形式 */
export type DeveloperSurveyQuestionType = 'singleChoice' | 'multiChoice' | 'text' | 'textarea';

/** 選択肢 1 つ */
export interface DeveloperSurveyOption {
  id: string;
  label: string;
}

/** 質問 1 つ */
export interface DeveloperSurveyQuestion {
  id: string;
  type: DeveloperSurveyQuestionType;
  label: string;
  required: boolean;
  maxLength: number;
  options: DeveloperSurveyOption[];
}

/** アンケート 1 つ（表示言語の文にしたもの） */
export interface DeveloperSurvey {
  id: string;
  revision: string;
  title: string;
  description: string;
  questions: DeveloperSurveyQuestion[];
}

/** 回答（質問の id → 入力した文か、選んだ選択肢の id） */
export type DeveloperSurveyAnswers = Record<string, string | string[]>;

type SurveyRaw = Record<string, unknown>;

const LANG_SUFFIX: Record<AppLanguage, string | null> = {
  ja: null,
  en: 'en',
  zh: 'zh',
  zh_TW: 'zh_TW',
  ko: 'ko',
  vi: 'vi',
  ne: 'ne',
  id: 'id',
  th: 'th',
};

const QUESTION_TYPES = new Set<DeveloperSurveyQuestionType>([
  'singleChoice',
  'multiChoice',
  'text',
  'textarea',
]);

function bool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function num(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function localized(raw: SurveyRaw, base: string, language: AppLanguage): string {
  const suffix = LANG_SUFFIX[language];
  if (suffix) {
    const exact = str(raw[`${base}_${suffix}`]);
    if (exact) return exact;
  }
  return str(raw[base]) || str(raw[`${base}_ja`]) || str(raw[`${base}_en`]);
}

function normalizeOptions(raw: unknown, language: AppLanguage): DeveloperSurveyOption[] {
  if (!Array.isArray(raw)) return [];
  const out: DeveloperSurveyOption[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as SurveyRaw;
    const id = str(obj.id);
    const label = localized(obj, 'label', language);
    if (!id || !label) continue;
    out.push({ id, label });
  }
  return out;
}

function isChoiceQuestion(type: DeveloperSurveyQuestionType): boolean {
  return type === 'singleChoice' || type === 'multiChoice';
}

/** 設問として使えないもの（種類が不明、文がない、選択肢のない選択式）は null */
function normalizeQuestion(item: unknown, language: AppLanguage): DeveloperSurveyQuestion | null {
  if (!item || typeof item !== 'object') return null;
  const q = item as SurveyRaw;
  const id = str(q.id);
  const type = str(q.type) as DeveloperSurveyQuestionType;
  const label = localized(q, 'label', language);
  if (!id || !QUESTION_TYPES.has(type) || !label) return null;
  const options = normalizeOptions(q.options, language);
  if (isChoiceQuestion(type) && options.length === 0) return null;
  return {
    id,
    type,
    label,
    required: bool(q.required),
    maxLength: num(q.maxLength, type === 'textarea' ? 1000 : 160),
    options,
  };
}

/** アンケートの JSON を表示言語の形にする。受け付けていない・質問がない・形が違うときは null */
export function normalizeDeveloperSurvey(
  raw: unknown,
  language: AppLanguage,
): DeveloperSurvey | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as SurveyRaw;
  if (!bool(obj.enabled)) return null;

  const id = str(obj.id);
  const revision = str(obj.revision);
  const title = localized(obj, 'title', language);
  const description = localized(obj, 'description', language);
  if (!id || !revision || !title || !Array.isArray(obj.questions)) return null;

  const questions = obj.questions
    .map((item) => normalizeQuestion(item, language))
    .filter((q): q is DeveloperSurveyQuestion => q !== null);
  if (questions.length === 0) return null;

  return { id, revision, title, description, questions };
}

/** アンケートの id と版（回答済みかどうかの記録に使う） */
export function developerSurveyKey(survey: DeveloperSurvey): string {
  return `${survey.id}:${survey.revision}`;
}

/** いまのアンケートを取りに行く（キャッシュは使わない） */
export async function fetchDeveloperSurveyJson(): Promise<Response> {
  const headers = await buildClientTelemetryHeaders('GET', '/survey.json');
  headers['Content-Type'] = 'application/json';
  return fetch(`${DEVELOPER_SURVEY_JSON_URL}?_=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
    headers,
  });
}

/** 回答を送る */
export async function submitDeveloperSurveyResponse(
  surveyId: string,
  revision: string,
  answers: DeveloperSurveyAnswers,
): Promise<Response> {
  const headers = await buildClientTelemetryHeaders('POST', '/survey-response');
  headers['Content-Type'] = 'application/json';
  return fetch(`${DEVELOPER_SURVEY_RESPONSE_URL}?_=${Date.now()}`, {
    method: 'POST',
    cache: 'no-store',
    headers,
    body: JSON.stringify({ surveyId, revision, answers }),
  });
}
