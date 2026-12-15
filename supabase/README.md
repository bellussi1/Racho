# Supabase local do Rachô

Configuração local-first (Docker + Supabase CLI `3.6.0`). O projeto hospedado
(`bafotkzlvrdojmckdlyq`, `Racho`) está linkado para leitura/comandos locais, mas **não** recebe
schema/config/deploy sem aprovação explícita do usuário.

## Arquivos

- `config.jsonc` — configuração local (formato JSONC do CLI v3):
  - `schema_paths: ["./schemas/*.sql"]` (schema declarativo);
  - `api.auto_expose_new_tables: false` (novas tabelas não ficam expostas por padrão);
  - `auth.enable_signup: false` e provedor de e-mail desligado (o app usa Google/visitante próprio,
    sem Supabase Auth).
- `schemas/todos.sql` — tabela temporária de verificação `public.todos(title)`, RLS habilitado,
  policy de leitura pública e grants de escrita revogados.
- `migrations/` — migrations geradas pelo fluxo declarativo (`20261215223427_todos.sql` e
  `20261215224729_tighten_todos.sql`); aplicadas apenas no stack local.
- `seed.sql` — insere `Conexão Supabase funcionando` em `public.todos` se a tabela estiver vazia.
- `.temp/`, `.branches/` e `.gitignore` — estado local, nunca versionar.
- `.env.local` (raiz, gitignored) — `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `SUPABASE_JWKS_URL` e campos vazios para `SUPABASE_SECRET_KEY`/`SUPABASE_DB_PASSWORD` (o agente não
  lê esse arquivo; o usuário preenche segredos pelos links do dashboard).

## Comandos (CLI v3.6)

```powershell
pnpm.cmd exec supabase status
pnpm.cmd exec supabase start
pnpm.cmd exec supabase db schema declarative sync -f <nome> --apply
pnpm.cmd exec supabase migration up --yes
pnpm.cmd exec supabase db query "select id, title from public.todos;"
pnpm.cmd exec supabase db advisors --type all
pnpm.cmd exec supabase db push --dry-run --remote=bafotkzlvrdojmckdlyq
```

- `--remote` substitui os antigos `--linked`/`--project-ref`; `supabase db query` usa o stack local
  por padrão.
- Antes de qualquer alteração hospedada: mostrar o diff, explicar o impacto e aguardar OK; então
  usar `--remote=bafotkzlvrdojmckdlyq` explícito com `--yes`.
- Segurança: toda tabela em `public` precisa de RLS, grants mínimos e policies testadas; não expor
  dados do app a `anon`/`authenticated` sem policy intencional. `SUPABASE_SECRET_KEY` e
  `SUPABASE_DB_PASSWORD` nunca vão para o bundle/git.

## Conexão pelo app

O app consulta `GET /api/supabase/config` (apenas URL + publishable key públicas) e usa
`@supabase/supabase-js` no `SupabaseService`; o card “Conexão Supabase” no Perfil lê a primeira linha
de `public.todos`. Remover o card/tabela quando o usuário decidir (tabela é temporária de teste).
