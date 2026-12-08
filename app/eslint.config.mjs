import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  {
    ignores: [
      '**/._*',
      'node_modules/**',
      '.output/**',
      '.wxt/**',
      'coverage/**',
      'e2e/**',
      'scripts/**',
      '**/*.cjs',
      'playwright.config.ts',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-empty': ['error', { allowEmptyCatch: false }],
      complexity: ['warn', 15],
      'max-lines': ['warn', { max: 400, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['src/entrypoints/**/*.ts', 'src/services/king-lms/hooks.ts'],
    rules: { 'prefer-rest-params': 'off' },
  },
  {
    files: [
      'src/domain/i18n/locales/**/*.ts',
      'src/domain/themes/additional-themes.ts',
      'src/domain/i18n/locales/theme-names.ts',
    ],
    rules: { 'max-lines': 'off', complexity: 'off' },
  },
  {
    // ui はブラウザ API を直接使わない。必要なものは services から受け取る
    files: ['src/ui/**/*.{ts,tsx}'],
    ignores: ['src/ui/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'browser', message: 'ui からは services を通して使う' },
        { name: 'chrome', message: 'ui からは services を通して使う' },
      ],
    },
  },
  {
    // 案内の手順と位置合わせは、画面の分岐を 1 か所で読めるようにまとめている
    files: ['src/ui/guided-tour/GuidedTourSteps.tsx', 'src/ui/guided-tour/SpotlightTour.tsx'],
    rules: { complexity: 'off', 'max-lines': 'off' },
  },
);
