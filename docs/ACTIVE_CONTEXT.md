# Active Context — Rachô

Última atualização: **2026-12-15** (polish de performance/UX/tema: projeções financeiras
memoizadas, ThemeService global com toggle, service worker seletivo com offline corrigido, busca
com debounce, otimizações no Store e UX da despesa; evidências em `docs/BENCHMARKS.md`).
Antes: domínio `https://racho.bellussi.dev`, ADR 0004 (Supabase hospedado + Worker Hono), Supabase
local/MCPs conectados, arquitetura feature-first e fundação de engenharia.

## Estado atual

- **Frontend:** Angular 21 standalone + signals; `src/app/` em `core/` (`state/{store,projections}`,
  `seo`, `theme`), `layouts/` (`app-shell`, `public-layout`), `features/` (`welcome`, `expenses`,
  `settlements`, `reports`, `import-export`, `calculators/<slug>`, `content`) e `shared/`
  (`handoff`, `theme-toggle`, `utilities/qr`). O App Shell ainda concentra navegação/dashboard/
  modais; rotas reais e extração de páginas seguem como próximo passo de arquitetura.
- **Performance/UX implementadas:** `projectGroup` calcula saldos/acertos uma vez por versão e
  alimenta dashboard/cartões/visão do grupo (sem `balances()` em loops de template); `ThemeService`
  (`light|dark|system`, persistência, mídia do sistema, storage entre abas, `theme-color`) +
  `app-theme-toggle` no app/landing/páginas públicas + `public/theme-init.js` sem flash; busca com
  debounce de 140 ms e atividade ordenada uma vez; `reconcile` com `Map`; logout offline quando a
  fila está vazia; despesa com datalist das últimas descrições, botões “Todos”/“Só eu” e último
  grupo usado; identidade não usa mais non-null assertion.
- **PWA:** `pnpm build` roda `scripts/optimize-sw.mjs` após `ng build --stats-json`: precache
  inicial com 15 URLs (9 JS) e 14 chunks lazy (170,5 kB) sob demanda em `lazy-code`;
  `ngsw.index=/index.html` corrigiu reload offline (antes `/index.csr.html` causava tela em branco).
- **Motor financeiro:** `src/domain` intacto (centavos/BigInt, ledger, RLS, property-based);
  projeção é camada de apresentação/cache, não altera regras.
- **Backend:** API local Node 24 + PGlite (`server/`); `.racho-data` local corrompido por kill
  abrupto foi movido para backup no temp e recriado limpo. Supabase local vazio (0 tabelas/
  migrations) como ferramenta de dev; UI sem painel Supabase. Projeto hospedado
  `bafotkzlvrdojmckdlyq` (Free) intocado; MCP `supabase` conectado, CLI sem login.
- **Domínio/produção:** `SITE_URL` = `https://racho.bellussi.dev`; zona `bellussi.dev` ativa no
  Cloudflare (sem DNS/Pages/Worker do Rachô ainda; Wrangler autenticado). ADR 0004 define Supabase
  hospedado + API Cloudflare Worker (Hono), pendente de OK explícito para mudanças remotas.
- **MCPs/Skills:** `angular-cli`, `context7`, `deepwiki`, `chrome-devtools`, `supabase-local`,
  `supabase`, `personal_supabase`, Cloudflare e GitHub conectados; escritas MCP Supabase em `ask`.
  Skills `racho-*` + externas em `.agents/skills/`; guia CLI v3.6 em
  `.agents/skills/supabase/references/cli-v3.6-guidance.md`.

## Evidências recentes (2026-12-15)

| Verificação              | Resultado real                                                                                                                                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm validate`          | exit 0: Prettier OK, ESLint 0 warnings, typecheck OK, Vitest **37/37 (8 arquivos)**, depcruise 47 módulos/97 deps/0 violações.                                                                                   |
| `pnpm test:coverage`     | exit 0; thresholds do domínio mantidos.                                                                                                                                                                          |
| `pnpm test:api`          | exit 0: 2/2 (PGlite descartável, RLS, convites, concorrência).                                                                                                                                                   |
| `pnpm build`             | exit 0: 13 rotas SSG; inicial **510,85 kB / 142,70 kB gzip**; SW 15 URLs precache + 14 chunks lazy.                                                                                                              |
| `pnpm test:e2e:chromium` | exit 0: **15/15**, incluindo axe WCAG 2.2 AA (público claro/escuro e fluxos do app).                                                                                                                             |
| `pnpm bench`             | 2→100 participantes × 100→10.000 despesas: 1,07→3.835,55 ms no padrão antigo vs 0,09→35,21 ms na projeção única (12×–109× no microbenchmark).                                                                    |
| Tema/UX (Playwright)     | Toggle no app/landing/calculadora OK, `data-theme` + `localStorage` + `theme-color` OK, reload mantém dark, Perfil select OK, despesa “Só eu”/datalist OK, 0 overflow horizontal em 320/390, 0 erros de console. |
| Service worker/offline   | Preview: SW pronto/controlando, cache `app` com 15 entradas, `lazy-code` vazio até uso, reload offline de `/` renderiza a landing.                                                                               |
| Auditoria visual         | `pnpm audit:visual` no preview sem `OVERFLOW X`; screenshots atualizados em `screenshots/`.                                                                                                                      |
| Web Vitals públicos      | `pnpm perf:audit`: LCP 132–316 ms, CLS 0 (uma 1ª medição isolada 0,1282 não repetiu), transferido 540–552 kB (antes 534–546 kB); ver `docs/BENCHMARKS.md`.                                                       |
| Segredos/qualidade       | `check:unused`, `check:secrets` OK; `audit --prod` sem vulnerabilidades conhecidas; `gitleaks git` sem leaks.                                                                                                    |

## Decisões desta sessão

- Projeções financeiras em `core/state/projections.ts` (`projectGroup`) — cache por versão no App
  Shell; domínio permanece cálculo de referência.
- `ThemeService` centralizado; toggle Sol/Lua reutilizável; `public/theme-init.js` externo para
  respeitar CSP; valor legado `auto` → `system`.
- Service worker pós-processado a partir de `stats.json` (sem plugin novo); offline shell
  validado; chunks lazy sob demanda.
- App Shell/rotas reais e sync por operações/Realtime/PostgREST/Worker continuam **não
  implementados** nesta sessão (dependem de refactor maior e/ou backend/credenciais).

## Pendências / próximos passos

1. **App Shell/rotas:** extrair dashboard/grupos/atividade/perfil para features com rotas reais
   (`/app/...`), deep links e lazy loading; hoje há melhorias de computed/UX, mas o shell segue
   centralizado (PARTIAL).
2. **Backend definitivo:** Fase 1 do ADR 0004 exige `supabase login` (CLI) + OK explícito para
   schema/RLS no hospedado; depois Worker Hono + Postgres/Auth/Storage/Realtime e publicação em
   `racho.bellussi.dev`.
3. **Sincronização:** operation-based sync, Realtime, normalização de entidades e rate limit
   distribuído dependem do backend definitivo (PGlite atual mantém snapshot; `reconcile` foi
   otimizado).
4. **Segurança:** token de sessão em `localStorage` permanece (mitigação definitiva via Supabase
   Auth/cookies HttpOnly); revisar XSS/CSP e rate limit ao expor produção.
5. **Benchmarks/medições:** ampliar `perf:audit`/bench para dashboard com 5/20/100 grupos,
   10.000 despesas na UI, 1.000 operações offline e INP/LCP de campo; E2E Firefox/WebKit pós-polish
   (45/45 foi medido antes das últimas mudanças; Chromium 15/15 depois).
6. **CI no GitHub:** workflows não rodaram em runner real (requer push autorizado).
7. **Produto:** Google/magic link, anexos, OCR, recorrências, parcelamento na UI, multi-moeda,
   notificações, monetização, builds nativos (bloqueios documentados).

## Ambiente e processos

- Windows 11, Node 24.13.0, pnpm 10.28.1, Docker Desktop ativo, Supabase CLI v3.6.0.
- `.racho-data` recriado vazio após backup do diretório corrompido em
  `C:\Users\Bellussi\AppData\Local\Temp\racho-data-backup-20261215-151053`.
- `.env.local` e `src/environments/supabase.generated.ts` gitignored (não ler); portas
  4200/4300/8787 livres ao final.

## Comandos rápidos

```powershell
pnpm.cmd validate
pnpm.cmd test:coverage
pnpm.cmd test:api
pnpm.cmd build
pnpm.cmd test:e2e:chromium
pnpm.cmd bench
pnpm.cmd perf:audit
pnpm.cmd dev
```
