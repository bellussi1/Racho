# CI/CD — Rachô

Automação em `.github/workflows/*.yml` (GitHub Actions) + hooks locais (`lefthook.yml`). O CI é a
fonte definitiva de validação; hooks locais são rápidos e podem ser contornados. **Estado:** os
workflows foram criados e revisados estaticamente, mas **não foram executados em runner real do
GitHub** nesta fase (sem push remoto). O que foi executado localmente está em
`docs/TEST_MATRIX.md`.

## Workflows

### `quality.yml` — Quality Gate

Dispara em push para `main`/`master` e pull requests. Permissões `contents: read`; `concurrency`
cancela execuções antigas da mesma ref; timeout 20 min.
Passos: checkout → `pnpm/action-setup@v4` (10.28.1) → `actions/setup-node@v4` (`node-version-file:
.node-version`, cache pnpm) → `pnpm install --frozen-lockfile` → `pnpm format:check` → `pnpm lint`
→ `pnpm typecheck` → `pnpm test:coverage` (unitários + property-based + thresholds) →
`pnpm check:architecture` → `pnpm check:unused` → `pnpm build` (13 rotas SSG + PWA + budgets).

### `integration.yml` — Integration & E2E

Dispara em push `main`/`master`, pull requests e `workflow_dispatch`. Timeout 30 min.
Passos: install → `pnpm test:api` (PGlite descartável: migrations, RLS, concorrência, idempotência)
→ `pnpm exec playwright install --with-deps chromium` → `pnpm exec playwright test --project=chromium`
(o `webServer` do Playwright sobe API 8787 + `ng serve` 4200; cobre fluxos, sync/offline, público/SEO
e axe) → upload de `test-results/` e `coverage/` como artifact (7 dias, `if: always()`).
Firefox/WebKit estão configurados no `playwright.config.ts` (`E2E_BROWSERS`) e foram executados
localmente; no CI fica só Chromium para economizar minutos (ampliar quando houver volume).

### `security.yml` — Security

Push `main`/`master`, PRs, agendado semanal (segunda 06:00 UTC) e manual.

- **secrets:** `gitleaks/gitleaks-action@v2` com `fetch-depth: 0` (histórico completo). Em
  organizações pode exigir `GITLEAKS_LICENSE`; em conta pessoal é gratuito.
- **dependencies:** install → `pnpm audit --prod --audit-level high` (bloqueante) →
  `pnpm audit --audit-level high || true` (relatório dev; ver `DEPENDENCY_POLICY.md` —
  atualmente 29 alertas `tar` em toolchain dev) → `actions/dependency-review-action@v4`
  (`fail-on-severity: high`) em pull requests.
- **codeql:** `github/codeql-action` init/analyze para `javascript-typescript` com
  `security-extended`; condicionado a repositório público (`!github.event.repository.private`).
  Em repositório privado exige GitHub Advanced Security; alternativa futura: Semgrep com token
  configurado em Secrets (não instalado).
  Permissões: `contents: read` no topo; job CodeQL recebe `security-events: write`.

### `dependabot.yml`

Atualizações semanais (segunda): ecossistema npm na raiz, agrupadas (Angular em grupo próprio;
dev minor/patch em grupo; majors de Angular/TypeScript ignorados) e GitHub Actions agrupadas.
Limite de 5 PRs abertos.

### `pull_request_template.md`

Checklist de critérios de aceitação, invariantes financeiros, autorização/RLS, segredos, a11y,
documentação, quality gates e riscos.

## Hooks locais (Lefthook — instalado em `.git/hooks` via `pnpm exec lefthook install`; `prepare` roda no install)

- **pre-commit:** `pnpm exec lint-staged` (ESLint --fix `--max-warnings=0` + Prettier nos arquivos
  staged; Prettier nos demais formatos) e `node scripts/check-secrets.mjs --staged` (padrões de
  chave privada, tokens Supabase/GitHub/AI/AWS/JWT, service role, `.env`).
- **commit-msg:** `pnpm exec commitlint --edit {1}` (Conventional Commits; header ≤100).
- **pre-push:** `pnpm run typecheck`, `pnpm run test:property`, `pnpm run check:architecture`.
  E2E não roda em hook (fica para CI/execução explícita).

## Segurança do pipeline

- Permissões mínimas explícitas; sem `write-all`; sem `pull_request_target` com código não
  confiável; segredos só em GitHub Secrets/ambientes (nunca em YAML/logs/artifacts).
- Deploy não está habilitado: frontend estático pode ir para Cloudflare Pages quando houver domínio
  e autorização; backend público está bloqueado (ver `docs/DEPLOYMENT.md`). Não há deploy automático
  em produção, nem migrations automáticas no Supabase hospedado.
- Ambientes futuros: preview → staging → produção com aprovação; migrations de produção com
  dry-run + OK do usuário.
- Ações fixadas por tag principal; revisar/reforçar SHA pinning ao validar o pipeline no GitHub.

## O que falta validar (ações manuais/etapas futuras)

1. Rodar os três workflows em um push/PR real no GitHub e corrigir o que o runner revelar (ex.:
   dependência de sistema do Playwright, permissões do Gitleaks/CodeQL conforme visibilidade do
   repo).
2. Configurar proteção de branch exigindo Quality/Integration/Security (quando o repo for remoto).
3. Revisar `GITLEAKS_LICENSE` se o repositório pertencer a organização; configurar GHAS ou
   Semgrep se privado.
4. Adicionar deploy de preview (Cloudflare Pages) apenas com credenciais e aprovação explícita.
