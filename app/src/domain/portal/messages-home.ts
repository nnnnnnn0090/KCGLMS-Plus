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
}

/** ホームの画面に出す、ポータルから受け取った内容 */
export interface HomePortalInboxState {
  kinoData: KinoMessagePayload | null;
  kogiNews: NewsListItem[];
  newTopicsItems: NewsListItem[];
  linkItems: UserHtmlLinkItem[];
  userLinkRecords: PortalUserLink[];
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
export function isNewsListItem(x: unknown): x is NewsListItem {
  return isRecord(x);
}

function narrowUserHtmlLinkItems(items: unknown[]): UserHtmlLinkItem[] {
  return items.filter(isUserHtmlLinkItem).map((item) => ({
    midashi: item.midashi,
    url: item.url,
    biko: typeof item.biko === 'string' ? item.biko : undefined,
    kubun: typeof item.kubun === 'number' ? item.kubun : undefined,
  }));
}

// ─── reducer ─────────────────────────────────────────────────────────────

/** 受け取った 1 通をホームの内容へ反映する。関係のないものや形の違うものなら prev をそのまま返す */
export function applyHomePortalMessage(
  prev: HomePortalInboxState,
  msg: PortalCapturedMessage,
): HomePortalInboxState {
  switch (msg.type) {
    case MSG.kinoMessage:
      if (msg.data !== undefined && isKinoMessagePayload(msg.data)) {
        return { ...prev, kinoData: msg.data };
      }
      return prev;

    case MSG.kogiNews:
      if (Array.isArray(msg.items)) {
        return { ...prev, kogiNews: msg.items.filter(isNewsListItem) };
      }
      return prev;

    case MSG.newTopics:
      if (Array.isArray(msg.items)) {
        return { ...prev, newTopicsItems: msg.items.filter(isNewsListItem) };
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
