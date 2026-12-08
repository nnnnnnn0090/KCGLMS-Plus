/**
 * カレンダー描画で使う型定義です。データ型（CalParams / CalEvent）は domain/calendar にあります。
 */

import type { CalendarWeekStart } from '../../lib/date';
import type { AppLanguage } from '../../domain/i18n/messages';
import type { CustomCalEvent } from '../../domain/custom-cal-events';

export type { CalParams, CalEvent } from '../../domain/calendar';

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
  /** プロモーションデモ等で「今日」の表示日を差し替える */
  todayIso?: string;
  /** 課題ステータス判定に使う現在時刻 */
  nowMs?: number;
  /**
   * 授業カレンダー月表示の日セルへ差し込む追加予定。
   * 週表示は帯 UI のみ（ここではマージしない）。
   */
  customEvents?: readonly CustomCalEvent[];
  /** 授業カレンダーの「講義キー + 日付 → 第 n 回」（`buildKogiSessionIndex` の結果） */
  kogiSessionIndex?: ReadonlyMap<string, number>;
}
