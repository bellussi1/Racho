// Sobe API local (SQLite em .racho-data) e o dev server Angular juntos.
// Uso: pnpm dev
import { execFileSync, spawn } from 'node:child_process';

const shell = process.platform === 'win32';
const npx = shell ? 'npx.cmd' : 'npx';
let databaseUrl = process.env['SUPABASE_DB_URL'] ?? '';
if (!databaseUrl) {
  try {
    const output = execFileSync(
      shell ? 'pnpm.cmd' : 'pnpm',
      ['exec', 'supabase', 'status', '--output-format', 'json'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], shell },
    );
    const status = JSON.parse(output.slice(output.indexOf('{')));
    if (typeof status.DB_URL === 'string') databaseUrl = status.DB_URL;
  } catch {
    // Stack local do Supabase desligado: a API usa SQLite local.
  }
}
const apiEnv = { ...process.env };
if (databaseUrl) apiEnv['SUPABASE_DB_URL'] = databaseUrl;
const children = [
  spawn(npx, ['tsx', 'server/index.ts'], { stdio: 'inherit', shell, env: apiEnv }),
  spawn(npx, ['ng', 'serve', '--port', '4200'], { stdio: 'inherit', shell }),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  setTimeout(() => process.exit(code), 300);
}

for (const child of children) {
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(
        `Processo encerrado (código ${code ?? 'desconhecido'}). Encerrando o ambiente.`,
      );
      stop(code ?? 1);
    }
  });
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
