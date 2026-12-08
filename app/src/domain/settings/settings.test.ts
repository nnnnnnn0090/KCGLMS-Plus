import { describe, expect, it } from 'vitest';
import { SK } from '../../contract/storage-keys';
import {
  PORTAL_SYNC_HOUSEKEEPING_KEYS,
  isPortalSyncedStorageKey,
} from '../../contract/portal-synced-storage';
import {
  DEFAULT_SETTINGS,
  SETTING_NAMES,
  SETTING_SPECS,
  SETTING_STORAGE_KEYS,
  settingsFromStorage,
  settingsToStorage,
  themeChoiceFromStorage,
  type Settings,
} from './settings';
import { DEFAULT_THEME } from '../themes/definitions';

describe('SETTING_SPECS', () => {
  it('reads an unset value as the fallback', () => {
    for (const name of SETTING_NAMES) {
      const spec = SETTING_SPECS[name];
      expect(spec.read(undefined), name).toEqual(spec.fallback);
    }
  });

  it('builds the defaults from an empty storage', () => {
    expect(settingsFromStorage({})).toEqual(DEFAULT_SETTINGS);
  });

  it('uses a distinct storage key for each setting', () => {
    const keys = Object.values(SETTING_STORAGE_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('syncs every setting through My Links as user content', () => {
    for (const name of SETTING_NAMES) {
      const key = SETTING_STORAGE_KEYS[name];
      expect(isPortalSyncedStorageKey(key), name).toBe(true);
      expect(PORTAL_SYNC_HOUSEKEEPING_KEYS.has(key), name).toBe(false);
    }
  });
});

describe('settingsFromStorage / settingsToStorage', () => {
  it('round-trips non-default settings', () => {
    const settings: Settings = {
      theme: 'cherryBlossom',
      hideProfileName: true,
      showKogiCalMascot: true,
      showHomeCornerCharacter: true,
      hideAssignmentCalendar: true,
      hideKingLmsMessages: true,
      autoSyncKingLmsAssignments: true,
      autoSyncKingLmsMessages: true,
      home2WebMailOverlay: false,
      cplanOverlay: false,
      calendarWeekStart: 'sunday',
      language: 'en',
      font: 'noto-sans-jp',
    };
    expect(settingsFromStorage(settingsToStorage(settings))).toEqual(settings);
  });

  it('falls back on broken values', () => {
    const settings = settingsFromStorage({
      [SK.theme]: '   ',
      [SK.calendarWeekStart]: 'friday',
      [SK.font]: 'comic-sans',
      [SK.cplanOverlay]: 'no',
    });
    expect(settings.theme).toBe(DEFAULT_THEME);
    expect(settings.calendarWeekStart).toBe('monday');
    expect(settings.font).toBe(DEFAULT_SETTINGS.font);
    expect(settings.cplanOverlay).toBe(true);
  });
});

describe('themeChoiceFromStorage', () => {
  it('trims the theme and parses the custom themes', () => {
    const choice = themeChoiceFromStorage({ [SK.theme]: ' cherryBlossom ' });
    expect(choice.theme).toBe('cherryBlossom');
    expect(choice.customThemes.themes).toEqual([]);
  });
});
