import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SK } from '../../contract/storage-keys';
import { SYNC_HASH } from '../../contract/sync';

let stored: Record<string, unknown> = {};
let onMessagesPage = false;
const redirectAfterSync = vi.fn(async (_kind: string, _hash: string) => {});
const mountSyncOverlay = vi.fn();
const mountLoginHint = vi.fn();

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
vi.mock('./bridge-overlay-ui', () => ({
  SYNC_OVERLAY_THEME_KEYS: [],
  mountLoginHint: (...args: unknown[]) => mountLoginHint(...args),
  mountSyncOverlay: (...args: unknown[]) => mountSyncOverlay(...args),
  removeSyncOverlay: vi.fn(),
  syncOverlayThemeFrom: () => undefined,
  updateSyncOverlayMessage: vi.fn(),
}));
vi.mock('./bridge-redirect-flow', () => ({
  clearAllSyncTimers: vi.fn(),
  redirectAfterSync: (kind: string, hash: string) => redirectAfterSync(kind, hash),
  startSyncTimer: vi.fn(),
}));
vi.mock('./bridge-urls', () => ({
  isCoursePage: () => false,
  isLoginRedirectPage: () => false,
  isAssignmentSyncPage: () => false,
  isMessagesSyncPage: () => onMessagesPage,
}));

const { saveKingLmsMessages, cancelPendingForLoginRedirect } =
  await import('./bridge-storage-sync');

const ITEMS = [{ courseId: '_1_1', conversationId: '_2_1' }];

beforeEach(() => {
  stored = {};
  onMessagesPage = false;
  redirectAfterSync.mockClear();
  mountSyncOverlay.mockClear();
  mountLoginHint.mockClear();
});

describe('saveKingLmsMessages', () => {
  it('saves quietly when no sync is waiting (the user just opened the page)', async () => {
    await saveKingLmsMessages(ITEMS, 5);
    expect(stored[SK.kingLmsMessages]).toEqual({ items: ITEMS, capturedAt: 5 });
    expect(redirectAfterSync).not.toHaveBeenCalled();
    expect(mountSyncOverlay).not.toHaveBeenCalled();
  });

  it('saves and returns to the portal during a sync', async () => {
    stored[SK.kingLmsMessagesSyncPending] = true;
    await saveKingLmsMessages(ITEMS, 5);
    expect(stored[SK.kingLmsMessages]).toEqual({ items: ITEMS, capturedAt: 5 });
    expect(redirectAfterSync).toHaveBeenCalledWith('messages', SYNC_HASH.messagesDone);
  });

  it('keeps the saved list and reports the failure during a sync', async () => {
    stored = { [SK.kingLmsMessagesSyncPending]: true, [SK.kingLmsMessages]: 'old' };
    await saveKingLmsMessages([], 5, 'error');
    expect(stored[SK.kingLmsMessages]).toBe('old');
    expect(redirectAfterSync).toHaveBeenCalledWith('messages', SYNC_HASH.messagesError);
  });

  it('ignores a failure when no sync is waiting', async () => {
    stored[SK.kingLmsMessages] = 'old';
    await saveKingLmsMessages([], 5, 'error');
    expect(stored[SK.kingLmsMessages]).toBe('old');
    expect(redirectAfterSync).not.toHaveBeenCalled();
  });

  it('continues a sync that was interrupted by the login page', async () => {
    onMessagesPage = true;
    stored = {
      [SK.kingLmsMessagesSyncAwaitPage]: true,
      [SK.kingLmsMessagesSyncReturnUrl]: 'https://home.kcg.ac.jp/portal/',
    };
    await saveKingLmsMessages(ITEMS, 5);
    expect(stored[SK.kingLmsMessagesSyncAwaitPage]).toBe(false);
    expect(stored[SK.kingLmsMessagesSyncPending]).toBe(true);
    expect(redirectAfterSync).toHaveBeenCalledWith('messages', SYNC_HASH.messagesDone);
  });
});

describe('cancelPendingForLoginRedirect', () => {
  it('waits for the messages page after login', async () => {
    stored = {
      [SK.kingLmsMessagesSyncPending]: true,
      [SK.kingLmsMessagesSyncReturnUrl]: 'https://home.kcg.ac.jp/portal/',
    };
    await cancelPendingForLoginRedirect();
    expect(stored[SK.kingLmsMessagesSyncPending]).toBe(false);
    expect(stored[SK.kingLmsMessagesSyncAwaitPage]).toBe(true);
    expect(mountLoginHint).toHaveBeenCalledWith('messages', 'ja');
  });
});
