# Active Context — Rachô

Última atualização: **2026-12-15** (sessão de setup de MCPs, Skills, subagentes, context engineering
e fundação de engenharia). Estado anterior: núcleo funcional + páginas públicas SSG + PWA + docs.

## Estado atual

- **Produto:** núcleo funcional local + 13 rotas públicas pré-renderizadas + PWA; sem mudança de
  escopo funcional nesta sessão (apenas correções de tipagem strict, acessibilidade/lint e rename do
  output `cancel` → `dismiss` e `start` → `startRequested`).
- **Engenharia:** pnpm 10.28.1, TypeScript strict ampliado, ESLint 9 flat (Angular ESLint +
  typescript-eslint + simple-import-sort), Prettier, Lefthook + lint-staged + Commitlint,
  dependency-cruiser, Knip, Vitest coverage com thresholds, workflows GitHub Actions
  (quality/integration/security), Dependabot, PR template, secret scan local + Gitleaks config.
- **OpenCode:** 2.5.1; `opencode.json` do projeto com MCPs `angular-cli` (local read-only),
  `context7`, `deepwiki`, `supabase` (projeto Racho, AUTH_REQUIRED), `chrome-devtools` (1.16.0);
  `default_agent: racho-orchestrator`; permissões de workspace; 20 Skills `racho-*` + 13 Skills
  externas em `.agents/skills/`; 18 agentes `racho-*` em `.opencode/agents/`.
- **Supabase:** apenas MCP configurado (URL com `project_ref`); aguarda aprovação do usuário
  (respostas às perguntas: local x direto, escopo, incremental x total) e login OAuth. Nenhum
  arquivo/CLI/SQL do Supabase foi executado.

## Evidências desta sessão (2026-12-15)

| Verificação                      | Resultado real                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | exit 0 (hooks sincronizados via prepare)                                                                                                                                                                                                                                                                                                                                            |
| `pnpm validate`                  | exit 0: Prettier OK, ESLint 0 warnings, typecheck OK, Vitest 27/27, depcruise 0 violações (43 módulos, 88 deps)                                                                                                                                                                                                                                                                     |
| `pnpm test:coverage`             | exit 0; domínio: 98,35% stmts / 93,16% branches / 100% funcs / 100% lines (thresholds 95/90/100/95)                                                                                                                                                                                                                                                                                 |
| `pnpm test:api`                  | exit 0: 2/2 testes (PGlite, RLS, convites, concorrência, reabertura)                                                                                                                                                                                                                                                                                                                |
| `pnpm check:unused`              | exit 0 (Knip sem issues)                                                                                                                                                                                                                                                                                                                                                            |
| `pnpm check:secrets`             | exit 0 (`check-secrets: OK (arquivos versionados)`)                                                                                                                                                                                                                                                                                                                                 |
| `pnpm check:security`            | exit 0 (`pnpm audit --prod`: nenhuma vulnerabilidade conhecida)                                                                                                                                                                                                                                                                                                                     |
| `pnpm check:security:full`       | exit 1: 29 alertas (8 moderate, 21 high) — todos `tar` via `@angular/cli>pacote>tar` (dev toolchain; documentado em `DEPENDENCY_POLICY.md`)                                                                                                                                                                                                                                         |
| `pnpm build`                     | exit 0: 13 rotas pré-renderizadas; bundle inicial 506,02 kB brutos / 141,21 kB gzip                                                                                                                                                                                                                                                                                                 |
| `pnpm test:e2e:chromium`         | exit 0: 15/15 (API + `ng serve` via `webServer` do Playwright)                                                                                                                                                                                                                                                                                                                      |
| `opencode-cli mcp list`          | `angular-cli`, `chrome-devtools`, `context7`, `deepwiki`, `fastsh`, `personal_cloudflare_api`, `personal_github`, `personal_supabase`, `personal_supabase` conectados (9); `supabase` needs authentication (1)                                                                                                                                                                      |
| `opencode-cli debug agents`      | 18 agentes `racho-*` reconhecidos (26 agentes no total)                                                                                                                                                                                                                                                                                                                             |
| Validação MCP                    | angular-cli (`list_projects`, `get_best_practices`), context7 (`resolve-library-id`, `query-docs`), deepwiki (`read_wiki_structure`), chrome-devtools (`list_pages`), CF (`whoami`, `docs`, `search`), GitHub (`get_me`)                                                                                                                                                            |
| Smoke test delegação 1           | `racho-researcher`: OK — resumo de `linkedSignal` via Context7 (`/websites/angular_dev`), sem editar arquivos                                                                                                                                                                                                                                                                       |
| Smoke test delegação 2           | `racho-documentation`: OK — apontou divergências npm→pnpm em README/AGENTS/TEST_MATRIX; README/AGENTS corrigidos nesta sessão; TEST_MATRIX atualizado abaixo                                                                                                                                                                                                                        |
| Smoke test delegação 3           | `racho-security-auditor`: APROVAR no escopo (0 Critical/High); Low: `THREAT_MODEL.md` ausente (criado nesta sessão) e testes negativos faltantes (convite expirado, convite por não-dono, membro vinculado, membro A lendo revisões do grupo B sob `racho_member`); Info: 409 em UUID existente revela existência a quem já conhece o id; hash de replay sensível à ordem de chaves |

## Decisões desta sessão

- ADRs em `docs/decisions/`: `0001-engineering-foundation.md` (pnpm, strict TS, ESLint/Prettier,
  Lefthook, dependency-cruiser, Knip, CI), `0002-opencode-agents-mcp-skills.md` (MCPs/Skills/agentes),
  `0003-supabase-integration-pending.md` (proposta aguardando aprovação).
- Modelos reais mapeados: `opencode-go/glm-5.4#high` (capaz) e `opencode-go/glm-5.3-flash#low`
  (econômico), pois “Astra 6.3/Sol 6.2” não existem neste ambiente.
- Config global do OpenCode limpa: removidos `dalibre` (falha ECONNREFUSED) e `cloudflare-api`
  (duplicado/needs auth); backup em `~/.config/opencode/opencode.json.bak-2026-12-15`.
- `SITE_URL` continua `https://racho.app.br` (placeholder); Supabase local/hospedado não foi tocado.

## Pendências / próximos passos executáveis

1. **Usuário:** responder às confirmações do Supabase (local x direto, escopo inicial, incremental
   x total) e, se seguir, rodar `supabase login` no próprio terminal; conectar OAuth no `/mcps` para
   `supabase` (e decidir sobre `personal_supabase`). Adicionar secret key/senha do banco em
   `.env.local` (nunca no chat). Ver `docs/decisions/0003-supabase-integration-pending.md`.
2. **Testes negativos sugeridos pelo auditor de segurança** — implementados nesta sessão em
   `server/api.test.ts` (convite por não-dono 403, vaga já vinculada 409, dono tentando desvincular
   403, convite expirado 404, RLS direto de membro do grupo A não vendo grupo/revisões do grupo B).
   `pnpm test:api` continua 2/2 com as novas asserções.
3. **Validar CI no GitHub** (push real, permissões Gitleaks/CodeQL conforme visibilidade do repo)
   e, se desejado, fixar Actions por SHA.
4. **Supabase (após OK):** CLI + init + link + migrations/RLS + conexão incremental do Angular
   (cliente supabase-js + env pública; secret só no servidor), seguindo quickstart Angular e
   `docs/DATABASE_STANDARDS.md`.
5. **Próximas features do produto:** seguem em `docs/IMPLEMENTATION_STATUS.md` (backend público,
   auth Google/magic link, domínio real, Capacitor/API base, recorrências, OCR etc.).
6. **Dívida de ferramenta:** 29 alertas `tar` em devDependencies (aguardar upstream/atualizar
   Angular CLI; não usar `audit fix --force`); LHCI/Semgrep/OSV-Scanner adiados; `HomeComponent`
   segue como shell legado a extrair; ESLint/Prettier já ativos.

## Ambiente e processos

- Windows 11, Node 24.13.0, pnpm 10.28.1, OpenCode Desktop 2.5.1 (`opencode-cli` em
  `%APPDATA%\ai.opencode.desktop\cli\2.5.1-x64\opencode-cli.exe`), JDK 1.8, sem Android SDK/Xcode,
  Docker CLI presente (daemon parado).
- Portas 4200/8787/4300 livres ao final (processos de verificação encerrados; Playwright encerra
  seus webServers).
- Logs e `screenshots/`/`.playwright-cli/` são ignorados pelo git. `.racho-data/` permanece local.

## Comandos rápidos

```powershell
pnpm.cmd validate
pnpm.cmd test:coverage
pnpm.cmd test:api
pnpm.cmd test:e2e:chromium
pnpm.cmd build
```
