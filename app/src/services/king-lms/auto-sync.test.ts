import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KING_LMS_AUTO_SYNC } from '../../contract/messages';
import { SK } from '../../contract/storage-keys';
import { KING_LMS_ASSIGNMENT_SYNC_URL, KING_LMS_MESSAGES_SYNC_URL } from '../../contract/sync';

let stored: Record<string, unknown> = {};
let openTabs = new Set<number>();
let nextTabId = 100;
let rejectIndex = false;

vi.mock('../../platform/storage/client', () => ({
  storageClient: {
    get: vi.fn(async (keys: string | string[]) => {
      const out: Record<string, unknown> = {};
      for (const key of Array.isArray(keys) ? keys : [keys]) {
        if (key in stored) out[key] = stored[key];
      }
      return out;
    }),
    set: vi.fn(async (values: Record<string, unknown>) => {
      stored = { ...stored, ...values };
    }),
    remove: vi.fn(async (keys: string | string[]) => {
      for (const key of Array.isArray(keys) ? keys : [keys]) delete stored[key];
    }),
  },
}));

const tabs = {
  create: vi.fn(async (props: { url: string; active: boolean; index?: number }) => {
    if (rejectIndex && props.index !== undefined) throw new Error('index not supported');
    const id = nextTabId++;
    openTabs.add(id);
    return { id };
  }),
  update: vi.fn(async (_id: number, _props: { url: string }) => ({})),
  remove: vi.fn(async (id: number) => {
    openTabs.delete(id);
  }),
  get: vi.fn(async (id: number) => {
    if (!openTabs.has(id)) throw new Error('no tab');
    return { id };
  }),
};
(globalThis as unknown as { browser: unknown }).browser = { tabs };

const { handleKingLmsAutoSyncMessage, kingLmsAutoSyncTask } = await import('./auto-sync');

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const portal = { tab: { id: 1, index: 4 } };

function send(message: unknown, sender: object = portal, nowMs = NOW) {
  return handleKingLmsAutoSyncMessage(message, sender, nowMs);
}

const start = (nowMs = NOW) => send({ type: KING_LMS_AUTO_SYNC.start }, portal, nowMs);
const run = () => stored[SK.kingLmsAutoSyncRun] as { tabId: number; index: number; runId: string };

beforeEach(() => {
  stored = {
    [SK.autoSyncKingLmsAssignments]: true,
    [SK.autoSyncKingLmsMessages]: true,
  };
  openTabs = new Set([1]);
  nextTabId = 100;
  rejectIndex = false;
  for (const fn of Object.values(tabs)) fn.mockClear();
});

describe('starting', () => {
  it('opens one tab next to the portal without switching to it', async () => {
    const result = await start();
    expect(result).toEqual({ started: true, runId: expect.any(String), timeoutMs: 270_000 });
    expect(tabs.create).toHaveBeenCalledWith({
      url: KING_LMS_ASSIGNMENT_SYNC_URL,
      active: false,
      index: 5,
    });
    expect(run()).toMatchObject({ tabId: 100, steps: ['assignments', 'messages'], index: 0 });
    expect(stored[SK.kingLmsAutoSyncAttemptAt]).toEqual({ assignments: NOW, messages: NOW });
  });

  it('falls back to the end of the tab strip when a position cannot be given', async () => {
    rejectIndex = true;
    await start();
    expect(tabs.create).toHaveBeenLastCalledWith({
      url: KING_LMS_ASSIGNMENT_SYNC_URL,
      active: false,
    });
    expect(run().tabId).toBe(100);
  });

  it('opens nothing while both switches are off', async () => {
    stored = {};
    expect(await start()).toEqual({ started: false });
    expect(tabs.create).not.toHaveBeenCalled();
  });

  it('starts with messages when only messages are stale', async () => {
    stored[SK.kingLmsAssignmentDue] = { items: [], capturedAt: NOW - 5 * MIN };
    await start();
    expect(tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({ url: KING_LMS_MESSAGES_SYNC_URL }),
    );
    expect(stored[SK.kingLmsAutoSyncAttemptAt]).toEqual({ messages: NOW });
  });

  it('does not try again within 15 minutes of the last try', async () => {
    await start();
    await send({ type: KING_LMS_AUTO_SYNC.timeout, runId: run().runId });
    tabs.create.mockClear();
    expect(await start(NOW + 10 * MIN)).toEqual({ started: false });
    expect(tabs.create).not.toHaveBeenCalled();
    expect((await start(NOW + 16 * MIN)) as { started: boolean }).toMatchObject({ started: true });
  });

  it('does not open a second tab while one is still working', async () => {
    await start();
    stored[SK.kingLmsAutoSyncAttemptAt] = {};
    expect(await start(NOW + MIN)).toEqual({ started: false });
    expect(tabs.create).toHaveBeenCalledOnce();
  });

  it('handles two portal tabs asking at the same time one after the other', async () => {
    const [a, b] = await Promise.all([start(), start()]);
    expect([a, b].filter((r) => (r as { started: boolean }).started)).toHaveLength(1);
    expect(tabs.create).toHaveBeenCalledOnce();
  });

  it('closes a stuck tab from an old run and starts over', async () => {
    await start();
    stored[SK.kingLmsAutoSyncAttemptAt] = {};
    const later = NOW + 20 * MIN;
    expect(await start(later)).toMatchObject({ started: true });
    expect(tabs.remove).toHaveBeenCalledWith(100);
    expect(run().tabId).toBe(101);
  });
});

describe('progress', () => {
  const autoTab = { tab: { id: 100 } };

  it('answers whether a tab is the automatic one', async () => {
    await start();
    expect(await send({ type: KING_LMS_AUTO_SYNC.whoami }, autoTab)).toEqual({ auto: true });
    expect(await send({ type: KING_LMS_AUTO_SYNC.whoami }, { tab: { id: 55 } })).toEqual({
      auto: false,
    });
  });

  it('moves on to messages, then closes the tab', async () => {
    await start();
    await send({ type: KING_LMS_AUTO_SYNC.stepDone, step: 'assignments' }, autoTab);
    expect(tabs.update).toHaveBeenCalledWith(100, { url: KING_LMS_MESSAGES_SYNC_URL });
    expect(run().index).toBe(1);

    await send({ type: KING_LMS_AUTO_SYNC.stepDone, step: 'messages' }, autoTab);
    expect(tabs.remove).toHaveBeenCalledWith(100);
    expect(stored[SK.kingLmsAutoSyncRun]).toBeUndefined();
  });

  it('ignores reports from other tabs and for a step that is not running', async () => {
    await start();
    await send({ type: KING_LMS_AUTO_SYNC.stepDone, step: 'assignments' }, { tab: { id: 55 } });
    await send({ type: KING_LMS_AUTO_SYNC.stepDone, step: 'messages' }, autoTab);
    expect(tabs.update).not.toHaveBeenCalled();
    expect(tabs.remove).not.toHaveBeenCalled();
    expect(run().index).toBe(0);
  });

  it('closes the tab when King LMS asks to sign in', async () => {
    await start();
    await send({ type: KING_LMS_AUTO_SYNC.abort }, autoTab);
    expect(tabs.remove).toHaveBeenCalledWith(100);
    expect(stored[SK.kingLmsAutoSyncRun]).toBeUndefined();
  });

  it('closes the tab when the portal says time is up, but only for the same run', async () => {
    await start();
    await send({ type: KING_LMS_AUTO_SYNC.timeout, runId: 'someone-else' });
    expect(tabs.remove).not.toHaveBeenCalled();
    await send({ type: KING_LMS_AUTO_SYNC.timeout, runId: run().runId });
    expect(tabs.remove).toHaveBeenCalledWith(100);
  });
});

describe('messages that are not for this feature', () => {
  it('leaves them to other listeners', () => {
    expect(kingLmsAutoSyncTask({ type: 'somethingElse' }, portal)).toBeNull();
    expect(kingLmsAutoSyncTask('hello', portal)).toBeNull();
    expect(
      kingLmsAutoSyncTask({ type: KING_LMS_AUTO_SYNC.stepDone, step: 'grades' }, portal),
    ).toBeNull();
  });
});
