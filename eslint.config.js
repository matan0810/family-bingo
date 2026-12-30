import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dist-api', 'node_modules'] },
  js.configs.recommended,
  tseslint.configs.strict,
  tseslint.configs.stylistic,
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite,
  {
    languageOptions: {
      globals: globals.browser,
    },
    // The site asks in a window of its own (CLAUDE.md, section 5).
    rules: { 'no-alert': 'error' },
  },
  {
    files: ['scripts/**', 'tests/**', 'worker/test/**', '*.config.*'],
    languageOptions: {
      globals: { ...globals.node, ...globals.serviceworker },
    },
  },
);
