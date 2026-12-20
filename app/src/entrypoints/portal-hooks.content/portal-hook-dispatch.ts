/**
 * のぞいて得た API の結果を、種類（`MSG`）ごとにオーバーレイへ `postMessage` する。
 * オーバーレイが後から用意できたときのために、送ったものを直近の分だけ取っておく。
 */

import { FETCH_HOOK, MSG } from '../../contract/messages';
import {
  isCampusCalendar,
  isDeliveredDetail,
  isHokoInfo,
  isHolidayCalendar,
  isHoshuCalendar,
  isKinoMessage,
  isKogiCalendar,
  isKyoshitsuChange,
  isKyukoInfo,
  isNewsHomeReplies,
  isNewsImportantHome,
  isNewsTopCountHome,
  isNewsTopCountReplyable,
  isQuestionnaireInfo,
  isSonotaCalendar,
  isTeikishikenCalendar,
  isUserHtmlLink,
  isUserHtmlLinkMe,
  toAbs,
} from './portal-hook-paths';
import { isRecord } from '../../lib/is-record';

/** 長時間タブ放置時のメモリ肥大を防ぐ（リプレイは直近のキャプチャで十分なケースが多い） */
const MAX_CAPTURED_MESSAGES = 400;

const sentMessages: object[] = [];

function rememberSent(msg: object): void {
  sentMessages.push(msg);
  const over = sentMessages.length - MAX_CAPTURED_MESSAGES;
  if (over > 0) sentMessages.splice(0, over);
}

function post(type: string, payload: object): void {
  const msg = { type, source: FETCH_HOOK.source, ...payload };
  rememberSent(msg);
  window.postMessage(msg, '*');
}

function postWithUrl(type: string, url: string, items: unknown[]): void {
  post(type, { items, requestUrl: toAbs(url) });
}

/** 単体のオブジェクトを返す API。送ったら true */
function dispatchObject(url: string, json: unknown): boolean {
  if (!isRecord(json)) return false;
  if (isKinoMessage(url)) {
    post(MSG.kinoMessage, { data: json });
    return true;
  }
  if (isDeliveredDetail(url) && json.id != null && String(json.id).length > 0) {
    post(MSG.deliveredNewsDetail, { data: json, requestUrl: toAbs(url) });
    return true;
  }
  return false;
}

type ArrayRoute = readonly [matches: (url: string) => boolean, type: string, withUrl: boolean];

/**
 * 配列を返す API と送る種別。withUrl は取得元 URL（期間などの判定に使う）も渡すもの。
 * UserHtmlLink は me とそうでないものの片方だけを送るので、この表には入れない。
 */
const ARRAY_ROUTES_AFTER_LINKS: readonly ArrayRoute[] = [
  [isKogiCalendar, MSG.kogiCalendar, true],
  [isHoshuCalendar, MSG.hoshuCalendar, true],
  [isCampusCalendar, MSG.campusCalendar, true],
  [isTeikishikenCalendar, MSG.teikishikenCalendar, true],
  [isHolidayCalendar, MSG.holidayCalendar, true],
  [isSonotaCalendar, MSG.sonotaCalendar, true],
  [isNewsImportantHome, MSG.newsImportantHome, false],
  [isNewsTopCountHome, MSG.newsTopCountHome, false],
  [isNewsHomeReplies, MSG.newsHomeReplies, false],
  [isNewsTopCountReplyable, MSG.newsTopCountReplyable, false],
  [isKyukoInfo, MSG.kyukoInfo, true],
  [isHokoInfo, MSG.hokoInfo, true],
  [isKyoshitsuChange, MSG.kyoshitsuChange, true],
  [isQuestionnaireInfo, MSG.questionnaireInfo, true],
];

function dispatchArray(url: string, json: unknown[]): void {
  // UserHtmlLink/me も UserHtmlLink に当たるので、me を先に見る
  if (isUserHtmlLinkMe(url)) post(MSG.userHtmlLinkMe, { items: json });
  else if (isUserHtmlLink(url)) post(MSG.userHtmlLink, { items: json });
  for (const [matches, type, withUrl] of ARRAY_ROUTES_AFTER_LINKS) {
    if (!matches(url)) continue;
    if (withUrl) postWithUrl(type, url, json);
    else post(type, { items: json });
  }
}

/** API の結果を種類に合わせて送る。対象外の URL や形の違う結果は送らない。 */
export function dispatch(url: string, json: unknown): void {
  if (dispatchObject(url, json)) return;
  if (Array.isArray(json)) dispatchArray(url, json);
}

/** 取っておいた分を、送った順にもう一度送る */
export function replayAllSentMessages(): void {
  for (const msg of sentMessages) window.postMessage(msg, '*');
}
