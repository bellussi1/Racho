// Gera src/environments/supabase.generated.ts a partir de .env.local.
// Apenas variáveis públicas (URL e publishable key) são expostas ao bundle Angular.
// Segredos (SUPABASE_SECRET_KEY, SUPABASE_DB_PASSWORD) nunca são lidos aqui.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(root, '.env.local');
const target = resolve(root, 'src/environments/supabase.generated.ts');

function parseEnv(text) {
  const values = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

const env = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')) : {};
const content = `// GERADO por scripts/sync-env.mjs — não editar nem versionar.
// Apenas variáveis públicas (URL e publishable key). Segredos ficam fora do bundle.
export const SUPABASE_ENV = {
  url: ${JSON.stringify(env.SUPABASE_URL ?? '')},
  publishableKey: ${JSON.stringify(env.SUPABASE_PUBLISHABLE_KEY ?? '')},
} as const;
`;
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, content, 'utf8');
const configured = Boolean(env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY);
console.log(
  `env:sync -> Supabase ${configured ? 'configurado (variáveis públicas)' : 'não configurado (sem .env.local)'}`,
);
