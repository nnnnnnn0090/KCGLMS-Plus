import { describe, expect, it, vi } from 'vitest';
import { KING_LMS_MESSAGES_STORE_MAX } from '../../domain/king-lms/messages';
import { collectKingLmsMessages, type KingLmsMessagesProgress } from './messages';

type Routes = Record<string, { status?: number; json?: unknown } | Error>;

function fakeFetch(routes: Routes) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const route = routes[`${url.pathname}${url.search}`];
    if (route instanceof Error) throw route;
    if (!route) return new Response('not found', { status: 404 });
    return new Response(JSON.stringify(route.json ?? {}), { status: route.status ?? 200 });
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

function summaryPage(ids: string[]) {
  return { json: { results: ids.map((id) => ({ courseId: id, courseName: `講座${id}` })) } };
}

function conversations(id: string, postDate: string) {
  return {
    json: {
      results: [
        {
          id: `conv${id}`,
          messages: [{ id: `msg${id}`, postDate, body: { rawText: `<p>本文${id}</p>` } }],
        },
      ],
    },
  };
}

const SUMMARY = '/learn/api/v1/messages/summary';
const convPath = (id: string) =>
  `/learn/api/v1/courses/${encodeURIComponent(id)}/conversations?limit=25&offset=0`;
const threadPath = (course: string, conv: string, offset: number) =>
  `/learn/api/v1/courses/${encodeURIComponent(course)}/conversations/${encodeURIComponent(conv)}/messages?limit=50&offset=${offset}`;

/** 一覧には最新の 1 件だけが入り、スレッド全体では total 件あるコース */
function longThread(id: string, total: number) {
  return {
    json: {
      results: [
        {
          id: `conv${id}`,
          totalCount: total,
          unreadCount: 0,
          messages: [{ id: `msg${id}-${total - 1}`, postDate: '2026-10-01T00:00:00.000Z' }],
        },
      ],
    },
  };
}

function threadPage(id: string, from: number, to: number, nextPage = '', day = 1) {
  return {
    json: {
      results: Array.from({ length: to - from }, (_, i) => ({
        id: `msg${id}-${from + i}`,
        postDate: new Date(Date.UTC(2026, 8, day, 0, from + i)).toISOString(),
        body: { rawText: `<p>本文${from + i}</p>` },
      })),
      paging: { nextPage },
    },
  };
}

describe('collectKingLmsMessages', () => {
  it('reads every summary page and every course, newest first', async () => {
    const first = Array.from({ length: 25 }, (_, i) => `_${i}_1`);
    const routes: Routes = {
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(first),
      [`${SUMMARY}?limit=25&offset=25`]: summaryPage(['_99_1']),
    };
    for (const [i, id] of [...first, '_99_1'].entries()) {
      routes[convPath(id)] = conversations(id, `2026-10-${String((i % 28) + 1).padStart(2, '0')}`);
    }
    const fetchFn = fakeFetch(routes);
    const progress: KingLmsMessagesProgress[] = [];
    const items = await collectKingLmsMessages(fetchFn, (p) => progress.push(p), 4);

    expect(items).toHaveLength(26);
    expect(items![0].postDate >= items![1].postDate).toBe(true);
    expect(progress[0]).toEqual({ step: 'courses' });
    expect(progress.at(-1)).toEqual({ step: 'messages', done: 26, total: 26 });
    // 2 ページ分の一覧、自分の ID、26 コース分のスレッドだけを読む
    expect(fetchFn).toHaveBeenCalledTimes(29);
  });

  it('marks threads whose newest message I sent, using only my user id', async () => {
    const mine = conversations('_1_1', '2026-10-01');
    (mine.json.results[0].messages[0] as Record<string, unknown>).sender = { id: '_5_1' };
    const fetchFn = fakeFetch({
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(['_1_1', '_2_1']),
      '/learn/api/v1/users/me': { json: { id: '_5_1', familyName: '山田' } },
      [convPath('_1_1')]: mine,
      [convPath('_2_1')]: conversations('_2_1', '2026-10-02'),
    });
    const items = await collectKingLmsMessages(fetchFn);
    expect(items?.map((item) => [item.courseId, item.fromMe])).toEqual([
      ['_2_1', false],
      ['_1_1', true],
    ]);
  });

  it('still imports messages when my user id cannot be read', async () => {
    const mine = conversations('_1_1', '2026-10-01');
    (mine.json.results[0].messages[0] as Record<string, unknown>).sender = { id: '_5_1' };
    const fetchFn = fakeFetch({
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(['_1_1']),
      '/learn/api/v1/users/me': new TypeError('Failed to fetch'),
      [convPath('_1_1')]: mine,
    });
    const items = await collectKingLmsMessages(fetchFn);
    expect(items?.map((item) => item.fromMe)).toEqual([false]);
  });

  it('skips a course that fails and keeps the rest', async () => {
    const fetchFn = fakeFetch({
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(['_1_1', '_2_1']),
      [convPath('_1_1')]: conversations('_1_1', '2026-10-01'),
      [convPath('_2_1')]: { status: 500 },
    });
    const items = await collectKingLmsMessages(fetchFn);
    expect(items?.map((item) => item.courseId)).toEqual(['_1_1']);
  });

  it('fails when the course list cannot be read', async () => {
    expect(await collectKingLmsMessages(fakeFetch({}))).toBeNull();
    expect(
      await collectKingLmsMessages(
        fakeFetch({ [`${SUMMARY}?limit=25&offset=0`]: new TypeError('Failed to fetch') }),
      ),
    ).toBeNull();
  });

  it('fails when no course could be read', async () => {
    const fetchFn = fakeFetch({
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(['_1_1']),
      [convPath('_1_1')]: { status: 403 },
    });
    expect(await collectKingLmsMessages(fetchFn)).toBeNull();
  });

  it('opens threads that hold more than the newest message and reads every page', async () => {
    const fetchFn = fakeFetch({
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(['_1_1']),
      [convPath('_1_1')]: longThread('_1_1', 60),
      [threadPath('_1_1', 'conv_1_1', 0)]: threadPage('_1_1', 0, 50, '/next'),
      [threadPath('_1_1', 'conv_1_1', 50)]: threadPage('_1_1', 50, 60),
    });
    const items = await collectKingLmsMessages(fetchFn);
    expect(items).toHaveLength(60);
    expect(new Set(items?.map((item) => item.conversationId))).toEqual(new Set(['conv_1_1']));
    // 一覧、自分の ID、スレッド 2 ページ
    expect(fetchFn).toHaveBeenCalledTimes(5);
  });

  it('does not open a thread whose only message is already in the list', async () => {
    const fetchFn = fakeFetch({
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(['_1_1']),
      [convPath('_1_1')]: longThread('_1_1', 1),
    });
    expect(await collectKingLmsMessages(fetchFn)).toHaveLength(1);
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('keeps the newest message when the thread cannot be opened', async () => {
    const fetchFn = fakeFetch({
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(['_1_1']),
      [convPath('_1_1')]: longThread('_1_1', 3),
      [threadPath('_1_1', 'conv_1_1', 0)]: { status: 500 },
    });
    const items = await collectKingLmsMessages(fetchFn);
    expect(items?.map((item) => item.messageId)).toEqual(['msg_1_1-2']);
  });

  it('keeps the pages it read when a later page fails', async () => {
    const fetchFn = fakeFetch({
      [`${SUMMARY}?limit=25&offset=0`]: summaryPage(['_1_1']),
      [convPath('_1_1')]: longThread('_1_1', 60),
      [threadPath('_1_1', 'conv_1_1', 0)]: threadPage('_1_1', 0, 50, '/next'),
      [threadPath('_1_1', 'conv_1_1', 50)]: new TypeError('Failed to fetch'),
    });
    expect(await collectKingLmsMessages(fetchFn)).toHaveLength(50);
  });

  it('stores only the newest messages when there are very many', async () => {
    const ids = ['_1_1', '_2_1', '_3_1', '_4_1', '_5_1'];
    const routes: Routes = { [`${SUMMARY}?limit=25&offset=0`]: summaryPage(ids) };
    for (const [i, id] of ids.entries()) {
      routes[convPath(id)] = longThread(id, 50);
      routes[threadPath(id, `conv${id}`, 0)] = threadPage(id, 0, 50, '', i + 1);
    }
    const items = await collectKingLmsMessages(fakeFetch(routes));
    expect(items).toHaveLength(KING_LMS_MESSAGES_STORE_MAX);
    // いちばん古いコースの分が落ちる
    expect(items?.some((item) => item.courseId === '_1_1')).toBe(false);
    expect(items![0].postDate > items!.at(-1)!.postDate).toBe(true);
  });

  it('returns an empty list when there are no courses', async () => {
    const fetchFn = fakeFetch({ [`${SUMMARY}?limit=25&offset=0`]: summaryPage([]) });
    expect(await collectKingLmsMessages(fetchFn)).toEqual([]);
  });
});
