// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FETCH_HOOK } from '../../contract/messages';
import { resolvePortalBridgeUrl } from '../../contract/api-paths';
import { installFetchBridge } from './portal-page-fetch-bridge';

function send(data: Record<string, unknown>): void {
  window.dispatchEvent(new MessageEvent('message', { data, source: window }));
}

describe('resolvePortalBridgeUrl', () => {
  it('accepts only same-origin /portal/api/ URLs', () => {
    expect(resolvePortalBridgeUrl('/portal/api/KogiNews/')).toBe(
      `${location.origin}/portal/api/KogiNews/`,
    );
    expect(resolvePortalBridgeUrl(`${location.origin}/portal/api/UserHtmlLink/?a=1`)).toBe(
      `${location.origin}/portal/api/UserHtmlLink/?a=1`,
    );
    expect(resolvePortalBridgeUrl('https://evil.example/portal/api/KogiNews/')).toBeNull();
    expect(resolvePortalBridgeUrl('//evil.example/portal/api/KogiNews/')).toBeNull();
    expect(resolvePortalBridgeUrl('/portal/News/Detail/1')).toBeNull();
    expect(resolvePortalBridgeUrl('/other/portal/api/KogiNews/')).toBeNull();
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
    send({ type: FETCH_HOOK.pageFetch, url: '/portal/api/KogiNews/' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${location.origin}/portal/api/KogiNews/`);
    expect((init.headers as Record<string, string>)['X-CPAuthorize']).toBe('captured-token');
  });

  it('never sends the captured headers to other origins or paths', async () => {
    send({ type: FETCH_HOOK.pageFetch, url: 'https://evil.example/portal/api/KogiNews/' });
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
});
