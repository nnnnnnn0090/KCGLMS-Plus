/**
 * ヘッダーのログアウト。オーバーレイの下にある元のページのログアウトを使う。
 */

import { PORTAL_DOM } from '../../contract/dom';
import { PORTAL_PAGE_PATHS } from '../../contract/api-paths';
import { findHostLogoffAnchor, requestHostPortalLogoff } from '../../services/portal/logoff';
import type { HeaderNavSource } from './header-nav';

/** Home2 Web メールのログアウトボタン（オーバーレイの中のものは除く） */
function findWebMailLogoutButton(): HTMLInputElement | null {
  const button = document.getElementById('MainContent_butLogout');
  return button instanceof HTMLInputElement && !button.closest(`#${PORTAL_DOM.overlayRoot}`)
    ? button
    : null;
}

/** ログアウトボタンを出すか。学ポータルは常に、Home2 は元のページにログアウトがあるときだけ */
export function hostHasLogout(navSource: HeaderNavSource): boolean {
  if (navSource === 'portal') return true;
  return findHostLogoffAnchor(PORTAL_DOM.overlayRoot) != null || findWebMailLogoutButton() != null;
}

/**
 * `href` がふつうの URL のときだけ、そこへ移る。
 * `#`・`javascript:`・PostBack などは移らずに false を返し、押す処理に任せる。
 */
function tryAssignLocationFromLogoutAnchor(a: HTMLAnchorElement): boolean {
  const raw = a.getAttribute('href')?.trim() ?? '';
  if (!raw || raw === '#' || raw.toLowerCase().startsWith('javascript:')) return false;
  try {
    const u = new URL(raw, location.href);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  } catch {
    return false;
  }
  window.location.href = a.href;
  return true;
}

/**
 * 元のページのログアウトを使ってログアウトする。
 * リンク先へ移れるものは移り、`javascript:` などのリンクは MAIN ワールドに頼んで押してもらう。
 */
export function logoutFromHost(navSource: HeaderNavSource): void {
  if (navSource === 'home2-mail') {
    const webMailLogout = findWebMailLogoutButton();
    if (webMailLogout) {
      webMailLogout.click();
      return;
    }
  }
  const logoutLink = findHostLogoffAnchor(PORTAL_DOM.overlayRoot);
  if (logoutLink) {
    if (tryAssignLocationFromLogoutAnchor(logoutLink)) return;
    // `javascript:__doPostBack` 等は隔離ワールドの click が Chrome CSP で拒否されるため
    // MAIN へ委譲
    requestHostPortalLogoff();
    return;
  }
  if (navSource === 'portal') window.location.href = PORTAL_PAGE_PATHS.login;
}
