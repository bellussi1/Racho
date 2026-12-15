# Deploy, operação e roadmap — Rachô

> **Modo atual (ADR 0007, 2026-12-15):** o app é 100% local e gratuito, sem login e sem API; os dados
> ficam no IndexedDB do navegador e o compartilhamento é por backup JSON. As seções sobre API/D1,
> Google OAuth, Supabase e sincronização descrevem o backend legado (`server/`), preservado como
> histórico e não usado pelo frontend. O deploy continua sendo Static Assets (Cloudflare Worker
> `racho`) e exige aprovação explícita. Ver `docs/ACTIVE_CONTEXT.md`.

## 1. Ambiente local

Pré-requisitos: Node 24 (testado 24.13.0), pnpm 10.28.1. Nenhuma conta externa, Docker ou serviço pago é
necessário.

```bash
pnpm install --frozen-lockfile
pnpm dev        # API 127.0.0.1:8787 + app http://localhost:4200
```

- API: `server/index.ts` → `createApi('.racho-data')` usa o mesmo schema SQLite de produção
  (`server/schema.sql`) via `node:sqlite` em `.racho-data/racho.sqlite`. Variáveis: `RACHO_PORT`
  (padrão 8787), `RACHO_DATA_DIR` (padrão `.racho-data`), `RACHO_NATIVE=1` (CORS para shells
  Capacitor), `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (opcionais no dev) e `APP_ORIGIN`
  (padrão do Google OAuth local: `http://localhost:4200`).
- O dev server usa `proxy.json` para encaminhar `/api/**` a `127.0.0.1:8787` (mesma origem).
- Primeiro uso: o arquivo SQLite é criado e `server/schema.sql` é aplicado de forma idempotente.
- Seed opcional: `DEMO_NAME` (padrão "Demonstração") e `pnpm seed:demo` com a API ativa; cria uma
  sessão de visitante com uma viagem e cinco despesas.

### Solução de problemas

| Sintoma                        | Causa provável / solução                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `pnpm` bloqueado no PowerShell | ExecutionPolicy: use `pnpm.cmd`/`npx.cmd`.                                                                   |
| `/api` retorna 502 no preview  | API local não está rodando (`pnpm api`) ou `RACHO_API_URL` errado.                                           |
| Porta 4200/8787 ocupada        | Encerre o processo anterior ou use `pnpm exec ng serve --port <porta>` / `RACHO_PORT`.                       |
| `EADDRINUSE` no preview        | `RACHO_PREVIEW_PORT=4301 pnpm preview`.                                                                      |
| Convite inválido               | Token expirou (7 dias), já foi usado, foi substituído/revogado ou o link foi truncado.                       |
| Banco local corrompido         | Pare a API, faça cópia de `.racho-data/racho.sqlite` e recomece com um diretório vazio (perde dados locais). |
| Build falha por memória        | Feche processos pesados; o prerender de 13 rotas usa Angular SSR em Node.                                    |

## 2. Build e pré-visualização

```bash
pnpm build      # dist/racho/browser (estático) — 13 rotas pré-renderizadas + PWA
pnpm api        # terminal 1
pnpm preview    # terminal 2 → http://127.0.0.1:4300
```

Para rodar E2E contra o build: `E2E_BASE_URL=http://localhost:4300 pnpm test:e2e`.
O workflow `.github/workflows/ci.yml` roda unitários, API, build e Playwright/axe no Chromium
(configurado, ainda não executado em runner real).

## 3. Variáveis de ambiente

| Variável               | Onde       | Padrão                                        | Função                                                                |
| ---------------------- | ---------- | --------------------------------------------- | --------------------------------------------------------------------- |
| `RACHO_PORT`           | API        | `8787`                                        | Porta local (escuta em 127.0.0.1).                                    |
| `RACHO_DATA_DIR`       | API        | `.racho-data`                                 | Diretório do arquivo SQLite local `racho.sqlite`.                     |
| `RACHO_NATIVE`         | API        | —                                             | `1` habilita CORS para `https://localhost` e `capacitor://localhost`. |
| `DEMO_NAME`            | seed       | `Demonstração`                                | Nome da sessão visitante de demonstração.                             |
| `GOOGLE_CLIENT_ID`     | API/Worker | -                                             | Client ID do OAuth Client Google (secret no Worker).                  |
| `GOOGLE_CLIENT_SECRET` | API/Worker | -                                             | Client Secret do OAuth Client Google (secret no Worker).              |
| `APP_ORIGIN`           | API/Worker | request origin / `https://racho.bellussi.dev` | Origem usada para montar o redirect URI do Google.                    |
| `RACHO_PREVIEW_PORT`   | preview    | `4300`                                        | Porta do servidor estático.                                           |
| `RACHO_API_URL`        | preview    | `http://127.0.0.1:8787`                       | Destino do proxy `/api`.                                              |
| `E2E_BASE_URL`         | Playwright | `http://localhost:4200`                       | Alvo dos testes E2E (aceita preview).                                 |
| `E2E_BROWSERS`         | Playwright | `chromium,firefox,webkit`                     | Projetos habilitados.                                                 |
| `AUDIT_BASE_URL`       | audits     | `http://localhost:4200`                       | Alvo de `visual-audit.mjs`/`perf-audit.mjs`.                          |

Frontend: nenhuma variável de build; `SITE_URL` é constante em `src/app/core/seo/site.ts`.
Em produção, `GOOGLE_CLIENT_SECRET` nunca vai para o bundle nem para `wrangler.jsonc`.

## 4. Deploy do frontend (Cloudflare Workers Static Assets — `https://racho.bellussi.dev`, PUBLICADO)

O frontend estático está publicado em `https://racho.bellussi.dev` no Cloudflare Worker `racho`
(Static Assets; o Cloudflare unificou Pages nesse fluxo em 2026). Configuração versionada em
`wrangler.jsonc`:

- `pnpm deploy` (`pnpm build && pnpm dlx wrangler@latest deploy`); diretório `dist/racho/browser`.
- `assets.not_found_handling: single-page-application`: as 13 rotas públicas pré-renderizadas são
  servidas pelos próprios arquivos; `/groups`, `/groups/:id`, `/activity` e `/profile` caem no
  `index.html` e o Router do Angular resolve no cliente (não usar `_redirects` para isso).
- Domínio/DNS: `routes: [{ pattern: "racho.bellussi.dev", custom_domain: true }]` criou o custom
  domain do Worker e o registro AAAA `100::` proxied/read-only na zona `bellussi.dev`
  (certificado gerenciado pelo Cloudflare).
- `public/_headers` está ativo em produção: CSP com `script-src 'self'` + hash `'unsafe-hashes'`
  para o `onload` de CSS crítico do Angular e permissão pontual para o beacon do Cloudflare Web
  Analytics (`static.cloudflareinsights.com` / `cloudflareinsights.com`); `X-Frame-Options: DENY`,
  `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- **Estado atual:** o mesmo Worker também publica a API `/api/*` via `main: server/worker.ts`,
  `assets.run_worker_first: ["/api/*"]` e binding D1 `DB` (`racho-db`). Visitante, grupos,
  convites, histórico e sync funcionam em produção.

## 5. Deploy da API - Cloudflare Worker + D1 (implementado, ADR 0006)

**Decisão (2026-12-15):** substituir o alvo Supabase/Postgres do ADR 0004 por **Cloudflare Worker

- D1 (SQLite gerenciado)** com **Google OAuth direto** e sessão visitante (ADR 0005/0006). O
  backend é `server/core.ts` (Web Request/Response, Zod, `writeSchema`/`checkChanges`, idempotência,
  concorrência, autorização por participante), com adaptadores `server/worker.ts` (D1) e
  `server/api.ts` (`node:sqlite` local).

1. **Banco:** `wrangler d1 create racho-db --location enam` (já criado; ID
   `5d584f26-ebac-4561-95e9-14fe0119d363`) e schema aplicado com
   `wrangler d1 execute racho-db --remote --file=server/schema.sql`.
2. **Worker:** `pnpm deploy` = `pnpm build && wrangler deploy`; `wrangler.jsonc` declara `main`,
   D1 binding `DB`, `APP_ORIGIN` e Static Assets na mesma origem (CSP `connect-src 'self'`).
3. **Google OAuth em produção:** criar OAuth Client (Web) no Google Cloud com redirect URI
   `https://racho.bellussi.dev/api/auth/google/callback`, escopos `openid email profile`, e rodar:
   `pnpm dlx wrangler@latest secret put GOOGLE_CLIENT_ID` e
   `pnpm dlx wrangler@latest secret put GOOGLE_CLIENT_SECRET`. Sem esses secrets,
   `/api/auth/config` retorna `{ google: false }` e o botão Google não aparece; o modo visitante
   funciona normalmente.
4. **Desenvolvimento local com Google:** exportar `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` e
   `APP_ORIGIN=http://localhost:4200`; cadastrar `http://localhost:4200/api/auth/google/callback`
   no OAuth Client.
5. **Backup/limpeza:** exportar D1 periodicamente (`wrangler d1 export racho-db --remote --output=...`);
   sessões/convites/oauth_states/auth_codes expirados são limpos pelas rotas de auth/sessão e rate
   limit fica em D1.

Checklist antes de ampliar o uso público (ver `docs/SECURITY.md`):

- Excluir conta/dados (LGPD), retenção e canal de contato; revisão jurídica de privacidade/termos.
- Migrar sessão de `localStorage` para cookie HttpOnly no Worker ou storage seguro nativo, mantendo
  o refresh da fila offline.
- Backups testados e monitoramento de erros sem dados financeiros/tokens em logs.
- Anexos/Storage e Realtime (ainda não implementados).

## 6. Android (Capacitor)

Projetos gerados com Capacitor 8 (`android/`, `appId br.app.racho`, `webDir dist/racho/browser`).

Pré-requisitos: JDK 21, Android Studio/SDK, `ANDROID_HOME` configurado.

```bash
pnpm build
pnpm mobile:sync
pnpm mobile:android      # ou ./gradlew assembleDebug dentro de android/
```

**Bloqueios neste ambiente:** `java -version` aponta JDK 1.8 (incompatível com AGP/Capacitor
modernos) e não há Android SDK/emulador configurado; o build não foi compilado nem executado.

**Lacuna funcional antes de gerar APK útil:** o app chama `/api/...` relativo; no shell nativo isso
aponta para `https://localhost` (Capacitor). É preciso adicionar uma base URL configurável para a
API (ex.: `provideApiBase`) e servir a API com HTTPS + `RACHO_NATIVE=1`/CORS restrito à origem do
app. Também faltam App Links (`assetlinks.json` no domínio) para abrir convites no app.

## 7. iOS (Capacitor)

Requer macOS + Xcode + CocoaPods/SPM + conta Apple Developer para assinatura e distribuição.

```bash
pnpm build
pnpm mobile:sync
pnpm mobile:ios
```

**Bloqueado neste ambiente** (Windows, sem Xcode/conta Apple). Universal Links exigem
`apple-app-site-association` no domínio e entitlement `Associated Domains`. Splash e ícones atuais
são os padrões do Capacitor; gerar assets nativos com `@capacitor/assets` a partir dos ícones do
Rachô quando o pipeline existir.

## 8. Backup e restauração

- **Produção (D1):** exportar periodicamente com
  `wrangler d1 export racho-db --remote --output=racho-backup.sql` e guardar de forma criptografada.
  O export contém dados pessoais/financeiros, hashes de sessão/convite e identidades Google; não
  commitar no repositório. A restauração deve ser ensaiada em banco D1 separado antes de trocar o
  de produção.
- **Local:** pare a API e copie `.racho-data/racho.sqlite` (o schema é recriado de `schema.sql` se
  o arquivo não existir).
- **Não ensaiado:** o procedimento de recuperação de desastre do D1 ainda não foi testado de ponta
  a ponta nesta sessão.

## 9. Custos — regra: somente planos gratuitos

| Item                                             | Plano                                          | Custo           | Limites / observações                                                                                                                                                                               |
| ------------------------------------------------ | ---------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cloudflare Workers (frontend + API `/api/*`)     | Workers Free                                   | US$ 0           | 100.000 req/dia, 10 ms CPU/invocação; assets estáticos livres e ilimitados.                                                                                                                         |
| Cloudflare D1 (produção atual)                   | D1 Free                                        | US$ 0           | 5M linhas lidas/dia, 100k escritas/dia, 5 GB, 10 bancos.                                                                                                                                            |
| Cloudflare Hyperdrive (quando ligar ao Supabase) | Incluído no Workers Free                       | US$ 0           | 100.000 queries de banco/dia; excedente falha no Free (não cobra).                                                                                                                                  |
| Cloudflare Workers Logs/Traces                   | Observability Free                             | US$ 0           | 0,5 GB/dia de ingestão e retenção de 7 dias; acima disso para de ingerir, sem cobrança.                                                                                                             |
| Supabase (`Racho`)                               | Free                                           | US$ 0           | 500 MB de banco, 5 GB egress, 50k MAU, 1 GB Storage, 500k Edge Function invocations, 2M mensagens/200 conexões Realtime; sem backups/PITR; **pausa após 1 semana sem atividade** (despausa grátis). |
| Domínio `racho.bellussi.dev`                     | subdomínio da zona `bellussi.dev` já existente | US$ 0 adicional | Registro/renovação do domínio raiz é externo ao Cloudflare.                                                                                                                                         |

Não contratar: Workers Paid (US$ 5/mês), Supabase Pro (US$ 25/mês), IPv4 add-on, PITR, Read Replicas,
Custom Domain add-on, Image Transformations ou Advanced MFA por telefone. Backups são feitos por
exportação gratuita (`wrangler d1 export` / `supabase db dump`). No Supabase Free, se o projeto
pausar por inatividade os dados permanecem e o unpause no dashboard é gratuito; para dados centrais
sem pausa, o D1 atual continua sendo uma alternativa 100% gratuita.

## 10. Estratégia de monetização (não implementada)

- **Free:** grupos, despesas, todos os rateios fundamentais, Pix, WhatsApp, histórico, busca,
  offline, exportação básica, modo restaurante manual. Sem anúncios e sem limite de despesas.
- **Grupo Plus (hipótese R$ 9,90/mês):** uma pessoa paga e o grupo inteiro recebe benefícios de
  conveniência (OCR avançado, relatórios avançados, personalizações, mais armazenamento, automações).
- **Passe Viagem (hipótese R$ 14,90/30 dias):** compra avulsa sem renovação automática.
- **Apoiador:** contribuição avulsa/benefícios permanentes sem custo recorrente ilimitado.
- **Arquitetura futura:** tabelas/estruturas de `feature_flags`, `plans`, `entitlements` por grupo,
  `subscriptions`, `purchases`, webhooks idempotentes, restauração de compras, limites de uso de IA;
  separação total entre cobrança comercial e acertos financeiros (o Rachô nunca custodia dinheiro).
  Nada disso está codificado; nenhuma cobrança real deve ser ativada sem provedor e validação.

## 11. Roadmap priorizado (o que falta, em ordem)

1. **Backend de produção:** Postgres gerenciado + deploy da API + HTTPS/CORS/rate limit por IP/conta +
   limpeza de sessões/convites + verificação de e-mail/recuperação de senha.
2. **Autenticação:** Supabase Auth com Google e magic link; exclusão de conta e gestão de sessões.
3. **Publicação + SEO:** frontend já publicado em `racho.bellussi.dev`; falta API pública (Worker/Supabase), Search Console e validação contínua de CSP/headers.
4. **PWA/lojas:** base URL de API para Capacitor, plugins oficiais (share/clipboard/haptics),
   assets nativos, builds assinados Android/iOS, App Links/Universal Links.
5. **Produtividade:** recorrências, parcelamento na UI, modelos/rascunhos, edição em lote, filtros
   avançados, restauração de backup JSON, anexos privados com URLs temporárias.
6. **Diferenciais:** OCR/recibo (provedor opcional com limites), multi-moeda com câmbio histórico,
   modos viagem/evento completos, notificações (Web Push + consentimento/horários silenciosos).
7. **Escala e qualidade:** normalização do modelo além do snapshot, Realtime, paginação, ESLint +
   Prettier em todo o código, Lighthouse/INP de campo, testes de carga, CI em runner real.
8. **Monetização:** feature flags/entitlements, provedor de pagamento, Grupo Plus/Passe/Apoiador.

## 12. Limitações conhecidas (resumo)

- Sem Google/magic link, OCR, recorrência, multi-moeda na UI, notificações, anexos, busca avançada,
  recursos sociais, monetização, apps publicados e API pública.
- `AppShellComponent` é um shell grande; o snapshot por grupo limita escala; sync é por polling.
- `SITE_URL` já aponta para `https://racho.bellussi.dev`, mas o domínio ainda não foi publicado; `_headers` não testado em produção; CI não rodou em runner real.
- Testes de performance são locais (localhost), não de campo.
