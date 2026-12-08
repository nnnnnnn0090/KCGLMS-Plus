/**
 * King LMS の「メッセージ」の API の応答を、ポータルで出す形に直す（通信はしない）。
 *
 * - `/learn/api/v1/messages/summary` … メッセージ機能のあるコースの一覧（25 件ずつ）
 * - `/learn/api/v1/courses/{id}/conversations` … コースのスレッドと、
 *   その中の最新のメッセージ・件数
 * - `/learn/api/v1/courses/{id}/conversations/{id}/messages` …
 *   スレッドの中のメッセージ全部（ページごと）
 * - `/learn/api/v1/users/me` … 自分の利用者 ID（自分が送ったメッセージを見分けるのに使う）
 */

import { KING_LMS_ORIGIN } from '../../contract/origins';
import { isRecord } from '../../lib/is-record';

/** メッセージ機能のあるコースの一覧を返す API のパス */
export const KING_LMS_MESSAGES_SUMMARY_PATH = '/learn/api/v1/messages/summary';
/** 自分の利用者情報を返す API のパス */
export const KING_LMS_ME_PATH = '/learn/api/v1/users/me';
/** 1 回の問い合わせで取る件数（King LMS の画面と同じ） */
export const KING_LMS_MESSAGES_PAGE_LIMIT = 25;
/** スレッドの中のメッセージを 1 回で取る件数 */
export const KING_LMS_THREAD_PAGE_LIMIT = 50;
/** 保存するメッセージの上限（新しいものから） */
export const KING_LMS_MESSAGES_STORE_MAX = 200;
/** 本文を保存するときの最大文字数 */
export const KING_LMS_MESSAGE_TEXT_MAX = 4000;

/** メッセージを取りに行くコース */
export interface KingLmsMessageCourse {
  courseId: string;
  courseName: string;
  /** 組織（ホームルームなど）。King LMS 上のページの URL が授業と違う */
  isOrganization: boolean;
}

/** メッセージ 1 件 */
export interface KingLmsMessage {
  courseId: string;
  courseName: string;
  isOrganization: boolean;
  conversationId: string;
  messageId: string;
  senderName: string;
  /** ISO 8601 */
  postDate: string;
  /** 未読 */
  unread: boolean;
  /** 本文。HTML を取り除き、長すぎる分は切ってある */
  text: string;
  /** 自分が送ったメッセージ */
  fromMe: boolean;
}

/** storage に保存するメッセージの一式 */
export interface KingLmsMessagesPayload {
  items: KingLmsMessage[];
  /** 取得した時刻（Date.now() のミリ秒） */
  capturedAt: number;
}

function str(x: unknown): string {
  return typeof x === 'string' ? x.trim() : '';
}

/**
 * コース一覧の 1 ページを読む。形が違うときは null。
 * `received` はこのページに入っていた件数（次のページがあるかの判断に使う）。
 */
export function parseKingLmsMessageSummary(
  json: unknown,
): { courses: KingLmsMessageCourse[]; received: number } | null {
  if (!isRecord(json) || !Array.isArray(json.results)) return null;
  const courses: KingLmsMessageCourse[] = [];
  for (const row of json.results) {
    if (!isRecord(row)) continue;
    const courseId = str(row.courseId);
    if (!courseId) continue;
    // メッセージ機能が切られているコース・自分で非表示にしたコースは問い合わせない
    if (row.isCourseMessagesEnabled === false) continue;
    if (row.userHasHidden === true || row.isUserAvailable === false) continue;
    courses.push({
      courseId,
      courseName: str(row.courseName) || courseId,
      isOrganization: row.isOrganization === true,
    });
  }
  return { courses, received: json.results.length };
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntity(match: string, code: string): string {
  if (code[0] === '#') {
    const n =
      code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
  }
  return NAMED_ENTITIES[code.toLowerCase()] ?? match;
}

/** 本文の HTML を、改行を残したプレーンテキストにする */
export function kingLmsMessageHtmlToText(html: string): string {
  const text = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr|blockquote)\s*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '・')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity);
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * 本文の 1 行目を件名として切り出す（King LMS のメッセージには件名がない）。
 * `rest` は 2 行目以降で、前後の空行は除く。
 */
export function splitKingLmsMessageText(text: string): { title: string; rest: string } {
  const lines = text.split('\n');
  const first = lines.findIndex((line) => line.trim() !== '');
  if (first < 0) return { title: '', rest: '' };
  return {
    title: lines[first].trim(),
    rest: lines
      .slice(first + 1)
      .join('\n')
      .trim(),
  };
}

/**
 * 一覧に出すための短いコース名。全角英数を半角にし、末尾の【校舎】と曜日・時限（「水5」「火12木12」など）を省く。
 * 省くと何も残らないときは元の名前を返す。
 */
export function shortKingLmsCourseName(name: string): string {
  const normalized = name.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const short = normalized
    .replace(/\s*【[^】]*】(?:[\s・、,]*[月火水木金土日]\s*\d+)*\s*$/u, '')
    .trim();
  return short || normalized || name;
}

/** `/learn/api/v1/users/me` から自分の利用者 ID だけを取り出す。ほかの項目は使わない */
export function parseKingLmsUserId(json: unknown): string {
  return isRecord(json) ? str(json.id) : '';
}

function senderNameOf(sender: unknown): string {
  if (!isRecord(sender)) return '';
  return [str(sender.familyName), str(sender.givenName)].filter(Boolean).join(' ');
}

function textOf(body: unknown): string {
  if (!isRecord(body)) return '';
  const html = typeof body.rawText === 'string' ? body.rawText : str(body.displayText);
  const text = kingLmsMessageHtmlToText(html);
  return text.length > KING_LMS_MESSAGE_TEXT_MAX
    ? `${text.slice(0, KING_LMS_MESSAGE_TEXT_MAX)}…`
    : text;
}

function timeOf(iso: string): number {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
}

function isFromMe(message: Record<string, unknown>, myUserId: string): boolean {
  if (!myUserId) return false;
  const senderId = isRecord(message.sender) ? str(message.sender.id) : '';
  return senderId === myUserId || str(message.senderId) === myUserId;
}

/** コースのスレッド一覧のうち、使う部分 */
interface KingLmsThread {
  conversationId: string;
  /** スレッドの中のメッセージ数 */
  totalCount: number;
  unreadCount: number;
  /** 一覧に入っているメッセージ（ふつうは最新の 1 件だけ） */
  messages: unknown[];
  updatedDate: string;
}

/** コースのスレッド一覧を読む。形が違うときは null */
export function parseKingLmsThreads(json: unknown): KingLmsThread[] | null {
  if (!isRecord(json) || !Array.isArray(json.results)) return null;
  const out: KingLmsThread[] = [];
  for (const raw of json.results) {
    if (!isRecord(raw)) continue;
    const conversationId = str(raw.id);
    if (!conversationId) continue;
    const messages = Array.isArray(raw.messages) ? raw.messages : [];
    out.push({
      conversationId,
      totalCount: typeof raw.totalCount === 'number' ? raw.totalCount : messages.length,
      unreadCount: typeof raw.unreadCount === 'number' ? raw.unreadCount : 0,
      messages,
      updatedDate: str(raw.updatedDate),
    });
  }
  return out;
}

/** 一覧に入っていないメッセージがあり、スレッドを開いて読む必要がある */
export function threadHasMoreMessages(thread: KingLmsThread): boolean {
  return thread.totalCount > thread.messages.length;
}

/** スレッドの中のメッセージの 1 ページを読む。形が違うときは null */
export function parseKingLmsThreadMessagesPage(
  json: unknown,
): { messages: unknown[]; hasMore: boolean } | null {
  if (!isRecord(json) || !Array.isArray(json.results)) return null;
  const nextPage = isRecord(json.paging) ? str(json.paging.nextPage) : '';
  return { messages: json.results, hasMore: nextPage !== '' };
}

/**
 * スレッドのメッセージを、1 件ずつ表示する形にする。
 * スレッドに未読があるのに、どのメッセージにも未読の印がないとき（一覧の最新 1 件しか読めなかったなど）は、
 * いちばん新しいメッセージを未読にする。
 */
export function kingLmsThreadMessages(
  thread: KingLmsThread,
  messages: readonly unknown[],
  course: KingLmsMessageCourse,
  myUserId = '',
): KingLmsMessage[] {
  const out: KingLmsMessage[] = [];
  const seen = new Set<string>();
  for (const raw of messages) {
    if (!isRecord(raw)) continue;
    const messageId = str(raw.id);
    if (!messageId || seen.has(messageId)) continue;
    seen.add(messageId);
    out.push({
      courseId: course.courseId,
      courseName: course.courseName,
      isOrganization: course.isOrganization,
      conversationId: thread.conversationId,
      messageId,
      senderName: senderNameOf(raw.sender),
      postDate: str(raw.postDate) || thread.updatedDate,
      unread: raw.isRead === false,
      text: textOf(raw.body),
      fromMe: isFromMe(raw, myUserId),
    });
  }
  if (thread.unreadCount > 0 && !out.some((m) => m.unread)) {
    const latest = sortKingLmsMessages(out).find((m) => !m.fromMe);
    if (latest) latest.unread = true;
  }
  return out;
}

/** 新しい順に並べる */
export function sortKingLmsMessages(items: readonly KingLmsMessage[]): KingLmsMessage[] {
  return [...items].sort((a, b) => timeOf(b.postDate) - timeOf(a.postDate));
}

/** ホームに出すもの。自分が送ったメッセージは、読む必要がないので出さない */
export function receivedKingLmsMessages(items: readonly KingLmsMessage[]): KingLmsMessage[] {
  return items.filter((item) => !item.fromMe);
}

/** 未読の件数 */
export function countUnreadKingLmsMessages(items: readonly KingLmsMessage[]): number {
  return items.reduce((n, item) => (item.unread ? n + 1 : n), 0);
}

/** King LMS 上で、そのコースのメッセージを開く URL */
export function kingLmsMessagesPageUrl(courseId: string, isOrganization: boolean): string {
  const kind = isOrganization ? 'organizations' : 'courses';
  return `${KING_LMS_ORIGIN}/ultra/${kind}/${encodeURIComponent(courseId)}/messages`;
}

function parseStoredMessage(raw: unknown): KingLmsMessage | null {
  if (!isRecord(raw)) return null;
  const courseId = str(raw.courseId);
  const conversationId = str(raw.conversationId);
  if (!courseId || !conversationId) return null;
  return {
    courseId,
    courseName: str(raw.courseName) || courseId,
    isOrganization: raw.isOrganization === true,
    conversationId,
    messageId: str(raw.messageId),
    senderName: str(raw.senderName),
    postDate: str(raw.postDate),
    unread: raw.unread === true,
    text: typeof raw.text === 'string' ? raw.text : '',
    fromMe: raw.fromMe === true,
  };
}

/** 保存してある値を読む。形が違うときは undefined */
export function parseKingLmsMessagesPayload(raw: unknown): KingLmsMessagesPayload | undefined {
  if (!isRecord(raw) || !Array.isArray(raw.items)) return undefined;
  if (typeof raw.capturedAt !== 'number' || !Number.isFinite(raw.capturedAt)) return undefined;
  const items: KingLmsMessage[] = [];
  for (const entry of raw.items) {
    const item = parseStoredMessage(entry);
    if (item) items.push(item);
  }
  return { items: sortKingLmsMessages(items), capturedAt: raw.capturedAt };
}
