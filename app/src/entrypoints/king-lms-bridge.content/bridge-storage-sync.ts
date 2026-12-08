/**
 * King LMS タブ（content script）で、課題・コース一覧の同期結果を拡張機能ストレージへ書き込みます。
 * `king-lms-hooks`（MAIN ワールド）からの `postMessage` は `bridge-message-listener` が受け取り、本モジュールが保存とポータルへのリダイレクトを担います。
 */

import { SK } from '../../contract/storage-keys';
import { SYNC_HASH } from '../../contract/sync';
import storage from '../../lib/storage';
import { isCoursePage, isLoginRedirectPage, isAssignmentSyncPage } from './bridge-urls';
import {
  SYNC_OVERLAY_THEME_KEYS,
  mountLoginHint,
  mountSyncOverlay,
  removeSyncOverlay,
  syncOverlayThemeFrom,
  updateSyncOverlayMessage,
} from './bridge-overlay-ui';
import { messagesForLanguage, normalizeLanguage } from '../../domain/i18n/messages';
import {
  clearAssignmentTimer,
  clearCourseTimer,
  redirectAfterAssignment,
  redirectAfterCourse,
  startAssignmentTimer,
  startCourseTimer,
} from './bridge-redirect-flow';

export async function maybeShowOverlayFromStorage(): Promise<void> {
  const data = await storage.get([
    SK.kingLmsSyncPending,
    SK.kingLmsAssignmentSyncPending,
    SK.kingLmsAssignmentSyncAwaitCalendar,
    SK.kingLmsAssignmentSyncReturnUrl,
    SK.language,
    ...SYNC_OVERLAY_THEME_KEYS,
  ]);
  const language = normalizeLanguage(data[SK.language]);
  const text = messagesForLanguage(language).sync;
  const theme = syncOverlayThemeFrom(data);
  const assignmentWaiting =
    !!data[SK.kingLmsAssignmentSyncPending] ||
    (!!data[SK.kingLmsAssignmentSyncAwaitCalendar] &&
      !!data[SK.kingLmsAssignmentSyncReturnUrl] &&
      isAssignmentSyncPage());
  if (assignmentWaiting) {
    mountSyncOverlay(language, text.assignmentFetching, theme);
    startAssignmentTimer();
  } else if (data[SK.kingLmsSyncPending]) {
    mountSyncOverlay(language, undefined, theme);
    startCourseTimer();
  }
}

/** hooks から届いた課題取得の進み具合を、表示中のオーバーレイへ反映する */
export async function showAssignmentProgress(
  step: 'calendar' | 'status',
  done?: number,
  total?: number,
): Promise<void> {
  const data = await storage.get(SK.language);
  const text = messagesForLanguage(normalizeLanguage(data[SK.language])).sync;
  if (step === 'calendar') {
    updateSyncOverlayMessage(text.assignmentStepCalendar);
  } else if (typeof done === 'number' && typeof total === 'number' && total > 0) {
    updateSyncOverlayMessage(text.assignmentStepStatus(Math.min(done, total), total));
  }
}

export async function cancelPendingForLoginRedirect(): Promise<void> {
  clearAssignmentTimer();
  clearCourseTimer();
  removeSyncOverlay();
  const data = await storage.get([
    SK.kingLmsSyncReturnUrl,
    SK.kingLmsAssignmentSyncReturnUrl,
    SK.language,
  ]);
  const language = normalizeLanguage(data[SK.language]);
  const hadCourseReturn =
    typeof data[SK.kingLmsSyncReturnUrl] === 'string' && !!data[SK.kingLmsSyncReturnUrl];
  const hadAssignmentReturn =
    typeof data[SK.kingLmsAssignmentSyncReturnUrl] === 'string' &&
    !!data[SK.kingLmsAssignmentSyncReturnUrl];
  await storage.set({
    [SK.kingLmsSyncPending]: false,
    [SK.kingLmsSyncAwaitCourse]: hadCourseReturn,
    [SK.kingLmsAssignmentSyncPending]: false,
    [SK.kingLmsAssignmentSyncAwaitCalendar]: hadAssignmentReturn,
  });
  if (hadCourseReturn || hadAssignmentReturn) {
    mountLoginHint(hadAssignmentReturn && !hadCourseReturn, language);
  }
}

export async function saveCourses(courses: unknown[]): Promise<void> {
  if (isLoginRedirectPage()) {
    await cancelPendingForLoginRedirect();
    return;
  }
  const data = await storage.get([
    SK.kingLmsSyncPending,
    SK.kingLmsSyncAwaitCourse,
    SK.kingLmsSyncReturnUrl,
    SK.language,
    ...SYNC_OVERLAY_THEME_KEYS,
  ]);
  const language = normalizeLanguage(data[SK.language]);
  let syncPending = !!data[SK.kingLmsSyncPending];
  const hadAwait = !!data[SK.kingLmsSyncAwaitCourse];
  // AwaitCourse フラグ（ログイン後に戻ったケース）でも同期を継続する
  if (!syncPending && hadAwait && data[SK.kingLmsSyncReturnUrl] && isCoursePage())
    syncPending = true;
  if (syncPending) mountSyncOverlay(language, undefined, syncOverlayThemeFrom(data));
  const toSet: Record<string, unknown> = { [SK.kingLmsCourses]: courses };
  if (hadAwait && isCoursePage()) {
    toSet[SK.kingLmsSyncAwaitCourse] = false;
    if (data[SK.kingLmsSyncReturnUrl]) {
      toSet[SK.kingLmsSyncPending] = true;
      syncPending = true;
    }
  } else if (syncPending && hadAwait) {
    toSet[SK.kingLmsSyncAwaitCourse] = false;
    toSet[SK.kingLmsSyncPending] = true;
  }
  await storage.set(toSet);
  if (syncPending) await redirectAfterCourse(SYNC_HASH.courseDone);
}

export type SaveAssignmentDueOpts = {
  /** 行はあるが締切行が 0 件: 既存の kingLmsAssignmentDue を壊さず、同期リダイレクトだけ行う */
  assignmentSyncNoOp?: boolean;
};

/**
 * ログイン直後の「カレンダーページ待ち」→ 課題同期の通常ペンディングへ寄せる。
 * saveAssignmentDue 成功・空スキップ・失敗の各経路で同じ形を使う。
 */
function patchAssignmentAwaitCalendarToPending(): Record<string, unknown> {
  return {
    [SK.kingLmsAssignmentSyncAwaitCalendar]: false,
    [SK.kingLmsAssignmentSyncPending]: true,
  };
}

/**
 * kingLmsAssignmentDue を更新せず、ストレージ上の課題一覧を保ったまま同期フローだけ完了する
 *（noOp / 空上書きスキップ時のリダイレクト用）
 */
async function completeAssignmentSyncKeepStoredDue(
  syncPending: boolean,
  hadAwait: boolean,
): Promise<void> {
  if (syncPending && hadAwait) {
    await storage.set(patchAssignmentAwaitCalendarToPending());
  }
  if (syncPending) await redirectAfterAssignment(SYNC_HASH.assignmentDone);
}

/**
 * 同期を待っている状態か。保存前のフラグが落ちていても、カレンダー待ちで戻り先があり
 * 課題ページにいるなら同期の途中とみなす。
 */
function isAssignmentSyncPending(data: Record<string, unknown>, hadAwait: boolean): boolean {
  if (data[SK.kingLmsAssignmentSyncPending]) return true;
  return hadAwait && !!data[SK.kingLmsAssignmentSyncReturnUrl] && isAssignmentSyncPage();
}

async function failAssignmentSync(syncPending: boolean, hadAwait: boolean): Promise<void> {
  if (!syncPending) return;
  if (hadAwait) await storage.set(patchAssignmentAwaitCalendarToPending());
  await redirectAfterAssignment(SYNC_HASH.assignmentError);
}

/**
 * 取得した課題一覧を保存し、同期の途中なら元のページへ戻す。
 * 一覧が空でも、hooks が「変化なし」と判断したとき（assignmentSyncNoOp）以外は空で上書きする。
 * 全部提出済みになったときに古い課題が残らないようにするため。
 */
export async function saveAssignmentDue(
  items: unknown[],
  capturedAt: number,
  captureState?: string,
  opts?: SaveAssignmentDueOpts,
): Promise<void> {
  const data = await storage.get([
    SK.kingLmsAssignmentSyncPending,
    SK.kingLmsAssignmentSyncAwaitCalendar,
    SK.kingLmsAssignmentSyncReturnUrl,
    SK.language,
    ...SYNC_OVERLAY_THEME_KEYS,
  ]);
  const language = normalizeLanguage(data[SK.language]);
  const hadAwait = !!data[SK.kingLmsAssignmentSyncAwaitCalendar];
  const syncPending = isAssignmentSyncPending(data, hadAwait);
  if (syncPending) {
    mountSyncOverlay(
      language,
      messagesForLanguage(language).sync.assignmentFetching,
      syncOverlayThemeFrom(data),
    );
  }

  if (captureState === 'error') {
    await failAssignmentSync(syncPending, hadAwait);
    return;
  }
  if (opts?.assignmentSyncNoOp) {
    await completeAssignmentSyncKeepStoredDue(syncPending, hadAwait);
    return;
  }

  const toSet: Record<string, unknown> = { [SK.kingLmsAssignmentDue]: { items, capturedAt } };
  if (syncPending && hadAwait) {
    Object.assign(toSet, patchAssignmentAwaitCalendarToPending());
  }
  await storage.set(toSet);
  if (syncPending) await redirectAfterAssignment(SYNC_HASH.assignmentDone);
}
