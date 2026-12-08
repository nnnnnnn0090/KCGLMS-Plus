/** Campus Plan（cplan）のページから読み取った内容の型。 */

/** 拡張が描き直すページの種類 */
export type CplanRoute = 'login' | 'main' | 'category' | 'attendance';

/** メニューの 1 項目。押すとページ本来のリンクを押したのと同じことをする */
export interface CplanLink {
  label: string;
  description?: string;
  element: HTMLAnchorElement;
}

/** 出席申請のページの入力欄と結果 */
export interface CplanAttendanceSnapshot {
  courses: Array<{ value: string; label: string }>;
  selectedCourse: string;
  date: string;
  period: string;
  teacher: string;
  result: string;
  error: string;
  success: string;
  message: string;
  passwordValue: string;
  passwordMaxLength: number;
  canSubmit: boolean;
}

/** Campus Plan の 1 ページ分の内容 */
export interface CplanSnapshot {
  route: CplanRoute;
  culture: 'ja' | 'en';
  userName: string;
  title: string;
  announcementHtml: string;
  links: CplanLink[];
  attendance?: CplanAttendanceSnapshot;
}
