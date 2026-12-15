---
name: Rachô Code Standards
description: Coding conventions for Rachô — TypeScript strict, naming, file layout, ESLint, Prettier, imports, Angular practices, error handling and legibility. Use for any code change or review before running lint/typecheck/format.
---

# Rachô Code Standards

Código consistente entre agentes não depende de disciplina: é imposto por TypeScript strict, ESLint,
Prettier, dependency-cruiser, Knip e testes. Suas mudanças devem passar nesses gates sem
`eslint-disable` global, sem `@ts-ignore`/`@ts-nocheck` e sem afrouxar regras para “funcionar”.

## Idioma, nomes e arquivos

- Código (variáveis, funções, tipos, arquivos, tabelas, colunas, testes, commits) em **inglês**;
  interface e mensagens ao usuário em **pt-BR** natural (sem emoji). UTF-8, LF, newline final.
- `camelCase` (variáveis/funções), `PascalCase` (classes/tipos/componentes), `kebab-case`
  (arquivos/diretórios), `UPPER_SNAKE_CASE` (constantes globais e env), `snake_case` no PostgreSQL.
- Booleanos: `is*`, `has*`, `can*`, `should*`. Evite `data`, `obj`, `temp`, `stuff`, `manager`,
  `helper`, `utils`, `newComponent`, `handleEverything` (genéricos só se o contexto local for óbvio).
- Sufixos por responsabilidade: `.component.ts/.html/.scss/.spec.ts`, `.service.ts`,
  `.repository.ts`, `.store.ts`, `.model.ts`, `.types.ts`, `.schema.ts`, `.guard.ts`,
  `.interceptor.ts`, `.directive.ts`, `.pipe.ts`, `.routes.ts`, `.config.ts`, `.adapter.ts`,
  `.mapper.ts`; testes independentes `.test.ts`. Componentes atuais do shell (`home.component.*`)
  são legado — extraia componentes pequenos em vez de crescer o arquivo.
- Escreva o mínimo necessário (KISS/YAGNI), sem abstração especulativa, wrapper inútil, classe
  utilitária gigante, barrel file indiscriminado, duplicação de camadas ou código morto.

## TypeScript (já configurado em `tsconfig.json`)

- Flags ativas: `strict`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`,
  `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `forceConsistentCasingInFileNames`, `isolatedModules`; Angular
  `strictTemplates`, `strictInjectionParameters`, `strictInputAccessModifiers`.
- Sem `any` (ESLint erro); use `unknown` + validação runtime (Zod no limite da API; parsing manual
  no cliente). Sem type assertion para mascarar erro, sem `!` non-null injustificado; prefira
  guardas (`if (!x) throw/return`) e defaults explícitos (`?? 0`).
- Dados externos (JSON, CSV, API, env) são validados em runtime — tipagem de compilação não basta.
- Use discriminated unions para estados complexos; imutabilidade quando razoável; evite duplicar
  interfaces (modelos em `src/model.ts` e tipos locais quando fizer sentido).
- `exactOptionalPropertyTypes`: campos opcionais que podem receber `undefined` são declarados
  `campo?: T | undefined` (padrão já usado em `src/model.ts`).
- Erros: não use `try/catch` vazio; trate promises rejeitadas (`no-floating-promises`,
  `no-misused-promises`); mensagens ao usuário em pt-BR sem stack/SQL/token; logs sem dados
  sensíveis; `console.log` proibido em `src/` (use `console.warn/error`); `console` liberado em
  scripts/server.

## Angular (práticas atuais do projeto)

- Standalone (sem `standalone: true` no decorator), signals + `computed` para estado derivado,
  Reactive Forms no formulário de despesa, `input()`/`output()`/`viewChild.required()`,
  `linkedSignal` onde já usado (`settle`), control flow moderno (`@if/@for/@switch/@let/@defer`).
- Não use `effect` para substituir `computed`; evite subscriptions manuais (use `toSignal`,
  `takeUntilDestroyed` quando necessário); `@for` sempre com `track` estável; sem DOM manual sem
  necessidade; sem `bypassSecurityTrustHtml`. Prefixo de componentes `app-`, seletor kebab-case,
  diretivas `app*` camelCase.
- Outputs não podem ter nome de evento nativo DOM (ex.: use `dismiss`, não `cancel`; já aplicado).
- Não use `autofocus` em template (regra de acessibilidade); foque via código no `open()`.
- Acessibilidade: `aria-label` em botões de ícone, nomes acessíveis contendo o texto visível,
  contrastes AA, alvos ≥44 px.

## Imports e formatação

- ESLint (`simple-import-sort`) ordena imports: externos → `@angular/*` → internos relativos →
  tipos (`import type`/inline type) → efeitos; imports só de tipo usam `import type`.
- Prettier: aspas simples, ponto e vírgula, trailing comma all, 2 espaços, largura 100, LF
  (`.prettierrc`). ESLint cuida de qualidade; Prettier de estilo (não duplique regras).
- Rode `pnpm exec prettier --write <arquivos>` e `pnpm exec eslint <arquivos> --fix`; verificação
  completa: `pnpm validate`.
- `eslint-disable` pontual exige comentário justificando e revisão; proibido desabilitar regra
  globalmente ou excluir arquivos das verificações sem aprovação do orquestrador.

## Comentários

Explique **por quê** (invariantes, trade-offs, compatibilidade, algoritmo), não o óbvio. Ex.:
`// Allocate remaining cents deterministically so identical inputs always produce identical shares.`
JSDoc em APIs públicas/contratos complexos quando agrega valor. TODOs precisam de contexto/tarefa.

## Verificação

```bash
pnpm format:check && pnpm lint && pnpm typecheck   # ou pnpm validate (inclui testes/arquitetura)
```

Critérios de aceitação: zero erros/warnings de lint, formatação Prettier, typecheck estrito, sem
código morto novo (`pnpm check:unused`). Referências: `docs/CODE_CONVENTIONS.md`,
`docs/ENGINEERING_STANDARDS.md`, `eslint.config.mjs`, `tsconfig.json`.
