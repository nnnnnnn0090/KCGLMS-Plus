/**
 * King LMS で `document_start` に MAIN ワールドとして読み込む。
 * ページの `fetch` と XHR をのぞいて、コース一覧・課題・メッセージを取り込み、
 * 同じタブの `king-lms-bridge` へ `postMessage` で渡す。中身は
 * `services/king-lms/hooks.ts`。
 */

import { KING_LMS_ORIGIN } from '../../contract/origins';
import {
  isExtensionBlocked,
  startExtensionOperationalWatch,
} from '../../services/extension/runtime';
import { installKingLmsHook } from '../../services/king-lms/hooks';

export default defineContentScript({
  matches: [`${KING_LMS_ORIGIN}/*`],
  runAt: 'document_start',
  world: 'MAIN',

  main() {
    startExtensionOperationalWatch();
    if (isExtensionBlocked()) return;
    installKingLmsHook();
  },
});
