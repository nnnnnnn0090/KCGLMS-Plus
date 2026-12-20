/** 配布用ビルドかどうかの判定。開発用の接続先や機能を配布物から外すために使う。 */

/** 配布 zip（`npm run zip`）のみ true。dev zip / `wxt dev` は false。 */
export function isPortalDistributionBuild(): boolean {
  return import.meta.env.VITE_PORTAL_DISTRIBUTION_BUILD === '1';
}

/**
 * 開発用ビルド（配布用でない）か。ビルド時に決まる定数なので、配布用ビルドでは
 * これで囲んだ開発用の機能（デモデータなど）が中身ごと消える。
 */
export const PORTAL_DEV_BUILD: boolean = import.meta.env.VITE_PORTAL_DISTRIBUTION_BUILD !== '1';
