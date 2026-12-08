/**
 * カレンダーと課題のデータ型です。画面だけでなく、保存・メッセージ・取得処理でも使うので domain に置きます。
 */

/** カレンダー API リクエストの uKbn + 半開区間 [start, end) */
export interface CalParams {
  uKbn: string;
  start: string;
  end: string;
}

/** カレンダーイベント（KogiCalendar / HoshuCalendar など） */
export interface CalEvent {
  title?: string;
  tooltip?: string;
  href?: string;
  calMeta?: string;
  calTime?: string;
  /** ISO 8601 日時文字列。API によっては日時まで含む場合がある */
  start?: string;
  /** 課題カレンダー: gradebook user status から取得。未設定は判定不能（バッジ非表示） */
  assignmentSubmitted?: boolean;
  /** 追加予定（月表示の日セル用）。設定時は data-cal-kind=custom で描画 */
  customEventId?: string;
}

export interface DueItem {
  /** コース ID（数値または文字列）。URL 組み立てに使用 */
  courseId?: string | number;
  courseName?: string;
  title?: string;
  dueDate?: string;
  /** calendarItems.itemSourceId（同一課題のマージに使用） */
  sourceId?: string;
  /** gradebook user status から取得。true=提出済み, false=未提出 */
  submitted?: boolean;
}

export interface DuePayload {
  items: DueItem[];
  capturedAt: number;
}
