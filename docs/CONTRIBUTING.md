# Contribuindo com o Rachô

Projeto mantido por uma pessoa com apoio de agentes de IA. O objetivo é contribuir com mudanças
pequenas, verificáveis e alinhadas à arquitetura — sem burocracia desnecessária.

## Ambiente

- Node 24.13.0 (`.node-version`), pnpm 10.28.1 (`packageManager`), Git.
- `pnpm install` (roda também `lefthook install` via `prepare`).
- `pnpm run dev` sobe API local (PGlite em `.racho-data/`, `127.0.0.1:8787`) + Angular
  (`http://localhost:4200`, proxy `/api`). Alternativas: `pnpm api`, `pnpm start`, `pnpm preview`.
- No Windows, se `pnpm`/`npm` forem bloqueados por ExecutionPolicy, use `pnpm.cmd`/`npx.cmd` ou
  `cmd /c "pnpm ..."`.
- Docker/daemon não é necessário para o fluxo local atual. Supabase local/hospedado não está
  habilitado sem autorização explícita (ver `docs/ACTIVE_CONTEXT.md`).

## Fluxo de trabalho

1. Escolha/defina o objetivo com critérios de aceitação (use `docs/PRODUCT_SPEC.md`,
   `docs/IMPLEMENTATION_STATUS.md`, `docs/QUALITY_GATES.md`).
2. Crie uma branch: `feat/<slug>`, `fix/<slug>`, `refactor/<slug>`, `test/<slug>`, `docs/<slug>`,
   `chore/<slug>`, `security/<slug>`. Para trabalho paralelo de agentes, use worktrees.
3. Leia o mínimo necessário: `AGENTS.md`, doc/skill do módulo, arquivos envolvidos.
4. Implemente com testes proporcionais ao risco (TDD para domínio/regras; testes negativos para
   autorização). Não enfraqueça regras para passar.
5. Rode `pnpm validate` e, conforme o risco, `pnpm test:api`, `pnpm test:e2e:chromium`,
   `pnpm test:a11y`, `pnpm build`, `pnpm test:coverage`, `pnpm check:unused`.
6. Para UI, capture/inspecione screenshots (320/390/1440, claro/escuro) e rode axe.
7. Atualize a documentação cujo contrato/estado mudou (`IMPLEMENTATION_STATUS`, `TEST_MATRIX`,
   `ACTIVE_CONTEXT`, ADR, docs do módulo).
8. Commit em Conventional Commits (validado por commitlint), um assunto por commit. Não faça push,
   deploy, tag/release nem migração remota sem autorização explícita.

## Padrões obrigatórios

- Código em inglês, UI em pt-BR; nomes e arquivos conforme `docs/CODE_CONVENTIONS.md`.
- TypeScript strict, ESLint 0 warnings, Prettier, sem `any`/`@ts-ignore`/`eslint-disable` global.
- Invariantes financeiros em `docs/FINANCIAL_ENGINE.md` e regras de produto em
  `docs/PRODUCT_SPEC.md` não são negociáveis.
- Autorização/RLS/segredos em `docs/SECURITY.md` + `docs/THREAT_MODEL.md`.
- Fronteiras de arquitetura em `docs/ARCHITECTURE.md` (`pnpm check:architecture`).
- Dependência nova: justificar em PR/descrição e seguir `docs/DEPENDENCY_POLICY.md`.

## Hooks e CI

- `pre-commit`: lint-staged (ESLint --fix + Prettier nos arquivos staged) + `check-secrets --staged`.
- `commit-msg`: commitlint (Conventional Commits).
- `pre-push`: `typecheck`, `test:property`, `check:architecture`.
- CI (GitHub Actions — configurado, não executado em runner real ainda): `quality.yml`,
  `integration.yml`, `security.yml`. O CI é a validação definitiva; não contorne hooks/gates com
  `--no-verify` sem autorização.

## PRs

Use `.github/pull_request_template.md`: o que mudou, critérios de aceitação, evidências reais
(comandos + resultados), riscos/limitações. Para mudanças de agente, inclua o contrato de delegação
e o relatório de revisão independente quando aplicável.

## Onde tirar dúvidas

`AGENTS.md` (mapa e comandos), `docs/ARCHITECTURE.md`, `docs/ENGINEERING_STANDARDS.md`,
`docs/QUALITY_GATES.md`, `docs/TESTING_STRATEGY.md`, `.agents/skills/racho-*/SKILL.md`,
`docs/AGENT_REGISTRY.md`, `docs/MCP_SETUP.md`.
