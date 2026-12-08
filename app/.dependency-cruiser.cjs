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
      name: 'domain-not-to-services-ui-entrypoints',
      severity: 'error',
      comment: 'domain は純粋なロジックなので、services/ui/entrypoints に依存しない',
      from: { path: '^src/domain' },
      to: {
        path: '^(src/services|src/entrypoints)',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'platform-not-to-services-ui-entrypoints',
      severity: 'error',
      comment: 'platform はブラウザ API の薄い包みなので、services/ui/entrypoints に依存しない',
      from: { path: '^src/platform' },
      to: {
        path: '^(src/services|src/entrypoints)',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'lower-layers-not-to-ui',
      severity: 'error',
      comment:
        'ui は一番上のレイヤ。下のレイヤは型も含めて ui を読まない。共有する型は domain に置く',
      from: {
        path: '^src/(contract|domain|platform|services|lib|shared|hooks|context|i18n|types)/',
      },
      to: { path: '^src/ui/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'import の循環を作らない。循環があると読み込み順で値が undefined になることがある',
      from: {},
      to: { circular: true },
    },
    {
      name: 'ui-not-to-platform-direct',
      severity: 'error',
      comment: 'ui は platform を直接使わず、services か lib/storage を通す',
      from: { path: '^src/ui' },
      to: { path: '^src/platform' },
    },
    {
      name: 'ui-not-to-entrypoints',
      severity: 'error',
      comment: 'ui は entrypoints に依存しない',
      from: { path: '^src/ui' },
      to: { path: '^src/entrypoints' },
    },
    {
      name: 'ui-not-to-lib-unapproved',
      severity: 'error',
      comment:
        'ui から lib へは UI 向けの小さなヘルパだけを許す。それ以外は services に置いて、そこから使う',
      from: { path: '^src/ui' },
      to: {
        path: '^src/lib',
        pathNot:
          '^src/lib/(api|date|dom|extension-version|format-home2-mail-date|home2-mailhead-async|king-lms-course-sync|markdown|news-classification|portal-messages-pages|portal-nav-labels|report-failure|runtime-element-style|storage)\\.ts$',
      },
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
