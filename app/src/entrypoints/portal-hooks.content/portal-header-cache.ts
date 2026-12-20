/**
 * ページが API を呼ぶときの認証まわりのヘッダーを `window.__portalCapturedApiHeaders` に控える。
 * オーバーレイから頼まれて API を呼び直すときに、同じヘッダーを付けるため。
 * `X-CPAuthorize` がそろったら `PORTAL_CP_AUTHORIZE_READY` を出し、待っている側をすぐに起こす。
 */

import { isPortalApiUrl } from '../../contract/api-paths';
import { PORTAL_CP_AUTHORIZE_READY } from '../../contract/messages';

const CAPTURE_HEADERS = ['X-CPAuthorize', 'X-Requested-With', 'Content-Type', 'Accept'];

/** ポータルが認証ヘッダーの名前を置くグローバル変数（`var _TokenHeaderName = 'X-CPAuthorize'`） */
const PAGE_TOKEN_HEADER_GLOBAL = '_TokenHeaderName';
/** ポータルが API のトークンを置く localStorage のキー */
const PAGE_ACCESS_TOKEN_KEY = 'accessToken';

function capturedHasAuthorize(cap: Record<string, string> | undefined): boolean {
  if (!cap) return false;
  return Object.keys(cap).some((k) => k.toLowerCase() === 'x-cpauthorize' && cap[k]);
}

/**
 * ページが自分で使っている認証ヘッダーを、ページの変数と localStorage から組み立てる。
 * 2026 年 12 月の更新後、ホーム以外のページはオーバーレイが要る API をページ自身が呼ばないことがあり、
 * 通信を控えるのを待つと表示が遅れるため。値はこの MAIN ワールドの中だけで使う。
 */
function pageDerivedAuthHeaders(): Record<string, string> | null {
  try {
    const name = (window as unknown as Record<string, unknown>)[PAGE_TOKEN_HEADER_GLOBAL];
    const token = window.localStorage.getItem(PAGE_ACCESS_TOKEN_KEY);
    if (typeof name !== 'string' || !name.trim() || !token) return null;
    return { [name.trim()]: `Bearer ${token}` };
  } catch {
    return null;
  }
}

/** API を呼び直すときに付けるヘッダー。控えたものがなければページの値から組み立てる */
export function portalAuthHeaders(): Record<string, string> {
  const cap = window.__portalCapturedApiHeaders;
  if (capturedHasAuthorize(cap)) return { ...cap };
  return { ...(cap ?? {}), ...(pageDerivedAuthHeaders() ?? {}) };
}

/** `X-CPAuthorize` を控えてあるか（ページの値から組み立てられるときも含む） */
export function hasPortalCpAuthorizeHeaders(): boolean {
  if (capturedHasAuthorize(window.__portalCapturedApiHeaders)) return true;
  const derived = pageDerivedAuthHeaders();
  return derived != null && capturedHasAuthorize(derived);
}

function notifyCpAuthorizeReadyIfPresent(): void {
  if (!hasPortalCpAuthorizeHeaders()) return;
  window.dispatchEvent(new CustomEvent(PORTAL_CP_AUTHORIZE_READY));
}

/** `fetch` に渡されたヘッダーから、要るものを控える（ポータルの API だけ） */
export function captureHeaders(url: string, headers: HeadersInit | undefined): void {
  if (!isPortalApiUrl(url) || !headers) return;
  try {
    const h = new Headers(headers);
    const cap = (window.__portalCapturedApiHeaders ??= {});
    for (const k of CAPTURE_HEADERS) {
      const v = h.get(k);
      if (v) cap[k] = v;
    }
  } catch {
    /* 不正な Headers 等は無視 */
  }
  notifyCpAuthorizeReadyIfPresent();
}

/** XHR の `setRequestHeader` で付けられたヘッダーを控える（ポータルの API だけ） */
export function captureXhrHeader(url: string, name: string, value: string): void {
  if (!isPortalApiUrl(url)) return;
  if (!['x-cpauthorize', 'x-requested-with', 'content-type', 'accept'].includes(name.toLowerCase()))
    return;
  (window.__portalCapturedApiHeaders ??= {})[name] = value;
  notifyCpAuthorizeReadyIfPresent();
}
