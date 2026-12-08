import { describe, expect, it } from 'vitest';
import {
  createCalendarPanelState,
  hasClientData,
  isOutsideBulkRange,
  isPanelBusy,
  planBulkExtend,
  stepMonth,
  stepWeek,
} from './panel-state';

const week = { uKbn: '1', start: '2026-12-07', end: '2026-12-14' };
const bulk = { start: '2026-01-01', end: '2027-01-01' };

describe('panel state', () => {
  it('starts idle with no client data', () => {
    const m = createCalendarPanelState();
    expect(isPanelBusy(m)).toBe(false);
    expect(hasClientData(m)).toBe(false);
    expect(m.storedUKbn).toBe('1');
  });

  it('is busy while loading, bulk fetching or swiping', () => {
    for (const key of ['loading', 'bulkFetching', 'swipeAnimating'] as const) {
      const m = createCalendarPanelState();
      m[key] = true;
      expect(isPanelBusy(m)).toBe(true);
    }
  });

  it('uses client data only when the bulk year has been parsed', () => {
    const m = createCalendarPanelState();
    m.clientDataMode = true;
    expect(hasClientData(m)).toBe(false);
    m.bulkParsed = {} as never;
    expect(hasClientData(m)).toBe(true);
  });
});

describe('stepping', () => {
  it('moves a week back and forward', () => {
    expect(stepWeek(week, 'prev')).toEqual({ uKbn: '1', start: '2026-11-30', end: '2026-12-07' });
    expect(stepWeek(week, 'next')).toEqual({ uKbn: '1', start: '2026-12-14', end: '2026-12-21' });
  });

  it('wraps months across years', () => {
    expect(stepMonth({ y: 2026, m: 11 }, 'next')).toEqual({ y: 2027, m: 0 });
    expect(stepMonth({ y: 2026, m: 0 }, 'prev')).toEqual({ y: 2025, m: 11 });
  });
});

describe('isOutsideBulkRange', () => {
  it('is false without a bulk range or position', () => {
    expect(
      isOutsideBulkRange(null, { mode: 'week', weekParams: week, monthRef: null }, 'next'),
    ).toBe(false);
    expect(
      isOutsideBulkRange(bulk, { mode: 'week', weekParams: null, monthRef: null }, 'next'),
    ).toBe(false);
  });

  it('checks the next week against the bulk end', () => {
    const lastWeek = { uKbn: '1', start: '2026-12-21', end: '2026-12-28' };
    const view = { mode: 'week' as const, weekParams: lastWeek, monthRef: null };
    expect(isOutsideBulkRange(bulk, view, 'next')).toBe(true);
    expect(isOutsideBulkRange(bulk, view, 'prev')).toBe(false);
  });

  it('checks the previous week against the bulk start', () => {
    const firstWeek = { uKbn: '1', start: '2026-01-05', end: '2026-01-12' };
    const view = { mode: 'week' as const, weekParams: firstWeek, monthRef: null };
    expect(isOutsideBulkRange(bulk, view, 'prev')).toBe(true);
  });

  it('checks whole months', () => {
    const view = (m: number) => ({
      mode: 'month' as const,
      weekParams: null,
      monthRef: { y: 2026, m },
    });
    expect(isOutsideBulkRange(bulk, view(10), 'next')).toBe(false);
    expect(isOutsideBulkRange(bulk, view(11), 'next')).toBe(true);
    expect(isOutsideBulkRange(bulk, view(0), 'prev')).toBe(true);
  });
});

describe('planBulkExtend', () => {
  it('fetches the following year when moving past the end', () => {
    const plan = planBulkExtend(bulk, { mode: 'week', weekParams: week, monthRef: null }, 'next');
    expect(plan).toEqual({
      range: { start: '2027-01-01', end: '2028-01-01' },
      kind: 'extend-next',
      pendingExtend: {
        weekParams: { uKbn: '1', start: '2026-12-14', end: '2026-12-21' },
        monthRef: { y: 2026, m: 11 },
      },
    });
  });

  it('fetches the previous year when moving before the start', () => {
    const plan = planBulkExtend(
      bulk,
      { mode: 'month', weekParams: null, monthRef: { y: 2026, m: 0 } },
      'prev',
    );
    expect(plan).toEqual({
      range: { start: '2025-01-01', end: '2026-01-01' },
      kind: 'extend-prev',
      pendingExtend: { monthRef: { y: 2025, m: 11 } },
    });
  });

  it('returns null when there is no position to move from', () => {
    expect(
      planBulkExtend(bulk, { mode: 'month', weekParams: null, monthRef: null }, 'next'),
    ).toBeNull();
  });
});
