import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import { expect, type Page, test } from '@playwright/test';

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function choose(page: Page, label: string, option: string) {
  await page.getByLabel(label).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function synced(page: Page) {
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('button.sync')).toHaveText('Em dia', { timeout: 20000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
}

async function createGroup(page: Page, type = 'Amigos') {
  const id = randomUUID().slice(0, 8);
  await page.goto('/');
  await button(page, 'Começar grátis').click();
  await page.getByLabel('Seu nome').fill('Teste ' + id);
  await button(page, 'Continuar como convidado').click();
  await button(page, 'Criar primeiro grupo').click();
  await page.getByLabel('Nome do grupo').fill('Grupo ' + id);
  await choose(page, 'Tipo', type);
  await page.getByLabel('Outras pessoas').fill('Beta');
  await button(page, 'Criar grupo').click();
  await expect(page.getByRole('heading', { name: 'Grupo ' + id })).toBeVisible();
  await synced(page);
}

async function addExpense(page: Page) {
  await button(page, 'Nova despesa').first().click();
  await page.getByLabel('Valor em reais').fill('60,00');
  await page.getByLabel('Descrição', { exact: true }).fill('Passeio');
  await button(page, 'Salvar despesa').click();
  await synced(page);
  await expect(page.getByText('Deve R$ 30,00', { exact: true })).toBeVisible();
}

test('corrige, anula, audita e restaura uma despesa', async ({ page }) => {
  await createGroup(page);
  await addExpense(page);
  await page.getByRole('button', { name: /Passeio/ }).click();
  await button(page, 'Editar despesa').click();
  await choose(page, 'Como dividir?', 'Valores exatos');
  await page.getByLabel(/Teste .* · Valor/).fill('20');
  await page.getByLabel('Beta · Valor').fill('40');
  await button(page, 'Salvar alterações').click();
  await synced(page);
  await expect(page.getByText('Deve R$ 40,00', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Passeio/ }).click();
  await button(page, 'Anular despesa').click();
  await synced(page);
  await expect(page.getByText('Nenhum saldo pendente.')).toBeVisible();
  await button(page, 'Histórico').click();
  const history = page.getByRole('dialog');
  await expect(history.locator('summary')).toHaveCount(4);
  await history.locator('summary').filter({ hasText: 'Versão 4' }).click();
  await expect(history.getByText(/Passeio.*Anulada/)).toBeVisible();
  await button(page, 'Fechar').click();
  await page.getByRole('button', { name: /Passeio/ }).click();
  await button(page, 'Restaurar despesa').click();
  await synced(page);
  await expect(page.getByText('Deve R$ 40,00', { exact: true })).toBeVisible();
});

test('Pix parcial só reduz a dívida depois da confirmação', async ({ page }) => {
  await createGroup(page);
  await addExpense(page);
  await button(page, 'Acertar contas').click();
  await page.getByLabel('Valor do acerto').fill('12,50');
  await page.getByText(/Gerar Pix para/).click();
  await page.getByLabel(/Chave Pix de/).fill('teste@example.invalid');
  await page.getByLabel('Cidade do recebedor').fill('Recife');
  await button(page, 'Gerar QR Code').click();
  await expect(page.getByLabel('Pix Copia e Cola')).toHaveValue(
    /^000201.*br\.gov\.bcb\.pix.*540512\.50.*6304[A-F0-9]{4}$/,
  );
  await expect(page.getByAltText('QR Code Pix do acerto')).toBeVisible();
  await button(page, 'Registrar pagamento').click();
  await synced(page);
  await expect(page.getByText('A confirmar · R$ 12,50')).toBeVisible();
  await expect(page.getByText('Deve R$ 30,00', { exact: true })).toBeVisible();
  await button(page, 'Acertar contas').click();
  await button(page, 'Confirmar recebimento').click();
  await synced(page);
  await expect(page.getByText('Deve R$ 17,50', { exact: true })).toBeVisible();
});

test('divide comanda, recusa duplicata e exporta dados do grupo', async ({ page }) => {
  await createGroup(page, 'Restaurante');
  await button(page, 'Nova despesa').first().click();
  await page.getByLabel('Descrição', { exact: true }).fill('Comanda');
  await page.getByLabel('Nome do item 1').fill('Suco');
  await page.getByLabel('Quantidade').fill('2');
  await page.getByLabel('Preço unitário').fill('10');
  await page.getByLabel('Taxas e gorjeta').fill('2');
  await expect(page.getByText('Total da comanda')).toContainText('R$ 22,00');
  await button(page, 'Salvar despesa').click();
  await synced(page);
  await expect(page.getByText('Deve R$ 11,00', { exact: true })).toBeVisible();
  await button(page, 'Importar e exportar').click();
  const line = '20/05/2026;Café;Beta;4,00';
  await page.getByLabel('Escolher arquivo CSV').setInputFiles({
    name: 'teste.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(['Data;Descrição;Pagador;Valor', line, line].join('\n')),
  });
  await expect(page.getByText(/Possível duplicata/)).toBeVisible();
  await page.getByLabel(/Confirmo a divisão igual/).check();
  await button(page, 'Importar 1 despesas válidas').click();
  await synced(page);
  await expect(page.getByText('Deve R$ 9,00', { exact: true })).toBeVisible();
  await button(page, 'Importar e exportar').click();
  for (const format of ['CSV', 'JSON']) {
    const download = page.waitForEvent('download');
    await button(page, 'Baixar ' + format).click();
    const content = await readFile(await (await download).path(), 'utf8');
    expect(content).toContain('Comanda');
    expect(content).toContain('Café');
    if (format === 'JSON') expect(JSON.parse(content).expenses).toHaveLength(2);
  }
});
