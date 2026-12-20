/**
 * `useCalendarPanel` が受け取る `postMessage` の処理。書き換えのできる `calRef` と
 * React の `setState` の両方を扱う。分かれ道が多いので `use-panel` から切り出してある。
 *
 * 分かれ道（`pendingKey` は週・月の `fetchRange` に、`bulkPendingKey` は
 * 1 年分の取得とその延長にだけ使う）:
 * - [1] 1 年分の取得が終わった … `bulkPendingKey` が合い、取得中ならつないで
 *   `clientDataMode` へ移る
 * - [2] 手元のデータで動いている間に届いた別の応答 … 表は触らず、週・月の情報だけ更新する
 * - [2b] 待っていた取得とキーが合わないなど … [2] と同じく情報だけ更新する
 *   （1 年分の応答は [1] に任せる）
 * - [3] 週・月の取得が終わった … 読み込み中で `pendingKey` が合うとき。または頼む前に
 *   送り直しで届いた最初の描画
 * - それ以外 … どれとも合わない遅れた応答として捨てる
 */

import type { Dispatch, RefObject, SetStateAction } from 'react';
import {
  addDaysIso,
  calEventDayIso,
  weekRangeContaining,
  isoToMonthRef,
  type CalendarWeekStart,
  type MonthRef,
} from '../../domain/calendar/dates';
import { parseCalendarRequest } from '../../services/portal/api';
import { mergeCalItemLists, rangeKey } from './merge';
import { storeFromParsed, storePassive } from './view-params';
import type { CalParams, CalEvent } from '../../domain/calendar/types';

/** use-panel 内の calRef.current と同等のミュータブル塊 */
export interface CalendarPanelCalMutable {
  /** 週／月の直接 `pageFetch` と照合するキー（`fetchRange` など） */
  pendingKey: string | null;
  /** 年バルク／延長フェッチ専用。`pendingKey` と分離し、週の再取得と競合しないようにする */
  bulkPendingKey: string | null;
  loading: boolean;
  bulkFetching: boolean;
  bulkFetchKind: null | 'initial' | 'extend-next' | 'extend-prev';
  clientDataMode: boolean;
  bulkItems: CalEvent[] | null;
  bulkParsed: { start: string; end: string } | null;
  pendingExtend: null | { weekParams?: CalParams; monthRef?: MonthRef };
  pendingEnterAnim: boolean;
  swipeAnimating: boolean;
  lastItems: CalEvent[];
  lastParsed: CalParams | null;
  storedUKbn: string;
}

interface CalendarPanelInboundContext {
  msgType: string;
  calRef: RefObject<CalendarPanelCalMutable>;
  weekParamsRef: RefObject<CalParams | null>;
  monthRefRef: RefObject<MonthRef | null>;
  viewModeRef: RefObject<'week' | 'month'>;
  setWeekParams: Dispatch<SetStateAction<CalParams | null>>;
  setMonthRef: Dispatch<SetStateAction<MonthRef | null>>;
  redrawFromClient: (opts?: { enterAnim?: boolean }) => void;
  redraw: (items: CalEvent[], parsed: CalParams, opts?: { enterAnim?: boolean }) => void;
  queueBulkYearFetch: () => void;
  /** 週の左端（サーバ返却の週境界をローカル表示に揃える） */
  weekStart: CalendarWeekStart;
  /**
   * `loading` / `bulkFetching` / `swipeAnimating` を変えたあとに呼び、
   * ツールバーを押せるかどうかを React の状態へ反映する
   */
  syncToolbarLocked?: () => void;
}

/** [2] / [2b] 共通: グリッドは変えず週・月の参照だけポータル側に追随させる */
function applyPassiveWeekMonthFromMessage(
  ctx: CalendarPanelInboundContext,
  parsed: CalParams,
  isMonth: boolean,
): void {
  const m = ctx.calRef.current;
  m.storedUKbn = parsed.uKbn || m.storedUKbn;
  const hadWeekParams = ctx.weekParamsRef.current !== null;
  const passive = storePassive(parsed, isMonth, ctx.weekParamsRef.current, ctx.monthRefRef.current);
  let wp = passive.weekParams;
  let mr = passive.monthRef;
  if (wp && !isMonth && ctx.viewModeRef.current === 'week' && !hadWeekParams) {
    const n = weekRangeContaining(parsed.start, ctx.weekStart);
    wp = { uKbn: parsed.uKbn || n.uKbn, start: n.start, end: n.end };
    mr = isoToMonthRef(n.start);
  }
  if (wp && wp !== ctx.weekParamsRef.current) {
    ctx.setWeekParams(wp);
    ctx.weekParamsRef.current = wp;
  }
  if (mr && mr !== ctx.monthRefRef.current) {
    ctx.setMonthRef(mr);
    ctx.monthRefRef.current = mr;
  }
}

/** [1] 年バルク（または延長）の結果を、保持しているクライアント側データへマージする */
function mergeBulkItems(m: CalendarPanelCalMutable, parsed: CalParams, items: CalEvent[]): void {
  const kind = m.bulkFetchKind;
  m.bulkFetchKind = null;
  if (kind === 'extend-next' && m.bulkParsed) {
    m.bulkItems = mergeCalItemLists(m.bulkItems ?? [], items);
    m.bulkParsed = { start: m.bulkParsed.start, end: parsed.end };
    return;
  }
  if (kind === 'extend-prev' && m.bulkParsed) {
    m.bulkItems = mergeCalItemLists(items, m.bulkItems ?? []);
    m.bulkParsed = { start: parsed.start, end: m.bulkParsed.end };
    return;
  }
  // 年バルクが空なら、直前に描いた分を捨てない
  // 年をまたぐ週では、年間応答の対象外だった日付の予定も引き続き表示する。
  const outside = m.lastItems.filter((event) => {
    const day = calEventDayIso(event);
    return day < parsed.start || day >= parsed.end;
  });
  m.bulkItems = items.length ? [...items, ...outside] : [...m.lastItems];
  m.bulkParsed = parsed;
  m.clientDataMode = true;
}

/** バルク取得を待っていた週／月の移動を、ここで確定させる */
function applyPendingExtend(ctx: CalendarPanelInboundContext, m: CalendarPanelCalMutable): void {
  const pending = m.pendingExtend;
  if (!pending) return;
  if (pending.weekParams) {
    ctx.setWeekParams(pending.weekParams);
    ctx.weekParamsRef.current = pending.weekParams;
  }
  if (pending.monthRef) {
    ctx.setMonthRef(pending.monthRef);
    ctx.monthRefRef.current = pending.monthRef;
  }
  m.pendingExtend = null;
}

function finishBulkFetch(
  ctx: CalendarPanelInboundContext,
  parsed: CalParams,
  items: CalEvent[],
): void {
  const m = ctx.calRef.current;
  // 週の再取得と並走し得るため、`pendingKey` / `loading` は触らない（直接フェッチ側に任せる）
  m.bulkFetching = false;
  m.bulkPendingKey = null;
  mergeBulkItems(m, parsed, items);
  applyPendingExtend(ctx, m);
  ctx.redrawFromClient({ enterAnim: false });
  ctx.syncToolbarLocked?.();
}

/** 週表示では、サーバーの週境界ではなく設定の週の始まりに揃える */
function weekAlignedParams(
  ctx: CalendarPanelInboundContext,
  parsed: CalParams,
  isMonth: boolean,
): { weekParams: CalParams | null; monthRef: MonthRef | null } {
  const sf = storeFromParsed(parsed, isMonth, ctx.weekParamsRef.current, ctx.monthRefRef.current);
  if (isMonth || ctx.viewModeRef.current !== 'week') return sf;
  const n = weekRangeContaining(parsed.start, ctx.weekStart);
  return {
    weekParams: { uKbn: parsed.uKbn || n.uKbn, start: n.start, end: n.end },
    monthRef: sf.monthRef ?? isoToMonthRef(n.start),
  };
}

/** [3] 週／月の直接取得の結果でグリッドを描き直し、次の移動に備えて年バルクを予約する */
function finishDirectFetch(
  ctx: CalendarPanelInboundContext,
  parsed: CalParams,
  isMonth: boolean,
  items: CalEvent[],
): void {
  const m = ctx.calRef.current;
  m.pendingKey = null;
  m.loading = false;
  m.storedUKbn = parsed.uKbn || m.storedUKbn;

  const { weekParams, monthRef } = weekAlignedParams(ctx, parsed, isMonth);
  ctx.setWeekParams(weekParams);
  ctx.weekParamsRef.current = weekParams;
  ctx.setMonthRef(monthRef);
  ctx.monthRefRef.current = monthRef;

  // 週表示では URL の区間がポータル既定（月曜始まり）のまま返ることがある。
  // state 側では weekStart に揃えた weekParams を使うので、描画・lastParsed もそれに合わせる。
  const drawParsed: CalParams =
    !isMonth && ctx.viewModeRef.current === 'week' && weekParams ? weekParams : parsed;

  m.lastItems = items;
  m.lastParsed = drawParsed;

  const enterAnim = m.pendingEnterAnim;
  m.pendingEnterAnim = false;
  ctx.redraw(items, drawParsed, { enterAnim });
  ctx.syncToolbarLocked?.();
  window.setTimeout(() => ctx.queueBulkYearFetch(), 0);
}

type InboundAction = 'bulk' | 'passive' | 'direct' | 'drop';

interface KeyMatch {
  /** 週／月の直接取得で待っているキーと一致 */
  fetch: boolean;
  /** 年バルクで待っているキーと一致 */
  bulk: boolean;
}

/** 別の pendingKey に対する応答や、古い loading 中の応答。年バルクの応答は [1] に任せる */
function isStaleForDirect(m: CalendarPanelCalMutable, match: KeyMatch): boolean {
  if (match.bulk) return false;
  return m.pendingKey !== null ? !match.fetch : m.loading;
}

/** `pageFetch` より先に届くリプレイ等では loading / pendingKey が未設定のままのことがある */
function isDirectResult(m: CalendarPanelCalMutable, match: KeyMatch): boolean {
  if (m.loading) return match.fetch;
  return !m.bulkFetching && m.pendingKey === null && !match.bulk;
}

/** 受け取った応答を、ファイル冒頭の [1]〜[3] のどれとして扱うかを決める */
function classifyInbound(m: CalendarPanelCalMutable, key: string): InboundAction {
  const match: KeyMatch = {
    fetch: m.pendingKey !== null && key === m.pendingKey,
    bulk: m.bulkPendingKey !== null && key === m.bulkPendingKey,
  };
  if (match.bulk && m.bulkFetching) return 'bulk';
  if ((m.clientDataMode && m.bulkParsed) || isStaleForDirect(m, match)) return 'passive';
  return isDirectResult(m, match) ? 'direct' : 'drop';
}

/** カレンダーの取得結果を 1 通受け取り、ファイル冒頭の [1]〜[3] のどれかとして処理する。関係のないメッセージは無視する */
export function runCalendarPanelInboundMessage(
  d: Record<string, unknown>,
  ctx: CalendarPanelInboundContext,
): void {
  if (d.type !== ctx.msgType || !Array.isArray(d.items)) return;
  const parsed = d.requestUrl ? parseCalendarRequest(String(d.requestUrl)) : null;
  if (!parsed) return;

  const items = d.items as CalEvent[];
  const isMonth = parsed.end === addDaysIso(parsed.start, 42);
  const action = classifyInbound(ctx.calRef.current, rangeKey(parsed.start, parsed.end));
  if (action === 'bulk') finishBulkFetch(ctx, parsed, items);
  else if (action === 'passive') applyPassiveWeekMonthFromMessage(ctx, parsed, isMonth);
  else if (action === 'direct') finishDirectFetch(ctx, parsed, isMonth, items);
}
