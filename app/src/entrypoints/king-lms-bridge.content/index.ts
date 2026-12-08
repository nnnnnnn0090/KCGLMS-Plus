/**
 * King LMS で `document_start` に読み込む content script。
 * 同じタブの `king-lms-hooks`（MAIN ワールド）が `postMessage` で送る取り込み結果を受けて保存し、
 * 手動の同期の途中ならオーバーレイを出してポータルへ戻す。
 * 自動更新のために background が裏で開いたタブでは、保存して background へ知らせるだけにする。
 */

import { KING_LMS_ORIGIN } from '../../contract/origins';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';
import { isLoginRedirectPage, isSamlLoginPage } from './bridge-urls';
import { cancelPendingForLoginRedirect, maybeShowOverlayFromStorage } from './bridge-storage-sync';
import { installMessageListener } from './bridge-message-listener';
import { detectAutoSyncTab, initAutoSyncPage } from './bridge-auto-sync';

export default defineContentScript({
  matches: [`${KING_LMS_ORIGIN}/*`],
  runAt: 'document_start',

  main() {
    startExtensionOperationalWatch();
    if (isExtensionBlocked()) return;
    scheduleInit();
    installMessageListener();
  },
});

function scheduleInit(): void {
  async function run(): Promise<void> {
    if (isSamlLoginPage()) return;
    // 自動更新用に裏で開いたタブでは、手動の同期の続き（オーバーレイ・ポータルへの戻り）を扱わない
    if (await detectAutoSyncTab()) {
      initAutoSyncPage();
      return;
    }
    if (isLoginRedirectPage()) {
      void cancelPendingForLoginRedirect();
      return;
    }
    void maybeShowOverlayFromStorage();
  }
  if (document.body) void run();
  else document.addEventListener('DOMContentLoaded', () => void run(), { once: true });
}
