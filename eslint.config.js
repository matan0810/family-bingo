import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dist-api', 'node_modules', '**/.wrangler'] },
  js.configs.recommended,
  {
    // With the types: a promise nobody waits for, a value of any kind, a check that is always true.
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // `() => clear()` reads well, and what answers a promise need not wait for one.
      '@typescript-eslint/no-confusing-void-expression': 'off',
      '@typescript-eslint/require-await': 'off',
      // An empty text or a zero is often as good as nothing.
      '@typescript-eslint/prefer-nullish-coalescing': ['error', { ignorePrimitives: true }],
    },
  },
  {
    // What the server answered is read freely in its tests: a wrong shape fails them.
    files: ['**/*.test.ts', 'worker/test/**'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-base-to-string': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },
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
