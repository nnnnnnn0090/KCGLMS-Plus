/**
 * 学生ポータルで `document_start` に MAIN ワールドとして読み込む。
 * ページの `fetch` と XHR をのぞいて、オーバーレイに要る API の結果を `postMessage` で渡す。
 * あわせて、オーバーレイから頼まれた API の再取得とログアウトを、ページ側で代わりに行う。
 */

import { PORTAL_CONTENT_SCRIPT_MATCHES } from '../../contract/origins';
import { PORTAL_DEMO_DATA } from '../../services/extension/dev-modes';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';
import { installDemoPortalApi } from './portal-demo-hook';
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
    // 開発用ビルドで「デモデータを使う」がオンのときだけ: 架空の API を、のぞくフックより先に入れる。
    // 拡張をオフにしてオリジナルの画面を出しているときも効かせるので、止まっているかを見る前に入れる
    if (PORTAL_DEMO_DATA) installDemoPortalApi();
    if (isExtensionBlocked()) return;
    installFetchHook();
    installXhrHook();
    installFetchBridge();
    installLogoffBridge();
  },
});
