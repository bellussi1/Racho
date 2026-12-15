# Active Context — Rachô

Última atualização: **2026-12-15** (Fase 2: App Shell virou layout/navegação com rotas lazy reais,
páginas e diálogos extraídos para features, projeções incrementais por grupo, Store com
referências estáveis, atividade/busca otimizadas e teste automatizado de rotas/PWA offline).
Antes: polish de tema/performance/PWA e fundação de engenharia + Supabase local/MCPs + ADR 0004.

## Estado atual

- **Arquitetura frontend:** `AppShellComponent` é só layout/navegação (sidebar, header, sync, tema,
  `<router-outlet>`, `<app-workspace-dialogs>` quando autenticado ou landing/welcome). Rotas reais:
  `/` dashboard, `/groups`, `/groups/:id`, `/activity`, `/profile` (lazy via `loadComponent`);
  páginas públicas preservadas e 13 rotas SSG/SEO intactas. Botão voltar, reload e deep links
  funcionam; `pnpm test:pwa` valida isso no build de produção.
  - `features/dashboard`, `features/groups` (`groups-page`, `group-page`), `features/activity`,
    `features/profile`, `features/workspace` (`WorkspaceService` + `WorkspaceDialogsComponent`),
    `features/expenses`, `features/settlements`, `features/import-export`, `features/reports`,
    `features/welcome`, `features/calculators/<slug>`, `features/content`.
  - `core/state/group-view.service.ts` (grupos ordenados/favoritos, projeções, resumo),
    `core/state/projections.ts` (`createProjectionIndex` incremental por referência de grupo +
    `projectGroup`), `core/state/activity.ts` (`recentActivity` O(n·limit) sem montar busca/ordenar
    tudo, `filterActivity`), `core/state/debounced-query.ts` (140 ms), `core/theme/`,
    `shared/theme-toggle/`, `shared/handoff/`, `shared/utilities/qr.ts`.
  - `styles/{index,app-ui,public}.scss`.
- **Performance/memoização:** `Store` preserva a referência de grupos inalterados entre polls,
  salva/atualiza apenas o grupo alterado (sem `toArray()` completo a cada sync/save) e evita
  atualizar `groups` se nada mudou; projeções são recalculadas só para o grupo alterado
  (100 grupos: 1 recalculado/99 reutilizados em alteração local); dashboard usa `recentActivity`
  (5 últimas) sem indexar histórico completo; busca com debounce e histórico filtrado só na página.
- **Tema/UX:** `ThemeService` + `app-theme-toggle` no app/landing/público + `public/theme-init.js`
  sem flash (CSP self); Perfil usa `value="system"` (além de light/dark); despesa mantém datalist de
  descrições, “Todos”/“Só eu”, último grupo usado; `AppShell` mantém atalhos `n` e `/` (busca em
  `/activity`).
- **Formulários/movimento/header:** controles visuais próprios (`app-select`, `app-checkbox`,
  `app-datetime`, dropzone CSV, wrapper de busca e tokens `--field*`); landing com sublinhado
  desenhado, entrada escalonada e parallax rAF no `.scene` fora do `NgZone`; partes do rateio com
  `white-space: nowrap` para não quebrar valores monetários em colunas estreitas; header pill sticky
  translúcido na landing e nas páginas públicas, com megamenu “Calculadoras grátis” no desktop
  ocupando toda a largura do container e menu mobile acessível na landing, listando as 8 rotas free
  (dividir contas e casa/viagem) com descrições curtas. Detalhes em `docs/DESIGN_SYSTEM.md`.
- **Ilustrações/cards/favicon:** as artes vetoriais atualizadas (`public/illustrations/*.svg`)
  entraram no topo das calculadoras (notinha, restaurante, churrasco, casa, viagem), no cache
  offline do SW e na geração dos 6 cards OG/Twitter (`pnpm assets`); `rio.svg` continua na landing e
  no dashboard. O mesmo `pnpm assets` agora gera `public/favicon.ico` multi-tamanho (16/32/48) a
  partir do símbolo da marca, coberto por teste E2E do arquivo servido.
- **PWA:** `scripts/optimize-sw.mjs` mantém no precache inicial **34 URLs (28 JS)** — app shell +
  todas as rotas/features essenciais do app + QR/Pix + `theme-init.js` — e deixa **7 chunks
  públicos (82,2 kB)** de calculadoras/conteúdo em `lazy-code` sob demanda. `ngsw.index=/index.html`
  corrige reload offline. `pnpm test:pwa` (build + preview + API temporária) verifica instalação/
  ativação do SW, rotas/voltar/reload/deep-link, reload offline de `/groups/:id`, modal de despesa
  offline e cache lazy público sob demanda.
- **Backend/segurança:** API local Node+PGlite (`server/`) mantém contrato/Zod/RLS/idempotência;
  snapshot JSONB, sync por grupo a cada 7 s e token em `localStorage` permanecem. Arquitetura-alvo
  ADR 0004 (Supabase hospedado + Cloudflare Worker Hono) **não implementada** nesta sessão:
  bloqueada por `supabase login`/OAuth e OK explícito para mudanças remotas; operação incremental/
  Realtime/cookies HttpOnly/Storage/rate limit distribuído ficam DEFERRED/BLOCKED.
- **SEO/GEO e mídia:** cards OG/Twitter 1200×630 por rota (`og-image`, `og-calculadoras`, `og-restaurante`, `og-churrasco`, `og-casa`, `og-viagem`) gerados por `pnpm assets`; `og:image:width/height/type/alt`, `twitter:image:alt`, favicons 32/96/SVG/ICO e PWA 192/512/maskable; `robots.txt` com regras explícitas para crawlers de IA (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot etc.) bloqueando `/api`, `/groups`, `/activity`, `/profile`; `llms.txt`, sitemap com `lastmod`/`image:image`, JSON-LD WebApplication/WebSite/Organization + FAQ/Breadcrumb; headers/cache validados em produção.
- **Domínio/produção:** frontend estático **publicado** em `https://racho.bellussi.dev` no
  Cloudflare Worker `racho` (Static Assets; `wrangler.jsonc`, custom domain/AAAA `100::` proxied na
  zona `bellussi.dev`, fallback SPA, CSP/_headers validados em produção, `pnpm deploy`). A API
  `/api/*` continua local (Node+PGlite), então fluxos autenticados ainda não funcionam no domínio
  publicado; Supabase hospedado segue vazio/intocado e Worker Hono/Auth é a próxima etapa (ADR 0004).
- **MCPs/Skills:** `angular-cli`, `context7`, `deepwiki`, `chrome-devtools`, `supabase-local`,
  `supabase`, `personal_supabase`, Cloudflare e GitHub conectados; escritas MCP Supabase em `ask`;
  skills `racho-*` + externas em `.agents/skills/`.
- **Decisão de auth (ADR 0005):** identidade será **convidado ou Google Auth** via Supabase Auth,
  sem login/senha próprio; entrar com Google vincula a conta anônima. **Ainda não implementado nem
  ativo em produção**, pois exige Supabase hospedado + Worker API + OAuth client Google e OK remoto.

## Evidências recentes (2026-12-15)

| Verificação                       | Resultado real                                                                                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm validate`                   | exit 0: Prettier OK, ESLint 0 warnings, typecheck OK, Vitest **43/43 (9 arquivos)**, depcruise 60 módulos/148 deps/0 violações.                                                                        |
| `pnpm test:api` / `test:coverage` | API 2/2; coverage exit 0 com thresholds do domínio.                                                                                                                                                    |
| `pnpm build`                      | exit 0: 13 rotas SSG; inicial **528,43 kB / 146,85 kB gzip**; SW 33 URLs precache + 7 chunks públicos lazy.                                                                                            |
| `pnpm test:e2e:chromium`          | exit 0: **19/19** (fluxos, sync/offline, público, axe WCAG 2.2 AA), incluindo rateio da landing, menu de calculadoras e menu mobile do header.                                                         |
| `pnpm test:pwa`                   | exit 0: rotas/voltar/reload/deep-link + PWA offline de grupo/despesa + chunk público lazy (`lazyBefore 0 → lazyAfter 2`).                                                                              |
| `pnpm bench`                      | projeções 12×–101× (microbenchmark); incremental 100 grupos: 13,06 ms→0,13 ms e 1 recalculado/99 reutilizados; `recentActivity` 1,94 ms vs histórico completo 2,49 ms / busca 18,12 ms (10k despesas). |
| Qualidade                         | `check:unused`, `check:secrets`, `check:security` OK; `gitleaks` sem leaks; visual audit/e2e axe sem violations no Chromium.                                                                           |

## Pendências / próximos passos

1. **Backend/sync da Fase 2:** operation-based sync, entidades normalizadas/ledger incremental,
   cursores/Realtime, fila granular por operação e conflito sem bloquear grupos exigem backend
   definitivo (ADR 0004) e migração de protocolo — DEFERRED/BLOCKED por credenciais/OK remoto.
2. **Worker Hono + PostgreSQL/Supabase Auth/RLS/Storage/rate limit distribuído:** não implementado;
   primeiro passo manual: `pnpm.cmd exec supabase login` + OAuth MCP `supabase` + OK explícito para
   schema/RLS remoto; depois Worker local com testes.
3. **Segurança de sessão:** token em `localStorage` continua; migrar para Supabase Auth/cookies
   HttpOnly (web) e storage seguro nativo; logout offline já funciona com fila vazia; conflito
   ainda descarta grupo inteiro mediante confirmação (resolver por operação é parte do item 1).
4. **Benchmarks completos:** ampliar matriz autenticada (5/20/100 grupos na UI, 1k/1k operações
   pendentes, rede móvel/CPU throttling, cold/warm start, INP/LCP de campo); `pnpm bench` cobre
   projeções/incremental/atividade e `docs/BENCHMARKS.md` registra o medido.
5. **PWA:** atualização de versão do SW ainda não tem teste automatizado dedicado (instalação/
   reload offline/deep-link cobertos por `test:pwa`); Capacitor status bar bloqueada por build nativo.
6. **CI/entrega:** workflows não rodaram em runner real; frontend já publicado em
   `racho.bellussi.dev`; falta publicar API/backend; push/migração remota seguem exigindo autorização
   explícita.

## Ambiente e processos

- Windows 11, Node 24.13.0, pnpm 10.28.1, Docker Desktop ativo, Supabase CLI v3.6.0.
- `.racho-data` local foi movido para backup no temp após corrupção por kill forçado do PGlite
  (backups em `%TEMP%\racho-data-backup-*`); testes/scripts usam `RACHO_DATA_DIR` temporário
  (`scripts/pwa-test.mjs` cria e remove o seu). `.env.local` e env gerada são gitignored.
- Portas 4200/4300/8787 livres ao final das verificações.

## Comandos rápidos

```powershell
pnpm.cmd validate
pnpm.cmd test:e2e:chromium
pnpm.cmd build
pnpm.cmd test:pwa
pnpm.cmd bench
pnpm.cmd dev
```
