// eslint.config.js
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // 1. Ignore patterns (use the helper from typescript-eslint)
  {
    ignores: ['dist/**', 'node_modules/**', '*.config.{js,cjs,mjs,ts}'],
  },

  // 2. JavaScript + React recommended rules
  js.configs.recommended,

  // 3. React Hooks recommended rules (flat config version)
  reactHooks.configs['recommended'],

  // 4. React Refresh (Vite plugin) rules
  reactRefresh.configs.vite,

  // 5. Main config for .js / .jsx files
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,       // useful if you have server-side code too
      },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      // Your custom rule (good idea — ignores React components & constants)
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],

      // Very useful additions for React + modern code
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // Optional but recommended in 2025
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
      curly: ['error', 'all'],
    },
  },

  // Optional: stricter rules for TypeScript files (if you add TS later)
  ...tseslint.configs.recommended,
);
