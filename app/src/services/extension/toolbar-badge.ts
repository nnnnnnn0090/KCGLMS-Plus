/**
 * 拡張をオフにしている間、ツールバーのアイコンに「OFF」の印を付ける（background で使う）。
 */

import { SK } from '../../contract/storage-keys';
import { storageClient } from '../../platform/storage/client';

function showBadge(disabled: boolean): void {
  try {
    void browser.action.setBadgeText({ text: disabled ? 'OFF' : '' });
    if (disabled) void browser.action.setBadgeBackgroundColor({ color: '#6b7280' });
  } catch {
    /* action API が無い環境では何もしない */
  }
}

/** いまの状態で印を出し、以後オン・オフが変わるたびに付け直す（background で 1 回だけ） */
export function registerToolbarBadge(): void {
  void storageClient
    .get(SK.extensionUserDisabled)
    .then((data) => showBadge(data[SK.extensionUserDisabled] === true));
  storageClient.onChanged((changes, area) => {
    if (area !== 'local' || !(SK.extensionUserDisabled in changes)) return;
    showBadge(changes[SK.extensionUserDisabled]?.newValue === true);
  });
}
