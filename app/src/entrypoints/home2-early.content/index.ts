/**
 * Home2 の Web メールで `document_start` に読み込む。オーバーレイを使う設定のときだけ、
 * テーマの色と覆いを先に出しておく。
 */

import { HOME2_MAIL_CONTENT_SCRIPT_MATCHES } from '../../contract/origins';
import { applyHome2EarlyBootCover } from '../../services/home2/host';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';

export default defineContentScript({
  matches: [...HOME2_MAIL_CONTENT_SCRIPT_MATCHES],
  runAt: 'document_start',

  main() {
    startExtensionOperationalWatch();
    if (isExtensionBlocked()) return;
    void applyHome2EarlyBootCover();
  },
});
