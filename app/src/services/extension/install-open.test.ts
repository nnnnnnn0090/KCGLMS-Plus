import { beforeEach, describe, expect, it, vi } from 'vitest';

const repo = vi.hoisted(() => ({
  pending: false,
  getInstallOpenPending: vi.fn(),
  setInstallOpenPending: vi.fn(),
  clearInstallOpenPending: vi.fn(),
}));

vi.mock('../../platform/storage/repo', () => ({ storageRepo: repo }));

import { PORTAL_ORIGIN } from '../../contract/origins';
import { registerInstallOpenHandlers } from './install-open';

type Tab = { id?: number; url?: string };

let tabs: Tab[];
let onInstalled: ((details: { reason: string }) => void) | undefined;
let onStartup: (() => void) | undefined;
const tabsApi = {
  query: vi.fn(async () => tabs),
  reload: vi.fn(async () => undefined),
  update: vi.fn(async () => undefined),
  create: vi.fn(async () => undefined),
};

async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

beforeEach(() => {
  tabs = [];
  repo.pending = false;
  repo.getInstallOpenPending.mockImplementation(async () => repo.pending);
  repo.setInstallOpenPending.mockImplementation(async (v: boolean) => {
    repo.pending = v;
  });
  repo.clearInstallOpenPending.mockImplementation(async () => {
    repo.pending = false;
  });
  for (const fn of Object.values(tabsApi)) fn.mockClear();
  vi.stubGlobal('browser', {
    tabs: tabsApi,
    runtime: {
      onInstalled: { addListener: (fn: typeof onInstalled) => (onInstalled = fn) },
      onStartup: { addListener: (fn: typeof onStartup) => (onStartup = fn) },
    },
  });
  registerInstallOpenHandlers();
});

describe('registerInstallOpenHandlers', () => {
  it('opens the portal home after a fresh install and clears the reservation', async () => {
    onInstalled?.({ reason: 'install' });
    await settle();
    expect(tabsApi.create).toHaveBeenCalledWith({ url: `${PORTAL_ORIGIN}/portal/` });
    expect(repo.pending).toBe(false);
  });

  it('reloads an open portal tab instead of opening another', async () => {
    tabs = [
      { id: 1, url: 'https://example.com/' },
      { id: 2, url: `${PORTAL_ORIGIN}/portal/Home` },
    ];
    onInstalled?.({ reason: 'install' });
    await settle();
    expect(tabsApi.reload).toHaveBeenCalledWith(2, { bypassCache: true });
    expect(tabsApi.update).toHaveBeenCalledWith(2, { active: true });
    expect(tabsApi.create).not.toHaveBeenCalled();
  });

  it('does nothing on update', async () => {
    onInstalled?.({ reason: 'update' });
    await settle();
    expect(tabsApi.query).not.toHaveBeenCalled();
  });

  it('retries a reservation left over from the last run on startup', async () => {
    onStartup?.();
    await settle();
    expect(tabsApi.query).not.toHaveBeenCalled();

    repo.pending = true;
    onStartup?.();
    await settle();
    expect(tabsApi.create).toHaveBeenCalledTimes(1);
    expect(repo.pending).toBe(false);
  });

  it('keeps the reservation when opening fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    tabsApi.create.mockRejectedValueOnce(new Error('no window'));
    repo.pending = true;
    onStartup?.();
    await settle();
    expect(repo.pending).toBe(true);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
