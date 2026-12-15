import { randomUUID } from 'node:crypto';

import { expect, type Page, test } from '@playwright/test';

async function guest(page: Page, name: string, url = '/') {
  await page.goto(url);
  if (url === '/') await page.getByRole('button', { name: /Começar grátis/ }).click();
  await page.getByLabel('Seu nome').fill(name);
  await page.getByRole('button', { name: 'Continuar como convidado' }).click();
}

async function sync(page: Page) {
  const syncButton = page.getByRole('button', { name: 'Sincronizar' });
  await syncButton.click();
  await expect(syncButton).toHaveText('Em dia', { timeout: 15000 });
}

async function add(page: Page, title: string, amount: string) {
  await page.getByRole('button', { name: 'Nova despesa' }).first().click();
  await page.getByLabel('Valor em reais').fill(amount);
  await page.getByLabel('Descrição').fill(title);
  await page.getByRole('button', { name: 'Salvar despesa' }).click();
  await expect(page.getByRole('button', { name: new RegExp(title) })).toHaveCount(1);
}

async function edit(page: Page, next: string) {
  await page.getByRole('button', { name: /Almoço/ }).click();
  await page.getByRole('button', { name: 'Editar despesa' }).click();
  await page.getByLabel('Descrição').fill(next);
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByRole('button', { name: new RegExp(next) })).toHaveCount(1);
}

test('convite individual, conciliação offline, conflito e isolamento de grupos', async ({
  page: a,
  browser,
  request,
  baseURL,
}) => {
  test.setTimeout(90000);
  const suffix = randomUUID().slice(0, 8);
  const group = 'Viagem ' + suffix;
  const friend = 'Convidado ' + suffix;
  await guest(a, 'Titular ' + suffix);
  await a.getByRole('button', { name: /Novo grupo/ }).click();
  await a.getByLabel('Nome do grupo').fill(group);
  await a.getByLabel('Outras pessoas').fill(friend);
  await a.getByRole('button', { name: 'Criar grupo' }).click();
  await expect(a.getByRole('heading', { name: group })).toBeVisible();
  await sync(a);

  await a.getByRole('button', { name: 'Convidar', exact: true }).click();
  await a.getByRole('button', { name: 'Convidar ' + friend }).click();
  await expect(a.getByAltText('QR Code de convite')).toBeVisible();
  const invite = await a.getByLabel('Link de convite').inputValue();
  await a.getByRole('button', { name: 'Fechar' }).click();
  const b = await browser.newPage({ baseURL: baseURL ?? 'http://localhost:4200' });
  try {
    await guest(b, friend, invite);
    const joined = b.waitForResponse((response) => response.url().endsWith('/api/join'));
    await b.getByRole('button', { name: 'Aceitar convite' }).click();
    const { id } = await (await joined).json();
    await expect(b.getByRole('heading', { name: group })).toBeVisible();

    const outsider = await request.post('/api/session', { data: { name: 'Externo ' + suffix } });
    expect(outsider.ok()).toBeTruthy();
    const headers = { Authorization: 'Bearer ' + (await outsider.json()).token };
    expect(await (await request.get('/api/groups', { headers })).json()).toEqual([]);
    expect((await request.get('/api/groups/' + id + '/history', { headers })).status()).toBe(404);
    const token = new URLSearchParams(new URL(invite).hash.slice(1)).get('convite');
    expect((await request.post('/api/join', { headers, data: { token } })).status()).toBe(404);

    // Load the lazy editor before disconnecting from the development server.
    await sync(a);
    await a.getByRole('button', { name: 'Nova despesa' }).first().click();
    await expect(a.getByLabel('Valor em reais')).toBeVisible();
    await a.getByRole('button', { name: 'Fechar' }).click();
    await a.context().setOffline(true);
    await expect(a.getByRole('button', { name: 'Sincronizar' })).toHaveText('Offline');
    await add(a, 'Transporte', '40,00');
    await add(b, 'Almoço', '20,00');
    await sync(b);
    await a.context().setOffline(false);
    await sync(a);
    await sync(b);
    for (const device of [a, b]) {
      await expect(device.getByRole('button', { name: /Transporte/ })).toHaveCount(1);
      await expect(device.getByRole('button', { name: /Almoço/ })).toHaveCount(1);
      await expect(device.getByText('Recebe R$ 10,00', { exact: true })).toBeVisible();
      await expect(device.getByText('Deve R$ 10,00', { exact: true })).toBeVisible();
    }

    await a.context().setOffline(true);
    await edit(a, 'Correção local');
    await edit(b, 'Correção remota');
    await sync(b);
    await a.context().setOffline(false);
    await expect(a.getByRole('alert')).toContainText('O mesmo registro mudou', { timeout: 15000 });
    await expect(a.getByRole('button', { name: /Correção local/ })).toHaveCount(1);
    a.once('dialog', (dialog) => dialog.accept());
    await a.getByRole('button', { name: /Descartar alterações locais/ }).click();
    await expect(a.getByRole('button', { name: /Correção remota/ })).toHaveCount(1);
    await expect(a.getByRole('button', { name: /Correção local/ })).toHaveCount(0);
    await sync(a);
  } finally {
    await b.close();
  }
});
