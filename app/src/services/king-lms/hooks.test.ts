/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KING_LMS_HOOK } from '../../contract/messages';
import { KING_LMS_ORIGIN } from '../../contract/origins';
import { TIMING } from '../../contract/timing';

const collectKingLmsMessages = vi.hoisted(() => vi.fn());
const appendKingLmsApiCapture = vi.hoisted(() => vi.fn());

vi.mock('./messages', () => ({ collectKingLmsMessages }));
vi.mock('./api-capture', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api-capture')>()),
  appendKingLmsApiCapture,
}));
vi.mock('../../domain/king-lms/gradebook-submission', () => ({
  enrichDueItemsWithSubmissionStatus: vi.fn(
    async (
      items: object[],
      _fetch: unknown,
      _signal: unknown,
      onProgress?: (done: number, total: number) => void,
    ) => {
      onProgress?.(items.length, items.length);
      return items.map((item) => ({ ...item, submitted: true }));
    },
  ),
}));

const GRADABLE = 'blackboard.platform.gradebook2.GradableItem';
const dueRow = (title: string) => ({
  itemSourceType: GRADABLE,
  calendarId: 'c1',
  itemSourceId: title,
  title,
  endDate: '2026-12-20T14:59:00.000Z',
  calendarNameLocalizable: { rawValue: 'Course' },
});

const json = (body: unknown, ok = true) =>
  ({
    ok,
    json: async () => body,
    clone() {
      return this;
    },
  }) as unknown as Response;

let location: URL;
let pageFetch: ReturnType<typeof vi.fn>;
let posted: Array<Record<string, unknown>>;
const saved = {
  fetch: window.fetch,
  open: XMLHttpRequest.prototype.open,
  send: XMLHttpRequest.prototype.send,
  pushState: history.pushState,
  replaceState: history.replaceState,
};

/** フックを入れたあとに、ページがその URL を開いた状態にする */
async function install(path: string) {
  location = new URL(path, KING_LMS_ORIGIN);
  vi.stubGlobal('location', location);
  const { installKingLmsHook } = await import('./hooks');
  installKingLmsHook();
}

const postedOf = (type: string) => posted.filter((m) => m.type === type);

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  posted = [];
  vi.spyOn(window, 'postMessage').mockImplementation((message: unknown) => {
    posted.push(message as Record<string, unknown>);
  });
  pageFetch = vi.fn(async () => json({ results: [] }));
  window.fetch = pageFetch as unknown as typeof fetch;
  XMLHttpRequest.prototype.open = vi.fn();
  XMLHttpRequest.prototype.send = vi.fn();
  collectKingLmsMessages.mockReset();
  appendKingLmsApiCapture.mockReset();
});

afterEach(() => {
  Object.assign(window, { fetch: saved.fetch });
  Object.assign(XMLHttpRequest.prototype, { open: saved.open, send: saved.send });
  Object.assign(history, { pushState: saved.pushState, replaceState: saved.replaceState });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('installKingLmsHook on the calendar page', () => {
  it('fetches the whole sync range itself and sends the due items with their status', async () => {
    pageFetch.mockResolvedValueOnce(json({ results: [dueRow('A'), dueRow('A'), { x: 1 }] }));
    await install('/ultra/calendar');

    expect(String(pageFetch.mock.calls[0]?.[0])).toContain(
      '/learn/api/v1/calendars/calendarItems?since=',
    );
    expect(postedOf(KING_LMS_HOOK.assignmentProgressType)[0]).toMatchObject({ step: 'calendar' });

    await vi.advanceTimersByTimeAsync(TIMING.kingLmsCalendarFlushDebounceMs);
    const [due] = postedOf(KING_LMS_HOOK.assignmentDuePostType);
    expect(due).toMatchObject({ source: KING_LMS_HOOK.source });
    expect(due?.items).toEqual([expect.objectContaining({ title: 'A', submitted: true })]);
    expect(postedOf(KING_LMS_HOOK.assignmentProgressType)[1]).toMatchObject({
      step: 'status',
      done: 1,
      total: 1,
    });
  });

  it('says there is nothing to do when the range has no assignments', async () => {
    await install('/ultra/calendar');
    await vi.advanceTimersByTimeAsync(TIMING.kingLmsCalendarFlushDebounceMs);
    expect(postedOf(KING_LMS_HOOK.assignmentDuePostType)).toEqual([
      expect.objectContaining({ items: [], assignmentSyncNoOp: true }),
    ]);
  });

  it('reports a failure when its own fetch failed and the page fetch fails too', async () => {
    pageFetch.mockRejectedValueOnce(new Error('offline'));
    await install('/ultra/calendar');
    await vi.advanceTimersByTimeAsync(0);

    pageFetch.mockResolvedValueOnce(json(null, false));
    await window.fetch('/learn/api/v1/calendars/calendarItems?since=x');
    await vi.advanceTimersByTimeAsync(0);
    expect(postedOf(KING_LMS_HOOK.assignmentDuePostType)).toEqual([
      expect.objectContaining({ items: [], captureState: 'error' }),
    ]);
  });
});

describe('installKingLmsHook elsewhere', () => {
  it('passes the course list on from the page own fetch', async () => {
    await install('/ultra/stream');
    expect(pageFetch).not.toHaveBeenCalled();

    pageFetch.mockResolvedValueOnce(
      json({ results: [{ course: { displayName: 'Course', externalAccessUrl: 'https://x/' } }] }),
    );
    await window.fetch('/learn/api/v1/users/_1_1/memberships');
    await vi.advanceTimersByTimeAsync(0);
    expect(postedOf(KING_LMS_HOOK.coursesPostType)).toEqual([
      expect.objectContaining({
        courses: [{ displayName: 'Course', externalAccessUrl: 'https://x/' }],
      }),
    ]);
  });

  it('reads the course list from XHR too', async () => {
    await install('/ultra/stream');
    const xhr = new XMLHttpRequest();
    xhr.open('GET', '/learn/api/v1/users/_1_1/memberships');
    xhr.send();
    Object.defineProperty(xhr, 'status', { value: 200 });
    Object.defineProperty(xhr, 'responseText', {
      value: JSON.stringify({ results: [{ course: { displayName: 'X' } }] }),
    });
    xhr.dispatchEvent(new Event('load'));
    expect(postedOf(KING_LMS_HOOK.coursesPostType)[0]?.courses).toEqual([
      { displayName: 'X', externalAccessUrl: null },
    ]);
  });

  it('collects the messages once on the messages page, and reports when it cannot', async () => {
    collectKingLmsMessages.mockResolvedValueOnce([{ id: 'm1' }]);
    await install('/ultra/messages');
    await vi.advanceTimersByTimeAsync(0);
    expect(postedOf(KING_LMS_HOOK.messagesPostType)).toEqual([
      expect.objectContaining({ items: [{ id: 'm1' }] }),
    ]);

    history.pushState(null, '', '/somewhere');
    expect(collectKingLmsMessages).toHaveBeenCalledTimes(1);

    vi.resetModules();
    collectKingLmsMessages.mockResolvedValueOnce(null);
    await install('/ultra/messages');
    await vi.advanceTimersByTimeAsync(0);
    expect(postedOf(KING_LMS_HOOK.messagesPostType)[1]).toMatchObject({
      items: [],
      captureState: 'error',
    });
  });

  it('starts collecting when the page moves to the messages page', async () => {
    collectKingLmsMessages.mockResolvedValue([]);
    await install('/ultra/stream');
    expect(collectKingLmsMessages).not.toHaveBeenCalled();
    location.pathname = '/ultra/messages';
    history.pushState(null, '', '/x');
    expect(collectKingLmsMessages).toHaveBeenCalledTimes(1);
  });

  it('tells the bridge when the login has expired', async () => {
    await install('/?new_loc=%2Fultra');
    expect(postedOf(KING_LMS_HOOK.syncAbortType)).toEqual([
      expect.objectContaining({ reason: 'loginRedirect' }),
    ]);
  });
});
