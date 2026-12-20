/**
 * ポータルの休日カレンダーを集めるフック。ポータル自身のホームが取った分を受け取り、
 * さらに今の学年度（4/1〜翌 3/31）の分を取りに行く。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { MSG } from '../../contract/messages';
import {
  holidaysFromCalendarItems,
  mergeHolidayMaps,
  sameHolidayMap,
  type HolidayMap,
} from '../../domain/calendar/holidays';
import { addDaysIso, toIsoLocal } from '../../domain/calendar/dates';
import type { PortalCapturedMessage } from '../../domain/portal/types';
import { parseCalendarRequest, portalUKbn, urls } from '../../services/portal/api';
import { pageFetch } from '../../services/portal/page-fetch';
import { usePortalMessage } from '../hooks/usePortalMessage';
import { academicYearOf, academicYearRange } from './kogi-session';

const EMPTY: HolidayMap = new Map();

/** ポータルのホームが自分で休日を取るのを待つ時間 */
const HOLIDAY_FALLBACK_DELAY_MS = 4000;
/** 次の学年度の分も取り始める、年度末からの日数 */
const NEXT_YEAR_LOOKAHEAD_DAYS = 60;

/** 休日の表を返す。表は中身が変わったときだけ新しいものになる */
export function useHolidays(): HolidayMap {
  const [holidays, setHolidays] = useState<HolidayMap>(EMPTY);
  const requestedYears = useRef(new Set<number>());

  const fetchYear = useCallback((year: number, uKbn: string) => {
    if (requestedYears.current.has(year)) return;
    requestedYears.current.add(year);
    void pageFetch(urls.holidayCalendar({ uKbn, ...academicYearRange(year) }));
  }, []);

  /** 今の学年度と、2 か月先が次の学年度ならその分も取る（年度末に 4 月の表を見るため） */
  const fetchNearYears = useCallback(
    (uKbn: string) => {
      const today = toIsoLocal(new Date());
      fetchYear(academicYearOf(today), uKbn);
      fetchYear(academicYearOf(addDaysIso(today, NEXT_YEAR_LOOKAHEAD_DAYS)), uKbn);
    },
    [fetchYear],
  );

  const onMessage = useCallback(
    (msg: PortalCapturedMessage) => {
      const d = msg as unknown as Record<string, unknown>;
      if (!Array.isArray(d.items)) return;
      const incoming = holidaysFromCalendarItems(d.items);
      setHolidays((prev) => {
        const next = mergeHolidayMaps(prev, incoming);
        return sameHolidayMap(prev, next) ? prev : next;
      });
      // ポータルが使った学生区分で、今の学年度の分も取る
      if (typeof d.requestUrl !== 'string') return;
      const parsed = parseCalendarRequest(d.requestUrl);
      if (parsed) fetchNearYears(parsed.uKbn);
    },
    [fetchNearYears],
  );

  usePortalMessage(onMessage, { msgTypes: [MSG.holidayCalendar] });

  // ポータルが休日を取らないまま（別ページから開いたなど）でも、今の学年度の分は取る
  useEffect(() => {
    const timer = window.setTimeout(() => fetchNearYears(portalUKbn()), HOLIDAY_FALLBACK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [fetchNearYears]);

  return holidays;
}
