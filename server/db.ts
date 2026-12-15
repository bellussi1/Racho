export interface DbStatement {
  sql: string;
  params?: unknown[];
}

export interface DbBatchResult {
  changes: number;
  rows?: unknown[];
}

export interface Db {
  readonly dialect: 'sqlite' | 'postgres';
  all<T>(sql: string, params?: unknown[]): Promise<T[]>;
  first<T>(sql: string, params?: unknown[]): Promise<T | null>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  batch(statements: DbStatement[]): Promise<DbBatchResult[]>;
}

export interface D1LikeStatement {
  bind(...values: unknown[]): D1LikeStatement;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

export interface D1LikeResult {
  results?: unknown[];
  meta?: { changes?: number };
}

export interface D1Like {
  prepare(query: string): D1LikeStatement;
  batch(statements: D1LikeStatement[]): Promise<D1LikeResult[]>;
}

export function createD1Adapter(db: D1Like): Db {
  return {
    dialect: 'sqlite',
    async all<T>(sql: string, params: unknown[] = []) {
      const result = await db
        .prepare(sql)
        .bind(...params)
        .all<T>();
      return result.results ?? [];
    },
    async first<T>(sql: string, params: unknown[] = []) {
      return (
        (await db
          .prepare(sql)
          .bind(...params)
          .first<T>()) ?? null
      );
    },
    async run(sql: string, params: unknown[] = []) {
      const result = await db
        .prepare(sql)
        .bind(...params)
        .run();
      return { changes: result.meta?.changes ?? 0 };
    },
    async batch(statements: DbStatement[]) {
      const results = await db.batch(
        statements.map((statement) => db.prepare(statement.sql).bind(...(statement.params ?? []))),
      );
      return results.map((result) => ({
        changes: result.meta?.changes ?? 0,
        ...(result.results ? { rows: result.results } : {}),
      }));
    },
  };
}
