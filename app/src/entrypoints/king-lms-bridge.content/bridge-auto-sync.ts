/**
 * 自動更新のために background が裏で開いた King LMS のタブでの処理。
 * このタブでは手動の同期のオーバーレイもポータルへの戻りも出さず、
 * 取り込んだ内容を保存して background へ知らせる。
 */

import { KING_LMS_AUTO_SYNC, KING_LMS_HOOK } from '../../contract/messages';
import { SK } from '../../contract/storage-keys';
import {
  KING_LMS_AUTO_SYNC_STEP_MS,
  parseKingLmsAutoSyncRun,
  type KingLmsAutoSyncStep,
} from '../../domain/king-lms/auto-sync';
import storage from '../../services/storage';
import { sendRuntimeMessage } from '../../platform/messaging/runtime';
import type { PageMessage } from '../../platform/messaging/types';
import { isAssignmentSyncPage, isLoginRedirectPage, isMessagesSyncPage } from './bridge-urls';

let autoSyncTab: Promise<boolean> | null = null;
let stepTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * このタブが自動更新用かを確かめる（1 回だけ問い合わせる）。
 * 自動更新が動いていないときは background を起こさずに false を返す。
 */
export function detectAutoSyncTab(): Promise<boolean> {
  autoSyncTab ??= (async () => {
    const data = await storage.get(SK.kingLmsAutoSyncRun);
    if (!parseKingLmsAutoSyncRun(data[SK.kingLmsAutoSyncRun])) return false;
    const response = await sendRuntimeMessage({ type: KING_LMS_AUTO_SYNC.whoami }, 3000);
    return (
      typeof response === 'object' &&
      response !== null &&
      (response as { auto?: unknown }).auto === true
    );
  })().catch(() => false);
  return autoSyncTab;
}

function clearStepTimer(): void {
  if (stepTimer != null) {
    clearTimeout(stepTimer);
    stepTimer = null;
  }
}

function notifyStepDone(step: KingLmsAutoSyncStep): void {
  clearStepTimer();
  void sendRuntimeMessage({ type: KING_LMS_AUTO_SYNC.stepDone, step });
}

function notifyAbort(): void {
  clearStepTimer();
  void sendRuntimeMessage({ type: KING_LMS_AUTO_SYNC.abort });
}

/**
 * ページを開いたときの処理。ログインが必要なら止め、取り込むページなら上限の時間を数え始める
 * （King LMS から応答がなくても、時間がたったら次の段階へ進める）。
 */
export function initAutoSyncPage(): void {
  if (isLoginRedirectPage()) {
    notifyAbort();
    return;
  }
  const step: KingLmsAutoSyncStep | null = isAssignmentSyncPage()
    ? 'assignments'
    : isMessagesSyncPage()
      ? 'messages'
      : null;
  if (step === null) return;
  clearStepTimer();
  stepTimer = setTimeout(() => {
    stepTimer = null;
    notifyStepDone(step);
  }, KING_LMS_AUTO_SYNC_STEP_MS);
}

/** hooks から届いた内容を保存し、段階が終わったら background へ知らせる */
export async function handleAutoSyncHookMessage(msg: PageMessage): Promise<void> {
  if (msg.type === KING_LMS_HOOK.syncAbortType) {
    notifyAbort();
    return;
  }

  if (msg.type === KING_LMS_HOOK.assignmentDuePostType) {
    // 読み取れなかったときと「変化なし」のときは、保存済みの課題を残す
    if (msg.captureState !== 'error' && msg.assignmentSyncNoOp !== true) {
      const capturedAt = typeof msg.capturedAt === 'number' ? msg.capturedAt : Date.now();
      await storage.set({ [SK.kingLmsAssignmentDue]: { items: msg.items, capturedAt } });
    }
    notifyStepDone('assignments');
    return;
  }

  if (msg.type === KING_LMS_HOOK.messagesPostType) {
    if (msg.captureState !== 'error') {
      const capturedAt = typeof msg.capturedAt === 'number' ? msg.capturedAt : Date.now();
      await storage.set({ [SK.kingLmsMessages]: { items: msg.items, capturedAt } });
    }
    notifyStepDone('messages');
    return;
  }

  if (msg.type === KING_LMS_HOOK.coursesPostType) {
    await storage.set({ [SK.kingLmsCourses]: msg.courses });
  }
}
