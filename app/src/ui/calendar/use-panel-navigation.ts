/**
 * `useCalendarPanel` のうち、取得の開始、週・月の移動、表示の切り替えを受け持つフック。
 * 状態は親のフックの ref と setter をそのまま使い、ここでは手順だけを持つ。
 */

import { useCallback, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import {
  calendarYearRangeFromIso,
  calParamsAfterWeekStartChange,
  filterCalItemsByRange,
  isoToMonthRef,
  sixWeekRange,
  toIsoLocal,
  type CalendarWeekStart,
  type MonthRef,
} from '../../domain/calendar/dates';
import { pageFetch } from '../../services/portal/page-fetch';
import {
  clearRuntimeElementCss,
  setRuntimeElementCss,
} from '../../services/appearance/element-style';
import type { I18nMessages } from '../../domain/i18n/messages';
import { applyCalSwipe, clearCalBodyLoadingAttrs } from './anim';
import { buildCalendarGridHtml } from './grid';
import { rangeKey } from './merge';
import {
  CALENDAR_FETCH_TIMEOUT_MS,
  hasClientData,
  isOutsideBulkRange,
  isPanelBusy,
  planBulkExtend,
  stepMonth,
  stepWeek,
  type CalendarPanelState,
  type CalendarViewMode,
  type CalendarViewPosition,
  type NavDir,
} from './panel-state';
import type { CalParams } from '../../domain/calendar/types';
import type { ViewMeta } from './types';

interface CalendarPanelNavigationDeps {
  calRef: RefObject<CalendarPanelState>;
  propsRef: RefObject<{ calUrl: (p: CalParams) => string; hideWhenEmpty: boolean }>;
  weekParamsRef: RefObject<CalParams | null>;
  monthRefRef: RefObject<MonthRef | null>;
  viewModeRef: RefObject<CalendarViewMode>;
  calBodyRef: RefObject<HTMLDivElement | null>;
  skipDomSyncRef: RefObject<boolean>;
  pendingEnterAnimRef: RefObject<boolean>;
  setViewMode: Dispatch<SetStateAction<CalendarViewMode>>;
  setGridHtml: Dispatch<SetStateAction<string>>;
  setPanelVisible: Dispatch<SetStateAction<boolean>>;
  weekStart: CalendarWeekStart;
  t: I18nMessages;
  syncToolbarLockedFromRef: () => void;
  currentUKbn: () => string | undefined;
  commitWeekParams: (wp: CalParams) => void;
  commitMonthRef: (mr: MonthRef) => void;
  viewPosition: () => CalendarViewPosition;
  updateTitle: (range: { start: string; end: string }) => void;
  viewMetaForRender: () => ViewMeta;
  visibleParsed: () => CalParams | null;
  redrawFromClient: (opts?: { enterAnim?: boolean }) => void;
}

/** 読み込み中の表示にする。モード切替では、切り替え前の高さを保って画面のがたつきを抑える */
function markBodyLoading(
  body: HTMLDivElement | null,
  mode: CalendarViewMode,
  lockBodyHeight: boolean,
): void {
  if (!body) return;
  body.dataset.calLoading = '';
  body.dataset.calMode = mode;
  const h = lockBodyHeight ? Math.round(body.getBoundingClientRect().height) : 0;
  if (!lockBodyHeight) clearRuntimeElementCss(body, 'min-height');
  else if (h > 64) setRuntimeElementCss(body, 'min-height', `min-height:${h}px`);
}

/** 取得の開始・週と月の移動・表示の切り替えの手順を返す */
export function useCalendarPanelNavigation({
  calRef,
  propsRef,
  weekParamsRef,
  monthRefRef,
  viewModeRef,
  calBodyRef,
  skipDomSyncRef,
  pendingEnterAnimRef,
  setViewMode,
  setGridHtml,
  setPanelVisible,
  weekStart,
  t,
  syncToolbarLockedFromRef,
  currentUKbn,
  commitWeekParams,
  commitMonthRef,
  viewPosition,
  updateTitle,
  viewMetaForRender,
  visibleParsed,
  redrawFromClient,
}: CalendarPanelNavigationDeps) {
  const loadingWatchdogRef = useRef<number | null>(null);
  const bulkWatchdogRef = useRef<number | null>(null);

  const clearLoadingWatchdog = useCallback(() => {
    if (loadingWatchdogRef.current !== null) {
      window.clearTimeout(loadingWatchdogRef.current);
      loadingWatchdogRef.current = null;
    }
  }, []);
  const clearBulkWatchdog = useCallback(() => {
    if (bulkWatchdogRef.current !== null) {
      window.clearTimeout(bulkWatchdogRef.current);
      bulkWatchdogRef.current = null;
    }
  }, []);

  // ── 年バルク取得（初回と、範囲の延長） ───────────────────────────────
  const startBulkFetch = useCallback(
    (
      uKbn: string,
      range: { start: string; end: string },
      kind: 'initial' | 'extend-next' | 'extend-prev',
    ) => {
      const m = calRef.current;
      const key = rangeKey(range.start, range.end);
      m.bulkFetching = true;
      m.bulkFetchKind = kind;
      m.bulkPendingKey = key;
      pageFetch(propsRef.current.calUrl({ uKbn, start: range.start, end: range.end }));
      clearBulkWatchdog();
      bulkWatchdogRef.current = window.setTimeout(() => {
        const mm = calRef.current;
        if (!mm.bulkFetching || mm.bulkPendingKey !== key) return;
        mm.bulkFetching = false;
        mm.bulkPendingKey = null;
        mm.bulkFetchKind = null;
        mm.pendingExtend = null;
        syncToolbarLockedFromRef();
      }, CALENDAR_FETCH_TIMEOUT_MS);
      syncToolbarLockedFromRef();
    },
    [calRef, clearBulkWatchdog, propsRef, syncToolbarLockedFromRef],
  );

  const queueBulkYearFetch = useCallback(() => {
    const m = calRef.current;
    const wp = weekParamsRef.current;
    if (m.bulkItems !== null || m.bulkFetching || m.clientDataMode) return;
    const uK = currentUKbn();
    if (!uK || !wp || m.loading) return;
    startBulkFetch(uK, calendarYearRangeFromIso(wp.start), 'initial');
  }, [calRef, currentUKbn, startBulkFetch, weekParamsRef]);

  /** 年バルクの外へ出る移動。前後 1 年分を足して取得し、応答で移動を確定させる */
  const queueBulkExtend = useCallback(
    (dir: NavDir) => {
      const m = calRef.current;
      if (isPanelBusy(m)) return;
      const uK = currentUKbn();
      if (!uK || !m.bulkParsed) return;
      const plan = planBulkExtend(m.bulkParsed, viewPosition(), dir);
      if (!plan) return;
      m.pendingExtend = plan.pendingExtend;
      startBulkFetch(uK, plan.range, plan.kind);
    },
    [calRef, currentUKbn, startBulkFetch, viewPosition],
  );

  // ── 直接フェッチ（月移動など） ────────────────────────────────────────
  const fetchRange = useCallback(
    (params: CalParams, opts?: { lockBodyHeight?: boolean }) => {
      const m = calRef.current;
      // 年バルク取得中に直接フェッチを重ねると、[1] が先に来ても loading が残りツールバーが永久ロックし得る
      // （週始まりを日曜にした直後の再整列 fetch がバルクと競合しやすい）
      if (isPanelBusy(m)) return;
      const uKbn = params.uKbn || currentUKbn();
      if (!uKbn) return;
      m.pendingKey = rangeKey(params.start, params.end);
      m.loading = true;
      if (propsRef.current.hideWhenEmpty) setPanelVisible(true);
      markBodyLoading(calBodyRef.current, viewModeRef.current, opts?.lockBodyHeight === true);
      pendingEnterAnimRef.current = false;
      setGridHtml(`<p class="p-empty p-cal-loading-msg">${t.calendar.loading}</p>`);
      pageFetch(propsRef.current.calUrl({ uKbn, start: params.start, end: params.end }));
      clearLoadingWatchdog();
      const pendingKey = m.pendingKey;
      loadingWatchdogRef.current = window.setTimeout(() => {
        const mm = calRef.current;
        if (!mm.loading || mm.pendingKey !== pendingKey) return;
        mm.loading = false;
        mm.pendingKey = null;
        syncToolbarLockedFromRef();
      }, CALENDAR_FETCH_TIMEOUT_MS);
      syncToolbarLockedFromRef();
    },
    [
      calRef,
      currentUKbn,
      propsRef,
      setPanelVisible,
      calBodyRef,
      viewModeRef,
      pendingEnterAnimRef,
      setGridHtml,
      t.calendar.loading,
      clearLoadingWatchdog,
      syncToolbarLockedFromRef,
    ],
  );

  // ── クライアントサイドナビゲーション ─────────────────────────────────
  const navigateClientSide = useCallback(
    (dir: NavDir) => {
      const m = calRef.current;
      const vp0 = visibleParsed();
      if (!vp0) return;

      const oldItems = filterCalItemsByRange(m.bulkItems ?? [], vp0.start, vp0.end);
      const oldHtml = buildCalendarGridHtml(oldItems, vp0, viewMetaForRender());

      if (viewModeRef.current === 'week' && weekParamsRef.current) {
        const np = stepWeek(weekParamsRef.current, dir);
        commitWeekParams(np);
        commitMonthRef(isoToMonthRef(np.start));
      } else if (viewModeRef.current === 'month' && monthRefRef.current) {
        commitMonthRef(stepMonth(monthRefRef.current, dir));
      } else return;

      const vp1 = visibleParsed();
      if (!vp1) return;
      const newItems = filterCalItemsByRange(m.bulkItems ?? [], vp1.start, vp1.end);
      const newHtml = buildCalendarGridHtml(newItems, vp1, viewMetaForRender());

      m.lastItems = newItems;
      m.lastParsed = vp1;
      updateTitle(vp1);

      if (propsRef.current.hideWhenEmpty && newItems.length === 0) {
        setPanelVisible(false);
        return;
      }
      setPanelVisible(true);

      skipDomSyncRef.current = true;
      setGridHtml(newHtml);
      m.swipeAnimating = true;
      syncToolbarLockedFromRef();
      clearCalBodyLoadingAttrs(calBodyRef.current);
      applyCalSwipe(calBodyRef.current, dir, oldHtml, newHtml, () => {
        m.swipeAnimating = false;
        skipDomSyncRef.current = false;
        syncToolbarLockedFromRef();
      });
    },
    [
      calRef,
      visibleParsed,
      viewMetaForRender,
      viewModeRef,
      weekParamsRef,
      monthRefRef,
      updateTitle,
      propsRef,
      setPanelVisible,
      skipDomSyncRef,
      setGridHtml,
      syncToolbarLockedFromRef,
      calBodyRef,
      commitWeekParams,
      commitMonthRef,
    ],
  );

  // ── 公開: ナビゲーション ─────────────────────────────────────────────
  /** 年バルクがまだ無いときは、次の週・月をポータルから直接取得する */
  const navigateByFetch = useCallback(
    (dir: NavDir) => {
      const uK = currentUKbn();
      if (viewModeRef.current === 'week' && weekParamsRef.current) {
        const np = stepWeek(weekParamsRef.current, dir);
        commitWeekParams(np);
        fetchRange(np);
      } else if (viewModeRef.current === 'month' && monthRefRef.current && uK) {
        const nr = stepMonth(monthRefRef.current, dir);
        commitMonthRef(nr);
        fetchRange({ uKbn: uK, ...sixWeekRange(nr.y, nr.m, weekStart) });
      }
    },
    [
      currentUKbn,
      viewModeRef,
      weekParamsRef,
      monthRefRef,
      commitWeekParams,
      fetchRange,
      commitMonthRef,
      weekStart,
    ],
  );

  const navigate = useCallback(
    (dir: NavDir) => {
      const m = calRef.current;
      if (isPanelBusy(m)) return;
      if (!hasClientData(m)) {
        navigateByFetch(dir);
        return;
      }
      // 境界に達したら次の年のデータを延長取得してから移動
      if (isOutsideBulkRange(m.bulkParsed, viewPosition(), dir)) queueBulkExtend(dir);
      else navigateClientSide(dir);
    },
    [calRef, navigateByFetch, navigateClientSide, queueBulkExtend, viewPosition],
  );

  // ── 公開: モード切替 ─────────────────────────────────────────────────
  /** 切り替え先に必要な位置（月表示なら月と学生区分、週表示なら週）がそろっているか */
  const canShowMode = useCallback(
    (mode: CalendarViewMode): boolean =>
      mode === 'month' ? !!monthRefRef.current && !!currentUKbn() : !!weekParamsRef.current,
    [currentUKbn, monthRefRef, weekParamsRef],
  );

  /** 年バルクが無いときは、切り替え先の範囲をポータルから取得する */
  const fetchForMode = useCallback(
    (mode: CalendarViewMode) => {
      // フェッチ経由の場合、レスポンス受信後にフェードインが走るようフラグを立てる
      calRef.current.pendingEnterAnim = true;
      const uK = currentUKbn();
      const mr = monthRefRef.current;
      if (mode === 'month' && mr && uK) {
        fetchRange({ uKbn: uK, ...sixWeekRange(mr.y, mr.m, weekStart) }, { lockBodyHeight: true });
      } else if (mode === 'week' && weekParamsRef.current) {
        fetchRange(weekParamsRef.current, { lockBodyHeight: true });
      }
    },
    [calRef, currentUKbn, fetchRange, monthRefRef, weekParamsRef, weekStart],
  );

  const switchMode = useCallback(
    (mode: CalendarViewMode) => {
      const m = calRef.current;
      if (isPanelBusy(m) || mode === viewModeRef.current || !canShowMode(mode)) return;
      setViewMode(mode);
      viewModeRef.current = mode;
      if (hasClientData(m)) redrawFromClient({ enterAnim: true });
      else fetchForMode(mode);
    },
    [calRef, canShowMode, fetchForMode, redrawFromClient, setViewMode, viewModeRef],
  );

  /** 週の始まりが変わったら、表示中の週（または月）を新しい区切りで描き直す */
  const realignToWeekStart = useCallback(() => {
    const m = calRef.current;
    const uK = currentUKbn();
    let refetch: CalParams | null;
    if (viewModeRef.current === 'week' && weekParamsRef.current) {
      const merged = calParamsAfterWeekStartChange(
        weekParamsRef.current,
        weekStart,
        toIsoLocal(new Date()),
      );
      commitWeekParams(merged);
      commitMonthRef(isoToMonthRef(merged.start));
      refetch = uK ? { ...merged, uKbn: uK } : null;
    } else if (viewModeRef.current === 'month' && monthRefRef.current && uK) {
      refetch = {
        uKbn: uK,
        ...sixWeekRange(monthRefRef.current.y, monthRefRef.current.m, weekStart),
      };
    } else {
      return;
    }
    if (hasClientData(m)) redrawFromClient({ enterAnim: false });
    else if (refetch) fetchRange(refetch);
  }, [
    calRef,
    currentUKbn,
    viewModeRef,
    weekParamsRef,
    monthRefRef,
    redrawFromClient,
    fetchRange,
    weekStart,
    commitWeekParams,
    commitMonthRef,
  ]);

  return {
    clearLoadingWatchdog,
    clearBulkWatchdog,
    queueBulkYearFetch,
    navigate,
    switchMode,
    realignToWeekStart,
  };
}
