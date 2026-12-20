/**
 * オーバーレイのログアウト操作を MAIN ワールドで実行する。
 * 隔離ワールドから `javascript:` リンクを click すると Chrome の CSP でブロックされるため。
 */

import { devWarn } from '../../lib/debug';
import { FETCH_HOOK } from '../../contract/messages';
import { PORTAL_PAGE_PATHS } from '../../contract/api-paths';
import { findHostLogoffAnchor, triggerHostLogoffAnchor } from '../../services/portal/logoff';

/** オーバーレイからのログアウトの頼みを受け付ける。元のページのログアウトのリンクがなければ、ログイン画面へ移る。 */
export function installLogoffBridge(): void {
  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    if (!e.data || e.data.type !== FETCH_HOOK.logoffTrigger) return;

    const anchor = findHostLogoffAnchor();
    if (!anchor) {
      window.location.assign(PORTAL_PAGE_PATHS.login);
      return;
    }

    try {
      triggerHostLogoffAnchor(anchor);
    } catch (err) {
      devWarn('portal-hooks: logoff bridge failed', err);
    }
  });
}
