/**
 * ポータルURL上のコミュニティ用パラメータ（ディープリンク）の親フレーム側ヘルパー。
 */

import {
  COMMUNITY_URL_PARAM_KEYS,
  COMMUNITY_URL_PARAM_KEY_SET,
  trimCommunityUrlValue,
} from '@community-boundary/url-params';
import { sanitizePortalLocationUrl } from '../../domain/portal/portal-location-url';

/** ポータルの URL に「みんなの活動」の画面を指すパラメータがあるか */
export function hasCommunityUrlParams(search = location.search): boolean {
  const params = new URLSearchParams(search);
  for (const key of COMMUNITY_URL_PARAM_KEY_SET) {
    if (params.has(key)) return true;
  }
  return false;
}

/** ポータルの URL から「みんなの活動」のパラメータだけを取り出す（長すぎる値は切る） */
export function readCommunityUrlParams(search = location.search): URLSearchParams {
  const params = new URLSearchParams(search);
  const out = new URLSearchParams();
  for (const key of COMMUNITY_URL_PARAM_KEYS) {
    const value = params.get(key);
    if (value != null) out.set(key, trimCommunityUrlValue(key, value));
  }
  return out;
}

function currentHrefWithoutCommunityParams(): URL {
  const url = new URL(location.href);
  for (const key of COMMUNITY_URL_PARAM_KEY_SET) url.searchParams.delete(key);
  sanitizePortalLocationUrl(url);
  return url;
}

/** 「みんなの活動」の中で開いている画面を、ポータルの URL に写す（履歴は増やさない） */
export function writeCommunityUrlParams(search: string): void {
  const incoming = new URLSearchParams(search);
  const url = currentHrefWithoutCommunityParams();
  for (const key of COMMUNITY_URL_PARAM_KEYS) {
    const value = incoming.get(key);
    if (value != null) url.searchParams.set(key, trimCommunityUrlValue(key, value));
  }
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next === `${location.pathname}${location.search}${location.hash}`) return;
  history.replaceState(history.state, '', next);
}

/** ポータルの URL から「みんなの活動」のパラメータを消す */
export function clearCommunityUrlParams(): void {
  if (!hasCommunityUrlParams()) return;
  const url = currentHrefWithoutCommunityParams();
  history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
}
