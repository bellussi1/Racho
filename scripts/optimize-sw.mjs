// Pós-build: tira do precache inicial apenas chunks de rotas públicas secundárias
// (calculadoras e conteúdo) que podem ser baixados sob demanda. Rotas e recursos
// essenciais do app (dashboard, grupos, atividade, perfil, modais, relatórios,
// import/export, QR/Pix) continuam disponíveis offline mesmo se nunca abertos.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const statsPath = resolve(root, 'dist/racho/stats.json');
const ngswPath = resolve(root, 'dist/racho/browser/ngsw.json');

const stats = JSON.parse(readFileSync(statsPath, 'utf8'));
const outputs = stats.outputs ?? {};
const mainFile = Object.keys(outputs).find((file) => file.startsWith('main-'));

function reachable(roots, includeDynamic) {
  const seen = new Set();
  const pending = [...roots];
  while (pending.length) {
    const file = pending.pop();
    if (!file || seen.has(file)) continue;
    seen.add(file);
    const output = outputs[file];
    if (!output) continue;
    for (const entry of output.imports ?? []) {
      const isDynamic = entry.kind === 'dynamic-import';
      if (!isDynamic || includeDynamic) {
        if (outputs[entry.path]) pending.push(entry.path);
      }
    }
  }
  return seen;
}

const initial = mainFile ? reachable([mainFile], false) : new Set();
const essentialRoots = Object.entries(outputs)
  .filter(([, output]) => {
    const entry = output.entryPoint ?? '';
    if (entry === 'src/main.ts') return false;
    if (entry.startsWith('src/app/features/calculators/')) return false;
    if (entry.startsWith('src/app/features/content/')) return false;
    return entry.startsWith('src/app/') || entry.includes('/qrcode/');
  })
  .map(([file]) => file);
const essential = reachable(essentialRoots, true);
const prefetch = new Set([...initial, ...essential]);

const ngsw = JSON.parse(readFileSync(ngswPath, 'utf8'));
// Com output estático o builder grava index.csr.html; usamos o index.html pré-renderizado
// (que está no precache) para a navegação offline funcionar.
ngsw.index = '/index.html';
const app = ngsw.assetGroups?.find((group) => group.name === 'app');
if (!app) throw new Error('ngsw.json sem assetGroup "app"');

const kept = [];
const lazy = [];
for (const url of app.urls ?? []) {
  const file = url.replace(/^\//, '');
  if (url.endsWith('.js') && outputs[file] && !prefetch.has(file)) lazy.push(url);
  else kept.push(url);
}
app.urls = kept;
ngsw.assetGroups = ngsw.assetGroups.filter((group) => group.name !== 'lazy-code');
if (lazy.length) {
  ngsw.assetGroups.push({
    name: 'lazy-code',
    installMode: 'lazy',
    updateMode: 'lazy',
    cacheQueryOptions: app.cacheQueryOptions,
    urls: lazy.sort(),
    patterns: [],
  });
}
writeFileSync(ngswPath, JSON.stringify(ngsw, null, 2) + '\n', 'utf8');
console.log(
  `service worker: ${kept.length} URLs no precache inicial (essenciais offline), ${lazy.length} chunks públicos lazy sob demanda`,
);
