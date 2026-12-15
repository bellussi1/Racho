import { type ApiEnv, handleApi } from './core';
import { createD1Adapter, type D1Like } from './db';

interface WorkerEnv extends ApiEnv {
  DB: D1Like;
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
    return handleApi(request, createD1Adapter(env.DB), apiEnv);
  },
};
