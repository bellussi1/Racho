// Teste automatizado de rotas + PWA no build de produção (preview + API local).
// Pré-requisito: `pnpm build` (usa dist/racho/browser). Uso: pnpm test:pwa
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { chromium } from '@playwright/test';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist/racho/browser/index.html');
if (!existsSync(dist)) {
  console.error('Build ausente. Rode `pnpm build` antes de `pnpm test:pwa`.');
  process.exit(1);
}
const dataDir = mkdtempSync(join(tmpdir(), 'racho-pwa-'));
const api = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server/index.ts'], {
  cwd: root,
  env: { ...process.env, RACHO_DATA_DIR: dataDir },
  stdio: 'ignore',
});
const preview = spawn(process.execPath, ['scripts/preview.mjs'], {
  cwd: root,
  stdio: 'ignore',
});

async function waitFor(url) {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 401) return;
    } catch {
      // ainda subindo
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }
  throw new Error('Timeout aguardando ' + url);
}

let browser;
try {
  await waitFor('http://127.0.0.1:8787/api/groups');
  await waitFor('http://127.0.0.1:4300/');
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('http://127.0.0.1:4300/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Começar grátis/ }).click();
  await page.getByLabel('Seu nome').fill('PWA Teste');
  await page.getByRole('button', { name: 'Continuar como convidado' }).click();
  await page.getByRole('button', { name: 'Criar primeiro grupo' }).click();
  await page.getByLabel('Nome do grupo').fill('Grupo PWA');
  await page.getByLabel('Outras pessoas').fill('Bia');
  await page.getByRole('button', { name: 'Criar grupo' }).click();
  await page.getByRole('heading', { name: 'Grupo PWA', exact: true }).waitFor();
  const groupUrl = new URL(page.url()).pathname;
  await page.getByRole('button', { name: 'Sincronizar' }).click();
  await page
    .getByRole('button', { name: 'Sincronizar' })
    .getByText('Em dia')
    .waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Nova despesa' }).first().click();
  await page.getByLabel('Valor em reais').fill('50,00');
  await page.getByLabel('Descrição', { exact: true }).fill('Jantar PWA');
  await page.getByRole('button', { name: 'Salvar despesa' }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });

  // Navegação por rotas, histórico/voltar, reload e deep link.
  const nav = page.locator('nav');
  await nav.getByRole('button', { name: 'Início', exact: true }).click();
  await page.waitForURL('http://127.0.0.1:4300/');
  await nav.getByRole('button', { name: 'Grupos', exact: true }).click();
  await page.waitForURL('http://127.0.0.1:4300/groups');
  await page.getByRole('button', { name: /Grupo PWA/ }).click();
  await page.waitForURL('http://127.0.0.1:4300' + groupUrl);
  await page.goBack();
  await page.waitForURL('http://127.0.0.1:4300/groups');
  await nav.getByRole('button', { name: 'Perfil', exact: true }).click();
  await page.waitForURL('http://127.0.0.1:4300/profile');
  await page.reload({ waitUntil: 'networkidle' });
  if (!(await page.locator('app-profile-page').getByText('PWA Teste').isVisible()))
    throw new Error('Reload em /profile perdeu a sessão/rota');
  await page.goto('http://127.0.0.1:4300' + groupUrl, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Grupo PWA', exact: true }).waitFor();

  // Instalação/ativação do SW + reload offline em rota essencial nunca recarregada offline.
  const sw = await page.evaluate(async () => {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolveWait) => setTimeout(() => resolveWait(null), 8000)),
    ]);
    return reg
      ? { ready: true, controlled: Boolean(navigator.serviceWorker.controller) }
      : { ready: false };
  });
  if (!sw.ready) throw new Error('Service worker não ficou pronto');
  if (!sw.controlled) {
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
  }
  const lazyBefore = await page.evaluate(async () => {
    const keys = await window.caches.keys();
    const lazyKey = keys.find((key) => key.includes(':lazy-code:cache'));
    if (!lazyKey) return 0;
    return (await (await window.caches.open(lazyKey)).keys()).length;
  });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
  await page.waitForTimeout(1200);
  await page.getByRole('heading', { name: 'Grupo PWA', exact: true }).waitFor({ timeout: 8000 });
  if (!(await page.getByText('Jantar PWA').isVisible()))
    throw new Error('Despesa não apareceu offline');
  await page.getByRole('button', { name: 'Nova despesa' }).first().click();
  await page.getByLabel('Valor em reais').waitFor({ timeout: 5000 });
  await context.setOffline(false);

  // Rota pública secundária fica em cache sob demanda, não no precache inicial.
  await page.goto('http://127.0.0.1:4300/dividir-conta', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const lazyAfter = await page.evaluate(async () => {
    const keys = await window.caches.keys();
    const lazyKey = keys.find((key) => key.includes(':lazy-code:cache'));
    if (!lazyKey) return 0;
    return (await (await window.caches.open(lazyKey)).keys()).length;
  });
  if (lazyBefore !== 0) throw new Error('Chunk público entrou no precache inicial');
  if (lazyAfter === 0) throw new Error('Chunk público não foi cacheado sob demanda');
  if (errors.length) throw new Error('Erros de console: ' + errors.join(' | '));
  console.log(
    JSON.stringify({
      ok: true,
      routes: 'dashboard/groups/group/profile/deep-link/back',
      offline: 'group-page + expense modal',
      lazyBefore,
      lazyAfter,
    }),
  );
} finally {
  await browser?.close();
  api.kill();
  preview.kill();
  await new Promise((resolveWait) => setTimeout(resolveWait, 300));
  rmSync(dataDir, { recursive: true, force: true });
}
