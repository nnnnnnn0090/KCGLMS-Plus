/**
 * ショートカットの並び順・非表示（ポータル同期対象）。
 */

import { withWebLock } from '../../lib/web-lock';
import { migrateLocalCustomLinks } from './user-html-link';
import { SK } from '../../contract/storage-keys';
import storage from '../storage';
import { isRecord } from '../../lib/is-record';

interface ShortcutLayout {
  order: string[];
  hidden: string[];
}

const EMPTY_LAYOUT: ShortcutLayout = { order: [], hidden: [] };

/** 保存された並び順と非表示を読む。形が違えば空 */
function parseShortcutLayout(raw: unknown): ShortcutLayout {
  if (!isRecord(raw)) return EMPTY_LAYOUT;
  const order = Array.isArray(raw.order)
    ? raw.order.filter((x): x is string => typeof x === 'string')
    : [];
  const hidden = Array.isArray(raw.hidden)
    ? raw.hidden.filter((x): x is string => typeof x === 'string')
    : [];
  return { order, hidden };
}

/** ショートカットの並び順と非表示を読む */
export async function readShortcutLayout(): Promise<ShortcutLayout> {
  const data = await storage.get(SK.shortcutConfig);
  return parseShortcutLayout(data[SK.shortcutConfig]);
}

const LAYOUT_LOCK = 'kcglms-shortcut-layout';

/** 旧版のリンクを移行するまでは、並べ替え時にも端末のコピーを残す。 */
export async function saveShortcutLayout(layout: ShortcutLayout): Promise<void> {
  await withWebLock(LAYOUT_LOCK, async () => {
    const raw = (await storage.get(SK.shortcutConfig))[SK.shortcutConfig];
    const custom = isRecord(raw) && Array.isArray(raw.custom) ? raw.custom : [];
    await storage.set({ [SK.shortcutConfig]: { ...layout, custom } });
  });
}

/** 転送を確認したリンクだけを取り除く。通信中の並べ替えや新しいリンクも残す。 */
export async function migrateShortcutLayout(raw: unknown): Promise<void> {
  if (!isRecord(raw) || !Array.isArray(raw.custom)) return;
  const valid = (item: unknown): item is { midashi: string; url: string } =>
    isRecord(item) &&
    typeof item.midashi === 'string' &&
    !!item.midashi.trim() &&
    typeof item.url === 'string' &&
    !!item.url.trim();
  const links = raw.custom.filter(valid);
  if (!links.length) return;
  await migrateLocalCustomLinks(links);
  await withWebLock(LAYOUT_LOCK, async () => {
    const latest = (await storage.get(SK.shortcutConfig))[SK.shortcutConfig];
    if (!isRecord(latest) || !Array.isArray(latest.custom)) return;
    const custom = latest.custom.filter(
      (entry: unknown) =>
        !valid(entry) ||
        !links.some((link) => link.midashi === entry.midashi && link.url === entry.url),
    );
    if (custom.length !== latest.custom.length) {
      await storage.set({ [SK.shortcutConfig]: { ...latest, custom } });
    }
  });
}
