# Registro de Skills

OpenCode V2 descobre Skills em: `.opencode/skills` (projeto, maior precedência) →
`~/.config/opencode/skills` (global) → `.agents/skills` (projeto, compatibilidade) →
`.claude/skills`/`.agents/skills` globais (compatibilidade). ID = nome do diretório (kebab-case);
o frontmatter `description` é o que o modelo vê para decidir carregar. O corpo só é carregado sob
demanda (`skill` tool), então o custo em contexto é apenas a lista de descrições.

Todas as Skills abaixo foram instaladas/criadas em **`.agents/skills/`** (portável entre OpenCode,
Codex, Claude Code e afins) e reconhecidas pelo OpenCode nesta sessão (a lista de Skills
disponíveis foi atualizada a quente sem erro). Nenhuma Skill foi instalada em `.opencode/skills`
para evitar duplicação de IDs; `~/.config/opencode/skills` mantém as Skills globais pré-existentes.

## 1. Rachô — Skills próprias (20, criadas nesta preparação)

| ID                         | Responsabilidade                                                                                  | Referências principais                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `racho-orchestrator`       | Orquestração, contratos de delegação, economia de tokens, integração e revisão final              | `docs/CONTEXT_ENGINEERING.md`, `docs/QUALITY_GATES.md`, `docs/AGENT_REGISTRY.md`                                  |
| `racho-product-rules`      | Regras de produto, invariantes, permissões, terminologia, limites de escopo                       | `docs/PRODUCT_SPEC.md`, `docs/IMPLEMENTATION_STATUS.md`                                                           |
| `racho-financial-engine`   | Dinheiro em centavos/BigInt, rateios, ledger, saldos, simplificação, parcelas, câmbio, testes PBT | `docs/FINANCIAL_ENGINE.md`, `src/domain/*`                                                                        |
| `racho-design-system`      | Identidade, tokens, tipografia, componentes, temas, regras visuais                                | `docs/DESIGN_SYSTEM.md`, `src/styles/index.scss`, `src/styles/public.scss`                                        |
| `racho-mobile-ux`          | Mobile-first, bottom sheets, formulários, safe areas, 320 px, desktop adaptativo                  | `src/app/**/*.html/.scss`, `tests/a11y.spec.ts`                                                                   |
| `racho-security`           | Auth, autorização, RLS, convites, segredos, rate limit, testes negativos                          | `docs/SECURITY.md`, `docs/THREAT_MODEL.md`, `server/*`                                                            |
| `racho-offline-sync`       | Dexie, fila, idempotência, reconciliação, conflitos, retry, limites de realtime                   | `docs/OFFLINE_SYNC.md`, `src/app/core/state/store.ts`, `tests/sync.spec.ts`                                       |
| `racho-pix`                | BR Code EMV/CRC16, QR, Copia e Cola, acerto manual, privacidade da chave                          | `docs/FINANCIAL_ENGINE.md`, `src/domain/pix.ts`, `src/app/shared/utilities/qr.ts, src/app/features/settlements/*` |
| `racho-platform`           | PWA, Capacitor, Android/iOS, adaptadores, deep links, permissões, assets                          | `docs/PLATFORM.md`, `capacitor.config.ts`, `ngsw-config.json`                                                     |
| `racho-testing`            | Estratégia por risco, ferramentas, cobertura, evidência de execução                               | `docs/TESTING_STRATEGY.md`, `docs/TEST_MATRIX.md`                                                                 |
| `racho-performance`        | Budgets, bundle, rendering, CWV, medir antes/depois                                               | `docs/DEPLOYMENT.md` (perf), `scripts/perf-audit.mjs`                                                             |
| `racho-seo`                | Prerender, metadata, canonical, OG, JSON-LD, sitemap, indexação                                   | `src/app/core/seo/seo.ts`, `docs/ARCHITECTURE.md`                                                                 |
| `racho-monetization`       | Guardrails de Free/Grupo Plus/Passe/Apoiador, flags, entitlements, billing separado               | `docs/DEPLOYMENT.md` §10, `docs/decisions/`                                                                       |
| `racho-code-standards`     | TypeScript strict, nomes, arquivos, ESLint, Prettier, imports, Angular, erros                     | `docs/CODE_CONVENTIONS.md`, `eslint.config.mjs`, `tsconfig.json`                                                  |
| `racho-architecture`       | Monólito modular, feature-first, fronteiras, ADRs, revisão                                        | `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `.dependency-cruiser.cjs`                                            |
| `racho-api-contracts`      | HTTP, Zod, erros, idempotência, concorrência, DTOs/RPCs                                           | `docs/API_CONTRACTS.md`, `server/validation.ts`                                                                   |
| `racho-database-standards` | PostgreSQL, constraints, migrations, RLS, índices, transações                                     | `docs/DATABASE_STANDARDS.md`, `server/migrations/001.sql`                                                         |
| `racho-devsecops`          | CI/CD, workflows, hooks, supply chain, segredos, quality gates                                    | `docs/CI_CD.md`, `docs/QUALITY_GATES.md`, `.github/**`                                                            |
| `racho-code-review`        | Revisão independente, severidade, evidência, checklist                                            | `docs/QUALITY_GATES.md`, `racho-code-reviewer`                                                                    |
| `racho-git-workflow`       | Branches, Conventional Commits, worktrees, PRs, SemVer                                            | `commitlint.config.mjs`, `lefthook.yml`                                                                           |

## 2. Skills externas oficiais instaladas no projeto

Copiadas (somente leitura, com `LICENSE` do repositório quando existente) em 2026-12-15 a partir
dos repositórios oficiais clonados em diretório temporário; nenhum script delas foi executado.

| ID                                 | Origem                                                                              | Licença                       | Responsabilidade / quando usar                                                                          | Tamanho                   |
| ---------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------- |
| `angular-developer`                | `angular/skills` (Google)                                                           | MIT (frontmatter)             | Código/arquitetura Angular 21: components, signals, forms, DI, router, SSR/prerender, a11y, testes, CLI | ~190 KB (SKILL + 45 refs) |
| `supabase`                         | `supabase/agent-skills`                                                             | Apache-2.0 (LICENSE incluído) | Qualquer tarefa Supabase: Database, Auth, Storage, Realtime, Edge Functions, RLS, CLI/MCP, migrations   | 24 KB                     |
| `supabase-postgres-best-practices` | `supabase/agent-skills`                                                             | Apache-2.0                    | Postgres/Supabase: schema, RLS, índices, queries, migrations, performance                               | 62 KB                     |
| `cloudflare`                       | `cloudflare/skills`                                                                 | LICENSE incluído              | Descoberta de produtos Cloudflare e roteamento para docs/skills                                         | 295 KB                    |
| `workers-best-practices`           | `cloudflare/skills`                                                                 | LICENSE incluído              | Workers em produção: bindings, config, Wrangler, compatibilidade                                        | 34 KB                     |
| `web-perf`                         | `cloudflare/skills`                                                                 | LICENSE incluído              | Auditoria de Core Web Vitals, LCP, CLS, render-blocking                                                 | 11 KB                     |
| `playwright-cli`                   | `microsoft/playwright-cli` (via `pnpm exec playwright cli install --skills=agents`) | — (gerada pelo CLI oficial)   | Navegação, screenshots, snapshots, sessões, mocking, traces, geração/depuração de testes                | ~80 KB                    |
| `test-driven-development`          | `obra/superpowers`                                                                  | MIT (LICENSE incluído)        | Ciclo RED-GREEN-REFACTOR antes de implementar                                                           | 18 KB                     |
| `systematic-debugging`             | `obra/superpowers`                                                                  | MIT                           | Depuração em 4 fases antes de propor correção                                                           | 27 KB                     |
| `verification-before-completion`   | `obra/superpowers`                                                                  | MIT                           | Exigir evidência antes de declarar concluído                                                            | 4 KB                      |
| `dispatching-parallel-agents`      | `obra/superpowers`                                                                  | MIT                           | Quando paralelizar subagentes independentes                                                             | 6 KB                      |
| `requesting-code-review`           | `obra/superpowers`                                                                  | MIT                           | Checklist de pré-revisão antes de concluir/merge                                                        | 9 KB                      |
| `receiving-code-review`            | `obra/superpowers`                                                                  | MIT                           | Como responder a feedback de revisão com rigor técnico                                                  | 6 KB                      |

**Não instaladas / deliberadamente fora:**

- `angular-new-app` (angular/skills): o Rachô já existe; não criar projeto novo.
- Cloudflare `agents-sdk`, `durable-objects`, `sandbox-*`, `nextjs-on-cloudflare`, `basin`, `k2`,
  `flagship`, `artifacts`, etc.: não necessárias ao produto atual; instalar só quando houver caso
  concreto.
- Demais Skills do Superpowers (`brainstorming`, `writing-plans`, `subagent-driven-development`,
  `using-superpowers`, `using-git-worktrees`, etc.): não adotadas para não introduzir burocracia
  obrigatória de aprovação por etapa; o fluxo do Rachô está em `racho-orchestrator` +
  `racho-git-workflow`.
- `chrome-devtools` skills do pacote npm: o MCP já expõe as ferramentas; não duplicar.
- Plugin `supabase-community/supabase-plugin`: não lista OpenCode como agente suportado e suas
  partes (MCP Supabase + Skills `supabase`/`supabase-postgres-best-practices`) já estão
  configuradas; não duplicar. A saída oficial de `supabase skill display` (CLI v3.6.0) foi salva
  em `.agents/skills/supabase/references/cli-v3.6-guidance.md` para consulta sob demanda.

## 3. Skills globais pré-existentes (não duplicadas no projeto)

Instaladas em `~/.config/opencode/skills` (OpenCode reconhece; precedência acima de
`.agents/skills`): `frontend-design` (anthropics/skills), `web-design-guidelines`
(vercel-labs/agent-skills), `ui-ux-pro-max`, `vercel-react-best-practices`.
Instaladas em `~/.agents/skills` (também visíveis): `agentbox`, `agents-sdk`, `archify`,
`archify-pr`, `basin`, `motion-designer`, `motion-site-builder`, `prose`, `rule`,
`scroll-world-browser`, `ui-humanizer`, `webscraping-expert`.

- `frontend-design` e `web-design-guidelines` são usadas pelo `racho-designer` (design original e
  auditoria de usabilidade) — já reconhecidas, sem cópia local para não criar ID duplicado.
- `vercel-react-best-practices` e `agents-sdk`/`basin` não se aplicam ao stack Angular/Cloudflare
  atual; mantidas globais sem uso obrigatório.

## 4. Redundâncias e sobreposições identificadas

- `racho-design-system` (tokens/regras do Rachô) × `frontend-design`/`web-design-guidelines`
  (método genérico) e `ui-humanizer`/`ui-ux-pro-max` (globais): complementares; para o Rachô,
  `racho-design-system` é a fonte de verdade. O agente `racho-designer` carrega
  `frontend-design` + `web-design-guidelines` + `racho-design-system` + `racho-mobile-ux`, não
  `ui-ux-pro-max`/`ui-humanizer` (evitar sobreposição).
- `racho-security` × `racho-code-review` × `racho-devsecops`: segurança de produto/API, revisão
  geral e automação de pipeline respectivamente; checks repetidos são intencionais (defense in
  depth), não Skills duplicadas.
- `racho-pix` é especialização de `racho-financial-engine`; `racho-mobile-ux` complementa
  `racho-design-system`.
- `angular-developer` cobre Angular; `racho-code-standards`/`racho-architecture` definem as regras
  específicas do repo (ESLint, fronteiras, SCSS tokens em vez de Tailwind). Em conflito, vale o
  padrão do Rachô (`docs/DECISIONS.md` D-13).

## 5. Convenções para novas Skills

- Criar em `.agents/skills/<id>/SKILL.md` com frontmatter `name` + `description` específica
  (gatilhos claros), corpo curto e referências sob demanda (`references/` se necessário).
- Não criar arquivos enciclopédicos; não duplicar Skill existente; verificar procedência,
  licença e scripts antes de copiar de fora (não executar scripts desconhecidos).
- Atualizar este registro ao adicionar/remover Skills.
- Verificação: a Skill aparece na lista de Skills disponíveis do agente; teste carregando-a quando
  relevante.
