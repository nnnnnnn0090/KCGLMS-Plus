/**
 * オーバーレイから頼まれた API の呼び出しを、ページ側で認証ヘッダーを付けて代わりに行う。
 * 認証が整う前で 401 になったときは、間を空けて決まった回数まで呼び直す。
 * `X-CPAuthorize` を待つときは、`PORTAL_CP_AUTHORIZE_READY` を受けるか、
 * ゆっくり見に行くかの早いほうで進む。
 *
 * 頼みは 3 種類ある。
 * - pageFetch: 結果は fetch フック経由で各画面へ届く（応答を返さない）
 * - portalApiRequest: JSON の GET / POST。id を付けた応答を返す
 * - portalApiMultipartRequest: multipart/form-data の POST（返信と添付ファイル）。id を付けた応答を返す
 */

import { devWarn } from '../../lib/debug';
import { resolvePortalBridgeUrl } from '../../contract/api-paths';
import { FETCH_HOOK, PORTAL_CP_AUTHORIZE_READY } from '../../contract/messages';
import { pageFetchRetryDelayMs, TIMING } from '../../contract/timing';
import { hasPortalCpAuthorizeHeaders, portalAuthHeaders } from './portal-header-cache';

type PortalApiMethod = 'GET' | 'POST';

interface PortalApiRequestMessage {
  type: typeof FETCH_HOOK.portalApiRequest;
  id: string;
  method: PortalApiMethod;
  url: string;
  body?: string;
}

interface PortalApiMultipartRequestMessage {
  type: typeof FETCH_HOOK.portalApiMultipartRequest;
  id: string;
  url: string;
  fields: unknown;
}

function postPortalApiResponse(id: string, ok: boolean, status: number, json: unknown): void {
  window.postMessage(
    {
      type: FETCH_HOOK.portalApiResponse,
      source: FETCH_HOOK.source,
      id,
      ok,
      status,
      json,
    },
    '*',
  );
}

const BASE_HEADERS: Readonly<Record<string, string>> = {
  Accept: 'application/json, text/javascript, */*; q=0.01',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Requested-With': 'XMLHttpRequest',
};

function jsonHeaders(): Record<string, string> {
  return { ...BASE_HEADERS, ...portalAuthHeaders() };
}

/** multipart はブラウザに境界付きの Content-Type を付けさせるので、Content-Type を消す */
function multipartHeaders(): Record<string, string> {
  const headers: Record<string, string> = { ...BASE_HEADERS, ...portalAuthHeaders() };
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === 'content-type') delete headers[key];
  }
  return headers;
}

/** 届いた項目の並びを確かめて FormData にする。形が違えば null */
export function buildMultipartBody(fields: unknown): FormData | null {
  if (!Array.isArray(fields)) return null;
  const form = new FormData();
  for (const entry of fields as unknown[]) {
    if (!Array.isArray(entry) || entry.length !== 2) return null;
    const [name, value] = entry as [unknown, unknown];
    if (typeof name !== 'string' || !name) return null;
    if (typeof value === 'string') form.append(name, value);
    else if (typeof File !== 'undefined' && value instanceof File) form.append(name, value);
    else return null;
  }
  return form;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * 認証ヘッダーがそろうまで待ってから run を呼ぶ。
 * そろわないまま期限が来ても run を呼ぶ（ポータルは 401 を返すので、呼び直しに任せる）。
 */
function whenAuthReady(run: () => void): void {
  if (hasPortalCpAuthorizeHeaders()) {
    run();
    return;
  }
  const deadline = Date.now() + TIMING.pageFetchDeadlineMs;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let finished = false;

  const done = () => {
    if (finished) return;
    finished = true;
    window.removeEventListener(PORTAL_CP_AUTHORIZE_READY, done);
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    run();
  };

  window.addEventListener(PORTAL_CP_AUTHORIZE_READY, done);

  function poll(): void {
    if (hasPortalCpAuthorizeHeaders() || Date.now() >= deadline) {
      done();
      return;
    }
    pollTimer = setTimeout(poll, TIMING.pageFetchPollMs);
  }
  poll();
}

function doFetch(url: string, attempt: number): void {
  fetch(url, { credentials: 'include', cache: 'no-store', headers: jsonHeaders() })
    .then((response) => {
      if (response.status === 401 && attempt < TIMING.pageFetchMaxAttempts) {
        setTimeout(() => doFetch(url, attempt + 1), pageFetchRetryDelayMs(attempt));
      }
    })
    .catch((err) => {
      devWarn('portal-hooks: pageFetch bridge failed', url, err);
    });
}

function doPortalApi(
  id: string,
  method: PortalApiMethod,
  url: string,
  body: string | undefined,
  attempt: number,
): void {
  fetch(url, {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: jsonHeaders(),
    body: method === 'POST' ? body : undefined,
  })
    .then(async (response) => {
      if (response.status === 401 && attempt < TIMING.pageFetchMaxAttempts) {
        setTimeout(
          () => doPortalApi(id, method, url, body, attempt + 1),
          pageFetchRetryDelayMs(attempt),
        );
        return;
      }
      postPortalApiResponse(id, response.ok, response.status, await readJson(response));
    })
    .catch((err) => {
      devWarn('portal-hooks: portal API bridge failed', url, err);
      postPortalApiResponse(id, false, 0, null);
    });
}

/** multipart の送信は書き込みなので、401 でも呼び直さない（同じ返信を二重に送らない） */
function doPortalMultipart(id: string, url: string, form: FormData): void {
  fetch(url, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: multipartHeaders(),
    body: form,
  })
    .then(async (response) => {
      postPortalApiResponse(id, response.ok, response.status, await readJson(response));
    })
    .catch((err) => {
      devWarn('portal-hooks: portal multipart bridge failed', url, err);
      postPortalApiResponse(id, false, 0, null);
    });
}

function handlePortalApiRequest(data: PortalApiRequestMessage): void {
  if (!data.id || typeof data.id !== 'string') return;
  const url = resolvePortalBridgeUrl(data.url);
  if (!url) {
    // 待たせずに失敗を返す（認証ヘッダーは付けない・送らない）
    devWarn('portal-hooks: portal API request rejected (not a portal API URL)');
    postPortalApiResponse(data.id, false, 0, null);
    return;
  }
  const method: PortalApiMethod = data.method === 'POST' ? 'POST' : 'GET';
  const body = typeof data.body === 'string' ? data.body : undefined;
  whenAuthReady(() => doPortalApi(data.id, method, url, body, 0));
}

function handlePortalMultipartRequest(data: PortalApiMultipartRequestMessage): void {
  if (!data.id || typeof data.id !== 'string') return;
  const url = resolvePortalBridgeUrl(data.url);
  const form = buildMultipartBody(data.fields);
  if (!url || !form) {
    devWarn('portal-hooks: portal multipart request rejected');
    postPortalApiResponse(data.id, false, 0, null);
    return;
  }
  whenAuthReady(() => doPortalMultipart(data.id, url, form));
}

/** オーバーレイからの呼び出しの頼み（`pageFetch` と API の呼び出し）を受け付ける */
export function installFetchBridge(): void {
  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    if (!e.data) return;

    if (e.data.type === FETCH_HOOK.pageFetch) {
      const url = resolvePortalBridgeUrl(e.data.url);
      if (url) whenAuthReady(() => doFetch(url, 0));
      else devWarn('portal-hooks: pageFetch rejected (not a portal API URL)');
      return;
    }

    if (e.data.type === FETCH_HOOK.portalApiRequest) {
      handlePortalApiRequest(e.data as PortalApiRequestMessage);
      return;
    }

    if (e.data.type === FETCH_HOOK.portalApiMultipartRequest) {
      handlePortalMultipartRequest(e.data as PortalApiMultipartRequestMessage);
    }
  });
}
