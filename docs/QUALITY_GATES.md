# Quality Gates — Rachô

Uma alteração **não** é considerada concluída se qualquer gate aplicável falhar. Não contorne gates,
não altere testes corretos para acomodar implementação errada, não reduza cobertura artificialmente,
não use supressões globais. Exceções: específicas, justificadas, documentadas, revisáveis e, de
preferência, temporárias — com aprovação do orquestrador.

## Gates obrigatórios

| Gate                          | Comando                                           | Critério                                                                |
| ----------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------- |
| Formatação                    | `pnpm format:check`                               | 100% Prettier (`.prettierrc`), sem alterações pendentes                 |
| Lint                          | `pnpm lint`                                       | ESLint flat + Angular ESLint + a11y de template, **0 erros/warnings**   |
| Type checking                 | `pnpm typecheck`                                  | `tsconfig.app/spec/node` sem erros (strict + flags extras)              |
| Testes unitários              | `pnpm test:unit`                                  | Todos verdes                                                            |
| Property-based                | `pnpm test:property` (incluído em `test:unit`)    | Invariantes financeiros verdes (fast-check)                             |
| Cobertura                     | `pnpm test:coverage`                              | Domain: stmts ≥95%, branches ≥90%, funcs 100%, lines ≥95%               |
| API/RLS/Integração            | `pnpm test:api`                                   | Todos verdes (isolamento, convites, concorrência, migração)             |
| E2E + A11y                    | `pnpm test:e2e:chromium` (ou `pnpm test:a11y`)    | Fluxos, sync/offline, público/SEO, axe WCAG 2.2 AA sem violações        |
| Arquitetura                   | `pnpm check:architecture`                         | 0 violações de dependency-cruiser                                       |
| Código/deps não usados        | `pnpm check:unused`                               | Knip sem issues                                                         |
| Build                         | `pnpm build`                                      | 13 rotas pré-renderizadas, PWA/SW, budgets Angular respeitados          |
| Segredos                      | `pnpm check:secrets` (local/hook) + Gitleaks (CI) | Nenhum segredo/`.env` versionado                                        |
| Dependências (prod)           | `pnpm check:security`                             | `pnpm audit --prod --audit-level high` sem vulnerabilidades             |
| Dependências (dev, relatório) | `pnpm check:security:full`                        | Informar achados; não usar `fix --force`; ver `DEPENDENCY_POLICY.md`    |
| Visual (UI)                   | `pnpm audit:visual` + inspeção                    | 320/390/1440, claro/escuro, sem overflow/corte/sobreposição             |
| Documentação                  | revisão                                           | Docs de contrato/estado atualizados quando o comportamento/estado mudar |

Atalhos: `pnpm validate` = format:check + lint + typecheck + test:unit + check:architecture.
`pnpm validate:full` = validate + test:api + build + test:e2e:chromium.

## Sequência mínima antes de concluir (agentes)

```bash
pnpm exec prettier --write <arquivos alterados>
pnpm exec eslint <arquivos alterados> --fix
pnpm validate
# conforme o risco:
pnpm test:coverage && pnpm test:api && pnpm build && pnpm test:e2e:chromium && pnpm test:a11y
pnpm check:unused && pnpm check:secrets && pnpm check:security
```

Se um comando não puder ser executado no ambiente, registre explicitamente o motivo e o que ficou
não verificado — nunca invente sucesso.

## Gates financeiros adicionais (obrigatórios para operações financeiras)

- Invariantes validados (`Σ paid = total`, `Σ shares = total`, `Σ saldos = 0`).
- Property-based tests para alterações de algoritmo/rateio.
- Atomicidade, idempotência, concorrência e autorização cobertas por testes de API.
- Auditoria/histórico preservados; precisão monetária em centavos inteiros/BigInt.

## Onde cada gate roda

| Mecanismo                     | Cobertura                                                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Hooks locais (`lefthook.yml`) | pre-commit: lint-staged + check-secrets; commit-msg: commitlint; pre-push: typecheck + property + architecture  |
| CI `quality.yml`              | format, lint, typecheck, coverage (unit+property), architecture, knip, build                                    |
| CI `integration.yml`          | test:api, Playwright (E2E+sync+public+a11y) Chromium, artifacts                                                 |
| CI `security.yml`             | Gitleaks, pnpm audit prod + full report, Dependency Review (PR), CodeQL (público)                               |
| Testes                        | domínio/unit, API/RLS, E2E, axe                                                                                 |
| Revisão por agente            | `racho-code-reviewer` (código/regressões), `racho-architecture-reviewer`, `racho-security-auditor`              |
| Revisão humana                | design/UX, acessibilidade manual (teclado/foco/leitor de tela), aprovação de push/deploy/migração e de exceções |

O CI está configurado mas **ainda não foi executado em runner real** (sem push). Os gates locais
foram executados e estão registrados em `docs/TEST_MATRIX.md` e `docs/ACTIVE_CONTEXT.md`.

## Definition of Done (resumo)

Implementação real e integrada; critérios de aceitação atendidos; formatado; lint/typecheck/build;
testes relevantes executados e aprovados; segurança e acessibilidade verificadas quando cabível;
sem código morto novo; sem regressões conhecidas; documentação atualizada; limitações explícitas;
para finanças, todos os gates financeiros adicionais. Detalhes na skill `racho-orchestrator`.
