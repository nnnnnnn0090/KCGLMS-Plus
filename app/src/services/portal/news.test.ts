/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const portalApiRequest = vi.hoisted(() => vi.fn());
const portalApiMultipart = vi.hoisted(() => vi.fn());
vi.mock('./api-client', () => ({ portalApiRequest, portalApiMultipart }));

import {
  deleteNewsReply,
  downloadNewsAttachment,
  downloadNewsReplyAttachment,
  fetchNewsDetail,
  fetchNewsList,
  markAllNewsRead,
  markNewsReplyRead,
  markNewsReplyUnread,
  sendNewsReply,
  setNewsFavourite,
} from './news';

const ok = (json: unknown) => ({ ok: true, status: 200, json });
const base = `${location.origin}/portal/api/DeliveredNews`;
const assign = vi.fn();

beforeEach(() => {
  portalApiRequest.mockReset();
  portalApiMultipart.mockReset();
  assign.mockReset();
  document.body.innerHTML = '<div id="lastLoginDt">2026/12/20 09:00:00</div>';
  vi.spyOn(window, 'location', 'get').mockReturnValue({
    ...window.location,
    origin: location.origin,
    assign,
  } as Location);
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('fetchNewsList', () => {
  it('reads the last n months with the list key and the last login', async () => {
    portalApiRequest.mockResolvedValue(ok([{ id: 1, title: 'A' }]));
    const res = await fetchNewsList({ kind: 'month', months: 12, key: 'important' });
    expect(res).toEqual({ ok: true, items: [{ id: 1, title: 'A' }] });
    const [method, url] = portalApiRequest.mock.calls[0] as [string, string];
    expect(method).toBe('GET');
    expect(url.startsWith(`${base}/Month/12/important`)).toBe(true);
    expect(new URL(url).searchParams.get('lastLogin')).toBe('2026/12/20 09:00:00');
  });

  it('reads starred notices', async () => {
    portalApiRequest.mockResolvedValue(ok([]));
    await fetchNewsList({ kind: 'favourites' });
    expect(portalApiRequest).toHaveBeenCalledWith('GET', `${base}/GetFavourites`, undefined);
  });

  it('posts date and keyword searches in the portal format', async () => {
    portalApiRequest.mockResolvedValue(ok([]));
    await fetchNewsList({
      kind: 'date',
      from: '2026-12-01T00:00',
      to: '2026-12-20T23:59',
      key: 'all',
    });
    await fetchNewsList({ kind: 'keyword', keyword: '試験' });
    expect(portalApiRequest.mock.calls[0]).toEqual([
      'POST',
      `${base}/Search`,
      {
        lastLogin: '2026/12/20 09:00:00',
        DeliveredDateTimeFrom: '2026/12/01 00:00',
        DeliveredDateTimeTo: '2026/12/20 23:59',
        key: 'all',
      },
    ]);
    expect(portalApiRequest.mock.calls[1]).toEqual([
      'POST',
      `${base}/SearchAll`,
      { lastLogin: '2026/12/20 09:00:00', key: 'findAll', keyword: '試験' },
    ]);
  });

  it('returns the portal message when the list cannot be read', async () => {
    portalApiRequest.mockResolvedValueOnce({ ok: false, status: 400, json: { userMessage: 'NG' } });
    expect(await fetchNewsList({ kind: 'favourites' })).toEqual({
      ok: false,
      status: 400,
      message: 'NG',
    });
    portalApiRequest.mockRejectedValueOnce(new Error('timeout'));
    expect(await fetchNewsList({ kind: 'favourites' })).toEqual({
      ok: false,
      status: 0,
      message: '',
    });
  });
});

describe('news actions', () => {
  it('stars, unstars and marks everything read', async () => {
    portalApiRequest.mockResolvedValue(ok({}));
    expect((await setNewsFavourite('7', true)).ok).toBe(true);
    await setNewsFavourite('7', false);
    await markAllNewsRead();
    expect(portalApiRequest.mock.calls).toEqual([
      ['POST', `${base}/AddFavourite`, { newsId: '7', version: 1 }],
      ['POST', `${base}/DeleteFavourite`, { newsId: '7', version: 1 }],
      ['POST', `${base}/UpdateAllReadNews`, undefined],
    ]);
  });

  it('reads one notice', async () => {
    portalApiRequest.mockResolvedValueOnce(ok({ id: '7', title: 'T' }));
    expect(await fetchNewsDetail('7')).toMatchObject({ id: '7', title: 'T' });
    expect(portalApiRequest).toHaveBeenCalledWith('GET', `${base}/7/`, undefined);
    portalApiRequest.mockResolvedValueOnce({ ok: false, status: 404, json: null });
    expect(await fetchNewsDetail('8')).toBeNull();
  });

  it('downloads attachments through the id the portal returns', async () => {
    portalApiRequest.mockResolvedValueOnce(ok({ id: 'abc' }));
    expect(await downloadNewsAttachment('7', '9', 'a.pdf')).toBe(true);
    expect(portalApiRequest).toHaveBeenLastCalledWith(
      'POST',
      `${location.origin}/portal/api/FileDownload/`,
      { newsId: '7', fileId: '9', fileNm: 'a.pdf' },
    );
    expect(assign).toHaveBeenLastCalledWith(`${location.origin}/portal/api/FileDownload/abc`);

    portalApiRequest.mockResolvedValueOnce(ok({ id: 'r 1' }));
    expect(await downloadNewsReplyAttachment('7', '3')).toBe(true);
    expect(assign).toHaveBeenLastCalledWith(
      `${location.origin}/portal/api/ReplyFileDownloads/r%201`,
    );

    portalApiRequest.mockResolvedValueOnce(ok({}));
    expect(await downloadNewsAttachment('7', '9', 'a.pdf')).toBe(false);
    portalApiRequest.mockResolvedValueOnce(ok({}));
    expect(await downloadNewsReplyAttachment('7', '3')).toBe(false);
    expect(assign).toHaveBeenCalledTimes(2);
  });

  it('sends a reply as multipart fields with every file', async () => {
    portalApiMultipart.mockResolvedValueOnce(ok({ userMessage: '送信しました' }));
    const a = new File(['a'], 'a.txt');
    const b = new File(['b'], 'b.txt');
    const res = await sendNewsReply({
      newsId: '7',
      text: 'hi',
      replySendKubun: '0',
      files: [a, b],
    });
    expect(res).toEqual({ ok: true, status: 200, message: '送信しました' });
    expect(portalApiMultipart).toHaveBeenCalledWith(`${base}/SendMessageNewsDetail`, [
      ['newsId', '7'],
      ['text', 'hi'],
      ['replySendKubun', '0'],
      ['files', a],
      ['files', b],
    ]);
    portalApiMultipart.mockRejectedValueOnce(new Error('timeout'));
    expect(
      (await sendNewsReply({ newsId: '7', text: 'x', replySendKubun: '0', files: [] })).ok,
    ).toBe(false);
  });

  it('reads, unreads and deletes replies', async () => {
    portalApiRequest.mockResolvedValue(ok({}));
    await markNewsReplyRead('3');
    await markNewsReplyUnread('7', '3');
    await deleteNewsReply('7', '4');
    expect(portalApiRequest.mock.calls).toEqual([
      ['POST', `${base}/UpdateReplyReadFlg`, { replyId: '3' }],
      ['POST', `${base}/UnreadNewsReplyDetail`, { newsId: '7', replyId: '3' }],
      ['POST', `${base}/UpdateReplyDeleteFlg`, { newsId: '7', replyId: '4' }],
    ]);
  });
});
