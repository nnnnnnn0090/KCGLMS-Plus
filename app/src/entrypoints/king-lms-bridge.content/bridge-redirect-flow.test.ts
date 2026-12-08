import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SK } from '../../contract/storage-keys';
import { SYNC_HASH } from '../../contract/sync';

let stored: Record<string, unknown> = {};
const fakeWindow = { location: { href: '' } };
(globalThis as unknown as { window: unknown }).window = fakeWindow;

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
vi.mock('./bridge-overlay-ui', () => ({ removeSyncOverlay: vi.fn() }));

const { redirectAfterSync, startSyncTimer, clearAllSyncTimers } =
  await import('./bridge-redirect-flow');

const HOME = 'https://home.kcg.ac.jp/portal/';

beforeEach(() => {
  stored = {
    [SK.kingLmsMessagesSyncPending]: true,
    [SK.kingLmsMessagesSyncReturnUrl]: HOME,
  };
  fakeWindow.location.href = '';
});

describe('redirectAfterSync (messages)', () => {
  it('goes back to the home page and asks it to scroll to the messages panel', async () => {
    await redirectAfterSync('messages', SYNC_HASH.messagesDone);
    expect(stored[SK.portalScrollToMessagesOnce]).toBe(true);
    expect(stored[SK.kingLmsMessagesSyncPending]).toBe(false);
    expect(stored[SK.kingLmsMessagesSyncReturnUrl]).toBe('');
    expect(fakeWindow.location.href).toBe(`${HOME}#${SYNC_HASH.messagesDone}`);
  });

  it('scrolls back to the panel even when the import failed', async () => {
    await redirectAfterSync('messages', SYNC_HASH.messagesError);
    expect(stored[SK.portalScrollToMessagesOnce]).toBe(true);
    expect(fakeWindow.location.href).toBe(`${HOME}#${SYNC_HASH.messagesError}`);
  });

  it('does not ask to scroll when returning to another portal page', async () => {
    stored[SK.kingLmsMessagesSyncReturnUrl] = 'https://home.kcg.ac.jp/portal/kogi';
    await redirectAfterSync('messages', SYNC_HASH.messagesDone);
    expect(stored[SK.portalScrollToMessagesOnce]).toBeUndefined();
  });

  it('does nothing when no sync is waiting', async () => {
    stored[SK.kingLmsMessagesSyncPending] = false;
    await redirectAfterSync('messages', SYNC_HASH.messagesDone);
    expect(stored[SK.portalScrollToMessagesOnce]).toBeUndefined();
    expect(fakeWindow.location.href).toBe('');
  });
});

describe('redirectAfterSync (course / assignment)', () => {
  it('clears the course flags, including the wait for the course page', async () => {
    stored = {
      [SK.kingLmsSyncPending]: true,
      [SK.kingLmsSyncReturnUrl]: HOME,
      [SK.kingLmsSyncAwaitCourse]: true,
    };
    await redirectAfterSync('course', SYNC_HASH.courseDone);
    expect(stored[SK.kingLmsSyncPending]).toBe(false);
    expect(stored[SK.kingLmsSyncReturnUrl]).toBe('');
    expect(stored[SK.kingLmsSyncAwaitCourse]).toBe(false);
    expect(fakeWindow.location.href).toBe(`${HOME}#${SYNC_HASH.courseDone}`);
  });

  it('scrolls to the assignments only when they were imported', async () => {
    stored = {
      [SK.kingLmsAssignmentSyncPending]: true,
      [SK.kingLmsAssignmentSyncReturnUrl]: HOME,
    };
    await redirectAfterSync('assignment', SYNC_HASH.assignmentError);
    expect(stored[SK.portalScrollToAssignmentOnce]).toBeUndefined();

    stored[SK.kingLmsAssignmentSyncPending] = true;
    stored[SK.kingLmsAssignmentSyncReturnUrl] = HOME;
    await redirectAfterSync('assignment', SYNC_HASH.assignmentDone);
    expect(stored[SK.portalScrollToAssignmentOnce]).toBe(true);
  });
});

describe('startSyncTimer', () => {
  it('goes back with the timeout hash when the sync does not finish in time', async () => {
    vi.useFakeTimers();
    try {
      startSyncTimer('messages');
      await vi.runAllTimersAsync();
      expect(fakeWindow.location.href).toBe(`${HOME}#${SYNC_HASH.messagesTimeout}`);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does nothing once the timers are cleared', async () => {
    vi.useFakeTimers();
    try {
      startSyncTimer('messages');
      clearAllSyncTimers();
      await vi.runAllTimersAsync();
      expect(fakeWindow.location.href).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });
});
