/**
 * ホームで、`portal-hooks` から届く `postMessage` を読み、ホームの受信箱へ反映する。
 */

import { MSG } from '../../contract/messages';
import type { NewsListItem, PortalCapturedMessage } from './types';
import { parsePortalUserLinks, type PortalUserLink } from './user-link';
import { isRecord } from '../../lib/is-record';

// ─── 型 ───────────────────────────────────────────────────────────────────

/** ポータルの「機能メッセージ」（画面上部のお知らせ） */
export interface KinoMessagePayload {
  title?: string;
  message?: string;
}

interface UserHtmlLinkItem {
  midashi: string;
  url: string;
  biko?: string;
  kubun?: number;
  /** 指定リンクを別ウィンドウで開くときの `window.open` の features。ないときは null */
  deco?: string;
}

/** ホームの画面に出す、ポータルから受け取った内容 */
export interface HomePortalInboxState {
  kinoData: KinoMessagePayload | null;
  /** 未読の重要なお知らせ（`NewsImportantHome`） */
  importantNews: NewsListItem[];
  /** 最新の 30 件（`NewsTopCountHome`） */
  latestNews: NewsListItem[];
  /** 返信のあるお知らせ（`NewsHomeReplies`） */
  replyNews: NewsListItem[];
  /** 返信できるお知らせ（`NewsTopCountReplyable`） */
  replyableNews: NewsListItem[];
  linkItems: UserHtmlLinkItem[];
  userLinkRecords: PortalUserLink[];
}

/** ホームの受信箱のはじめの状態 */
export const INITIAL_HOME_PORTAL_INBOX: HomePortalInboxState = {
  kinoData: null,
  importantNews: [],
  latestNews: [],
  replyNews: [],
  replyableNews: [],
  linkItems: [],
  userLinkRecords: [],
};

/** ホームの返信パネルに出す一覧（返信のあるものを先に、id の重複を除く） */
export function homeReplyNews(state: HomePortalInboxState): NewsListItem[] {
  const seen = new Set<string>();
  const out: NewsListItem[] = [];
  for (const item of [...state.replyNews, ...state.replyableNews]) {
    const key = item.id != null ? String(item.id) : `${item.title ?? ''}\t${item.newsDate ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

// ─── 型ガード ─────────────────────────────────────────────────────────────

/** 機能メッセージの形か */
export function isKinoMessagePayload(data: unknown): data is KinoMessagePayload {
  if (!isRecord(data)) return false;
  const t = data.title;
  const m = data.message;
  if (t !== undefined && typeof t !== 'string') return false;
  if (m !== undefined && typeof m !== 'string') return false;
  return true;
}

function isUserHtmlLinkItem(x: unknown): x is UserHtmlLinkItem {
  if (!isRecord(x)) return false;
  return typeof x.midashi === 'string' && typeof x.url === 'string';
}

/** お知らせ一覧の 1 行として扱えるか（オブジェクトなら受け入れる） */
function isNewsListItem(x: unknown): x is NewsListItem {
  return isRecord(x);
}

function narrowUserHtmlLinkItems(items: unknown[]): UserHtmlLinkItem[] {
  return items.filter(isUserHtmlLinkItem).map((item) => ({
    midashi: item.midashi,
    url: item.url,
    biko: typeof item.biko === 'string' ? item.biko : undefined,
    kubun: typeof item.kubun === 'number' ? item.kubun : undefined,
    deco: typeof item.deco === 'string' && item.deco.trim() ? item.deco.trim() : undefined,
  }));
}

// ─── reducer ─────────────────────────────────────────────────────────────

type HomeNewsListKey = 'importantNews' | 'latestNews' | 'replyNews' | 'replyableNews';

/** お知らせの一覧をそのまま入れる種類と、入れ先 */
const HOME_NEWS_LIST_KEYS: Readonly<Record<string, HomeNewsListKey>> = {
  [MSG.newsImportantHome]: 'importantNews',
  [MSG.newsTopCountHome]: 'latestNews',
  [MSG.newsHomeReplies]: 'replyNews',
  [MSG.newsTopCountReplyable]: 'replyableNews',
};

/** 受け取った 1 通をホームの内容へ反映する。関係のないものや形の違うものなら prev をそのまま返す */
export function applyHomePortalMessage(
  prev: HomePortalInboxState,
  msg: PortalCapturedMessage,
): HomePortalInboxState {
  const newsKey = HOME_NEWS_LIST_KEYS[String(msg.type)];
  if (newsKey) {
    const items = 'items' in msg ? msg.items : undefined;
    if (!Array.isArray(items)) return prev;
    return { ...prev, [newsKey]: items.filter(isNewsListItem) };
  }
  switch (msg.type) {
    case MSG.kinoMessage:
      if (msg.data !== undefined && isKinoMessagePayload(msg.data)) {
        return { ...prev, kinoData: msg.data };
      }
      return prev;

    case MSG.userHtmlLink:
      if (Array.isArray(msg.items)) {
        return { ...prev, linkItems: narrowUserHtmlLinkItems(msg.items) };
      }
      return prev;

    case MSG.userHtmlLinkMe:
      if (Array.isArray(msg.items)) {
        return { ...prev, userLinkRecords: parsePortalUserLinks(msg.items) };
      }
      return prev;

    default:
      return prev;
  }
}
