/**
 * 拡張を入れた直後に、ポータルを開く（開いていれば読み直す）。
 *
 * ブラウザが止まって開けなかったときに備え、予約を storage に残して、次に起動したときにもう一度試す。
 */

import { PORTAL_ORIGIN } from '../../contract/origins';
import { PORTAL_HOME_URL } from '../../contract/api-paths';
import { reportFailure } from '../../lib/report-failure';
import { storageRepo } from '../../platform/storage/repo';

let openingPortal = false;

function isPortalTab(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.origin === PORTAL_ORIGIN && /^\/portal(?:\/|$)/.test(parsed.pathname);
  } catch {
    return false;
  }
}

async function openOrReloadPortal(): Promise<void> {
  const tabs = await browser.tabs.query({});
  const existingTab = tabs.find((tab) => tab.id !== undefined && isPortalTab(tab.url));

  if (existingTab?.id !== undefined) {
    try {
      await browser.tabs.reload(existingTab.id, { bypassCache: true });
      await browser.tabs.update(existingTab.id, { active: true }).catch(() => undefined);
      return;
    } catch {
      // タブが検索直後に閉じられた場合などは、新規作成へフォールバックする。
    }
  }

  await browser.tabs.create({ url: PORTAL_HOME_URL });
}

async function completePendingPortalOpen(): Promise<void> {
  if (openingPortal) return;
  openingPortal = true;
  try {
    const pending = await storageRepo.getInstallOpenPending();
    if (!pending) return;
    await openOrReloadPortal();
    await storageRepo.clearInstallOpenPending();
  } catch (error) {
    // 次にブラウザを起動したときにもう一度開く
    reportFailure('install', 'open portal after install', error);
  } finally {
    openingPortal = false;
  }
}

/** インストール時と起動時の処理を登録する（background で 1 回だけ） */
export function registerInstallOpenHandlers(): void {
  browser.runtime.onInstalled.addListener((details) => {
    if (details.reason !== 'install') return;
    void storageRepo
      .setInstallOpenPending(true)
      .then(completePendingPortalOpen)
      .catch(() => openOrReloadPortal());
  });

  browser.runtime.onStartup.addListener(() => {
    void completePendingPortalOpen();
  });
}
