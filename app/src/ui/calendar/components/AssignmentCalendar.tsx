/**
 * King LMS から取り込んで保存してある課題を、カレンダーで出すパネル。
 * データがなくても、枠と「最新の状態に更新」のボタンは出す（空のときに隠すことはしない）。
 */

import { useState, useLayoutEffect, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  toIsoLocal,
  sixWeekRange,
  isoToMonthRef,
  shiftMonthRef,
  prevWeekRange,
  nextWeekRange,
  filterCalItemsByRange,
  calendarRealignAnchorIso,
  type CalendarWeekStart,
  type MonthRef,
} from '../../../domain/calendar/dates';
import {
  clearRuntimeElementCss,
  setRuntimeElementCss,
} from '../../../services/appearance/element-style';
import { useSettings } from '../../context/settings';
import { buildCalendarGridHtml } from '../grid';
import type { CalEvent } from '../../../domain/calendar/types';
import type { AppLanguage } from '../../../domain/i18n/languages';
import { SK } from '../../../contract/storage-keys';
import { KING_LMS_ASSIGNMENT_SYNC_URL } from '../../../contract/sync';
import { canonicalPortalHref } from '../../../domain/portal/portal-location-url';
import storage from '../../../services/storage';
import {
  clearCalBodyLoadingAttrs,
  applyCalSwipe,
  setCalBodyHtmlSmooth,
  prefersReducedMotion,
} from '../anim';
import { assignmentViewMeta, dueItemsToCalEvents, formatKingLmsCapturedAgo } from '../assignment';
import { weekRangeContaining } from '../../../domain/calendar/dates';
import { type DuePayload } from '../../../domain/calendar/types';
import { CalendarShell } from './CalendarShell';
import type { I18nMessages } from '../../../domain/i18n/messages';
import { useI18n } from '../../i18n';
import { useKingLmsAutoSyncStep } from '../../hooks/useKingLmsAutoSync';

// ─── 型 ───────────────────────────────────────────────────────────────────

interface AssignmentCalendarProps {
  payload: DuePayload | null;
  titles: { week: string; month: string };
  demoTodayIso?: string;
}

interface AssignmentGridOptions {
  viewMode: 'week' | 'month';
  weekStart: CalendarWeekStart;
  language: AppLanguage;
  demoTodayIso?: string;
  demoNowMs?: number;
}

/** 表示中の週（または月の 6 週）の範囲だけを取り出して、グリッドの HTML を作る */
function assignmentGridHtml(
  events: CalEvent[],
  weekParams: { start: string; end: string },
  monthRef: MonthRef,
  o: AssignmentGridOptions,
): string {
  const r =
    o.viewMode === 'month'
      ? sixWeekRange(monthRef.y, monthRef.m, o.weekStart)
      : { start: weekParams.start, end: weekParams.end };
  return buildCalendarGridHtml(filterCalItemsByRange(events, r.start, r.end), r, {
    mode: o.viewMode,
    monthRef: o.viewMode === 'month' ? monthRef : null,
    ...assignmentViewMeta,
    weekStart: o.weekStart,
    language: o.language,
    todayIso: o.demoTodayIso,
    nowMs: o.demoNowMs,
  });
}

function capturedAtOf(payload: DuePayload | null): number | null {
  const capturedAt = payload?.capturedAt;
  return capturedAt != null && Number.isFinite(capturedAt) ? capturedAt : null;
}

function AssignmentRefreshButton({
  busy,
  autoUpdating,
  t,
  onRefresh,
}: {
  busy: boolean;
  /** 裏のタブで自動更新中 */
  autoUpdating: boolean;
  t: I18nMessages;
  onRefresh: () => void;
}) {
  const working = busy || autoUpdating;
  const ariaLabel = busy
    ? t.calendar.assignmentRefreshBusyAria
    : autoUpdating
      ? t.calendar.assignmentAutoUpdatingAria
      : t.calendar.assignmentRefreshAria;
  return (
    <button
      type="button"
      id="p-assignment-refresh-btn"
      className={`p-settings-resync-btn${working ? ' is-busy' : ''}`}
      disabled={working}
      aria-busy={working}
      aria-label={ariaLabel}
      onClick={onRefresh}
    >
      {working ? (
        <>
          <span className="p-assignment-refresh-spinner" aria-hidden />
          <span className="p-assignment-refresh-label">
            {busy ? t.calendar.assignmentPreparing : t.calendar.assignmentAutoUpdating}
          </span>
        </>
      ) : (
        <span className="p-assignment-refresh-label">{t.calendar.assignmentRefresh}</span>
      )}
    </button>
  );
}

function AssignmentRefreshStatus({ t }: { t: I18nMessages }) {
  const [before, after = ''] = t.calendar.assignmentRefreshLead.split('King LMS');
  return (
    <div className="p-assignment-refresh-status" role="status" aria-live="polite">
      <span className="p-assignment-refresh-status__spinner" aria-hidden />
      <div className="p-assignment-refresh-status__copy">
        <p className="p-assignment-refresh-status__lead">
          {before}
          <strong>King LMS</strong>
          {after}
        </p>
        <p className="p-assignment-refresh-status__hint">{t.calendar.assignmentRefreshHint}</p>
      </div>
    </div>
  );
}

// ─── コンポーネント ────────────────────────────────────────────────────────

/** King LMS の課題の締切を、週・月のカレンダーで表示する */
export function AssignmentCalendar({ payload, titles, demoTodayIso }: AssignmentCalendarProps) {
  const todayIso = demoTodayIso ?? toIsoLocal(new Date());
  const demoNowMs = demoTodayIso ? Date.parse(`${demoTodayIso}T12:00:00+09:00`) : undefined;
  const { settings, settingsReady } = useSettings();
  const { language, t } = useI18n();
  const weekStart = settings.calendarWeekStart;
  const events = useMemo(
    () => dueItemsToCalEvents(payload?.items ?? [], language),
    [payload?.items, language],
  );
  const hasData = events.length > 0;

  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [weekParams, setWeekParams] = useState(() => weekRangeContaining(todayIso));
  const [monthRef, setMonthRef] = useState(() => isoToMonthRef(todayIso));
  const [swipeAnimating, setSwipeAnimating] = useState(false);
  /** King LMS 同期ページへ遷移する直前の storage 書き込み中 */
  const [refreshNavigating, setRefreshNavigating] = useState(false);
  const autoSyncStep = useKingLmsAutoSyncStep();

  const calBodyRef = useRef<HTMLDivElement>(null);
  /** 取得時刻の「◯秒前」を1秒ごとに更新 */
  const [capturedNowMs, setCapturedNowMs] = useState(() => Date.now());
  // スワイプ中は useLayoutEffect による DOM 更新をスキップする
  const skipDomSyncRef = useRef(false);
  /** 週/月切替直後の1回だけグリッドにフェードイン（授業カレンダーと同じ playCalModeEnterAnim） */
  const pendingModeEnterAnimRef = useRef(false);

  const weekParamsRef = useRef(weekParams);
  weekParamsRef.current = weekParams;
  const prevWeekStartRef = useRef<typeof weekStart | null>(null);

  useEffect(() => {
    if (!settingsReady) return;
    const today = todayIso;
    const wp = weekParamsRef.current;

    if (prevWeekStartRef.current === null) {
      prevWeekStartRef.current = weekStart;
      const wr = weekRangeContaining(today, weekStart);
      setWeekParams(wr);
      setMonthRef(isoToMonthRef(wr.start));
      return;
    }
    if (prevWeekStartRef.current === weekStart) return;
    prevWeekStartRef.current = weekStart;

    const anchor = calendarRealignAnchorIso(today, wp);
    const wr = weekRangeContaining(anchor, weekStart);
    setWeekParams(wr);
    setMonthRef(isoToMonthRef(wr.start));
  }, [settingsReady, weekStart, todayIso]);

  // ── 現在表示範囲の HTML を生成する ────────────────────────────────────
  const gridHtml = useMemo(() => {
    if (!hasData) return '';
    return assignmentGridHtml(events, weekParams, monthRef, {
      viewMode,
      weekStart,
      language,
      demoTodayIso,
      demoNowMs,
    });
  }, [
    hasData,
    events,
    viewMode,
    monthRef,
    weekParams,
    weekStart,
    language,
    demoTodayIso,
    demoNowMs,
  ]);

  // ── グリッド HTML を DOM に反映（スワイプ中は skip） ──────────────────
  useLayoutEffect(() => {
    if (!hasData) return;
    const el = calBodyRef.current;
    if (!el || skipDomSyncRef.current) return;
    clearCalBodyLoadingAttrs(el);
    const playEnter = pendingModeEnterAnimRef.current;
    pendingModeEnterAnimRef.current = false;
    setCalBodyHtmlSmooth(el, gridHtml, undefined, { playEnterAnim: playEnter });
  }, [gridHtml, hasData]);

  // ── 保存データ取得時刻の相対表示をリアルタイム更新 ─────────────────────
  const capturedAt = capturedAtOf(payload);
  useEffect(() => {
    if (!hasData || capturedAt === null) return;
    setCapturedNowMs(Date.now());
    const id = window.setInterval(() => setCapturedNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasData, capturedAt]);

  // ── King LMS 課題データの再取得（同期ページへ遷移）──────────────────
  async function handleRefresh() {
    if (refreshNavigating) return;
    setRefreshNavigating(true);
    try {
      await storage.set({
        [SK.kingLmsAssignmentSyncPending]: true,
        [SK.kingLmsAssignmentSyncReturnUrl]: canonicalPortalHref(),
      });
      window.location.href = KING_LMS_ASSIGNMENT_SYNC_URL;
    } catch {
      setRefreshNavigating(false);
    }
  }

  // ── 前/次 ナビゲーション ─────────────────────────────────────────────
  const navigate = useCallback(
    (dir: 'prev' | 'next') => {
      if (swipeAnimating || !hasData) return;
      const el = calBodyRef.current;
      if (!el) return;

      const gridOpts = { viewMode, weekStart, language, demoTodayIso, demoNowMs };
      // 現在の HTML（スワイプアウト用）
      const oldHtml = assignmentGridHtml(events, weekParams, monthRef, gridOpts);

      // 次の表示範囲を計算してステートを更新
      let nextWp = weekParams;
      let nextMr: typeof monthRef;
      if (viewMode === 'week') {
        nextWp = dir === 'prev' ? prevWeekRange(weekParams) : nextWeekRange(weekParams);
        nextMr = isoToMonthRef(nextWp.start);
        setWeekParams(nextWp);
        setMonthRef(nextMr);
      } else {
        nextMr = shiftMonthRef(monthRef, dir === 'prev' ? -1 : 1);
        setMonthRef(nextMr);
      }

      // 次の HTML（スワイプイン用）
      const newHtml = assignmentGridHtml(events, nextWp, nextMr, gridOpts);

      if (prefersReducedMotion()) {
        clearCalBodyLoadingAttrs(el);
        return;
      }

      skipDomSyncRef.current = true;
      setSwipeAnimating(true);
      clearCalBodyLoadingAttrs(el);
      applyCalSwipe(el, dir, oldHtml, newHtml, () => {
        setSwipeAnimating(false);
        skipDomSyncRef.current = false;
      });
    },
    [
      swipeAnimating,
      hasData,
      viewMode,
      weekParams,
      monthRef,
      events,
      weekStart,
      language,
      demoTodayIso,
      demoNowMs,
    ],
  );

  // ── 週/月 モード切替 ─────────────────────────────────────────────────
  function switchMode(mode: 'week' | 'month') {
    if (!hasData || mode === viewMode || swipeAnimating) return;
    pendingModeEnterAnimRef.current = true;
    setViewMode(mode);
    const el = calBodyRef.current;
    if (el) {
      el.dataset.calMode = mode;
      // モード切替前の高さを保持してレイアウトシフトを緩和する
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 64) setRuntimeElementCss(el, 'min-height', `min-height:${h}px`);
      requestAnimationFrame(() => {
        clearRuntimeElementCss(el, 'min-height');
      });
    }
  }

  // ── ラベル ────────────────────────────────────────────────────────────
  const rangeLabel =
    viewMode === 'week'
      ? `${weekParams.start.replace(/-/g, '/')} 〜 ${weekParams.end.replace(/-/g, '/')}`
      : t.calendar.monthTitle(monthRef.y, monthRef.m + 1);

  const capturedAgo = useMemo(() => {
    if (capturedAt === null) return null;
    return formatKingLmsCapturedAgo(capturedAt, language, capturedNowMs);
  }, [capturedAt, capturedNowMs, language]);

  return (
    <section
      id="p-assignment-calendar-panel"
      className={`p-panel p-panel-cal p-panel-cal-assignment${viewMode === 'month' ? ' is-month' : ''}`}
      data-cal-kind="assignment"
    >
      {/* ヘッダー行：タイトル + 再取得ボタン */}
      <div className="p-assignment-head-row">
        <span className="p-panel-head">{t.home.assignmentCalendar}</span>
        <AssignmentRefreshButton
          busy={refreshNavigating}
          autoUpdating={autoSyncStep === 'assignments'}
          t={t}
          onRefresh={() => void handleRefresh()}
        />
      </div>

      {refreshNavigating ? <AssignmentRefreshStatus t={t} /> : null}

      {/* データ未取得メッセージ */}
      <div className="p-panel-body p-assignment-fetch-wrap" hidden={hasData}>
        <p className="p-empty">{t.calendar.assignmentNoData}</p>
      </div>

      {/* キャッシュ注意＋提出状況（Beta）の注記 */}
      <div className="p-assignment-cache-note" hidden={!hasData} role="note">
        <p>{t.calendar.assignmentCacheNote(capturedAgo)}</p>
        <p className="p-assignment-cache-note__beta">{t.calendar.assignmentBetaNote}</p>
      </div>

      <CalendarShell
        viewMode={viewMode}
        modeTitle={viewMode === 'week' ? titles.week : titles.month}
        modeGroupLabel={t.calendar.modeGroup(t.home.assignmentCalendar)}
        rangeLabel={rangeLabel}
        switchMode={switchMode}
        navigate={navigate}
        calBodyRef={calBodyRef}
        bodyHidden={!hasData}
        navDisabled={!hasData || swipeAnimating}
        controlsDisabled={!hasData || swipeAnimating}
      />
    </section>
  );
}
