// Pós-build: tira chunks lazy (calculadoras, modais, conteúdo, QR etc.) do precache
// inicial do service worker. Usa o stats.json do Angular para descobrir os chunks
// alcançáveis estaticamente a partir de main.ts e mantém só esses no grupo "app".
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const statsPath = resolve(root, 'dist/racho/stats.json');
const ngswPath = resolve(root, 'dist/racho/browser/ngsw.json');

const stats = JSON.parse(readFileSync(statsPath, 'utf8'));
const outputs = stats.outputs ?? {};
const mainFile = Object.keys(outputs).find((file) => file.startsWith('main-'));

const initial = new Set();
if (mainFile) {
  const pending = [mainFile];
  while (pending.length) {
    const file = pending.pop();
    if (!file || initial.has(file)) continue;
    initial.add(file);
    const output = outputs[file];
    if (!output) continue;
    for (const entry of output.imports ?? []) {
      if (entry.kind === 'import-statement' && outputs[entry.path]) pending.push(entry.path);
    }
  }
}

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
  if (url.endsWith('.js') && !initial.has(file)) lazy.push(url);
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
  `service worker: ${kept.length} URLs no precache inicial, ${lazy.length} chunks lazy sob demanda`,
);
