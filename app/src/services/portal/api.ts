/**
 * 学生ポータルの API の URL の組み立てと、認証つきの呼び直し（`pageFetch`）。
 * 呼び直しは、`postMessage` で `portal-hooks`（MAIN ワールド）に頼んで代わりに行ってもらう。
 */

import {
  PORTAL_API,
  PORTAL_API_PREFIX,
  PORTAL_API_DELIVERED_NEWS_ACTIONS,
  PORTAL_API_FILE_DOWNLOAD,
  PORTAL_API_REPLY_ATTACHMENT_DOWNLOAD,
  PORTAL_API_REPLY_FILE_DOWNLOADS,
} from '../../contract/api-paths';
import type { CalParams } from '../../domain/calendar/types';
import { PORTAL_HOST_DOM } from '../../contract/dom';

// ─── URL ビルダー ─────────────────────────────────────────────────────────

function apiUrl(path: string): string {
  return new URL(`${PORTAL_API_PREFIX}${path}`, location.origin).href;
}

/** クエリを付けた API の URL */
function apiUrlWithQuery(path: string, query: Readonly<Record<string, string>>): string {
  const u = new URL(apiUrl(path));
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  return u.href;
}

/** `lastLogin` を付けた URL（ポータルのホームと一覧は前回ログインより新しいものに印を付ける） */
function withLastLogin(path: string, lastLogin = portalLastLoginRaw()): string {
  const u = new URL(apiUrl(path));
  const ll = String(lastLogin ?? '').trim();
  if (ll) u.searchParams.set('lastLogin', ll);
  return u.href;
}

function deliveredNewsUrl(action: string): string {
  return apiUrl(`${PORTAL_API.deliveredNews}/${action}`);
}

function calUrl(endpoint: string, params: CalParams): string {
  return apiUrlWithQuery(`${endpoint}/`, {
    uKbn: params.uKbn,
    start: params.start,
    end: params.end,
  });
}

/** ポータル素 HTML の #lastLoginDt（API の lastLogin クエリ用・前後空白のみ除去） */
export function portalLastLoginRaw(): string {
  return (document.getElementById(PORTAL_HOST_DOM.lastLoginId)?.textContent ?? '').trim();
}

/**
 * お知らせへの返信を使える利用者か（ホームの隠し項目 `#canAccessNewsReply` が 1、
 * またはお知らせ一覧に「返信」のタブがある）。ポータルはこのときだけ返信の一覧を取る。
 */
export function portalCanAccessNewsReply(): boolean {
  const el = document.getElementById(PORTAL_HOST_DOM.canAccessNewsReplyId);
  if (el instanceof HTMLInputElement) return el.value.trim() === '1';
  // お知らせ一覧には隠し項目がなく、使える人にだけ「返信」のタブ（`#viewreply`）が出る
  return document.getElementById(PORTAL_HOST_DOM.newsReplyTabId) != null;
}

/** ホームの隠し項目 `#uKbn` の利用者区分（読めなければ学生の `1`） */
export function portalUKbn(): string {
  const el = document.getElementById(PORTAL_HOST_DOM.uKbnId);
  const raw = (el instanceof HTMLInputElement ? el.value : (el?.textContent ?? '')).trim();
  return /^\d+$/.test(raw) ? raw : '1';
}

/** ヘッダー表示用（連続空白を 1 つに畳む） */
export function portalLastLoginCollapsed(): string {
  return (document.getElementById(PORTAL_HOST_DOM.lastLoginId)?.textContent ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** ポータルの API の URL */
export const urls = {
  kogiCalendar: (p: CalParams) => calUrl(PORTAL_API.kogiCalendar, p),
  hoshuCalendar: (p: CalParams) => calUrl(PORTAL_API.hoshuCalendar, p),
  campusCalendar: (p: CalParams) => calUrl(PORTAL_API.campusCalendar, p),
  teikishikenCalendar: (p: CalParams) => calUrl(PORTAL_API.teikishikenCalendar, p),
  holidayCalendar: (p: CalParams) => calUrl(PORTAL_API.holidayCalendar, p),
  sonotaCalendar: (p: CalParams) => calUrl(PORTAL_API.sonotaCalendar, p),

  /** ホーム「未読の重要なお知らせ」 */
  kogiNews(): string {
    const u = new URL(`/portal/api/${PORTAL_API.kogiNews}/`, location.origin);
    const ll = portalLastLoginRaw();
    if (ll) u.searchParams.set('lastLogin', ll);
    return u.href;
  },

  deliveredNendo(nendo: string | number, lastLogin: string): string {
    const u = new URL(
      `/portal/api/${PORTAL_API.deliveredNews}/Nendo/${encodeURIComponent(String(nendo))}/`,
      location.origin,
    );
    const ll = String(lastLogin ?? '').trim();
    if (ll) u.searchParams.set('lastLogin', ll);
    return u.href;
  },

  newsImportantHome: () => withLastLogin(`${PORTAL_API.newsImportantHome}/`),
  /** ホーム「最新の 30 件」 */
  newsTopCountHome: () => withLastLogin(`${PORTAL_API.newsTopCountHome}/`),
  /** ホームの返信一覧 */
  newsHomeReplies: () => withLastLogin(`${PORTAL_API.newsHomeReplies}/`),
  /** ホームの返信できるお知らせ */
  newsTopCountReplyable: () => withLastLogin(`${PORTAL_API.newsTopCountReplyable}/`),

  /** お知らせ一覧（最新 n か月・絞り込み） */
  deliveredMonth: (months: number, key: string, lastLogin?: string) =>
    withLastLogin(
      `${PORTAL_API.deliveredNews}/${PORTAL_API_DELIVERED_NEWS_ACTIONS.month}/${encodeURIComponent(
        String(months),
      )}/${encodeURIComponent(key)}`,
      lastLogin,
    ),
  /** スター付きのお知らせ */
  favouriteNews: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.favourites),
  addFavouriteNews: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.addFavourite),
  deleteFavouriteNews: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.deleteFavourite),
  /** 日付指定の検索（POST） */
  searchNewsByDate: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.searchByDate),
  /** 全てを検索（POST） */
  searchNewsByKeyword: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.searchByKeyword),
  /** 全て既読にする（POST） */
  updateAllReadNews: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.updateAllRead),
  /** お知らせへの返信（multipart の POST） */
  sendNewsReply: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.sendMessage),
  /** 返信を既読にする（POST） */
  readNewsReply: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.updateReplyReadFlg),
  /** 自分の返信を削除する（POST） */
  deleteNewsReply: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.updateReplyDeleteFlg),
  /** 返信を未読に戻す（POST） */
  unreadNewsReply: () => deliveredNewsUrl(PORTAL_API_DELIVERED_NEWS_ACTIONS.unreadReply),
  /** 添付ファイルの id を受け取る（POST）。id は {@link urls.fileDownloadById} で開く */
  fileDownload: () => apiUrl(`${PORTAL_API_FILE_DOWNLOAD}/`),
  fileDownloadById: (id: string) => apiUrl(`${PORTAL_API_FILE_DOWNLOAD}/${encodeURIComponent(id)}`),
  /** 返信の添付ファイルの id を受け取る（POST） */
  replyAttachmentDownload: () => apiUrl(PORTAL_API_REPLY_ATTACHMENT_DOWNLOAD),
  replyFileDownloadById: (id: string) =>
    apiUrl(`${PORTAL_API_REPLY_FILE_DOWNLOADS}/${encodeURIComponent(id)}`),

  deliveredDetail: (id: string | number) =>
    apiUrl(`${PORTAL_API.deliveredNews}/${encodeURIComponent(String(id))}/`),

  kyukoInfo: (nendo: string | number) =>
    apiUrlWithQuery(PORTAL_API.kyukoInfo, { nendo: String(nendo) }),
  hokoInfo: (nendo: string | number) =>
    apiUrlWithQuery(PORTAL_API.hokoInfo, { nendo: String(nendo) }),
  kyoshitsuChange: (nendo: string | number) =>
    apiUrlWithQuery(PORTAL_API.kyoshitsuChange, { nendo: String(nendo) }),
  questionnaireInfo: () => apiUrl(PORTAL_API.questionnaireInfo),

  /** ホーム表示用（kubun=0 公式 + kubun=1 ユーザー） */
  userHtmlLink: () => apiUrl(`${PORTAL_API.userHtmlLink}/`),
  /** プロフィール「マイリンク」一覧（id / version 付き） */
  userHtmlLinkMe: () => apiUrl(`${PORTAL_API.userHtmlLink}/${PORTAL_API.userHtmlLinkMe}/`),
  /** プロフィール画面と同じ保存 API */
  updateUserHtmlLink: () => apiUrl(`${PORTAL_API.updateUserLink}/`),
};

// ─── カレンダー URL パース ─────────────────────────────────────────────────

/** カレンダー API のリクエスト URL から { uKbn, start, end } を取り出す */
export function parseCalendarRequest(href: string): CalParams | null {
  try {
    const abs = /^https?:\/\//i.test(href);
    const u = abs ? new URL(href) : new URL(href, location.origin);
    const start = u.searchParams.get('start');
    const end = u.searchParams.get('end');
    const uKbn = u.searchParams.get('uKbn') ?? '1';
    if (!start || !end) return null;
    return { uKbn, start, end };
  } catch {
    return null;
  }
}
