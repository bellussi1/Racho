import { randomUUID } from 'node:crypto';

import { expect, type Page, test } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const result = (page: Page) => page.locator('.calc-result');

async function noConsoleErrors(page: Page, action: () => Promise<void>) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await action();
  expect(errors).toEqual([]);
}

async function continueAsGuest(page: Page, name: string) {
  await page.getByLabel('Seu nome').fill(name);
  await button(page, 'Continuar como convidado').click();
  await expect(page.getByLabel('Nome do grupo')).toBeVisible();
}

async function becomeGuestAndCreateGroup(page: Page, name: string) {
  await continueAsGuest(page, name);
  await button(page, 'Criar grupo').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('button.sync')).toHaveText('Em dia', { timeout: 20000 });
}

test('dividir conta: centavos determinísticos e conversão em grupo real', async ({ page }) => {
  await page.goto('/dividir-conta');
  await expect(page).toHaveTitle(/Dividir conta entre amigos/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dividir conta entre amigos');
  await page.getByLabel('Valor total da conta (R$)').fill('100,00');
  await page.getByLabel('Número de pessoas').fill('3');
  await expect(result(page)).toContainText('R$ 33,34');
  await expect(result(page)).toContainText('2 pessoas pagam R$ 33,33');
  await result(page)
    .getByRole('button', { name: /Criar grupo no Rachô/ })
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await becomeGuestAndCreateGroup(page, 'Calculadora ' + randomUUID().slice(0, 6));
  await expect(page.getByLabel('Outras pessoas')).toHaveCount(0);
  await expect(page.getByText('Recebe R$ 66,66', { exact: true })).toBeVisible();
  await expect(page.getByText('Conta compartilhada')).toBeVisible();
});

test('landing: cálculo com sobra mantém cada parte do rateio inteira', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const more = button(page, 'Mais pessoas');
  await more.click();
  await more.click();
  await more.click();
  const parts = page.locator('#calcular .long span');
  await expect(parts).toHaveText(['3 × R$ 25,72', 'e 4 × R$ 25,71']);
  expect(
    await parts.evaluateAll((items) => items.every((item) => item.getClientRects().length === 1)),
  ).toBe(true);
});

test('landing: menu de calculadoras do header abre e navega', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Calculadoras grátis' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const menu = page.locator('#tools-menu');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link')).toHaveCount(8);
  await expect(menu.getByRole('link', { name: /Igual, com centavos certos/ })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Dividir viagem' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();

  await toggle.click();
  await menu.getByRole('link', { name: 'Calculadora de churrasco' }).click();
  await expect(page).toHaveURL(/\/calculadora-de-churrasco$/);
});

test('landing: menu mobile abre, fecha e navega pelo teclado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.locator('.menu-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#landing-menu')).toBeVisible();
  await expect(
    page.locator('#landing-menu').getByRole('link', { name: 'Calculadora de churrasco' }),
  ).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();

  await toggle.click();
  await page.mouse.click(5, 760);
  await expect(page.locator('#landing-menu')).toHaveCount(0);

  await toggle.click();
  await page.locator('#landing-menu').getByRole('link', { name: 'Dividir viagem' }).click();
  await expect(page.locator('#landing-menu')).toHaveCount(0);
  await expect(page).toHaveURL(/\/dividir-viagem$/);
});

test('login Google aparece no modal quando o provedor está configurado', async ({ page }) => {
  await page.route('**/api/auth/config', (route) => route.fulfill({ json: { google: true } }));
  await page.goto('/');
  await page.getByRole('button', { name: /Começar grátis/ }).click();
  await expect(page.getByRole('button', { name: 'Continuar com Google' })).toBeVisible();
  await expect(page.getByLabel('Seu nome')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar como convidado' })).toBeVisible();
});

test('retorno de auth com erro limpa a URL e mostra o aviso no modal', async ({ page }) => {
  await page.goto('/?auth_error=google_cancelled');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Entrada com Google cancelada.');
  await expect.poll(() => new URL(page.url()).search).toBe('');
});

test('retorno de auth troca o código por sessão e abre o app', async ({ page }) => {
  await page.route('**/api/auth/exchange', (route) =>
    route.fulfill({
      json: {
        token: 'b'.repeat(43),
        userId: randomUUID(),
        name: 'Ana Google',
        provider: 'google',
        email: 'ana@example.com',
      },
    }),
  );
  await page.route('**/api/groups', (route) => route.fulfill({ json: [] }));
  await page.goto('/?auth_code=' + 'a'.repeat(43));
  await expect(page.getByRole('heading', { name: 'Olá, Ana!' })).toBeVisible();
  await expect.poll(() => new URL(page.url()).search).toBe('');
});

test('conta de restaurante: consumo individual, taxa de 10% e grupo', async ({ page }) => {
  await page.goto('/dividir-conta-restaurante');
  await expect(page).toHaveTitle(/restaurante/);
  const cards = page.locator('.item-card');
  await cards.nth(0).getByLabel('Preço unitário (R$)').fill('60,00');
  await cards.nth(0).getByLabel('Nome do item (opcional)').fill('Pizza');
  await button(page, 'Adicionar item').click();
  await cards.nth(1).getByLabel('Preço unitário (R$)').fill('12,00');
  await cards.nth(1).getByLabel('Nome do item (opcional)').fill('Refri');
  await cards.nth(1).getByRole('button', { name: 'Pessoa 2' }).click();
  await cards.nth(1).getByRole('button', { name: 'Pessoa 3' }).click();
  // 72,00 + 10% = 79,20; consumo Você 32, Pessoa 2 20, Pessoa 3 20; taxa proporcional 3,20 / 2,00 / 2,00.
  await expect(result(page)).toContainText('R$ 79,20');
  await expect(result(page)).toContainText('R$ 35,20');
  await expect(result(page)).toContainText('R$ 22,00');
  await result(page)
    .getByRole('button', { name: /Criar grupo no Rachô/ })
    .click();
  await continueAsGuest(page, 'Restaurante ' + randomUUID().slice(0, 6));
  await expect(page.getByLabel('Outras pessoas')).toHaveValue('Pessoa 2, Pessoa 3');
  await button(page, 'Criar grupo').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('button.sync')).toHaveText('Em dia', { timeout: 20000 });
  await expect(page.getByText('Deve R$ 22,00', { exact: true })).toHaveCount(2);
  await expect(page.getByText('Recebe R$ 44,00', { exact: true })).toBeVisible();
});

test('calculadora de churrasco: lista de compras e custo por pessoa', async ({ page }) => {
  await page.goto('/calculadora-de-churrasco');
  await expect(result(page)).toContainText('R$ 54,96');
  await expect(result(page)).toContainText('4 kg');
  await expect(result(page)).toContainText('R$ 549,60');
  await page.getByLabel('Pessoas').fill('12');
  await expect(result(page)).toContainText('4,8 kg');
  await result(page)
    .getByRole('button', { name: /Criar grupo no Rachô/ })
    .click();
  await continueAsGuest(page, 'Churras ' + randomUUID().slice(0, 6));
  await expect(page.getByLabel('Nome do grupo')).toHaveValue('Churrasco');
  await expect(page.getByLabel('Tipo')).toContainText('Churrasco');
  await expect(page.getByLabel('Outras pessoas')).toHaveValue(/Pessoa 12/);
});

test('dividir aluguel: proporcional à renda e partes iguais', async ({ page }) => {
  await page.goto('/dividir-aluguel');
  await expect(result(page)).toContainText('Falta pouco');
  await page.getByLabel('Renda mensal (R$)').nth(0).fill('5000');
  await page.getByLabel('Renda mensal (R$)').nth(1).fill('3000');
  await expect(result(page)).toContainText('R$ 1.812,50');
  await expect(result(page)).toContainText('R$ 1.087,50');
  await button(page, 'Partes iguais').click();
  await expect(result(page)).toContainText('R$ 1.450,00');
  await expect(result(page)).not.toContainText('R$ 1.812,50');
});

test('dividir viagem: orçamento por pessoa e por dia', async ({ page }) => {
  await page.goto('/dividir-viagem');
  await expect(result(page)).toContainText('R$ 2.030,00');
  await expect(result(page)).toContainText('R$ 290,00');
  await expect(result(page)).toContainText('R$ 8.120,00');
  await page.getByLabel('Dias de viagem').fill('10');
  await expect(result(page)).toContainText('R$ 3.600,00');
});

test('páginas de conteúdo e SEO básico por rota', async ({ page }) => {
  const pages: [string, RegExp, RegExp][] = [
    ['/alternativa-splitwise', /Alternativa ao Splitwise/, /jeito brasileiro/],
    ['/ajuda', /Ajuda/, /Como usar o Rachô/],
    ['/privacidade', /privacidade/i, /Privacidade no Rachô/],
    ['/termos', /Termos de uso/, /Termos de uso do Rachô/],
    ['/dividir-gastos-casal', /casal/i, /Dividir gastos do casal/],
    ['/dividir-gastos-republica', /república/i, /Dividir gastos da república/],
    ['/dividir-conta-por-item', /por item/i, /Dividir conta por item/],
  ];
  for (const [path, title, heading] of pages) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://racho.bellussi.dev' + path,
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://racho.bellussi.dev' + path,
    );
  }
});

test('cards sociais, llms.txt, robots e sitemap estão coerentes', async ({ page, request }) => {
  await page.goto('/dividir-conta');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://racho.bellussi.dev/og-calculadoras.png',
  );
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
  await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    'content',
    'https://racho.bellussi.dev/og-calculadoras.png',
  );
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBeTruthy();
  const robotsText = await robots.text();
  expect(robotsText).toContain('GPTBot');
  expect(robotsText).toContain('Disallow: /groups');
  const llms = await request.get('/llms.txt');
  expect(llms.ok()).toBeTruthy();
  expect(await llms.text()).toContain('https://racho.bellussi.dev/dividir-conta');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const sitemapText = await sitemap.text();
  expect(sitemapText).toContain('https://racho.bellussi.dev/dividir-viagem');
  expect(sitemapText).toContain('og-viagem.png');
  await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
  const faviconResponse = await request.get('/favicon.ico');
  expect(faviconResponse.ok()).toBeTruthy();
  const favicon = await faviconResponse.body();
  expect(favicon.subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
  const count = favicon.readUInt16LE(4);
  const sizes = Array.from({ length: count }, (_, index) => favicon[6 + index * 16] || 256);
  expect(sizes).toEqual(expect.arrayContaining([16, 32, 48]));
});

test('rota desconhecida volta para a página inicial', async ({ page }) => {
  await page.goto('/rota-que-nao-existe');
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Mais rolê');
});

test('navegação pública não gera erros de console', async ({ page }) => {
  await noConsoleErrors(page, async () => {
    for (const path of [
      '/',
      '/dividir-conta',
      '/dividir-conta-restaurante',
      '/dividir-conta-por-item',
      '/calculadora-de-churrasco',
      '/dividir-aluguel',
      '/dividir-gastos-casal',
      '/dividir-gastos-republica',
      '/dividir-viagem',
      '/alternativa-splitwise',
      '/ajuda',
      '/privacidade',
      '/termos',
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
  });
});
