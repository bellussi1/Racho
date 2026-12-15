# Segurança — Rachô

> **Modo atual (ADR 0007, 2026-12-15):** o app é 100% local e gratuito, sem login e sem API; os dados
> ficam no IndexedDB do navegador e o compartilhamento é por backup JSON. As seções sobre
> visitante/Google, convites, API/D1/Supabase e sincronização descrevem o backend legado
> (`server/`), preservado como histórico e não usado pelo frontend. Ver `docs/ACTIVE_CONTEXT.md` e
> `docs/OFFLINE_SYNC.md`.

## Modelo atual

- **Produção:** Cloudflare Worker `racho` em `https://racho.bellussi.dev` (HTTPS, Static Assets +
  `/api/*` via `run_worker_first`), banco Cloudflare D1 `racho-db` (SQLite). Segredos ficam em
  Wrangler secrets (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), nunca no bundle/config.
- **Desenvolvimento:** API Node 24 em `127.0.0.1:8787` + `node:sqlite` em
  `.racho-data/racho.sqlite`, mesmo contrato/schema de produção. Não exponha a porta 8787 à
  internet. `RACHO_NATIVE=1` habilita CORS apenas para `https://localhost` e
  `capacitor://localhost` (CORS não autentica).
- **Autenticação (ADR 0005):** somente visitante (`POST /api/session`) ou conta Google via OAuth
  2.0/OpenID Connect direto. Não há senha, scrypt, recuperação de senha nem Supabase Auth. O botão
  Google só aparece quando `/api/auth/config` informa `google: true` (secrets presentes).

## Sessões, OAuth e autorização

- Sessões bearer de 256 bits (base64url 43 chars), armazenadas apenas como SHA-256 do token, com
  expiração de 30 dias; logout revoga a sessão atual. No frontend o token fica em `localStorage`
  (necessário para a fila offline atual; migração para cookie HttpOnly está nas pendências).
- OAuth Google: `state` aleatório de uso único (hash em D1, expira em 10 min), vinculado a cookie
  `racho_oauth_state` HttpOnly/SameSite=Lax; callback exige state + cookie, troca `code` no token
  endpoint do Google, consulta userinfo com o access token e exige `email_verified`. Código de
  login de troca única expira em 90s. Vincular Google a um visitante preserva `user.id` e revoga as
  sessões antigas; conflitos de `google_sub`/e-mail entre contas retornam `auth_error=google_in_use`.
- Convites: token de 256 bits, hash SHA-256 no banco, uso único, 7 dias, revogação pelo dono;
  substituição do convite anterior. Sessões/convites/oauth_states/auth_codes expirados são
  removidos nas rotas de sessão/auth.
- Autorização: D1 não tem RLS. `server/core.ts` verifica em toda rota se o ator é dono ou
  participante vinculado (`people[].userId`) antes de devolver/alterar grupos, histórico ou
  convites; `writeSchema` (Zod strict) e `checkChanges` validam autoria, imutabilidade de
  participantes, rateios e acertos. Não há acesso direto do cliente ao banco.
- Idempotência/concorrência: `PUT /api/groups/:id` usa `baseVersion` + `operationId`; update
  condicional + revisão em batch transacional evita lost update; replay devolve a revisão original
  e divergência retorna 409.

## Superfície pública, rate limit e abuso

- Rate limit persistido em D1 por IP: 600 requisições/min e 60/min em autenticação/escritas; retorna 429. Não substitui monitoramento/limites por conta em escala grande.
- Respostas de erro não expõem stack, SQL, tokens ou dados de outros grupos; `500` é genérico e o
  log usa apenas código (`api_error`). `Cache-Control: no-store`, `X-Content-Type-Options:
nosniff`; CSP/headers em `public/_headers`.
- As 13 páginas públicas são pré-renderizadas e não incluem dados de grupos; `robots.txt` bloqueia
  `/api`, `/groups`, `/activity` e `/profile`; convites usam fragmento (`/#convite=...`), que não é
  enviado ao servidor. Chave Pix/cidade ficam só na memória do navegador.
- Sem segredos no repositório: `.env*` ignorado (exceto `.env.example`), `pnpm check:secrets`,
  Gitleaks e hooks; nunca logue tokens, payloads financeiros ou chaves Pix.

## Testes

- `pnpm test:api` (`tsx --test server/api.test.ts`): visitante, isolamento entre usuários,
  idempotência/replay, concorrência 200/409, convites (revogação/expirado/uso único), acertos,
  Google OAuth mockado (vínculo de visitante, state inválido, exchange de uso único) e reabertura
  SQLite.
- `pnpm test:e2e:chromium`: fluxos, sync/offline, convite, calculadoras, retorno de auth e axe
  WCAG 2.2 AA. `pnpm test:pwa` cobre build de produção/SW/offline.

## Supabase (conexão local / preparação futura)

- Produção continua no Worker + D1; Supabase hospedado segue vazio até aprovação explícita de
  mudanças remotas. O login do produto continua Google OAuth direto ou visitante (sem Supabase Auth).
- Toda tabela criada em schema exposto (`public`) deve ter **RLS habilitado**, grants mínimos e
  policies explícitas; `api.auto_expose_new_tables` está `false` no config local. Tabelas de dados do
  app não devem ser expostas a `anon`/`authenticated`: o Worker acessa o banco com credencial de
  servidor (nunca no bundle). A publishable key no cliente só pode acessar o que tiver policy pública
  intencional.
- Tabela temporária de verificação `todos` (leitura pública com RLS/grants SELECT-only) foi usada
  para validar a leitura pelo app e removida depois; o banco ficou vazio. `supabase db advisors
--remote` → sem problemas.
- Configuração hospedada aplicada com OK do usuário: `site_url`/redirects restritos a
  `https://racho.bellussi.dev`, signups e provedor de e-mail desligados no Supabase Auth,
  `api.auto_expose_new_tables: false`. Migration `revoke_rls_auto_enable_rpc` revogou `EXECUTE` de
  `public.rls_auto_enable()` para `public`/`anon`/`authenticated` (event trigger permanece).
- `SUPABASE_SECRET_KEY`/`SUPABASE_DB_PASSWORD` ficam fora do git/bundle; `.env.local` é gitignored e
  não é lido por agentes. Qualquer nova alteração remota de schema/config exige revisão e OK.

## Pendências obrigatórias antes de escala pública

- Exclusão automatizada de conta/dados (hoje logout limpa cache local e há exportação JSON; não há
  endpoint de exclusão de usuário/grupos), retenção, canal de contato e revisão jurídica de
  privacidade/termos (rascunhos em `/privacidade` e `/termos`).
- Migrar sessão de `localStorage` para cookie HttpOnly no Worker (ou storage seguro nativo) sem
  quebrar a fila offline; rotação/revogação de sessões por dispositivo.
- Backup/restauração ensaiada do D1, monitoramento de erros e alertas de abuso.
- Anexos em bucket privado com URLs assinadas (quando existirem).
