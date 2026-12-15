# Supabase — Rachô

Projeto hospedado linkado: `Racho` (`bafotkzlvrdojmckdlyq`, região us-west-2). Stack local via
Docker + Supabase CLI `3.6.0` (devDependency). O projeto hospedado estava vazio (0 tabelas) e
recebeu somente endurecimento de configuração/migration de segurança; nenhum dado de aplicação
foi enviado ainda.

## Estado atual

- **Configuração local (`config.jsonc`):**
  - `api.auto_expose_new_tables: false`;
  - Auth: `site_url`/redirects restritos a `https://racho.bellussi.dev`, signups desligados,
    provedor de e-mail desligado, MFA TOTP conforme produção (o app usa login Google/visitante
    próprio, sem Supabase Auth);
  - `schema_paths: ["./schemas/*.sql"]` (diretório pronto para o schema real).
- **Hospedado:** `supabase config push` aplicado (Auth sem signup/e-mail, `site_url` de produção,
  redirects restritos); `supabase config diff` retorna `[]`.
- **Migrations:** `20261215225609_revoke_rls_auto_enable_rpc.sql` (revoga `EXECUTE` de
  `public.rls_auto_enable()` para `public`/`anon`/`authenticated`) e
  `20261215230431_app_schema.sql` (schema real: `users`, `sessions`, `groups`, `revisions`,
  `invites`, `oauth_states`, `auth_codes`, `rate_limits`). Ambas aplicadas local e no hospedado via
  `db push --dry-run` + `--yes`. Todas as tabelas têm RLS habilitado, policies zero e nenhum grant
  para `anon`/`authenticated` (acesso apenas pelo servidor). `supabase db advisors --remote` →
  **No issues found**.
- **Teste de conexão:** tabela temporária `todos` + card no Perfil foram usados só para validar a
  leitura via app e removidos depois. O app foi validado contra o Postgres local do Supabase com o
  adaptador `server/postgres.ts` (E2E Chromium 22/22).
- **Backend:** `server/core.ts` fala SQL compactível com SQLite/D1 e Postgres (`db.dialect`);
  `server/api.ts` usa `SUPABASE_DB_URL` quando presente no `.env.local` (o `pnpm dev` detecta o stack
  local automaticamente) ou SQLite como fallback. `server/worker.ts` aceita `HYPERDRIVE` (ou
  `SUPABASE_DB_URL` secret) e mantém D1 como fallback até configurar a conexão de produção.
- **Segredos:** `.env.local` (gitignored) nunca é lido nem versionado; contém apenas variáveis
  públicas (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWKS_URL`) e campos vazios para o
  usuário preencher (`SUPABASE_SECRET_KEY`, `SUPABASE_DB_PASSWORD`) pelos links do dashboard.
  `SUPABASE_SECRET_KEY`/`SUPABASE_DB_PASSWORD` nunca vão para o bundle/git.

## Comandos (CLI v3.6)

```powershell
pnpm.cmd exec supabase status
pnpm.cmd exec supabase start
pnpm.cmd exec supabase migration new <nome>
pnpm.cmd exec supabase migration up --yes
pnpm.cmd exec supabase db push --dry-run --remote=bafotkzlvrdojmckdlyq
pnpm.cmd exec supabase config diff
pnpm.cmd exec supabase db advisors --remote=bafotkzlvrdojmckdlyq
```

- `--remote` substitui os antigos `--linked`/`--project-ref`; `db query` usa o stack local por
  padrão.
- Antes de qualquer alteração hospedada: mostrar o diff, explicar o impacto e aguardar OK; então
  usar o ref explícito com `--yes`.
- Toda tabela em `public` precisa de RLS habilitado, grants mínimos e policies testadas. Como o
  login é Google/visitante próprio (sem Supabase Auth), tabelas de dados do app não devem ser
  expostas a `anon`/`authenticated`: o acesso será pelo Worker com credencial de servidor.

## Custo: somente plano Free

- Projeto no **Supabase Free ($0)**: 500 MB de banco, 5 GB de egress, 1 GB de Storage, 50.000 MAU,
  até 2 projetos ativos; **pausa após 1 semana sem atividade** (dados preservados; despausa grátis
  no dashboard). Não contratar Pro, IPv4 add-on, PITR, read replicas, custom domain add-on nem
  image transformations.
- **Cloudflare Workers Free ($0)** + **D1 Free** (5M linhas lidas/dia, 100k escritas/dia, 5 GB) +
  **Hyperdrive Free** (100k queries/dia; sem assinatura paga necessária). No plano Free, excedentes
  falham/param em vez de gerar cobrança; assets estáticos são livres e ilimitados.
- Backups gratuitos: exportar via CLI (`supabase db dump`/`wrangler d1 export`), sem PITR pago.

## Próxima integração (requer segredo/OK)

O schema hospedado está criado e vazio com RLS fechado. Para o Worker de produção passar a usar
esse Postgres (e depois migrar os dados atuais do D1), falta configurar a credencial de servidor:
adicione `SUPABASE_DB_URL` no `.env.local` com a connection string do projeto (senha em
https://supabase.com/dashboard/project/bafotkzlvrdojmckdlyq/database/settings) ou o secret
correspondente no Worker; então criamos o Hyperdrive/secret e fazemos a migração de dados com OK
explícito. `SUPABASE_SECRET_KEY`/`SUPABASE_DB_PASSWORD` nunca vão para o frontend/git.
