import { HOME_SHORTCUT_EXTRAS } from '../contract/origins';
import { MSG } from '../contract/messages';
import type { ShortcutConfig } from '../platform/storage/parsers';

export interface ShortcutLink {
  midashi: string;
  url: string;
  id?: string;
}

const USER_HTML_LINK_ID = MSG.userHtmlLink;

function linksById(
  apiLinks: ShortcutLink[],
  config: ShortcutConfig | undefined,
): Map<string, ShortcutLink> {
  const byId = new Map<string, ShortcutLink>();
  for (const link of apiLinks) {
    const id = link.id ?? link.url;
    byId.set(id, { ...link, id });
  }
  for (const entry of config?.custom ?? []) {
    byId.set(entry.id, { id: entry.id, midashi: entry.midashi, url: entry.url });
  }
  return byId;
}

/** 保存された並び順のものを先に、残りを元の順で並べる。非表示のものは除く。 */
function orderVisibleLinks(
  byId: Map<string, ShortcutLink>,
  config: ShortcutConfig | undefined,
): ShortcutLink[] {
  const hidden = new Set(config?.hidden ?? []);
  const ordered: ShortcutLink[] = [];
  const seen = new Set<string>();
  const take = (id: string): void => {
    if (hidden.has(id) || seen.has(id)) return;
    const link = byId.get(id);
    if (!link) return;
    ordered.push(link);
    seen.add(id);
  };
  for (const id of config?.order ?? []) take(id);
  for (const id of byId.keys()) take(id);
  return ordered;
}

/** shortcutConfig のマージ規則: 並び順・非表示・利用者の追加リンクに、固定の追加項目を足す */
export function mergeShortcutLinks(
  apiLinks: ShortcutLink[],
  config: ShortcutConfig | undefined,
): ShortcutLink[] {
  const result = orderVisibleLinks(linksById(apiLinks, config), config);
  for (const extra of HOME_SHORTCUT_EXTRAS) {
    if (!result.some((link) => link.url === extra.url)) {
      result.push({ midashi: extra.midashi, url: extra.url, id: extra.url });
    }
  }
  return result;
}

export function defaultShortcutConfigFromApi(apiLinks: ShortcutLink[]): ShortcutConfig {
  const order = apiLinks.map((link) => link.id ?? link.url);
  if (!order.includes(USER_HTML_LINK_ID)) order.unshift(USER_HTML_LINK_ID);
  return { order, hidden: [], custom: [] };
}
