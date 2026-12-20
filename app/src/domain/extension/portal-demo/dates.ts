/** デモのデータの日付（今日から何日前・何日後で書く） */

import { addDaysIso, toIsoLocal } from '../../calendar/dates';

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function todayIso(): string {
  return toIsoLocal(new Date());
}

export function day(offset: number): string {
  return addDaysIso(todayIso(), offset);
}

/** "YYYY-MM-DD HH:MM"（ポータルの日時の書き方） */
export function dateTime(offset: number, time: string): string {
  return `${day(offset)} ${time}`;
}

/** "YYYY/MM/DD HH:MM" や "YYYY-MM-DD..." を比べられる数にする */
export function sortableDateTime(raw: string): number {
  const m = String(raw).match(/(\d{4})\D(\d{1,2})\D(\d{1,2})(?:\D+(\d{1,2}):(\d{2}))?/);
  if (!m) return Number.NaN;
  return Number(
    `${m[1]}${pad(Number(m[2]))}${pad(Number(m[3]))}${pad(Number(m[4] ?? 0))}${m[5] ?? '00'}`,
  );
}
