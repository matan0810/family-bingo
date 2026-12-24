import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.serviceworker } },
    rules: { 'no-empty': ['error', { allowEmptyCatch: true }] },
  },
  {
    files: ['scripts/**/*.ts', '*.config.ts'],
    extends: [tseslint.configs.strict, tseslint.configs.stylistic],
  },
  {
    files: ['scripts/**', 'tests/**', '*.config.*'],
    languageOptions: { globals: globals.node },
  },
  {
    // The browser gives an element with an id a global of that name, which the page scripts
    // in these tests use; the mock adds the functions.
    files: ['tests/ui/scenarios/**', 'tests/ui/harness.mjs'],
    languageOptions: {
      globals: {
        setDlg: 'readonly',
        cellDlg: 'readonly',
        howDlg: 'readonly',
        editDlg: 'readonly',
        nudgeNow: 'readonly',
      },
    },
  },
  // The declarations of the app's data shapes; tsc checks them (jsconfig.json).
  { ignores: ['**/*.d.ts'] },
);
