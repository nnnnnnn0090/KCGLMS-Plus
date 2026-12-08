/**
 * ページが API を呼ぶときの認証まわりのヘッダーを `window.__portalCapturedApiHeaders` に控える。
 * オーバーレイから頼まれて API を呼び直すときに、同じヘッダーを付けるため。
 * `X-CPAuthorize` がそろったら `PORTAL_CP_AUTHORIZE_READY` を出し、待っている側をすぐに起こす。
 */

import { isPortalApiUrl } from '../../contract/api-paths';
import { PORTAL_CP_AUTHORIZE_READY } from '../../contract/messages';

const CAPTURE_HEADERS = ['X-CPAuthorize', 'X-Requested-With', 'Content-Type', 'Accept'];

/** `X-CPAuthorize` を控えてあるか */
export function hasPortalCpAuthorizeHeaders(): boolean {
  const cap = window.__portalCapturedApiHeaders;
  if (!cap) return false;
  return Object.keys(cap).some((k) => k.toLowerCase() === 'x-cpauthorize' && cap[k]);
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
