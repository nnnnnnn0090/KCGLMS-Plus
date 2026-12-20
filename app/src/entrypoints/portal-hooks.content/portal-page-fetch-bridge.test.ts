// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FETCH_HOOK } from '../../contract/messages';
import { resolvePortalBridgeUrl } from '../../contract/api-paths';
import { buildMultipartBody, installFetchBridge } from './portal-page-fetch-bridge';

function send(data: Record<string, unknown>): void {
  window.dispatchEvent(new MessageEvent('message', { data, source: window }));
}

describe('resolvePortalBridgeUrl', () => {
  it('accepts only same-origin /portal/api/ URLs', () => {
    expect(resolvePortalBridgeUrl('/portal/api/NewsTopCountHome/')).toBe(
      `${location.origin}/portal/api/NewsTopCountHome/`,
    );
    expect(resolvePortalBridgeUrl(`${location.origin}/portal/api/UserHtmlLink/?a=1`)).toBe(
      `${location.origin}/portal/api/UserHtmlLink/?a=1`,
    );
    expect(resolvePortalBridgeUrl('https://evil.example/portal/api/NewsTopCountHome/')).toBeNull();
    expect(resolvePortalBridgeUrl('//evil.example/portal/api/NewsTopCountHome/')).toBeNull();
    expect(resolvePortalBridgeUrl('/portal/News/Detail/1')).toBeNull();
    expect(resolvePortalBridgeUrl('/other/portal/api/NewsTopCountHome/')).toBeNull();
    expect(
      resolvePortalBridgeUrl(`${location.protocol}//user:pass@${location.host}/portal/api/X/`),
    ).toBeNull();
    expect(resolvePortalBridgeUrl('javascript:alert(1)')).toBeNull();
    expect(resolvePortalBridgeUrl(42)).toBeNull();
    expect(resolvePortalBridgeUrl('')).toBeNull();
  });
});

describe('portal page fetch bridge', () => {
  const fetchMock = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
  const responses: unknown[] = [];
  const onResponse = (event: MessageEvent) => {
    if (event.data?.type === FETCH_HOOK.portalApiResponse) responses.push(event.data);
  };

  beforeAll(() => {
    installFetchBridge();
  });

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockClear();
    responses.length = 0;
    window.__portalCapturedApiHeaders = { 'X-CPAuthorize': 'captured-token' };
    window.addEventListener('message', onResponse);
  });

  afterEach(() => {
    window.removeEventListener('message', onResponse);
    vi.unstubAllGlobals();
  });

  it('fetches portal API URLs with the captured headers', async () => {
    send({ type: FETCH_HOOK.pageFetch, url: '/portal/api/NewsTopCountHome/' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${location.origin}/portal/api/NewsTopCountHome/`);
    expect((init.headers as Record<string, string>)['X-CPAuthorize']).toBe('captured-token');
  });

  it('never sends the captured headers to other origins or paths', async () => {
    send({ type: FETCH_HOOK.pageFetch, url: 'https://evil.example/portal/api/NewsTopCountHome/' });
    send({ type: FETCH_HOOK.pageFetch, url: '/portal/Account/Logoff' });
    send({
      type: FETCH_HOOK.portalApiRequest,
      id: 'r1',
      method: 'POST',
      url: 'https://evil.example/collect',
      body: '{}',
    });
    await vi.waitFor(() => expect(responses).toHaveLength(1));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(responses[0]).toMatchObject({ id: 'r1', ok: false, status: 0, json: null });
  });

  it('answers portal API requests for allowed URLs', async () => {
    send({
      type: FETCH_HOOK.portalApiRequest,
      id: 'r2',
      method: 'GET',
      url: '/portal/api/UserHtmlLink/',
    });
    await vi.waitFor(() => expect(responses).toHaveLength(1));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(responses[0]).toMatchObject({ id: 'r2', ok: true, status: 200, json: { ok: true } });
  });

  it('builds the auth header from the page token when nothing was captured', async () => {
    window.__portalCapturedApiHeaders = undefined;
    (window as unknown as Record<string, unknown>)._TokenHeaderName = 'X-CPAuthorize';
    window.localStorage.setItem('accessToken', 'page-token');
    try {
      send({ type: FETCH_HOOK.pageFetch, url: '/portal/api/NewsTopCountHome/' });
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
      const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect((init.headers as Record<string, string>)['X-CPAuthorize']).toBe('Bearer page-token');
    } finally {
      delete (window as unknown as Record<string, unknown>)._TokenHeaderName;
      window.localStorage.removeItem('accessToken');
    }
  });

  it('posts multipart requests without a JSON content type and does not retry them', async () => {
    fetchMock.mockImplementationOnce(
      async () => new Response('{"userMessage":"x"}', { status: 401 }),
    );
    const file = new File(['abc'], 'a.txt', { type: 'text/plain' });
    send({
      type: FETCH_HOOK.portalApiMultipartRequest,
      id: 'm1',
      url: '/portal/api/DeliveredNews/SendMessageNewsDetail',
      fields: [
        ['newsId', '1'],
        ['files', file],
      ],
    });
    await vi.waitFor(() => expect(responses).toHaveLength(1));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')).toBe(false);
    expect(headers['X-CPAuthorize']).toBe('captured-token');
    expect(init.body).toBeInstanceOf(FormData);
    expect(responses[0]).toMatchObject({ id: 'm1', ok: false, status: 401 });
  });

  it('rejects multipart requests with a bad shape or URL', async () => {
    send({
      type: FETCH_HOOK.portalApiMultipartRequest,
      id: 'm2',
      url: '/portal/api/X',
      fields: 'x',
    });
    send({
      type: FETCH_HOOK.portalApiMultipartRequest,
      id: 'm3',
      url: 'https://evil.example/upload',
      fields: [['a', 'b']],
    });
    await vi.waitFor(() => expect(responses).toHaveLength(2));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('buildMultipartBody', () => {
  it('accepts only [name, string | File] pairs', () => {
    const form = buildMultipartBody([
      ['text', 'hello'],
      ['files', new File(['x'], 'x.txt')],
    ]);
    expect(form?.get('text')).toBe('hello');
    expect(form?.get('files')).toBeInstanceOf(File);
    expect(buildMultipartBody([['', 'x']])).toBeNull();
    expect(buildMultipartBody([['a', 1]])).toBeNull();
    expect(buildMultipartBody([['a']])).toBeNull();
    expect(buildMultipartBody({})).toBeNull();
  });
});
