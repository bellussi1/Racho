# Active Context — Rachô

Última atualização: **2026-12-15** (domínio `https://racho.bellussi.dev` + direção de produção
ADR 0004: Supabase hospedado + Cloudflare Worker/Hono). Antes: Supabase local conectado +
reorganização feature-first do frontend; fundação de engenharia, MCPs, Skills e subagentes.

## Estado atual

- **Produto:** sem mudança de escopo funcional; núcleo local (Angular + API Node/PGlite) +
  13 rotas públicas pré-renderizadas + PWA.
- **Arquitetura do frontend:** `src/app/` reorganizado em `core/` (`state`, `seo`, `supabase`),
  `layouts/` (`app-shell`, `public-layout`), `features/` (`welcome`, `expenses`, `settlements`,
  `reports`, `import-export`, `calculators/<slug>`, `content`, `supabase-status`) e `shared/`
  (`handoff`, `utilities`). Estilos em `src/styles/{index,public}.scss`. Rotas lazy, imports, specs,
  `vitest.config.ts` coverage, docs, skills e agentes atualizados.
- **Supabase local (conectado):** CLI v3.6.0 + Docker Desktop (engine 29.8.2); `supabase init`
  gerou `supabase/config.jsonc` (JSONC no v3); stack em `127.0.0.1:54321` (API/Auth/MCP) e `54322`
  (Postgres). `.env.local` (gitignored) tem URL, publishable key, JWKS e campos vazios de segredos;
  `scripts/sync-env.mjs` gera `src/environments/supabase.generated.ts` (gitignored) só com URL +
  publishable key. `@supabase/supabase-js` 2.120.1 é carregado sob demanda (lazy) em
  `core/supabase/supabase.service.ts`; tela **Perfil → Conexão Supabase** lê a tabela `public.todos`.
  Migration `20261215164333_create_todos_table.sql`: RLS habilitado, policy/grant de leitura
  pública (`anon`, `authenticated`), sem escrita; 1 linha `Conectar o Rachô ao Supabase`. Tipos
  gerados em `core/supabase/database.types.ts` (ignorados por Prettier/ESLint).
- **MCPs/Skills:** `supabase-local` conectado e validado (`get_project_url`, `list_migrations`,
  `list_tables`); escritas `apply_migration`/`execute_sql` em `ask` no `opencode.json` e negadas
  para revisores/auditores. Plugin `supabase-community/supabase-plugin` não adotado (não suporta
  OpenCode e duplicaria MCP/Skills já instalados); guia oficial da CLI v3.6 salvo em
  `.agents/skills/supabase/references/cli-v3.6-guidance.md`. MCP hospedado `supabase` e
  `personal_supabase` conectados em 2026-12-15; este último é redundante com o do projeto (decidir).
- **Supabase hospedado (`bafotkzlvrdojmckdlyq`):** MCP autenticado e validado com leitura real:
  `get_project_url` → `https://bafotkzlvrdojmckdlyq.supabase.co`, `list_tables(public)` vazio,
  `list_migrations` 0, `list_branches` vazio. Projeto **intocado**; qualquer migration/RLS/deploy
  remoto exige OK explícito do usuário. A CLI ainda não tem login (`AccessTokenRequiredError`;
  `~/.supabase/access-token` ausente); usar `supabase login` para operações CLI. CLI v3 remoto usa
  `--remote=<ref|branch|url>` (não `--project-ref`/`--linked`).
- **Domínio e arquitetura de produção:** `SITE_URL` = `https://racho.bellussi.dev` em código,
  `index.html`, `sitemap.xml`, `robots.txt`, `_headers` e testes de SEO. Zona `bellussi.dev`
  ativa no Cloudflare (conta `Enzobellussi3@gmail.com's Account`), sem registro `racho` ainda;
  Wrangler CLI autenticado (`pages:write`). ADR 0004 aceita a arquitetura **Supabase hospedado
  (Postgres/Auth/Storage/Realtime) + API em Cloudflare Worker (Hono)**, preservando contrato REST/
  Zod/RLS e migrando para Supabase Auth (Google/magic link) de forma incremental; frontend estático
  em Cloudflare com `/api` na mesma origem. Publicação/DNS remotos ainda não executados.
- **Engenharia:** pnpm 10.28.1, TS strict, ESLint 9 flat, Prettier, Lefthook + Commitlint,
  dependency-cruiser, Knip, Vitest coverage, Playwright, workflows quality/integration/security.

## Evidências desta sessão (2026-12-15)

| Verificação                         | Resultado real                                                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm validate`                     | exit 0: Prettier OK, ESLint 0 warnings, typecheck OK, Vitest 32/32 (6 arquivos), depcruise 47 módulos / 92 deps / 0 violações.                    |
| `pnpm test:coverage`                | exit 0; thresholds do domínio mantidos; `SupabaseService` incluído na cobertura com spec dedicada.                                                |
| `pnpm test:api`                     | exit 0: 2/2 testes (PGlite descartável, RLS, convites, concorrência).                                                                             |
| `pnpm build`                        | exit 0: 13 rotas pré-renderizadas; bundle inicial 509,74 kB brutos / 142,21 kB gzip (Supabase lazy).                                              |
| `pnpm test:e2e` (3 browsers)        | exit 0: 45/45 (Chromium + Firefox + WebKit; 15 testes cada).                                                                                      |
| `pnpm check:unused`                 | exit 0 (Knip sem issues).                                                                                                                         |
| `pnpm check:secrets` / gitleaks     | `check-secrets` exit 0; `gitleaks git` sem leaks após allowlist de falso positivo em doc vendorizada (`.gitleaks.toml`).                          |
| `pnpm check:security`               | exit 0 (`pnpm audit --prod`: nenhuma vulnerabilidade conhecida).                                                                                  |
| Auditoria visual do painel Supabase | 320/390/1440 × claro/escuro: sem overflow horizontal, texto de conexão OK e linha `todos` visíveis em todos os 6 combos.                          |
| `supabase migration up`             | aplicou `20261215164333_create_todos_table.sql` no stack local.                                                                                   |
| MCP `supabase-local`                | `get_project_url` → `http://127.0.0.1:54321`; `list_migrations` → 1; `list_tables` → `public.todos`, RLS `true`, 1 linha.                         |
| Leitura real no app (Playwright)    | Fluxo landing → convidado → Perfil: seção exibiu "Conexão com o Supabase local OK." e a linha `Conectar o Rachô ao Supabase`; 0 erros de console. |
| `supabase stop` + `start` (backup)  | stack reiniciado preservando volume; migration list continua com `20261215164333`.                                                                |

## Decisões desta sessão

- ADR `docs/decisions/0003-supabase-integration-pending.md` atualizada para **Aceita (local-first)**;
  nome do arquivo mantido para não quebrar referências.
- Segredos nunca entram no bundle: apenas URL + publishable key via `scripts/sync-env.mjs`;
  `SUPABASE_SECRET_KEY`/`SUPABASE_DB_PASSWORD` ficam vazios para o usuário preencher.
- `supabase-js` lazy para preservar o budget de bundle inicial (~509 kB, antes ~506 kB).
- `todos` é tabela temporária de validação; manter ou remover exige decisão do usuário (remoção =
  nova migration, nunca editar a já aplicada).
- `src/styles.scss`/`src/public.scss` movidos para `src/styles/index.scss`/`public.scss`.

## Pendências / próximos passos executáveis

1. **Usuário decidir:** manter ou remover a tabela `public.todos` (e o componente de status no
   Perfil) após a validação de conexão.
2. **Fase 1 do ADR 0004:** MCP `supabase` hospedado já conectado e projeto vazio; falta o usuário
   autorizar explicitamente mudanças remotas (schema/RLS) e, se quiser usar a CLI, rodar
   `supabase login` no terminal. Depois revisar/aplicar migrations/RLS no projeto hospedado com
   dry-run + OK.
3. **Fases 2-4 do ADR 0004:** Worker Hono + Postgres (Hyperdrive/pooler), Supabase Auth
   (Google/magic link), Storage/Realtime e publicação em `racho.bellussi.dev` com DNS/CNAME na
   zona `bellussi.dev` (Wrangler já autenticado; autorização explícita ainda necessária).
4. **CI no GitHub:** validar workflows em runner real (requer push autorizado); atualizar
   `docs/TEST_MATRIX.md` com evidência do runner.
5. **Próximas features do produto:** ver `docs/IMPLEMENTATION_STATUS.md`.
6. **Dívida conhecida:** 29 alertas `tar` em devDependencies (aguardar upstream/Angular CLI; não
   usar `audit fix --force`); LHCI/Semgrep/OSV-Scanner adiados; E2E Chromium/Firefox/WebKit
   reexecutado (45/45) em 2026-12-15.

## Ambiente e processos

- Windows 11, Node 24.13.0, pnpm 10.28.1, Docker Desktop ativo, Supabase CLI v3.6.0 (devDependency).
- Stack Supabase local permanece ativo com volume preservado; portas 4200/8787/4300 livres ao
  final das verificações.
- Logs e `screenshots/`/`.playwright-cli/` são ignorados pelo git; `.env.local` e
  `src/environments/supabase.generated.ts` são gitignored e não devem ser lidos por agentes
  conforme regra do projeto. `.racho-data/` permanece local.

## Comandos rápidos

```powershell
pnpm.cmd validate
pnpm.cmd test:coverage
pnpm.cmd test:api
pnpm.cmd build
pnpm.cmd test:e2e:chromium
pnpm.cmd env:sync
pnpm.cmd db:start
pnpm.cmd db:migrate
pnpm.cmd db:status
```
