/**
 * 学生ポータルで `document_start` に読み込み、テーマの色と覆いを先に出しておく。
 * 元のページが一瞬見えてからオーバーレイに変わる、ちらつきを防ぐため。
 */

import { PORTAL_CONTENT_SCRIPT_MATCHES } from '../../contract/origins';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';
import { applyPortalEarlyBootCover } from '../../services/appearance/boot-cover';

export default defineContentScript({
  matches: [PORTAL_CONTENT_SCRIPT_MATCHES],
  runAt: 'document_start',

  main() {
    startExtensionOperationalWatch();
    if (isExtensionBlocked()) return;
    applyPortalEarlyBootCover();
  },
});
