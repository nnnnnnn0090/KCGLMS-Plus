/**
 * King LMS のメッセージを集める（King LMS のページの MAIN ワールドで動く）。
 * ページと同じログイン状態で King LMS の API を読むだけで、ほかへは送らない。
 */

import { KING_LMS_ORIGIN } from '../../contract/origins';
import {
  KING_LMS_ME_PATH,
  KING_LMS_MESSAGES_PAGE_LIMIT,
  KING_LMS_MESSAGES_STORE_MAX,
  KING_LMS_MESSAGES_SUMMARY_PATH,
  KING_LMS_THREAD_PAGE_LIMIT,
  kingLmsThreadMessages,
  parseKingLmsMessageSummary,
  parseKingLmsThreadMessagesPage,
  parseKingLmsThreads,
  parseKingLmsUserId,
  sortKingLmsMessages,
  threadHasMoreMessages,
  type KingLmsMessage,
  type KingLmsMessageCourse,
} from '../../domain/king-lms/messages';

/** コース一覧を読むページ数の上限（25 件 × 20 = 500 コース） */
const MAX_SUMMARY_PAGES = 20;
/** スレッドを同時に問い合わせるコース数 */
const CONVERSATION_CONCURRENCY = 4;
/** 1 つのスレッドで読むページ数の上限（50 件 × 10 = 500 件） */
const MAX_THREAD_PAGES = 10;

/** 取り込み中の表示に使う進み具合 */
export type KingLmsMessagesProgress =
  { step: 'courses' } | { step: 'messages'; done: number; total: number };

async function readJson(fetchFn: typeof fetch, url: string): Promise<unknown> {
  const response = await fetchFn(url, { credentials: 'include', cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** メッセージ機能のあるコースを全部読む。読めなかったときは null */
async function collectCourses(fetchFn: typeof fetch): Promise<KingLmsMessageCourse[] | null> {
  const courses: KingLmsMessageCourse[] = [];
  const seen = new Set<string>();
  for (let page = 0; page < MAX_SUMMARY_PAGES; page++) {
    const offset = page * KING_LMS_MESSAGES_PAGE_LIMIT;
    const url = `${KING_LMS_ORIGIN}${KING_LMS_MESSAGES_SUMMARY_PATH}?limit=${KING_LMS_MESSAGES_PAGE_LIMIT}&offset=${offset}`;
    let parsed: ReturnType<typeof parseKingLmsMessageSummary>;
    try {
      parsed = parseKingLmsMessageSummary(await readJson(fetchFn, url));
    } catch {
      return null;
    }
    if (!parsed) return null;
    for (const course of parsed.courses) {
      if (seen.has(course.courseId)) continue;
      seen.add(course.courseId);
      courses.push(course);
    }
    if (parsed.received < KING_LMS_MESSAGES_PAGE_LIMIT) break;
  }
  return courses;
}

/** 自分の利用者 ID。読めなかったときは空（自分の送信を見分けないだけで、取り込みは続ける） */
async function readMyUserId(fetchFn: typeof fetch): Promise<string> {
  try {
    return parseKingLmsUserId(await readJson(fetchFn, `${KING_LMS_ORIGIN}${KING_LMS_ME_PATH}`));
  } catch {
    return '';
  }
}

function conversationsUrl(courseId: string): string {
  return `${KING_LMS_ORIGIN}/learn/api/v1/courses/${encodeURIComponent(courseId)}/conversations?limit=${KING_LMS_MESSAGES_PAGE_LIMIT}&offset=0`;
}

function threadMessagesUrl(courseId: string, conversationId: string, offset: number): string {
  return `${KING_LMS_ORIGIN}/learn/api/v1/courses/${encodeURIComponent(courseId)}/conversations/${encodeURIComponent(conversationId)}/messages?limit=${KING_LMS_THREAD_PAGE_LIMIT}&offset=${offset}`;
}

/** スレッドの中のメッセージを全部読む。1 件も読めなかったときは null */
async function readThreadMessages(
  fetchFn: typeof fetch,
  courseId: string,
  conversationId: string,
): Promise<unknown[] | null> {
  const messages: unknown[] = [];
  for (let page = 0; page < MAX_THREAD_PAGES; page++) {
    const url = threadMessagesUrl(courseId, conversationId, page * KING_LMS_THREAD_PAGE_LIMIT);
    let parsed: ReturnType<typeof parseKingLmsThreadMessagesPage>;
    try {
      parsed = parseKingLmsThreadMessagesPage(await readJson(fetchFn, url));
    } catch {
      parsed = null;
    }
    if (!parsed) return messages.length > 0 ? messages : null;
    messages.push(...parsed.messages);
    if (!parsed.hasMore || parsed.messages.length === 0) break;
  }
  return messages;
}

/**
 * コースのメッセージを 1 件ずつ集める。スレッドの一覧には最新の 1 件しか入っていないので、
 * ほかにもあるスレッドは開いて読む（読めなかったスレッドは最新の 1 件だけにする）。
 * 一覧を読めなかったときは null。
 */
async function collectCourseMessages(
  fetchFn: typeof fetch,
  course: KingLmsMessageCourse,
  myUserId: string,
): Promise<KingLmsMessage[] | null> {
  const threads = parseKingLmsThreads(await readJson(fetchFn, conversationsUrl(course.courseId)));
  if (!threads) return null;
  const out: KingLmsMessage[] = [];
  for (const thread of threads) {
    const messages = threadHasMoreMessages(thread)
      ? ((await readThreadMessages(fetchFn, course.courseId, thread.conversationId)) ??
        thread.messages)
      : thread.messages;
    out.push(...kingLmsThreadMessages(thread, messages, course, myUserId));
  }
  return out;
}

/**
 * 全コースのメッセージを集めて、新しい順に返す。
 * コース一覧を読めなかったとき、またはどのコースのメッセージも読めなかったときは null。
 */
export async function collectKingLmsMessages(
  fetchFn: typeof fetch,
  onProgress?: (progress: KingLmsMessagesProgress) => void,
  concurrency = CONVERSATION_CONCURRENCY,
): Promise<KingLmsMessage[] | null> {
  onProgress?.({ step: 'courses' });
  const courses = await collectCourses(fetchFn);
  if (!courses) return null;
  const myUserId = await readMyUserId(fetchFn);

  const items: KingLmsMessage[] = [];
  let done = 0;
  let failed = 0;
  onProgress?.({ step: 'messages', done, total: courses.length });
  for (let i = 0; i < courses.length; i += concurrency) {
    const batch = courses.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (course) => {
        try {
          const parsed = await collectCourseMessages(fetchFn, course, myUserId);
          if (parsed) items.push(...parsed);
          else failed++;
        } catch {
          failed++;
        }
        onProgress?.({ step: 'messages', done: ++done, total: courses.length });
      }),
    );
  }

  if (courses.length > 0 && failed === courses.length) return null;
  return sortKingLmsMessages(items).slice(0, KING_LMS_MESSAGES_STORE_MAX);
}
