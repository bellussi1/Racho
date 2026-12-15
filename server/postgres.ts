import { Pool, type PoolClient, type QueryResultRow } from 'pg';

import type { Db, DbBatchResult, DbStatement } from './db';

interface Queryable {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: T[]; rowCount: number | null }>;
}

function rewrite(sql: string): string {
  let index = 0;
  let quoted = false;
  let result = '';
  for (const char of sql) {
    if (char === "'") quoted = !quoted;
    result += char === '?' && !quoted ? `$${++index}` : char;
  }
  return result;
}

function clientAdapter(client: Queryable): Db {
  return {
    dialect: 'postgres',
    async all<T>(sql: string, params: unknown[] = []) {
      return (await client.query(rewrite(sql), params)).rows as T[];
    },
    async first<T>(sql: string, params: unknown[] = []) {
      const rows = await client.query(rewrite(sql), params);
      return (rows.rows[0] as T | undefined) ?? null;
    },
    async run(sql: string, params: unknown[] = []) {
      const result = await client.query(rewrite(sql), params);
      return { changes: result.rowCount ?? result.rows.length };
    },
    async batch(statements: DbStatement[]): Promise<DbBatchResult[]> {
      await client.query('BEGIN');
      const results: DbBatchResult[] = [];
      try {
        for (const statement of statements) {
          const result = await client.query(rewrite(statement.sql), statement.params ?? []);
          results.push({
            changes: result.rowCount ?? result.rows.length,
            ...(/\breturning\b/i.test(statement.sql) ? { rows: result.rows } : {}),
          });
        }
        await client.query('COMMIT');
        return results;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    },
  };
}

export function createPgClientDb(client: Queryable): Db {
  return clientAdapter(client);
}

export function createPgPoolDb(url: string): Db & { close(): Promise<void> } {
  const pool = new Pool({ connectionString: url, max: 5 });
  const base = clientAdapter(pool);
  return {
    ...base,
    async batch(statements: DbStatement[]): Promise<DbBatchResult[]> {
      const client: PoolClient = await pool.connect();
      try {
        return await clientAdapter(client).batch(statements);
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}
