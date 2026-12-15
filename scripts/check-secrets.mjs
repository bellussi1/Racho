// Verificação leve de segredos antes do commit (complementa o gitleaks no CI).
// Uso: node scripts/check-secrets.mjs [--staged]
// Nunca imprime o valor do segredo: apenas arquivo, linha e tipo.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const staged = process.argv.includes('--staged');
const binaryExtensions = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|jar|zip|pdf|mp4|webm)$/i;
const skippedPaths = /^(pnpm-lock\.yaml|docs\/|screenshots\/|\.env\.example$)/;

const patterns = [
  ['chave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['token Supabase secret', /\bsb_secret_[A-Za-z0-9_-]{16,}/],
  ['token GitHub', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/],
  ['token Anthropic/OpenAI', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}\b/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\b/],
  ['service role em arquivo', /service_role\s*[:=]\s*["'][A-Za-z0-9._-]{20,}["']/],
];

function listFiles() {
  const args = staged
    ? ['diff', '--cached', '--name-only', '--diff-filter=ACM', '-z']
    : ['ls-files', '-z'];
  return execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
}

const findings = [];
for (const file of listFiles()) {
  if (skippedPaths.test(file) || binaryExtensions.test(file)) continue;
  let content;
  try {
    if (statSync(file).size > 1_000_000) continue;
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  const lines = content.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const [name, pattern] of patterns) {
      if (pattern.test(line)) findings.push({ file, line: index + 1, name });
    }
  });
}

// Arquivos .env versionados (exceto o exemplo) são proibidos.
if (!staged) {
  const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split(/\r?\n/);
  for (const file of tracked) {
    if (/(^|\/)\.env(\.|$)/.test(file) && !file.endsWith('.env.example')) {
      findings.push({ file, line: 0, name: 'arquivo .env versionado' });
    }
  }
}

if (findings.length) {
  console.error('Possíveis segredos encontrados:');
  for (const finding of findings) {
    console.error(`- ${finding.file}${finding.line ? ':' + finding.line : ''} (${finding.name})`);
  }
  process.exit(1);
}
console.log(`check-secrets: OK (${staged ? 'arquivos staged' : 'arquivos versionados'})`);
