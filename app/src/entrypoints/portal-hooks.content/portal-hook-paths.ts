/** API の URL から、のぞく対象かどうかと、どの API かを見分ける。 */

import {
  PORTAL_API,
  pathIncludesPortalApiSegment,
  pathLastSegment,
} from '../../contract/api-paths';

/** 今のページを基準にした絶対 URL。直せないときはそのまま返す。 */
export function toAbs(u: string): string {
  try {
    return new URL(u, location.href).href;
  } catch {
    return u;
  }
}

function pathOf(u: string): string {
  try {
    let p = new URL(u, location.href).pathname;
    while (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    return p;
  } catch {
    return '';
  }
}

const isUserHtmlLinkMe = (u: string) => {
  const p = pathOf(u);
  return p.endsWith(`/api/${PORTAL_API.userHtmlLink}/${PORTAL_API.userHtmlLinkMe}`);
};
const isUserHtmlLink = (u: string) =>
  pathIncludesPortalApiSegment(u, PORTAL_API.userHtmlLink) && !isUserHtmlLinkMe(u);
const isKogiCalendar = (u: string) => pathIncludesPortalApiSegment(u, PORTAL_API.kogiCalendar);
const isHoshuCalendar = (u: string) => pathIncludesPortalApiSegment(u, PORTAL_API.hoshuCalendar);
const isCampusCalendar = (u: string) => pathIncludesPortalApiSegment(u, PORTAL_API.campusCalendar);
const isTeikishikenCalendar = (u: string) =>
  pathIncludesPortalApiSegment(u, PORTAL_API.teikishikenCalendar);
const isHolidayCalendar = (u: string) =>
  pathIncludesPortalApiSegment(u, PORTAL_API.holidayCalendar);
const isSonotaCalendar = (u: string) => pathIncludesPortalApiSegment(u, PORTAL_API.sonotaCalendar);
const isNewsImportantHome = (u: string) =>
  pathIncludesPortalApiSegment(u, PORTAL_API.newsImportantHome);
const isNewsTopCountHome = (u: string) =>
  pathIncludesPortalApiSegment(u, PORTAL_API.newsTopCountHome);
const isNewsHomeReplies = (u: string) =>
  pathIncludesPortalApiSegment(u, PORTAL_API.newsHomeReplies);
const isNewsTopCountReplyable = (u: string) =>
  pathIncludesPortalApiSegment(u, PORTAL_API.newsTopCountReplyable);
const isKinoMessage = (u: string) => pathIncludesPortalApiSegment(u, PORTAL_API.portalKinoMessage);
const isKyukoInfo = (u: string) => pathLastSegment(u) === PORTAL_API.kyukoInfo;
const isHokoInfo = (u: string) => pathLastSegment(u) === PORTAL_API.hokoInfo;
const isKyoshitsuChange = (u: string) => pathLastSegment(u) === PORTAL_API.kyoshitsuChange;
const isQuestionnaireInfo = (u: string) => pathLastSegment(u) === PORTAL_API.questionnaireInfo;

function isDeliveredDetail(u: string): boolean {
  // `DeliveredNews/{数字の id}` だけ（`Month/…` や `Search` などの名前は詳細ではない）
  const segs = pathOf(u).split('/').filter(Boolean);
  const ix = segs.indexOf(PORTAL_API.deliveredNews);
  return ix >= 0 && ix + 1 < segs.length && /^[0-9]+$/.test(segs[ix + 1]!);
}

/** 結果をのぞく API の見分け方 */
const HOOKED_API_MATCHERS: ReadonlyArray<(u: string) => boolean> = [
  isUserHtmlLink,
  isUserHtmlLinkMe,
  isKogiCalendar,
  isHoshuCalendar,
  isCampusCalendar,
  isTeikishikenCalendar,
  isHolidayCalendar,
  isSonotaCalendar,
  isNewsImportantHome,
  isNewsTopCountHome,
  isNewsHomeReplies,
  isNewsTopCountReplyable,
  isKinoMessage,
  isDeliveredDetail,
  isKyukoInfo,
  isHokoInfo,
  isKyoshitsuChange,
  isQuestionnaireInfo,
];

/** 結果をのぞく対象の API か */
export function shouldHook(u: string): boolean {
  return HOOKED_API_MATCHERS.some((matches) => matches(u));
}

export {
  isUserHtmlLink,
  isUserHtmlLinkMe,
  isKogiCalendar,
  isHoshuCalendar,
  isCampusCalendar,
  isTeikishikenCalendar,
  isHolidayCalendar,
  isSonotaCalendar,
  isNewsImportantHome,
  isNewsTopCountHome,
  isNewsHomeReplies,
  isNewsTopCountReplyable,
  isKinoMessage,
  isDeliveredDetail,
  isKyukoInfo,
  isHokoInfo,
  isKyoshitsuChange,
  isQuestionnaireInfo,
};
