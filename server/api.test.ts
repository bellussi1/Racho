import assert from 'node:assert/strict';
import { randomUUID as uuid } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempDisposable } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import type { Group, Session } from '../src/model';
import { createApi } from './api';
import { demo } from './demo';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

async function startApi(options: Parameters<typeof createApi>[1] = {}, directory?: string) {
  const { server, db } = await createApi(directory, options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/';
  async function call(
    path: string,
    token = '',
    data?: unknown,
    status = 200,
    method = data ? 'POST' : 'GET',
    headers: Record<string, string> = {},
    redirect: RequestRedirect = 'follow',
  ) {
    const init: RequestInit = {
      method,
      redirect,
      headers: {
        Authorization: token ? 'Bearer ' + token : '',
        'Content-Type': 'application/json',
        ...headers,
      },
    };
    if (data !== undefined) init.body = JSON.stringify(data);
    const res = await fetch(base + path, init);
    if (status === 0) return res.status;
    if (redirect === 'manual') {
      assert.equal(res.status, status, path);
      return res;
    }
    const obj = (await res.json()) as Record<string, unknown>;
    assert.equal(res.status, status, path + ' ' + String(obj['error'] ?? ''));
    return obj;
  }
  return { server, db, call };
}

void test('Visitante, grupos, idempotência, concorrência, convites e acertos', async (t) => {
  const { server, db, call: api } = await startApi({ env: { APP_ORIGIN: 'https://racho.test' } });
  t.after(async () => {
    server.close();
    await db.close();
  });

  const alice = (await api('session', '', { name: 'Ana' })) as unknown as Session;
  assert.equal(alice.provider, 'guest');
  assert.equal(alice.name, 'Ana');
  const a = alice.token;
  await api('account', '', { name: 'Ana', login: 'ana', password: uuid() }, 404);
  await api('login', '', { login: 'ana', password: uuid() }, 404);
  const guest = (await api('session', '', { name: 'Bia' })) as unknown as Session;
  const b = guest.token;

  const data = demo(alice.userId);
  const path = 'groups/' + data.id;
  const save = (token: string, group: Group, status = 200, operationId: string = uuid()) =>
    api(path, token, { group, baseVersion: group.version, operationId }, status, 'PUT');
  const key = uuid();
  const first = (await save(a, data, 200, key)) as unknown as Group;
  assert.equal(first.version, 1);
  assert.deepEqual(await save(a, data, 200, key), first);
  await save(a, { ...data, name: 'Outra' }, 409, key);
  assert.deepEqual(await api('groups', b), []);
  await api(path + '/history', b, undefined, 404);
  await save(b, first, 409);

  const secondPerson = first.people[1];
  assert.ok(secondPerson);
  const invite = () =>
    api(path + '/invite', a, { personId: secondPerson.id }) as Promise<{ token: string }>;
  const revoked = await invite();
  await api(path + '/invite', a, undefined, 200, 'DELETE');
  await api('join', b, revoked, 404);
  const fresh = await invite();
  const joined = (await api('join', b, fresh)) as unknown as Group;
  await api('join', b, fresh, 404);
  const joinedSecond = joined.people[1];
  const joinedFirst = joined.people[0];
  assert.ok(joinedSecond && joinedFirst);
  assert.equal(joinedSecond.userId, guest.userId);
  const thirdPerson = joined.people[2];
  assert.ok(thirdPerson);
  await api(path + '/invite', b, { personId: thirdPerson.id }, 403);
  await api(path + '/invite', a, { personId: joinedSecond.id }, 409);

  const unlinked = structuredClone(joined);
  const unlinkedSecond = unlinked.people[1];
  assert.ok(unlinkedSecond);
  delete unlinkedSecond.userId;
  await save(a, unlinked, 403);

  const expiring = await inviteFor(api, path, a, thirdPerson.id);
  await db.run('update invites set expires_at = ? where group_id = ? and person_id = ?', [
    new Date(Date.now() - 86400000).toISOString(),
    joined.id,
    thirdPerson.id,
  ]);
  await api('join', b, expiring, 404);

  const otherGroup = demo(alice.userId);
  await api(
    'groups/' + otherGroup.id,
    a,
    { group: otherGroup, baseVersion: 0, operationId: uuid() },
    200,
    'PUT',
  );
  await api('groups/' + otherGroup.id, b, undefined, 404);
  await api('groups/' + otherGroup.id + '/history', b, undefined, 404);

  await save(b, { ...joined, name: 'Mudou' }, 403);
  const edit = structuredClone(joined);
  const firstExpense = edit.expenses[0];
  assert.ok(firstExpense);
  firstExpense.total++;
  await save(a, edit, 400);
  await save(b, edit, 403);
  await save(a, { ...joined, expenses: [] }, 403);

  const pending = {
    from: joinedSecond.id,
    to: joinedFirst.id,
    amount: 500,
    id: uuid(),
    date: '2026-01-01',
    status: 'pending' as const,
  };
  const next = { ...joined, settlements: [pending] };
  await save(a, next, 403);
  const current = (await save(b, next)) as unknown as Group;
  const confirmed: Group = { ...current, settlements: [{ ...pending, status: 'confirmed' }] };
  await save(b, confirmed, 403);
  const receipt = (await save(a, confirmed)) as unknown as Group;
  const requests = await Promise.all([
    save(a, { ...receipt, name: 'A' }, 0),
    save(a, { ...receipt, name: 'B' }, 0),
  ]);
  assert.deepEqual(requests.sort(), [200, 409]);
  const history = (await api(path + '/history', a)) as unknown as unknown[];
  assert.equal(history.length, 5);
  await api('session', a, undefined, 200, 'DELETE');
  await api('groups', a, undefined, 401);
});

async function inviteFor(
  api: (
    path: string,
    token?: string,
    data?: unknown,
    status?: number,
    method?: string,
  ) => Promise<unknown>,
  path: string,
  token: string,
  personId: string,
): Promise<{ token: string }> {
  return api(path + '/invite', token, { personId }) as Promise<{ token: string }>;
}

void test('Google OAuth cria conta ou vincula visitante sem Supabase Auth', async (t) => {
  let profile = {
    sub: 'google-sub-1',
    email: 'Ana@Example.com',
    email_verified: true,
    name: 'Ana Google',
    picture: 'https://example.invalid/ana.png',
  };
  const calls: string[] = [];
  const googleFetch: typeof fetch = async (input, init) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    if (url === GOOGLE_TOKEN_URL) {
      const form = new URLSearchParams(String(init?.body));
      assert.equal(form.get('client_id'), 'google-client');
      assert.equal(form.get('client_secret'), 'google-secret');
      assert.equal(form.get('code'), 'oauth-code');
      assert.equal(form.get('redirect_uri'), 'https://racho.test/api/auth/google/callback');
      return Response.json({ access_token: 'google-access-token' });
    }
    if (url === GOOGLE_USERINFO_URL) {
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('authorization'), 'Bearer google-access-token');
      return Response.json(profile);
    }
    throw Error('URL inesperada: ' + url);
  };
  const {
    server,
    db,
    call: api,
  } = await startApi({
    env: {
      GOOGLE_CLIENT_ID: 'google-client',
      GOOGLE_CLIENT_SECRET: 'google-secret',
      APP_ORIGIN: 'https://racho.test',
      googleFetch,
    },
  });
  t.after(async () => {
    server.close();
    await db.close();
  });

  const config = (await api('auth/config')) as { google: boolean };
  assert.equal(config.google, true);
  const guest = (await api('session', '', { name: 'Ana' })) as unknown as Session;
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/';

  async function start(token = '', returnTo = '/') {
    const res = await fetch(base + 'auth/google/start', {
      method: 'POST',
      headers: {
        Authorization: token ? 'Bearer ' + token : '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ returnTo }),
    });
    assert.equal(res.status, 200);
    const data = (await res.json()) as { url: string };
    const cookie = res.headers.get('set-cookie') ?? '';
    const state = new URL(data.url).searchParams.get('state');
    assert.ok(state);
    assert.match(cookie, new RegExp('racho_oauth_state=' + state));
    return { url: new URL(data.url), state, cookie: cookie.split(';')[0] ?? '' };
  }

  async function callback(started: { state: string; cookie: string }, code = 'oauth-code') {
    return fetch(
      base +
        'auth/google/callback?code=' +
        encodeURIComponent(code) +
        '&state=' +
        encodeURIComponent(started.state),
      { headers: { Cookie: started.cookie }, redirect: 'manual' },
    );
  }

  const started = await start(guest.token, '/groups/demo?x=1#convite=abc');
  assert.equal(
    started.url.origin + started.url.pathname,
    'https://accounts.google.com/o/oauth2/v2/auth',
  );
  assert.equal(started.url.searchParams.get('client_id'), 'google-client');
  assert.equal(started.url.searchParams.get('scope'), 'openid email profile');
  const callbackRes = await callback(started);
  assert.equal(callbackRes.status, 302);
  const location = new URL(callbackRes.headers.get('location') ?? '');
  assert.equal(location.origin, 'https://racho.test');
  assert.equal(location.pathname, '/groups/demo');
  assert.equal(location.searchParams.get('x'), '1');
  assert.equal(location.hash, '#convite=abc');
  const loginCode = location.searchParams.get('auth_code');
  assert.ok(loginCode);
  assert.match(callbackRes.headers.get('set-cookie') ?? '', /Max-Age=0/);

  const session = (await api('auth/exchange', '', { code: loginCode })) as unknown as Session;
  assert.equal(session.provider, 'google');
  assert.equal(session.userId, guest.userId);
  assert.equal(session.name, 'Ana');
  assert.equal(session.email, 'ana@example.com');
  await api('groups', guest.token, undefined, 401);
  assert.deepEqual(await api('groups', session.token), []);
  await api('auth/exchange', '', { code: loginCode }, 401);

  const secondStart = await start();
  const secondCallback = await callback(secondStart);
  const secondLocation = new URL(secondCallback.headers.get('location') ?? '');
  const secondSession = (await api('auth/exchange', '', {
    code: secondLocation.searchParams.get('auth_code'),
  })) as unknown as Session;
  assert.equal(secondSession.userId, guest.userId);
  assert.equal(secondSession.provider, 'google');

  profile = {
    sub: 'google-sub-2',
    email: 'bia@example.com',
    email_verified: true,
    name: 'Bia Google',
    picture: 'https://example.invalid/bia.png',
  };
  const newStart = await start();
  const newCallback = await callback(newStart);
  const newLocation = new URL(newCallback.headers.get('location') ?? '');
  const newSession = (await api('auth/exchange', '', {
    code: newLocation.searchParams.get('auth_code'),
  })) as unknown as Session;
  assert.notEqual(newSession.userId, guest.userId);
  assert.equal(newSession.name, 'Bia Google');
  assert.equal(newSession.provider, 'google');

  const badState = await fetch(base + 'auth/google/callback?code=oauth-code&state=invalido', {
    headers: { Cookie: 'racho_oauth_state=invalido' },
    redirect: 'manual',
  });
  assert.equal(badState.status, 302);
  assert.equal(badState.headers.get('location'), '/?auth_error=google_state');
  assert.ok(calls.includes(GOOGLE_TOKEN_URL) && calls.includes(GOOGLE_USERINFO_URL));

  const unconfigured = await startApi();
  try {
    assert.deepEqual(await unconfigured.call('auth/config'), { google: false });
    await unconfigured.call('auth/google/start', '', {}, 503);
  } finally {
    unconfigured.server.close();
    await unconfigured.db.close();
  }
});

void test('Reabertura do banco preserva dados sem repetir a migração', async (t) => {
  const { path, remove } = await mkdtempDisposable(join(tmpdir(), 'racho-db-'));
  t.after(() => remove());
  const original = await createApi(path);
  await original.db.run('insert into users(id, name, created_at) values (?, ?, ?)', [
    uuid(),
    'Teste',
    new Date().toISOString(),
  ]);
  await original.db.close();
  const reopened = await createApi(path);
  try {
    assert.equal((await reopened.db.all('select id from users')).length, 1);
    assert.equal((await reopened.db.all('select version from schema_meta')).length, 1);
  } finally {
    await reopened.db.close();
  }
});
