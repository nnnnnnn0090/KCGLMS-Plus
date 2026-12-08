/**
 * ページの `window.fetch` を包み、対象の API の結果（JSON）を `dispatch` へ渡す。
 * 送った結果をもう一度送り直してほしいという、オーバーレイからの頼みもここで受ける。
 */

import { devWarn } from '../../lib/debug';
import { FETCH_HOOK } from '../../contract/messages';
import { dispatch, replayAllSentMessages } from './portal-hook-dispatch';
import { shouldHook } from './portal-hook-paths';
import { captureHeaders } from './portal-header-cache';

/** `window.fetch` を包み、送り直しの頼みを受け付ける */
export function installFetchHook(): void {
  const origFetch = window.fetch;

  window.fetch = function (input, init) {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? String(input)
          : input instanceof Request
            ? input.url
            : '';

    captureHeaders(url, init?.headers ?? (input instanceof Request ? input.headers : undefined));

    const p = origFetch.apply(this, [input, init] as Parameters<typeof fetch>);
    if (!shouldHook(url)) return p;

    return p.then((response) => {
      response
        .clone()
        .json()
        .then((json) => dispatch(url, json))
        .catch((err) => {
          devWarn('portal-hooks: response JSON parse failed', url, err);
        });
      return response;
    });
  };

  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    if (!e.data || e.data.type !== FETCH_HOOK.replayRequest) return;
    replayAllSentMessages();
  });
}
