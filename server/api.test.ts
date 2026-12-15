import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as uuid } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempDisposable } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { AddressInfo } from 'node:net';
import { createApi } from './api';
import { demo } from './demo';
import type { Group } from '../src/model';

test('Contas, isolamento, snapshots, concorrência e acertos', async (t) => {
  const { server, db } = await createApi();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await db.close();
  });
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/';
  async function api(
    path: string,
    token = '',
    data?: unknown,
    status = 200,
    method = data ? 'POST' : 'GET',
  ) {
    const res = await fetch(url + path, {
      method,
      body: JSON.stringify(data),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    });
    const obj = await res.json();
    if (status === 0) return res.status;
    assert.equal(res.status, status, path + ' ' + (obj.error ?? ''));
    return obj;
  }
  const creds = { login: 'alice', password: uuid() };
  const alice = await api('account', '', { name: 'Ana', ...creds });
  const a = alice.token;
  await api('login', '', { ...creds, password: uuid() }, 401);
  assert.equal((await api('login', '', creds)).userId, alice.userId);
  const guest = await api('session', '', { name: 'Bia' });
  const b = (await api('account', guest.token, { login: 'bia', password: uuid() }, 200, 'PUT'))
    .token;
  await api('groups', guest.token, undefined, 401);
  const data = demo(alice.userId);
  const path = 'groups/' + data.id;
  const save = (token: string, group: Group, status = 200, operationId: string = uuid()) =>
    api(path, token, { group, baseVersion: group.version, operationId }, status, 'PUT');
  const key = uuid();
  const first: Group = await save(a, data, 200, key);
  assert.equal(first.version, 1);
  assert.deepEqual(await save(a, data, 200, key), first);
  await save(a, { ...data, name: 'Outra' }, 409, key);
  assert.deepEqual(await api('groups', b), []);
  await api(path + '/history', b, undefined, 404);
  await save(b, first, 409);
  await db.transaction(async (tx) => {
    await tx.exec('set local role racho_member');
    await tx.query("select set_config('racho.actor',$1,true)", [guest.userId]);
    assert.equal((await tx.query('select * from groups')).rows.length, 0);
    assert.equal((await tx.query('select * from revisions')).rows.length, 0);
    assert.equal((await tx.query('update groups set version=version returning id')).rows.length, 0);
  });
  const invite = () => api(path + '/invite', a, { personId: first.people[1].id });
  const revoked = await invite();
  await api(path + '/invite', a, undefined, 200, 'DELETE');
  await api('join', b, revoked, 404);
  const fresh = await invite();
  const joined: Group = await api('join', b, fresh);
  await api('join', b, fresh, 404);
  assert.equal(joined.people[1].userId, guest.userId);
  await save(b, { ...joined, name: 'Mudou' }, 403);
  const edit = structuredClone(joined);
  edit.expenses[0].total++;
  await save(a, edit, 400);
  await save(b, edit, 403);
  await save(a, { ...joined, expenses: [] }, 403);
  const pending = {
    from: joined.people[1].id,
    to: joined.people[0].id,
    amount: 500,
    id: uuid(),
    date: '2026-01-01',
    status: 'pending' as const,
  };
  const next = { ...joined, settlements: [pending] };
  await save(a, next, 403);
  const current: Group = await save(b, next);
  const confirmed: Group = { ...current, settlements: [{ ...pending, status: 'confirmed' }] };
  await save(b, confirmed, 403);
  const receipt = await save(a, confirmed);
  const requests = await Promise.all([
    save(a, { ...receipt, name: 'A' }, 0),
    save(a, { ...receipt, name: 'B' }, 0),
  ]);
  assert.deepEqual(requests.sort(), [200, 409]);
  assert.equal((await api(path + '/history', a)).length, 5);
  await api('session', a, undefined, 200, 'DELETE');
  await api('groups', a, undefined, 401);
});

test('Reabertura do banco preserva dados sem repetir a migração', async (t) => {
  const { path, remove } = await mkdtempDisposable(join(tmpdir(), 'racho-db-'));
  t.after(() => remove());
  const original = await createApi(path);
  await original.db.query("insert into users(id,name) values ($1,'Teste')", [uuid()]);
  await original.db.close();
  const reopened = await createApi(path);
  try {
    assert.equal((await reopened.db.query('select id from users')).rows.length, 1);
    assert.equal((await reopened.db.query('select * from migrations')).rows.length, 1);
  } finally {
    await reopened.db.close();
  }
});
