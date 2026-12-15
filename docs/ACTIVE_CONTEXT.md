# Active Context — Rachô

Última atualização: **2026-12-15** (removido o painel de teste local do Supabase da UI e a
migration temporária `todos`; domínio `https://racho.bellussi.dev` e ADR 0004: Supabase hospedado

- Cloudflare Worker/Hono). Histórico: Supabase local conectado, arquitetura feature-first, fundação
  de engenharia, MCPs, Skills e subagentes.

## Estado atual

- **Produto:** sem mudança de escopo funcional; núcleo local (Angular + API Node/PGlite) +
  13 rotas públicas pré-renderizadas + PWA.
- **Arquitetura do frontend:** `src/app/` em `core/` (`state`, `seo`), `layouts/` (`app-shell`,
  `public-layout`), `features/` (`welcome`, `expenses`, `settlements`, `reports`, `import-export`,
  `calculators/<slug>`, `content`) e `shared/` (`handoff`, `utilities`). Estilos em
  `src/styles/{index,public}.scss`.
- **Supabase local (ferramenta de desenvolvimento):** CLI v3.6.0 + Docker; stack em
  `127.0.0.1:54321` (API/Auth/MCP) e `54322` (Postgres). Banco `public` **vazio** (0 tabelas,
  0 migrations) depois do reset local; a migration temporária `todos`, o cliente Angular
  (`SupabaseService`) e o painel **Perfil → Conexão Supabase** foram **removidos** — a UI não expõe
  teste de conexão local. `.env.local` (gitignored) e `scripts/sync-env.mjs` (gera
  `src/environments/supabase.generated.ts` só com URL + publishable key) permanecem como
  infraestrutura para a integração hospedada futura.
- **MCPs/Skills:** `supabase-local` (stack local), `supabase` (projeto hospedado) e
  `personal_supabase` conectados; escritas do MCP hospedado e local (`apply_migration`,
  `execute_sql`, edge functions, branches) estão como `ask` no `opencode.json`. O MCP hospedado foi
  validado com leitura real: `get_project_url` → `https://bafotkzlvrdojmckdlyq.supabase.co`,
  `list_tables(public)` vazio, `list_migrations` 0, `list_branches` vazio. A CLI ainda não tem
  login (`AccessTokenRequiredError`); rodar `supabase login` para operações CLI. Plugin
  `supabase-community/supabase-plugin` não adotado; guia CLI v3.6 em
  `.agents/skills/supabase/references/cli-v3.6-guidance.md`.
- **Supabase hospedado (`bafotkzlvrdojmckdlyq`, plano Free):** **intocado**. Nenhuma migration,
  RLS ou deploy remoto foi aplicado; exige OK explícito do usuário. Alvo no ADR 0004.
- **Domínio e arquitetura de produção:** `SITE_URL` = `https://racho.bellussi.dev` em código,
  `index.html`, `sitemap.xml`, `robots.txt`, `_headers` e testes de SEO. Zona `bellussi.dev`
  ativa no Cloudflare (conta `Enzobellussi3@gmail.com's Account`), sem registro `racho`,
  Pages ou Worker do Rachô ainda; Wrangler CLI autenticado (`pages:write`). ADR 0004 define
  **Supabase hospedado (Postgres/Auth/Storage/Realtime) + API em Cloudflare Worker (Hono)**,
  preservando contrato REST/Zod/RLS e migrando para Supabase Auth (Google/magic link) de forma
  incremental.
- **Engenharia:** pnpm 10.28.1, TS strict, ESLint 9 flat, Prettier, Lefthook + Commitlint,
  dependency-cruiser, Knip, Vitest coverage (27 testes em 5 arquivos), Playwright, workflows
  quality/integration/security.

## Evidências recentes (2026-12-15)

| Verificação                        | Resultado real                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `pnpm validate`                    | exit 0: Prettier OK, ESLint 0 warnings, typecheck OK, Vitest 27/27 (5 arquivos), depcruise 0 violações.     |
| `pnpm build`                       | exit 0: 13 rotas pré-renderizadas; canonical/OG/JSON-LD e sitemap com `https://racho.bellussi.dev`.         |
| Dev local (`pnpm dev`)             | landing com canonical novo, fluxo convidado → dashboard OK, 0 erros de console; Perfil sem painel Supabase. |
| `tests/public.spec.ts`             | 8/8 no Chromium (canonical/OG `https://racho.bellussi.dev`).                                                |
| MCP `supabase` hospedado           | `get_project_url`, `list_tables` vazio, `list_migrations` 0, `list_branches` vazio.                         |
| MCP `supabase-local` + reset local | `list_tables(public)` vazio e `list_migrations` 0 após remover a migration `todos`.                         |

## Decisões

- ADR 0003: Supabase local-first (local como ferramenta de desenvolvimento; UI sem painel de teste).
- ADR 0004: produção com Supabase hospedado + API Cloudflare Worker (Hono); auth incremental
  (Google/magic link depois); frontend em `https://racho.bellussi.dev`.
- D-09: domínio `https://racho.bellussi.dev` centralizado em código/SEO/testes.
- Segredos nunca entram no bundle: apenas URL + publishable key via `scripts/sync-env.mjs`.
- `@supabase/supabase-js` foi removido por enquanto (sem consumidor no app); será readicionado na
  fase de produção com o cliente/Auth.

## Pendências / próximos passos executáveis

1. **Fase 1 do ADR 0004 (requer OK explícito):** autorizar mudanças remotas no projeto hospedado
   `bafotkzlvrdojmckdlyq`; opcionalmente rodar `pnpm.cmd exec supabase login` para a CLI. Depois:
   criar migration do schema real adaptada ao Supabase, testar localmente e aplicar remotamente
   com dry-run/aprovação.
2. **Fases 2-4 do ADR 0004:** Worker Hono + Postgres (Hyperdrive/pooler), Supabase Auth
   (Google/magic link), Storage/Realtime e publicação em `racho.bellussi.dev` com DNS/CNAME na
   zona `bellussi.dev` (Wrangler já autenticado; autorização explícita necessária).
3. **CI no GitHub:** validar workflows em runner real (requer push autorizado); atualizar
   `docs/TEST_MATRIX.md` com evidência do runner.
4. **Próximas features do produto:** ver `docs/IMPLEMENTATION_STATUS.md`.

## Ambiente e processos

- Windows 11, Node 24.13.0, pnpm 10.28.1, Docker Desktop ativo, Supabase CLI v3.6.0 (devDependency).
- Stack Supabase local vazio após reset; portas 4200/8787/4300 livres ao final das verificações.
- `.env.local` e `src/environments/supabase.generated.ts` são gitignored e não devem ser lidos por
  agentes; `.racho-data/` permanece local.

## Comandos rápidos

```powershell
pnpm.cmd validate
pnpm.cmd test:coverage
pnpm.cmd test:api
pnpm.cmd build
pnpm.cmd test:e2e:chromium
pnpm.cmd dev
pnpm.cmd env:sync
pnpm.cmd db:start
pnpm.cmd db:reset
pnpm.cmd db:status
```
