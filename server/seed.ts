import { randomUUID } from 'node:crypto';

import { demo } from './demo';

async function seed() {
  const api = 'http://127.0.0.1:8787/api';
  const headers = { 'Content-Type': 'application/json' };
  const name = process.env['DEMO_NAME'] ?? 'Demonstração';
  const response = await fetch(api + '/session', {
    method: 'POST',
    headers,
    body: JSON.stringify({ name }),
  });
  if (!response.ok)
    throw new Error('Falha ao criar a sessão de demonstração (' + response.status + ').');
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
  console.log('Sessão de demonstração criada com uma viagem e cinco despesas.');
}
void seed();
