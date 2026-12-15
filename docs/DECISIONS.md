# Decisões arquiteturais (ADRs)

Formato curto: contexto → decisão → consequências. Datas em 2026-12-15 (continuação do MVP herdado).

## D-01 — API local Node + PGlite em vez de Supabase para desenvolvimento

- **Contexto:** o ambiente não tem CLI/credenciais Supabase nem projeto remoto; o requisito é
  funcionar localmente sem serviços pagos.
- **Decisão:** API HTTP própria em Node 24 com PGlite (PostgreSQL WASM embutido) em `.racho-data/`,
  SQL/RLS reais, hash de sessão e scrypt.
- **Consequências:** tudo roda offline e os testes de RLS são reais; porém não há deploy público da
  API nem adapter para Postgres/Supabase gerenciado. Migrar exige trocar `new PGlite()` por um pool
  PostgreSQL e reimplementar login/convites sobre Supabase Auth ou manter o servidor Node dedicado.
- **Status:** aceito para esta fase; produção bloqueada por credenciais/infra.

## D-02 — Snapshot JSONB do grupo + revisões imutáveis

- **Contexto:** app para uma pessoa manter, com operações atômicas de despesa/acerto e auditoria.
- **Decisão:** `groups.data` guarda o grupo inteiro; cada PUT gera linha em `revisions` com autor,
  operação e hash do pedido; validação autoritativa no servidor.
- **Consequências:** transações simples e auditoria completa; escrita e leitura crescem com o grupo
  (limites 2 MB / 10 mil despesas / 10 mil acertos). Normalização relacional fica para escala pública.

## D-03 — RLS com papel `racho_member` e checagem de autoria em JSONB

- **Contexto:** isolamento por grupo é essencial mesmo conhecendo UUIDs.
- **Decisão:** a API roda cada operação de grupo em transação que assume `racho_member` (sem
  BYPASSRLS), define `racho.actor`/`racho.claim`; policies filtram `groups`, `revisions`, `invites`.
  Autenticidade das mudanças dentro do JSONB é validada por `checkChanges`.
- **Consequências:** SQL arbitrário não vaza grupos; a lógica de autoria é testada em `api.test.ts`.
  Acesso administrativo ao arquivo do banco ainda pode alterar dados.

## D-04 — PUT idempotente com versão base e fila offline

- **Decisão:** cliente envia `baseVersion` + `operationId` (UUID). Servidor devolve a revisão
  original se a mesma operação+corpo for repetida; diverge → 409. Conflito no cliente é resolvido por
  `reconcile()` por registro; conflito no mesmo id para e pede decisão manual.
- **Consequências:** sem duplicação por retry e sem sobrescrita silenciosa; dois dispositivos editando
  o mesmo registro exigem descarte/retrabalho manual.

## D-05 — Dinheiro em centavos inteiros + BigInt

- **Decisão:** contrato JSON usa inteiros seguros em centavos; multiplicações/divisões usam BigInt
  (`split`, `convert`, `restaurant`, `proportional`, `installments`, `ledger`). `split` usa maiores
  restos com desempate lexicográfico.
- **Consequências:** determinismo e soma exata; `proportional` arredonda meio centavo para cima
  (Half-Up) em vez de maiores restos porque produz um único valor (ex.: taxa percentual).

## D-06 — Simplificação gulosa de dívidas

- **Decisão:** `simplify` ordena devedores/credores e gera até n−1 transferências.
- **Consequências:** O(n log n), soma preservada; **não** garante o mínimo global de transferências.
  A UI não afirma que o número é mínimo.

## D-07 — Pix estático gerado no cliente, sem custódia

- **Decisão:** `src/domain/pix.ts` monta payload EMV/CRC16 validado contra exemplo do BCB; chave e
  cidade ficam só no componente; nenhuma chamada de rede; confirmação de acerto é manual (pagador
  declara, recebedor confirma/contesta, pagador pode reverter).
- **Consequências:** privacidade e simplicidade; não há verificação de titularidade (DICT) nem
  detecção bancária. QR estático não é dinâmico.

## D-08 — Prerender estático sem hydration

- **Contexto:** páginas públicas precisam de SEO e performance; o app autenticado depende de
  `localStorage`/IndexedDB.
- **Decisão:** `outputMode: "static"` + `ServerRoute` com `RenderMode.Prerender` para as 13 rotas
  públicas; `RenderMode.Client` para o resto. Sem `provideClientHydration`: o HTML pré-renderizado é
  substituído pelo render do cliente (componentes guardam APIs de browser no construtor).
- **Consequências:** HTML indexável com title/canonical/OG/JSON-LD por rota e build simples; sem
  ganho de hydration (CLS local de ~0,02 na home, aceitável). Se no futuro a landing ganhar muita
  interatividade, reavaliar hydration com `ngSkipHydration` nos componentes dependentes de sessão.

## D-09 — Domínio de produção `https://racho.bellussi.dev`

- **Decisão:** `https://racho.bellussi.dev` (zona `bellussi.dev` na Cloudflare) centralizado em
  `src/app/core/seo/site.ts`, `index.html`, `sitemap.xml`, `robots.txt`, `og-image`, `_headers` e
  testes de SEO.
- **Consequências:** canonical/OG/JSON-LD absolutos e coerentes; falta publicar o frontend/API e
  validar `_headers`/CSP no host real (ver ADR 0004).

## D-10 — PWA com Angular Service Worker, sem cache de API

- **Decisão:** `ngsw-config.json` faz prefetch de assets e cache lazy de imagens/fontes; navegação
  com estratégia `freshness`; nenhum `dataGroups` para `/api`.
- **Consequências:** app shell disponível offline; dados financeiros offline vêm do Dexie; o SW não
  esconde dados velhos de API. Registro desabilitado em `isDevMode()`.

## D-11 — `qrDataUrl` como único ponto de importação do `qrcode`

- **Contexto:** em produção o import dinâmico do pacote CommonJS expôs `toDataURL` em `default`,
  quebrando Pix e convite (`toDataURL is not a function`).
- **Decisão:** helper com interop (`namespace` ou `default`) usado em acerto e convite.
- **Consequências:** funcionamento igual em dev e produção; teste E2E cobre QR de Pix e de convite.

## D-12 — Calculadoras públicas como componentes Angular + `HandoffService`

- **Decisão:** calculadoras são componentes standalone lazy com estilos globais `.calc-*` em
  `src/styles/public.scss`; o resultado vira `Handoff` em `sessionStorage` e o `AppShellComponent` abre o fluxo
  de grupo já preenchido. Cálculos reutilizam `split`, `proportional`, `restaurant`.
- **Consequências:** uma base de código, sem duplicar regra financeira; copy e SEO por rota via
  `SeoService`; o teste de rotas garante paridade com `PUBLIC_PAGES`.

## D-13 — SCSS com tokens em vez de Tailwind e sem Angular CDK

- **Contexto:** o MVP herdado já usava SCSS compacto com custom properties; o requisito citava
  Tailwind/CDK como preferência.
- **Decisão:** manter SCSS + tokens (custo zero de configuração, bundle menor, tema claro/escuro
  simples). CDK não foi necessário (dialog nativo cobre modais). RxJS permanece apenas onde já era
  usado (`toSignal` em Reactive Forms).
- **Consequências:** deviação consciente da preferência original; reavaliar apenas se o design
  system crescer muito.

## D-14 — Sem ESLint nesta fase; verificação por TypeScript/Vitest/Playwright

- **Contexto:** `angular-eslint` não estava instalado e adicioná-lo traria várias dependências.
- **Decisão:** não instalar agora; `ng build` faz typecheck estrito de templates e TS; testes cobrem
  comportamento. Prettier está disponível (`prettier` em devDependencies, `.prettierrc`).
- **Consequências:** parte do código herdado está compacta e fora do padrão Prettier; lint automático
  fica como pendência de qualidade (não bloqueia o produto).

## D-15 — CI em GitHub Actions configurado, não executado localmente

- **Decisão:** `.github/workflows/ci.yml` roda testes unitários, API, build e Playwright/axe no
  Chromium a cada push/PR.
- **Consequências:** o workflow não foi executado em runner real nesta sessão (sem push remoto);
  deve ser validado no primeiro push.

## D-16 — Capacitor sem plugins; build nativo adiado

- **Decisão:** manter os projetos gerados (`android/`, `ios/`) e a configuração; não instalar
  plugins nativos nem simular publicação.
- **Consequências:** build Android bloqueado por JDK 1.8/SDK ausente; iOS por macOS/Xcode; falta
  estratégia de URL da API para o shell nativo (`/api` relativo não funciona em `capacitor://`).

## D-17 - Deploy estático com `_headers` e sem `_redirects`

- **Decisão:** adicionar `public/_headers` com CSP e cabeçalhos de segurança para Cloudflare Pages;
  não adicionar catch-all `_redirects` porque todas as rotas públicas são pré-renderizadas e o app
  autenticado vive em `/`.
- **Consequências:** CSP precisa de `connect-src` ajustado se a API ficar em outra origem; não foi
  validado em deploy real; rotas desconhecidas recebem 404 do host em vez de redirect.

## D-18 - Produção: Supabase hospedado + Cloudflare Worker (Hono)

- **Decisão:** seguir com Supabase hospedado (Postgres/Auth/Storage/Realtime) + API em Cloudflare
  Worker (Hono), preservando o contrato REST/Zod e migrando auth de forma incremental (detalhes e
  fases no ADR 0004). Frontend estático em `https://racho.bellussi.dev` (zona `bellussi.dev`).
- **Consequências:** destrava auth Google/magic link, backups e storage, mas exige portar o
  servidor de PGlite/Node para Postgres/Worker; execução remota bloqueada até `supabase login`/
  OAuth e OK explícito. API local Node+PGlite continua para desenvolvimento.

## D-19 - Auth: convidado ou Google (sem login/senha próprio)

- **Decisão:** manter duas identidades: convidado (sessão anônima) ou conta Google via OAuth direto,
  vinculando o Google à conta anônima ao entrar; remover login/senha/scrypt do produto (ADR 0005).
- **Consequências:** simplifica segurança de credenciais e preserva “sem cadastro obrigatório”.
  Implementado no Worker; botão Google em produção aguarda `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`.

## D-20 - Produção: Cloudflare Worker + D1 (sem Supabase)

- **Decisão:** substituir o alvo Supabase hospedado/Postgres por Cloudflare D1 (SQLite) + Worker
  único (`server/core.ts`, adaptadores D1 e `node:sqlite`), com OAuth Google direto e autorização
  em código; detalhes no ADR 0006.
- **Consequências:** API `/api/*` ativa em `racho.bellussi.dev`, banco gerenciado D1, ambiente
  local usa o mesmo schema SQLite; RLS do Postgres deixa de existir e vira teste de autorização na
  API. Ainda sem Realtime/Storage/backup automatizado.
