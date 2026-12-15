# Convenções de código — Rachô

Resumo operacional das convenções impostas por ferramentas. Guia prático: skill
`racho-code-standards`; visão geral: `docs/ENGINEERING_STANDARDS.md`.

## Idioma

- Código-fonte, nomes de arquivos/diretórios, APIs, banco, testes e commits em **inglês**.
- Interface, mensagens de erro ao usuário, textos de página e documentação em **pt-BR** natural,
  direto, sem emoji e sem culpa. UTF-8 em tudo; LF; newline final.

## Nomes

| Elemento                                | Convenção          | Exemplo                                                           |
| --------------------------------------- | ------------------ | ----------------------------------------------------------------- |
| Variáveis, funções, propriedades        | `camelCase`        | `calculateExpenseShares`                                          |
| Classes, interfaces, types, componentes | `PascalCase`       | `ExpenseComponent`, `MoneyAmount`, `ExpenseRepository`            |
| Arquivos e diretórios                   | `kebab-case`       | `expense-form.component.ts`                                       |
| Constantes globais / env                | `UPPER_SNAKE_CASE` | `SITE_URL`, `E2E_BASE_URL`                                        |
| Tabelas/colunas PostgreSQL              | `snake_case`       | `group_members`, `created_at`                                     |
| Booleanos                               | prefixo semântico  | `isSettlementConfirmed`, `hasPendingOperations`, `canManageGroup` |

Evite: `data`, `obj`, `temp`, `stuff`, `manager`, `helper`, `utils`, `service2`, `newComponent`,
`handleEverything`. Genéricos só quando o contexto local torna o significado inequívoco.

## Arquivos e responsabilidades

- Componentes: `.component.ts`, `.component.html`, `.component.scss` (omitir se não houver estilo
  próprio), `.component.spec.ts` quando houver lógica testável.
- Serviços `.service.ts`, repositórios `.repository.ts`, stores `.store.ts`, modelos `.model.ts`,
  tipos `.types.ts`, schemas `.schema.ts`, guards `.guard.ts`, interceptors `.interceptor.ts`,
  directives `.directive.ts`, pipes `.pipe.ts`, rotas `.routes.ts`, config `.config.ts`,
  adapters `.adapter.ts`, mappers `.mapper.ts`; testes de módulos TS independentes `.test.ts`.
- Estrutura atual: `src/app/{home,expense,settle,reports,transfer,public,shared}`; features novas
  podem seguir feature-first (`features/<feature>/{pages,components,services,state,models,data-access}`
  apenas com o que existir de fato). Não crie diretórios vazios nem barrel files.

## TypeScript

- Flags ativas em `tsconfig.json` (todas obrigatórias): `strict`, `noImplicitOverride`,
  `noPropertyAccessFromIndexSignature`, `noImplicitReturns`, `noFallthroughCasesInSwitch`,
  `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `forceConsistentCasingInFileNames`,
  `isolatedModules`; Angular `strictTemplates`, `strictInjectionParameters`,
  `strictInputAccessModifiers`.
- Proibido `any` (lint erro); use `unknown` + validação runtime; sem `!`/`as` para mascarar erro;
  sem `@ts-ignore`/`@ts-nocheck`. Opcional que aceita `undefined`: `campo?: T | undefined`.
- Indexação possivelmente indefinida: trate com guarda ou `?? default`; nunca “conserte” com `!`.
- DTOs/schemas validados em runtime (Zod em `server/validation.ts`; parsers no cliente).
- Erros: sem `try/catch` vazio; trate promises (`void` explícito ou `await`); mensagens seguras.

## Angular

- Standalone (sem `standalone: true`), signals + `computed`, `input()/output()/viewChild()`,
  control flow `@if/@for/@switch/@let/@defer`, `@for` sempre com `track` estável.
- Reactive Forms para formulários complexos (ex.: despesa); `linkedSignal` onde há estado
  dependente de fonte (ex.: acerto); sem `effect` para substituir `computed`; sem subscriptions
  manuais sem cleanup; sem DOM manual; sem `bypassSecurityTrustHtml`.
- Seletor de componente `app-*` kebab-case; diretiva `app*` camelCase. Outputs não podem se chamar
  como eventos nativos (`cancel`, `close`, etc.) — use `dismiss`.
- Sem `autofocus` em template; foque via código após abrir diálogo.
- Valores monetários: domínio (`money`, `parseMoney`), nunca `toFixed`/float.

## Imports, ESLint e Prettier

- `simple-import-sort` ordena: side effects → externos → `@angular/*` → internos → relativos →
  tipos. Use `import type`/inline type para imports só de tipo.
- ESLint flat config (`eslint.config.mjs`), 0 warnings permitidos. `no-restricted-imports` bloqueia
  framework/infra/HTTP no domínio; `depcruise` bloqueia violações entre camadas.
- Prettier (`pnpm exec prettier --write <arquivo>`): aspas simples, `;`, trailing comma all,
  2 espaços, 100 colunas, LF, parser Angular para HTML. Não duplique regras de estilo no ESLint.
- Proibido `eslint-disable` global/supressão indiscriminada; exceção pontual com justificativa.

## Comentários e documentação

- Comente o **porquê** (invariante, trade-off, algoritmo, compatibilidade), não o óbvio. Exemplo
  bom: `// Allocate remaining cents deterministically so identical inputs always produce identical shares.`
- JSDoc em contratos complexos/APIs públicas quando agrega valor. TODOs com contexto/tarefa.

## Testes

- Nomes de `describe`/`it` claros em inglês (ex.: `rejects imbalanced or foreign shares`).
- Localização por risco: domínio em `src/domain/finance.spec.ts` (inclui fast-check); allocation em
  `src/app/features/expenses/expense.component.spec.ts`; CSV em `src/app/features/import-export/csv.spec.ts`; API/RLS em
  `server/api.test.ts`; fluxos em `tests/*.spec.ts`.
- Sincronização em E2E via asserções de estado visível (sem `waitForTimeout` como espera).

## Git e commits

Conventional Commits (`type(scope): subject`, minúsculo, imperativo, ≤100 chars), validado por
commitlint no hook. Branches `feat/*`, `fix/*`, `refactor/*`, `test/*`, `docs/*`, `chore/*`,
`security/*`. Commits atômicos; formatação global em commit `style:` separado; sem segredos.
Detalhes em `racho-git-workflow`.

## Comandos de verificação

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm exec prettier --write <arquivos>
pnpm exec eslint <arquivos> --fix
pnpm validate
```
