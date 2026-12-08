/**
 * ショートカットの並び順・非表示（ポータル同期対象）。
 */

import { SK } from '../../contract/storage-keys';
import storage from '../storage';
import { isRecord } from '../../lib/is-record';

interface ShortcutLayout {
  order: string[];
  hidden: string[];
}

const EMPTY_LAYOUT: ShortcutLayout = { order: [], hidden: [] };

/** 保存された並び順と非表示を読む。形が違えば空 */
export function parseShortcutLayout(raw: unknown): ShortcutLayout {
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

/** ショートカットの並び順と非表示を保存する（ほかの端末へも同期される） */
export async function saveShortcutLayout(layout: ShortcutLayout): Promise<void> {
  await storage.set({
    [SK.shortcutConfig]: {
      order: layout.order,
      hidden: layout.hidden,
      custom: [],
    },
  });
}
