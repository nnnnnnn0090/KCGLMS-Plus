import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INSTALL_OPEN_PENDING_KEY, SK } from '../../contract/storage-keys';
import { DEFAULT_THEME } from '../../domain/themes/definitions';
import { DEFAULT_UI_FONT } from '../../domain/settings/ui-font';
import { installChromeStorageMock } from '../../test-support/chrome-storage-mock';
import { storageRepo, subscribeStorageKey } from './repo';

let stored: Record<string, unknown>;

beforeEach(() => {
  stored = {};
  installChromeStorageMock(stored);
});

describe('storageRepo', () => {
  it('reads defaults when nothing is stored', async () => {
    const choice = await storageRepo.getThemeChoice();
    expect(choice.theme).toBe(DEFAULT_THEME);
    expect(choice.customThemes.themes).toEqual([]);
    expect(await storageRepo.getFont()).toBe(DEFAULT_UI_FONT);
    expect(await storageRepo.getHome2WebMailOverlay()).toBe(true);
    expect(await storageRepo.getCplanOverlay()).toBe(true);
    expect(await storageRepo.getCommunityDisclaimerAccepted()).toBe(false);
    expect(await storageRepo.getInstallOpenPending()).toBe(false);
  });

  it('reads stored values through the settings table', async () => {
    stored[SK.theme] = '  ocean ';
    stored[SK.home2WebMailOverlay] = false;
    expect((await storageRepo.getThemeChoice()).theme).toBe('ocean');
    expect(await storageRepo.getHome2WebMailOverlay()).toBe(false);
  });

  it('requires local consent even when the old flag was synced', async () => {
    stored[SK.communityDisclaimerAccepted] = true;
    expect(await storageRepo.getCommunityDisclaimerAccepted()).toBe(false);
  });

  it('writes and clears flags', async () => {
    await storageRepo.setCommunityDisclaimerAccepted(true);
    expect(await storageRepo.getCommunityDisclaimerAccepted()).toBe(true);

    await storageRepo.setInstallOpenPending(true);
    expect(stored[INSTALL_OPEN_PENDING_KEY]).toBe(true);
    await storageRepo.clearInstallOpenPending();
    expect(INSTALL_OPEN_PENDING_KEY in stored).toBe(false);
  });
});

describe('subscribeStorageKey', () => {
  it('tells only the listeners of the changed key, until they stop', async () => {
    const onTheme = vi.fn();
    const onFont = vi.fn();
    const stopTheme = subscribeStorageKey(SK.theme, onTheme);
    const stopFont = subscribeStorageKey(SK.font, onFont);

    await storageRepo.setCommunityDisclaimerAccepted(true);
    expect(onTheme).not.toHaveBeenCalled();

    await chrome.storage.local.set({ [SK.theme]: 'ocean' }, () => undefined);
    expect(onTheme).toHaveBeenCalledWith('ocean');
    expect(onFont).not.toHaveBeenCalled();

    stopTheme();
    await chrome.storage.local.set({ [SK.theme]: 'dark' }, () => undefined);
    expect(onTheme).toHaveBeenCalledTimes(1);
    stopFont();
  });
});
