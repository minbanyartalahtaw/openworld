import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const oneProvider = { group: ['@anthropic-ai/*'], message: 'Only src/main/agents/claude/ may use the Claude SDK.' }
const onlyModels = 'src/items/ holds only names, prices and models. See docs/add-3d-items.md.'

export default defineConfig(
  globalIgnores(['out/', 'release/', 'coverage/']),
  js.configs.recommended,
  {
    files: ['**/*.{ts,mts}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.web.json'],
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: { '@typescript-eslint/no-explicit-any': 'error' }
  },
  { files: ['src/main/**', 'src/preload/**', '*.config.*'], languageOptions: { globals: globals.node } },
  { files: ['src/renderer/**'], languageOptions: { globals: globals.browser } },
  {
    // The app is not tied to one AI service: each SDK stays inside its own provider folder.
    files: ['src/**'],
    ignores: ['src/main/agents/claude/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [oneProvider] }],
      'no-restricted-syntax': ['error', { selector: "ImportExpression[source.value=/^@anthropic-ai/]", message: 'Only src/main/agents/claude/ may use the Claude SDK.' }]
    }
  },
  {
    files: ['src/items/**'],
    linterOptions: { noInlineConfig: true },
    rules: {
      'no-undef': 'error',
      'no-restricted-globals': ['error', ...['eval', 'Function', 'globalThis', 'Reflect', 'Proxy'].map((name) => ({ name, message: onlyModels }))],
      'no-restricted-imports': ['error', { patterns: [{ regex: String.raw`^(?!\./[a-z0-9-]+$|\.\./renderer/src/world/style/village/kit$)`, message: onlyModels }] }],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'A model looks the same every time.' }, ...['constructor', '__proto__', 'prototype'].map((property) => ({ property, message: onlyModels }))],
      'no-restricted-syntax': ['error', { selector: 'ImportExpression, MetaProperty, TSImportType', message: onlyModels }]
    }
  },
  { files: ['src/items/prices.ts'], rules: { 'no-restricted-syntax': ['error', { selector: 'ImportDeclaration, ImportExpression, CallExpression, FunctionDeclaration, ArrowFunctionExpression', message: 'Only names and prices.' }] } },
  {
    // The town only draws. A chat-style view uses the same state and the same panels without it.
    files: ['src/renderer/src/state/**', ...['agents', 'chat', 'html', 'manual', 'messages', 'mind', 'settings', 'shelf', 'voice'].map((name) => `src/renderer/src/ui/${name}.ts`)],
    ignores: ['**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [oneProvider, { group: ['**/world/**'], message: 'This code must also work without the 3D town.' }] }] }
  }
)
