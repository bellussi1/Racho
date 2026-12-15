---
name: Rachô Testing
description: Testing strategy for Rachô — Vitest, fast-check property tests, API/RLS integration with PGlite, Playwright E2E, axe accessibility, coverage thresholds and evidence rules. Use when adding tests, fixing failures or deciding which tests a change requires.
---

# Rachô Testing

Estratégia orientada ao risco: dinheiro e autorização primeiro; UI pelo comportamento relevante.
**Nenhuma funcionalidade crítica está concluída sem comando executado e resultado real.** Nunca
invente resultados; diferencie o que foi executado do que ficou bloqueado.

## Camadas e ferramentas

| Camada                 | Ferramenta                                  | Onde                       | Comando                                 |
| ---------------------- | ------------------------------------------- | -------------------------- | --------------------------------------- |
| Domínio / unitário     | Vitest + fast-check                         | `src/**/*.spec.ts`         | `pnpm test:unit` / `pnpm test:property` |
| Cobertura              | `@vitest/coverage-v8`                       | `vitest.config.ts`         | `pnpm test:coverage`                    |
| API / RLS / integração | `node:test` + PGlite descartável            | `server/api.test.ts`       | `pnpm test:api`                         |
| E2E fluxos             | Playwright                                  | `tests/flows.spec.ts`      | `pnpm test:e2e:chromium`                |
| Offline/sync/convites  | Playwright multi-contexto                   | `tests/sync.spec.ts`       | idem                                    |
| Calculadoras/SEO       | Playwright                                  | `tests/public.spec.ts`     | idem                                    |
| Acessibilidade         | axe-core/Playwright (WCAG 2.0/2.1/2.2 A+AA) | `tests/a11y.spec.ts`       | `pnpm test:a11y`                        |
| Visual                 | screenshots                                 | `scripts/visual-audit.mjs` | `pnpm audit:visual`                     |
| Performance local      | LCP/CLS/long tasks                          | `scripts/perf-audit.mjs`   | `pnpm perf:audit`                       |

Playwright config: workers=1, retries=0, sobe API (8787) e `ng serve` (4200) automaticamente
quando `E2E_BASE_URL` é local; `E2E_BROWSERS` escolhe browsers; para build de produção use
`E2E_BASE_URL=http://localhost:4300 pnpm test:e2e` com `preview` + API rodando.

## Metas e regras

- **Domínio (`src/domain`):** statements ≥95%, branches ≥90%, functions 100%, lines ≥95%
  (thresholds em `vitest.config.ts`). Toda alteração de algoritmo de rateio/saldo/simplicação exige
  teste unitário + property-based (fast-check) com seed/path preservados em falha.
- **API/autorização:** todo novo fluxo sensível precisa de teste negativo (IDOR, convite inválido,
  replay, conflito 409, validação de rateio) em `server/api.test.ts`.
- **E2E:** todo fluxo de usuário novo/alterado deve ter cobertura em `tests/`; prefira adicionar
  cenários aos specs existentes a criar mocks. Não use `waitForTimeout` como sincronização; espere
  por estado visível (`expect(locator)`).
- **Acessibilidade:** `tests/a11y.spec.ts` deve continuar verde; novas páginas/estados relevantes
  entram na varredura. axe não substitui teclado/foco/leitores — verifique manualmente.
- **UI/visual:** mudanças de UI exigem screenshots em 320, 390 e 1440 px, claro/escuro.
- **Não** persiga 100% artificial; não exclua arquivos críticos da cobertura; não altere testes
  corretos para acomodar implementação errada.

## Mapa rápido: o que testar para cada mudança

- `src/domain/money|ledger|pix` → `finance.spec.ts` (+ PBT), `pnpm test:coverage`.
- `src/app/features/expenses/allocation` / formulário → `expense.component.spec.ts`, `tests/flows.spec.ts`.
- `src/app/features/import-export/csv` → `csv.spec.ts`, import/export no `flows.spec.ts`.
- `server/validation|api|migrations` → `pnpm test:api` (isolamento, concorrência, validação).
- `src/app/core/state/store.ts` / sync → `tests/sync.spec.ts` (offline, conflito, descarte, logout).
- Páginas públicas/calculadoras/SEO → `tests/public.spec.ts` + `src/app/app.routes.spec.ts`.
- Rotas/HTML/CSS acessível → `tests/a11y.spec.ts`, `pnpm audit:visual`.
- Hooks/config/scripts → `pnpm validate`, `pnpm check:architecture`, `pnpm check:unused`,
  `pnpm check:secrets`, `pnpm check:security`.

## Evidência e relatório

Registre no retorno: comandos executados, exit code, contagem real de testes, falhas e o que não foi
possível rodar (com motivo). Para mudanças de estado do projeto, atualize `docs/TEST_MATRIX.md`.
Quality gates obrigatórios em `docs/QUALITY_GATES.md`.
