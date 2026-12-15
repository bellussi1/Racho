import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { createApi } from './api';

async function start() {
  const envFile = resolve('.env.local');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const port = Number(process.env['RACHO_PORT'] ?? 8787);
  const directory = process.env['RACHO_DATA_DIR'] ?? '.racho-data';
  const { server, db } = await createApi(directory);
  server.listen(port, '127.0.0.1', () => console.log(`Rachô API http://127.0.0.1:${port}`));
  const stop = () => server.close(() => void db.close());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
void start();
