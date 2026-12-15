# Arquitetura — Rachô

## 1. Visão geral

Monólito modular, web-first, com domínio financeiro puro e uma API local de processo único.

```
┌──────────────────────────── Navegador / PWA / WebView (Capacitor) ───────────────────────────┐
│  Angular 21 (standalone, signals)                                                            │
│                                                                                              │
│  Rotas públicas (lazy, SSG)                    Shell autenticado (/)                         │
│  ├─ /dividir-conta, ...                        ├─ AppShellComponent (dashboard, grupos, modais)   │
│  ├─ /calculadora-de-churrasco                  ├─ ExpenseComponent  (rateios)                │
│  ├─ /ajuda, /privacidade, /termos              ├─ SettleComponent   (acertos + Pix)          │
│  └─ SeoService (title/canonical/OG/JSON-LD)    ├─ ReportsComponent  (relatórios)             │
│        │ HandoffService (sessionStorage)       └─ TransferComponent (CSV/JSON/PDF)           │
│        └──────────────► AppShellComponent                                                        │
│                                                                                              │
│  Store (signals) ── Dexie/IndexedDB (cache + fila offline) ── reconcile()                    │
│  domínio puro (src/domain): split, proportional, restaurant, ledger, balances, simplify, pix │
└───────────────────────────────────────┬──────────────────────────────────────────────────────┘
                                        │ HTTP JSON /api (proxy mesma origem em dev/preview)
┌───────────────────────────────────────▼──────────────────────────────────────────────────────┐
│  API local Node 24 (server/api.ts) — 127.0.0.1:8787                                          │
│  rotas: /api/account, /api/session, /api/login, /api/join, /api/groups[/:id[/invite|/history]]│
│  Zod (writeSchema) → checkChanges (autoria/rateio) → transação PGlite                        │
│  PGlite (.racho-data) com migração 001.sql: users, sessions, groups(jsonb), revisions, invites│
│  RLS: papel racho_member + actor()/claim; revisões imutáveis para o papel da API              │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

Build: `@angular/build` gera `dist/racho/browser` com **prerender estático** das 13 rotas públicas
(`outputMode: "static"`, `server: src/main.server.ts`, `app.routes.server.ts`), `ngsw-worker.js` +
`ngsw.json` e assets. Não há servidor Node de SSR em produção.

## 2. Responsabilidades

| Módulo                                      | Responsabilidade                                                           | Não faz                                       |
| ------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------- |
| `src/domain`                                | Aritmética monetária, rateios, ledger, saldos, simplificação, Pix estático | Não acessa Angular, rede, storage nem relógio |
| `src/app/core/state/store.ts`               | Sessão, cache Dexie, fila offline, sync, merge/conflito                    | Não calcula dinheiro                          |
| `src/app/core/seo/`                         | SEO/metadata das rotas públicas (`seo.ts`, `site.ts`)                      | Não acessa dados financeiros                  |
| `src/app/core/supabase/`                    | Cliente Supabase lazy (só URL + publishable key) + tipos gerados           | Não guarda segredos nem regra financeira      |
| `src/app/layouts/{app-shell,public-layout}` | Shells autenticado e público                                               | Não valida regras financeiras                 |
| `src/app/features/expenses`                 | Formulário reativo + prévia de rateio (`allocation.ts`)                    | Não persiste nem decide autoria               |
| `src/app/features/settlements`              | Sugestões de acerto, estados, geração de Pix/QR                            | Não confirma pagamento bancário               |
| `src/app/features/import-export`            | CSV/JSON/PDF (`transfer`, `csv.ts`)                                        | Não decide autoria                            |
| `src/app/features/calculators`              | Calculadoras públicas por slug (`equal-split`, `item-split`, ...)          | Não acessa API autenticada                    |
| `src/app/features/content`                  | Páginas de conteúdo/ajuda/legal e `content.ts`                             | Não acessa API autenticada                    |
| `src/app/features/supabase-status`          | Verificação de conexão com o Supabase local no Perfil                      | Não escreve no Supabase                       |
| `src/app/shared/`                           | `handoff/handoff.ts` (sessionStorage), `utilities/qr.ts`                   | Sem regra de negócio                          |
| `server/validation.ts`                      | Schema Zod do snapshot e regras de mudança por ator                        | Não acessa banco diretamente                  |
| `server/api.ts`                             | HTTP, autenticação, transações, RLS, histórico                             | Não contém regra de UI                        |
| `server/migrations`                         | DDL versionado, funções, policies RLS                                      | —                                             |
| `supabase/migrations`                       | Migrations versionadas do Supabase local; RLS em schema exposto            | Não aplica em remoto sem OK                   |

## 3. Fronteira de dados e persistência

- **Fonte de verdade:** banco PostgreSQL (`groups.data` snapshot JSONB + `revisions` imutáveis +
  `users`, `sessions`, `invites`).
- **Cache local:** Dexie `racho-<userId>` com `groups` (último estado) e `queue` (`base`, `group`,
  `operationId`). Apagado ao sair da conta.
- **Escrita:** PUT do grupo inteiro com `baseVersion` + `operationId`. A API valida tudo
  (`writeSchema` + `checkChanges` + motor puro), incrementa a versão, grava `groups` e insere
  revisão na mesma transação. Repetição idempotente devolve a revisão original.
- **Leitura:** `GET /api/groups` retorna todos os grupos visíveis via RLS; histórico por grupo.
- **Por que snapshot JSONB:** simplicidade e atomicidade para um app de um mantenedor; custo é
  tráfego e escrita proporcionais ao grupo (limites: 2 MB, 10 mil despesas/acertos). A normalização
  completa em tabelas relacionais (`expenses`, `expense_payers`, ...) foi descartada nesta fase
  (ver `docs/DECISIONS.md`) e é pré-requisito para escala pública.
- **Supabase local (incremental, ADR 0003):** stack Docker em `127.0.0.1:54321` (API/MCP) e
  `54322` (Postgres); migrations versionadas em `supabase/migrations/`. O cliente Angular
  (`core/supabase/supabase.service.ts`) importa `@supabase/supabase-js` sob demanda (lazy) e lê
  apenas URL/publishable key geradas por `scripts/sync-env.mjs` a partir de `.env.local`
  (gitignored). A tabela `public.todos` é a validação mínima: RLS habilitado, leitura pública via
  policy + `grant select` para `anon`/`authenticated`, sem escrita pelo cliente. O núcleo do
  produto continua na API Node + PGlite; o projeto hospedado não recebe mudanças sem login/OAuth e
  aprovação explícita.

## 4. Fluxos críticos

### 4.1 Salvar grupo/despesa/acerto

1. UI monta novo snapshot (`ExpenseComponent` valida rateio localmente antes de emitir).
2. `Store.save(group, base)` reconcilia com o cache se necessário, grava `groups` + job na fila
   (transação Dexie) e dispara `sync()`.
3. `sync()` envia `PUT /api/groups/:id` com `baseVersion`, `operationId`.
4. 200 → job removido, cache atualizado. 409 → busca versão atual, `reconcile(base, local, remote)`:
   faz merge de despesas/acertos por id; metadados divergentes geram erro; conflito no mesmo id gera
   erro e `failedId` (UI oferece descartar locais). Outro erro → job permanece com backoff.

### 4.2 Convidado assume vaga

1. Dono chama `POST /api/groups/:id/invite {personId}`; token aleatório de 256 bits, só hash no banco,
   expira em 7 dias; substitui convite anterior da mesma vaga.
2. Convidado abre `/#convite=<token>` → `AppShellComponent` abre modal “Convite” (ou “Começar” e depois
   “Convite”). `POST /api/join {token}` consome o convite (DELETE ... RETURNING), ativa claim na
   transação, aplica RLS para o grupo e vincula `person.userId`.
3. Nova versão do grupo é gravada e devolvida; token nunca mais funciona.

### 4.3 Geração de Pix

`pix(key, name, city, amount?)` em `src/domain/pix.ts` monta TLV EMV com CRC16-CCITT; tela gera QR
via `qrDataUrl` (`src/app/shared/utilities/qr.ts`, interop CJS/ESM do pacote `qrcode`). Chave e cidade ficam
apenas no estado do componente; nada é enviado à API.

### 4.4 Calculadora pública → grupo real

Calculadora grava `Handoff` (nomes, total, parcelas, título, categoria) em `HandoffService`
(signal + `sessionStorage`) e navega para `/`. `AppShellComponent` consome o handoff na inicialização,
abre login/“Começar” se necessário e depois o modal de grupo pré-preenchido; `saveGroup` valida
`sum(shares) === total` e cria a despesa com `paid = {primeira pessoa: total}`.

## 5. Renderização e SEO

- Rotas públicas: `loadComponent` lazy, `SeoService.apply()` define title/description/canonical/OG/
  Twitter/JSON-LD (FAQ, Breadcrumb, WebApplication). SSG gera `dist/racho/browser/<rota>/index.html`.
- `/` é pré-renderizada com a landing (sem sessão no servidor). No cliente, sem hydration provider,
  Angular re-renderiza e mostra dashboard se houver sessão em `localStorage`.
- Código de componentes evita `window`/`document`/`localStorage` no construtor sem guarda; `Store` e
  `AppShellComponent` checam `typeof window !== 'undefined'`.
- Service worker (`ngsw-config.json`) faz prefetch de assets e cache lazy de imagens/fontes; não há
  `dataGroups` para `/api` — dados financeiros não passam pelo cache do SW.
- Fallback de rotas desconhecidas: `**` redireciona para `/` no cliente. No host estático, apenas as
  13 rotas pré-renderizadas e `/` existem; para SPA fallback usar 404 → `index.csr.html`.

## 6. Capacitor e plataformas

- `capacitor.config.ts`: `appId br.app.racho`, `webDir dist/racho/browser`, `hostname localhost`,
  `androidScheme https`, `iosScheme capacitor`.
- Projetos `android/` e `ios/` gerados pelo Capacitor CLI 8. Não há plugins nativos instalados.
- **Lacuna:** o cliente usa `/api/...` relativo; no shell nativo isso resolve para
  `https://localhost/api/...`, que não existe. Antes de compilar para lojas é necessário injetar uma
  URL de API configurável (`provideApiBase`/environment) e habilitar `RACHO_NATIVE=1` no servidor.

## 7. Estrutura de arquivos atual

Ver `AGENTS.md` (mapa) e `README.md` (árvore). Arquivos centrais: `src/domain/*`, `src/app/core/state/store.ts`,
`src/app/layouts/app-shell/app-shell.component.*`, `src/app/features/expenses/*`, `src/app/features/settlements/*`, `src/app/features/reports/*`,
`src/app/features/import-export/*`, `src/app/features/calculators/*, src/app/features/content/*, src/app/core/seo/*, src/app/layouts/public-layout/*`, `server/*`, `tests/*`, `scripts/*`, `public/*`.

## 8. Complexidade e limites atuais

- Snapshot inteiro por escrita limita grupos grandes; sem paginação nem compactação de revisões.
- Sincronização é pull completo (`GET /api/groups`) a cada ciclo; sem Realtime/WebSocket.
- Um processo Node + PGlite, sem réplica nem transações concorrentes entre processos.
- `AppShellComponent` concentra o shell autenticado; próximos incrementos devem extrair dashboard,
  grupos e modais para componentes próprios.
