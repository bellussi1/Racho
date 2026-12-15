---
name: Rachô Git Workflow
description: Git conventions for Rachô — branches, Conventional Commits, small atomic commits, worktrees for parallel agents, pull requests, SemVer and integration rules. Use when creating branches/commits, coordinating parallel agents or preparing a PR.
---

# Rachô Git Workflow

Estratégia simples (trunk-based) para um projeto solo com múltiplos agentes: histórico linear,
commits pequenos e verificáveis, integração frequente em `main`/`master`. Sem Git Flow complexo.

## Branches

- `main` (ou `master`, conforme o repositório): sempre verde; é a base de integração.
- Trabalho: `feat/<slug>`, `fix/<slug>`, `refactor/<slug>`, `test/<slug>`, `docs/<slug>`,
  `chore/<slug>`, `security/<slug>` (kebab-case curto).
- Uma branch por objetivo. Não misture refatoração ampla, formatação global e mudança funcional no
  mesmo commit/PR.

## Commits (Conventional Commits — validado por commitlint no hook `commit-msg`)

Formato: `type(scope): subject` (imperativo, minúsculo, sem ponto final; header ≤100 chars).
Tipos aceitos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`,
`revert`; escopos úteis: `expenses`, `groups`, `finance`, `ledger`, `pix`, `sync`, `auth`, `public`,
`seo`, `a11y`, `deps`, `ci`, `setup`, `docs`.

Exemplos: `feat(expenses): support multiple payers`, `fix(finance): reconcile weighted split
rounding`, `security(auth): restrict invite redemption`, `test(ledger): verify balance invariants`.

- Commits atômicos: cada um compila/passa nos testes que toca e tem uma responsabilidade.
- Nunca commitar: segredos, `.env` (exceto `.env.example`), `.racho-data/`, `dist/`, `screenshots/`,
  `.playwright-cli/`, logs, credenciais, chaves, arquivos gerados de IDE.
- Formatação global (Prettier) em commit próprio (`style:`), não junto de feature.
- Hooks: `pre-commit` (lint-staged + check-secrets), `commit-msg` (commitlint), `pre-push`
  (typecheck + property tests + arquitetura). Se um hook bloquear, corrija a causa — não use
  `--no-verify` sem autorização explícita.

## Trabalho paralelo com agentes

- Antes de paralelizar, verifique `git status` e a branch atual; não deixe trabalho de outro agente
  pela metade no mesmo diretório.
- Duas frentes que editam arquivos diferentes podem usar worktrees isolados:
  `git worktree add ../racho-<nome> -b feat/<nome>` (ou a ferramenta de worktree do OpenCode).
  O agente principal integra (merge/cherry-pick) e roda `pnpm validate`/E2E após integrar.
- Nunca dois agentes editando o mesmo arquivo ao mesmo tempo. Contratos e arquivos autorizados são
  delimitados no contrato de delegação.
- Ao terminar a frente, informe commits, arquivos, testes e pendências; atualize
  `docs/ACTIVE_CONTEXT.md`.

## Pull requests e releases

- Use `.github/pull_request_template.md`; explique o que mudou, critérios, evidências de quality
  gates e riscos/limitações.
- Versionamento SemVer quando houver releases públicas (`CHANGELOG.md` gerado a partir de commits).
- **Não** faça `git push`, abra PR remoto, crie tags/releases ou publique pacotes sem autorização
  explícita do usuário. O fluxo padrão desta fase são commits locais.
- Nunca reescreva histórico compartilhado nem faça `push --force` (regra de permissão: deny).

## Comandos

```bash
git status --short
git add <arquivos> && git commit -m "feat(scope): ..."
pnpm validate
```

Critérios de aceitação: branch/commit seguem a convenção; commitlint passa; nenhum arquivo proibido
versionado (`pnpm check:secrets`); diff coeso e verificável.
