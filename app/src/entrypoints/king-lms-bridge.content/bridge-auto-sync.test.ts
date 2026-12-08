import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KING_LMS_AUTO_SYNC, KING_LMS_HOOK } from '../../contract/messages';
import { SK } from '../../contract/storage-keys';
import type { PageMessage } from '../../platform/messaging/types';

let stored: Record<string, unknown> = {};
let page: 'calendar' | 'messages' | 'loginRedirect' | 'other' = 'other';
let whoamiAnswer: unknown = { auto: true };
const sent: unknown[] = [];

vi.mock('../../services/storage', () => ({
  default: {
    get: vi.fn(async (keys: string | string[]) => {
      const out: Record<string, unknown> = {};
      for (const key of Array.isArray(keys) ? keys : [keys]) out[key] = stored[key];
      return out;
    }),
    set: vi.fn(async (values: Record<string, unknown>) => {
      stored = { ...stored, ...values };
    }),
  },
}));
vi.mock('../../platform/messaging/runtime', () => ({
  sendRuntimeMessage: vi.fn(async (message: { type: string }) => {
    sent.push(message);
    return message.type === KING_LMS_AUTO_SYNC.whoami ? whoamiAnswer : null;
  }),
}));
vi.mock('./bridge-urls', () => ({
  isAssignmentSyncPage: () => page === 'calendar',
  isMessagesSyncPage: () => page === 'messages',
  isLoginRedirectPage: () => page === 'loginRedirect',
}));

const RUN = {
  runId: 'r1',
  tabId: 9,
  steps: ['assignments', 'messages'],
  index: 0,
  startedAt: Date.now(),
};
const SOURCE = KING_LMS_HOOK.source;

async function load() {
  vi.resetModules();
  return import('./bridge-auto-sync');
}

beforeEach(() => {
  stored = {};
  page = 'other';
  whoamiAnswer = { auto: true };
  sent.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('detectAutoSyncTab', () => {
  it('does not wake the background when no automatic update is running', async () => {
    const { detectAutoSyncTab } = await load();
    expect(await detectAutoSyncTab()).toBe(false);
    expect(sent).toEqual([]);
  });

  it('asks the background once while an update is running', async () => {
    stored[SK.kingLmsAutoSyncRun] = RUN;
    const { detectAutoSyncTab } = await load();
    expect(await detectAutoSyncTab()).toBe(true);
    expect(await detectAutoSyncTab()).toBe(true);
    expect(sent).toEqual([{ type: KING_LMS_AUTO_SYNC.whoami }]);
  });

  it('is a normal tab when the background says so or does not answer', async () => {
    stored[SK.kingLmsAutoSyncRun] = RUN;
    whoamiAnswer = { auto: false };
    expect(await (await load()).detectAutoSyncTab()).toBe(false);
    whoamiAnswer = null;
    expect(await (await load()).detectAutoSyncTab()).toBe(false);
  });
});

describe('handleAutoSyncHookMessage', () => {
  it('saves assignments and reports the step as done', async () => {
    const { handleAutoSyncHookMessage } = await load();
    await handleAutoSyncHookMessage({
      type: KING_LMS_HOOK.assignmentDuePostType,
      source: SOURCE,
      items: [],
      capturedAt: 42,
    } as PageMessage);
    expect(stored[SK.kingLmsAssignmentDue]).toEqual({ items: [], capturedAt: 42 });
    expect(sent).toEqual([{ type: KING_LMS_AUTO_SYNC.stepDone, step: 'assignments' }]);
  });

  it('keeps saved assignments when reading failed or nothing changed', async () => {
    stored[SK.kingLmsAssignmentDue] = { items: ['old'], capturedAt: 1 };
    const { handleAutoSyncHookMessage } = await load();
    for (const extra of [{ captureState: 'error' }, { assignmentSyncNoOp: true }]) {
      await handleAutoSyncHookMessage({
        type: KING_LMS_HOOK.assignmentDuePostType,
        source: SOURCE,
        items: [],
        capturedAt: 2,
        ...extra,
      } as PageMessage);
    }
    expect(stored[SK.kingLmsAssignmentDue]).toEqual({ items: ['old'], capturedAt: 1 });
    expect(sent).toHaveLength(2);
  });

  it('saves messages unless reading failed', async () => {
    const { handleAutoSyncHookMessage } = await load();
    await handleAutoSyncHookMessage({
      type: KING_LMS_HOOK.messagesPostType,
      source: SOURCE,
      items: [],
      capturedAt: 7,
      captureState: 'error',
    } as PageMessage);
    expect(stored[SK.kingLmsMessages]).toBeUndefined();
    await handleAutoSyncHookMessage({
      type: KING_LMS_HOOK.messagesPostType,
      source: SOURCE,
      items: [],
      capturedAt: 8,
    } as PageMessage);
    expect(stored[SK.kingLmsMessages]).toEqual({ items: [], capturedAt: 8 });
    expect(sent).toEqual([
      { type: KING_LMS_AUTO_SYNC.stepDone, step: 'messages' },
      { type: KING_LMS_AUTO_SYNC.stepDone, step: 'messages' },
    ]);
  });

  it('saves the course list without moving on', async () => {
    const { handleAutoSyncHookMessage } = await load();
    const courses = [{ displayName: 'A', externalAccessUrl: null }];
    await handleAutoSyncHookMessage({
      type: KING_LMS_HOOK.coursesPostType,
      source: SOURCE,
      courses,
    } as PageMessage);
    expect(stored[SK.kingLmsCourses]).toEqual(courses);
    expect(sent).toEqual([]);
  });

  it('gives up when King LMS asks to sign in', async () => {
    const { handleAutoSyncHookMessage } = await load();
    await handleAutoSyncHookMessage({
      type: KING_LMS_HOOK.syncAbortType,
      source: SOURCE,
    } as PageMessage);
    expect(sent).toEqual([{ type: KING_LMS_AUTO_SYNC.abort }]);
  });
});

describe('initAutoSyncPage', () => {
  it('gives up on the sign-in redirect page', async () => {
    page = 'loginRedirect';
    (await load()).initAutoSyncPage();
    expect(sent).toEqual([{ type: KING_LMS_AUTO_SYNC.abort }]);
  });

  it('moves on after the time limit when King LMS does not answer', async () => {
    vi.useFakeTimers();
    page = 'messages';
    (await load()).initAutoSyncPage();
    vi.advanceTimersByTime(119_999);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(sent).toEqual([{ type: KING_LMS_AUTO_SYNC.stepDone, step: 'messages' }]);
  });

  it('stops counting once the step is done', async () => {
    vi.useFakeTimers();
    page = 'calendar';
    const mod = await load();
    mod.initAutoSyncPage();
    await mod.handleAutoSyncHookMessage({
      type: KING_LMS_HOOK.assignmentDuePostType,
      source: SOURCE,
      items: [],
      capturedAt: 1,
    } as PageMessage);
    vi.advanceTimersByTime(200_000);
    expect(sent).toEqual([{ type: KING_LMS_AUTO_SYNC.stepDone, step: 'assignments' }]);
  });

  it('does nothing on other King LMS pages', async () => {
    vi.useFakeTimers();
    (await load()).initAutoSyncPage();
    vi.advanceTimersByTime(200_000);
    expect(sent).toEqual([]);
  });
});
