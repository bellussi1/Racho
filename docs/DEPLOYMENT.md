# Deploy, operação e roadmap — Rachô

## 1. Ambiente local

Pré-requisitos: Node 24 (testado 24.13.0), npm 11. Nenhuma conta externa, Docker ou serviço pago é
necessário.

```bash
npm ci
npm run dev        # API 127.0.0.1:8787 + app http://localhost:4200
```

- API: `server/index.ts` → `createApi('.racho-data')` (PGlite persistente). Variáveis:
  `RACHO_PORT` (padrão 8787), `RACHO_DATA_DIR` (padrão `.racho-data`), `RACHO_NATIVE=1` (CORS para
  shells Capacitor).
- O dev server usa `proxy.json` para encaminhar `/api/**` a `127.0.0.1:8787` (mesma origem).
- Primeiro uso: banco é criado e a migração `server/migrations/001.sql` é aplicada em transação;
  versão registrada em `migrations`.
- Seed opcional: definir `DEMO_LOGIN` e `DEMO_PASSWORD` (conta nova) e rodar `npm run seed:demo` com
  a API ativa. Limpe as variáveis depois.

### Solução de problemas

| Sintoma                       | Causa provável / solução                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| `npm` bloqueado no PowerShell | ExecutionPolicy: use `npm.cmd`/`npx.cmd` ou `cmd /c "npm ..."`.                                 |
| `/api` retorna 502 no preview | API local não está rodando (`npm run api`) ou `RACHO_API_URL` errado.                           |
| Porta 4200/8787 ocupada       | Encerre o processo anterior ou use `npx ng serve --port <porta>` / `RACHO_PORT`.                |
| `EADDRINUSE` no preview       | `RACHO_PREVIEW_PORT=4301 npm run preview`.                                                      |
| Convite inválido              | Token expirou (7 dias), já foi usado, foi substituído/revogado ou o link foi truncado.          |
| Banco local corrompido        | Pare a API, faça cópia de `.racho-data` e recomece com um diretório vazio (perde dados locais). |
| Build falha por memória       | Feche processos pesados; o prerender de 13 rotas usa Angular SSR em Node.                       |

## 2. Build e pré-visualização

```bash
npm run build      # dist/racho/browser (estático) — 13 rotas pré-renderizadas + PWA
npm run api        # terminal 1
npm run preview    # terminal 2 → http://127.0.0.1:4300
```

Para rodar E2E contra o build: `E2E_BASE_URL=http://localhost:4300 npx playwright test`.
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

## 4. Deploy do frontend (Cloudflare Pages — recomendado, NÃO executado)

O build é totalmente estático e adequado a Cloudflare Pages (ou Netlify/Vercel/S3+CDN):

- Comando de build: `npm run build`
- Diretório de saída: `dist/racho/browser`
- Variável de build: nenhuma (Node 24)
- Cabeçalhos: `public/_headers` é copiado para a saída (CSP, `X-Frame-Options`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy`, cache curto para `ngsw*`/`index.html`). **Não validado em
  deploy real**; se a API ficar em outra origem, ajuste `connect-src` na CSP.
- Rotas: as 13 rotas públicas têm `index.html` próprio. `/` é a landing pré-renderizada e o app
  autenticado hidrata no cliente. Rotas desconhecidas recebem 404 do host (não há `_redirects`
  catch-all); se quiser fallback SPA, configure 404 → `/index.csr.html` ou `_redirects`.
- **Antes de publicar com domínio próprio:** trocar `https://racho.app.br` em
  `src/app/core/seo/site.ts`, `src/index.html`, `public/sitemap.xml`, `public/robots.txt`,
  `scripts/generate-assets.mjs` (rodar `npm run assets`) e `public/_headers`.
- Não há credenciais Cloudflare configuradas neste ambiente; o deploy não foi executado.

## 5. Deploy da API — bloqueio atual e caminho

**Situação:** a API é um processo Node único com PGlite em disco, feita para desenvolvimento e uso
local confiável. Não há API pública implantada. O frontend publicado precisa de `/api` acessível
(mesma origem via Pages Functions/Worker ou origem configurada com CORS).

Opções, em ordem de menor esforço:

1. **Servidor Node dedicado (VPS/container) com volume persistente** — requer adaptar `createApi`
   para aceitar `PORT`/host público, TLS atrás de proxy reverso, backup do diretório, limites de
   taxa por IP/conta, CORS restrito e monitoramento. PGlite é single-writer: não escale horizontalmente.
2. **PostgreSQL gerenciado (Supabase/Neon) + Cloudflare Worker (Hono)** — alvo preferido pelo
   prompt. Migrar as consultas de `server/api.ts` para um pool Postgres (SQL de `001.sql` já é
   compatível), usar Supabase Auth para Google/magic link, Storage para anexos, Realtime para
   atualizações ao vivo; segredos só no Worker/Supabase. Requer projeto e credenciais (bloqueado
   aqui).
3. **Manter Supabase como backend principal** — trocar a camada de API do cliente; o domínio puro e
   os schemas Zod continuam reutilizáveis.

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
npm run build
npx cap sync android
npx cap open android      # ou ./gradlew assembleDebug dentro de android/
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
npm run build
npx cap sync ios
npx cap open ios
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
3. **Domínio real + SEO:** trocar `SITE_URL`, publicar frontend, Search Console, validar CSP/headers.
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
- `SITE_URL` é placeholder; `_headers` não testado em produção; CI não rodou em runner real.
- Testes de performance são locais (localhost), não de campo.
