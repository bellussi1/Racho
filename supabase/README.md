# Supabase local do Rachô

Configuração local-first (Docker + Supabase CLI v3.6.0). O projeto hospedado
(`bafotkzlvrdojmckdlyq`) **não** é alterado sem aprovação explícita do usuário.

## Arquivos

- `config.jsonc` — configuração local (`supabase init`; CLI v3 usa JSONC). Auth aponta
  `site_url`/`additional_redirect_urls` para `http://localhost:4200`.
- `migrations/` — migrations SQL versionadas. Aplicadas apenas com `pnpm db:migrate`
  (`supabase migration up` no stack local) ou `pnpm db:reset` (recria o banco local).
- `.temp/` e `.gitignore` — estado local, nunca versionar.
- `.env.local` (na raiz, gitignored) — `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `SUPABASE_JWKS_URL` e campos vazios para `SUPABASE_SECRET_KEY`/`SUPABASE_DB_PASSWORD`
  (preenchidos manualmente pelo usuário quando necessário; o agente não lê esse arquivo).

## Comandos

```powershell
pnpm.cmd db:start          # sobe o stack local (127.0.0.1:54321 API/MCP, 54322 Postgres)
pnpm.cmd db:status         # status do stack
pnpm.cmd db:new <nome>     # cria migration versionada em supabase/migrations/
pnpm.cmd db:migrate        # aplica migrations locais
pnpm.cmd db:reset          # recria o banco local (destrutivo só no local)
pnpm.cmd db:types          # regenera src/app/core/supabase/database.types.ts
pnpm.cmd env:sync          # gera src/environments/supabase.generated.ts (só URL + publishable key)
pnpm.cmd db:stop           # para o stack preservando volumes (nunca use --no-backup sem OK)
```

`supabase stop --no-backup` apaga os dados locais; não use sem autorização explícita.

## Migrations

Ainda não há migrations de produto: o banco local `public` está vazio (0 tabelas) e a migration
temporária `todos` usada só para validar a conexão foi removida em 2026-12-15, junto com o painel
de teste da UI (`Perfil → Conexão Supabase` não existe mais). O schema real será criado na Fase 1
do ADR 0004 e testado localmente antes de qualquer aplicação no projeto hospedado (plano Free),
que segue vazio e intocado. Nunca edite uma migration já aplicada em ambiente compartilhado.

## Regras

- Segredos (`SUPABASE_SECRET_KEY`, `SUPABASE_DB_PASSWORD`, `SECRET_KEY`, `SERVICE_ROLE_KEY`,
  `JWT_SECRET`) nunca vão para o bundle nem para o git; apenas URL e publishable key são
  expostas ao cliente via `scripts/sync-env.mjs`.
- Toda tabela em schema exposto precisa de RLS + policies testadas.
- CLI v3.6: use `--remote=<ref|branch|url>` (não `--project-ref`/`--linked`); consulte
  `.agents/skills/supabase/references/cli-v3.6-guidance.md` e `supabase <cmd> --help`.
- MCP local (`opencode.json` → `supabase-local`, `http://127.0.0.1:54321/mcp`): leitura livre
  para agentes; `apply_migration`/`execute_sql` exigem aprovação (`ask`).
