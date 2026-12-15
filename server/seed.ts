import { randomUUID } from 'node:crypto';

import { demo } from './demo';

async function seed() {
  const login = process.env['DEMO_LOGIN'],
    password = process.env['DEMO_PASSWORD'];
  if (!login || !password)
    throw new Error('Defina DEMO_LOGIN e DEMO_PASSWORD para uma nova conta local de demonstração.');
  const api = 'http://127.0.0.1:8787/api';
  const headers = { 'Content-Type': 'application/json' };
  const response = await fetch(api + '/account', {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: 'Demonstração', login, password }),
  });
  if (!response.ok)
    throw new Error('Falha ao criar a conta de demonstração (' + response.status + ').');
  const { userId, token } = await response.json();
  const group = demo(userId);
  const auth = { ...headers, Authorization: 'Bearer ' + token };
  const created = await fetch(api + '/groups/' + group.id, {
    method: 'PUT',
    headers: auth,
    body: JSON.stringify({ group, baseVersion: 0, operationId: randomUUID() }),
  });
  await fetch(api + '/session', { method: 'DELETE', headers: auth });
  if (!created.ok)
    throw new Error('Falha ao criar grupo de demonstração (' + created.status + ').');
  console.log('Conta de demonstração criada com uma viagem e cinco despesas.');
}
void seed();
