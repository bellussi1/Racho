# Active Context — Rachô

Última atualização: **2026-12-15** (backend de produção publicado: Cloudflare Worker + D1,
autenticação visitante + Google OAuth direto sem Supabase Auth, API `/api/*` ativa em
`https://racho.bellussi.dev`).

## Estado atual

- **Arquitetura frontend:** `AppShellComponent` é layout/navegação (sidebar, header, sync, tema,
  `<router-outlet>`, `<app-workspace-dialogs>` quando autenticado ou landing/welcome). Rotas reais:
  `/` dashboard, `/groups`, `/groups/:id`, `/activity`, `/profile` (lazy via `loadComponent`);
  páginas públicas preservadas e 13 rotas SSG/SEO intactas. Botão voltar, reload e deep links
  funcionam; `pnpm test:pwa` valida isso no build de produção.
  - `features/dashboard`, `features/groups` (`groups-page`, `group-page`), `features/activity`,
    `features/profile`, `features/workspace` (`WorkspaceService` + `WorkspaceDialogsComponent`),
    `features/expenses`, `features/settlements`, `features/import-export`, `features/reports`,
    `features/welcome`, `features/calculators/<slug>`, `features/content`.
  - `core/state/group-view.service.ts`, `projections.ts`, `activity.ts`, `debounced-query.ts`,
    `core/theme/`, `shared/theme-toggle/`, `shared/handoff/`, `shared/utilities/qr.ts`.
  - `styles/{index,app-ui,public}.scss`.
- **Backend compartilhado:** `server/core.ts` implementa o contrato REST com Web Request/Response,
  Zod (`writeSchema`/`checkChanges`), idempotência (`operationId`/`replay`), concorrência
  (`baseVersion`/409), convites, histórico e autorização por participante. Adaptadores:
  - `server/worker.ts` aceita `HYPERDRIVE`/`SUPABASE_DB_URL` via `server/postgres.ts` (`pg`) ou
    mantém `createD1Adapter` como fallback no Cloudflare Worker `racho`;
  - `server/api.ts` usa Postgres (`SUPABASE_DB_URL`) quando configurado ou `node:sqlite` em
    `.racho-data/racho.sqlite` como fallback local/testes; `pnpm dev` detecta o Supabase local.
  - Schema SQLite em `server/schema.sql` e schema Postgres/Supabase em
    `supabase/schemas/app.sql` (migrations aplicadas local e hospedado; RLS habilitado em todas as
    tabelas, sem grants/policies para `anon`/`authenticated`; advisors sem problemas).
- **Auth (ADR 0005):** apenas **visitante** (`POST /api/session`) ou **conta Google** via OAuth
  direto no Worker (`GET /api/auth/config`, `POST /api/auth/google/start`,
  `GET /api/auth/google/callback`, `POST /api/auth/exchange`). `POST /api/account` e
  `POST /api/login` foram removidos (404); sem scrypt/senha/Supabase Auth. Entrar com Google por
  uma sessão de visitante vincula a identidade preservando `userId`, grupos e histórico. O botão
  Google só aparece quando `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` estão configurados.
- **Produção:** Worker `racho` em `https://racho.bellussi.dev` (Static Assets + `run_worker_first:
["/api/*"]`), binding D1 `DB` → `racho-db` (SQLite gerenciado, ENAM), `APP_ORIGIN` var.
  Frontend, calculadoras, SEO/GEO, PWA, `/api/*`, sessão visitante, grupos, convites, histórico e
  logout estão ativos. **Google em produção ainda não está ativo**: faltam criar OAuth Client no
  Google Cloud e rodar `wrangler secret put GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`; redirect URI
  `https://racho.bellussi.dev/api/auth/google/callback`.
- **Supabase:** projeto `Racho` (`bafotkzlvrdojmckdlyq`) linkado; stack local ativo; Auth hospedado
  endurecido (site_url/redirects de produção, signup/e-mail desligados); schema de aplicação
  aplicado local e hospedado com RLS fechado e advisors limpos; adaptador Postgres validado no app
  local (E2E 22/22). Produção ainda usa D1 até configurar `SUPABASE_DB_URL`/Hyperdrive e migrar os
  dados atuais do D1. Supabase Auth não é usado (login Google/visitante próprio permanece).
- **Performance/memoização:** `Store` preserva referência de grupos inalterados, salva só o grupo
  alterado e evita `toArray()` completo; projeções incrementais (100 grupos: 1 recalculado/99
  reutilizados); dashboard usa `recentActivity`; busca com debounce.
- **Tema/UX:** `ThemeService` + `app-theme-toggle` no app/landing/público + `public/theme-init.js`;
  Perfil com `system/light/dark`; despesa com datalist, “Todos”/“Só eu”, último grupo; atalhos `n` e
  `/`.
- **Formulários/movimento/header/rotas:** controles próprios (`app-select`, `app-checkbox`,
  `app-datetime`, dropzone CSV, busca e tokens `--field*`); landing com sublinhado desenhado,
  entrada escalonada e parallax rAF no `.scene`; rateio com partes `white-space: nowrap`; header
  pill sticky com megamenu “Calculadoras grátis” de largura total (8 rotas free com descrições) e
  menu mobile acessível; troca de rotas com View Transitions + restauração de scroll + barra de
  progresso para chunks lazy >120 ms (respeita reduced-motion).
- **Ilustrações/cards/favicon:** `public/illustrations/*.svg` no topo das calculadoras, no cache
  offline do SW e na geração dos 6 cards OG/Twitter (`pnpm assets`); `rio.svg` na landing/dashboard;
  `favicon.ico` multi-tamanho gerado de `logo.svg`.
- **PWA:** `scripts/optimize-sw.mjs` mantém precache essencial e chunks públicos lazy;
  `pnpm test:pwa` valida rotas/voltar/reload/deep-link, offline de grupo/despesa e cache lazy.
- **MCPs/Skills:** Cloudflare, GitHub, angular-cli, context7, deepwiki, chrome-devtools e Supabase
  (legado) conectados; skills `racho-*` + externas em `.agents/skills/`.

## Evidências recentes (2026-12-15)

| Verificação              | Resultado real                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm validate`          | exit 0: Prettier OK, ESLint 0 warnings, typecheck OK, Vitest **43/43 (9 arquivos)**, depcruise 65 módulos/155 deps/0 violações.                                          |
| `pnpm test:api`          | exit 0: **3/3** (visitante/grupos/convites/concorrência; Google OAuth mockado com vínculo; reabertura SQLite).                                                           |
| `pnpm build`             | exit 0: 13 rotas SSG; inicial **530,16 kB / 147,48 kB gzip**; SW 33 URLs precache + 7 chunks públicos lazy.                                                              |
| `pnpm test:e2e:chromium` | exit 0: **22/22** (fluxos, sync/offline, público, axe WCAG 2.2 AA, megamenu, login Google condicional e retorno de auth).                                                |
| `pnpm test:pwa`          | exit 0: rotas/voltar/reload/deep-link + PWA offline de grupo/despesa + chunk público lazy (`lazyBefore 0 → lazyAfter 2`).                                                |
| Produção                 | Worker `racho` com API `/api/*` + D1 `racho-db`; smoke real de sessão visitante, criação/edição de grupo, convite, join, histórico, logout e limpeza dos dados de teste. |
| Qualidade                | `check:unused`, `check:secrets`, `check:security` OK; sem violações axe no Chromium.                                                                                     |

## Pendências / próximos passos

1. **Ativar Google em produção (bloqueio externo):** criar OAuth Client no Google Cloud (escopos
   `openid email profile`, redirect URI `https://racho.bellussi.dev/api/auth/google/callback`) e
   configurar secrets do Worker. O código e os testes já estão prontos.
2. **Sessões/cookies:** token bearer continua em `localStorage` (offline/PWA); migrar para cookie
   HttpOnly no Worker ou storage seguro nativo, mantendo refresh da fila offline.
3. **Sync avançado/Realtime/Storage:** operation-based sync granular, ledger incremental, cursores/
   Realtime, anexos privados e exportação/backup automatizado do D1 permanecem pendentes.
4. **LGPD/backup:** exclusão automatizada de conta, retenção, canal de contato e teste real de
   restauração de backup do D1.
5. **Benchmarks completos:** matriz autenticada (5/20/100 grupos, 1k operações pendentes, rede
   móvel/CPU, campo); `pnpm bench` cobre projeções/incremental/atividade.
6. **CI/entrega:** workflows não rodaram em runner real; push/migração remota seguem exigindo
   autorização; Android/iOS bloqueados por JDK/SDK/Xcode.

## Ambiente e processos

- Windows 11, Node 24.13.0, pnpm 10.28.1, Docker Desktop ativo.
- Local: API Node + SQLite em `.racho-data/racho.sqlite`; testes usam `RACHO_DATA_DIR` temporário.
- Produção: Cloudflare Worker `racho`, D1 `racho-db` (ID `5d584f26-ebac-4561-95e9-14fe0119d363`),
  domínio `https://racho.bellussi.dev`.
- Portas 4200/4300/8787 livres ao final das verificações.

## Comandos rápidos

```powershell
pnpm.cmd validate
pnpm.cmd test:api
pnpm.cmd test:e2e:chromium
pnpm.cmd build
pnpm.cmd test:pwa
pnpm.cmd dev
pnpm.cmd deploy
```
