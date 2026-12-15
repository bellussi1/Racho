---
name: Rachô DevSecOps
description: CI/CD, hooks, supply chain and security automation for Rachô — GitHub Actions quality/integration/security workflows, Lefthook, lint-staged, commitlint, secret scanning, dependency policy and deploy guardrails. Use when changing pipelines, hooks, scripts, dependencies or release/deploy config.
---

# Rachô DevSecOps

Automação é o que impede regressões entre agentes. Hooks locais são conveniência; o **CI é a fonte
definitiva** de validação. Leia `docs/CI_CD.md`, `docs/QUALITY_GATES.md`,
`docs/DEPENDENCY_POLICY.md`.

## Pipeline atual (GitHub Actions — configurado, não executado em runner real ainda)

- `.github/workflows/quality.yml` (push main/master, PR): pnpm 10.28.1 + Node `.node-version`
  (24.13.0) com cache → `pnpm install --frozen-lockfile` → `format:check` → `lint` → `typecheck` →
  `test:coverage` (unitários + property-based + thresholds) → `check:architecture` →
  `check:unused` → `build`. Permissões `contents: read`, `concurrency` cancela execuções antigas.
- `.github/workflows/integration.yml` (push/PR/manual): `test:api` (PGlite/RLS/concorrência) →
  instala Chromium (`playwright install --with-deps chromium`) → `playwright test --project=chromium`
  (fluxos, sync/offline, calculadoras/SEO, a11y) → artifact `test-results/` + `coverage/`.
  O Playwright sobe API (8787) e `ng serve` (4200) via `webServer` (`reuseExistingServer: true`).
- `.github/workflows/security.yml`: Gitleaks (secret scanning, histórico completo), auditoria de
  dependências (`pnpm audit --prod --audit-level high` bloqueante; relatório completo incluindo
  devDependencies não bloqueante), Dependency Review em PRs (`fail-on-severity: high`), CodeQL
  (javascript-typescript, `security-extended`) apenas em repositório público — privado exige GHAS
  ou provedor alternativo (ex.: Semgrep com token configurado manualmente).
- `.github/dependabot.yml`: atualizações semanais agrupadas (Angular separado, dev minor/patch,
  GitHub Actions); majors de Angular/TypeScript ignorados (migração planejada).
- `.github/pull_request_template.md`: checklist de aceitação e quality gates.
- Hooks locais (`lefthook.yml`, instalado com `pnpm exec lefthook install`; `prepare` roda no
  install): pre-commit → `lint-staged` (ESLint --fix + Prettier nos arquivos staged) +
  `scripts/check-secrets.mjs --staged`; commit-msg → `commitlint` (Conventional Commits);
  pre-push → `typecheck`, `test:property`, `check:architecture`. Não rode E2E completo em hook.
- Scripts de verificação: `pnpm validate` (rápido: format, lint, typecheck, unit, arquitetura),
  `pnpm validate:full` (+ API, build, E2E chromium), `check:unused`, `check:secrets`,
  `check:security`, `check:security:full`.

## Regras

1. **Privilégios mínimos** em workflows (`permissions` explícitas; nunca `write-all`); não expor
   segredos em PRs de forks; não usar `pull_request_target` com checkout de código não confiável.
2. **Não contornar gates:** proibido afrouxar lint/TS/testes/cobertura para passar; exceções
   específicas, justificadas e revisadas. Não editar workflow/hook para pular verificação sem
   aprovação do orquestrador.
3. **Segredos:** só em GitHub Secrets/ambientes; nunca em YAML, logs ou artifacts; use
   `{env:VAR}` no OpenCode. `pnpm check:secrets` + `.gitleaks.toml`; se um segredo vazar no
   histórico, documente revogação/rotação sem revelar valor.
4. **Supply chain:** lockfile obrigatório (`pnpm-lock.yaml`), `pnpm install --frozen-lockfile`,
   versões de Node/package manager fixadas (`.node-version`, `packageManager`). Antes de adicionar
   dependência avalie necessidade/manutenção/licença/segurança/tamanho/alternativa nativa. Não use
   `audit fix --force`. Vulnerabilidades atuais conhecidas: 29 alertas `tar` em toolchain de dev via
   `@angular/cli>pacote>tar`; dependências de produção sem vulnerabilidades conhecidas
   (`pnpm audit --prod` limpo) — não force override sem validar compatibilidade.
5. **Deploy:** sem deploy automático em produção; separar preview/staging/produção quando existir
   infra; migrations de produção controladas e com dry-run/aprovação; nunca push/deploy/migração
   remota por agente sem autorização explícita.
6. **Actions:** fixar versões principais (ex.: `@v4`) e revisar atualizações via Dependabot;
   para maior rigor, fixar por SHA após validar. Evitar pipelines redundantes e cachear pnpm.

## Checklist ao alterar CI/hooks/deps

- [ ] Workflows com `permissions` mínimas, `concurrency`, timeout e cache corretos.
- [ ] `pnpm validate` local passa; comandos novos existem de fato em `package.json`.
- [ ] Nenhum script fictício, segredo ou permissão excessiva adicionada.
- [ ] Documente em `docs/CI_CD.md`/`docs/QUALITY_GATES.md` e informe o que foi executado localmente
      x o que depende do runner (não declare CI verde sem execução real).
