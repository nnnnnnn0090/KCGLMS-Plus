/**
 * ポータルのページ（MAIN ワールドの `portal-hooks`）から届く通信の写しを受け取る受信箱。
 *
 * - {@link subscribePortalInbox}: 種類を指定して購読する。最初の購読者が付いたとき、
 *   それまでに捕まえた分の再送（replay）を頼む。
 * - ホームの受信箱: お知らせ・ショートカットなどをまとめた状態を持ち、
 *   `useSyncExternalStore` 用の subscribe / getSnapshot を出す。
 *
 * React の外に置き、どの画面からも同じ受信箱を共有する。
 */

import { FETCH_HOOK } from '../../contract/messages';
import { postReplayRequest } from '../../platform/messaging/page-bus';
import type { PortalCapturedMessage } from '../../domain/portal/types';
import {
  applyHomePortalMessage,
  type HomePortalInboxState,
} from '../../domain/portal/messages-home';

type PortalMessageHandler = (msg: PortalCapturedMessage) => void;

/** {@link subscribePortalInbox} の指定 */
export interface PortalInboxSubscriptionOptions {
  /** 指定時はこれらの type のみ handler を呼ぶ（例: 単一カレンダーパネル） */
  msgTypes?: readonly string[];
}

/** 同じオリジンから、`portal-hooks` の印（`source`）付きで届いたものか */
function isTrustedPortalMessage(e: MessageEvent): boolean {
  if (e.origin !== location.origin) return false;
  if (!e.data?.type) return false;
  if (e.data.type === FETCH_HOOK.replayRequest) return false;
  return e.data.source === FETCH_HOOK.source;
}

type Subscription = {
  handler: PortalMessageHandler;
  msgTypes?: readonly string[];
};

/** window の message を 1 回だけ購読したか */
let listenerInstalled = false;
const subscriptions = new Set<Subscription>();

/** 種類の指定に合う購読者へ配る */
function dispatchPortalMessage(msg: PortalCapturedMessage): void {
  for (const sub of subscriptions) {
    const types = sub.msgTypes;
    if (types && !types.includes(String(msg.type))) continue;
    sub.handler(msg);
  }
}

/** 信頼できる送り手からのメッセージだけを購読者へ配る listener を 1 回だけ付ける */
function ensurePortalInboxListener(): void {
  if (listenerInstalled) return;
  listenerInstalled = true;
  window.addEventListener('message', (e: MessageEvent) => {
    if (!isTrustedPortalMessage(e)) return;
    dispatchPortalMessage(e.data as PortalCapturedMessage);
  });
}

/** キャプチャ済みメッセージの再送を要求する */
export function requestPortalInboxReplay(): void {
  postReplayRequest();
}

/**
 * portal-hooks からのメッセージを購読する（React の外でも使える）。
 *
 * @returns 購読をやめる関数
 */
export function subscribePortalInbox(
  handler: PortalMessageHandler,
  options?: PortalInboxSubscriptionOptions,
): () => void {
  ensurePortalInboxListener();
  const sub: Subscription = { handler, msgTypes: options?.msgTypes };
  const wasEmpty = subscriptions.size === 0;
  subscriptions.add(sub);
  if (wasEmpty) requestPortalInboxReplay();
  return () => {
    subscriptions.delete(sub);
  };
}

// ─── ホーム受信箱（useSyncExternalStore） ─────────────────────────────────

const initialHomeInbox: HomePortalInboxState = {
  kinoData: null,
  kogiNews: [],
  newTopicsItems: [],
  linkItems: [],
  userLinkRecords: [],
};

let homeInboxState = initialHomeInbox;
const homeInboxListeners = new Set<() => void>();
let homeInboxSubscribed = false;

/** 1 通をホームの受信箱へ反映し、変わったときだけ購読者へ知らせる */
function applyToHomeInbox(msg: PortalCapturedMessage): void {
  const next = applyHomePortalMessage(homeInboxState, msg);
  if (next === homeInboxState) return;
  homeInboxState = next;
  for (const listener of homeInboxListeners) listener();
}

function ensureHomeInboxSubscription(): void {
  if (homeInboxSubscribed) return;
  homeInboxSubscribed = true;
  subscribePortalInbox(applyToHomeInbox);
}

/** ホームの受信箱の変更を購読する（`useSyncExternalStore` の subscribe） */
export function subscribeHomePortalInbox(onStoreChange: () => void): () => void {
  ensureHomeInboxSubscription();
  homeInboxListeners.add(onStoreChange);
  return () => {
    homeInboxListeners.delete(onStoreChange);
  };
}

/** ホームの受信箱のいまの状態（`useSyncExternalStore` の getSnapshot） */
export function getHomePortalInboxSnapshot(): HomePortalInboxState {
  return homeInboxState;
}

/** ページの通信を介さずにホームの受信箱へ反映する（ショートカットを取り直したときなど） */
export function pushHomePortalMessage(msg: PortalCapturedMessage): void {
  ensureHomeInboxSubscription();
  applyToHomeInbox(msg);
}
