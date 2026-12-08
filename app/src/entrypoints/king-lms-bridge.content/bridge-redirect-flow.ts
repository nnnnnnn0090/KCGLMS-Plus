/**
 * King LMS で取り込みを待つ間の見張りと、終わったあとにポータルへ戻す処理。
 *
 * 取り込みには「コース一覧」「課題」「メッセージ」の 3 種類があり、それぞれが
 * 同期中の印と戻り先の URL をストレージに持つ。決まった時間がたっても終わらない
 * ときは、オーバーレイを外して「時間切れ」としてポータルへ戻す。
 */

import { canonicalPortalHref, isPortalHomePathname } from '../../domain/portal/portal-location-url';
import { SK } from '../../contract/storage-keys';
import { SYNC_HASH } from '../../contract/sync';
import { TIMING } from '../../contract/timing';
import storage from '../../services/storage';
import { buildRedirectUrl } from './bridge-urls';
import { removeSyncOverlay } from './bridge-overlay-ui';

/** 取り込みの種類 */
export type BridgeSyncKind = 'course' | 'assignment' | 'messages';

type SyncFlow = {
  /** 同期中の印 */
  pendingKey: string;
  /** 終わったあとに戻るポータルの URL */
  returnUrlKey: string;
  /** 時間切れで戻るときに付けるハッシュ */
  timeoutHash: string;
  /** 戻るときに、印と戻り先を消すのと一緒に書き込むもの */
  extraOnFinish: (returnUrl: string, hash: string) => Record<string, unknown>;
};

function isPortalHomeUrl(url: string): boolean {
  try {
    return isPortalHomePathname(new URL(url).pathname);
  } catch {
    return false;
  }
}

const FLOWS: Readonly<Record<BridgeSyncKind, SyncFlow>> = {
  course: {
    pendingKey: SK.kingLmsSyncPending,
    returnUrlKey: SK.kingLmsSyncReturnUrl,
    timeoutHash: SYNC_HASH.courseTimeout,
    extraOnFinish: () => ({ [SK.kingLmsSyncAwaitCourse]: false }),
  },
  assignment: {
    pendingKey: SK.kingLmsAssignmentSyncPending,
    returnUrlKey: SK.kingLmsAssignmentSyncReturnUrl,
    timeoutHash: SYNC_HASH.assignmentTimeout,
    // 取り込めたときだけ、ホームの課題の位置まで送る
    extraOnFinish: (url, hash) =>
      hash === SYNC_HASH.assignmentDone && isPortalHomeUrl(url)
        ? { [SK.portalScrollToAssignmentOnce]: true }
        : {},
  },
  messages: {
    pendingKey: SK.kingLmsMessagesSyncPending,
    returnUrlKey: SK.kingLmsMessagesSyncReturnUrl,
    timeoutHash: SYNC_HASH.messagesTimeout,
    // 更新ボタンはホームのメッセージのパネルにあるので、失敗したときもパネルの位置へ戻す
    extraOnFinish: (url) => (isPortalHomeUrl(url) ? { [SK.portalScrollToMessagesOnce]: true } : {}),
  },
};

const timers: Record<BridgeSyncKind, ReturnType<typeof setTimeout> | null> = {
  course: null,
  assignment: null,
  messages: null,
};

/** 見張りを止める */
export function clearSyncTimer(kind: BridgeSyncKind): void {
  const timer = timers[kind];
  if (timer == null) return;
  clearTimeout(timer);
  timers[kind] = null;
}

/** 3 種類すべての見張りを止める */
export function clearAllSyncTimers(): void {
  for (const kind of Object.keys(timers) as BridgeSyncKind[]) clearSyncTimer(kind);
}

/**
 * 見張りを始め直す。時間内に終わらず、まだ同期中の印が残っていれば、
 * オーバーレイを外して時間切れとしてポータルへ戻す。
 */
export function startSyncTimer(kind: BridgeSyncKind): void {
  clearSyncTimer(kind);
  timers[kind] = setTimeout(async () => {
    timers[kind] = null;
    const { pendingKey, timeoutHash } = FLOWS[kind];
    const data = await storage.get(pendingKey);
    if (!data[pendingKey]) return;
    removeSyncOverlay();
    await redirectAfterSync(kind, timeoutHash);
  }, TIMING.kingLmsSyncSafetyMs);
}

/**
 * 取り込みを終えてポータルへ戻す。結果は `hash` で伝える。
 * 同期中でないときや戻り先がないときは何もしない。
 */
export async function redirectAfterSync(kind: BridgeSyncKind, hash: string): Promise<void> {
  clearSyncTimer(kind);
  const flow = FLOWS[kind];
  const data = await storage.get([flow.pendingKey, flow.returnUrlKey]);
  if (!data[flow.pendingKey]) return;
  const url = String(data[flow.returnUrlKey] ?? '');
  if (!url) return;
  await storage.set({
    [flow.pendingKey]: false,
    [flow.returnUrlKey]: '',
    ...flow.extraOnFinish(url, hash),
  });
  window.location.href = buildRedirectUrl(canonicalPortalHref(url), hash);
}
