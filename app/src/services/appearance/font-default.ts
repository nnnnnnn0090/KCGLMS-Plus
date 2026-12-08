/**
 * 既定のフォントを変えても、今使っている人の見た目は変えない（background 用）。
 * 新しい既定は新規インストールにだけ使い、更新した人でフォントを選んだことのない人には、
 * それまで見ていた既定のフォントを保存する。
 */

import { PORTAL_SYNC_LEDGER_KEY, SK } from '../../contract/storage-keys';
import { DEFAULT_UI_FONT, uiFontToKeepOnUpdate } from '../../domain/settings/ui-font';
import { storageClient } from '../../platform/storage/client';
import { parsePortalSyncLedgerMeta } from '../../platform/storage/portal-sync-ledger';

/** 入れたとき・更新したときに、使うフォントを決めて保存する */
export async function settleUiFontDefault(reason: 'install' | 'update'): Promise<void> {
  if (reason === 'update') {
    const snap = await storageClient.get([SK.font, SK.uiFontDefaultSeen, PORTAL_SYNC_LEDGER_KEY]);
    const keep = uiFontToKeepOnUpdate({
      storedFont: snap[SK.font],
      livedDefault: snap[SK.uiFontDefaultSeen],
      hasSyncLedger: parsePortalSyncLedgerMeta(snap[PORTAL_SYNC_LEDGER_KEY]) !== null,
    });
    // 初期値として保存する（ほかの端末で選んだフォントがあれば、同期でそちらが優先される）
    if (keep) await storageClient.setDefaults({ [SK.font]: keep });
  }
  await storageClient.set({ [SK.uiFontDefaultSeen]: DEFAULT_UI_FONT });
}

/** 入れたとき・更新したときに settleUiFontDefault を呼ぶよう登録する（background で 1 回だけ） */
export function registerUiFontDefaultKeeper(): void {
  browser.runtime.onInstalled.addListener((details) => {
    if (details.reason !== 'install' && details.reason !== 'update') return;
    settleUiFontDefault(details.reason).catch(() => undefined);
  });
}
