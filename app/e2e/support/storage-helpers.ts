import type { Worker } from '@playwright/test';

import { SK } from '../../src/contract/storage-keys';

export { SK, INSTALL_OPEN_PENDING_KEY } from '../../src/contract/storage-keys';

export async function readExtensionStorage(
  worker: Worker,
  keys: string[],
): Promise<Record<string, unknown>> {
  return worker.evaluate(async (storageKeys) => {
    return chrome.storage.local.get(storageKeys);
  }, keys);
}

export async function writeExtensionStorage(
  worker: Worker,
  values: Record<string, unknown>,
): Promise<void> {
  await worker.evaluate(async (data) => {
    await chrome.storage.local.set(data);
  }, values);
}

/**
 * 開発用ビルドの「デモデータを使う」を切り替える（ツールバーのメニューと同じ storage のキー）。
 * オンのあいだ、ポータルの API の代わりに架空のデータが返るので、お知らせ・予定・返信などの
 * 中身が毎回同じになる。開いているポータルのタブは切り替わったあと自動で読み込み直す。
 * 配布用ビルド（`npm run zip`）では効かない。
 */
export async function setPortalDemoData(worker: Worker, on: boolean): Promise<void> {
  await writeExtensionStorage(worker, { [SK.devPortalDemoData]: on });
}
