/**
 * King LMS のページ（MAIN ワールド）に入れる fetch / XHR のフック。
 *
 * ページ自身の通信の応答を覗いて、次のものを同じタブの `king-lms-bridge`（ISOLATED ワールド）へ
 * `window.postMessage` で渡す。
 *
 * - コース一覧（memberships API の応答）
 * - 課題の締切（calendarItems API の応答。カレンダーのページでは広い期間を自分でも取りに行く）
 * - 全コースのメッセージ（メッセージのページを開いたときに 1 回だけ集める）
 * - ログイン画面へ戻されたこと（同期を打ち切る合図）
 * - 開発者向けの API 応答の記録（{@link appendKingLmsApiCapture}）
 *
 * ページの通信そのものは変えない。応答は clone して読み、失敗しても握りつぶす。
 */

import { KING_LMS_HOOK } from '../../contract/messages';
import { KING_LMS_HOSTNAME, KING_LMS_ORIGIN } from '../../contract/origins';
import { TIMING } from '../../contract/timing';
import type { DueItem } from '../../domain/calendar/types';
import {
  isKingLmsCalendarItemsUrl,
  isKingLmsCalendarPage,
  isKingLmsMembershipsUrl,
  isKingLmsMessagesPage,
  KING_LMS_CALENDAR_ITEMS_PATH,
} from '../../domain/king-lms/api-urls';
import {
  assignmentSyncCalendarRange,
  calendarItemsToDueItems,
  mergeDueItems,
} from '../../domain/king-lms/calendar-due-items';
import { normalizeCalendarItemsResponse } from '../../domain/king-lms/calendar-response';
import { enrichDueItemsWithSubmissionStatus } from '../../domain/king-lms/gradebook-submission';
import { parseMembershipsResponse } from '../../domain/king-lms/memberships';
import type { KingLmsMessage } from '../../domain/king-lms/messages';
import { appendKingLmsApiCapture, isKingLmsApiUrl } from './api-capture';
import { collectKingLmsMessages, type KingLmsMessagesProgress } from './messages';

// ─── 状態 ─────────────────────────────────────────────────────────────────

/** 課題の締切を集めている途中の状態。カレンダーのページで始めるたびに作り直す */
interface AssignmentCollection {
  /** これまでに応答から拾った締切（重複はまとめて送るときに除く） */
  items: DueItem[];
  /** まとめて送るまでの待ちタイマー */
  flushTimer: ReturnType<typeof setTimeout> | null;
  /** 広い期間の calendarItems を自分で取りに行き始めたか */
  wideFetchStarted: boolean;
  /** その取得が（成否を問わず）終わったか */
  wideFetchSettled: boolean;
  /** その取得が失敗したか */
  wideFetchFailed: boolean;
  /** もう bridge へ送ったか（1 ページにつき 1 回だけ送る） */
  flushed: boolean;
}

function newAssignmentCollection(): AssignmentCollection {
  return {
    items: [],
    flushTimer: null,
    wideFetchStarted: false,
    wideFetchSettled: false,
    wideFetchFailed: false,
    flushed: false,
  };
}

let assignment = newAssignmentCollection();

/** フックを入れる前のページの fetch。提出状況の取得など、自分の通信はこれで行う */
let pageFetch: typeof fetch = (...args) => fetch(...args);

/** メッセージを集め始めたか（1 回のページ表示につき 1 回だけ） */
let messagesCollectionStarted = false;

function resetAssignmentCollection(): void {
  if (assignment.flushTimer != null) clearTimeout(assignment.flushTimer);
  assignment = newAssignmentCollection();
}

// ─── bridge への送信
// ──────────────────────────────────────────────────────

/** 同じタブの bridge へ 1 通送る。送れなくてもページの処理は止めない */
function postToBridge(type: string, payload: Record<string, unknown>): void {
  try {
    window.postMessage({ type, source: KING_LMS_HOOK.source, ...payload }, '*');
  } catch {
    // ページを閉じかけているときなど。取りこぼした分は次の同期で取り直す
  }
}

function postAssignmentDue(
  items: DueItem[],
  extra?: { captureState?: 'error'; assignmentSyncNoOp?: boolean },
): void {
  postToBridge(KING_LMS_HOOK.assignmentDuePostType, { items, capturedAt: Date.now(), ...extra });
}

/** 取得中オーバーレイの段階表示用。同期中でなければ bridge 側が無視する */
function postAssignmentProgress(step: 'calendar' | 'status', done?: number, total?: number): void {
  postToBridge(KING_LMS_HOOK.assignmentProgressType, { step, done, total });
}

function notifyAssignmentFailure(): void {
  postAssignmentDue([], { captureState: 'error' });
}

/** 広い期間の取得が終わったのに 1 件も拾えていなければ、失敗として知らせる */
function notifyFailureIfNothingCollected(): void {
  if (assignment.items.length === 0 && assignment.wideFetchSettled) notifyAssignmentFailure();
}

function postMessages(items: KingLmsMessage[], captureState?: 'error'): void {
  postToBridge(KING_LMS_HOOK.messagesPostType, {
    items,
    capturedAt: Date.now(),
    ...(captureState ? { captureState } : {}),
  });
}

/** 取得中オーバーレイの段階表示用。同期中でなければ bridge 側が無視する */
function postMessagesProgress(progress: KingLmsMessagesProgress): void {
  postToBridge(KING_LMS_HOOK.messagesProgressType, { ...progress });
}

// ─── 課題の締切 ───────────────────────────────────────────────────────────

/** calendarItems の応答 1 つを取り込み、少し待ってからまとめて送る */
function ingestCalendarItems(json: unknown): void {
  const rows = normalizeCalendarItemsResponse(json);
  if (rows === null) {
    notifyFailureIfNothingCollected();
    return;
  }
  const due = calendarItemsToDueItems(rows);
  if (due.length > 0) assignment.items.push(...due);
  scheduleAssignmentFlush();
}

/** 応答が続けて届くことがあるので、最後の応答から少し待ってから送る */
function scheduleAssignmentFlush(): void {
  if (assignment.flushed) return;
  if (assignment.flushTimer != null) clearTimeout(assignment.flushTimer);
  assignment.flushTimer = setTimeout(() => {
    assignment.flushTimer = null;
    void flushAssignmentDue();
  }, TIMING.kingLmsCalendarFlushDebounceMs);
}

/** 集めた締切に提出状況を付けて送る。広い期間の取得がまだなら、それを待つ */
async function flushAssignmentDue(): Promise<void> {
  if (assignment.flushed) return;
  if (isKingLmsCalendarPage() && assignment.wideFetchStarted && !assignment.wideFetchSettled) {
    scheduleAssignmentFlush();
    return;
  }

  const merged = mergeDueItems(assignment.items);
  assignment.flushed = true;
  if (merged.length === 0) {
    if (assignment.wideFetchFailed) notifyAssignmentFailure();
    else postAssignmentDue([], { assignmentSyncNoOp: true });
    return;
  }
  const enriched = await enrichDueItemsWithSubmissionStatus(
    merged,
    pageFetch,
    undefined,
    (done, total) => postAssignmentProgress('status', done, total),
  );
  postAssignmentDue(enriched);
}

/**
 * カレンダーのページでは、ページが表示している月だけでなく同期に使う期間全体を自分で取りに行く。
 * 1 回のページ表示につき 1 回だけ。
 */
function startWideCalendarFetch(): void {
  if (!isKingLmsCalendarPage() || assignment.wideFetchStarted) return;
  assignment.wideFetchStarted = true;
  postAssignmentProgress('calendar');
  const { since, until } = assignmentSyncCalendarRange();
  const url = `${KING_LMS_ORIGIN}${KING_LMS_CALENDAR_ITEMS_PATH}?since=${encodeURIComponent(since)}&until=${encodeURIComponent(until)}`;
  void pageFetch(url)
    .then((r) => {
      assignment.wideFetchSettled = true;
      if (!r.ok) {
        assignment.wideFetchFailed = true;
        return;
      }
      return r
        .json()
        .then(ingestCalendarItems)
        .catch(() => {
          assignment.wideFetchFailed = true;
        });
    })
    .catch(() => {
      assignment.wideFetchSettled = true;
      assignment.wideFetchFailed = true;
    });
}

// ─── コース一覧・メッセージ ─────────────────────────────────────────────────

function handleMemberships(json: unknown): void {
  const courses = parseMembershipsResponse(json);
  if (courses === null) return;
  postToBridge(KING_LMS_HOOK.coursesPostType, { courses });
}

/** メッセージのページを開いたら、全コースのメッセージを 1 回だけ集めて bridge へ渡す */
function startMessagesCollection(): void {
  if (!isKingLmsMessagesPage() || messagesCollectionStarted) return;
  messagesCollectionStarted = true;
  void collectKingLmsMessages(pageFetch, postMessagesProgress)
    .then((items) => (items ? postMessages(items) : postMessages([], 'error')))
    .catch(() => postMessages([], 'error'));
}

// ─── 応答の振り分け ───────────────────────────────────────────────────────

/** fetch の応答を、URL に応じて上の処理へ回す */
function hookFetchResponse(url: string, p: Promise<Response>): void {
  if (isKingLmsApiUrl(url)) {
    p.then((r) => {
      if (!r.ok) return;
      r.clone()
        .json()
        .then((j) => appendKingLmsApiCapture(url, j))
        .catch(() => {});
    }).catch(() => {});
  }
  if (isKingLmsMembershipsUrl(url)) {
    p.then((r) =>
      r
        .clone()
        .json()
        .then(handleMemberships)
        .catch(() => {}),
    ).catch(() => {});
  }
  if (isKingLmsCalendarItemsUrl(url)) {
    p.then((r) => {
      if (!r.ok) {
        notifyFailureIfNothingCollected();
        return;
      }
      r.clone().json().then(ingestCalendarItems).catch(notifyFailureIfNothingCollected);
    }).catch(notifyFailureIfNothingCollected);
  }
}

/** XHR の応答を、URL に応じて上の処理へ回す */
function hookXhrResponse(xhr: XMLHttpRequest, url: string): void {
  if (isKingLmsApiUrl(url)) {
    xhr.addEventListener('load', function () {
      try {
        if (this.status < 200 || this.status >= 300) return;
        appendKingLmsApiCapture(url, JSON.parse(this.responseText));
      } catch {
        // JSON でない応答は記録しない
      }
    });
  }
  if (isKingLmsMembershipsUrl(url)) {
    xhr.addEventListener('load', function () {
      try {
        handleMemberships(JSON.parse(this.responseText));
      } catch {
        // JSON でない応答は読まない
      }
    });
  }
  if (isKingLmsCalendarItemsUrl(url)) {
    xhr.addEventListener('load', function () {
      try {
        if (this.status < 200 || this.status >= 300) {
          notifyFailureIfNothingCollected();
          return;
        }
        ingestCalendarItems(JSON.parse(this.responseText));
      } catch {
        notifyFailureIfNothingCollected();
      }
    });
  }
}

// ─── ページ遷移 ───────────────────────────────────────────────────────────

/**
 * ログインが切れて King LMS のトップ（`/?new_loc=…`）へ戻されたら、同期を打ち切るよう知らせる。
 */
function notifyLoginRedirect(): void {
  try {
    if (location.hostname !== KING_LMS_HOSTNAME) return;
    const path = location.pathname ?? '';
    if (path !== '/' && path !== '') return;
    if (!new URLSearchParams(location.search).has('new_loc')) return;
  } catch {
    return;
  }
  postToBridge(KING_LMS_HOOK.syncAbortType, { reason: 'loginRedirect' });
}

/** King LMS は画面を history API で切り替えるので、切り替えのたびに取り込みを始め直す */
function patchHistory(methodName: 'pushState' | 'replaceState'): void {
  const orig = history[methodName];
  if (typeof orig !== 'function') return;
  history[methodName] = function () {
    const ret = orig.apply(this, arguments as unknown as Parameters<typeof orig>);
    notifyLoginRedirect();
    if (isKingLmsCalendarPage() && !assignment.wideFetchStarted) startWideCalendarFetch();
    startMessagesCollection();
    return ret;
  };
}

// ─── 入口 ─────────────────────────────────────────────────────────────────

/** fetch / XHR / history にフックを入れ、いまのページで必要な取り込みを始める。1 回だけ呼ぶ */
export function installKingLmsHook(): void {
  const origFetch = window.fetch.bind(window);
  pageFetch = origFetch;

  window.fetch = function (input, init) {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? String(input)
          : input instanceof Request
            ? input.url
            : '';

    const p = origFetch.apply(this, [input, init] as Parameters<typeof fetch>);
    hookFetchResponse(url, p);
    return p;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method: string, url: string | URL) {
    (this as XMLHttpRequest & { _kingLmsUrl?: string })._kingLmsUrl = String(url);
    return origOpen.apply(this, arguments as unknown as Parameters<typeof origOpen>);
  };

  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    const self = this as XMLHttpRequest & { _kingLmsUrl?: string };
    hookXhrResponse(self, String(self._kingLmsUrl ?? ''));
    return origSend.apply(this, arguments as unknown as Parameters<typeof origSend>);
  };

  if (isKingLmsCalendarPage()) {
    resetAssignmentCollection();
    startWideCalendarFetch();
  }
  startMessagesCollection();

  notifyLoginRedirect();
  patchHistory('pushState');
  patchHistory('replaceState');
  window.addEventListener('popstate', notifyLoginRedirect);
}
