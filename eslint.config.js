import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['maplibre/', 'sortie/', 'donnees/', 'src/batiments.js'] },
  js.configs.recommended,
  { rules: { 'no-empty': ['error', { allowEmptyCatch: true }], 'no-unused-vars': ['error', { ignoreRestSiblings: true }] } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } },
  { files: ['src/**/*.js'], languageOptions: { globals: { ...globals.browser } } },
  { files: ['hors-ligne.js'], languageOptions: { globals: { ...globals.serviceworker } } },
  { files: ['serveur/**/*.js', 'tests/**/*.js', 'outils/**/*.{mjs,cjs}', 'eslint.config.js'], languageOptions: { globals: { ...globals.node, ...globals.nodeBuiltin } } },
  { files: ['outils/parcours.cjs'], languageOptions: { globals: { navigator: 'readonly', window: 'readonly' } } },
];
