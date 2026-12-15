# Engineering Standards — Rachô

Fundação de engenharia que **força** consistência entre agentes por ferramentas, testes e CI — não
apenas por instrução textual. Documentos correlatos: `docs/CODE_CONVENTIONS.md`,
`docs/ARCHITECTURE.md`, `docs/QUALITY_GATES.md`, `docs/TESTING_STRATEGY.md`,
`docs/SECURITY.md`, `docs/THREAT_MODEL.md`, `docs/DEPENDENCY_POLICY.md`, `docs/CI_CD.md`,
`docs/DATABASE_STANDARDS.md`, `docs/API_CONTRACTS.md`.

## 1. Princípios pragmáticos

KISS, YAGNI, DRY, SOLID, separation of concerns, alta coesão/baixo acoplamento, explícito sobre
implícito, composição sobre herança, convenção sobre configuração, fail fast, secure by default,
privacy by design, accessibility by design, mobile first, offline first, progressive enhancement,
testability by design, defense in depth. Aplicados com julgamento: sem overengineering, abstrações
prematuras, generalizações especulativas, padrões sem necessidade, classes utilitárias gigantes,
serviços onipotentes, arquitetura distribuída desnecessária, interfaces com uma única implementação
sem benefício, wrappers inúteis, camadas duplicadas, barrel files indiscriminados, dependências
circulares, código morto ou complexidade acidental. O objetivo é a menor complexidade que resolve o
problema real.

## 2. Linguagem e nomenclatura

- Código, APIs, banco, testes e commits em inglês; interface e mensagens em pt-BR; UTF-8; LF.
- `camelCase` variáveis/funções; `PascalCase` classes/tipos/componentes; `kebab-case` arquivos e
  diretórios; `UPPER_SNAKE_CASE` constantes globais/env; `snake_case` tabelas/colunas PostgreSQL.
- Booleanos `is*`, `has*`, `can*`, `should*`. Evite nomes vagos (`data`, `obj`, `temp`, `stuff`,
  `manager`, `helper`, `utils`, `service2`, `newComponent`, `handleEverything`).
- Sufixos por responsabilidade: `.component.ts/.html/.scss/.spec.ts`, `.service.ts`,
  `.repository.ts`, `.store.ts`, `.model.ts`, `.types.ts`, `.schema.ts`, `.guard.ts`,
  `.interceptor.ts`, `.directive.ts`, `.pipe.ts`, `.routes.ts`, `.config.ts`, `.adapter.ts`,
  `.mapper.ts`, `.test.ts`.

## 3. Ferramentas e arquivos de configuração

| Responsabilidade       | Ferramenta                                                              | Arquivo                                                                                                | Estado                                                                                 |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Package manager        | pnpm 10.28.1                                                            | `package.json` (`packageManager`, `engines`, `pnpm.onlyBuiltDependencies`), `pnpm-lock.yaml`, `.npmrc` | OK                                                                                     |
| Versão do Node         | `.node-version` / engines                                               | `.node-version` (`24.13.0`), `package.json`                                                            | OK                                                                                     |
| Type checking          | TypeScript strict                                                       | `tsconfig.json`, `tsconfig.app.json`, `tsconfig.spec.json`, `tsconfig.node.json`                       | OK (novas flags + correções)                                                           |
| Lint TS/Angular        | ESLint 9 + typescript-eslint 8 + angular-eslint 21 + simple-import-sort | `eslint.config.mjs`                                                                                    | OK (flat config, `--max-warnings=0`)                                                   |
| Formatação             | Prettier 3                                                              | `.prettierrc`, `.prettierignore`                                                                       | OK (baseline formatado)                                                                |
| Editor                 | EditorConfig / gitattributes                                            | `.editorconfig`, `.gitattributes`                                                                      | OK                                                                                     |
| Hooks                  | Lefthook 2                                                              | `lefthook.yml` (+ instalado em `.git/hooks`)                                                           | OK                                                                                     |
| Staged checks          | lint-staged 17                                                          | `lint-staged.config.mjs`                                                                               | OK                                                                                     |
| Commits                | Commitlint 21 (config-conventional)                                     | `commitlint.config.mjs`                                                                                | OK                                                                                     |
| Código/deps não usados | Knip 6                                                                  | `knip.json`                                                                                            | OK (0 issues)                                                                          |
| Limites arquiteturais  | dependency-cruiser 18                                                   | `.dependency-cruiser.cjs`                                                                              | OK (0 violações)                                                                       |
| Testes unitários/PBT   | Vitest 4 + fast-check 4                                                 | `vitest.config.ts`, `src/**/*.spec.ts`                                                                 | OK                                                                                     |
| Cobertura              | @vitest/coverage-v8                                                     | `vitest.config.ts` (thresholds do domínio)                                                             | OK                                                                                     |
| E2E/A11y               | Playwright 1.66 + axe-core                                              | `playwright.config.ts`, `tests/*.spec.ts`                                                              | OK (Chromium/Firefox/WebKit)                                                           |
| Navegação/inspeção     | Playwright CLI + skill                                                  | `.agents/skills/playwright-cli`, `pnpm exec playwright cli`                                            | OK                                                                                     |
| CI/CD                  | GitHub Actions                                                          | `.github/workflows/{quality,integration,security}.yml`                                                 | Configurado, não executado em runner                                                   |
| Dependabot             | GitHub Dependabot                                                       | `.github/dependabot.yml`                                                                               | Configurado                                                                            |
| Vulnerabilidades       | pnpm audit + Dependency Review + CodeQL (público)                       | `security.yml`, script `check:security`                                                                | Parcial (dev `tar` residual)                                                           |
| Secret scanning        | Gitleaks (CI) + `scripts/check-secrets.mjs` (local/hook)                | `.gitleaks.toml`, `scripts/check-secrets.mjs`                                                          | OK local; CI configurado                                                               |
| Templates              | PR template                                                             | `.github/pull_request_template.md`                                                                     | OK                                                                                     |
| Tailwind plugin        | —                                                                       | —                                                                                                      | REJECTED/DEFERRED (Tailwind não usado; D-13)                                           |
| Lighthouse CI          | `@lhci/cli`                                                             | —                                                                                                      | DEFERRED (sem preview estável; `perf:audit` + DevTools MCP)                            |
| OSV-Scanner/Semgrep    | —                                                                       | —                                                                                                      | DEFERRED (sobreposição com pnpm audit/Dependabot/Dependency Review/CodeQL; sem tokens) |
| Husky                  | —                                                                       | —                                                                                                      | REJECTED (Lefthook escolhido; não usar dois)                                           |
| Nx                     | —                                                                       | —                                                                                                      | REJECTED (desnecessário; dependency-cruiser + ESLint cobrem limites)                   |

## 4. TypeScript strict (compatível e habilitado)

`strict`, `strictNullChecks`, `noImplicitAny` (via `strict`), `noImplicitReturns`,
`noImplicitOverride`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`,
`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `useUnknownInCatchVariables` (via
`strict`), `forceConsistentCasingInFileNames`, `isolatedModules`; Angular: `strictTemplates`,
`strictInjectionParameters`, `strictInputAccessModifiers`. Regras: sem `any` (lint erro), `unknown`
para entradas externas + validação runtime (Zod/parsing), sem assertions para mascarar erros, sem
`!` injustificado, sem `@ts-ignore`/`@ts-nocheck`; discriminated unions para estados complexos;
tipos opcionais que aceitam `undefined` declarados `campo?: T | undefined` (`src/model.ts`).

## 5. ESLint e Prettier (separação de responsabilidades)

- ESLint: qualidade/erros/imports/arquitetura/angular/a11y de template. Regras ativas incluem
  `no-explicit-any`, `no-unused-vars`, `consistent-type-imports`, `no-floating-promises`,
  `no-misused-promises`, `await-thenable`, `no-unnecessary-type-assertion`, `eqeqeq`,
  `prefer-const`, `no-console` em `src`, `simple-import-sort`, seletores Angular
  (`app-*`/kebab-case/camelCase), `@angular-eslint` recommended + template recommended +
  templateAccessibility, `no-restricted-imports` no domínio. Lint falha com warnings
  (`--max-warnings=0`). Proibido `eslint-disable` global; supressão pontual exige justificativa.
- Prettier: aspas simples, `;`, trailing comma all, 2 espaços, largura 100, LF, `arrowParens:
always`, parser Angular para HTML. Formatação global inicial em commit próprio; mudanças pontuais
  formatam apenas arquivos tocados. `format:check` roda no `validate` e CI.
- Imports ordenados automaticamente (simple-import-sort); imports de tipo com `import type`.

## 6. Arquitetura e limites automatizados

- Monólito modular: `src/domain` puro (sem Angular/Dexie/Zod/HTTP/DOM); `src/app` apresentação +
  aplicação + offline; `server` API local Node+PGlite (validação Zod, RLS, migrações); `tests`
  Playwright; `scripts` automação.
- `dependency-cruiser`: sem ciclos; domínio não importa app/server/infra; `src` não importa
  `server`; `server` não importa UI; produção não importa specs; sem órfãos. `knip`: sem exports/
  arquivos/dependências não usados. Testes em `src/app/app.routes.spec.ts` garantem paridade de
  rotas públicas × `PUBLIC_PAGES`.
- Feature-first: features novas em pastas coesas (`pages/`, `components/`, `services/`, `state/`,
  `models/`, `data-access/`, `<feature>.routes.ts` só se necessário); layout atual aceito, evolução
  incremental sem big-bang; sem diretórios vazios/barrels.
- Angular: standalone, signals/computed, Reactive Forms onde há formulário complexo, control flow
  moderno, `input()/output()`, `@defer` para modais pesados existentes, sem `effect` no lugar de
  `computed`, sem subscriptions manuais sem cleanup, `@for` com `track`, sem manipulação direta de
  DOM, sem `bypassSecurityTrustHtml`, sem NgRx global. Outputs não usam nomes de eventos nativos
  DOM (`dismiss`, não `cancel`).

## 7. Erros, observabilidade e contratos

- Diferencie validação/domínio/autenticação/autorização/rede/sync/conflito/infra/inesperado;
  proibido `try/catch` vazio, promise flutuante, mensagem técnica ao usuário, dados sensíveis em
  logs/respostas. API local: `{ error: string }` seguro + status HTTP corretos; Problem Details
  (RFC 9457) avaliado para o futuro (não implementado). Never log chaves Pix, tokens, payloads,
  dados financeiros individuais.
- Contratos HTTP/Zod/idempotência/concorrência em `docs/API_CONTRACTS.md`; padrões de banco em
  `docs/DATABASE_STANDARDS.md`.

## 8. Segurança e supply chain

- RLS sempre; autorização server-side; validação Zod estrita; convites/sessões só hash; segredos só
  em env/GitHub Secrets; `.env*` ignorado; `.env.example` documenta variáveis; CORS restrito;
  headers/CSP em `public/_headers`; uploads (futuro) privados/validados. Detalhes em
  `docs/SECURITY.md`, `docs/THREAT_MODEL.md`.
- Dependências: lockfile, `--frozen-lockfile`, versões fixadas, Dependabot agrupado, auditoria
  prod bloqueante, dev audit informativo; política em `docs/DEPENDENCY_POLICY.md`.

## 9. Testes e quality gates

- Estratégia por risco em `docs/TESTING_STRATEGY.md`; matriz executada em `docs/TEST_MATRIX.md`;
  gates obrigatórios em `docs/QUALITY_GATES.md`.
- Cobertura do domínio: statements ≥95%, branches ≥90%, functions 100%, lines ≥95%. PBT obrigatório
  para algoritmos financeiros. Testes negativos de autorização/RLS. E2E em 3 browsers + axe WCAG 2.2
  AA. Hooks rápidos; CI completo.

## 10. Refatoração e dívida técnica

Sinais para revisão (não ordens cegas): duplicação, código/export/dep mortos (Knip), arquivos
grandes, funções complexas, ciclos, APIs depreciadas, acoplamento, abstrações inúteis, testes
redundantes. Não fragmentar artificialmente funções claras; não impor limite rígido de linhas sem
considerar responsabilidade. Função longa e clara pode ser melhor que muitas minúsculas.

## 11. O que ainda é processo humano/agente (não automatizado)

- Revisão independente de código (`racho-code-reviewer`), arquitetura (`racho-architecture-reviewer`)
  e segurança (`racho-security-auditor`) — verificações por agente/revisão, não por gate mecânico.
- Julgamento de design/UX e acessibilidade manual (teclado/foco/leitor de tela) complementam axe.
- Aprovação para push/deploy/migração remota/operação destrutiva e para mudanças em regras globais.
- Validação do CI em runner real e deploy público (bloqueados por credenciais/ambiente).
