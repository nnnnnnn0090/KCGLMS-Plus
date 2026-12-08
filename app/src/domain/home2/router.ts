/**
 * URL から、Web メール（home2）と Campus Plan のどの画面を開いているかを判定する。
 */

import { HOME2_HOSTNAME } from '../../contract/origins';

/** Web メールの画面の種類 */
export type Home2MailLayout = 'full' | 'mailHead' | 'readMail' | 'sendMail' | 'headerOnly';

/** Web メールのどの画面を開いているか */
export interface Home2MailRoute {
  kind: 'home2-mail';
  layout: Home2MailLayout;
}

/** {@link matchHome2MailRoute} の結果か */
export function isHome2MailRoute(r: unknown): r is Home2MailRoute {
  return typeof r === 'object' && r !== null && (r as Home2MailRoute).kind === 'home2-mail';
}

/** `/mail/` の直下のページ名（小文字）ごとの画面。ここにないページはヘッダーだけ差し替える */
const LAYOUT_BY_MAIL_PAGE: Readonly<Record<string, Home2MailLayout>> = {
  'default.aspx': 'full',
  'mailhead.aspx': 'mailHead',
  'readmail.aspx': 'readMail',
  'sendmail.aspx': 'sendMail',
};

/** いまの URL が Web メールのどの画面か。Web メールでなければ null */
export function matchHome2MailRoute(): Home2MailRoute | null {
  if (location.hostname !== HOME2_HOSTNAME) return null;
  const path = (location.pathname || '/').replace(/\/+$/, '') || '/';
  const pathLower = path.toLowerCase();
  if (pathLower !== '/mail' && !pathLower.startsWith('/mail/')) return null;
  if (pathLower === '/mail') return { kind: 'home2-mail', layout: 'full' };
  const page = /\/mail\/([^/]+)$/.exec(pathLower)?.[1] ?? '';
  return { kind: 'home2-mail', layout: LAYOUT_BY_MAIL_PAGE[page] ?? 'headerOnly' };
}

/** 拡張が描き直す Campus Plan のページ名（小文字で比べる） */
const CPLAN_TARGET_PAGES = [
  'loginform.aspx',
  'mainmenu.aspx',
  'mainmenuv2.aspx',
  'category.aspx',
  'categoryv2.aspx',
  'wsk_gakuseishukketsushinsei.aspx',
] as const;

/** 拡張が描き直す Campus Plan のページか（ページ名だけで判定する） */
export function isCplanTargetPage(pathname?: string): boolean {
  const page = (pathname ?? location.pathname).split('/').pop()?.toLowerCase() ?? '';
  return (CPLAN_TARGET_PAGES as readonly string[]).includes(page);
}
