import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const communityBoundaryDir = path.resolve(rootDir, '../shared/community-boundary');

export default defineConfig({
  resolve: {
    alias: {
      '@community-boundary': communityBoundaryDir,
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    exclude: ['**/._*'],
    reporters: process.env.CI ? ['default'] : ['verbose'],
    env: {
      VITE_EMBEDDED_CLIENT_KEY: 'vitest-portal-sync-secret-key',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: [
        '**/._*',
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        'src/**/*.fixture.ts',
        'src/entrypoints/**',
        'src/domain/i18n/locales/**',
      ],
      // 画面（.tsx）も含めた実測値のすぐ下に置き、テストが減ったら気づけるようにする
      thresholds: {
        lines: 48,
        functions: 47,
        statements: 46,
        branches: 42,
      },
    },
  },
});
