# 0001 — Fundação de engenharia: pnpm, strict TS, ESLint/Prettier, Lefthook, dependency-cruiser, Knip e CI

- **Status:** Aceita
- **Data:** 2026-12-15
- **Relacionadas:** `AGENTS.md`, `docs/ENGINEERING_STANDARDS.md`, `docs/QUALITY_GATES.md`,
  `docs/CODE_CONVENTIONS.md`, `docs/DEPENDENCY_POLICY.md`, `docs/CI_CD.md`, D-13/D-14 em
  `docs/DECISIONS.md` (substituídas parcialmente: ESLint agora existe; Tailwind continua não usado).

## Contexto

O Rachô será desenvolvido por múltiplos agentes. Instruções textuais não garantem consistência;
era preciso impor padrões por ferramentas: tipagem, lint, formatação, arquitetura, testes,
cobertura, hooks e CI, sem overengineering para um mantenedor solo.

## Decisão

- **pnpm 10.28.1** como gerenciador (substitui npm/lockfile npm); Node fixado em `.node-version`
  (24.13.0) + `engines` + `.npmrc engine-strict`.
- **TypeScript strict ampliado:** `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `forceConsistentCasingInFileNames` somados às flags existentes; `tsconfig.node.json` para
  servidor/testes/configs. Código/templates corrigidos para passar sem `any`/assertions abusivas.
- **ESLint 9 flat config** com `@eslint/js`, `typescript-eslint` 8, `angular-eslint` 21
  (`tsRecommended`, `templateRecommended`, `templateAccessibility`), `simple-import-sort`,
  `eslint-config-prettier`; regras type-aware selecionadas (`no-floating-promises`,
  `no-misused-promises`, `await-thenable`, `no-unnecessary-type-assertion`), `no-explicit-any` e
  `no-restricted-imports` no domínio; `--max-warnings=0`.
- **Prettier** com `.prettierrc`/`.prettierignore`; baseline global formatado em commit próprio
  (`style:`); `eslint-plugin-tailwind` não instalado porque Tailwind não é usado (D-13).
- **Lefthook + lint-staged + Commitlint** (Conventional Commits): pre-commit rápido, commit-msg
  validado, pre-push com typecheck/property/arquitetura.
- **dependency-cruiser** com fronteiras (domínio puro, app não importa server, server não importa
  UI, sem ciclos/órfãos, produção não importa specs) e **Knip** para exports/arquivos/deps não
  usados (`ignoreExportsUsedInFile: true` para APIs internas).
- **Vitest coverage v8** com thresholds por glob no domínio (stmts ≥95%, branches ≥90%, funcs 100%,
  lines ≥95%) e testes adicionais de Pix/money/ledger.
- **GitHub Actions** dividido em `quality.yml`, `integration.yml`, `security.yml` + Dependabot +
  PR template; **Gitleaks** no CI e `scripts/check-secrets.mjs` leve no hook local.
- **Scripts padronizados** em `package.json` (`validate`, `validate:full`, `check:*`, `mobile:*`);
  scripts só para ferramentas reais (sem db:* Supabase enquanto não integrado).
- **Budgets Angular** recalibrados a partir do build real (~506 kB brutos): initial 650 kB warn /
  800 kB error; anyComponentStyle 16/24 kB (antes 500 kB warn disparava com o bundle real).

## Alternativas consideradas

- **Nx/ESLint boundaries:** Nx seria pesado para app único; dependency-cruiser + `no-restricted-imports`
  atendem com menos configuração.
- **Husky:** Lefthook escolhido (config YAML única, rápido, multi-plataforma); não usar os dois.
- **Tailwind + prettier-plugin-tailwindcss:** o projeto usa SCSS + tokens; migração seria mudança
  ampla e arriscada fora do escopo. Reavaliar em ADR próprio se o design system pedir.
- **Lighthouse CI:** adiado (sem preview estável; `perf:audit` + Chrome DevTools MCP). Sem OSV/
  Semgrep nesta fase para não duplicar `pnpm audit`/Dependabot/Dependency Review/CodeQL.

## Consequências

- Positivas: gates automáticos para formato, lint, tipos, testes, cobertura, arquitetura, código
  morto, segredos, dependências e build; padrão de hooks/CI documentado.
- Trade-offs: baseline Prettier gerou diff grande de formatação (commit próprio); flags strict
  exigirão cuidado em código novo (`??`, guards); `pnpm` com build scripts explícitos; 29 alertas
  de `tar` em devDependencies permanecem (produção limpa) e não devem ser “corrigidos” com
  `audit fix --force`; CI ainda não validado em runner real.
- Reversão: qualquer ferramenta pode ser removida isoladamente; regras de arquitetura/qualidade
  não devem ser enfraquecidas sem novo ADR e aprovação do orquestrador.
