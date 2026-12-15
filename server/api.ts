import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import { type ApiEnv, handleApi } from './core';
import type { Db, DbBatchResult, DbStatement } from './db';
import { createPgPoolDb } from './postgres';

type SqlValue = string | number | bigint | null | Uint8Array;

class NodeDb implements Db {
  readonly dialect = 'sqlite' as const;
  private readonly raw: DatabaseSync;

  constructor(directory: string | undefined, schema: string) {
    if (directory) {
      mkdirSync(directory, { recursive: true });
      this.raw = new DatabaseSync(join(directory, 'racho.sqlite'));
    } else {
      this.raw = new DatabaseSync(':memory:');
    }
    this.raw.exec('PRAGMA foreign_keys = ON');
    this.raw.exec(schema);
  }

  async all<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return this.raw.prepare(sql).all(...(params as SqlValue[])) as T[];
  }

  async first<T>(sql: string, params: unknown[] = []): Promise<T | null> {
    const row = this.raw.prepare(sql).get(...(params as SqlValue[]));
    return (row as T | undefined) ?? null;
  }

  async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
    const result = this.raw.prepare(sql).run(...(params as SqlValue[]));
    return { changes: Number(result.changes) };
  }

  async batch(statements: DbStatement[]): Promise<DbBatchResult[]> {
    this.raw.exec('BEGIN IMMEDIATE');
    const results: DbBatchResult[] = [];
    try {
      for (const statement of statements) {
        const params = (statement.params ?? []) as SqlValue[];
        const returnsRows = /\breturning\b/i.test(statement.sql);
        if (returnsRows) {
          const rows = this.raw.prepare(statement.sql).all(...params) as unknown[];
          results.push({ changes: rows.length, rows });
        } else {
          const result = this.raw.prepare(statement.sql).run(...params);
          results.push({ changes: Number(result.changes) });
        }
      }
      this.raw.exec('COMMIT');
      return results;
    } catch (error) {
      this.raw.exec('ROLLBACK');
      throw error;
    }
  }

  async close(): Promise<void> {
    this.raw.close();
  }
}

function failResponse(res: ServerResponse, status: number, message: string): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ error: message }));
}

export interface CreateApiOptions {
  env?: Partial<ApiEnv>;
}

export async function createApi(directory?: string, options: CreateApiOptions = {}) {
  const databaseUrl = options.env?.SUPABASE_DB_URL ?? process.env['SUPABASE_DB_URL'];
  const schema = databaseUrl
    ? ''
    : await readFile(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8');
  const db: Db & { close(): Promise<void> } = databaseUrl
    ? createPgPoolDb(databaseUrl)
    : new NodeDb(directory, schema);
  const env: ApiEnv = {};
  const googleId = options.env?.GOOGLE_CLIENT_ID ?? process.env['GOOGLE_CLIENT_ID'];
  const googleSecret = options.env?.GOOGLE_CLIENT_SECRET ?? process.env['GOOGLE_CLIENT_SECRET'];
  const appOrigin = options.env?.APP_ORIGIN ?? process.env['APP_ORIGIN'];
  const native = options.env?.RACHO_NATIVE ?? process.env['RACHO_NATIVE'];
  const supabaseUrl = options.env?.SUPABASE_URL ?? process.env['SUPABASE_URL'];
  const supabaseKey =
    options.env?.SUPABASE_PUBLISHABLE_KEY ?? process.env['SUPABASE_PUBLISHABLE_KEY'];
  const supabaseJwks = options.env?.SUPABASE_JWKS_URL ?? process.env['SUPABASE_JWKS_URL'];
  const googleFetch = options.env?.googleFetch;
  if (googleId) env.GOOGLE_CLIENT_ID = googleId;
  if (googleSecret) env.GOOGLE_CLIENT_SECRET = googleSecret;
  if (appOrigin) env.APP_ORIGIN = appOrigin;
  if (native) env.RACHO_NATIVE = native;
  if (supabaseUrl) env.SUPABASE_URL = supabaseUrl;
  if (supabaseKey) env.SUPABASE_PUBLISHABLE_KEY = supabaseKey;
  if (supabaseJwks) env.SUPABASE_JWKS_URL = supabaseJwks;
  if (googleFetch) env.googleFetch = googleFetch;

  const server = createServer((req, res) => {
    void (async () => {
      try {
        const chunks: Buffer[] = [];
        let size = 0;
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          for await (const chunk of req) {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
            size += buffer.length;
            if (size > 2_000_000) {
              failResponse(res, 413, 'Grupo muito grande.');
              return;
            }
            chunks.push(buffer);
          }
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(req.headers)) {
          if (value === undefined) continue;
          headers.set(key, Array.isArray(value) ? value.join(', ') : value);
        }
        headers.set('CF-Connecting-IP', req.socket.remoteAddress ?? 'local');
        const url = `http://${req.headers.host ?? '127.0.0.1'}${req.url ?? '/'}`;
        const body = chunks.length ? new Uint8Array(Buffer.concat(chunks)) : undefined;
        const request = new Request(url, {
          method: req.method ?? 'GET',
          headers,
          ...(body ? { body } : {}),
        });
        const response = await handleApi(request, db, env);
        res.statusCode = response.status;
        const cookies = response.headers.getSetCookie();
        response.headers.forEach((value, key) => {
          if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, value);
        });
        if (cookies.length) res.setHeader('Set-Cookie', cookies);
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch (error) {
        console.error('Erro interno da API local', error instanceof Error ? error.message : error);
        if (!res.headersSent) failResponse(res, 500, 'Não foi possível concluir a operação.');
        else res.end();
      }
    })();
  });

  return { server, db };
}
