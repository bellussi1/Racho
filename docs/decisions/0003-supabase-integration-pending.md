# 0003 - Integração Supabase (projeto Racho) - local-first

- **Status:** Aceita para o ambiente local; mudanças no projeto hospedado continuam pendentes de
  login/OAuth e aprovação explícita.
- **Data:** 2026-12-15
- **Relacionadas:** `docs/DEPLOYMENT.md` §5, `docs/DATABASE_STANDARDS.md`, `docs/MCP_SETUP.md`,
  `docs/ARCHITECTURE.md`, `supabase/README.md`, `opencode.json`.

## Contexto

O usuário forneceu os dados públicos do projeto hospedado **Racho**
(`project_ref=bafotkzlvrdojmckdlyq`, URL `https://bafotkzlvrdojmckdlyq.supabase.co`), pediu plano
antes de qualquer alteração e decidiu: **primeiro local, conectando tudo que for possível**
(CLI, stack Docker, MCP local, `.env.local`, cliente Angular, leitura de validação). Também pediu
reavaliação dos MCPs/Skills do Supabase e reorganização da arquitetura do frontend.

Ambiente na decisão: Docker Desktop ativo (engine 29.8.2), CLI Supabase v3.6.0 instalada como
devDependency, `supabase init` executado (config v3 em JSONC), stack local em `127.0.0.1:54321`
(API/MCP) e `54322` (Postgres), banco `public` vazio.

## Decisão

1. **Local-first:** todo o fluxo (migrations, RLS, leitura no app) roda no stack local; nenhum
   recurso do projeto hospedado foi alterado. Push remoto exige `supabase login`/OAuth e OK
   explícito.
2. **CLI e scripts:** `supabase` v3.6.0 como devDependency; scripts `pnpm db:start|stop|status|reset|new|migrate|types`
   e `pnpm env:sync`; sintaxe v3 (`supabase migration new/up`, `--remote=<ref>` no futuro).
3. **MCP e Skills:** MCP `supabase-local` (`http://127.0.0.1:54321/mcp`, `oauth:false`,
   `protocol:legacy`, 14 ferramentas) validado com `get_project_url`, `list_migrations` e
   `list_tables`; escritas (`apply_migration`, `execute_sql`) ficam em `ask` e negadas para
   agentes de revisão/auditoria. O plugin `supabase-community/supabase-plugin` não lista OpenCode
   como agente suportado e suas partes (MCP + Skills `supabase`/`supabase-postgres-best-practices`)
   já estão instaladas — não duplicar. MCP hospedado `supabase` e `personal_supabase` seguem
   `AUTH_REQUIRED`.
4. **Ambiente do cliente:** `.env.local` (gitignored) guarda URL, publishable key, JWKS e campos
   vazios de segredos para o usuário; `scripts/sync-env.mjs` gera
   `src/environments/supabase.generated.ts` (gitignored) apenas com URL + publishable key.
   Segredos nunca entram no bundle.
5. **Cliente Angular:** não há cliente Supabase nem painel de teste na UI; a validação inicial
   (`SupabaseService` + `features/supabase-status`, com `@supabase/supabase-js` lazy) foi
   **removida** em 2026-12-15 a pedido do usuário. O SDK será readicionado apenas na fase de
   produção (ADR 0004, Supabase Auth/Storage).
6. **Validação mínima (concluída e removida):** a migration temporária `20261215164333_create_todos_table.sql`
   (`public.todos`, RLS de leitura pública) e a linha de teste foram removidas; o banco local foi
   resetado (`public` vazio, 0 migrations). O MCP `supabase-local` foi validado com
   `get_project_url`, `list_tables` e `list_migrations`; não há tabela de teste no app.
7. **Arquitetura do frontend:** `src/app/` reorganizado em `core/`, `layouts/`, `features/` e
   `shared/`; estilos em `src/styles/` (`index.scss`, `public.scss`); rotas lazy, aliases de
   componente e docs/skills/agentes atualizados.
8. **Convivência com a API local:** o núcleo do produto continua na API Node + PGlite
   (`server/`); a integração Supabase é incremental e não há migração big-bang.

## Consequências

- O ambiente local está conectado ponta a ponta; o app funciona mesmo sem `.env.local`
  (env gerada com strings vazias e serviço indicando "não configurado").
- O projeto hospedado permanece intocado até o usuário rodar `supabase login`, autorizar OAuth
  no MCP `supabase` (se quiser) e aprovar mudanças remotas (migrations/RLS/deploy).
- A UI não mostra status/conexão Supabase local; o stack local fica restrito a CLI/MCP de
  desenvolvimento. O projeto hospedado segue vazio e intocado até a Fase 1 do ADR 0004.
- Auth (Google/magic link), Storage, Realtime e Edge Functions ainda não foram implementados;
  seguem no plano de produção (ADR 0004).
