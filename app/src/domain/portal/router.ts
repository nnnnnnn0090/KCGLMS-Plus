/**
 * 学ポータルの URL からページの種類を判定するルーター。
 */

import { PAGE, type PageType } from '../../contract/storage-keys';
import { PORTAL_HOSTNAME } from '../../contract/origins';
import { PORTAL_PAGE_PATHS } from '../../contract/api-paths';
import { normalizePortalPathname } from './portal-location-url';

/** ポータルの画面の種類（オーバーレイを出さない画面も含む） */
export type PortalScreenKey =
  'home' | 'newsList' | 'newsDetail' | 'kyukoHoko' | 'questionnaire' | 'cabinet' | 'profile';

/** パスから分かった画面。お知らせの詳細なら id も */
export interface PortalScreen {
  key: PortalScreenKey;
  detailId?: string;
}

/** 開いているポータルのページ */
export interface PortalRoute {
  page: PageType;
  detailId?: string;
}

const P = PORTAL_PAGE_PATHS;

/** 決まったパスの画面（末尾の `/` を除いた形で比べる） */
const EXACT_SCREENS: ReadonlyArray<readonly [string, PortalScreenKey]> = [
  [normalizePortalPathname(P.home), 'home'],
  // ポータル自身も `/portal/Home` をホームとして扱う
  [P.homeAlias, 'home'],
  [P.newsList, 'newsList'],
  [P.kyukoHoko, 'kyukoHoko'],
  [P.questionnaire, 'questionnaire'],
  [P.cabinet, 'cabinet'],
  [P.profile, 'profile'],
];

/** パスがポータルのどの画面か。知らない画面なら null */
export function portalScreenOfPath(pathname: string): PortalScreen | null {
  const path = normalizePortalPathname(pathname);
  const exact = EXACT_SCREENS.find(([p]) => p === path);
  if (exact) return { key: exact[1] };
  if (path.startsWith(`${P.cabinet}/`)) return { key: 'cabinet' };
  const detailId = path.startsWith(`${P.newsDetail}/`) ? path.slice(P.newsDetail.length + 1) : '';
  if (detailId && !detailId.includes('/')) return { key: 'newsDetail', detailId };
  return null;
}

/** オーバーレイを出す画面と、そのページの種類 */
const ROUTED_PAGES: Partial<Record<PortalScreenKey, PageType>> = {
  home: PAGE.HOME,
  newsList: PAGE.NEWS,
  newsDetail: PAGE.DETAIL,
  kyukoHoko: PAGE.KYUKO,
  questionnaire: PAGE.SURVEY,
};

/** 現在の URL がポータルオーバーレイを表示するパスか判定する */
export function matchPortalRoute(): PortalRoute | null {
  if (location.hostname !== PORTAL_HOSTNAME) return null;
  const screen = portalScreenOfPath(location.pathname);
  const page = screen ? ROUTED_PAGES[screen.key] : undefined;
  if (!screen || !page) return null;
  return screen.detailId !== undefined ? { page, detailId: screen.detailId } : { page };
}
