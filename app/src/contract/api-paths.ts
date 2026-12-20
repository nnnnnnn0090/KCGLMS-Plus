/** 学ポータルの REST API のパス。拡張とページ内フックで同じ値を使う。 */

import { PORTAL_ORIGIN } from './origins';

export const PORTAL_API = {
  newTopics: 'NewTopics',
  kogiNews: 'KogiNews',
  userHtmlLink: 'UserHtmlLink',
  /** `UserHtmlLink/Me`（プロフィールのマイリンク。id と version が付く） */
  userHtmlLinkMe: 'Me',
  /** マイリンクの保存（プロフィール画面と同じ） */
  updateUserLink: 'UserProfile/UpUserLink',
  kogiCalendar: 'KogiCalendar',
  hoshuCalendar: 'HoshuCalendar',
  campusCalendar: 'CampusCalendar',
  /** 定期試験（2026 年 12 月のポータル更新で追加） */
  teikishikenCalendar: 'TeikishikenCalendar',
  /** 休日（`sourceType: 'holiday'`。ポータルは日付を赤くする） */
  holidayCalendar: 'HolidayCalendar',
  /** その他の予定 */
  sonotaCalendar: 'SonotaCalendar',
  /** ホーム「未読の重要なお知らせ」 */
  newsImportantHome: 'NewsImportantHome',
  /** ホーム「最新の 30 件」 */
  newsTopCountHome: 'NewsTopCountHome',
  /** ホームの返信一覧（`#canAccessNewsReply` が 1 のときだけポータルが呼ぶ） */
  newsHomeReplies: 'NewsHomeReplies',
  /** ホームの返信できるお知らせ（同上） */
  newsTopCountReplyable: 'NewsTopCountReplyable',
  portalKinoMessage: 'PortalKinoMessage',
  deliveredNews: 'DeliveredNews',
  kyukoInfo: 'KyukoInfo',
  hokoInfo: 'HokoInfo',
  kyoshitsuChange: 'KyoshitsuChangeInfo',
  questionnaireInfo: 'questionnaireInfo',
} as const;

/** DeliveredNews 年度一覧 API のパス断片（pathname 上） */
export const PORTAL_API_DELIVERED_NEWS_NENDO = '/api/DeliveredNews/Nendo/';

/** `DeliveredNews/{id}` の後ろに続く、id ではない名前（一覧・検索・スターなど） */
export const PORTAL_API_DELIVERED_NEWS_ACTIONS = {
  month: 'Month',
  favourites: 'GetFavourites',
  addFavourite: 'AddFavourite',
  deleteFavourite: 'DeleteFavourite',
  searchByDate: 'Search',
  searchByKeyword: 'SearchAll',
  updateAllRead: 'UpdateAllReadNews',
  sendMessage: 'SendMessageNewsDetail',
  updateReplyReadFlg: 'UpdateReplyReadFlg',
  updateReplyDeleteFlg: 'UpdateReplyDeleteFlg',
  unreadReply: 'UnreadNewsReplyDetail',
} as const;

/** 添付ファイルの取得（POST で受け取った id を GET の URL に付ける） */
export const PORTAL_API_FILE_DOWNLOAD = 'FileDownload';
/** 返信の添付ファイルの取得（POST） */
export const PORTAL_API_REPLY_ATTACHMENT_DOWNLOAD = 'ReplyAttachmentDownload';
/** 返信の添付ファイルの取得（GET の URL） */
export const PORTAL_API_REPLY_FILE_DOWNLOADS = 'ReplyFileDownloads';

/** ポータルの画面のパス（オーバーレイのリンク先と、開いている画面の見分けに使う） */
export const PORTAL_PAGE_PATHS = {
  /** ホーム */
  home: '/portal/',
  /** ポータル自身がホームとして扱う別のパス */
  homeAlias: '/portal/Home',
  /** お知らせ一覧（オーバーレイの一覧画面になる） */
  newsList: '/portal/News',
  /** お知らせの詳細（後ろに `/{id}`） */
  newsDetail: '/portal/News/Detail',
  kyukoHoko: '/portal/KyukoHokoEtc',
  questionnaire: '/portal/Questionnaire',
  /** アンケートの回答画面（後ろに `/{年度}/{アンケート}/{講義}/{期}/{回}`） */
  questionnaireDetail: '/portal/Questionnaire/Detail',
  /** キャビネット（下の階層もある） */
  cabinet: '/portal/Cabinet',
  profile: '/portal/Profile',
  /** ログイン画面。ここから Microsoft のサインインへ移る（旧 `/portal/Login` は 404） */
  login: '/portal/Account/Login',
} as const;

/** ポータルのホームの URL（ポータルの外のタブや画面から開くとき） */
export const PORTAL_HOME_URL = `${PORTAL_ORIGIN}${PORTAL_PAGE_PATHS.home}`;

/** ポータルの API の URL の先頭 */
export const PORTAL_API_PREFIX = '/portal/api/';

/** `/portal/api/` 配下の URL か（認証ヘッダー捕捉用） */
export function isPortalApiUrl(u: string): boolean {
  try {
    const p = new URL(u, location.href).pathname;
    return p.includes(PORTAL_API_PREFIX);
  } catch {
    return false;
  }
}

/**
 * MAIN ワールドのブリッジが、捕捉した認証ヘッダーを付けて代わりに取りに行ってよい URL。
 * 同じオリジンの `/portal/api/` 配下だけを通し、絶対 URL に直して返す（それ以外は null）。
 * ブリッジへの依頼はページ上のほかのスクリプトからも送れるので、外へ認証ヘッダーを送らないようにする。
 */
export function resolvePortalBridgeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    const url = new URL(raw, location.href);
    if (url.origin !== location.origin) return null;
    if (url.username || url.password) return null;
    if (!url.pathname.startsWith(PORTAL_API_PREFIX)) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** パス名に `/api/<segment>` が含まれるか（fetch フックの対象判定） */
export function pathIncludesPortalApiSegment(u: string, segment: string): boolean {
  try {
    let p = new URL(u, location.href).pathname;
    while (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    return p.includes(`/api/${segment}`);
  } catch {
    return false;
  }
}

/** pathname に特定の断片が含まれるか */
export function pathnameIncludesFragment(u: string, fragment: string): boolean {
  try {
    return new URL(u, location.href).pathname.includes(fragment);
  } catch {
    return false;
  }
}

/** URL のパスの最後の部分（末尾の `/` は無視する）。読めない URL は空文字 */
export function pathLastSegment(u: string): string {
  try {
    let p = new URL(u, location.href).pathname;
    while (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
    const parts = p.split('/').filter(Boolean);
    return parts.length ? parts[parts.length - 1]! : '';
  } catch {
    return '';
  }
}
