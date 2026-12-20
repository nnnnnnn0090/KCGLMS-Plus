/**
 * お知らせ（一覧・詳細・返信）の決まりごと。2026 年 12 月のポータル更新に合わせた形。
 *
 * - 一覧は「最新 n か月」（6 / 12）と絞り込みの種類で取る（`DeliveredNews/Month/{n}/{key}`）
 * - 重要度は `01` 通常 / `02` 重要 / `03` 緊急
 * - 期限付きのお知らせ、スター、返信がある
 */

import { PORTAL_PAGE_PATHS } from '../../contract/api-paths';
import { isRecord } from '../../lib/is-record';
import { isLostPropertyNews } from './news-classification';
import type { NewsListItem } from './types';

/** お知らせの詳細ページの URL */
export function newsDetailHref(id: string | number): string {
  return `${location.origin}${PORTAL_PAGE_PATHS.newsDetail}/${encodeURIComponent(String(id))}`;
}

// ─── 一覧の期間と絞り込み ─────────────────────────────────────────────────

/** ポータルの「最新 n ヵ月」で選べる月数 */
export const NEWS_MONTH_DURATIONS = [6, 12] as const;
export type NewsMonthDuration = (typeof NEWS_MONTH_DURATIONS)[number];
export const DEFAULT_NEWS_MONTH_DURATION: NewsMonthDuration = 6;

/** 一覧の種類（ポータルのタブ）。`Month/{n}/{key}` の key と同じ値 */
export type NewsListKey = 'all' | 'important' | 'deadline' | 'notnotice' | 'notice' | 'reply';

/** 一覧の取り方。サーバーで絞る種類と、スター・検索 */
export type NewsListQuery =
  | { kind: 'month'; months: NewsMonthDuration; key: NewsListKey }
  | { kind: 'favourites' }
  | { kind: 'date'; from: string; to: string; key: NewsListKey }
  | { kind: 'keyword'; keyword: string };

/** 月数として使える値か */
export function isNewsMonthDuration(value: unknown): value is NewsMonthDuration {
  return (NEWS_MONTH_DURATIONS as readonly unknown[]).includes(Number(value));
}

/** 同じ取り方か（古い応答を捨てるのに使う） */
export function sameNewsListQuery(a: NewsListQuery, b: NewsListQuery): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'month':
      return b.kind === 'month' && a.months === b.months && a.key === b.key;
    case 'favourites':
      return true;
    case 'date':
      return b.kind === 'date' && a.from === b.from && a.to === b.to && a.key === b.key;
    case 'keyword':
      return b.kind === 'keyword' && a.keyword === b.keyword;
  }
}

/**
 * `<input type="datetime-local">` の値（`2026-12-01T09:00`）を、ポータルの検索が受け取る
 * `2026/12/01 09:00` にする。読めない値は空文字。
 */
export function toPortalSearchDateTime(value: string): string {
  const m = String(value ?? '')
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return '';
  return `${m[1]}/${m[2]}/${m[3]} ${m[4] ?? '00'}:${m[5] ?? '00'}`;
}

// ─── 一覧の 1 行 ──────────────────────────────────────────────────────────

/** 重要度 */
export type NewsImportance = 'normal' | 'important' | 'urgent';

/** 重要度のコードを読む。知らないコードは通常扱い */
export function newsImportance(item: Pick<NewsListItem, 'importanceCd'>): NewsImportance {
  const cd = String(item.importanceCd ?? '').trim();
  if (cd === '03') return 'urgent';
  if (cd === '02') return 'important';
  return 'normal';
}

function flagOn(value: unknown): boolean {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

/** 未読か */
export function isNewsUnread(item: Pick<NewsListItem, 'readFlg'>): boolean {
  return String(item.readFlg ?? '') === '0';
}

/** スター付きか */
export function isNewsFavourite(item: Pick<NewsListItem, 'isFavourite'>): boolean {
  return flagOn(item.isFavourite);
}

/** 返信できるお知らせか */
export function isNewsReplyable(item: Pick<NewsListItem, 'replyFlg'>): boolean {
  return String(item.replyFlg ?? '') === '1';
}

/** 添付ファイルがあるか */
export function newsHasAttachment(item: Pick<NewsListItem, 'hasAttachment'>): boolean {
  return flagOn(item.hasAttachment);
}

/** 未読の返信があるか */
export function newsHasUnreadReply(item: Pick<NewsListItem, 'hasUnreadReply'>): boolean {
  return flagOn(item.hasUnreadReply);
}

const DEADLINE_ENDED = '【期限：終了】';

/** 期限の表示。期限のないお知らせは空文字 */
export function newsDeadlineLabel(item: Pick<NewsListItem, 'deadline'>): string {
  return String(item.deadline ?? '').trim();
}

/** 期限が過ぎたか */
export function isNewsDeadlineEnded(item: Pick<NewsListItem, 'deadline'>): boolean {
  return newsDeadlineLabel(item) === DEADLINE_ENDED;
}

/** カテゴリの文字色。CSS の色として安全なものだけ返す */
export function newsCategoryColor(item: Pick<NewsListItem, 'catFontColor'>): string | undefined {
  const c = String(item.catFontColor ?? '').trim();
  if (/^#[0-9a-f]{3,8}$/i.test(c)) return c;
  if (/^rgba?\(\s*[\d.\s,%]+\)$/i.test(c)) return c;
  return undefined;
}

/**
 * ポータルの「日本語 / English」形式の表示名から、表示言語に合う側を選ぶ。
 * 日本語の画面と、` / ` で区切られていない表示名はそのまま返す。
 */
export function localizedBilingualLabel(label: string, language: string): string {
  const parts = label.split(/\s+\/\s+/);
  if (parts.length !== 2) return label;
  const [ja, en] = parts as [string, string];
  return language === 'ja' ? ja.trim() : en.trim() || ja.trim();
}

/** スターの付け外しを、手元の一覧へ反映する */
export function withNewsFavourite<T extends NewsListItem>(
  items: readonly T[],
  id: string,
  favourite: boolean,
): T[] {
  return items.map((item) =>
    String(item.id ?? '') === id ? { ...item, isFavourite: favourite ? 1 : 0 } : item,
  );
}

// ─── 手元での絞り込み ─────────────────────────────────────────────────────

/** 一覧の手元での絞り込み条件（ポータルの「絞り込み条件」と同じ項目） */
export interface NewsLocalFilters {
  tab: 'general' | 'lostProperty';
  senders: ReadonlySet<string>;
  categories: ReadonlySet<string>;
  /** 重要度のコード（`01` / `02` / `03`） */
  importances: ReadonlySet<string>;
  unreadOnly: boolean;
  keyword: string;
}

function inSetOrAll(set: ReadonlySet<string>, value: unknown): boolean {
  return set.size === 0 || set.has(String(value ?? ''));
}

function matchesKeyword(i: NewsListItem, kw: string): boolean {
  if (!kw) return true;
  const fields = [i.title, i.sender, i.category, i.newsDate, i.deadline];
  return fields
    .map((v) => String(v ?? ''))
    .join(' ')
    .toLowerCase()
    .includes(kw);
}

/** 手元の条件で一覧を絞る */
export function filterNewsList<T extends NewsListItem>(
  items: readonly T[],
  f: NewsLocalFilters,
): T[] {
  const kw = f.keyword.trim().toLowerCase();
  const wantLost = f.tab === 'lostProperty';
  return items.filter(
    (i) =>
      wantLost === isLostPropertyNews(i) &&
      inSetOrAll(f.senders, i.sender) &&
      inSetOrAll(f.categories, i.categoryCd) &&
      inSetOrAll(f.importances, i.importanceCd) &&
      (!f.unreadOnly || isNewsUnread(i)) &&
      matchesKeyword(i, kw),
  );
}

/** 応答の配列から、お知らせとして読めるものだけを取り出す */
export function parseNewsListResponse(json: unknown): NewsListItem[] | null {
  if (!Array.isArray(json)) return null;
  return json.filter(isRecord) as NewsListItem[];
}

// ─── 詳細 ─────────────────────────────────────────────────────────────────

/** 添付ファイル 1 件 */
export interface NewsAttachment {
  fileId: string;
  filename: string;
}

/** お知らせへの返信 1 件 */
export interface NewsReplyMessage {
  /** 画面内の要素 id（ポータルが付ける） */
  id: string;
  replyId: string;
  sender: string;
  text: string;
  time: string;
  attachmentFiles: NewsAttachment[];
  /** 自分が送ったもの */
  self: boolean;
  deleted: boolean;
  unread: boolean;
  /** 自分の返信を削除できる */
  canDelete: boolean;
  /** 相手が「再度返信可」にしている */
  requestReply: boolean;
  /** 代理で送られたもの */
  narikawari: boolean;
}

function str(value: unknown): string {
  return value == null ? '' : String(value);
}

/** 添付ファイルの並びを読む */
export function parseNewsAttachments(raw: unknown): NewsAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: NewsAttachment[] = [];
  for (const f of raw) {
    if (typeof f === 'string') {
      const name = f.trim();
      if (name) out.push({ fileId: '', filename: name });
      continue;
    }
    if (!isRecord(f)) continue;
    const filename = str(f.filename ?? f.fileName ?? f.name).trim();
    if (!filename) continue;
    out.push({ fileId: str(f.fileId ?? f.id).trim(), filename });
  }
  return out;
}

/** 返信の並びを読む */
export function parseNewsReplyMessages(raw: unknown): NewsReplyMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((m) => ({
    id: str(m.id),
    replyId: str(m.replyId),
    sender: str(m.sender).trim(),
    text: str(m.text),
    time: str(m.time).trim(),
    attachmentFiles: parseNewsAttachments(m.attachmentFiles),
    self: Number(m.selfFlg) === 1,
    deleted: Number(m.deleteFlg) === 1,
    unread: str(m.readFlg) === '0',
    canDelete: Number(m.canDelete) === 1,
    requestReply: Number(m.requestReply) === 1,
    narikawari: Number(m.isNarikawari) === 1,
  }));
}

/**
 * 「最後の既読」の線を引く返信の replyId。ポータルと同じく、相手からの未読で
 * 削除されていない最初のものの前に引く。なければ空文字。
 */
export function firstUnreadReplyId(messages: readonly NewsReplyMessage[]): string {
  return messages.find((m) => !m.self && !m.deleted && m.unread)?.replyId ?? '';
}

/** お知らせ 1 件の詳細（`DeliveredNews/{id}`）。重要度は一覧にしかない */
export interface NewsDetail {
  id: string;
  title: string;
  newsDate: string;
  sender: string;
  category: string;
  /** 配信部署 */
  haishinBusho: string;
  /** 掲載期限（`2026-12-23 17:00`）。なければ空 */
  displayPeriod: string;
  displayPeriodExpired: boolean;
  deadline: string;
  /** 本文（テキスト） */
  naiyo: string;
  /** 本文（リッチテキストの HTML）。ないときは null */
  naiyoHtml: string | null;
  attachments: NewsAttachment[];
  favourite: boolean;
  deleted: boolean;
  /** 返信できるお知らせ */
  replyable: boolean;
  /** いま返信できるか */
  canReply: boolean;
  /** 返信できない理由（ポータルの文言） */
  replyUnavailableReason: string;
  /** 返信先の名前 */
  replyToNm: string;
  /** 返信の送り方（ポータルへそのまま送り返す） */
  replySendKubun: string;
  replies: NewsReplyMessage[];
}

/** 詳細の応答を読む。お知らせの形でなければ null */
export function parseNewsDetail(raw: unknown): NewsDetail | null {
  if (!isRecord(raw)) return null;
  const id = str(raw.id).trim();
  if (!id) return null;
  const naiyoHtml = raw.naiyoHtml == null ? null : str(raw.naiyoHtml);
  return {
    id,
    title: str(raw.title).trim(),
    newsDate: str(raw.newsDate).trim(),
    sender: str(raw.sender).trim(),
    category: str(raw.category).trim(),
    haishinBusho: str(raw.haishinBusho).trim(),
    displayPeriod: str(raw.displayPeriod).trim(),
    displayPeriodExpired: raw.displayPeriodExpired === true,
    deadline: str(raw.deadline).trim(),
    naiyo: str(raw.naiyo),
    naiyoHtml: naiyoHtml && naiyoHtml.trim() ? naiyoHtml : null,
    attachments: parseNewsAttachments(raw.attachmentFiles),
    favourite: flagOn(raw.isFavourite),
    deleted: Number(raw.newsDeleteFlg) === 1,
    replyable: str(raw.replyFlg) === '1',
    canReply: raw.canReply === true,
    replyUnavailableReason: str(raw.replyUnavailableReason).trim(),
    replyToNm: str(raw.replyToNm).trim(),
    replySendKubun: str(raw.replySendKubun ?? '0'),
    replies: parseNewsReplyMessages(raw.messageList),
  };
}

/** ポータルが返すメッセージ（`{ userMessage }`）を読む */
export function portalUserMessage(json: unknown): string {
  if (!isRecord(json)) return '';
  return str(json.userMessage ?? json.fullMessage).trim();
}

/** ファイル取得の応答（`{ id }`）から id を読む */
export function portalDownloadId(json: unknown): string {
  if (!isRecord(json)) return '';
  return str(json.id).trim();
}
