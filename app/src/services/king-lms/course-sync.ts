/** King LMS との同期の開始（戻り先の URL を保存して King LMS へ移動する） */

import { canonicalPortalHref } from '../../domain/portal/portal-location-url';
import { SK } from '../../contract/storage-keys';
import { KING_LMS_COURSE_SYNC_URL, KING_LMS_MESSAGES_SYNC_URL } from '../../contract/sync';
import storage from '../storage';

interface BeginKingLmsCourseListSyncOptions {
  /** 設定パネルから開始したとき true（成功時の案内トーストを出さない） */
  toastQuiet?: boolean;
}

/** コース一覧の同期を始める（戻り先を保存して King LMS へ移る） */
export async function beginKingLmsCourseListSync(
  options?: BeginKingLmsCourseListSyncOptions,
): Promise<void> {
  await storage.set({
    [SK.kingLmsSyncPending]: true,
    [SK.kingLmsSyncReturnUrl]: canonicalPortalHref(),
    [SK.kingLmsSyncAwaitCourse]: false,
    [SK.kingLmsCourseSyncToastQuiet]: Boolean(options?.toastQuiet),
  });
  window.location.href = KING_LMS_COURSE_SYNC_URL;
}

/** King LMS のメッセージを取り込みに行く。取り込み終わると、今のページへ戻ってくる */
export async function beginKingLmsMessagesSync(): Promise<void> {
  await storage.set({
    [SK.kingLmsMessagesSyncPending]: true,
    [SK.kingLmsMessagesSyncReturnUrl]: canonicalPortalHref(),
    [SK.kingLmsMessagesSyncAwaitPage]: false,
  });
  window.location.href = KING_LMS_MESSAGES_SYNC_URL;
}
