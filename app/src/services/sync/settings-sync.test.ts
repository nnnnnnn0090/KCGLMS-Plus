/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PORTAL_ORIGIN } from '../../contract/origins';
import { PORTAL_SYNC_STATUS_KEY, type PortalSyncStatus } from '../../contract/portal-sync-status';
import { SK } from '../../contract/storage-keys';
import { installChromeStorageMock } from '../../test-support/chrome-storage-mock';

const engine = vi.hoisted(() => ({
  runPortalSync: vi.fn(),
  deletePortalSyncRemote: vi.fn(),
}));
const ledger = vi.hoisted(() => ({
  ensurePortalSyncLedger: vi.fn(async () => undefined),
  hasPendingPortalSyncChanges: vi.fn(async () => true),
  restorePortalSyncBackup: vi.fn(async () => true),
}));
const links = vi.hoisted(() => ({ fetchPortalUserLinks: vi.fn() }));

vi.mock('./engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./engine')>()),
  ...engine,
}));
vi.mock('../../platform/storage/portal-sync-ledger', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../platform/storage/portal-sync-ledger')>()),
  ...ledger,
}));
vi.mock('../portal/user-html-link', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../portal/user-html-link')>()),
  ...links,
}));

type SettingsSync = typeof import('./settings-sync');

let stored: Record<string, unknown>;
let sync: SettingsSync;

const ok = (over: Record<string, unknown> = {}) => ({
  ok: true,
  wrote: false,
  usedRows: 3,
  received: {},
  sent: {},
  ...over,
});
const status = () => stored[PORTAL_SYNC_STATUS_KEY] as PortalSyncStatus;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  stored = { [SK.syncViaMyLinks]: true };
  installChromeStorageMock(stored);
  vi.stubGlobal('location', new URL(`${PORTAL_ORIGIN}/portal/`));
  engine.runPortalSync.mockReset().mockResolvedValue(ok());
  engine.deletePortalSyncRemote.mockReset();
  links.fetchPortalUserLinks.mockReset();
  sync = await import('./settings-sync');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('syncPortalSettingsNow', () => {
  it('does nothing away from the portal or while sync is off', async () => {
    vi.stubGlobal('location', new URL('https://example.com/'));
    await sync.syncPortalSettingsNow();
    vi.stubGlobal('location', new URL(`${PORTAL_ORIGIN}/portal/`));
    stored[SK.syncViaMyLinks] = false;
    await sync.syncPortalSettingsNow();
    expect(engine.runPortalSync).not.toHaveBeenCalled();
    expect(sync.canSyncPortalSettingsHere()).toBe(true);
  });

  it('records a successful sync, and an event only when something changed', async () => {
    await sync.syncPortalSettingsNow();
    expect(status()).toMatchObject({ issue: null, usedRows: 3, syncingSince: null });
    expect(status().history).toEqual([]);

    engine.runPortalSync.mockResolvedValueOnce(ok({ received: { [SK.theme]: 1 } }));
    await sync.syncPortalSettingsNow();
    expect(status().history[0]).toMatchObject({ kind: 'synced', received: { [SK.theme]: 1 } });
  });

  it('names the event after the choice the user made', async () => {
    await sync.resolvePortalSyncChoice('remote');
    expect(engine.runPortalSync).toHaveBeenLastCalledWith(expect.anything(), 'use-remote');
    expect(status().history[0]?.kind).toBe('used-remote');
  });

  it('merges overlapping calls into one rerun', async () => {
    let release!: () => void;
    engine.runPortalSync.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve(ok()))),
    );
    const first = sync.syncPortalSettingsNow();
    await vi.advanceTimersByTimeAsync(0);
    const second = sync.syncPortalSettingsNow();
    const third = sync.syncPortalSettingsNow();
    await vi.advanceTimersByTimeAsync(0);
    release();
    await Promise.all([first, second, third]);
    expect(engine.runPortalSync).toHaveBeenCalledTimes(2);
  });

  it('checks again a while after it wrote', async () => {
    engine.runPortalSync.mockResolvedValueOnce(ok({ wrote: true }));
    await sync.syncPortalSettingsNow();
    expect(engine.runPortalSync).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(engine.runPortalSync).toHaveBeenCalledTimes(2);
  });

  it('stays quiet about the first network failures, then shows them, retrying each time', async () => {
    engine.runPortalSync.mockResolvedValue({ ok: false, issue: 'network', detail: 'offline' });
    await sync.syncPortalSettingsNow();
    expect(status().issue).toBeNull();
    expect(status().nextRetryAt).toBeGreaterThan(Date.now());

    await vi.advanceTimersByTimeAsync(5_000);
    expect(engine.runPortalSync).toHaveBeenCalledTimes(2);
    expect(status().issue).toBeNull();

    await vi.advanceTimersByTimeAsync(30_000);
    expect(engine.runPortalSync).toHaveBeenCalledTimes(3);
    expect(status()).toMatchObject({ issue: 'network', detail: 'offline' });
    expect(status().history[0]).toMatchObject({ kind: 'failed', issue: 'network' });
  });

  it('turns a thrown error into an unexpected failure', async () => {
    engine.runPortalSync.mockRejectedValueOnce(new Error('boom'));
    await sync.syncPortalSettingsNow();
    expect(status().issue).toBe('unexpected');
  });

  it('asks the user without logging a failure, and does not retry', async () => {
    engine.runPortalSync.mockResolvedValueOnce({
      ok: false,
      issue: 'needs-choice',
      choice: { kind: 'join', replaced: 2 },
    });
    await sync.syncPortalSettingsNow();
    expect(status()).toMatchObject({
      issue: 'needs-choice',
      choice: { kind: 'join', replaced: 2 },
      nextRetryAt: null,
    });
    expect(status().history).toEqual([]);
  });
});

describe('turning sync on and off', () => {
  it('turning off clears the problem; turning on resumes from this device', async () => {
    stored[PORTAL_SYNC_STATUS_KEY] = { version: 1, issue: 'network', history: [] };
    await sync.setPortalMyLinksSyncEnabled(false);
    expect(stored[SK.syncViaMyLinks]).toBe(false);
    expect(status().issue).toBeNull();
    expect(engine.runPortalSync).not.toHaveBeenCalled();

    await sync.setPortalMyLinksSyncEnabled(true);
    expect(await sync.getPortalMyLinksSyncEnabled()).toBe(true);
    expect(engine.runPortalSync).toHaveBeenLastCalledWith(expect.anything(), 'resume');
  });

  it('the explicit actions turn sync on with their own mode', async () => {
    stored[SK.syncViaMyLinks] = false;
    await sync.alignWithPortalSyncData();
    expect(engine.runPortalSync).toHaveBeenLastCalledWith(expect.anything(), 'use-remote');
    await sync.resumePortalSyncFromThisDevice();
    expect(engine.runPortalSync).toHaveBeenLastCalledWith(expect.anything(), 'resume');
    await sync.restartPortalSyncFromThisDevice();
    expect(engine.runPortalSync).toHaveBeenLastCalledWith(expect.anything(), 'restart');
    expect(stored[SK.syncViaMyLinks]).toBe(true);
  });
});

describe('deletePortalSyncData', () => {
  it('turns sync off only after the delete worked', async () => {
    engine.deletePortalSyncRemote.mockResolvedValueOnce({ ok: false, issue: 'save-failed' });
    expect(await sync.deletePortalSyncData()).toEqual({
      ok: false,
      issue: 'save-failed',
      detail: undefined,
    });
    expect(stored[SK.syncViaMyLinks]).toBe(true);

    engine.deletePortalSyncRemote.mockResolvedValueOnce({ ok: true });
    expect(await sync.deletePortalSyncData()).toEqual({ ok: true });
    expect(stored[SK.syncViaMyLinks]).toBe(false);
    expect(status()).toMatchObject({ usedRows: 0 });
    expect(status().history[0]?.kind).toBe('deleted');
  });
});

describe('detectPortalSyncData', () => {
  it('looks for a live marker link and treats errors as none', async () => {
    links.fetchPortalUserLinks.mockResolvedValueOnce([]);
    expect(await sync.detectPortalSyncData()).toBe(false);
    links.fetchPortalUserLinks.mockRejectedValueOnce(new Error('offline'));
    expect(await sync.detectPortalSyncData()).toBe(false);
  });
});

describe('restorePortalSyncBackup', () => {
  it('logs the restore when it worked', async () => {
    expect(await sync.restorePortalSyncBackup('b1')).toBe(true);
    expect(status().history[0]?.kind).toBe('restored');
    ledger.restorePortalSyncBackup.mockResolvedValueOnce(false);
    expect(await sync.restorePortalSyncBackup('b2')).toBe(false);
  });
});

describe('ensurePortalExtensionBootstrapped', () => {
  it('clears a sync left half-done, syncs once, and syncs again after local changes', async () => {
    stored[PORTAL_SYNC_STATUS_KEY] = { version: 1, syncingSince: 1, history: [] };
    await sync.ensurePortalExtensionBootstrapped();
    await sync.ensurePortalExtensionBootstrapped();
    expect(engine.runPortalSync).toHaveBeenCalledTimes(1);
    expect(status().syncingSince).toBeNull();

    const { storageClient } = await import('../../platform/storage/client');
    await storageClient.set({ [SK.theme]: 'ocean' });
    await vi.advanceTimersByTimeAsync(1_500);
    expect(engine.runPortalSync).toHaveBeenCalledTimes(2);
  });
});
