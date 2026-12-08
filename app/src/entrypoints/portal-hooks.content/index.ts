/**
 * 学生ポータルで `document_start` に MAIN ワールドとして読み込む。
 * ページの `fetch` と XHR をのぞいて、オーバーレイに要る API の結果を `postMessage` で渡す。
 * あわせて、オーバーレイから頼まれた API の再取得とログアウトを、ページ側で代わりに行う。
 */

import { PORTAL_CONTENT_SCRIPT_MATCHES } from '../../contract/origins';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';
import { installFetchHook } from './portal-fetch-hook';
import { installLogoffBridge } from './portal-logoff-bridge';
import { installFetchBridge } from './portal-page-fetch-bridge';
import { installXhrHook } from './portal-xhr-hook';

export default defineContentScript({
  matches: [PORTAL_CONTENT_SCRIPT_MATCHES],
  runAt: 'document_start',
  world: 'MAIN',

  main() {
    startExtensionOperationalWatch();
    if (isExtensionBlocked()) return;
    installFetchHook();
    installXhrHook();
    installFetchBridge();
    installLogoffBridge();
  },
});
