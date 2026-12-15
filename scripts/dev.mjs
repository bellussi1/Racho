// Sobe o dev server Angular do app local (os dados ficam no IndexedDB do navegador).
// Uso: pnpm dev
import { spawn } from 'node:child_process';

const shell = process.platform === 'win32';
const npx = shell ? 'npx.cmd' : 'npx';
const ng = spawn(npx, ['ng', 'serve', '--port', '4200'], { stdio: 'inherit', shell });

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  ng.kill();
  setTimeout(() => process.exit(code), 300);
}

ng.on('exit', (code) => {
  if (!stopping) {
    console.error(`Processo encerrado (código ${code ?? 'desconhecido'}).`);
    stop(code ?? 1);
  }
});
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
