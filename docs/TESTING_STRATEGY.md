# Estratégia de testes — Rachô

Princípio: **risco primeiro, evidência sempre**. Dinheiro e autorização são críticos; UI é testada
pelo comportamento relevante; nada é declarado concluído sem comando executado e resultado real.
Guia operacional: skill `racho-testing`; resultados atuais: `docs/TEST_MATRIX.md`.

## Pirâmide e ferramentas

| Nível                       | Ferramenta                       | Escopo                                                            | Comando                                        |
| --------------------------- | -------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------- |
| Unitário (domínio, helpers) | Vitest 4                         | funções puras, arredondamento, CSV, rotas/SEO, handoff            | `pnpm test:unit`                               |
| Property-based              | fast-check 4                     | invariantes de rateio, saldos, simplificação, entradas inválidas  | `pnpm test:property` (`vitest run src/domain`) |
| Cobertura                   | @vitest/coverage-v8              | thresholds                                                        | `pnpm test:coverage`                           |
| Integração/API/RLS          | `node:test` + PGlite descartável | HTTP, contas, convites, idempotência, concorrência, RLS, migração | `pnpm test:api`                                |
| E2E                         | Playwright 1.66                  | fluxos completos, offline/sync, calculadoras/SEO                  | `pnpm test:e2e:chromium`                       |
| Acessibilidade              | axe-core/Playwright              | WCAG 2.0/2.1/2.2 A+AA                                             | `pnpm test:a11y`                               |
| Visual                      | screenshots Playwright           | 320/390/1440 px, claro/escuro                                     | `pnpm audit:visual`                            |
| Performance local           | Playwright + PerformanceObserver | LCP/CLS/long tasks no build de produção                           | `pnpm perf:audit`                              |

Arquivos: `vitest.config.ts`, `playwright.config.ts`, `src/**/*.spec.ts`, `server/api.test.ts`,
`tests/{flows,sync,public,a11y}.spec.ts`, `scripts/{visual-audit,perf-audit}.mjs`.

## Metas de cobertura (reais, verificadas por threshold)

- `src/domain/**/*.ts`: statements ≥95%, branches ≥90%, functions 100%, lines ≥95% (threshold em
  `vitest.config.ts`; medido em 2026-12-15: 98,35% stmts, 93,16% branches, 100% funcs, 100% lines).
- Segurança/autorização: cenários críticos cobertos por testes negativos em `server/api.test.ts` e
  `tests/sync.spec.ts` (não por percentual artificial).
- UI: comportamento relevante via E2E/axe; não perseguir 100%. Não excluir arquivos críticos da
  cobertura para melhorar indicador.

## Matriz de risco → testes obrigatórios

| Mudança                                                | Testes mínimos                                                                           | Extra quando aplicável                       |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------- | -------------------------------------------- |
| `src/domain/{money,ledger,pix}.ts`, rateios            | unitário + property-based (`finance.spec.ts`) + `test:coverage`                          | `test:api` se validação mudar; `flows` se UI |
| `src/app/features/expenses/**` (allocation/formulário) | `expense.component.spec.ts`                                                              | E2E `flows.spec.ts` (editar/anular/duplicar) |
| `src/app/features/import-export/csv.ts`                | `csv.spec.ts`                                                                            | E2E import/export (`flows.spec.ts`)          |
| `server/{api,validation}.ts`, `migrations/**`          | `pnpm test:api` + novos testes negativos                                                 | `tests/sync.spec.ts`, `flows.spec.ts`        |
| `src/app/core/state/store.ts` (offline/sync)           | `tests/sync.spec.ts` (multi-contexto, offline, conflito, descarte)                       | `flows.spec.ts`                              |
| `src/app/features/settlements/**` / Pix                | `finance.spec.ts` (payload) + `flows.spec.ts` (parcial/confirmar/QR)                     | `test:e2e` no build de produção              |
| Páginas públicas/calculadoras/SEO                      | `tests/public.spec.ts` + `app.routes.spec.ts`                                            | `test:a11y`, `audit:visual`, `perf:audit`    |
| Rotas/HTML/SCSS/tema                                   | `test:a11y` + `audit:visual`                                                             | screenshots 320/390/1440 claro/escuro        |
| Hooks/CI/scripts/deps                                  | `pnpm validate`, `check:secrets`, `check:security`, `check:unused`, `check:architecture` | execução do workflow no GitHub               |
| Service worker/PWA/build                               | `pnpm build` + preview + E2E com `E2E_BASE_URL=http://localhost:4300`                    | teste manual de instalação                   |

## Convenções

- E2E: semear estado via UI/API real; esperar por estado visível (`expect(locator)`) em vez de
  `waitForTimeout`; workers=1; API local tem rate limit (24 tentativas de conta/login por minuto) —
  evite loops de criação de conta nos testes.
- Playwright config sobe API (8787) e `ng serve` (4200) automaticamente quando `E2E_BASE_URL` é
  local (`reuseExistingServer: true`). Para build de produção: `pnpm build`, `pnpm api`,
  `pnpm preview` e `E2E_BASE_URL=http://localhost:4300 pnpm test:e2e`.
- `E2E_BROWSERS=chromium,firefox,webkit` seleciona projetos; `tests/a11y.spec.ts` roda dentro da
  suíte E2E (tags WCAG 2.0/2.1/2.2 A e AA).
- Testes de domínio usam fixtures tipadas e guards (por causa de `noUncheckedIndexedAccess`); PBT
  preserva seed/path do fast-check em falhas para reprodução.
- Não altere teste correto para acomodar bug; não use mocks como substituto permanente de integração
  real; não invente resultados.

## Evidência e relatório

Ao concluir uma tarefa, informe: comandos executados, exit code, contagem real de testes
(pass/fail), falhas encontradas com reprodução, e o que não foi possível executar (com motivo).
Atualize `docs/TEST_MATRIX.md` quando mudar a cobertura/estratégia. Quality gates:
`docs/QUALITY_GATES.md`.
