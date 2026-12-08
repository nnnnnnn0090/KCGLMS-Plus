/** 学生ポータルで `document_end` に読み込み、画面の置き換えを始める。中身は `boot.ts`。 */

import '../../styles/overlay.css';
import { PORTAL_CONTENT_SCRIPT_MATCHES } from '../../contract/origins';
import { bootPortalContent } from './boot';

export default defineContentScript({
  matches: [PORTAL_CONTENT_SCRIPT_MATCHES],
  runAt: 'document_end',

  main() {
    void bootPortalContent();
  },
});
