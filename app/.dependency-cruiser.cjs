/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'contract-isolation',
      severity: 'error',
      comment: 'contract は拡張・サーバー・アプリの約束ごとなので、他のレイヤに依存しない',
      from: { path: '^src/contract', pathNot: '\\.(test|spec)\\.' },
      to: {
        pathNot: '^(src/contract|\\.\\./shared/community-boundary/gate\\.ts$)',
      },
    },
    {
      name: 'lib-is-generic',
      severity: 'error',
      comment:
        'lib はこのアプリを知らない汎用の道具（日付・DOM の安全な書き換え・Markdown など）。lib 以外の src を読まない',
      from: { path: '^src/lib/' },
      to: { path: '^src/', pathNot: '^src/lib/' },
    },
    {
      name: 'domain-is-pure',
      severity: 'error',
      comment:
        'domain はこのアプリの型と純粋なロジック。ブラウザ API の包み・副作用・画面・入口を読まない（型も含む）',
      from: { path: '^src/domain/' },
      to: { path: '^src/(platform|services|ui|entrypoints)/' },
    },
    {
      name: 'platform-below-services',
      severity: 'error',
      comment:
        'platform はブラウザ API の薄い包み。services・ui・entrypoints を読まない（型も含む）',
      from: { path: '^src/platform/' },
      to: { path: '^src/(services|ui|entrypoints)/' },
    },
    {
      name: 'services-below-ui',
      severity: 'error',
      comment:
        'services は画面を持たない処理（通信・保存・同期・ページへの適用）。ui と entrypoints を読まない',
      from: { path: '^src/services/' },
      to: { path: '^src/(ui|entrypoints)/' },
    },
    {
      name: 'ui-not-to-platform',
      severity: 'error',
      comment: 'ui は platform を直接使わず、services を通す（storage は services/storage.ts）',
      from: { path: '^src/ui/' },
      to: { path: '^src/platform/' },
    },
    {
      name: 'nothing-to-entrypoints',
      severity: 'error',
      comment: 'entrypoints は一番外側の配線。ほかのレイヤから読まない',
      from: { path: '^src/', pathNot: '^src/entrypoints/' },
      to: { path: '^src/entrypoints/' },
    },
    {
      name: 'react-only-in-ui',
      severity: 'error',
      comment: 'React を使うのは ui と entrypoints だけ。下のレイヤは React に依存しない',
      from: { path: '^src/(contract|lib|domain|platform|services)/' },
      to: { path: '^node_modules/(react|react-dom)/' },
    },
    {
      name: 'raw-storage-only-in-platform',
      severity: 'error',
      comment:
        'chrome.storage を直接触る包みは platform/storage の中だけで使う。外からは storageClient を通す（同期対象キーの変更に変更スタンプを付けるため）',
      from: { pathNot: '^src/platform/storage/' },
      to: { path: '^src/platform/storage/chrome-storage-client\\.ts$' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'import の循環を作らない。循環があると読み込み順で値が undefined になることがある',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      severity: 'error',
      comment: 'どこからも参照されていない src のモジュールを見つける',
      from: {
        orphan: true,
        pathNot: ['^src/entrypoints', '\\.(test|spec)\\.(ts|tsx)$', '\\.d\\.ts$'],
      },
      to: {},
    },
  ],
  options: {
    exclude: { path: '(^|/)\\._' },
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
  },
};
