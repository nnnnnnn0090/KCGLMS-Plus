/** @vitest-environment jsdom */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const portalApiRequest = vi.hoisted(() => vi.fn());
const pageFetch = vi.hoisted(() => vi.fn());
const pushHomePortalMessage = vi.hoisted(() => vi.fn());
vi.mock('./api-client', () => ({ portalApiRequest }));
vi.mock('./page-fetch', () => ({ pageFetch }));
vi.mock('./inbox', () => ({ pushHomePortalMessage }));

const local = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock('../storage', () => ({ default: local }));
import { SK } from '../../contract/storage-keys';
import { migrateShortcutLayout, saveShortcutLayout } from './shortcut-layout';
import { MSG } from '../../contract/messages';
import {
  addPortalUserLink,
  deletePortalUserLink,
  fetchPortalUserLinks,
  migrateLocalCustomLinks,
  PortalUserLinksError,
  savePortalUserLinks,
} from './user-html-link';

const link = (id: string, linkNo: number) => ({
  id,
  version: 1,
  linkNo,
  midashi: `Link ${id}`,
  url: `https://example.com/${id}`,
  biko: '',
  order: linkNo,
  delFlg: false,
});

async function failureOf(promise: Promise<unknown>) {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(PortalUserLinksError);
  const { reason, status, message } = error as PortalUserLinksError;
  return { reason, status, message };
}

/** GET はいまのリンクを返し、POST は受け取ったものを保存する */
function serve(links: unknown[]) {
  const saved: unknown[] = [];
  portalApiRequest.mockImplementation(async (method: string, _url: string, body?: unknown) => {
    if (method === 'POST') {
      saved.push(body);
      links = body as unknown[];
      return { ok: true, status: 200, json: {} };
    }
    return { ok: true, status: 200, json: links };
  });
  return saved;
}

beforeEach(() => {
  portalApiRequest.mockReset();
  pageFetch.mockReset();
  pushHomePortalMessage.mockReset();
});

describe('fetchPortalUserLinks', () => {
  it('reads the list', async () => {
    serve([link('a', 1), { broken: true }]);
    expect(await fetchPortalUserLinks()).toEqual([link('a', 1)]);
  });

  it('names the reason of each failure', async () => {
    portalApiRequest.mockRejectedValueOnce(new Error('offline'));
    expect(await failureOf(fetchPortalUserLinks())).toEqual({
      reason: 'network',
      status: 0,
      message: 'load: offline',
    });

    portalApiRequest.mockResolvedValueOnce({ ok: false, status: 401, json: null });
    expect((await failureOf(fetchPortalUserLinks())).reason).toBe('signed-out');

    portalApiRequest.mockResolvedValueOnce({ ok: false, status: 503, json: null });
    expect((await failureOf(fetchPortalUserLinks())).reason).toBe('network');

    portalApiRequest.mockResolvedValueOnce({ ok: false, status: 404, json: null });
    expect((await failureOf(fetchPortalUserLinks())).reason).toBe('network');

    // ログインが切れていると、200 でログイン画面の HTML が返ってくる
    portalApiRequest.mockResolvedValueOnce({ ok: true, status: 200, json: null });
    expect(await failureOf(fetchPortalUserLinks())).toMatchObject({
      reason: 'signed-out',
      message: 'load: HTTP 200, response is empty or not JSON',
    });
  });
});

describe('savePortalUserLinks', () => {
  it('treats a refused save as rejected and keeps the portal message', async () => {
    portalApiRequest.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: { userMessage: 'too many' },
    });
    expect(await failureOf(savePortalUserLinks([]))).toEqual({
      reason: 'rejected',
      status: 400,
      message: 'save: HTTP 400 too many',
    });

    portalApiRequest.mockRejectedValueOnce(new Error('offline'));
    expect((await failureOf(savePortalUserLinks([]))).reason).toBe('network');
  });
});

describe('changing the links', () => {
  it('adds to the latest list from the portal, then refreshes the screen', async () => {
    const saved = serve([link('a', 1)]);
    const next = await addPortalUserLink('New', 'https://example.com/new');
    expect(next.map((l) => l.midashi)).toEqual(['Link a', 'New']);
    expect(saved).toHaveLength(1);
    expect(pageFetch).toHaveBeenCalledTimes(2);

    await vi.waitFor(() =>
      expect(pushHomePortalMessage).toHaveBeenCalledWith(
        expect.objectContaining({ type: MSG.userHtmlLinkMe }),
      ),
    );
  });

  it('deletes by marking the link', async () => {
    serve([link('a', 1), link('b', 2)]);
    const next = await deletePortalUserLink('b');
    expect(next.map((l) => [l.id, l.delFlg])).toEqual([
      ['a', false],
      ['b', true],
    ]);
  });

  it('moves the old local links over, skipping blank ones', async () => {
    const saved = serve([]);
    await migrateLocalCustomLinks([]);
    expect(saved).toHaveLength(0);

    await migrateLocalCustomLinks([
      { midashi: ' A ', url: ' https://a.example/ ' },
      { midashi: ' ', url: 'https://b.example/' },
    ]);
    expect(saved).toHaveLength(1);
  });
});

describe('旧ショートカットの移行', () => {
  const item = { midashi: 'Link x', url: 'https://example.com/x' };
  const raw = { order: [], hidden: [], custom: [item] };
  beforeEach(() => {
    local.get.mockReset().mockResolvedValue({ [SK.shortcutConfig]: raw });
    local.set.mockReset();
  });
  it('通信失敗や保存後の欠落時に端末のリンクを消さない', async () => {
    portalApiRequest.mockResolvedValueOnce({ ok: false, status: 503 });
    await expect(migrateShortcutLayout(raw)).rejects.toThrow();
    portalApiRequest.mockResolvedValue({ ok: true, status: 200, json: [] });
    await expect(migrateShortcutLayout(raw)).rejects.toThrow();
    expect(local.set).not.toHaveBeenCalled();
    await saveShortcutLayout({ order: ['b'], hidden: [] });
    expect(local.set).toHaveBeenCalledWith({ [SK.shortcutConfig]: { ...raw, order: ['b'] } });
  });
  it('複数タブと再試行で転送を重複させず、転送中の編集を残す', async () => {
    const saved = serve([]);
    const newer = { midashi: 'new', url: 'https://example.com/y' };
    local.get.mockResolvedValue({
      [SK.shortcutConfig]: { ...raw, order: ['b'], custom: [item, newer] },
    });
    await Promise.all([migrateShortcutLayout(raw), migrateShortcutLayout(raw)]);
    expect(saved).toHaveLength(1);
    expect(local.set).toHaveBeenCalledWith({
      [SK.shortcutConfig]: { ...raw, order: ['b'], custom: [newer] },
    });
  });
});
