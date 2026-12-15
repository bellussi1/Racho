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
- **Migrations:** `20261215225609_revoke_rls_auto_enable_rpc.sql` — revoga `EXECUTE` de
  `public.rls_auto_enable()` para `public`/`anon`/`authenticated`, mantendo o event trigger padrão
  funcionando como `postgres`. Aplicada local e no hospedado via `db push --dry-run` + `--yes`.
  `supabase db advisors --remote` → **No issues found**.
- **Teste de conexão:** tabela temporária `todos` + card no Perfil foram usados só para validar a
  leitura via app (linha lida com publishable key + RLS) e removidos depois, junto com o schema de
  teste, para não deixar superfície pública no produto. O banco local ficou vazio após
  `supabase db reset`.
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

## Próxima integração (requer decisão/segredos)

Para migrar dados reais para o Supabase Postgres/Storage/Realtime/Functions: definir as features,
preencher `SUPABASE_DB_PASSWORD` (ou `SUPABASE_SECRET_KEY`) no `.env.local`/secrets do Cloudflare
Worker pelos links do dashboard e aplicar schema/migrations com aprovação explícita.
