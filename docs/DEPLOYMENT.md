# Deploy, operação e roadmap — Rachô

## 1. Ambiente local

Pré-requisitos: Node 24 (testado 24.13.0), pnpm 10.28.1. Nenhuma conta externa, Docker ou serviço pago é
necessário.

```bash
pnpm install --frozen-lockfile
pnpm dev        # API 127.0.0.1:8787 + app http://localhost:4200
```

- API: `server/index.ts` → `createApi('.racho-data')` (PGlite persistente). Variáveis:
  `RACHO_PORT` (padrão 8787), `RACHO_DATA_DIR` (padrão `.racho-data`), `RACHO_NATIVE=1` (CORS para
  shells Capacitor).
- O dev server usa `proxy.json` para encaminhar `/api/**` a `127.0.0.1:8787` (mesma origem).
- Primeiro uso: banco é criado e a migração `server/migrations/001.sql` é aplicada em transação;
  versão registrada em `migrations`.
- Seed opcional: definir `DEMO_LOGIN` e `DEMO_PASSWORD` (conta nova) e rodar `pnpm seed:demo` com
  a API ativa. Limpe as variáveis depois.

### Solução de problemas

| Sintoma                        | Causa provável / solução                                                                        |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `pnpm` bloqueado no PowerShell | ExecutionPolicy: use `pnpm.cmd`/`npx.cmd`.                                                      |
| `/api` retorna 502 no preview  | API local não está rodando (`pnpm api`) ou `RACHO_API_URL` errado.                              |
| Porta 4200/8787 ocupada        | Encerre o processo anterior ou use `pnpm exec ng serve --port <porta>` / `RACHO_PORT`.          |
| `EADDRINUSE` no preview        | `RACHO_PREVIEW_PORT=4301 pnpm preview`.                                                         |
| Convite inválido               | Token expirou (7 dias), já foi usado, foi substituído/revogado ou o link foi truncado.          |
| Banco local corrompido         | Pare a API, faça cópia de `.racho-data` e recomece com um diretório vazio (perde dados locais). |
| Build falha por memória        | Feche processos pesados; o prerender de 13 rotas usa Angular SSR em Node.                       |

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

| Variável                       | Onde       | Padrão                    | Função                                                                |
| ------------------------------ | ---------- | ------------------------- | --------------------------------------------------------------------- |
| `RACHO_PORT`                   | API        | `8787`                    | Porta local (escuta em 127.0.0.1).                                    |
| `RACHO_DATA_DIR`               | API        | `.racho-data`             | Diretório do PGlite.                                                  |
| `RACHO_NATIVE`                 | API        | —                         | `1` habilita CORS para `https://localhost` e `capacitor://localhost`. |
| `DEMO_LOGIN` / `DEMO_PASSWORD` | seed       | —                         | Credenciais da conta de demonstração (conta nova).                    |
| `RACHO_PREVIEW_PORT`           | preview    | `4300`                    | Porta do servidor estático.                                           |
| `RACHO_API_URL`                | preview    | `http://127.0.0.1:8787`   | Destino do proxy `/api`.                                              |
| `E2E_BASE_URL`                 | Playwright | `http://localhost:4200`   | Alvo dos testes E2E (aceita preview).                                 |
| `E2E_BROWSERS`                 | Playwright | `chromium,firefox,webkit` | Projetos habilitados.                                                 |
| `AUDIT_BASE_URL`               | audits     | `http://localhost:4200`   | Alvo de `visual-audit.mjs`/`perf-audit.mjs`.                          |

Frontend: nenhuma variável de build; `SITE_URL` é constante em `src/app/core/seo/site.ts`.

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
- **Limitação atual:** somente o frontend está publicado. A API `/api/*` ainda é local (Node +
  PGlite), então login/convidado/grupos não funcionam em produção até publicar o Worker Hono +
  Supabase hospedado (ADR 0004). O Worker Static Assets pode receber `/api/*` na mesma origem no
  futuro, mantendo `connect-src 'self'`.

## 5. Deploy da API — alvo definido (ADR 0004)

**Situação:** a API local é um processo Node único com PGlite em disco; não há API pública. O
domínio `racho.bellussi.dev` precisa de `/api` acessível na mesma origem.

**Decisão (2026-12-15, ADR 0004): Supabase hospedado (Postgres/Auth) + API em Cloudflare Worker
(Hono)**, mantendo o contrato REST/Zod e migrando o cliente depois para Supabase Auth:

1. **Fase 1 — banco/schema remoto:** `supabase login`/OAuth no projeto `bafotkzlvrdojmckdlyq`;
   migrations versionadas com schema equivalente ao `server/migrations/001.sql` (tabelas, funções,
   RLS), aplicadas somente com OK explícito; connection string/pooler só em segredo do Worker.
2. **Fase 2 — Worker Hono:** portar `server/api.ts` para Worker (Hono) usando Postgres do Supabase
   (Hyperdrive/pooler), mantendo `/api/account`, `/api/session`, `/api/login`, `/api/join`,
   `/api/groups...`, `writeSchema`/`checkChanges`, idempotência e RLS; rate limit distribuído
   (Durable Object/KV) e segredos no Worker.
3. **Fase 3 — auth:** Supabase Auth para Google/magic link, verificação de JWT no Worker, vínculo
   com `users`/`people.userId` e RLS alinhada a `auth.uid()`; e-mail/recuperação de senha.
4. **Fase 4 — Storage/Realtime e publicação:** anexos privados com URLs assinadas, realtime
   opcional, Worker/Pages em `racho.bellussi.dev` com DNS/CNAME na zona `bellussi.dev`, validação
   de `_headers`/CSP, Search Console.

Alternativas guardadas: PostgREST/Auth direto no cliente (reescreve contrato/offline/validação e
aumenta risco sobre invariantes financeiras; reavaliar só depois) e servidor Node dedicado com
volume (atalho para testes, não é o alvo final).

Checklist mínimo antes de expor a API publicamente (ver `docs/SECURITY.md`):

- HTTPS obrigatório, origem permitida explícita, rate limit por IP e por conta, proteção contra
  abuso/credential stuffing, recuperação de senha e verificação de e-mail se houver login próprio.
- Limpeza periódica de sessões expiradas e convites expirados.
- Retenção, exclusão de conta e atendimento a titulares (LGPD), política de privacidade revisada.
- Backups testados (restauração ensaiada) e monitoramento de erros sem dados financeiros em logs.
- Impressão digital de moeda/multi-moeda e anexos com bucket privado + URLs assinadas.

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

## 8. Backup e restauração (local)

- **Backup:** pare a API, copie todo o diretório `.racho-data` para armazenamento criptografado e
  guarde a versão do projeto/lockfile. O backup contém sessões, hashes de senha, convites e dados
  pessoais/financeiros.
- **Restauração:** copie o backup para um diretório isolado, suba a API com `RACHO_DATA_DIR` apontando
  para a cópia, valide grupos/revisões e só então substitua a instância em uso.
- **Não ensaiado:** o procedimento de recuperação de desastre não foi testado nesta sessão.

## 9. Custos estimados de infraestrutura (referências; conferir valores atuais)

| Item                                      | Estimativa                                        | Observação                                                                 |
| ----------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------- |
| Cloudflare Pages (frontend estático)      | US$ 0 no plano Free                               | Suficiente para o tráfego inicial; domínio próprio incluso.                |
| Supabase (Postgres/Auth/Storage/Realtime) | US$ 0 no Free; ~US$ 25/mês no Pro                 | Free pausa projetos inativos e tem limites; Pro recomendado para produção. |
| Cloudflare Workers                        | US$ 0 até a cota diária; ~US$ 5/mês no plano pago | API intermediária se adotada.                                              |
| Domínio `.com.br`                         | ~R$ 40–60/ano                                     | Verificar registro.br.                                                     |
| VPS pequena (alternativa à API)           | ~US$ 5–10/mês                                     | Precisaria de TLS, backup e monitoramento.                                 |
| Apple Developer Program                   | ~US$ 99/ano                                       | Necessário para App Store.                                                 |
| Google Play Console                       | ~US$ 25 único                                     | Verificar valor atual.                                                     |

Meta comercial inicial: ~R$ 300/mês de lucro operacional com custo fixo mínimo. Isso exige manter
infra no plano gratuito ou muito barato e validar disposição a pagar antes de contratar Pro.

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
