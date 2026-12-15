import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => n.target.join(' ') + ' :: ' + n.failureSummary).slice(0, 4),
  }));
  if (summary.length) console.log('A11Y', label, JSON.stringify(summary, null, 1));
  expect(summary, `Violações de acessibilidade em ${label}`).toEqual([]);
}

const PUBLIC_PATHS = [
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
];

test('páginas públicas não têm violações WCAG 2.2 AA (tema claro)', async ({ page }) => {
  test.setTimeout(120000);
  for (const path of PUBLIC_PATHS) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await scan(page, path);
  }
});

test('página inicial e calculadora sem violações no tema escuro', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const path of ['/', '/dividir-conta', '/dividir-conta-restaurante']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await scan(page, path + ' (escuro)');
  }
});

test('fluxos do app (dashboard, grupo, despesa e acerto) sem violações', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');
  await page.getByRole('button', { name: /Começar grátis/ }).click();
  await scan(page, 'modal de entrada');
  await page.getByLabel('Seu nome').fill('Acessível');
  await page.getByRole('button', { name: 'Continuar como convidado' }).click();
  await scan(page, 'início sem grupos');
  await page.getByRole('button', { name: 'Criar primeiro grupo' }).click();
  await page.getByLabel('Nome do grupo').fill('Grupo de teste');
  await page.getByLabel('Outras pessoas').fill('Beta, Gama');
  await page.getByRole('button', { name: 'Criar grupo' }).click();
  await page.getByRole('button', { name: 'Sincronizar' }).click();
  await expect(page.getByRole('button', { name: 'Sincronizar' })).toHaveText('Em dia', {
    timeout: 20000,
  });
  await scan(page, 'página do grupo');
  await page.getByRole('button', { name: 'Nova despesa' }).first().click();
  await page.getByLabel('Valor em reais').fill('90,00');
  await page.getByLabel('Descrição', { exact: true }).fill('Jantar');
  await scan(page, 'modal de nova despesa');
  await page.getByRole('button', { name: 'Salvar despesa' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Sincronizar' })).toHaveText('Em dia', {
    timeout: 20000,
  });
  await scan(page, 'grupo com despesa');
  await page.getByRole('button', { name: 'Acertar contas' }).click();
  await scan(page, 'modal de acerto');
  await page.getByRole('button', { name: 'Fechar' }).last().click();
  await page.getByRole('button', { name: 'Relatório' }).click();
  await scan(page, 'relatório do grupo');
});
