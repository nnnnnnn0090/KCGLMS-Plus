/**
 * 同じタブの `king-lms-hooks`（MAIN ワールド）が `window.postMessage` で送ったものを受け取り、
 * 種類ごとに `bridge-storage-sync` の保存処理へ渡す。
 */

import { KING_LMS_HOOK } from '../../contract/messages';
import { listenMainMessages } from '../../platform/messaging/main-bus';
import type { PageMessage } from '../../platform/messaging/types';
import { detectAutoSyncTab, handleAutoSyncHookMessage } from './bridge-auto-sync';
import {
  cancelPendingForLoginRedirect,
  saveAssignmentDue,
  saveCourses,
  saveKingLmsMessages,
  showAssignmentProgress,
  showMessagesProgress,
} from './bridge-storage-sync';

/** hooks からの知らせを受け付け、種類ごとに保存とポータルへの戻りの処理へ渡す */
export function installMessageListener(): void {
  listenMainMessages(
    (msg) => {
      void detectAutoSyncTab().then((auto) =>
        auto ? handleAutoSyncHookMessage(msg) : handleSyncMessage(msg),
      );
    },
    { requireKingLmsOrigin: true },
  );
}

/** 手動の同期（ポータルから King LMS へ移ってきたとき）と、普通に King LMS を見ているときの処理 */
function handleSyncMessage(msg: PageMessage): void {
  if (msg.type === KING_LMS_HOOK.syncAbortType) {
    void cancelPendingForLoginRedirect();
    return;
  }

  if (msg.type === KING_LMS_HOOK.assignmentDuePostType) {
    if (msg.captureState === 'error') {
      void saveAssignmentDue([], Date.now(), 'error');
      return;
    }
    const capturedAt = typeof msg.capturedAt === 'number' ? msg.capturedAt : Date.now();
    void saveAssignmentDue(msg.items, capturedAt, undefined, {
      assignmentSyncNoOp: msg.assignmentSyncNoOp === true,
    });
    return;
  }

  if (msg.type === KING_LMS_HOOK.assignmentProgressType) {
    void showAssignmentProgress(msg.step, msg.done, msg.total);
    return;
  }

  if (msg.type === KING_LMS_HOOK.messagesPostType) {
    const capturedAt = typeof msg.capturedAt === 'number' ? msg.capturedAt : Date.now();
    void saveKingLmsMessages(msg.items, capturedAt, msg.captureState);
    return;
  }

  if (msg.type === KING_LMS_HOOK.messagesProgressType) {
    void showMessagesProgress(msg.step, msg.done, msg.total);
    return;
  }

  if (msg.type === KING_LMS_HOOK.coursesPostType) {
    void saveCourses(msg.courses);
  }
}
