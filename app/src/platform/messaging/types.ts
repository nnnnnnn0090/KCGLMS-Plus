/**
 * 同じタブの中で、ページ（MAIN ワールド）と拡張（ISOLATED ワールド）のあいだに流す postMessage の形。
 *
 * ページの JavaScript も同じ window に postMessage できるので、受け取る側は必ず {@link
 * isPageMessage} で確かめてから使う。
 */

import type { DueItem } from '../../domain/calendar/types';
import type { KingLmsMessage } from '../../domain/king-lms/messages';
import { FETCH_HOOK, KING_LMS_HOOK, MSG } from '../../contract/messages';

/** fetch フック → オーバーレイ（捕捉データ） */
type CapturedPortalMessage = {
  type: (typeof MSG)[keyof typeof MSG];
  source: typeof FETCH_HOOK.source;
  url: string;
  data: unknown;
};

/** オーバーレイ → フック（replay） */
type ReplayRequestMessage = {
  type: typeof FETCH_HOOK.replayRequest;
};

/** オーバーレイ → フック（pageFetch） */
type PageFetchRequestMessage = {
  type: typeof FETCH_HOOK.pageFetch;
  url: string;
};

/** オーバーレイ → フック（認証付き API） */
type PortalApiRequestMessage = {
  type: typeof FETCH_HOOK.portalApiRequest;
  id: string;
  method: 'GET' | 'POST';
  url: string;
  body?: string;
};

/** オーバーレイ → フック（multipart の API。返信の送信） */
type PortalApiMultipartRequestMessage = {
  type: typeof FETCH_HOOK.portalApiMultipartRequest;
  id: string;
  url: string;
  fields: ReadonlyArray<readonly [string, string | File]>;
};

/** オーバーレイ → フック（logoff） */
type LogoffTriggerMessage = {
  type: typeof FETCH_HOOK.logoffTrigger;
};

/** King LMS hooks → bridge（コース一覧） */
type KingLmsCoursesMessage = {
  type: typeof KING_LMS_HOOK.coursesPostType;
  source: typeof KING_LMS_HOOK.source;
  courses: Array<{ displayName: string | null; externalAccessUrl: string | null }>;
};

/** King LMS hooks → bridge（課題一覧） */
type KingLmsAssignmentDueMessage = {
  type: typeof KING_LMS_HOOK.assignmentDuePostType;
  source: typeof KING_LMS_HOOK.source;
  items: DueItem[];
  capturedAt: number;
  captureState?: 'error';
  assignmentSyncNoOp?: boolean;
};

/** King LMS hooks → bridge（課題取得の進み具合。取得中オーバーレイの段階表示に使う） */
type KingLmsAssignmentProgressMessage = {
  type: typeof KING_LMS_HOOK.assignmentProgressType;
  source: typeof KING_LMS_HOOK.source;
  step: 'calendar' | 'status';
  done?: number;
  total?: number;
};

/** King LMS hooks → bridge（メッセージ一覧。読み取れなかったときは captureState: 'error'） */
type KingLmsMessagesMessage = {
  type: typeof KING_LMS_HOOK.messagesPostType;
  source: typeof KING_LMS_HOOK.source;
  items: KingLmsMessage[];
  capturedAt: number;
  captureState?: 'error';
};

/** King LMS hooks → bridge（メッセージ取得の進み具合。取得中オーバーレイの段階表示に使う） */
type KingLmsMessagesProgressMessage = {
  type: typeof KING_LMS_HOOK.messagesProgressType;
  source: typeof KING_LMS_HOOK.source;
  step: 'courses' | 'messages';
  done?: number;
  total?: number;
};

/** King LMS hooks → bridge（同期中断） */
type KingLmsSyncAbortMessage = {
  type: typeof KING_LMS_HOOK.syncAbortType;
  source: typeof KING_LMS_HOOK.source;
  reason?: string;
};

/** 拡張がやり取りするメッセージのすべて */
export type PageMessage =
  | CapturedPortalMessage
  | ReplayRequestMessage
  | PageFetchRequestMessage
  | PortalApiRequestMessage
  | PortalApiMultipartRequestMessage
  | LogoffTriggerMessage
  | KingLmsCoursesMessage
  | KingLmsAssignmentDueMessage
  | KingLmsAssignmentProgressMessage
  | KingLmsMessagesMessage
  | KingLmsMessagesProgressMessage
  | KingLmsSyncAbortMessage;

const MSG_TYPES = new Set<string>(Object.values(MSG));
const FETCH_TO_HOOK = new Set<string>([
  FETCH_HOOK.replayRequest,
  FETCH_HOOK.pageFetch,
  FETCH_HOOK.portalApiRequest,
  FETCH_HOOK.portalApiMultipartRequest,
  FETCH_HOOK.logoffTrigger,
]);
const KING_LMS_TYPES = new Set<string>([
  KING_LMS_HOOK.coursesPostType,
  KING_LMS_HOOK.assignmentDuePostType,
  KING_LMS_HOOK.assignmentProgressType,
  KING_LMS_HOOK.messagesPostType,
  KING_LMS_HOOK.messagesProgressType,
  KING_LMS_HOOK.syncAbortType,
]);

/** 拡張がやり取りするメッセージか（種別と、種別ごとの必須項目を確かめる） */
export function isPageMessage(data: unknown): data is PageMessage {
  if (!data || typeof data !== 'object') return false;
  const msg = data as Record<string, unknown>;
  const type = msg.type;
  if (typeof type !== 'string') return false;

  if (MSG_TYPES.has(type)) {
    return msg.source === FETCH_HOOK.source && typeof msg.url === 'string';
  }
  if (FETCH_TO_HOOK.has(type)) {
    if (type === FETCH_HOOK.pageFetch) return typeof msg.url === 'string';
    if (type === FETCH_HOOK.portalApiRequest) {
      return typeof msg.id === 'string' && typeof msg.url === 'string';
    }
    if (type === FETCH_HOOK.portalApiMultipartRequest) {
      return typeof msg.id === 'string' && typeof msg.url === 'string' && Array.isArray(msg.fields);
    }
    return true;
  }
  if (KING_LMS_TYPES.has(type)) return isKingLmsMessageBody(type, msg);
  return false;
}

function isKingLmsMessageBody(type: string, msg: Record<string, unknown>): boolean {
  if (msg.source !== KING_LMS_HOOK.source) return false;
  if (type === KING_LMS_HOOK.coursesPostType) return Array.isArray(msg.courses);
  if (type === KING_LMS_HOOK.assignmentDuePostType) return Array.isArray(msg.items);
  if (type === KING_LMS_HOOK.assignmentProgressType) {
    return msg.step === 'calendar' || msg.step === 'status';
  }
  if (type === KING_LMS_HOOK.messagesPostType) return Array.isArray(msg.items);
  if (type === KING_LMS_HOOK.messagesProgressType) {
    return msg.step === 'courses' || msg.step === 'messages';
  }
  return true;
}
