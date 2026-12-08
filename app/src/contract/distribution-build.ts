/** 配布用ビルドかどうかの判定。開発用の接続先や機能を配布物から外すために使う。 */

/** 配布 zip（`npm run zip`）のみ true。dev zip / `wxt dev` は false。 */
export function isPortalDistributionBuild(): boolean {
  return import.meta.env.VITE_PORTAL_DISTRIBUTION_BUILD === '1';
}
