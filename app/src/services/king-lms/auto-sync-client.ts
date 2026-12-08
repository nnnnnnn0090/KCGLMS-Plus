/**
 * ポータルのページから、自動更新（裏のタブで King LMS から取り込む）を background に頼む。
 * 取り込む必要があるか（オンか・15 分たったか）は background が決める。
 */

import { KING_LMS_AUTO_SYNC } from '../../contract/messages';
import { sendRuntimeMessage } from '../../platform/messaging/runtime';

interface StartedResponse {
  started: true;
  runId: string;
  timeoutMs: number;
}

function isStarted(value: unknown): value is StartedResponse {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return v.started === true && typeof v.runId === 'string' && typeof v.timeoutMs === 'number';
}

/** background に自動更新を頼む。始まったときは、時間内に終わらなければ裏のタブを閉じるよう、あとで知らせる */
export async function requestKingLmsAutoSync(): Promise<void> {
  const response = await sendRuntimeMessage({ type: KING_LMS_AUTO_SYNC.start });
  if (!isStarted(response)) return;
  // 時間内に終わらなかったとき（ログイン画面で止まったなど）は、裏のタブを閉じてもらう
  window.setTimeout(() => {
    void sendRuntimeMessage({ type: KING_LMS_AUTO_SYNC.timeout, runId: response.runId });
  }, response.timeoutMs);
}
