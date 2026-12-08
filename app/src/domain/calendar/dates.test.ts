import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addDaysIso,
  calEventDayIso,
  calendarYearRangeBeforeInclusiveStart,
  calendarYearRangeFromIso,
  currentNendo,
  enumerateRange,
  filterCalItemsByRange,
  isoToMonthRef,
  nextWeekRange,
  parseCalendarWeekStart,
  prevWeekRange,
  shiftMonthRef,
  sixWeekRange,
  weekRangeContaining,
} from './dates';

afterEach(() => vi.useRealTimers());

describe('ISO day arithmetic', () => {
  it('adds days across months and years', () => {
    expect(addDaysIso('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('lists the days of a half-open range', () => {
    expect(enumerateRange('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
  });
});

describe('weeks', () => {
  it('reads the week start setting, defaulting to Monday', () => {
    expect(parseCalendarWeekStart('sunday')).toBe('sunday');
    expect(parseCalendarWeekStart('x')).toBe('monday');
  });

  it('finds the week that contains a day', () => {
    // 2026-12-09 は水曜日
    expect(weekRangeContaining('2026-12-09', 'monday')).toMatchObject({
      start: '2026-12-07',
      end: '2026-12-14',
    });
    expect(weekRangeContaining('2026-12-09', 'sunday')).toMatchObject({
      start: '2026-12-06',
      end: '2026-12-13',
    });
  });

  it('steps a week back and forward', () => {
    const week = { uKbn: '1', start: '2026-12-07', end: '2026-12-14' };
    expect(prevWeekRange(week)).toMatchObject({ start: '2026-11-30', end: '2026-12-07' });
    expect(nextWeekRange(week)).toMatchObject({ start: '2026-12-14', end: '2026-12-21' });
  });
});

describe('months', () => {
  it('converts and shifts month references', () => {
    const ref = isoToMonthRef('2026-12-09');
    expect(shiftMonthRef(ref, 1)).toEqual(isoToMonthRef('2027-01-15'));
    expect(shiftMonthRef(ref, -12)).toEqual(isoToMonthRef('2025-12-01'));
  });

  it('covers six whole weeks for a month view', () => {
    const range = sixWeekRange(2026, 11, 'monday');
    expect(enumerateRange(range.start, range.end)).toHaveLength(42);
    expect(range.start).toBe('2026-11-30');
  });
});

describe('years', () => {
  it('builds year ranges around a day and before a start', () => {
    const year = calendarYearRangeFromIso('2026-12-09');
    expect(year.start <= '2026-12-09' && '2026-12-09' < year.end).toBe(true);
    const before = calendarYearRangeBeforeInclusiveStart(year.start);
    expect(before.end).toBe(year.start);
  });

  it('starts the school year in April', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 2, 31));
    expect(currentNendo()).toBe(2026);
    vi.setSystemTime(new Date(2027, 3, 1));
    expect(currentNendo()).toBe(2027);
  });
});

describe('calendar items', () => {
  it('reads the day of an item and filters by range', () => {
    expect(calEventDayIso({ start: '2026-12-09T10:00:00' })).toBe('2026-12-09');
    expect(calEventDayIso({ start: 3 })).toBe('');
    const items = [{ start: '2026-12-06' }, { start: '2026-12-07T09:00' }, { start: '2026-12-14' }];
    expect(filterCalItemsByRange(items, '2026-12-07', '2026-12-14')).toEqual([items[1]]);
  });
});
