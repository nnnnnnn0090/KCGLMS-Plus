/**
 * 学生ポータルのカレンダー（授業・補講・キャンパス）の表示と取得をまとめるフック。
 * `postMessage` の受け取り、1 年分の取得、表の HTML の更新、週送りのスライドまでを受け持つ。
 *
 * 古い props を閉じ込めないよう `propsRef` を使い、取得の状態のように描き直しを起こしたくない
 * 値は `calRef` にまとめる。
 *
 * ── calRef（書き換えのできる状態）の中身と、応答を見分けるキー ──
 * - `pendingKey` … `fetchRange` が頼んだ週・月の `pageFetch` とだけ照らし合わせる
 *   （`rangeKey(start, end)`）。
 * - `bulkPendingKey` … `queueBulkYearFetch` / `queueBulkExtend` による
 *   1 年分の取得だけに使う。週の取得とはキーを分け、「週の始まり」を変えて `fetchRange` が走っても、
 *   1 年分の取得の終わりを見誤らないようにする。
 * - `loading` … 週・月の取得が終わっていない。`loading` / `bulkFetching` / スライド中は
 *   `navigate` を受け付けない。`bulkFetching` 中は `fetchRange` を始めない
 *   （重なると `loading` が残り、ツールバーが押せないままになる）。
 * - `bulkFetching` … 1 年分の取得かその延長の途中。終わりは
 *   `calendar-panel-process-inbound` の [1]。
 * - `clientDataMode` + `bulkItems` + `bulkParsed` … 1 年分を取得済み。週送りは
 *   `navigateClientSide` と `applyCalSwipe` で手元のデータから描く。
 * - `pendingExtend` … 範囲の端で `queueBulkExtend` したあと、応答が届いたら週・月を
 *   確定させるための控え。
 * - `lastItems` / `lastParsed` … 最後に描いたときの入力（コース一覧が変わったときの描き直しなど）。
 * - `sessionItemsByYear` / `sessionIndex` … 授業カレンダーの「第 n 回」のために、
 *   学年度（4/1〜翌 3/31）ごとに別に取得したデータとその集計。応答は範囲の形で見分け、
 *   上のキーの流れには乗せない。
 *
 * ふつうの流れ:
 * 1. 最初の応答 → inbound の [3] で描く → `queueBulkYearFetch` で
 *    1 年分を頼む（`bulkPendingKey`）
 * 2. inbound の [1] で `clientDataMode` に移る → 以後の週送りは
 *    `navigateClientSide`（スライド）
 * 3. 範囲の端を越えるときは `queueBulkExtend` → 応答の [1] で `pendingExtend` を反映する
 */

import { useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  sixWeekRange,
  isoToMonthRef,
  type MonthRef,
  filterCalItemsByRange,
  toIsoLocal,
  weekRangeContaining,
  calParamsAfterWeekStartChange,
  type CalendarWeekStart,
} from '../../domain/calendar/dates';
import { pageFetch } from '../../services/portal/page-fetch';
import { parseCalendarRequest } from '../../services/portal/api';
import { useSettings } from '../context/settings';
import { buildCalendarGridHtml } from './grid';
import type { PortalCapturedMessage } from '../../domain/portal/types';
import { usePortalMessage } from '../hooks/usePortalMessage';
import { formatWeekTitle, formatMonthTitle } from './view-params';
import { clearCalBodyLoadingAttrs, setCalBodyHtmlSmooth } from './anim';
import { runCalendarPanelInboundMessage } from './calendar-panel-process-inbound';
import { useCalendarPanelNavigation } from './use-panel-navigation';
import { academicYearFromRange, academicYearRange, academicYearsForRange } from './kogi-session';
import {
  createCalendarPanelState,
  hasClientData,
  recordKogiSessionItems,
  type CalendarViewMode,
  type CalendarViewPosition,
} from './panel-state';
import type { CalParams, CalEvent } from '../../domain/calendar/types';
import type { ViewMeta } from './types';
import { useI18n } from '../i18n';

// ─── 設定インターフェース ──────────────────────────────────────────────────

/** カレンダー 1 つの設定（どの API から取り、どう表示するか） */
export interface CalendarPanelConfig {
  /** カレンダー API URL ビルダー */
  calUrl: (p: CalParams) => string;
  /** カレンダー種別（kogi / hoshu / campus） */
  calKind: string;
  /** 週/月それぞれのパネルタイトル */
  titles: { week: string; month: string };
  /** 週/月切替ボタングループの aria-label */
  modeGroupLabel?: string;
  /** 受信する postMessage の type */
  msgType: string;
  /** true のとき、データがない場合パネルを隠す */
  hideWhenEmpty?: boolean;
  /** King LMS コース一覧（授業カレンダーでリンク解決に使う） */
  getKingLmsCourses?: () => Array<{ displayName?: string; externalAccessUrl?: string }>;
  /** コース一覧の内容が変わったとき再描画を促す値（変わると useEffect が走る） */
  kogiDisplayDeps?: string;
  /**
   * 授業カレンダー月表示の日セルへ差し込む追加予定。
   * 週表示では帯 UI 側のため未使用（渡しても mode=week ではマージしない）。
   */
  customCalEvents?: ViewMeta['customEvents'];
  /** true のとき、設定でオンなら授業カレンダーにマスコットを載せる（ホームの授業パネルのみ指定） */
  sleepMascotSlot?: boolean;
  /** プロモーション撮影用。指定時はAPIを使わず、このデータを表示する */
  demoItems?: CalEvent[];
  /** デモ表示上の今日 */
  demoTodayIso?: string;
}

// ─── フック ───────────────────────────────────────────────────────────────

/** カレンダー 1 つの取得・表示・移動をまとめて受け持つフック */
export function useCalendarPanel({
  calUrl,
  calKind,
  titles,
  modeGroupLabel,
  msgType,
  hideWhenEmpty = false,
  getKingLmsCourses = () => [],
  kogiDisplayDeps,
  customCalEvents,
  demoItems,
  demoTodayIso,
}: CalendarPanelConfig) {
  const { settings, settingsReady } = useSettings();
  const { language, t } = useI18n();
  const weekStart = settings.calendarWeekStart;

  // ── 表示状態 ──────────────────────────────────────────────────────────
  const [viewMode, setViewMode] = useState<CalendarViewMode>('week');
  const [weekParams, setWeekParams] = useState<CalParams | null>(null);
  const [monthRef, setMonthRef] = useState<MonthRef | null>(null);
  const [gridHtml, setGridHtml] = useState('');
  const [panelVisible, setPanelVisible] = useState(!hideWhenEmpty);
  const [title, setTitle] = useState('');

  const calBodyRef = useRef<HTMLDivElement>(null);
  // アニメーション中は useLayoutEffect による DOM 更新をスキップする
  const skipDomSyncRef = useRef(false);
  const pendingEnterAnimRef = useRef(false);

  // ── props を ref で保持（コールバック内での古い値参照を防ぐ）──────────
  const propsRef = useRef({
    calUrl,
    calKind,
    hideWhenEmpty,
    getKingLmsCourses,
    msgType,
    demoItems,
    demoTodayIso,
    customCalEvents,
  });
  propsRef.current = {
    calUrl,
    calKind,
    hideWhenEmpty,
    getKingLmsCourses,
    msgType,
    demoItems,
    demoTodayIso,
    customCalEvents,
  };

  // ── 可変な表示パラメータを ref で保持（state と同期・上記モジュールコメント参照） ─
  const calRef = useRef(createCalendarPanelState());

  const weekParamsRef = useRef(weekParams);
  const monthRefRef = useRef(monthRef);
  const viewModeRef = useRef(viewMode);
  weekParamsRef.current = weekParams;
  monthRefRef.current = monthRef;
  viewModeRef.current = viewMode;

  const [toolbarLocked, setToolbarLocked] = useState(false);
  const syncToolbarLockedFromRef = useCallback(() => {
    const m = calRef.current;
    setToolbarLocked(Boolean(m.loading || m.bulkFetching || m.swipeAnimating));
  }, []);

  /** 一覧 API に渡す学生区分。応答から覚えた値を優先する */
  const currentUKbn = useCallback(
    (): string | undefined => calRef.current.storedUKbn || weekParamsRef.current?.uKbn,
    [],
  );
  const commitWeekParams = useCallback((wp: CalParams) => {
    setWeekParams(wp);
    weekParamsRef.current = wp;
  }, []);
  const commitMonthRef = useCallback((mr: MonthRef) => {
    setMonthRef(mr);
    monthRefRef.current = mr;
  }, []);
  const viewPosition = useCallback(
    (): CalendarViewPosition => ({
      mode: viewModeRef.current,
      weekParams: weekParamsRef.current,
      monthRef: monthRefRef.current,
    }),
    [],
  );
  const updateTitle = useCallback(
    (range: { start: string; end: string }) => {
      if (viewModeRef.current === 'week')
        setTitle(formatWeekTitle(range.start, range.end, language));
      else if (monthRefRef.current) setTitle(formatMonthTitle(monthRefRef.current, language));
    },
    [language],
  );

  // ── ビューメタ（描画時に使う設定まとめ） ────────────────────────────
  const viewMetaForRender = useCallback(
    (): ViewMeta => ({
      mode: viewModeRef.current,
      monthRef: viewModeRef.current === 'month' ? monthRefRef.current : null,
      kingLmsCourses: propsRef.current.getKingLmsCourses(),
      calKind: propsRef.current.calKind,
      weekStart,
      language,
      todayIso: propsRef.current.demoTodayIso,
      // 月表示の日セル用。週は帯のみなので mode 側で無視される
      customEvents: propsRef.current.customCalEvents,
      kogiSessionIndex: calRef.current.sessionIndex,
    }),
    [weekStart, language],
  );

  // ── 現在表示している範囲の CalParams ─────────────────────────────────
  const visibleParsed = useCallback((): CalParams | null => {
    const uK = currentUKbn();
    if (!uK) return null;
    if (viewModeRef.current === 'month' && monthRefRef.current) {
      const r = sixWeekRange(monthRefRef.current.y, monthRefRef.current.m, weekStart);
      return { uKbn: uK, ...r };
    }
    if (weekParamsRef.current) return { ...weekParamsRef.current, uKbn: uK };
    return null;
  }, [weekStart, currentUKbn]);

  // ── パネル表示切替 ────────────────────────────────────────────────────
  const applyPanelVisibility = useCallback(
    (html: string, hasItems: boolean, opts?: { enterAnim?: boolean }) => {
      if (propsRef.current.hideWhenEmpty && !hasItems) {
        setPanelVisible(false);
        return;
      }
      setPanelVisible(true);
      pendingEnterAnimRef.current = opts?.enterAnim ?? false;
      setGridHtml(html);
    },
    [],
  );

  // ── 授業カレンダー「第 n 回」用の学年度データ取得 ─────────────────────
  const ensureKogiSessionData = useCallback(
    (range: { start: string; end: string }) => {
      const p = propsRef.current;
      if (p.calKind !== 'kogi' || p.demoItems) return;
      const m = calRef.current;
      const uK = currentUKbn();
      if (!uK || !range.start || !range.end) return;
      for (const year of academicYearsForRange(range.start, range.end)) {
        if (m.sessionRequestedYears.has(year)) continue;
        m.sessionRequestedYears.add(year);
        pageFetch(p.calUrl({ uKbn: uK, ...academicYearRange(year) }));
      }
    },
    [currentUKbn],
  );

  // ── クライアントサイド再描画（バルクデータ使用） ──────────────────────
  const redrawFromClient = useCallback(
    (opts?: { enterAnim?: boolean }) => {
      const m = calRef.current;
      if (!m.clientDataMode || !m.bulkParsed || m.bulkItems === null) return;
      const vp = visibleParsed();
      if (!vp?.start || !vp?.end) return;

      ensureKogiSessionData(vp);
      const filtered = filterCalItemsByRange(m.bulkItems, vp.start, vp.end);
      m.lastItems = filtered;
      m.lastParsed = vp;
      updateTitle(vp);
      applyPanelVisibility(
        buildCalendarGridHtml(filtered, vp, viewMetaForRender()),
        filtered.length > 0,
        opts,
      );
    },
    [applyPanelVisibility, ensureKogiSessionData, viewMetaForRender, visibleParsed, updateTitle],
  );

  // ── 通常の再描画（fetch レスポンス後） ───────────────────────────────
  const redraw = useCallback(
    (items: CalEvent[], parsed: CalParams, opts?: { enterAnim?: boolean }) => {
      if (hasClientData(calRef.current)) {
        redrawFromClient(opts);
        return;
      }
      ensureKogiSessionData(parsed);
      updateTitle(parsed);
      applyPanelVisibility(
        buildCalendarGridHtml(items, parsed, viewMetaForRender()),
        items.length > 0,
        opts,
      );
    },
    [applyPanelVisibility, ensureKogiSessionData, redrawFromClient, viewMetaForRender, updateTitle],
  );

  /** いまの表示を、取得済みのデータで描き直す（設定やコース一覧が変わったとき） */
  const redrawCurrent = useCallback(() => {
    const m = calRef.current;
    if (hasClientData(m)) redrawFromClient({ enterAnim: false });
    else if (m.lastParsed) redraw(m.lastItems, m.lastParsed, { enterAnim: false });
  }, [redraw, redrawFromClient]);

  const {
    clearLoadingWatchdog,
    clearBulkWatchdog,
    queueBulkYearFetch,
    navigate,
    switchMode,
    realignToWeekStart,
  } = useCalendarPanelNavigation({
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
  });

  // ── postMessage ハンドラ（usePortalMessage と信頼条件を共有） ───────────
  /** 学年度 1 年分の応答なら「第 n 回」の集計に回して true を返す（グリッドの照合には流さない） */
  const consumeKogiSessionMessage = useCallback(
    (msg: PortalCapturedMessage): boolean => {
      if (propsRef.current.calKind !== 'kogi') return false;
      const d = msg as unknown as Record<string, unknown>;
      if (!Array.isArray(d.items) || !d.requestUrl) return false;
      const parsed = parseCalendarRequest(String(d.requestUrl));
      const year = parsed ? academicYearFromRange(parsed.start, parsed.end) : null;
      if (year === null) return false;

      recordKogiSessionItems(calRef.current, year, d.items as CalEvent[]);
      // 週／月の取得待ち中は、その応答の描画で回数も載るので触らない（読み込み表示を上書きしない）
      if (!calRef.current.loading) redrawCurrent();
      return true;
    },
    [redrawCurrent],
  );

  const handleCapturedMessage = useCallback(
    (msg: PortalCapturedMessage) => {
      if (propsRef.current.demoItems) return;
      if (consumeKogiSessionMessage(msg)) return;
      runCalendarPanelInboundMessage(msg as unknown as Record<string, unknown>, {
        msgType: propsRef.current.msgType,
        calRef,
        weekParamsRef,
        monthRefRef,
        viewModeRef,
        setWeekParams,
        setMonthRef,
        redrawFromClient,
        redraw,
        queueBulkYearFetch,
        weekStart,
        syncToolbarLocked: syncToolbarLockedFromRef,
      });
    },
    [
      consumeKogiSessionMessage,
      queueBulkYearFetch,
      redraw,
      redrawFromClient,
      weekStart,
      syncToolbarLockedFromRef,
    ],
  );

  usePortalMessage(handleCapturedMessage, { msgTypes: [msgType] });

  useEffect(() => {
    if (!demoItems) return;
    const wr = calParamsAfterWeekStartChange(
      { ...weekRangeContaining(toIsoLocal(new Date()), weekStart), uKbn: '1' },
      weekStart,
      toIsoLocal(new Date()),
    );
    commitWeekParams(wr);
    commitMonthRef(isoToMonthRef(wr.start));

    const m = calRef.current;
    m.storedUKbn = '1';
    m.clientDataMode = true;
    m.bulkItems = demoItems;
    m.bulkParsed = { start: '2000-01-01', end: '2100-01-01' };
    m.lastItems = demoItems;
    m.lastParsed = wr;
    redrawFromClient({ enterAnim: true });
  }, [demoItems, redrawFromClient, weekStart, commitWeekParams, commitMonthRef]);

  // ── DOM 同期（gridHtml の変更を calBody に反映） ─────────────────────
  useLayoutEffect(() => {
    const el = calBodyRef.current;
    if (!el || !panelVisible || skipDomSyncRef.current) return;
    clearCalBodyLoadingAttrs(el);
    const playEnter = pendingEnterAnimRef.current;
    pendingEnterAnimRef.current = false;
    setCalBodyHtmlSmooth(el, gridHtml, undefined, { playEnterAnim: playEnter });
  }, [gridHtml, panelVisible]);

  /** ストレージ読込前は in-memory 既定の月曜扱い。初回 ready で保存値が日曜なら必ず再整列する */
  const prevCalendarWeekStartRef = useRef<CalendarWeekStart>('monday');
  useEffect(() => {
    if (!settingsReady || prevCalendarWeekStartRef.current === weekStart) return;
    prevCalendarWeekStartRef.current = weekStart;
    realignToWeekStart();
  }, [weekStart, settingsReady, realignToWeekStart]);

  // ── 授業カレンダー: King LMS コース一覧の更新 → 再描画 ────────────────
  useEffect(() => {
    const m = calRef.current;
    if (!m.loading) clearLoadingWatchdog();
    if (!m.bulkFetching) clearBulkWatchdog();
  }, [gridHtml, clearBulkWatchdog, clearLoadingWatchdog]);

  useEffect(() => {
    if (kogiDisplayDeps === undefined || calRef.current.lastParsed === null) return;
    redrawCurrent();
  }, [kogiDisplayDeps, redrawCurrent]);

  // ── 言語変更 → 固定文言を含むグリッドを再描画 ───────────────────────
  useEffect(() => {
    redrawCurrent();
  }, [language, redrawCurrent]);

  useEffect(
    () => () => {
      clearLoadingWatchdog();
      clearBulkWatchdog();
    },
    [clearBulkWatchdog, clearLoadingWatchdog],
  );

  // ── 返却値 ───────────────────────────────────────────────────────────
  const modeTitle = viewMode === 'week' ? titles.week : titles.month;
  const resolvedModeGroupLabel = modeGroupLabel ?? t.calendar.modeGroup(modeTitle);

  return {
    calBodyRef,
    panelVisible,
    viewMode,
    calKind,
    modeTitle,
    modeGroupLabel: resolvedModeGroupLabel,
    title,
    switchMode,
    navigate,
    toolbarLocked,
    weekParams,
    weekStart,
  };
}
