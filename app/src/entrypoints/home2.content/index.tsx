/**
 * Home2 の Web メールで `document_end` に読み込み、対象の画面ならオーバーレイを載せる。
 * 対象外の画面や拡張がオフのときは、先に出した覆いを片付ける。
 */

import { HOME2_MAIL_CONTENT_SCRIPT_MATCHES } from '../../contract/origins';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';
import { matchHome2MailRoute } from '../../domain/home2/router';
import { teardownHome2Overlay } from '../../services/home2/host';
import { mountHome2MailOverlay } from './mount-home2-mail-overlay';

export default defineContentScript({
  matches: [...HOME2_MAIL_CONTENT_SCRIPT_MATCHES],
  runAt: 'document_end',

  main() {
    startExtensionOperationalWatch();
    if (isExtensionBlocked()) {
      teardownHome2Overlay();
      return;
    }

    const route = matchHome2MailRoute();
    if (!route) {
      teardownHome2Overlay();
      return;
    }

    void mountHome2MailOverlay(route);
  },
});
