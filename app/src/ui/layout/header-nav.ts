/**
 * 学ポータル・Home2 のページにある元のメニューを読み取り、ヘッダーのナビ項目にする。
 */

import { HOME2_TOP_PAGE_URL } from '../../contract/origins';
import { PORTAL_DOM, PORTAL_HOST_TEXT } from '../../contract/dom';
import type { AppLanguage } from '../../domain/i18n/languages';
import type { I18nMessages } from '../../domain/i18n/messages';
import { resolvePortalNavLabel } from '../../domain/portal/nav-labels';

/** メニューのリンク 1 つ */
export interface NavLink {
  type: 'link';
  label: string;
  href: string;
  target?: string;
  title?: string;
}

/** メニューのドロップダウン（中にリンクを並べる） */
export interface NavGroup {
  type: 'group';
  label: string;
  items: NavLink[];
}

/** メニューの項目 */
export type NavItem = NavLink | NavGroup;

/** どちらのサイトのヘッダーか */
export type HeaderNavSource = 'portal' | 'home2-mail';

/** 今のサイトを基準にした絶対 URL。直せないときはそのまま返す。 */
export function resolveHref(href: string): string {
  try {
    return new URL(href, location.origin).href;
  } catch {
    return href;
  }
}

function collapseText(el: Element): string {
  return el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

/**
 * 遷移先のあるリンクか。`#` や `javascript:` は除く。
 * Home2 は `JavaScript:` のように大文字も混じるので、大小を区別せずに見る。
 */
function isNavigableHref(href: string | null, ignoreCase: boolean): href is string {
  if (!href || href === '#') return false;
  return !(ignoreCase ? href.toLowerCase() : href).startsWith('javascript:');
}

function navLinkFrom(a: HTMLAnchorElement, href: string): NavLink {
  return {
    type: 'link',
    label: collapseText(a),
    href,
    target: a.getAttribute('target') ?? '',
    title: a.getAttribute('title') ?? '',
  };
}

function subLinksIn(container: Element, ignoreCase: boolean): NavLink[] {
  const subs: NavLink[] = [];
  for (const a of container.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const href = a.getAttribute('href');
    if (isNavigableHref(href, ignoreCase)) subs.push(navLinkFrom(a, href));
  }
  return subs;
}

/** 子が 1 つだけのグループは、その子をそのまま置く */
function groupOrSingle(label: string, subs: NavLink[]): NavItem | null {
  if (subs.length === 0) return null;
  return subs.length === 1 ? subs[0] : { type: 'group', label, items: subs };
}

function directLink(li: HTMLElement, ignoreCase: boolean): NavLink | null {
  const a = li.querySelector<HTMLAnchorElement>(':scope > a[href]');
  const href = a?.getAttribute('href') ?? null;
  return a && isNavigableHref(href, ignoreCase) ? navLinkFrom(a, href) : null;
}

function portalDropdown(li: HTMLElement): NavItem | null {
  const toggle = li.querySelector<HTMLElement>(':scope > a.dropdown-toggle');
  const menu = li.querySelector<HTMLElement>(':scope > ul.dropdown-menu');
  if (!toggle || !menu) return null;
  const clone = toggle.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.caret').forEach((c) => c.remove());
  return groupOrSingle(collapseText(clone), subLinksIn(menu, false));
}

/** 学ポータルの `ul.nav.navbar-nav` → `NavItem[]`（ログオフは別ボタンにするので除く） */
function parseNavItems(ul: HTMLUListElement): NavItem[] {
  const out: NavItem[] = [];
  for (const li of ul.children) {
    if (!(li instanceof HTMLElement) || li.classList.contains('logoff')) continue;
    const item = li.classList.contains('dropdown') ? portalDropdown(li) : directLink(li, false);
    if (item) out.push(item);
  }
  return out;
}

/**
 * 子が 1 つでもグループのまま返す。「実験中」などを隠すかどうかはグループ名で決めるので、
 * 1 つにまとめるのは表示用に整えるとき（localizeHome2NavItems）に回す。
 */
function home2Popup(li: HTMLElement): NavGroup | null {
  const toggle = li.querySelector<HTMLAnchorElement>(':scope > a');
  const subUl = li.querySelector<HTMLUListElement>(':scope > ul.level2');
  if (!toggle || !subUl) return null;
  const subs = subLinksIn(subUl, true);
  return subs.length === 0 ? null : { type: 'group', label: collapseText(toggle), items: subs };
}

/** Home2 `#NavigationMenu` → `NavItem[]` */
function parseHome2NavItems(menuRoot: HTMLElement): NavItem[] {
  const ul = menuRoot.querySelector<HTMLUListElement>('ul.level1');
  if (!ul) return [];
  const out: NavItem[] = [];
  for (const li of ul.children) {
    if (!(li instanceof HTMLElement)) continue;
    const item = li.classList.contains('has-popup') ? home2Popup(li) : directLink(li, true);
    if (item) out.push(item);
  }
  return out;
}

/** 元のページのメニュー（オーバーレイの中のものは除く）を読む */
export function readHostNavItems(navSource: HeaderNavSource): NavItem[] {
  if (navSource === 'portal') {
    const ul = [...document.querySelectorAll<HTMLUListElement>('ul.nav.navbar-nav')].find(
      (el) => !el.closest(`#${PORTAL_DOM.overlayRoot}`),
    );
    return ul ? parseNavItems(ul) : [];
  }
  const menu = document.getElementById('NavigationMenu');
  return menu && !menu.closest(`#${PORTAL_DOM.overlayRoot}`) ? parseHome2NavItems(menu) : [];
}

/** 学生ポータルのメニューの名前を、選んでいる言語に置き換える */
export function localizePortalNavItems(
  items: NavItem[],
  t: I18nMessages,
  language: AppLanguage,
): NavItem[] {
  return items.map((item) => {
    if (item.type === 'link') {
      return { ...item, label: resolvePortalNavLabel(item.href, item.label, t, language) };
    }
    return {
      ...item,
      label: resolvePortalNavLabel(item.items[0]?.href ?? '', item.label, t, language),
      items: item.items.map((sub) => ({
        ...sub,
        label: resolvePortalNavLabel(sub.href, sub.label, t, language),
      })),
    };
  });
}

const HIDDEN_HOME2_NAV_LABELS: ReadonlySet<string> = new Set(PORTAL_HOST_TEXT.home2NavHidden);
const HOST_HOME_LABEL = PORTAL_HOST_TEXT.home2NavHome;
const HOST_PORTAL_LABEL = PORTAL_HOST_TEXT.home2NavPortal;

/** Home2 メニュー項目のリンク・ラベル調整 */
interface Home2NavLabels {
  home: string;
  portal: string;
}

/** Home2 のメニューを整える。要らない項目を外し、名前を選んでいる言語に置き換える。 */
export function localizeHome2NavItems(items: NavItem[], t: I18nMessages): NavItem[] {
  return finalizeHome2NavItems(items, { home: t.common.home, portal: t.header.portal });
}

function mapHome2Link(link: NavLink, labels: Home2NavLabels): NavLink | null {
  const t = link.label.trim();
  if (HIDDEN_HOME2_NAV_LABELS.has(t)) return null;
  const href = t === HOST_HOME_LABEL ? HOME2_TOP_PAGE_URL : link.href;
  const label =
    t === HOST_PORTAL_LABEL ? labels.portal : t === HOST_HOME_LABEL ? labels.home : link.label;
  return { ...link, href, label };
}

function finalizeHome2Group(item: NavGroup, labels: Home2NavLabels): NavItem | null {
  const label = item.label.trim();
  if (HIDDEN_HOME2_NAV_LABELS.has(label)) return null;
  const subs = item.items
    .map((sub) => mapHome2Link(sub, labels))
    .filter((s): s is NavLink => s != null);
  if (subs.length === 0) return null;
  // 「ホーム」グループの先頭がホームそのものなら、グループをやめてホームへのリンクにする
  if (label === HOST_HOME_LABEL && subs.length >= 2 && subs[0].label.trim() === labels.home) {
    return { type: 'link', label: labels.home, href: HOME2_TOP_PAGE_URL, target: '', title: '' };
  }
  if (subs.length === 1) return subs[0];
  return { ...item, label: label === HOST_PORTAL_LABEL ? labels.portal : item.label, items: subs };
}

function finalizeHome2NavItems(items: NavItem[], labels: Home2NavLabels): NavItem[] {
  const out: NavItem[] = [];
  for (const item of items) {
    const mapped =
      item.type === 'link' ? mapHome2Link(item, labels) : finalizeHome2Group(item, labels);
    if (mapped) out.push(mapped);
  }
  return out;
}
