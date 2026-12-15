# Rachô

**Rachou a conta. Resolveu.**

Aplicativo brasileiro para dividir despesas entre amigos, casais, colegas e repúblicas. Registra
quem pagou o quê, calcula saldos em centavos exatos, sugere acertos, gera Pix Copia e Cola/QR Code
e funciona offline. Inclui calculadoras públicas gratuitas e indexáveis que viram grupos reais.

> Princípio do produto: **mais rolê, menos conta.** O Rachô não movimenta dinheiro e não tem
> anúncios.

## Estado atual (15/12/2026)

Núcleo funcional real, testado e **publicado em produção** em `https://racho.bellussi.dev`
(Cloudflare Worker Static Assets + API `/api/*` + D1). Ainda não é um lançamento comercial completo:
veja [Limitações conhecidas](#limitações-conhecidas) e `docs/IMPLEMENTATION_STATUS.md`.

- **OK e verificado:** motor financeiro em centavos inteiros, autenticação **visitante ou conta
  Google** (OAuth direto, sem login/senha e sem Supabase Auth), grupos e convites individuais,
  despesas com 5 formas de rateio (incluindo comanda por item), acertos com Pix e confirmação
  manual, offline-first com detecção de conflito, histórico versionado, importação CSV (Splitwise e
  genérica), exportação CSV/JSON/impressão, relatórios, tema claro/escuro/sistema, PWA com service
  worker seletivo, 13 páginas públicas pré-renderizadas com SEO/JSON-LD/sitemap, API em D1 com
  idempotência/concorrência/convites, testes unitários/PBT, API, E2E Chromium e axe WCAG 2.2 AA.
- **Fundo de engenharia:** pnpm + lockfile, TS strict, ESLint flat + Angular ESLint, Prettier,
  Lefthook + lint-staged + commitlint, dependency-cruiser, Knip, coverage thresholds, workflows
  GitHub Actions, Dependabot e PR template.
- **Setup de agentes:** MCPs Angular CLI, Context7, DeepWiki, Chrome DevTools, Cloudflare e GitHub;
  skills do Rachô + externas; subagentes especializados (`docs/AGENT_REGISTRY.md`).
- **Parcial / não implementado:** ativação do Google em produção depende de criar o OAuth Client no
  Google Cloud e configurar os secrets do Worker; também faltam magic link, OCR/recibos,
  recorrências, multi-moeda, notificações, Storage/Realtime, cookie HttpOnly de sessão, exclusão
  automatizada de conta/LGPD, backups ensaiados do D1, builds nativos Android/iOS e push/CI remoto.

## Stack

| Camada               | Tecnologia                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend             | Angular 21 (standalone, signals, Reactive Forms), TypeScript strict, SCSS com design tokens, Lucide Icons                                     |
| Dados locais/offline | Dexie (IndexedDB) com fila persistente e reconciliação                                                                                        |
| PWA / SSG            | `@angular/service-worker`, Web App Manifest, prerender estático (`outputMode: "static"`)                                                      |
| Backend              | `server/core.ts` compartilhado (Zod, domínio, auth, idempotência) + Worker/D1 em produção + Node 24/`node:sqlite` local                       |
| Infra de produção    | Cloudflare Worker `racho` (Static Assets + `/api/*`) e D1 `racho-db`; domínio `https://racho.bellussi.dev`                                    |
| Auth                 | Visitante (sessão anônima) ou Google OAuth 2.0/OIDC direto; sem senha/scrypt/Supabase Auth                                                    |
| Multiplataforma      | Capacitor 8 (projetos `android/` e `ios/`; sem plugins/builds neste ambiente)                                                                 |
| Qualidade            | pnpm 10, ESLint 9 + angular-eslint 21 + typescript-eslint 8, Prettier 3, Lefthook, Commitlint, dependency-cruiser, Knip, Vitest 4, Playwright |

## Começando

Pré-requisitos: **Node 24.13.0** (`.node-version`), **pnpm 10.28.1** (`packageManager`) e Git.
No Windows, use `pnpm.cmd`/`npx.cmd` se o PowerShell bloquear scripts.

```bash
pnpm install       # instala dependências e hooks (Lefthook via prepare)
pnpm dev           # API em http://127.0.0.1:8787 + app em http://localhost:4200
```

Abra `http://localhost:4200`. Sem credenciais externas o app funciona em modo visitante; a API grava
em `.racho-data/racho.sqlite` (mesmo schema SQLite/D1 de produção). Para rodar separado: `pnpm api`
e `pnpm start`.

### Build de produção e pré-visualização

```bash
pnpm build         # dist/racho/browser: 13 rotas pré-renderizadas, ngsw, manifest, ícones
pnpm api           # em outro terminal
pnpm preview       # http://127.0.0.1:4300 servindo o build com proxy /api
```

### Login com Google local (opcional)

Exporte `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `APP_ORIGIN=http://localhost:4200` e cadastre
`http://localhost:4200/api/auth/google/callback` no OAuth Client do Google Cloud. Sem isso o botão
Google fica oculto e apenas o modo visitante é exibido.

### Seed de demonstração (opcional)

Com a API rodando, cria uma sessão visitante e um grupo de viagem com 5 despesas:

```powershell
$env:DEMO_NAME='Demonstração'
pnpm run seed:demo
Remove-Item Env:DEMO_NAME
```

## Scripts

| Script                                                                    | Descrição                                                                            |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `pnpm dev` / `pnpm api` / `pnpm start`                                    | API + dev server juntos / só API local / só `ng serve`.                              |
| `pnpm build` / `pnpm preview`                                             | Build de produção com SSG+PWA / servidor estático local com proxy `/api`.            |
| `pnpm deploy`                                                             | Build de produção + deploy no Cloudflare Worker `racho` (`racho.bellussi.dev`).      |
| `pnpm lint` / `pnpm lint:fix`                                             | ESLint flat + Angular ESLint + a11y de template (0 warnings).                        |
| `pnpm format` / `pnpm format:check`                                       | Prettier em todo o repositório / verificação.                                        |
| `pnpm typecheck`                                                          | `tsc --noEmit` em app, specs e Node (servidor/testes/configs).                       |
| `pnpm test` / `pnpm test:unit` / `pnpm test:property`                     | Vitest (todos) / unitários / fast-check do domínio.                                  |
| `pnpm test:coverage`                                                      | Vitest + cobertura V8 com thresholds do domínio.                                     |
| `pnpm bench`                                                              | Microbenchmark reproduzível das projeções financeiras (`docs/BENCHMARKS.md`).        |
| `pnpm test:api`                                                           | `node:test` da API/SQLite: auth, Google mockado, isolamento, convites, concorrência. |
| `pnpm test:e2e` / `pnpm test:e2e:chromium` / `pnpm test:a11y`             | Playwright (fluxos, sync, público, axe).                                             |
| `pnpm test:pwa`                                                           | Build de produção: rotas/voltar/deep link + SW/offline/lazy cache.                   |
| `pnpm check:architecture` / `pnpm check:unused`                           | dependency-cruiser / Knip.                                                           |
| `pnpm check:secrets` / `pnpm check:security` / `pnpm check:security:full` | Segredos no repo / audit prod (bloqueante) / audit completo (relatório).             |
| `pnpm validate` / `pnpm validate:full`                                    | Gates rápidos / + API + build + E2E Chromium.                                        |
| `pnpm assets` / `pnpm audit:visual` / `pnpm perf:audit`                   | Ícones PWA/OG/favicon / screenshots / LCP-CLS-long tasks no preview.                 |
| `pnpm seed:demo`                                                          | Sessão/grupo de demonstração (`DEMO_NAME`, API ativa).                               |
| `pnpm mobile:sync` / `mobile:android` / `mobile:ios`                      | Capacitor sync / abrir projetos nativos (requer SDK/Xcode).                          |

Os testes E2E sobem API e dev server automaticamente (ou reutilizam os que já estiverem rodando).
Para rodar contra o build de produção: `E2E_BASE_URL=http://localhost:4300 pnpm test:e2e`.
`E2E_BROWSERS=chromium,firefox,webkit` seleciona browsers.

## Funcionalidades

- **Contas e convidados:** sessão visitante anônima; conta Google via OAuth direto; vincular Google
  preserva grupos e histórico; sessão de 30 dias; sair com limpeza do cache local.
- **Grupos:** tipos (Amigos, Viagem, Restaurante, Churrasco, Festa, Casa, República, Casal,
  Assinaturas, Personalizado), favoritos, descrição, orçamento, arquivar/reabrir, convites
  individuais com link/QR/WhatsApp, busca e atividade.
- **Despesas e motor financeiro:** centavos inteiros/BigInt, rateios igual/exato/percentual/pesos/
  itens, múltiplos pagadores, comanda com taxa/desconto, anulação/restauração/duplicação, detecção
  de duplicatas, parcelas no domínio, saldos e simplificação de dívidas, ledger auditável.
- **Acertos e Pix:** Pix estático Copia e Cola + QR, pagamentos parciais/totais, confirmação do
  recebedor, contestação e reversão; chave Pix nunca é salva nem logada; sem custódia.
- **Offline e dados:** Dexie por usuário, fila persistente, sync por grupo a cada 7 s/foco/online,
  reconciliação e conflito explícito, importação CSV Splitwise/genérica, exportação CSV/JSON/PDF,
  relatórios por categoria/pessoa/período.
- **PWA e UX:** tema claro/escuro/sistema, design system próprio com formulários customizados,
  landing com animações/parallax, megamenu de calculadoras free, ilustrações vetoriais, favicon
  arredondado do logo, headers de segurança/CSP, SEO/GEO/JSON-LD/sitemap/robots/llms.txt.

## Limitações conhecidas

- **Google em produção:** o OAuth direto está implementado e testado com mock, mas só é ativado
  quando `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` forem configurados como secrets do Worker e o
  redirect URI `https://racho.bellussi.dev/api/auth/google/callback` estiver no Google Cloud. Hoje
  a produção está em modo visitante até essa configuração.
- **Sessão:** bearer token em `localStorage` (necessário para a fila offline atual); cookie HttpOnly
  e refresh robusto ficam como evolução.
- **D1/operação:** snapshot JSON por grupo, sync não granular/Realtime/Storage ainda pendentes;
  backup do D1 precisa ser exportado e a restauração ensaiada; exclusão automatizada de conta e
  revisão jurídica LGPD/termos ainda pendentes.
- **Segurança:** rate limit por IP em D1 (600/min e 60/min autenticação), sem RLS (autorização em
  `server/core.ts`); monitoramento/alertas e pentest ainda necessários.
- **Nativo:** Android bloqueado por JDK/SDK ausentes; iOS exige macOS/Xcode/conta Apple; URL da API
  nativa ainda precisa ser configurável.

## Estrutura

```text
src/                 app Angular (core, layouts, features, shared), domínio puro, estilos
server/              core.ts, worker.ts (Cloudflare), api.ts (Node), db.ts, schema.sql, testes, seed/demo
public/              manifest, service worker config, ícones, OG cards, ilustrações, robots/llms/sitemap
scripts/             dev/preview, assets, optimize-sw, pwa-test, audits, check-secrets
tests/               Playwright: flows, sync, public, a11y
docs/                arquitetura, API, segurança, deploy, decisões (ADRs), status, testes, agentes
wrangler.jsonc       Worker racho + Static Assets + D1 racho-db + domínio
```

## Documentação

- [docs/ACTIVE_CONTEXT.md](docs/ACTIVE_CONTEXT.md) · [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md) · [docs/DATABASE_STANDARDS.md](docs/DATABASE_STANDARDS.md)
- [docs/SECURITY.md](docs/SECURITY.md) · [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) · [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [docs/decisions/](docs/decisions/) (ADRs 0001–0006) · [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) · [docs/TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md)
