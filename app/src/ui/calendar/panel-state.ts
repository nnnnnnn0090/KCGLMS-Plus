/**
 * `useCalendarPanel` が持つ可変状態（calRef）と、週・月の移動計算をまとめた純関数群です。
 * React には依存せず、フックからは状態の作成と移動先の計算だけを呼び出します。
 */

import {
  calendarYearRangeBeforeInclusiveStart,
  calendarYearRangeFromIso,
  isoToMonthRef,
  nextWeekRange,
  prevWeekRange,
  shiftMonthRef,
  type MonthRef,
} from '../../lib/date';
import type { CalendarPanelCalMutable } from './calendar-panel-process-inbound';
import { buildKogiSessionIndex } from './kogi-session';
import type { CalEvent, CalParams } from './types';

export type NavDir = 'prev' | 'next';
export type CalendarViewMode = 'week' | 'month';

/** 年バルク（または延長）の応答がこの時間内に来なければ、待つのをやめてツールバーを戻す */
export const CALENDAR_FETCH_TIMEOUT_MS = 15_000;

export interface CalendarPanelState extends CalendarPanelCalMutable {
  /** 授業カレンダーの「第 n 回」用に、学年度ごとに取得した予定 */
  sessionItemsByYear: Map<number, CalEvent[]>;
  sessionRequestedYears: Set<number>;
  sessionIndex: Map<string, number> | undefined;
}

export function createCalendarPanelState(): CalendarPanelState {
  return {
    pendingKey: null,
    bulkPendingKey: null,
    loading: false,
    bulkFetching: false,
    bulkFetchKind: null,
    clientDataMode: false,
    bulkItems: null,
    bulkParsed: null,
    pendingExtend: null,
    pendingEnterAnim: false,
    swipeAnimating: false,
    lastItems: [],
    lastParsed: null,
    storedUKbn: '1',
    sessionItemsByYear: new Map(),
    sessionRequestedYears: new Set(),
    sessionIndex: undefined,
  };
}

/** 年バルクを持っていて、週・月の移動を手元のデータだけで描ける */
export function hasClientData(m: CalendarPanelCalMutable): boolean {
  return m.clientDataMode && !!m.bulkParsed;
}

/** 取得中・スワイプ中は、移動や切り替えを受け付けない */
export function isPanelBusy(m: CalendarPanelCalMutable): boolean {
  return m.loading || m.bulkFetching || m.swipeAnimating;
}

export function stepWeek(wp: CalParams, dir: NavDir): CalParams {
  return dir === 'prev' ? prevWeekRange(wp) : nextWeekRange(wp);
}

export function stepMonth(mr: MonthRef, dir: NavDir): MonthRef {
  return shiftMonthRef(mr, dir === 'prev' ? -1 : 1);
}

/** 表示中の位置。週表示なら weekParams、月表示なら monthRef を見る */
export interface CalendarViewPosition {
  mode: CalendarViewMode;
  weekParams: CalParams | null;
  monthRef: MonthRef | null;
}

function monthBoundsIso(ref: MonthRef): { start: string; endExclusive: string } {
  const start = `${ref.y}-${String(ref.m + 1).padStart(2, '0')}-01`;
  const endExclusive =
    ref.m === 11 ? `${ref.y + 1}-01-01` : `${ref.y}-${String(ref.m + 2).padStart(2, '0')}-01`;
  return { start, endExclusive };
}

/** 次の週・月が、手元の年バルクの範囲からはみ出すか */
export function isOutsideBulkRange(
  bulk: { start: string; end: string } | null,
  view: CalendarViewPosition,
  dir: NavDir,
): boolean {
  if (!bulk?.start || !bulk?.end) return false;
  if (view.mode === 'week' && view.weekParams) {
    const p = stepWeek(view.weekParams, dir);
    return dir === 'prev' ? p.start < bulk.start : p.end > bulk.end;
  }
  if (view.mode === 'month' && view.monthRef) {
    const { start, endExclusive } = monthBoundsIso(stepMonth(view.monthRef, dir));
    return start < bulk.start || endExclusive > bulk.end;
  }
  return false;
}

export interface BulkExtendPlan {
  range: { start: string; end: string };
  kind: 'extend-next' | 'extend-prev';
  /** 応答が来たら確定させる移動先 */
  pendingExtend: { weekParams?: CalParams; monthRef?: MonthRef };
}

/** 年バルクの外へ出る移動のために、前後 1 年分を足す取得の計画。移動先が決まらなければ null */
export function planBulkExtend(
  bulk: { start: string; end: string },
  view: CalendarViewPosition,
  dir: NavDir,
): BulkExtendPlan | null {
  let pendingExtend: BulkExtendPlan['pendingExtend'];
  if (view.mode === 'week' && view.weekParams) {
    const np = stepWeek(view.weekParams, dir);
    pendingExtend = { weekParams: np, monthRef: isoToMonthRef(np.start) };
  } else if (view.mode === 'month' && view.monthRef) {
    pendingExtend = { monthRef: stepMonth(view.monthRef, dir) };
  } else {
    return null;
  }
  return {
    range:
      dir === 'next'
        ? calendarYearRangeFromIso(bulk.end)
        : calendarYearRangeBeforeInclusiveStart(bulk.start),
    kind: dir === 'next' ? 'extend-next' : 'extend-prev',
    pendingExtend,
  };
}

/** 学年度 1 年分の予定を記録し、「第 n 回」の索引を作り直す */
export function recordKogiSessionItems(
  m: CalendarPanelState,
  year: number,
  items: CalEvent[],
): void {
  m.sessionRequestedYears.add(year);
  m.sessionItemsByYear.set(year, items);
  const index = new Map<string, number>();
  for (const yearItems of m.sessionItemsByYear.values()) {
    for (const [k, v] of buildKogiSessionIndex(yearItems)) index.set(k, v);
  }
  m.sessionIndex = index;
}
