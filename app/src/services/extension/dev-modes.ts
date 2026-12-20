/**
 * 開発用ビルドだけの切り替え（ツールバーのメニューの「開発用」）。
 *
 * - マスタースイッチに従わない: サーバー側の一時停止（`/extension-enabled`）を無視して動く
 * - デモデータを使う: ポータルの API の代わりに架空のデータを返す（見せる用・テスト用）
 *
 * 拡張の storage が正で、ページ側（オリジンごと）の localStorage に写しを置く。
 * MAIN ワールド（`document_start` のフック）からも同期的に読めるようにするため。
 * 配布用ビルドでは常にオフ（`PORTAL_DEV_BUILD`）。
 */

import { PORTAL_DEV_BUILD } from '../../contract/distribution-build';
import { SK } from '../../contract/storage-keys';

export interface DevFlag {
  /** 拡張の storage のキー（正） */
  readonly storageKey: string;
  /** ページ側の写しのキー */
  readonly localKey: string;
}

export const DEV_FLAGS = {
  ignoreMasterSwitch: {
    storageKey: SK.devIgnoreMasterSwitch,
    localKey: 'kcgExtensionDevIgnoreMasterSwitch',
  },
  portalDemoData: {
    storageKey: SK.devPortalDemoData,
    localKey: 'kcgExtensionDevPortalDemoData',
  },
} as const satisfies Record<string, DevFlag>;

/** 開発用ビルドで、この切り替えがオンか。配布用ビルドは常に false */
export function readDevFlag(flag: DevFlag): boolean {
  if (!PORTAL_DEV_BUILD) return false;
  try {
    return localStorage.getItem(flag.localKey) === '1';
  } catch {
    return false;
  }
}

/** 写しを書き、書けたか（読み直して一致したか）を返す。書けない環境で再読み込みを繰り返さないため */
function writeDevFlag(flag: DevFlag, on: boolean): boolean {
  try {
    if (on) localStorage.setItem(flag.localKey, '1');
    else localStorage.removeItem(flag.localKey);
  } catch {
    return false;
  }
  return readDevFlag(flag) === on;
}

/** storage の値に写しを合わせる。変わったら true（呼び出し側で読み込み直す） */
export function syncDevFlag(flag: DevFlag, on: boolean): boolean {
  if (!PORTAL_DEV_BUILD || readDevFlag(flag) === on) return false;
  return writeDevFlag(flag, on);
}

/**
 * 「デモデータを使う」がオンか。読み込んだときに一度だけ決まる（切り替えるとページを読み込み直すので、
 * 途中で変わらない）。デモへの差し替えは、すべてこれで囲む。配布用ビルドでは常に false。
 * デモのデータを持つ側（`portal-demo` のフックと services）は、配布用ビルドで中身ごと消えるよう
 * `PORTAL_DEV_BUILD` を自分でも確かめる。ビルドではこの値が別のモジュールの変数として残り、
 * 囲んだ先を消してもらえないことがあるため。
 */
export const PORTAL_DEMO_DATA: boolean = PORTAL_DEV_BUILD
  ? readDevFlag(DEV_FLAGS.portalDemoData)
  : false;
