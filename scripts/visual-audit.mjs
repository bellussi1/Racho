// Auditoria visual: captura screenshots das páginas públicas e do app autenticado.
// Requer dev server em http://localhost:4200 e API em http://127.0.0.1:8787.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const base = process.env['AUDIT_BASE_URL'] ?? 'http://localhost:4200';
const out = 'screenshots';
await mkdir(out, { recursive: true });

const browser = await chromium.launch();
try {
  async function publicShot(name, path, viewport, options = {}) {
    const context = await browser.newContext({
      viewport,
      colorScheme: options.dark ? 'dark' : 'light',
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(base + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: options.fullPage ?? false });
    // Detecta rolagem horizontal acidental.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 1) console.log(`OVERFLOW X ${name}: ${overflow}px`);
    await context.close();
  }

  const mobile = { width: 390, height: 844 };
  const desktop = { width: 1440, height: 900 };
  const small = { width: 320, height: 568 };

  await publicShot('home-390', '/', mobile, { fullPage: true });
  await publicShot('home-1440', '/', desktop, { fullPage: true });
  await publicShot('home-dark-390', '/', mobile, { dark: true, fullPage: true });
  await publicShot('home-320', '/', small, { fullPage: true });
  await publicShot('dividir-conta-390', '/dividir-conta', mobile, { fullPage: true });
  await publicShot('dividir-conta-1440', '/dividir-conta', desktop, { fullPage: true });
  await publicShot('dividir-conta-dark-1440', '/dividir-conta', desktop, { dark: true });
  await publicShot('dividir-conta-320', '/dividir-conta', small);
  await publicShot('restaurante-390', '/dividir-conta-restaurante', mobile, { fullPage: true });
  await publicShot('restaurante-1440', '/dividir-conta-restaurante', desktop);
  await publicShot('churrasco-390', '/calculadora-de-churrasco', mobile, { fullPage: true });
  await publicShot('aluguel-1440', '/dividir-aluguel', desktop);
  await publicShot('viagem-390', '/dividir-viagem', mobile, { fullPage: true });
  await publicShot('ajuda-390', '/ajuda', mobile, { fullPage: true });
  await publicShot('splitwise-1440', '/alternativa-splitwise', desktop);

  // Fluxo autenticado
  const context = await browser.newContext({ viewport: mobile, colorScheme: 'light' });
  const page = await context.newPage();
  const suffix = randomUUID().slice(0, 5);
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Começar grátis/ }).click();
  await page.screenshot({ path: `${out}/app-login-390.png` });
  await page.getByLabel('Seu nome').fill('Enzo');
  await page.getByRole('button', { name: 'Continuar como convidado' }).click();
  await page.getByRole('button', { name: 'Criar primeiro grupo' }).click();
  await page.getByLabel('Nome do grupo').fill('Fim de semana em Paraty');
  await page.getByLabel('Tipo').selectOption({ label: 'Viagem' });
  await page.getByLabel('Outras pessoas').fill('Lia, Caio');
  await page.getByRole('button', { name: 'Criar grupo' }).click();
  await page.getByRole('button', { name: 'Sincronizar' }).click();
  await page.waitForTimeout(400);
  const addExpense = async (amount, title) => {
    await page.getByRole('button', { name: 'Nova despesa' }).first().click();
    await page.getByLabel('Valor em reais').fill(amount);
    await page.getByLabel('Descrição', { exact: true }).fill(title);
    await page.getByRole('button', { name: 'Salvar despesa' }).click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.waitForTimeout(250);
  };
  await addExpense('180,00', 'Pousada');
  await addExpense('96,50', 'Almoço no centro');
  await page.screenshot({ path: `${out}/app-grupo-390.png`, fullPage: true });

  await page.getByRole('button', { name: 'Nova despesa' }).first().click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/app-despesa-390.png` });
  await page.getByRole('button', { name: 'Fechar' }).click();

  await page.getByRole('button', { name: 'Acertar contas' }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/app-acertos-390.png` });
  await page.getByRole('button', { name: 'Fechar' }).last().click();

  await page.getByRole('button', { name: /Início/ }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/app-inicio-390.png`, fullPage: true });

  await page.setViewportSize(desktop);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/app-inicio-1440.png`, fullPage: true });

  await page.evaluate(() => {
    localStorage.setItem('theme', 'dark');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/app-inicio-dark-1440.png`, fullPage: true });
  await page.setViewportSize(mobile);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/app-inicio-dark-390.png`, fullPage: true });

  await context.close();
  console.log('Screenshots salvos em screenshots/.');
} finally {
  await browser.close();
}
