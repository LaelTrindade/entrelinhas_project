import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['**/.venv/**', '**/staticfiles/**', '**/dist/**', '**/node_modules/**', '**/test-results/**', '**/playwright-report/**']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/web/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/web/tests/**/*.ts'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
]);
