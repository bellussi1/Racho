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
    return handleApi(request, createD1Adapter(env.DB), apiEnv);
  },
};
