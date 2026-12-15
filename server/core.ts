import { z } from 'zod';

import type { Session } from '../src/model';
import type { Db } from './db';
import { checkChanges, Failure, requireThat, type Snapshot, writeSchema } from './validation';

export interface ApiEnv {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  APP_ORIGIN?: string;
  RACHO_NATIVE?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_JWKS_URL?: string;
  SUPABASE_DB_URL?: string;
  googleFetch?: typeof fetch;
}

interface UserRow {
  id: string;
  name: string;
  email: string | null;
  google_sub: string | null;
  picture: string | null;
}

interface GroupRow {
  owner_id: string;
  version: number;
  data: string;
}

interface OAuthStateRow {
  link_user_id: string | null;
  return_to: string;
}

const encoder = new TextEncoder();
const STATE_COOKIE = 'racho_oauth_state';
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;
const STATE_TTL = 10 * 60 * 1000;
const AUTH_CODE_TTL = 90 * 1000;

const nowIso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();

async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function secret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let raw = '';
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
  cookies: string[] = [],
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

function redirectResponse(location: string, cookies: string[] = []): Response {
  const headers = new Headers({
    Location: location,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 302, headers });
}

function decorate(response: Response, cors: Record<string, string>): Response {
  const headers = new Headers(response.headers);
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  for (const [key, value] of Object.entries(cors)) headers.set(key, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function parseCookies(header: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const item of header.split(';')) {
    const index = item.indexOf('=');
    if (index < 0) continue;
    const key = item.slice(0, index).trim();
    const value = item.slice(index + 1).trim();
    if (key) result[key] = value;
  }
  return result;
}

function googleConfigured(env: ApiEnv): env is ApiEnv & {
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
} {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function appOrigin(request: Request, env: ApiEnv): string {
  return (env.APP_ORIGIN ?? new URL(request.url).origin).replace(/\/$/, '');
}

function cookie(value: string, maxAge: number, secure: boolean): string {
  return `${STATE_COOKIE}=${value}; HttpOnly; Path=/api/auth/google; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

async function readJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  requireThat(contentType === 'application/json', 415);
  const text = await request.text();
  requireThat(encoder.encode(text).length <= 2_000_000, 413);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Failure(400, 'JSON inválido.');
  }
}

function sessionOf(user: UserRow, token: string): Session {
  return {
    token,
    userId: user.id,
    name: user.name,
    provider: user.google_sub ? 'google' : 'guest',
    ...(user.email ? { email: user.email } : {}),
  };
}

async function issueSession(db: Db, userId: string): Promise<string> {
  const token = secret();
  await db.run('insert into sessions(digest,user_id,expires_at,created_at) values(?,?,?,?)', [
    await digest(token),
    userId,
    nowIso(SESSION_TTL),
    nowIso(),
  ]);
  return token;
}

async function authenticate(request: Request, db: Db): Promise<{ user: UserRow; key: string }> {
  const auth = request.headers.get('authorization') ?? '';
  requireThat(/^Bearer [\w-]{43}$/.test(auth), 401);
  const key = await digest(auth.slice(7));
  const user = await db.first<UserRow>(
    `select u.id, u.name, u.email, u.google_sub, u.picture
     from sessions s join users u on u.id = s.user_id
     where s.digest = ? and s.expires_at > ?`,
    [key, nowIso()],
  );
  requireThat(user, 401);
  return { user, key };
}

async function rateLimit(db: Db, key: string, limit: number): Promise<void> {
  const windowStart = Math.floor(Date.now() / 60000);
  const row = await db.first<{ count: number }>(
    `insert into rate_limits(key, window_start, count) values(?, ?, 1)
     on conflict(key) do update set
       count = case when rate_limits.window_start = excluded.window_start
         then rate_limits.count + 1 else 1 end,
       window_start = excluded.window_start
     returning count`,
    [key, windowStart],
  );
  requireThat(!row || row.count <= limit, 429);
}

async function cleanupExpired(db: Db): Promise<void> {
  const now = nowIso();
  await db.batch([
    { sql: 'delete from sessions where expires_at <= ?', params: [now] },
    { sql: 'delete from invites where expires_at <= ?', params: [now] },
    { sql: 'delete from oauth_states where expires_at <= ?', params: [now] },
    { sql: 'delete from auth_codes where expires_at <= ?', params: [now] },
  ]);
}

function canAccess(group: Snapshot, actor: string): boolean {
  return group.ownerId === actor || group.people.some((person) => person.userId === actor);
}

function parseGroup(row: GroupRow): Snapshot {
  return JSON.parse(row.data) as Snapshot;
}

async function groupRow(db: Db, id: string): Promise<GroupRow | null> {
  return db.first<GroupRow>('select owner_id, version, data from groups where id = ?', [id]);
}

const credentialsSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
});

const googleStartSchema = z.strictObject({
  returnTo: z.string().max(500).optional(),
});

const googleUserSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  email_verified: z.boolean(),
  name: z.string().optional(),
  picture: z.string().optional(),
});

function safeReturnTo(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : '/';
}

function googleFail(code: string, secure: boolean): Response {
  return redirectResponse('/?auth_error=' + code, [cookie('', 0, secure)]);
}

async function googleStart(
  request: Request,
  db: Db,
  env: ApiEnv & { GOOGLE_CLIENT_ID: string; GOOGLE_CLIENT_SECRET: string },
  input: unknown,
): Promise<Response> {
  const { returnTo } = googleStartSchema.parse(input ?? {});
  const authHeader = request.headers.get('authorization')?.trim() ?? '';
  const hasAuth = authHeader.length > 0 && authHeader !== 'Bearer';
  const linkUserId = hasAuth ? (await authenticate(request, db)).user.id : null;
  await cleanupExpired(db);
  const state = secret();
  const stateDigest = await digest(state);
  await db.run(
    'insert into oauth_states(digest, link_user_id, return_to, expires_at) values(?,?,?,?)',
    [stateDigest, linkUserId, safeReturnTo(returnTo), nowIso(STATE_TTL)],
  );
  const origin = appOrigin(request, env);
  const redirectUri = origin + '/api/auth/google/callback';
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('prompt', 'select_account');
  return jsonResponse({ url: url.toString() }, 200, {}, [
    cookie(state, STATE_TTL / 1000, origin.startsWith('https://')),
  ]);
}

async function googleCallback(
  request: Request,
  url: URL,
  db: Db,
  env: ApiEnv & { GOOGLE_CLIENT_ID: string; GOOGLE_CLIENT_SECRET: string },
): Promise<Response> {
  const origin = appOrigin(request, env);
  const secure = origin.startsWith('https://');
  const fail = (code: string) => googleFail(code, secure);
  if (url.searchParams.get('error')) return fail('google_cancelled');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookieState = parseCookies(request.headers.get('cookie') ?? '')[STATE_COOKIE];
  if (!code || !state || !cookieState || state !== cookieState) return fail('google_state');
  const stateDigest = await digest(state);
  const pending = await db.first<OAuthStateRow>(
    'select link_user_id, return_to from oauth_states where digest = ? and expires_at > ?',
    [stateDigest, nowIso()],
  );
  if (!pending) return fail('google_state');
  const consumed = await db.run('delete from oauth_states where digest = ? and expires_at > ?', [
    stateDigest,
    nowIso(),
  ]);
  if (consumed.changes !== 1) return fail('google_state');

  const requestFetch = env.googleFetch ?? fetch;
  const redirectUri = origin + '/api/auth/google/callback';
  let profile: z.infer<typeof googleUserSchema>;
  try {
    const tokenRes = await requestFetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) return fail('google_failed');
    const tokenData = z.object({ access_token: z.string().min(1) }).parse(await tokenRes.json());
    const infoRes = await requestFetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: 'Bearer ' + tokenData.access_token },
    });
    if (!infoRes.ok) return fail('google_failed');
    const raw = googleUserSchema.parse(await infoRes.json());
    if (!raw.email_verified) return fail('google_unverified');
    profile = { ...raw, email: raw.email.toLowerCase() };
  } catch {
    return fail('google_failed');
  }

  const bySub = await db.first<UserRow>(
    'select id, name, email, google_sub, picture from users where google_sub = ?',
    [profile.sub],
  );
  const byEmail = await db.first<UserRow>(
    'select id, name, email, google_sub, picture from users where email = ?',
    [profile.email],
  );
  let user: UserRow | null = null;
  if (pending.link_user_id) {
    const target = await db.first<UserRow>(
      'select id, name, email, google_sub, picture from users where id = ?',
      [pending.link_user_id],
    );
    if (!target) return fail('google_failed');
    if (target.google_sub && target.google_sub !== profile.sub) return fail('google_in_use');
    if (bySub && bySub.id !== target.id) return fail('google_in_use');
    if (byEmail && byEmail.id !== target.id) return fail('google_in_use');
    await db.run(
      'update users set google_sub = ?, email = ?, picture = ? where id = ? and google_sub is null',
      [profile.sub, profile.email, profile.picture ?? null, target.id],
    );
    await db.run('delete from sessions where user_id = ?', [target.id]);
    user = {
      ...target,
      google_sub: profile.sub,
      email: profile.email,
      picture: profile.picture ?? null,
    };
  } else if (bySub) {
    if (byEmail && byEmail.id !== bySub.id) return fail('google_in_use');
    if (profile.picture) {
      await db.run('update users set picture = ? where id = ?', [profile.picture, bySub.id]);
    }
    user = { ...bySub, picture: profile.picture ?? bySub.picture };
  } else {
    if (byEmail) return fail('google_in_use');
    const id = crypto.randomUUID();
    const name = (profile.name?.trim().slice(0, 80) || profile.email.split('@')[0] || 'Usuário')
      .trim()
      .slice(0, 80);
    await db.run(
      'insert into users(id, name, email, google_sub, picture, created_at) values(?,?,?,?,?,?)',
      [id, name, profile.email, profile.sub, profile.picture ?? null, nowIso()],
    );
    user = {
      id,
      name,
      email: profile.email,
      google_sub: profile.sub,
      picture: profile.picture ?? null,
    };
  }

  const loginCode = secret();
  const codeDigest = await digest(loginCode);
  await db.run('insert into auth_codes(digest, user_id, expires_at) values(?,?,?)', [
    codeDigest,
    user.id,
    nowIso(AUTH_CODE_TTL),
  ]);
  await cleanupExpired(db);
  const target = new URL(safeReturnTo(pending.return_to), origin);
  target.searchParams.set('auth_code', loginCode);
  const response = redirectResponse(target.toString(), [cookie('', 0, secure)]);
  return response;
}

async function route(
  request: Request,
  url: URL,
  method: string,
  db: Db,
  env: ApiEnv,
  input: unknown,
): Promise<unknown | Response> {
  const path = url.pathname;

  if (['/api/account', '/api/login'].includes(path)) {
    throw new Failure(404, 'Rota inválida.');
  }

  if (method === 'GET' && path === '/api/auth/config') {
    return { google: googleConfigured(env) };
  }

  if (method === 'GET' && path === '/api/supabase/config') {
    const url = env.SUPABASE_URL ?? '';
    const publishableKey = env.SUPABASE_PUBLISHABLE_KEY ?? '';
    return { configured: Boolean(url && publishableKey), url, publishableKey };
  }

  if (method === 'POST' && path === '/api/session') {
    const { name } = credentialsSchema.parse(input);
    await cleanupExpired(db);
    const id = crypto.randomUUID();
    await db.run('insert into users(id, name, created_at) values(?,?,?)', [id, name, nowIso()]);
    const token = await issueSession(db, id);
    return sessionOf({ id, name, email: null, google_sub: null, picture: null }, token);
  }

  if (method === 'POST' && path === '/api/auth/google/start') {
    if (!googleConfigured(env)) throw new Failure(503, 'Login com Google não está configurado.');
    return googleStart(request, db, env, input);
  }

  if (method === 'POST' && path === '/api/auth/exchange') {
    const { code } = z.strictObject({ code: z.string().length(43) }).parse(input);
    const codeDigest = await digest(code);
    const pending = await db.first<{ user_id: string }>(
      'select user_id from auth_codes where digest = ? and expires_at > ?',
      [codeDigest, nowIso()],
    );
    if (!pending) throw new Failure(401, 'Código de login inválido ou expirado.');
    const consumed = await db.run('delete from auth_codes where digest = ? and expires_at > ?', [
      codeDigest,
      nowIso(),
    ]);
    if (consumed.changes !== 1) throw new Failure(401, 'Código de login inválido ou expirado.');
    const user = await db.first<UserRow>(
      'select id, name, email, google_sub, picture from users where id = ?',
      [pending.user_id],
    );
    requireThat(user, 401);
    const token = await issueSession(db, user.id);
    return sessionOf(user, token);
  }

  if (method === 'GET' && path === '/api/auth/google/callback') {
    if (!googleConfigured(env))
      return googleFail('google_unavailable', appOrigin(request, env).startsWith('https://'));
    return googleCallback(request, url, db, env);
  }

  const { user, key } = await authenticate(request, db);
  const actor = user.id;

  if (method === 'DELETE' && path === '/api/session') {
    await db.run('delete from sessions where digest = ?', [key]);
    return {};
  }

  if (method === 'POST' && path === '/api/join') {
    const { token } = z.strictObject({ token: z.string().length(43) }).parse(input);
    const tokenDigest = await digest(token);
    const invite = await db.first<{ group_id: string; person_id: string; expires_at: string }>(
      'select group_id, person_id, expires_at from invites where digest = ?',
      [tokenDigest],
    );
    requireThat(invite && invite.expires_at > nowIso(), 404, 'Convite inválido ou expirado.');
    const row = await groupRow(db, invite!.group_id);
    requireThat(row, 404);
    const previous = parseGroup(row!);
    const person = previous.people.find((item) => item.id === invite!.person_id);
    requireThat(
      person && !person.userId && !previous.people.some((item) => item.userId === actor),
      409,
    );
    person!.userId = actor;
    previous.version++;
    const data = JSON.stringify(previous);
    const results = await db.batch([
      {
        sql: `update groups set version = ?, data = ?
              where id = ? and version = ?
                and exists(select 1 from invites where digest = ? and expires_at > ?)`,
        params: [previous.version, data, previous.id, row!.version, tokenDigest, nowIso()],
      },
      {
        sql: `insert into revisions(group_id, version, user_id, occurred, operation_id, request_hash, data)
              select ?,?,?,?,?,?,?
              where exists(select 1 from groups where id = ? and version = ? and data = ?)`,
        params: [
          previous.id,
          previous.version,
          actor,
          nowIso(),
          crypto.randomUUID(),
          await digest('join'),
          data,
          previous.id,
          previous.version,
          data,
        ],
      },
      {
        sql: `delete from invites where digest = ?
              and exists(select 1 from groups where id = ? and version = ? and data = ?)`,
        params: [tokenDigest, previous.id, previous.version, data],
      },
    ]);
    requireThat(
      results[0]?.changes === 1 && results[1]?.changes === 1 && results[2]?.changes === 1,
      409,
    );
    return previous;
  }

  if (method === 'GET' && path === '/api/groups') {
    const rows = await db.all<{ data: string }>(
      db.dialect === 'postgres'
        ? `select data from groups
           where owner_id = ?
              or (data::jsonb -> 'people') @> jsonb_build_array(jsonb_build_object('userId', ?::text))
           order by id`
        : `select data from groups
           where owner_id = ?
              or exists(
                select 1 from json_each(groups.data, '$.people') people
                where json_extract(people.value, '$.userId') = ?
              )
           order by id`,
      [actor, actor],
    );
    return rows.map((row) => JSON.parse(row.data) as Snapshot);
  }

  const match = /^\/api\/groups\/([a-f0-9-]+)(?:\/(invite|history))?$/.exec(path);
  if (!match) throw new Failure(404, 'Rota inválida.');
  const id = z.uuid().parse(match[1]);
  const subroute = match[2];

  if (method === 'PUT' && !subroute) {
    const { group, baseVersion, operationId } = writeSchema.parse(input);
    requireThat(group.id === id, 400);
    const hash = await digest(JSON.stringify(input));
    const replay = await db.first<{ data: string; request_hash: string }>(
      'select data, request_hash from revisions where user_id = ? and operation_id = ?',
      [actor, operationId],
    );
    if (replay) {
      requireThat(replay.request_hash === hash, 409);
      return JSON.parse(replay.data) as Snapshot;
    }
    const raw = await groupRow(db, id);
    let previous: Snapshot | undefined;
    if (raw) {
      const data = parseGroup(raw);
      if (canAccess(data, actor)) previous = data;
    }
    requireThat(
      (previous?.version ?? 0) === baseVersion,
      409,
      'O grupo mudou. Atualize antes de salvar.',
    );
    checkChanges(previous, group, actor);
    group.version = baseVersion + 1;
    const data = JSON.stringify(group);
    const occurred = nowIso();
    if (baseVersion === 0) {
      const results = await db.batch([
        {
          sql: 'insert into groups(id, owner_id, version, data) values(?,?,?,?)',
          params: [group.id, actor, group.version, data],
        },
        {
          sql: `insert into revisions(group_id, version, user_id, occurred, operation_id, request_hash, data)
                values(?,?,?,?,?,?,?)`,
          params: [group.id, group.version, actor, occurred, operationId, hash, data],
        },
      ]);
      requireThat(results[0]?.changes === 1 && results[1]?.changes === 1, 409);
    } else {
      const results = await db.batch([
        {
          sql: 'update groups set version = ?, data = ? where id = ? and version = ?',
          params: [group.version, data, group.id, baseVersion],
        },
        {
          sql: `insert into revisions(group_id, version, user_id, occurred, operation_id, request_hash, data)
                select ?,?,?,?,?,?,?
                where exists(select 1 from groups where id = ? and version = ? and data = ?)`,
          params: [
            group.id,
            group.version,
            actor,
            occurred,
            operationId,
            hash,
            data,
            group.id,
            group.version,
            data,
          ],
        },
      ]);
      requireThat(results[0]?.changes === 1 && results[1]?.changes === 1, 409);
    }
    return group;
  }

  const raw = await groupRow(db, id);
  const previous = raw ? parseGroup(raw) : null;
  requireThat(previous && canAccess(previous, actor), 404);

  if (method === 'GET' && subroute === 'history') {
    const rows = await db.all<{ date: string; userId: string; data: string }>(
      'select occurred as date, user_id as userId, data from revisions where group_id = ? order by version desc',
      [id],
    );
    return rows.map((row) => ({
      date: row.date,
      userId: row.userId,
      group: JSON.parse(row.data) as Snapshot,
    }));
  }

  if (subroute === 'invite') {
    requireThat(previous!.ownerId === actor, 403);
    if (method === 'DELETE') {
      await db.run('delete from invites where group_id = ?', [id]);
      return {};
    }
    if (method === 'POST') {
      const { personId } = z.strictObject({ personId: z.uuid() }).parse(input);
      requireThat(
        previous!.people.some((person) => person.id === personId && !person.userId),
        409,
      );
      const token = secret();
      const tokenDigest = await digest(token);
      await db.batch([
        {
          sql: 'delete from invites where group_id = ? and person_id = ?',
          params: [id, personId],
        },
        {
          sql: 'insert into invites(digest, group_id, person_id, expires_at) values(?,?,?,?)',
          params: [tokenDigest, id, personId, nowIso(7 * 24 * 60 * 60 * 1000)],
        },
      ]);
      return { token };
    }
  }

  throw new Failure(404, 'Rota inválida.');
}

export async function handleApi(request: Request, db: Db, env: ApiEnv = {}): Promise<Response> {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const origin = request.headers.get('origin');
  const native =
    env.RACHO_NATIVE === '1' &&
    Boolean(origin && ['https://localhost', 'capacitor://localhost'].includes(origin));
  const cors: Record<string, string> = native
    ? {
        'Access-Control-Allow-Origin': origin!,
        Vary: 'Origin',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
      }
    : {};

  if (native && method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  try {
    const ip =
      request.headers.get('CF-Connecting-IP') ??
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      'local';
    await rateLimit(db, `ip:${ip}`, 600);
    if (method !== 'GET' || url.pathname.startsWith('/api/auth/google/')) {
      await rateLimit(db, `auth:${ip}`, 60);
    }
    const input = ['PUT', 'POST'].includes(method) ? await readJson(request) : null;
    const result = await route(request, url, method, db, env, input);
    if (result instanceof Response) return decorate(result, cors);
    return decorate(jsonResponse(result), cors);
  } catch (error) {
    const code =
      error instanceof Failure
        ? String(error.status)
        : error instanceof z.ZodError
          ? 'validation'
          : ((error as { code?: string }).code ?? 'internal');
    const message = error instanceof Error ? error.message : '';
    const status =
      error instanceof Failure
        ? error.status
        : error instanceof z.ZodError
          ? 400
          : /constraint/i.test(message)
            ? 409
            : 500;
    if (status === 500) console.error(JSON.stringify({ message: 'api_error', code }));
    return decorate(
      jsonResponse(
        {
          error:
            error instanceof Failure
              ? error.message
              : status === 400
                ? 'Dados inválidos.'
                : status === 409
                  ? 'Operação em conflito.'
                  : 'Não foi possível concluir a operação.',
        },
        status,
      ),
      cors,
    );
  }
}
