/**
 * カレンダーの予定の一覧をつなぎ、重なりを除く。1 年分ずつ取得した結果をつなぐときに使う。
 */

import { calEventDayIso } from '../../domain/calendar/dates';
import type { CalEvent } from '../../domain/calendar/types';

/** 年度範囲を識別するキー文字列 */
export function rangeKey(start: string, end: string): string {
  return `${start}|${end}`;
}

/** 取得範囲をまたいで再登場した予定だけを除く。同じ応答の中の別コマは残す。 */
export function mergeCalItemLists(a: CalEvent[], b: CalEvent[]): CalEvent[] {
  const key = (ev: CalEvent) =>
    JSON.stringify([
      ev.id ?? ev.customEventId,
      ev.start,
      ev.end,
      ev.title,
      ev.tooltip,
      ev.calTime,
      ev.calMeta,
      ev.url ?? ev.href,
      ev.propOrder,
      ev.sourceType,
    ]);
  const earlier = a.filter((event) => calEventDayIso(event));
  const seen = new Set(earlier.map(key));
  return earlier.concat(b.filter((event) => calEventDayIso(event) && !seen.has(key(event))));
}
