/**
 * カレンダーの予定にマウスを乗せたときに出すツールチップの HTML を組み立てる。
 * 予定要素の data 属性（grid.ts が付ける）だけを材料にし、DOM には触れない。
 */

import { esc } from '../../lib/dom';
import type { AppLanguage } from '../../domain/i18n/languages';
import type { I18nMessages } from '../../domain/i18n/messages';
import { formatRemainingUntilDue } from './assignment';

/** 予定要素の data 属性から読み取った値 */
export interface CalendarTooltipData {
  title: string;
  meta: string;
  tip: string;
  time: string;
  kind: string;
  status: string;
  dueIso: string;
  kogiPeriod: string;
  kogiRoom: string;
  kogiSession: string;
  /** 追加予定（クリックでプレビューを開くので、ツールチップは出さない） */
  isCustomEvent: boolean;
}

/** 予定要素の data 属性を読む */
export function readCalendarTooltipData(anchor: HTMLElement): CalendarTooltipData {
  const d = anchor.dataset;
  return {
    title: d.calTitle || '',
    meta: d.calMeta || '',
    tip: (d.calTip || '').trim(),
    time: (d.calTime || '').trim(),
    kind: d.calKind || '',
    status: d.calAssignmentStatus || '',
    dueIso: (d.calDueIso || '').trim(),
    kogiPeriod: (d.calKogiPeriod || '').trim(),
    kogiRoom: (d.calKogiRoom || '').trim(),
    kogiSession: (d.calKogiSession || '').trim(),
    isCustomEvent: anchor.classList.contains('p-cal-custom-ev'),
  };
}

/** tooltip 先頭の「コード：」は左ラベルに寄せるため、値から除く */
function stripLeadingCodeJaPrefix(raw: string): string {
  return raw.replace(/^\s*コード\s*[：:]\s*/i, '').trim();
}

function kvRow(label: string, value: string, extraClass = ''): string {
  return (
    `<p class="p-cal-pop-rail-kv${extraClass}">` +
    `<span class="p-cal-pop-rail-k">${esc(label)}</span>` +
    `<span class="p-cal-pop-rail-v">${esc(value)}</span>` +
    '</p>'
  );
}

/** 時刻と「あと◯日」を並べる行 */
function dueRow(label: string, time: string, remain: string | null): string {
  const remainHtml = remain ? `<span class="p-cal-pop-remain">${esc(remain)}</span>` : '';
  return (
    '<div class="p-cal-pop-rail-due">' +
    '<p class="p-cal-pop-rail-kv p-cal-pop-rail-kv--due">' +
    `<span class="p-cal-pop-rail-k">${esc(label)}</span>` +
    '<span class="p-cal-pop-rail-v p-cal-pop-rail-v--due">' +
    `<span class="p-cal-pop-due-primary">${esc(time)}</span>${remainHtml}` +
    '</span></p></div>'
  );
}

function remainingFor(dueIso: string, language: AppLanguage): string | null {
  return dueIso ? formatRemainingUntilDue(dueIso, language) : null;
}

function titleHtml(title: string, t: I18nMessages): string {
  return `<div class="p-cal-pop-title">${esc(title || t.common.untitled)}</div>`;
}

function assignmentStatusLabel(status: string, t: I18nMessages): string {
  if (status === 'submitted') return t.calendar.submitted;
  if (status === 'overdue') return t.calendar.overdue;
  if (status === 'pending') return t.calendar.pending;
  return '';
}

/** 課題: 左レール＋1行1項目 */
function assignmentTooltipHtml(
  d: CalendarTooltipData,
  language: AppLanguage,
  t: I18nMessages,
): string {
  const statusLabel = assignmentStatusLabel(d.status, t);
  const railMod = d.status ? ` p-cal-pop-rail-body--${d.status}` : '';
  const blocks = [
    titleHtml(d.title, t),
    `<div class="p-cal-pop-rail-wrap"><div class="p-cal-pop-rail-body${railMod}">`,
  ];
  if (statusLabel) {
    blocks.push(
      `<p class="p-cal-pop-rail-status is-${esc(d.status)}" role="status">${esc(statusLabel)}</p>`,
    );
  }
  if (d.meta) blocks.push(kvRow(t.calendar.course, d.meta));
  if (d.time) blocks.push(dueRow(t.calendar.due, d.time, remainingFor(d.dueIso, language)));
  blocks.push('</div></div>');
  return blocks.join('');
}

/** ツールチップの 3 行目（授業コードなど）。タイトルと同じ内容なら出さない */
function noteLine(d: CalendarTooltipData): string {
  if (!d.tip || d.tip === d.title.trim()) return '';
  const lines = d.tip
    .split('\n')
    .map((l) => l.trimEnd())
    .filter(Boolean);
  return stripLeadingCodeJaPrefix(lines[2] || '');
}

function hasKogiDetails(d: CalendarTooltipData): boolean {
  return d.kind === 'kogi' && (d.kogiPeriod !== '' || d.kogiRoom !== '' || d.kogiSession !== '');
}

function timeRow(d: CalendarTooltipData, language: AppLanguage, t: I18nMessages): string {
  const remain = remainingFor(d.dueIso, language);
  return remain ? dueRow(t.calendar.time, d.time, remain) : kvRow(t.calendar.time, d.time);
}

/** 授業は「時限・教室・第 n 回」を分けて、それ以外はまとめて「情報」として出す */
function detailRows(d: CalendarTooltipData, t: I18nMessages): string[] {
  if (!hasKogiDetails(d)) return d.meta ? [kvRow(t.calendar.info, d.meta)] : [];
  const rows: Array<[string, string]> = [
    [t.calendar.period, d.kogiPeriod],
    [t.calendar.room, d.kogiRoom],
    [t.calendar.session, d.kogiSession],
  ];
  return rows.filter(([, value]) => value !== '').map(([label, value]) => kvRow(label, value));
}

function eventTooltipHtml(d: CalendarTooltipData, language: AppLanguage, t: I18nMessages): string {
  const note = noteLine(d);
  const blocks = [
    titleHtml(d.title, t),
    '<div class="p-cal-pop-rail-wrap"><div class="p-cal-pop-rail-body">',
  ];
  if (d.time) blocks.push(timeRow(d, language, t));
  blocks.push(...detailRows(d, t));
  if (note) blocks.push(kvRow(t.calendar.code, note, ' p-cal-pop-rail-kv--note'));
  blocks.push('</div></div>');
  return blocks.join('');
}

/** 出すものがなければ null */
export function calendarTooltipHtml(
  d: CalendarTooltipData,
  language: AppLanguage,
  t: I18nMessages,
): string | null {
  if (!d.title && !d.meta && !d.tip && !d.time) return null;
  if (d.kind === 'custom' || d.isCustomEvent) return null;
  if (d.kind === 'assignment') return assignmentTooltipHtml(d, language, t);
  return eventTooltipHtml(d, language, t);
}
