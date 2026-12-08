import { describe, expect, it } from 'vitest';
import {
  PORTAL_SYNC_LONG_KEY,
  PORTAL_SYNC_SHORT_KEY,
  PORTAL_SYNC_TABLE,
  pickPortalSyncedStorage,
  portalSyncCodecOf,
} from './portal-synced-storage';
import { SK } from './storage-keys';

describe('PORTAL_SYNC_TABLE', () => {
  it('has unique storage keys and short names', () => {
    const keys = PORTAL_SYNC_TABLE.map((spec) => spec.key);
    const shorts = PORTAL_SYNC_TABLE.map((spec) => spec.short);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(shorts).size).toBe(shorts.length);
  });

  it('maps short and long names both ways', () => {
    for (const spec of PORTAL_SYNC_TABLE) {
      expect(PORTAL_SYNC_SHORT_KEY[spec.key]).toBe(spec.short);
      expect(PORTAL_SYNC_LONG_KEY[spec.short]).toBe(spec.key);
    }
  });

  it('knows the codec of synced keys only', () => {
    expect(portalSyncCodecOf(SK.calendarWeekStart)).toBe('week');
    expect(portalSyncCodecOf(SK.kingLmsMessages)).toBeUndefined();
  });
});

describe('pickPortalSyncedStorage', () => {
  it('keeps synced keys in table order and drops the rest', () => {
    const picked = pickPortalSyncedStorage({
      [SK.font]: 'default',
      [SK.kingLmsMessages]: { items: [] },
      [SK.theme]: 'dark',
      [SK.language]: undefined,
    });
    expect(Object.keys(picked)).toEqual([SK.theme, SK.font]);
  });
});
