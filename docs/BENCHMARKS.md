# Benchmarks e evidências de performance

Medições locais em **2026-12-15** (Windows 11, Node 24.13.0, pnpm 10.28.1, Chromium via Playwright
1.66, preview `scripts/preview.mjs` em `127.0.0.1:4300`). Resultados variam por máquina e carga;
não representam campo/produção.

## 1. Projeções financeiras (`pnpm bench`)

`scripts/benchmark.ts` (microbenchmark Node, dados sintéticos, mediana de 3 execuções). Compara o
padrão anterior do template (`balances(g)` por participante, `simplify(balances(g))` e
`myBalance(g)` repetido) com `projectGroup()`/índice incremental:

| Participantes | Despesas | Padrão anterior (N+3 projeções) | Projeção única | Chamadas ao ledger | Tempo (aprox.) |
| ------------- | -------- | ------------------------------- | -------------- | ------------------ | -------------- |
| 2             | 100      | 1,07 ms                         | 0,09 ms        | 5 → 1              | ~12×           |
| 10            | 1.000    | 12,05 ms                        | 0,81 ms        | 13 → 1             | ~15×           |
| 20            | 1.000    | 27,24 ms                        | 1,21 ms        | 23 → 1             | ~22×           |
| 50            | 5.000    | 534,94 ms                       | 9,90 ms        | 53 → 1             | ~54×           |
| 100           | 10.000   | 3.537,07 ms                     | 34,94 ms       | 103 → 1            | ~101×          |

Isto é um microbenchmark do cálculo de saldos/acertos, **não** uma aceleração medida do app
inteiro. No app, `createProjectionIndex` preserva a projeção quando a referência do grupo e o
usuário não mudam; o `Store` mantém referências estáveis para grupos inalterados entre polls,
então uma alteração local/remota recalcula apenas o grupo afetado.

**Índice incremental (100 grupos × 50 despesas):** primeira seleção 13,06 ms (100 projeções);
após alterar 1 grupo localmente, 0,13 ms e **1 recalculado / 99 reutilizados**.

**Atividade (10.000 despesas):** `recentActivity(5)` 1,94 ms (sem montar índice de busca nem
ordenar todo o histórico) vs `filterActivity` ordenando tudo 2,49 ms; busca textual pontual
18,12 ms.

## 2. Bundle e service worker

| Métrica                                                  | Antes (fase 1)        | Depois (fase 2)           | Observação                                                                                                          |
| -------------------------------------------------------- | --------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Bundle inicial Angular (bruto / gzip)                    | 510,85 kB / 142,70 kB | **502,90 kB / 142,05 kB** | Rotas/páginas em chunks lazy e diálogos extraídos reduziram ~7,9 kB brutos; budgets ok (650/800 kB).                |
| Rotas estáticas                                          | 13                    | 13                        | Inalterado.                                                                                                         |
| URLs no precache inicial do service worker (grupo `app`) | 15 (9 JS)             | **34 (28 JS)**            | Aumentou para manter essenciais offline (rotas do app, modais, relatórios, import/export, QR/Pix, `theme-init.js`). |
| Chunks públicos lazy sob demanda                         | 14 (170,5 kB)         | **7 (82,2 kB)**           | Apenas calculadoras/conteúdo públicos; cache sob demanda validado.                                                  |

`scripts/optimize-sw.mjs` usa o `stats.json` do Angular para separar chunks essenciais dos públicos
secundários e ajusta `ngsw.index` para `/index.html` (evita tela em branco no reload offline). O
teste `pnpm test:pwa` valida SW pronto/controlando, reload offline de `/groups/:id` com modal de
despesa, navegação/voltar/deep-link e cache lazy de `/dividir-conta` sob demanda (`lazyBefore 0 →
lazyAfter 2`).

## 3. Web Vitals públicos (`pnpm perf:audit`)

Medição da fase 1 (4 rotas públicas × 2 viewports, preview local; não foi reexecutada após o
refactor de rotas da fase 2):

| Métrica              | Fase 1 (antes) | Fase 1 (depois)                            |
| -------------------- | -------------- | ------------------------------------------ |
| LCP (ms)             | 136–176        | 132–316 (ruído de máquina)                 |
| CLS                  | 0              | 0 (uma medição isolada 0,1282 não repetiu) |
| Long tasks           | 0              | 0–1 (57–67 ms)                             |
| Transferido por rota | 534–546 kB     | 540–552 kB                                 |

Metas de INP/LCP de campo e benchmarks autenticados completos (5/20/100 grupos na UI, 1.000
operações pendentes, rede móvel/CPU throttling, cold/warm start) **não** foram medidos ainda;
ficam registrados como pendência/benchmark futuro.

## 4. Como reproduzir

```powershell
pnpm.cmd bench                 # microbenchmark de projeções, incremental e atividade
pnpm.cmd validate              # format, lint, typecheck, unit, arch
pnpm.cmd build                 # inclui optimize-sw.mjs
pnpm.cmd test:e2e:chromium     # fluxos, sync offline, público/SEO, axe
pnpm.cmd test:pwa              # build de produção: rotas, deep link, SW/offline/lazy
```
