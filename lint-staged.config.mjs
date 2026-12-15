/** Verificações rápidas apenas nos arquivos staged. */
export default {
  '*.{ts,html,js,mjs,cjs}': ['eslint --fix --max-warnings=0 --no-warn-ignored', 'prettier --write'],
  '*.{scss,css,json,md,yml,yaml}': ['prettier --write'],
};
