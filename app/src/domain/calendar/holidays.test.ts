import { describe, expect, it } from 'vitest';
import { holidaysFromCalendarItems, mergeHolidayMaps, sameHolidayMap } from './holidays';

describe('holidaysFromCalendarItems', () => {
  it('maps each day to its holiday name, spreading multi-day items up to the end day', () => {
    const map = holidaysFromCalendarItems([
      { title: '冬季休業', start: '2026-12-28', end: '2026-12-31', allDay: true },
      { title: '元日', start: '2027-01-01T00:00:00' },
      { title: '', start: '2027-01-02' },
      { start: 'bad' },
      'x',
    ]);
    expect([...map.entries()]).toEqual([
      ['2026-12-28', '冬季休業'],
      ['2026-12-29', '冬季休業'],
      ['2026-12-30', '冬季休業'],
      ['2027-01-01', '元日'],
      ['2027-01-02', ''],
    ]);
    expect(holidaysFromCalendarItems(null).size).toBe(0);
  });

  it('bounds a malformed holiday before expanding a long range', () => {
    const days = holidaysFromCalendarItems([{ start: '2026-12-20', end: '9999-12-31' }]);
    expect(days.size).toBe(31);
    expect(days.has('2027-01-19')).toBe(true);
  });

  it('joins two names on the same day and compares maps', () => {
    const a = holidaysFromCalendarItems([{ title: 'A', start: '2026-05-03' }]);
    const b = holidaysFromCalendarItems([{ title: 'B', start: '2026-05-03' }]);
    const merged = mergeHolidayMaps(a, b);
    expect(merged.get('2026-05-03')).toBe('A・B');
    expect(sameHolidayMap(merged, mergeHolidayMaps(merged, a))).toBe(true);
    expect(sameHolidayMap(a, b)).toBe(false);
  });
});
