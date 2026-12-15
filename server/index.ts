import { createApi } from './api';

async function start() {
  const { server, db } = await createApi('.racho-data');
  server.listen(8787, '127.0.0.1', () => console.log('Rachô API http://127.0.0.1:8787'));
  const stop = () => server.close(() => void db.close());
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
void start();
