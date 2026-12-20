/**
 * カレンダーを描くときに使う型。データの型（CalParams / CalEvent）は domain/calendar にある。
 */

import type { CalendarWeekStart } from '../../domain/calendar/dates';
import type { AppLanguage } from '../../domain/i18n/languages';
import type { CustomCalEvent } from '../../domain/calendar/custom-events';
import type { HolidayMap } from '../../domain/calendar/holidays';

/** グリッド描画時の表示オプション */
export interface ViewMeta {
  mode: 'week' | 'month';
  monthRef: { y: number; m: number } | null;
  /** 授業カレンダー（kogi）で King LMS コース URL の解決に使う */
  kingLmsCourses: Array<{ displayName?: string; externalAccessUrl?: string }>;
  calKind: string;
  /** 週列の左端。`range` の `start` 日の曜日と一致すること */
  weekStart: CalendarWeekStart;
  /** グリッド内固定文言の表示言語 */
  language?: AppLanguage;
  /** 「今日」として印を付ける日（省略時は端末の今日。テストで日付を固定するのに使う） */
  todayIso?: string;
  /** 課題の状態（期限切れなど）の判定に使う現在時刻（省略時は今。テストで固定するのに使う） */
  nowMs?: number;
  /**
   * 授業カレンダー月表示の日セルへ差し込む追加予定。
   * 週表示は帯 UI のみ（ここではマージしない）。
   */
  customEvents?: readonly CustomCalEvent[];
  /** 授業カレンダーの「講義キー + 日付 → 第 n 回」（`buildKogiSessionIndex` の結果） */
  kogiSessionIndex?: ReadonlyMap<string, number>;
  /** 日付 → 休日名（ポータルの休日カレンダー）。該当する日のセルに印を付ける */
  holidays?: HolidayMap;
}
