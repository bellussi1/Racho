# Rachô

**Rachou a conta. Resolveu.**

Aplicativo brasileiro para dividir despesas entre amigos, casais, colegas e repúblicas. Registra
quem pagou o quê, calcula saldos em centavos exatos, sugere acertos, gera Pix Copia e Cola/QR Code
e funciona offline. Inclui calculadoras públicas gratuitas e indexáveis que viram grupos reais.

> Princípio do produto: **mais rolê, menos conta.** O Rachô não movimenta dinheiro, não tem
> anúncios, não exige login e salva tudo no seu navegador.

## Estado atual (15/12/2026)

Núcleo funcional real, testado e **100% gratuito e local** (ADR 0007): o app é estático, abre sem
cadastro/login e guarda os dados no IndexedDB do navegador. Publicado em
`https://racho.bellussi.dev` (Cloudflare Worker Static Assets). Veja
[Limitações conhecidas](#limitações-conhecidas) e `docs/IMPLEMENTATION_STATUS.md`.

- **OK e verificado:** motor financeiro em centavos inteiros, perfil local sem autenticação,
  grupos, despesas com 5 formas de rateio (incluindo comanda por item), acertos com Pix e confirmação
  manual, offline com dados no navegador, histórico versionado local, importação CSV (Splitwise e
  genérica), exportação CSV/JSON/impressão, backup JSON de todos os grupos com importação, relatórios,
  tema claro/escuro/sistema, PWA com service worker seletivo, 13 páginas públicas pré-renderizadas
  com SEO/JSON-LD/sitemap, testes unitários/PBT, E2E Chromium e axe WCAG 2.2 AA.
- **Compartilhar com amigos:** cada pessoa usa no próprio navegador; para compartilhar um grupo,
  exporte JSON (no grupo ou em Perfil) e importe em Perfil → Importar backup JSON. O grupo importado
  fica editável no perfil local; não há convites nem sincronização automática entre aparelhos.
- **Fundo de engenharia:** pnpm + lockfile, TS strict, ESLint flat + Angular ESLint, Prettier,
  Lefthook + lint-staged + commitlint, dependency-cruiser, Knip, coverage thresholds, workflows
  GitHub Actions, Dependabot e PR template.
- **Setup de agentes:** MCPs Angular CLI, Context7, DeepWiki, Chrome DevTools, Cloudflare e GitHub;
  skills do Rachô + externas; subagentes especializados (`docs/AGENT_REGISTRY.md`).
- **Parcial / não implementado:** OCR/recibos, recorrências, multi-moeda, notificações, anexos,
  builds nativos Android/iOS, push/CI remoto. O backend legado (`server/`, D1, Supabase) permanece
  como histórico e não é usado pelo app.

## Stack

| Camada               | Tecnologia                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------- |
| Frontend             | Angular 21 (standalone, signals, Reactive Forms), TypeScript strict, SCSS com tokens, Lucide                   |
| Dados locais/offline | Dexie/IndexedDB `racho-local` (`groups` + `revisions`), perfil em `localStorage`, backup JSON                  |
| PWA / SSG            | `@angular/service-worker`, Web App Manifest, prerender estático (`outputMode: "static"`)                       |
| Infra de produção    | Cloudflare Worker `racho` (Static Assets) e domínio `https://racho.bellussi.dev`                               |
| Auth                 | Nenhuma: perfil local anônimo, sem login/senha/Google                                                          |
| Multiplataforma      | Capacitor 8 (projetos `android/` e `ios/`; sem plugins/builds neste ambiente)                                  |
| Backend legado       | `server/` (D1/Postgres/Google OAuth) preservado como histórico; não é chamado pelo app                         |
| Qualidade            | pnpm 10, ESLint 9 + angular-eslint 21, Prettier 3, Lefthook, Commitlint, depcruise, Knip, Vitest 4, Playwright |

## Começando

Pré-requisitos: **Node 24.13.0** (`.node-version`), **pnpm 10.28.1** (`packageManager`) e Git.
No Windows, use `pnpm.cmd`/`npx.cmd` se o PowerShell bloquear scripts.

```bash
pnpm install       # instala dependências e hooks (Lefthook via prepare)
pnpm dev           # app em http://localhost:4200 (sem API necessária)
```

Abra `http://localhost:4200`, clique em “Começar grátis” e o app abre direto. Os dados ficam no
IndexedDB do navegador; não há `.env.local` obrigatório nem banco local.

### Build de produção e pré-visualização

```bash
pnpm build         # dist/racho/browser: 13 rotas pré-renderizadas, ngsw, manifest, ícones
pnpm preview       # http://127.0.0.1:4300 servindo o build estático
```

### Backup e compartilhamento entre amigos

Em **Perfil**, use **Exportar backup JSON** (todos os grupos) ou **Importar backup JSON**. Na página
do grupo, **Importar e exportar** também baixa o grupo em JSON ou CSV. Para compartilhar, envie o
arquivo JSON; quem receber importa no seu navegador e o grupo fica editável localmente. **Apagar
dados deste dispositivo** remove grupos, histórico e perfil após confirmação.

### Backend legado (não usado pelo app)

Os comandos `pnpm api`, `pnpm test:api`, `pnpm seed:demo` e os arquivos em `server/` ainda existem
como registro do modo anterior (visitante/Google + D1/Supabase). Nada disso é necessário para usar,
testar ou publicar o app local.

## Scripts

| Script                                                                    | Descrição                                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev` / `pnpm start`                                                 | Dev server Angular (`ng serve --port 4200`).                                    |
| `pnpm api`                                                                | API legada local (Node/SQLite), não usada pelo app.                             |
| `pnpm build` / `pnpm preview`                                             | Build de produção com SSG+PWA / servidor estático local.                        |
| `pnpm deploy`                                                             | Build de produção + deploy no Cloudflare Worker `racho` (`racho.bellussi.dev`). |
| `pnpm lint` / `pnpm lint:fix`                                             | ESLint flat + Angular ESLint + a11y de template (0 warnings).                   |
| `pnpm format` / `pnpm format:check`                                       | Prettier em todo o repositório / verificação.                                   |
| `pnpm typecheck`                                                          | `tsc --noEmit` em app, specs e Node (servidor/testes/configs).                  |
| `pnpm test` / `pnpm test:unit` / `pnpm test:property`                     | Vitest (todos) / unitários / fast-check do domínio.                             |
| `pnpm test:coverage`                                                      | Vitest + cobertura V8 com thresholds do domínio.                                |
| `pnpm bench`                                                              | Microbenchmark reproduzível das projeções financeiras (`docs/BENCHMARKS.md`).   |
| `pnpm test:api`                                                           | `node:test` do backend legado (mantido como histórico).                         |
| `pnpm test:e2e` / `pnpm test:e2e:chromium` / `pnpm test:a11y`             | Playwright (fluxos, backup/offline, público, axe).                              |
| `pnpm test:pwa`                                                           | Build de produção: rotas/voltar/deep link + SW/offline/lazy cache.              |
| `pnpm check:architecture` / `pnpm check:unused`                           | dependency-cruiser / Knip.                                                      |
| `pnpm check:secrets` / `pnpm check:security` / `pnpm check:security:full` | Segredos no repo / audit prod (bloqueante) / audit completo (relatório).        |
| `pnpm validate` / `pnpm validate:full`                                    | Gates rápidos / + API legada + build + E2E Chromium.                            |
| `pnpm assets` / `pnpm audit:visual` / `pnpm perf:audit`                   | Ícones PWA/OG/favicon / screenshots / LCP-CLS-long tasks no preview.            |
| `pnpm seed:demo`                                                          | Sessão/grupo de demonstração no backend legado (`DEMO_NAME`, API legada ativa). |
| `pnpm mobile:sync` / `mobile:android` / `mobile:ios`                      | Capacitor sync / abrir projetos nativos (requer SDK/Xcode).                     |

Os testes E2E sobem apenas o dev server automaticamente (ou reutilizam um que já esteja rodando).
Para rodar contra o build de produção: `E2E_BASE_URL=http://localhost:4300 pnpm test:e2e`.
`E2E_BROWSERS=chromium,firefox,webkit` seleciona browsers.

## Funcionalidades

- **Sem login:** clique em “Começar grátis” e entre no app local; nome editável em Perfil; migração
  automática de sessões antigas do navegador.
- **Grupos:** tipos (Amigos, Viagem, Restaurante, Churrasco, Festa, Casa, República, Casal,
  Assinaturas, Personalizado), favoritos, descrição, orçamento, arquivar/reabrir, busca e atividade.
- **Despesas e motor financeiro:** centavos inteiros/BigInt, rateios igual/exato/percentual/pesos/
  itens, múltiplos pagadores, comanda com taxa/desconto, anulação/restauração/duplicação, detecção
  de duplicatas, parcelas no domínio, saldos e simplificação de dívidas, ledger auditável.
- **Acertos e Pix:** Pix estático Copia e Cola + QR, pagamentos parciais/totais, confirmação do
  recebedor, contestação e reversão; chave Pix nunca é salva nem logada; sem custódia.
- **Offline e dados:** grupos e histórico no IndexedDB; escrita local imediata; importação CSV
  Splitwise/genérica; exportação CSV/JSON/PDF; backup JSON completo com importação validada;
  relatórios por categoria/pessoa/período.
- **PWA e UX:** tema claro/escuro/sistema, design system próprio com formulários customizados,
  landing com animações/parallax, megamenu de calculadoras free, ilustrações vetoriais, favicon
  arredondado do logo, headers de segurança/CSP, SEO/GEO/JSON-LD/sitemap/robots/llms.txt.

## Limitações conhecidas

- **Dados locais:** ficam somente no navegador/aparelho atual; limpar dados do site apaga tudo.
  Não há sincronização automática entre aparelhos nem colaboração em tempo real; use backup JSON
  para levar ou compartilhar grupos.
- **Sem autenticação:** qualquer pessoa com acesso ao perfil do navegador vê os dados locais; os
  dados não têm criptografia própria.
- **Backend legado:** `server/`, D1 e Supabase não fazem parte do fluxo do app; não há migração
  automática de dados antigos do D1.
- **Nativo:** Android bloqueado por JDK/SDK ausentes; iOS exige macOS/Xcode/conta Apple.

## Estrutura

```text
src/                 app Angular (core, layouts, features, shared), domínio puro, estilos
server/              backend legado (Worker/D1/Postgres/Google OAuth) preservado como histórico
public/              manifest, service worker config, ícones, OG cards, ilustrações, robots/llms/sitemap
scripts/             dev/preview, assets, optimize-sw, pwa-test, audits, check-secrets
tests/               Playwright: flows, sync (local/backup/offline), public, a11y
docs/                arquitetura, segurança, deploy, decisões (ADRs), status, testes, agentes
wrangler.jsonc       Worker racho + Static Assets (+ binding D1 legado)
```

## Documentação

- [docs/ACTIVE_CONTEXT.md](docs/ACTIVE_CONTEXT.md) · [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/OFFLINE_SYNC.md](docs/OFFLINE_SYNC.md) · [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [docs/SECURITY.md](docs/SECURITY.md) · [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md)
- [docs/decisions/](docs/decisions/) (ADRs 0001-0007) · [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) · [docs/TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md)
