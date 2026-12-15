import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';

import { PGlite, type Transaction } from '@electric-sql/pglite';
import { z } from 'zod';

import { checkChanges, Failure, requireThat, type Snapshot, writeSchema } from './validation';

const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const secret = () => randomBytes(32).toString('base64url');
const credentials = z.strictObject({
  login: z
    .string()
    .regex(/^[a-zA-Z0-9._@-]{3,80}$/)
    .toLowerCase(),
  password: z.string().min(12).max(128),
});
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }, (e, key) =>
      e ? reject(e) : resolve(key),
    ),
  );
}

async function issue(tx: Transaction, userId: string, name: string) {
  const token = secret();
  await tx.query('insert into sessions(digest,user_id) values ($1,$2)', [digest(token), userId]);
  return { token, userId, name };
}

async function body(req: IncomingMessage) {
  requireThat(req.headers['content-type']?.split(';')[0] === 'application/json', 415);
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    requireThat(size <= 2_000_000, 413);
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString()) as unknown;
  } catch {
    throw new Failure(400, 'JSON inválido.');
  }
}

async function save(tx: Transaction, group: Snapshot, operation: string, hash: string) {
  const values = [group.id, group.version, JSON.stringify(group)];
  if (group.version === 1) {
    await tx.query('insert into groups(id,owner_id,version,data) values($1,actor(),$2,$3)', values);
  } else {
    const result = await tx.query(
      'update groups set version=$2,data=$3 where id=$1 and version=$2::integer-1 returning id',
      values,
    );
    requireThat(result.rows.length === 1, 409);
  }
  await tx.query(
    'insert into revisions(group_id,version,data,user_id,operation_id,request_hash) values($1,$2,$3,actor(),$4,$5)',
    [...values, operation, hash],
  );
  return group;
}

async function route(tx: Transaction, method: string, path: string, auth: string, input: unknown) {
  if (method === 'POST' && path === '/api/login') {
    const { login, password } = credentials.parse(input);
    const account = (
      await tx.query<{ id: string; name: string; salt: string; verifier: Uint8Array }>(
        'select * from users where login=$1',
        [login],
      )
    ).rows[0];
    const candidate = await derive(password, account?.salt ?? secret());
    requireThat(
      account && timingSafeEqual(candidate, account.verifier),
      401,
      'Login ou senha incorretos.',
    );
    return issue(tx, account.id, account.name);
  }
  if (method === 'POST' && ['/api/account', '/api/session'].includes(path)) {
    const fields = { name: z.string().trim().min(1).max(80) };
    const userId = randomUUID();
    if (path === '/api/account') {
      const { name, login, password } = credentials.extend(fields).parse(input);
      const salt = secret();
      await tx.query('insert into users(id,name,login,salt,verifier) values ($1,$2,$3,$4,$5)', [
        userId,
        name,
        login,
        salt,
        await derive(password, salt),
      ]);
      return issue(tx, userId, name);
    }
    const { name } = z.strictObject(fields).parse(input);
    await tx.query('insert into users(id,name) values ($1,$2)', [userId, name]);
    return issue(tx, userId, name);
  }
  requireThat(/^Bearer [\w-]{43}$/.test(auth), 401);
  const key = digest(auth.slice(7));
  const user = (
    await tx.query<{ user_id: string }>(
      'select user_id from sessions where digest=$1 and expires>now()',
      [key],
    )
  ).rows[0];
  requireThat(user, 401);
  const actor = user.user_id;
  if (method === 'PUT' && path === '/api/account') {
    const { login, password } = credentials.parse(input);
    const salt = secret();
    const updated = (
      await tx.query<{ name: string }>(
        'update users set login=$1,salt=$2,verifier=$3 where id=$4 and login is null returning name',
        [login, salt, await derive(password, salt), actor],
      )
    ).rows[0];
    requireThat(updated, 409);
    await tx.query('delete from sessions where user_id=$1', [actor]);
    return issue(tx, actor, updated.name);
  }
  if (method === 'DELETE' && path === '/api/session') {
    await tx.query('delete from sessions where digest=$1', [key]);
    return {};
  }
  let claim: { group_id: string; person_id: string } | undefined;
  if (method === 'POST' && path === '/api/join') {
    const { token } = z.strictObject({ token: z.string().length(43) }).parse(input);
    claim = (
      await tx.query<{ group_id: string; person_id: string }>(
        'delete from invites where digest=$1 and expires>now() returning group_id,person_id',
        [digest(token)],
      )
    ).rows[0];
    requireThat(claim, 404, 'Convite inválido ou expirado.');
  }
  await tx.exec('set local role racho_member');
  await tx.query("select set_config('racho.actor',$1,true),set_config('racho.claim',$2,true)", [
    actor,
    claim?.group_id ?? '',
  ]);
  if (method === 'GET' && path === '/api/groups') {
    return (await tx.query<{ data: Snapshot }>('select data from groups order by id')).rows.map(
      (row) => row.data,
    );
  }
  const match = path.match(/^\/api\/groups\/([a-f0-9-]+)(?:\/(invite|history))?$/);
  const id = z.uuid().parse(claim?.group_id ?? match?.[1]);
  const previous = (
    await tx.query<{ data: Snapshot }>('select data from groups where id=$1 for update', [id])
  ).rows[0]?.data;
  if (method === 'PUT' && !match?.[2]) {
    const { group, baseVersion, operationId } = writeSchema.parse(input);
    requireThat(group.id === id, 400);
    const hash = digest(JSON.stringify(input));
    const replay = (
      await tx.query<{ data: Snapshot; request_hash: string }>(
        'select data,request_hash from revisions where user_id=actor() and operation_id=$1',
        [operationId],
      )
    ).rows[0];
    if (replay) {
      requireThat(replay.request_hash === hash, 409);
      return replay.data;
    }
    requireThat(
      (previous?.version ?? 0) === baseVersion,
      409,
      'O grupo mudou. Atualize antes de salvar.',
    );
    checkChanges(previous, group, actor);
    group.version = baseVersion + 1;
    return save(tx, group, operationId, hash);
  }
  requireThat(previous, 404);
  if (claim) {
    const person = previous.people.find((p) => p.id === claim.person_id);
    requireThat(person && !person.userId && !previous.people.some((p) => p.userId === actor), 409);
    person.userId = actor;
    previous.version++;
    return save(tx, previous, randomUUID(), digest('join'));
  }
  if (match?.[2] === 'history' && method === 'GET') {
    return (
      await tx.query(
        'select occurred as date,user_id as "userId",data as "group" from revisions where group_id=$1 order by version desc',
        [id],
      )
    ).rows;
  }
  if (match?.[2] === 'invite') {
    requireThat(actor === previous.ownerId, 403);
    if (method === 'DELETE') {
      await tx.query('delete from invites where group_id=$1', [id]);
      return {};
    }
    if (method === 'POST') {
      const { personId } = z.strictObject({ personId: z.uuid() }).parse(input);
      requireThat(
        previous.people.some((p) => p.id === personId && !p.userId),
        409,
      );
      const token = secret();
      await tx.query('delete from invites where group_id=$1 and person_id=$2', [id, personId]);
      await tx.query('insert into invites(digest,group_id,person_id) values ($1,$2,$3)', [
        digest(token),
        id,
        personId,
      ]);
      return { token };
    }
  }
  throw new Failure(404, 'Rota inválida.');
}

export async function createApi(directory?: string) {
  const db = new PGlite(directory);
  await db.transaction(async (tx) => {
    await tx.exec('create table if not exists migrations(version int primary key)');
    if (!(await tx.query('select 1 from migrations where version=1')).rows.length) {
      await tx.exec(
        await readFile(fileURLToPath(new URL('./migrations/001.sql', import.meta.url)), 'utf8'),
      );
      await tx.exec('insert into migrations values(1)');
    }
  });
  let window = Date.now(),
    requests = 0,
    attempts = 0;
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const origin = req.headers.origin;
    if (
      process.env['RACHO_NATIVE'] === '1' &&
      origin &&
      ['https://localhost', 'capacitor://localhost'].includes(origin)
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
      if (req.method === 'OPTIONS') {
        res.writeHead(204).end();
        return;
      }
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      if (Date.now() - window > 60000) {
        window = Date.now();
        requests = 0;
        attempts = 0;
      }
      requireThat(++requests <= 600, 429);
      if (['/api/account', '/api/login'].includes(req.url ?? ''))
        requireThat(++attempts <= 24, 429);
      const method = req.method ?? '';
      const input = ['PUT', 'POST'].includes(method) ? await body(req) : null;
      const data = await db.transaction((tx) =>
        route(tx, method, req.url ?? '', req.headers.authorization ?? '', input),
      );
      res.end(JSON.stringify(data));
    } catch (e) {
      const code = (e as { code?: string }).code;
      const status =
        e instanceof Failure
          ? e.status
          : e instanceof z.ZodError
            ? 400
            : code === '23505'
              ? 409
              : code === '42501'
                ? 403
                : 500;
      if (status === 500) console.error('Erro interno', code ?? 'desconhecido');
      res.statusCode = status;
      res.end(
        JSON.stringify({
          error:
            e instanceof Failure
              ? e.message
              : status === 400
                ? 'Dados inválidos.'
                : 'Não foi possível concluir a operação.',
        }),
      );
    }
  }
  const server = createServer((req, res) => {
    void handle(req, res);
  });
  return { server, db };
}
