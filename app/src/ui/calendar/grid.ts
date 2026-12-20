/**
 * カレンダーの表の HTML を組み立てる。DOM には触らず、`buildCalendarGridHtml` の結果を
 * 呼び出し側が `innerHTML` に入れる。
 */

import {
  enumerateRange,
  parseIsoLocal,
  toIsoLocal,
  calEventDayIso,
  type CalendarWeekStart,
} from '../../domain/calendar/dates';
import { esc, escAttr, plainFromHtml } from '../../lib/dom';
import {
  parseKogiMeta,
  parseLeadingPeriodTitle,
  kogiPeriodNum,
  kogiPeriodTimeRange,
  findKingLmsUrl,
  syllabusUrl,
} from './kogi';
import { lookupKogiSession } from './kogi-session';
import type { CalEvent } from '../../domain/calendar/types';
import type { ViewMeta } from './types';
import { assignmentStatusLabel, resolveAssignmentDisplayStatus } from './assignment';
import { messagesForLanguage, normalizeLanguage } from '../../domain/i18n/messages';
import { type AppLanguage } from '../../domain/i18n/languages';
import { buildKingLmsSamlLoginUrl } from '../../domain/king-lms/navigation-urls';
import {
  customCalEventsForIsoDate,
  formatCustomCalEventTimeLabel,
  type CustomCalEvent,
} from '../../domain/calendar/custom-events';

/** 列順は `enumerateRange` と一致するよう weekStart に応じて並べる */
function weekdayLabels(weekStart: CalendarWeekStart, language: AppLanguage): string[] {
  const t = messagesForLanguage(language).calendar;
  return weekStart === 'sunday' ? t.weekdaysSunday : t.weekdaysMonday;
}

function customEventsAsCalEvents(
  customEvents: readonly CustomCalEvent[],
  iso: string,
  language: AppLanguage,
): CalEvent[] {
  const t = messagesForLanguage(language).calendar;
  return customCalEventsForIsoDate(customEvents, iso).map((ev) => ({
    title: ev.title,
    start: iso,
    calTime: formatCustomCalEventTimeLabel(ev, t.customEventAllDay),
    customEventId: ev.id,
  }));
}

// ─── 1 日分のイベント HTML ────────────────────────────────────────────────

type DayEventOpts = Pick<
  ViewMeta,
  'calKind' | 'mode' | 'kingLmsCourses' | 'language' | 'nowMs' | 'kogiSessionIndex'
> & { language: AppLanguage };

/** 月表示の追加予定。週帯と同じくバッジ＋タイトル＋時刻 */
function customEventHtml(ev: CalEvent, language: AppLanguage): string {
  const t = messagesForLanguage(language);
  const title = ev.title || t.common.untitled;
  const timePlain = String(ev.calTime ?? '').trim();
  const badge = `<span class="p-cal-custom-ev-badge" aria-hidden="true">${esc(t.calendar.customEventBadge)}</span>`;
  const metaHtml = timePlain ? `<span class="p-cal-ev-meta">${esc(timePlain)}</span>` : '';
  return (
    `<button type="button" class="p-cal-ev p-cal-custom-ev" data-cal-kind="custom" data-custom-event-id="${escAttr(ev.customEventId ?? '')}" aria-label="${escAttr(`${title} · ${timePlain}`)}">` +
    badge +
    `<span class="p-cal-ev-title">${esc(title)}</span>` +
    metaHtml +
    '</button>'
  );
}

/** 1 件の予定について、表示と data 属性に使う値 */
interface EventFacts {
  period: string | number | null | undefined;
  room: string;
  session: number | null;
  meta: string;
  tipPlain: string;
  timeRange: string;
  dueIso: string;
  assignmentStatus: ReturnType<typeof resolveAssignmentDisplayStatus> | 'unknown';
  href: string;
}

/** ポータルのカレンダー（授業・課題以外）か。ポータルの並び順とリンク先をそのまま使う */
function isPortalScheduleKind(calKind: string): boolean {
  return calKind !== 'kogi' && calKind !== 'assignment' && calKind !== 'custom';
}

/** ポータルが付けたリンク先のうち、開いてよいもの（http(s) か同じサイトの相対パス） */
function safePortalEventUrl(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  try {
    const base = typeof location !== 'undefined' ? location.origin : undefined;
    const u = base ? new URL(s, base) : new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

/** リンク先。予定に無ければ、授業は King LMS のコース、それ以外はシラバスから探す */
function eventHref(
  ev: CalEvent,
  calKind: string,
  kingLmsCourses: ViewMeta['kingLmsCourses'],
  tipPlain: string,
): string {
  const fromEv = String(ev.href ?? '').trim();
  if (fromEv) return fromEv;
  if (isPortalScheduleKind(calKind)) {
    const fromPortal = safePortalEventUrl(ev.url);
    if (fromPortal) return fromPortal;
  }
  return calKind === 'kogi'
    ? findKingLmsUrl(kingLmsCourses, ev.title ?? '')
    : syllabusUrl(ev.tooltip ?? '', tipPlain);
}

/** 授業の「n 限 · 教室 · 第 n 回」 */
function kogiMetaText(
  period: EventFacts['period'],
  room: string,
  session: number | null,
  language: AppLanguage,
): string {
  const t = messagesForLanguage(language).calendar;
  return [
    period && t.periodValue(String(period)),
    room,
    session !== null && t.sessionValue(session),
  ]
    .filter(Boolean)
    .join(' · ');
}

function eventFacts(ev: CalEvent, opts: DayEventOpts): EventFacts {
  const { calKind } = opts;
  const isKogi = calKind === 'kogi';
  const isAssignment = calKind === 'assignment';
  const { period: periodFromTip, room } = parseKogiMeta(ev.tooltip ?? '');
  const period = periodFromTip || parseLeadingPeriodTitle(ev.title ?? '').firstNum;
  const session = isKogi ? lookupKogiSession(opts.kogiSessionIndex, ev) : null;
  const kogiMeta = kogiMetaText(period, room, session, opts.language);
  const tipPlain = plainFromHtml(ev.tooltip ?? '');
  const dueIso = isAssignment ? String(ev.start ?? '').trim() : '';
  return {
    period,
    room,
    session,
    meta: String(ev.calMeta ?? '').trim() || kogiMeta,
    tipPlain,
    timeRange: isKogi ? kogiPeriodTimeRange(period) : String(ev.calTime ?? ''),
    dueIso,
    assignmentStatus: isAssignment
      ? resolveAssignmentDisplayStatus(ev.assignmentSubmitted, dueIso || undefined, opts.nowMs)
      : 'unknown',
    href: eventHref(ev, calKind, opts.kingLmsCourses, tipPlain),
  };
}

function attr(name: string, value: string | null | undefined | false): string {
  return value ? ` ${name}="${escAttr(value)}"` : '';
}

function eventDataAttrs(ev: CalEvent, f: EventFacts, opts: DayEventOpts): string {
  const { calKind } = opts;
  const t = messagesForLanguage(opts.language).calendar;
  const isKogi = calKind === 'kogi';
  const sub = ev.assignmentSubmitted;
  const subValue = calKind === 'assignment' && sub !== undefined ? String(sub) : null;
  return (
    `data-cal-title="${escAttr(ev.title ?? '')}" ` +
    `data-cal-meta="${escAttr(f.meta)}" ` +
    `data-cal-tip="${escAttr(f.tipPlain)}" ` +
    `data-cal-time="${escAttr(f.timeRange)}"` +
    attr('data-cal-kind', calKind) +
    attr('data-cal-due-iso', f.dueIso) +
    attr('data-cal-assignment-submitted', subValue) +
    attr('data-cal-assignment-status', f.assignmentStatus !== 'unknown' && f.assignmentStatus) +
    attr('data-cal-kogi-period', isKogi && f.period ? String(f.period).trim() : null) +
    attr('data-cal-kogi-room', isKogi && f.room ? String(f.room).trim() : null) +
    attr('data-cal-kogi-session', f.session !== null ? t.sessionValue(f.session) : null)
  );
}

const ASSIGNMENT_STATUS_CLASS: Partial<Record<EventFacts['assignmentStatus'], string>> = {
  submitted: 'is-assignment-submitted',
  pending: 'is-assignment-pending',
  overdue: 'is-assignment-overdue',
};

function eventInnerHtml(ev: CalEvent, f: EventFacts, opts: DayEventOpts): string {
  const language = opts.language;
  const titleSpan = `<span class="p-cal-ev-title">${esc(ev.title || messagesForLanguage(language).common.untitled)}</span>`;
  const metaHtml =
    opts.mode !== 'month' && f.meta ? `<span class="p-cal-ev-meta">${esc(f.meta)}</span>` : '';
  if (f.assignmentStatus === 'unknown') return `${titleSpan}${metaHtml}`;
  const badge = `<span class="p-cal-ev-assignment-badge is-${escAttr(f.assignmentStatus)}" aria-hidden="true">${esc(assignmentStatusLabel(f.assignmentStatus, language))}</span>`;
  return `${badge}${titleSpan}${metaHtml}`;
}

function calendarEventHtml(ev: CalEvent, opts: DayEventOpts): string {
  const f = eventFacts(ev, opts);
  const statusClass = ASSIGNMENT_STATUS_CLASS[f.assignmentStatus];
  const evClass = statusClass ? `p-cal-ev ${statusClass}` : 'p-cal-ev';
  const dataAttrs = eventDataAttrs(ev, f, opts);
  const inner = eventInnerHtml(ev, f, opts);
  // King LMS へのリンクは、ログイン切れでも開けるよう SAML ログイン経由にする
  const viaSaml = opts.calKind === 'kogi' || opts.calKind === 'assignment';
  const navigationHref = f.href && viaSaml ? buildKingLmsSamlLoginUrl(f.href) : f.href;
  return navigationHref
    ? `<a class="${escAttr(evClass)}" href="${escAttr(navigationHref)}" target="_blank" rel="noopener noreferrer" ${dataAttrs}>${inner}</a>`
    : `<div class="${escAttr(evClass)}" ${dataAttrs}>${inner}</div>`;
}

/** 授業カレンダーでは、空いた時限の分だけ隙間を入れて時限の位置を揃える */
function periodGapHtml(prevPeriod: number | null, period: number): string {
  const gapFrom = prevPeriod === null ? 1 : prevPeriod + 1;
  return '<div class="p-cal-ev-gap" aria-hidden="true"></div>'.repeat(
    Math.max(0, period - gapFrom),
  );
}

function buildDayEventsHtml(
  dayItems: CalEvent[],
  rawOpts: Omit<DayEventOpts, 'language'> & { language?: AppLanguage },
): string {
  const opts: DayEventOpts = { ...rawOpts, language: normalizeLanguage(rawOpts.language) };
  const parts: string[] = [];
  let prevPeriod: number | null = null;
  for (const ev of dayItems) {
    if (ev.customEventId) {
      parts.push(customEventHtml(ev, opts.language));
      continue;
    }
    const pNum = opts.calKind === 'kogi' ? kogiPeriodNum(ev) : null;
    if (pNum !== null) {
      parts.push(periodGapHtml(prevPeriod, pNum));
      prevPeriod = pNum;
    }
    parts.push(calendarEventHtml(ev, opts));
  }
  return parts.join('');
}

// ─── グリッド HTML ─────────────────────────────────────────────────────────

function groupEventsByDay(items: CalEvent[]): Map<string, CalEvent[]> {
  const byDay = new Map<string, CalEvent[]>();
  for (const item of Array.isArray(items) ? items : []) {
    const day = calEventDayIso(item);
    if (!day) continue;
    const bucket = byDay.get(day);
    if (bucket) bucket.push(item);
    else byDay.set(day, [item]);
  }
  return byDay;
}

/** 時限順（時限の無いものは末尾） */
function compareKogiPeriod(a: CalEvent, b: CalEvent): number {
  const pa = kogiPeriodNum(a);
  const pb = kogiPeriodNum(b);
  if (pa === null || pb === null) return (pa === null ? 1 : 0) - (pb === null ? 1 : 0);
  return pa - pb;
}

interface GridContext {
  mode: 'week' | 'month';
  monthRef: ViewMeta['monthRef'];
  calKind: string;
  language: AppLanguage;
  todayIso: string;
  byDay: Map<string, CalEvent[]>;
  customEvents: readonly CustomCalEvent[];
  holidays: NonNullable<ViewMeta['holidays']>;
  eventOpts: Omit<DayEventOpts, 'language'> & { language: AppLanguage };
}

function propOrderNum(ev: CalEvent): number {
  const n = Number(ev.propOrder);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
}

/** ポータルと同じ並び（開始 → propOrder → タイトル） */
function comparePortalEventOrder(a: CalEvent, b: CalEvent): number {
  const sa = String(a.start ?? '');
  const sb = String(b.start ?? '');
  if (sa !== sb) return sa < sb ? -1 : 1;
  const pa = propOrderNum(a);
  const pb = propOrderNum(b);
  if (pa !== pb) return pa - pb;
  return String(a.title ?? '').localeCompare(String(b.title ?? ''), 'ja');
}

function dayItemsFor(iso: string, ctx: GridContext): CalEvent[] {
  const dayItems = [...(ctx.byDay.get(iso) ?? [])];
  if (isPortalScheduleKind(ctx.calKind)) return dayItems.sort(comparePortalEventOrder);
  if (ctx.calKind !== 'kogi') return dayItems;
  dayItems.sort(compareKogiPeriod);
  // 月表示: 追加予定は授業の下に載せる（週は帯 UI のみ）
  if (ctx.mode === 'month')
    dayItems.push(...customEventsAsCalEvents(ctx.customEvents, iso, ctx.language));
  return dayItems;
}

function dayCellHtml(iso: string, ctx: GridContext): string {
  const d = parseIsoLocal(iso);
  const label = `${d.getMonth() + 1}/${d.getDate()}`;
  const isToday = iso === ctx.todayIso;
  // 月表示で対象月以外のセルを淡色にする
  const isMuted =
    ctx.mode === 'month' &&
    !!ctx.monthRef &&
    (d.getFullYear() !== ctx.monthRef.y || d.getMonth() !== ctx.monthRef.m);
  const evHtml = buildDayEventsHtml(dayItemsFor(iso, ctx), ctx.eventOpts);
  const holidayName = ctx.holidays.get(iso);
  const isHoliday = holidayName !== undefined;
  const cls = [
    'p-cal-cell',
    isMuted && 'is-muted',
    isToday && 'is-today',
    isHoliday && 'is-holiday',
  ]
    .filter(Boolean)
    .join(' ');
  const ariaCur = isToday ? ' aria-current="date"' : '';
  const calendarMessages = messagesForLanguage(ctx.language).calendar;
  const dayAdd =
    ctx.calKind === 'kogi' && ctx.mode === 'month'
      ? `<button type="button" class="p-cal-custom-day-add" data-custom-day-add="${escAttr(iso)}" aria-label="${escAttr(calendarMessages.customBandAddAria)}" title="${escAttr(calendarMessages.customBandAdd)}">＋</button>`
      : '';
  const holidayLabel = isHoliday ? holidayName || calendarMessages.holiday : '';
  const holidayHtml = isHoliday
    ? `<span class="p-cal-holiday-name" title="${escAttr(holidayLabel)}">${esc(holidayLabel)}</span>`
    : '';
  const holidayAttr = isHoliday ? ` data-cal-holiday="${escAttr(holidayLabel)}"` : '';
  return (
    `<div class="${cls}"${ariaCur}${holidayAttr} data-cal-day-iso="${escAttr(iso)}">` +
    `<div class="p-cal-day-num"><span>${esc(label)}</span>${holidayHtml}${dayAdd}</div>` +
    `<div class="p-cal-day-body">${evHtml}</div>` +
    '</div>'
  );
}

const NO_HOLIDAYS: NonNullable<ViewMeta['holidays']> = new Map();

function eventOptsFor(
  viewMeta: ViewMeta | undefined,
  base: Pick<GridContext, 'mode' | 'calKind' | 'language'>,
): GridContext['eventOpts'] {
  return {
    ...base,
    kingLmsCourses: Array.isArray(viewMeta?.kingLmsCourses) ? viewMeta.kingLmsCourses : [],
    nowMs: viewMeta?.nowMs,
    kogiSessionIndex: viewMeta?.kogiSessionIndex,
  };
}

function gridContext(items: CalEvent[], viewMeta: ViewMeta | undefined): GridContext {
  const mode = viewMeta?.mode === 'month' ? 'month' : 'week';
  const calKind = viewMeta?.calKind ?? '';
  const language = normalizeLanguage(viewMeta?.language);
  return {
    mode,
    monthRef: viewMeta?.monthRef ?? null,
    calKind,
    language,
    todayIso: viewMeta?.todayIso ?? toIsoLocal(new Date()),
    byDay: groupEventsByDay(items),
    customEvents: viewMeta?.customEvents ?? [],
    holidays: viewMeta?.holidays ?? NO_HOLIDAYS,
    eventOpts: eventOptsFor(viewMeta, { mode, calKind, language }),
  };
}

/**
 * カレンダーグリッドの HTML 文字列を構築する。
 * DOM 操作は行わず HTML 文字列を返す（calBody.innerHTML に設定される）。
 */
export function buildCalendarGridHtml(
  items: CalEvent[],
  range: { start: string; end: string },
  viewMeta: ViewMeta,
): string {
  const t = messagesForLanguage(viewMeta?.language).calendar;
  if (!range?.start || !range?.end) return `<p class="p-empty">${esc(t.rangeUnavailable)}</p>`;
  const days = enumerateRange(range.start, range.end);
  if (days.length === 0) return `<p class="p-empty">${esc(t.noDates)}</p>`;

  const ctx = gridContext(items, viewMeta);
  const heads = weekdayLabels(viewMeta?.weekStart ?? 'monday', ctx.language)
    .map((w) => `<div class="p-cal-wd">${esc(w)}</div>`)
    .join('');
  const cells = days.map((iso) => dayCellHtml(iso, ctx)).join('');
  return `<div class="p-cal-grid is-${ctx.mode}">${heads}${cells}</div>`;
}
