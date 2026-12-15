---
name: Rachô Performance
description: Performance rules for Rachô — Angular budgets, lazy loading, bundle size, rendering, database indexes, caching, Core Web Vitals and measuring before optimizing. Use when adding dependencies/routes, changing rendering, investigating slowness or reviewing Web Vitals.
---

# Rachô Performance

Primeiro medir, depois otimizar. Nunca invente ganhos (“1000x mais rápido”) sem benchmark antes e
depois no mesmo ambiente. Diferencie métricas de laboratório (localhost/Lighthouse) de dados de
campo (RUM/CrUX).

## Metas de experiência

- LCP ≤ 2,5 s no p75; INP ≤ 200 ms no p75; CLS ≤ 0,1 (Web Vitals).
- Registro de despesa simples em ~5–10 s; feedback imediato para operações locais; navegação fluida.
- Sem layout shifting perceptível, sem operações caras repetidas em templates.

## Baseline atual (medido em 2026-12-15, localhost, build de produção)

- Build: ~506 kB brutos / ~141 kB gzip no bundle inicial; rotas públicas lazy (15–42 kB brutos cada).
- `node scripts/perf-audit.mjs` (preview 4300, cache limpo, localhost): LCP 124–172 ms, CLS 0–0,0202,
  no máximo 1 long task (59 ms na home mobile). Números otimistas — não são de campo/INP real.
- Budgets em `angular.json`: initial warning 650 kB / error 800 kB; anyComponentStyle warning 16 kB /
  error 24 kB. Não aumente budgets para esconder regressão; investigue primeiro.

## Onde olhar primeiro

1. **Bundle:** novas dependências grandes (verifique tamanho/licença/alternativa nativa antes de
   instalar), imports estáticos que deveriam ser lazy, `@defer` para modais/painéis pesados, ícones
   Lucide importados individualmente. Rode `pnpm build` e leia o relatório de chunks.
2. **Renderização Angular:** signals/computed em vez de recalcular em templates; `@for` com `track`
   estável; `ChangeDetectionStrategy.OnPush` em componentes novos; evitar funções que recalculam
   `balances()`/`simplify()` repetidamente em listas grandes (memoizar com `computed`).
3. **Rede/cache:** service worker (`ngsw-config.json`) só para assets, nunca `/api`; `Cache-Control`
   correto em `public/_headers`/preview (hash imutável, HTML/SW sem cache longo); `fetch` com
   timeout; sincronização sem loops agressivos.
4. **Imagens/fontes:** SVG para ilustrações, PNGs gerados para ícones/OG, fontes self-hosted
   (Plus Jakarta Sans via `@fontsource-variable`), sem requisições a terceiros.
5. **Banco/API (quando aplicável):** índices baseados em consultas reais, paginação/limites em
   históricos, evitar N+1, transações curtas, medir plano de consulta antes de indexar. O snapshot
   JSONB atual cresce com o grupo — considere paginação/normalização para escala.

## Ferramentas

- `pnpm perf:audit` (LCP/CLS/long tasks no build de produção; requer `preview` + API).
- Chrome DevTools MCP (`chrome-devtools`): performance trace, console/network, Core Web Vitals,
  layout shifts — use para investigar gargalos reais, não para chute.
- `pnpm build` (tamanhos e budgets), Playwright para medir navegação/estados.
- Lighthouse CI (`@lhci/cli`) não está configurado nesta fase (DEFERRED: sem ambiente de preview
  estável; usar `perf:audit` + DevTools MCP). Se adicionar, rode contra o build de produção e
  diferencie lab de campo.

## Regras

- Não sacrifique correção financeira, segurança ou acessibilidade por micro-otimização.
- Não adicione virtualização/Web Workers/cache complexo sem gargalo medido.
- Otimização deve ter antes/depois mensurável e teste de regressão quando possível.
- Orçamento de performance é quality gate: build que estoura budget falha; corrija a causa.

Critérios de aceitação: mudança medida (ou justificada como não aplicável), budgets verdes, nenhuma
regressão perceptível de UX, sem código especulativo de otimização.
