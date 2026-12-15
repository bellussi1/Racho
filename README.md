# Rachô

**Rachou a conta. Resolveu.**

Aplicativo brasileiro para dividir despesas entre amigos, casais, colegas e repúblicas. Registra
quem pagou o quê, calcula saldos em centavos exatos, sugere acertos, gera Pix Copia e Cola/QR Code
e funciona offline. Inclui calculadoras públicas gratuitas e indexáveis que viram grupos reais.

> Princípio do produto: **mais rolê, menos conta.** O Rachô não movimenta dinheiro e não tem
> anúncios.

## Estado atual (15/12/2026)

Núcleo funcional real, testado e executável localmente, com fundação de engenharia automatizada
(pnpm, TypeScript strict, ESLint, Prettier, hooks, arquitetura, cobertura, CI). Ainda **não é um
lançamento público**: veja [Limitações conhecidas](#limitações-conhecidas) e
`docs/IMPLEMENTATION_STATUS.md`.

- **OK e verificado:** motor financeiro em centavos inteiros, contas/login/convidadas, grupos e
  convites individuais, despesas com 5 formas de rateio (incluindo comanda por item), acertos com
  Pix e confirmação manual, offline-first com detecção de conflito, histórico versionado,
  importação CSV (Splitwise e genérica), exportação CSV/JSON/impressão, relatórios por grupo,
  tema claro/escuro/sistema global com toggle no cabeçalho, PWA instalável com service worker
  seletivo (chunks lazy sob demanda e offline validado), 13 páginas públicas pré-renderizadas (calculadoras + conteúdo)
  com SEO/JSON-LD/sitemap, testes unitários, de API, E2E em Chromium/Firefox/WebKit e axe WCAG 2.2 AA.
- **Fundação de engenharia:** pnpm + lockfile, TS strict ampliado, ESLint flat + Angular ESLint,
  Prettier, Lefthook + lint-staged + commitlint, dependency-cruiser, Knip, coverage thresholds,
  workflows GitHub Actions (quality/integration/security), Dependabot e PR template.
- **Setup de agentes:** OpenCode Desktop 2.5.1 com MCPs (Angular CLI, Context7, DeepWiki,
  Chrome DevTools, Cloudflare, GitHub; Supabase aguardando OAuth), 33 Skills (13 externas + 20 do
  Rachô) e 18 subagentes especializados — ver `docs/MCP_SETUP.md`, `docs/SKILLS_REGISTRY.md`,
  `docs/AGENT_REGISTRY.md`.
- **Parcial / não implementado:** login Google e magic link, OCR/leitura de recibos, recorrências,
  multi-moeda, notificações, busca avançada, recursos sociais, monetização, builds nativos e deploy
  público da API. Integração Supabase está planejada e aguardando aprovação do usuário.

## Stack

| Camada               | Tecnologia                                                                                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend             | Angular 21 (standalone, signals, Reactive Forms), TypeScript strict, SCSS com design tokens, Lucide Icons                                                                     |
| Dados locais/offline | Dexie (IndexedDB) com fila persistente e reconciliação                                                                                                                        |
| PWA / SSG            | `@angular/service-worker`, Web App Manifest, prerender estático (`outputMode: "static"`)                                                                                      |
| API local            | Node 24 + HTTP nativo, Zod, PGlite (PostgreSQL embutido) com SQL versionado e Row Level Security                                                                              |
| Multiplataforma      | Capacitor 8 (projetos `android/` e `ios/` gerados; sem plugins/builds)                                                                                                        |
| Qualidade            | pnpm 10, ESLint 9 + angular-eslint 21 + typescript-eslint 8, Prettier 3, Lefthook, lint-staged, Commitlint, dependency-cruiser, Knip, Vitest 4 + fast-check, Playwright + axe |
| CI/CD                | GitHub Actions (quality, integration, security), Dependabot, Gitleaks, CodeQL/Dependency Review                                                                               |
| Bibliotecas          | `qrcode`, `papaparse`, `@fontsource-variable/plus-jakarta-sans`                                                                                                               |

## Começando

Pré-requisitos: **Node 24.13.0** (`.node-version`), **pnpm 10.28.1** (`packageManager`) e Git.
No Windows, se `pnpm`/`npm` forem bloqueados por ExecutionPolicy, use `pnpm.cmd`/`npx.cmd` ou
`cmd /c "pnpm ..."`.

```bash
pnpm install       # instala dependências e hooks (Lefthook via prepare)
pnpm dev           # API em http://127.0.0.1:8787 + app em http://localhost:4200
```

Abra `http://localhost:4200`. Sem credenciais externas, tudo funciona localmente. A API grava em
`.racho-data/` (PGlite). Para rodar separado: `pnpm api` e `pnpm start`.

### Build de produção e pré-visualização

```bash
pnpm build         # dist/racho/browser: 13 rotas pré-renderizadas, ngsw, manifest, ícones
pnpm api           # em outro terminal
pnpm preview       # http://127.0.0.1:4300 servindo o build com proxy /api
```

O `preview` permite testar o service worker, o HTML pré-renderizado e o bundle de produção sem
infraestrutura externa.

### Seed de demonstração (opcional)

Com a API rodando, crie uma conta nova e um grupo de viagem com 5 despesas:

```powershell
$env:DEMO_LOGIN='demo'; $env:DEMO_PASSWORD='uma-senha-local-com-12+'
pnpm run seed:demo
Remove-Item Env:DEMO_LOGIN, Env:DEMO_PASSWORD
```

## Scripts

| Script                                                                    | Descrição                                                                               |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `pnpm dev` / `pnpm api` / `pnpm start`                                    | API + dev server juntos / só API local / só `ng serve`.                                 |
| `pnpm build` / `pnpm preview`                                             | Build de produção com SSG+PWA / servidor estático local com proxy `/api`.               |
| `pnpm lint` / `pnpm lint:fix`                                             | ESLint flat + Angular ESLint + a11y de template (0 warnings).                           |
| `pnpm format` / `pnpm format:check`                                       | Prettier em todo o repositório / verificação.                                           |
| `pnpm typecheck`                                                          | `tsc --noEmit` em app, specs e Node (servidor/testes/configs).                          |
| `pnpm test` / `pnpm test:unit` / `pnpm test:property`                     | Vitest (todos) / unitários / fast-check do domínio.                                     |
| `pnpm test:coverage`                                                      | Vitest + cobertura V8 com thresholds do domínio.                                        |
| `pnpm bench`                                                              | Microbenchmark reproduzível das projeções financeiras (`docs/BENCHMARKS.md`).           |
| `pnpm test:api`                                                           | `node:test` da API/RLS/concorrência com PGlite descartável.                             |
| `pnpm test:e2e` / `pnpm test:e2e:chromium` / `pnpm test:a11y`             | Playwright (fluxos, sync, público, axe).                                                |
| `pnpm test:pwa`                                                           | Build de produção: rotas/voltar/deep link + SW/offline/lazy cache.                      |
| `pnpm check:architecture` / `pnpm check:unused`                           | dependency-cruiser / Knip.                                                              |
| `pnpm check:secrets` / `pnpm check:security` / `pnpm check:security:full` | Segredos no repo / audit prod (bloqueante) / audit completo (relatório).                |
| `pnpm validate` / `pnpm validate:full`                                    | Gates rápidos (format+lint+typecheck+unit+arquitetura) / + API + build + E2E Chromium.  |
| `pnpm assets` / `pnpm audit:visual` / `pnpm perf:audit`                   | Ícones PWA/OG / screenshots de auditoria / LCP-CLS-long tasks no preview.               |
| `pnpm seed:demo`                                                          | Conta/grupo de demonstração (requer `DEMO_LOGIN`/`DEMO_PASSWORD` e API ativa).          |
| `pnpm mobile:sync` / `mobile:android` / `mobile:ios`                      | Capacitor sync / abrir projetos nativos (requer SDK/Xcode).                             |
| `pnpm env:sync`                                                           | Gera a env pública do Supabase (`src/environments/supabase.generated.ts`).              |
| `pnpm deploy`                                                             | Build de produção + deploy no Cloudflare Worker `racho` (`racho.bellussi.dev`).         |
| `pnpm db:start` / `db:stop` / `db:status`                                 | Sobe/para/consulta o Supabase local em Docker (`127.0.0.1:54321`/`54322`).              |
| `pnpm db:new <nome>` / `db:migrate` / `db:reset` / `db:types`             | Nova migration / aplica locais / recria banco local / gera tipos TS do schema `public`. |

Os testes E2E sobem API e dev server automaticamente (ou reutilizam os que já estiverem rodando).
Para rodar contra o build de produção: `E2E_BASE_URL=http://localhost:4300 pnpm test:e2e`.
`E2E_BROWSERS=chromium,firefox,webkit` seleciona browsers.

## Funcionalidades

- **Contas e convidados:** sessão anônima autenticada, conta com login/senha (scrypt), vínculo de
  login ao convidado, sessão de 30 dias, sair com limpeza do cache local.
- **Grupos:** tipos (Amigos, Viagem, Restaurante, Churrasco, Festa, Casa, República, Casal,
  Assinaturas, Personalizado), favoritos, descrição, orçamento, arquivar/reabrir, convites
  individuais via link/QR/WhatsApp com expiração de 7 dias e revocação.
- **Despesas:** múltiplos pagadores, divisão igual, valores exatos, porcentagem, pesos/cotas e
  comanda por item (consumo individual + taxa/desconto proporcionais), categorias, notas, detecção
  de duplicata, editar, anular/restaurar, duplicar.
- **Saldos e acertos:** ledger auditável, simplificação gulosa, acerto parcial/total, Pix estático
  (Copia e Cola + QR) gerado no cliente, estados pendente/confirmado/contestado/revertido, somente
  confirmação altera saldo.
- **Offline-first:** cache IndexedDB, fila de operações com UUID idempotente, sync ao voltar
  online/focar, conflito no mesmo registro exige decisão manual, descarte de alterações locais.
- **Relatórios e dados:** consumo por pessoa, categoria, período, orçamento vs realizado, mudança
  mensal, resumo copiável; importação CSV (Splitwise ou mapeamento manual) com prévia e rejeições;
  exportação CSV, JSON e impressão/PDF.
- **Páginas públicas:** `/dividir-conta`, `/dividir-conta-restaurante`, `/dividir-conta-por-item`,
  `/calculadora-de-churrasco`, `/dividir-aluguel`, `/dividir-gastos-casal`,
  `/dividir-gastos-republica`, `/dividir-viagem`, `/alternativa-splitwise`, `/ajuda`,
  `/privacidade`, `/termos`. Todas calculam de verdade, sem cadastro, e levam o resultado para um
  grupo real.
- **PWA:** manifest, ícones 192/512/maskable, apple-touch-icon, service worker (assets; API não é
  cacheada pelo SW — o offline é responsabilidade do Dexie).

Capturas de auditoria ficam em `screenshots/` (geradas localmente, não versionadas).

## Qualidade e engenharia

- **Gates:** `pnpm validate` (rápido) e `pnpm validate:full`; detalhes em `docs/QUALITY_GATES.md`.
- **Cobertura:** domínio com thresholds em `vitest.config.ts` (stmts ≥95%, branches ≥90%, funcs
  100%, lines ≥95%; rápido atual ~98/93/100/100).
- **Arquitetura:** `docs/ARCHITECTURE.md` + `.dependency-cruiser.cjs` (domínio puro, sem ciclos/
  órfãos, app não importa server, server não importa UI). Knip sem issues.
- **Hooks:** Lefthook (`lefthook.yml`): pre-commit lint-staged + segredos; commit-msg commitlint;
  pre-push typecheck + property tests + arquitetura.
- **CI:** `.github/workflows/{quality,integration,security}.yml` (configurados; não executados em
  runner real ainda). Dependabot em `.github/dependabot.yml`.
- **Dependências:** `pnpm audit --prod` limpo; 29 alertas `tar` em toolchain dev documentados em
  `docs/DEPENDENCY_POLICY.md` (não usar `audit fix --force`).
- **Setup de agentes:** `AGENTS.md`, `opencode.json`, `.opencode/agents/*`, `.agents/skills/*`.

## Estrutura

```
src/
  domain/            motor financeiro puro + testes property-based
  environments/      supabase.generated.ts (gitignored, gerado por `pnpm env:sync`)
  app/
    core/            state/{store,projections,group-view,activity,debounced-query}.ts, seo/, theme/
    layouts/         app-shell (autenticado) e public-layout (páginas públicas)
    features/        welcome, dashboard, groups, activity, profile, workspace,
                     expenses, settlements, reports, import-export, calculators/<slug>, content
    shared/          handoff/handoff.ts, theme-toggle/, utilities/qr.ts
  styles/            index.scss (tokens e base) e public.scss
server/              API local, validação Zod, migração SQL/RLS, testes, seed
supabase/            config.jsonc, migrations versionadas, README local-first
tests/               Playwright: flows, sync, public, a11y
scripts/             dev, preview, sync-env, assets, visual-audit, perf-audit, check-secrets
public/              manifest, ícones, og-image, robots, sitemap, _headers
android/ ios/        projetos Capacitor (não publicados)
docs/                especificação, arquitetura, padrões, segurança, status, testes, deploy, agentes
.opencode/agents/    18 subagentes racho-* (OpenCode)
.agents/skills/      33 Skills (13 oficiais + 20 racho-*)
```

## Documentação

- [AGENTS.md](AGENTS.md) — guia compacto para agentes (leia primeiro).
- [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) — escopo e regras de produto.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — arquitetura, fluxos e estrutura.
- [docs/FINANCIAL_ENGINE.md](docs/FINANCIAL_ENGINE.md) — contrato matemático do dinheiro.
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — identidade, tokens e componentes.
- [docs/SECURITY.md](docs/SECURITY.md) · [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) — segurança e ameaças.
- [docs/ENGINEERING_STANDARDS.md](docs/ENGINEERING_STANDARDS.md) · [docs/CODE_CONVENTIONS.md](docs/CODE_CONVENTIONS.md) · [docs/QUALITY_GATES.md](docs/QUALITY_GATES.md)
- [docs/TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md) · [docs/TEST_MATRIX.md](docs/TEST_MATRIX.md) · [docs/BENCHMARKS.md](docs/BENCHMARKS.md)
- [docs/OFFLINE_SYNC.md](docs/OFFLINE_SYNC.md) · [docs/PLATFORM.md](docs/PLATFORM.md)
- [docs/DATABASE_STANDARDS.md](docs/DATABASE_STANDARDS.md) · [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md)
- [docs/CI_CD.md](docs/CI_CD.md) · [docs/DEPENDENCY_POLICY.md](docs/DEPENDENCY_POLICY.md)
- [docs/MCP_SETUP.md](docs/MCP_SETUP.md) · [docs/SKILLS_REGISTRY.md](docs/SKILLS_REGISTRY.md) · [docs/AGENT_REGISTRY.md](docs/AGENT_REGISTRY.md) · [docs/CONTEXT_ENGINEERING.md](docs/CONTEXT_ENGINEERING.md)
- [docs/DECISIONS.md](docs/DECISIONS.md) · [docs/decisions/](docs/decisions/README.md) — ADRs.
- [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) · [docs/ACTIVE_CONTEXT.md](docs/ACTIVE_CONTEXT.md) — estado e handoff.
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) · [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Variáveis de ambiente

Nenhuma é obrigatória para rodar localmente. Todas estão documentadas em `.env.example`:
`RACHO_PORT`, `RACHO_DATA_DIR`, `RACHO_NATIVE`, `DEMO_LOGIN`, `DEMO_PASSWORD`,
`RACHO_PREVIEW_PORT`, `RACHO_API_URL`, `E2E_BASE_URL`, `E2E_BROWSERS`, `AUDIT_BASE_URL`.
Nunca leia/versione `.env` com segredos.

Supabase local (opcional): `.env.local` (gitignored, nunca versionar) guarda `SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWKS_URL` e campos vazios para segredos de servidor
(`SUPABASE_SECRET_KEY`, `SUPABASE_DB_PASSWORD`). Apenas URL e publishable key são expostas ao
cliente via `pnpm env:sync`; siga `supabase/README.md`.

## Limitações conhecidas

- A API é um processo Node local com PGlite; **não há deploy público da API** nem adapter para
  PostgreSQL/Supabase gerenciado ou Cloudflare Workers. O frontend estático já está publicado em
  `https://racho.bellussi.dev` (Cloudflare Worker Static Assets `racho`, `pnpm deploy`), mas login,
  convidado e grupos dependem de uma API pública ainda pendente.
- Supabase local é usado **apenas como ferramenta de desenvolvimento** (stack Docker + MCPs);
  a UI não expõe painel de teste. O projeto hospedado (`bafotkzlvrdojmckdlyq`, plano Free) segue
  **vazio e intocado**; a arquitetura-alvo de produção é Supabase hospedado + Cloudflare Worker
  (Hono) + frontend em `https://racho.bellussi.dev` (ADR 0004), pendente de OK explícito para
  mudanças remotas (ver `docs/MCP_SETUP.md` e `supabase/README.md`).
- Login Google, magic link, OCR/recibos, recorrências, parcelamento na UI, multi-moeda, notificações
  push, anexos, comentários/reações, monetização e busca avançada **não estão implementados**.
- Android/iOS: projetos Capacitor gerados, mas o build não foi compilado neste ambiente (JDK 1.8,
  sem Android SDK; iOS exige macOS/Xcode) e falta configurar a URL da API para o shell nativo.
- `SITE_URL` é `https://racho.bellussi.dev` (zona `bellussi.dev` na Cloudflare): frontend estático
  publicado com domínio/DNS e CSP validados. A API/Worker Hono + Supabase hospedado (ADR 0004)
  seguem pendentes de `supabase login`/OAuth e OK explícito para mudanças remotas.
- Logos, ícones e textos foram criados para o projeto. Licença de distribuição ainda não definida.
