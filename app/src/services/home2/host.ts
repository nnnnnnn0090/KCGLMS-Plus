/**
 * Web メール（home2）で、拡張の画面を描く前後のカバーの出し入れ。
 */

import { ensurePortalBackdrop, removePortalBackdrop } from '../appearance/theme';
import { storageRepo } from '../../platform/storage/repo';

/** 拡張の画面を使う設定なら、描画が終わるまで元のページをテーマ色のカバーで隠す */
export async function applyHome2EarlyBootCover(): Promise<void> {
  const enabled = await storageRepo.getHome2WebMailOverlay();
  if (!enabled) return;

  const { theme, customThemes } = await storageRepo.getThemeChoice();
  ensurePortalBackdrop(theme, customThemes);
}

/** 拡張の画面を出さないと決めたとき、描画前のカバーを外して元のページを見せる */
export function teardownHome2Overlay(): void {
  removePortalBackdrop();
}
