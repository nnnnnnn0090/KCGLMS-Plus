import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PORTAL_SYNC_LEDGER_KEY, SK } from '../../contract/storage-keys';

let stored: Record<string, unknown> = {};
const setDefaults = vi.fn(async (values: Record<string, unknown>) => {
  stored = { ...stored, ...values };
});

vi.mock('../../platform/storage/client', () => ({
  storageClient: {
    setDefaults,
    get: vi.fn(async (keys: string[]) => {
      const out: Record<string, unknown> = {};
      for (const key of keys) if (key in stored) out[key] = stored[key];
      return out;
    }),
    set: vi.fn(async (values: Record<string, unknown>) => {
      stored = { ...stored, ...values };
    }),
  },
}));

const { settleUiFontDefault } = await import('./font-default');

const LEDGER = { version: 1, space: null, adoptRemote: false, syncedClock: 0 };

beforeEach(() => {
  stored = {};
  setDefaults.mockClear();
});

describe('settleUiFontDefault', () => {
  it('uses the new default for a fresh install and remembers it', async () => {
    await settleUiFontDefault('install');
    expect(stored[SK.font]).toBeUndefined();
    expect(stored[SK.uiFontDefaultSeen]).toBe('ibm-plex-sans-jp');
  });

  it('keeps M PLUS for someone updating who never chose a font', async () => {
    stored[PORTAL_SYNC_LEDGER_KEY] = LEDGER;
    await settleUiFontDefault('update');
    expect(setDefaults).toHaveBeenCalledWith({ [SK.font]: 'mplus-rounded-1c' });
    expect(stored[SK.uiFontDefaultSeen]).toBe('ibm-plex-sans-jp');
  });

  it('does nothing more on later updates', async () => {
    await settleUiFontDefault('install');
    stored[PORTAL_SYNC_LEDGER_KEY] = LEDGER;
    await settleUiFontDefault('update');
    expect(setDefaults).not.toHaveBeenCalled();
    expect(stored[SK.font]).toBeUndefined();
  });

  it('leaves a chosen font alone', async () => {
    stored = { [PORTAL_SYNC_LEDGER_KEY]: LEDGER, [SK.font]: 'noto-sans-jp' };
    await settleUiFontDefault('update');
    expect(setDefaults).not.toHaveBeenCalled();
    expect(stored[SK.font]).toBe('noto-sans-jp');
  });
});
