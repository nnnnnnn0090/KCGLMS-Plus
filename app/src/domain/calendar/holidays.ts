/**
 * ポータルの休日カレンダー（`HolidayCalendar`、`sourceType: 'holiday'`）を、日付ごとの休日名にする。
 * ポータルは休日の日付を赤く表示するので、拡張のカレンダーでも同じ日に印を付ける。
 */

import { isRecord } from '../../lib/is-record';
import { addDaysIso, calEventDayIso } from './dates';

/** 日付（`YYYY-MM-DD`）→ 休日名 */
export type HolidayMap = ReadonlyMap<string, string>;

/** 1 件が複数日にまたがるとき、何日分まで広げるか（壊れたデータで回り続けないように） */
const MAX_HOLIDAY_SPAN_DAYS = 31;

/** 予定の並びから休日を読む。終わりの日（`end`）は含まない（fullCalendar と同じ） */
export function holidaysFromCalendarItems(items: unknown): Map<string, string> {
  const out = new Map<string, string>();
  if (!Array.isArray(items)) return out;
  for (const item of items) {
    if (!isRecord(item)) continue;
    const start = calEventDayIso(item);
    if (!start) continue;
    const name = String(item.title ?? '').trim();
    const end = calEventDayIso({ start: item.end });
    // 展開した後に切り捨てず、日付を列挙する段階で上限を守る。
    let day = start;
    for (let n = 0; n < MAX_HOLIDAY_SPAN_DAYS; n++) {
      if (n > 0) {
        day = addDaysIso(day, 1);
        if (!end || day >= end) break;
      }
      const prev = out.get(day);
      // 同じ日に名前が 2 つあれば両方出す
      out.set(day, prev && name && !prev.includes(name) ? `${prev}・${name}` : prev || name);
    }
  }
  return out;
}

/** 2 つの休日表をまとめる（あとのほうを優先しない。名前は足し合わせる） */
export function mergeHolidayMaps(a: HolidayMap, b: HolidayMap): Map<string, string> {
  const out = new Map(a);
  for (const [day, name] of b) {
    const prev = out.get(day);
    out.set(day, prev && name && !prev.includes(name) ? `${prev}・${name}` : prev || name);
  }
  return out;
}

/** 同じ内容か（描き直しを減らすのに使う） */
export function sameHolidayMap(a: HolidayMap, b: HolidayMap): boolean {
  if (a.size !== b.size) return false;
  for (const [day, name] of a) if (b.get(day) !== name) return false;
  return true;
}
