import { describe, expect, it } from 'vitest';
import { SK } from '../../contract/storage-keys';
import { DEFAULT_SETTINGS } from '../../domain/settings/settings';
import { LEGACY_DEFAULT_UI_FONT } from '../../domain/settings/ui-font';
import { encodePortalSyncCompactPayload } from '../../domain/sync/compact';
import { decodePortalSettingsPayloadJson } from './payload';

describe('decodePortalSettingsPayloadJson', () => {
  it('reads the current compact format and keeps only synced keys', () => {
    // 小さい形式は秒単位で持つので、ミリ秒の端数は落ちる
    const json = encodePortalSyncCompactPayload(1_700_000_000_123, {
      [SK.theme]: 'ocean',
      [SK.calendarWeekStart]: 'sunday',
    });
    const snapshot = decodePortalSettingsPayloadJson(json);
    expect(snapshot?.updatedAt).toBe(1_700_000_000_000);
    expect(snapshot?.storage[SK.theme]).toBe('ocean');
    expect(snapshot?.storage[SK.calendarWeekStart]).toBe('sunday');
  });

  it('reads v3 and drops keys that are not synced', () => {
    const json = JSON.stringify({
      version: 3,
      updatedAt: 7,
      storage: { [SK.theme]: 'ocean', [SK.kingLmsMessages]: { items: [] } },
    });
    expect(decodePortalSettingsPayloadJson(json)).toEqual({
      updatedAt: 7,
      storage: { [SK.theme]: 'ocean' },
    });
  });

  it('reads v2 and fills in what it did not have', () => {
    const json = JSON.stringify({
      version: 2,
      updatedAt: 8,
      settings: { theme: 'ocean', hideProfileName: true, home2WebMailOverlay: false },
      customThemes: { schemaVersion: 1, themes: [] },
    });
    const storage = decodePortalSettingsPayloadJson(json)?.storage ?? {};
    expect(storage[SK.theme]).toBe('ocean');
    expect(storage[SK.hideProfileName]).toBe(true);
    expect(storage[SK.home2WebMailOverlay]).toBe(false);
    expect(storage[SK.cplanOverlay]).toBe(true);
    // フォントの項目ができる前の v2 は、当時の既定のフォント
    expect(storage[SK.font]).toBe(LEGACY_DEFAULT_UI_FONT);
    expect(storage[SK.autoSyncKingLmsMessages]).toBe(DEFAULT_SETTINGS.autoSyncKingLmsMessages);
  });

  it('reads v1 bits and uses dark when the theme is missing', () => {
    const json = JSON.stringify({
      v: 1,
      u: 9,
      s: { h: 1, k: 0, c: 1, a: 1, w2: 0, cp: 1, w: 'sunday', l: 'ko' },
    });
    const snapshot = decodePortalSettingsPayloadJson(json);
    expect(snapshot?.updatedAt).toBe(9);
    expect(snapshot?.storage).toMatchObject({
      [SK.theme]: 'dark',
      [SK.hideProfileName]: true,
      [SK.showHomeCornerCharacter]: true,
      [SK.home2WebMailOverlay]: false,
      [SK.calendarWeekStart]: 'sunday',
      [SK.language]: 'ko',
      [SK.font]: LEGACY_DEFAULT_UI_FONT,
    });
  });

  it('rejects broken or unknown data', () => {
    for (const json of ['{', 'null', '{"v":2}', '{"version":3,"updatedAt":"x"}', '[]']) {
      expect(decodePortalSettingsPayloadJson(json), json).toBeNull();
    }
  });
});
