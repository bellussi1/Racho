import { Client } from 'pg';

import { type ApiEnv, handleApi } from './core';
import { createD1Adapter, type D1Like } from './db';
import { createPgClientDb } from './postgres';

interface WorkerEnv extends ApiEnv {
  DB?: D1Like;
  HYPERDRIVE?: { connectionString: string };
  SUPABASE_DB_URL?: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return new Response('Not found', { status: 404 });
    }
    const apiEnv: ApiEnv = {};
    if (env.GOOGLE_CLIENT_ID) apiEnv.GOOGLE_CLIENT_ID = env.GOOGLE_CLIENT_ID;
    if (env.GOOGLE_CLIENT_SECRET) apiEnv.GOOGLE_CLIENT_SECRET = env.GOOGLE_CLIENT_SECRET;
    if (env.APP_ORIGIN) apiEnv.APP_ORIGIN = env.APP_ORIGIN;
    if (env.SUPABASE_URL) apiEnv.SUPABASE_URL = env.SUPABASE_URL;
    if (env.SUPABASE_PUBLISHABLE_KEY)
      apiEnv.SUPABASE_PUBLISHABLE_KEY = env.SUPABASE_PUBLISHABLE_KEY;
    if (env.SUPABASE_JWKS_URL) apiEnv.SUPABASE_JWKS_URL = env.SUPABASE_JWKS_URL;

    const connectionString = env.HYPERDRIVE?.connectionString ?? env.SUPABASE_DB_URL;
    if (connectionString) {
      const client = new Client({ connectionString });
      await client.connect();
      try {
        return await handleApi(request, createPgClientDb(client), apiEnv);
      } finally {
        await client.end();
      }
    }
    if (env.DB) return handleApi(request, createD1Adapter(env.DB), apiEnv);
    return new Response(JSON.stringify({ error: 'Banco de dados não configurado.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  },
};
