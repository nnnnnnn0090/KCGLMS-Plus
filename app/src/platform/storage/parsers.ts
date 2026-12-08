/**
 * 設定ではないフラグの読み方。
 *
 * 設定パネルの項目（テーマ・フォント・スイッチなど）の読み方は `domain/settings/settings.ts` の表にある。
 * ここには、拡張機能が内部で使うフラグの読み方だけを置く。壊れた値はオフとして読み、
 * storage へ書き戻さない。
 */

/** 既定でオフのフラグ。true が保存されているときだけオン */
export function parseStoredFlag(raw: unknown): boolean {
  return raw === true;
}

/** マイリンク同期のスイッチ。利用者が最初の案内か設定画面でオンにしたときだけ有効 */
export function parseSyncViaMyLinks(raw: unknown): boolean {
  return parseStoredFlag(raw);
}
