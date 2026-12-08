/**
 * カレンダーの予定の一覧をつなぎ、重なりを除く。1 年分ずつ取得した結果をつなぐときに使う。
 */

import { calEventDayIso } from '../../domain/calendar/dates';
import type { CalEvent } from '../../domain/calendar/types';

/** 年度範囲を識別するキー文字列 */
export function rangeKey(start: string, end: string): string {
  return `${start}|${end}`;
}

/**
 * 2 つの予定の一覧をつなぎ、重なりを除く。
 * 日付・タイトル・ツールチップの先頭 120 文字が同じなら、同じ予定とみなす。
 */
export function mergeCalItemLists(a: CalEvent[], b: CalEvent[]): CalEvent[] {
  const seen = new Set<string>();
  const out: CalEvent[] = [];
  for (const ev of [...a, ...b]) {
    if (!ev || ev.start == null || ev.start === '') continue;
    const day = calEventDayIso(ev);
    if (!day) continue;
    // tooltip 全体をキーにすると長大な HTML が含まれる場合に Set が肥大化するため先頭 120 文字で代用。
    const tip = String(ev.tooltip ?? '').slice(0, 120);
    const k = `${day}\0${String(ev.title ?? '')}\0${tip}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(ev);
  }
  return out;
}
