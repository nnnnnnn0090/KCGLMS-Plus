/**
 * ポータル本体のナビ（ホスト DOM 由来の日本語ラベル）を拡張 UI 言語へ写す。
 */

import type { AppLanguage } from '../i18n/languages';
import type { I18nMessages } from '../i18n/messages';
import { portalScreenOfPath, type PortalScreenKey } from './router';

type PortalNavHostKey =
  'home' | 'newsList' | 'kyukoHoko' | 'questionnaire' | 'cabinet' | 'campusPlan' | 'profile';

/** ホスト側の表示文言（完全一致）→ 翻訳キー */
const HOST_LABEL_KEYS: Record<string, PortalNavHostKey> = {
  ホーム: 'home',
  お知らせ一覧: 'newsList',
  休講補講等一覧: 'kyukoHoko',
  授業評価アンケート回答: 'questionnaire',
  キャビネット: 'cabinet',
  Webサービス: 'campusPlan',
  キャンパスプラン: 'campusPlan',
  プロフィール: 'profile',
};

/** ナビに出るポータルの画面 → 翻訳キー */
const NAV_SCREEN_KEYS: Partial<Record<PortalScreenKey, PortalNavHostKey>> = {
  home: 'home',
  newsList: 'newsList',
  kyukoHoko: 'kyukoHoko',
  questionnaire: 'questionnaire',
  cabinet: 'cabinet',
  profile: 'profile',
};

function normalizeHostLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/** ナビのリンク先から、翻訳キーを決める（ホスト側の文言が知らないものだったときの予備） */
function portalPathKey(href: string): PortalNavHostKey | null {
  let pathname: string;
  try {
    pathname = new URL(href, location.origin).pathname;
  } catch {
    return null;
  }
  const key = portalScreenOfPath(pathname)?.key;
  return key ? (NAV_SCREEN_KEYS[key] ?? null) : null;
}

function portalHostLabel(t: I18nMessages, key: PortalNavHostKey): string {
  return t.nav.portalHost[key];
}

/** ポータルヘッダーナビの表示ラベルを決定する */
export function resolvePortalNavLabel(
  href: string,
  hostLabel: string,
  t: I18nMessages,
  language: AppLanguage,
): string {
  const trimmed = normalizeHostLabel(hostLabel);
  const pathKey = href ? portalPathKey(href) : null;
  const labelKey = HOST_LABEL_KEYS[trimmed] ?? pathKey;

  if (language === 'ja') {
    if (labelKey === 'campusPlan' || trimmed === 'Webサービス') return t.nav.campusPlan;
    return trimmed;
  }

  if (labelKey) return portalHostLabel(t, labelKey);
  return trimmed;
}
