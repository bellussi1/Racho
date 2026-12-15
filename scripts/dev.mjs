// Sobe API local (PGlite em .racho-data) e o dev server Angular juntos.
// Uso: pnpm dev
import { spawn, spawnSync } from 'node:child_process';

spawnSync(process.execPath, ['scripts/sync-env.mjs'], { stdio: 'inherit' });

const shell = process.platform === 'win32';
const npx = shell ? 'npx.cmd' : 'npx';
const children = [
  spawn(npx, ['tsx', 'server/index.ts'], { stdio: 'inherit', shell }),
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
