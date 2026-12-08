/** King LMS API パス判定（content script フック用）。 */

const MEMBERSHIPS_RE = /^\/learn\/api\/v1\/users\/[^/]+\/memberships(?:\/|$)/;

/** カレンダーの予定（課題の締切を含む）を返す API のパス */
export const KING_LMS_CALENDAR_ITEMS_PATH = '/learn/api/v1/calendars/calendarItems';

/** 自分が登録しているコースの一覧を返す API か */
export function isKingLmsMembershipsUrl(url: string, baseHref = location.href): boolean {
  try {
    return MEMBERSHIPS_RE.test(new URL(url, baseHref).pathname);
  } catch {
    return false;
  }
}

/** カレンダーの予定を返す API か（クエリは問わない） */
export function isKingLmsCalendarItemsUrl(url: string, baseHref = location.href): boolean {
  try {
    return new URL(url, baseHref).pathname === KING_LMS_CALENDAR_ITEMS_PATH;
  } catch {
    return false;
  }
}

/** King LMS のカレンダーのページか */
export function isKingLmsCalendarPage(pathname = location.pathname): boolean {
  try {
    return /\/ultra\/calendar/.test(pathname);
  } catch {
    return false;
  }
}

/** King LMS の「メッセージ」ページ（全コースの一覧）。ここを開いたときにメッセージを取り込む */
export function isKingLmsMessagesPage(pathname = location.pathname): boolean {
  return /^\/ultra\/messages\/?$/.test(pathname);
}
