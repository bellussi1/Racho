import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import { expect, type Page, test } from '@playwright/test';

async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Começar grátis/ }).click();
  await expect(page.getByRole('button', { name: 'Criar primeiro grupo' })).toBeVisible();
}

async function add(page: Page, title: string, amount: string) {
  await page.getByRole('button', { name: 'Nova despesa' }).first().click();
  await page.getByLabel('Valor em reais').fill(amount);
  await page.getByLabel('Descrição', { exact: true }).fill(title);
  await page.getByRole('button', { name: 'Salvar despesa' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: new RegExp(title) })).toHaveCount(1);
}

test('dados locais persistem, funcionam offline e backup JSON leva o grupo a outro navegador', async ({
  page: a,
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  const suffix = randomUUID().slice(0, 8);
  const name = 'Viagem ' + suffix;
  await start(a);
  await a.getByRole('button', { name: 'Criar primeiro grupo' }).click();
  await a.getByLabel('Nome do grupo').fill(name);
  await a.getByLabel('Outras pessoas').fill('Beta');
  await a.getByRole('button', { name: 'Criar grupo' }).click();
  await expect(a.getByRole('heading', { name, exact: true })).toBeVisible();
  await add(a, 'Transporte', '40,00');

  // Recarregar mantém os dados no IndexedDB, sem login nem servidor.
  await a.reload();
  await expect(a.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(a.getByRole('button', { name: /Transporte/ })).toHaveCount(1);

  // Carrega o chunk do editor antes de ficar offline e adiciona uma despesa offline.
  await a.getByRole('button', { name: 'Nova despesa' }).first().click();
  await expect(a.getByLabel('Valor em reais')).toBeVisible();
  await a.getByRole('button', { name: 'Fechar' }).click();
  await a.context().setOffline(true);
  await add(a, 'Almoço', '20,00');
  await a.context().setOffline(false);
  await expect(a.getByText('Recebe R$ 30,00', { exact: true })).toBeVisible();
  await expect(a.getByText('Deve R$ 30,00', { exact: true })).toBeVisible();

  // Exporta o backup JSON pelo Perfil.
  await a.getByRole('button', { name: 'Perfil', exact: true }).click();
  const downloadPromise = a.waitForEvent('download');
  await a.getByRole('button', { name: 'Exportar backup JSON' }).click();
  const download = await downloadPromise;
  const backup = await readFile(await download.path(), 'utf8');
  const parsed = JSON.parse(backup) as { name: string; expenses: unknown[] }[];
  expect(parsed).toHaveLength(1);
  expect(parsed[0]?.name).toBe(name);
  expect(parsed[0]?.expenses).toHaveLength(2);

  // Outro navegador começa vazio e recebe o grupo via importação do backup.
  const b = await browser.newPage({ baseURL: baseURL ?? 'http://localhost:4200' });
  try {
    await start(b);
    await b.getByRole('button', { name: 'Perfil', exact: true }).click();
    await b.getByLabel('Escolher backup JSON').setInputFiles({
      name: 'racho.json',
      mimeType: 'application/json',
      buffer: Buffer.from(backup),
    });
    await expect(b.getByRole('status')).toContainText('1 grupo importado');
    await b.getByRole('button', { name: 'Grupos', exact: true }).click();
    await b.getByRole('button', { name: new RegExp(name) }).click();
    await expect(b.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(b.getByRole('button', { name: /Transporte/ })).toHaveCount(1);
    await expect(b.getByRole('button', { name: /Almoço/ })).toHaveCount(1);
    await expect(b.getByText('Deve R$ 30,00', { exact: true })).toBeVisible();

    // O grupo importado continua editável no perfil local (dono = usuário local).
    await b.getByRole('button', { name: 'Gerenciar' }).click();
    await expect(b.getByRole('dialog')).toBeVisible();
    await expect(b.getByRole('heading', { name: 'Gerenciar grupo' })).toBeVisible();
  } finally {
    await b.close();
  }
});

test('apagar dados do dispositivo remove grupos e volta para a página inicial', async ({
  page,
}) => {
  await start(page);
  await page.getByRole('button', { name: 'Criar primeiro grupo' }).click();
  await page.getByLabel('Nome do grupo').fill('Grupo temporário');
  await page.getByLabel('Outras pessoas').fill('Beta');
  await page.getByRole('button', { name: 'Criar grupo' }).click();
  await expect(page.getByRole('heading', { name: 'Grupo temporário' })).toBeVisible();
  await page.getByRole('button', { name: 'Perfil', exact: true }).click();
  await page.getByRole('button', { name: 'Apagar dados deste dispositivo' }).click();
  await page.getByRole('button', { name: 'Apagar tudo deste dispositivo' }).click();
  await expect(page.getByRole('button', { name: /Começar grátis/ })).toBeVisible();
  await page.getByRole('button', { name: /Começar grátis/ }).click();
  await expect(page.getByRole('button', { name: 'Criar primeiro grupo' })).toBeVisible();
});
