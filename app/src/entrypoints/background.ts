/**
 * 拡張機能の background。受け持つのは次の 4 つ。
 * - 初めて入れたときに、案内を始める学生ポータルを開く
 * - 拡張をオフにしている間、ツールバーのアイコンに印を付ける
 * - ポータルを開いたときに、裏のタブで King LMS から取り込み直す（自動更新）
 * - 更新したときに、フォントを選んだことのない人の見た目が既定の変更で変わらないようにする
 */

import { registerInstallOpenHandlers } from '../services/extension/install-open';
import { registerKingLmsAutoSync } from '../services/king-lms/auto-sync';
import { registerToolbarBadge } from '../services/extension/toolbar-badge';
import { registerUiFontDefaultKeeper } from '../services/appearance/font-default';

export default defineBackground(() => {
  registerInstallOpenHandlers();
  registerToolbarBadge();
  registerKingLmsAutoSync();
  registerUiFontDefaultKeeper();
});
