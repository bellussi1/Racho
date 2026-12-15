# Benchmarks e evidências de performance

Medições locais em **2026-12-15** (Windows 11, Node 24.13.0, pnpm 10.28.1, Chromium via Playwright
1.66, preview `scripts/preview.mjs` em `127.0.0.1:4300`). Resultados variam por máquina e carga;
não representam campo/produção.

## 1. Projeções financeiras (`pnpm bench`)

Script reproduzível: `scripts/benchmark.ts` (microbenchmark de Node, dados sintéticos, mediana de
3 execuções). Compara o padrão anterior do template — `balances(g)` por participante,
`simplify(balances(g))` e `myBalance(g)` repetido — com `projectGroup()` uma única vez por
grupo/versão:

| Participantes | Despesas | Padrão anterior (N+3 projeções) | Projeção única | Redução de chamadas ao ledger | Tempo (aprox.) |
| ------------- | -------- | ------------------------------- | -------------- | ----------------------------- | -------------- |
| 2             | 100      | 1,07 ms                         | 0,09 ms        | 6 → 1                         | ~12×           |
| 10            | 1.000    | 12,05 ms                        | 0,81 ms        | 14 → 1                        | ~15×           |
| 20            | 1.000    | 27,24 ms                        | 1,21 ms        | 24 → 1                        | ~22×           |
| 50            | 5.000    | 563,98 ms                       | 10,94 ms       | 54 → 1                        | ~52×           |
| 100           | 10.000   | 3.835,55 ms                     | 35,21 ms       | 104 → 1                       | ~109×          |

Isto é um microbenchmark do cálculo de saldos/acertos, **não** uma aceleração medida do app
inteiro. No app, `projectGroup` é computado uma vez por versão de `Store.groups()` e reutilizado
por dashboard, cartões de grupo, visão do grupo e templates; o cálculo completo do domínio
(`src/domain`) permanece como referência e é coberto por property-based tests.

## 2. Bundle e service worker

| Métrica                                                  | Antes                 | Depois                | Observação                                                                                                            |
| -------------------------------------------------------- | --------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Bundle inicial Angular (bruto / gzip)                    | 506,02 kB / 141,20 kB | 510,85 kB / 142,70 kB | +4,8 kB brutos por ThemeService, projeções e busca com debounce; ainda dentro do budget (650 kB warn / 800 kB error). |
| Rotas estáticas                                          | 13                    | 13                    | Sem mudança.                                                                                                          |
| URLs no precache inicial do service worker (grupo `app`) | 29 (23 JS)            | 15 (9 JS)             | `scripts/optimize-sw.mjs` move 14 chunks lazy (170,5 kB brutos) para o grupo `lazy-code` sob demanda.                 |
| Chunks JS carregados sob demanda                         | —                     | 14 (170,5 kB)         | Calculadoras/conteúdo, modais (`expense`, `settle`, `transfer`), relatórios, QR etc.                                  |

O pós-build também corrige `ngsw.index` para `/index.html` (o builder gravava
`/index.csr.html`, que não estava no precache e causava tela em branco no reload offline). Validado
no preview: SW pronto/controlando, cache `app` com 15 entradas, `lazy-code` vazio até o uso,
reload offline de `/` renderizando a landing.

## 3. Web Vitals públicos (`pnpm perf:audit`)

4 rotas públicas × 2 viewports, build de produção em `127.0.0.1:4300` (uma execução antes/depois;
ruído de rede/máquina é visível):

| Métrica (faixa)           | Antes   | Depois                                               |
| ------------------------- | ------- | ---------------------------------------------------- |
| LCP (ms)                  | 136–176 | 132–316 (2ª execução)                                |
| CLS                       | 0       | 0 (uma 1ª execução teve 0,1282 isolado; não repetiu) |
| Long tasks                | 0       | 0–1 (57–67 ms)                                       |
| Transferido por rota (KB) | 534–546 | 540–552                                              |

A diferença de ~6 kB de transferência reflete o JS adicional do tema/projeções; o bundle inicial
segue dentro do orçamento. Metas de INP/LCP de campo e benchmarks autenticados em escala
(dashboard com 5/20/100 grupos, 10 mil despesas na UI, 1.000 operações offline) **não** foram
medidos nesta sessão: dependem de dados sintéticos via API/backend definitivo e ficam registrados
como pendência.

## 4. Como reproduzir

```powershell
pnpm.cmd bench                 # microbenchmark de projeções (Node)
pnpm.cmd validate              # format, lint, typecheck, unit, arch
pnpm.cmd build                 # inclui optimize-sw.mjs
pnpm.cmd test:e2e:chromium     # fluxos, sync offline, público/SEO, axe
# perf/visual no preview:
pnpm.cmd api                   # terminal 1
pnpm.cmd preview               # terminal 2 (127.0.0.1:4300)
pnpm.cmd perf:audit
$env:AUDIT_BASE_URL='http://127.0.0.1:4300'; pnpm.cmd audit:visual
```
