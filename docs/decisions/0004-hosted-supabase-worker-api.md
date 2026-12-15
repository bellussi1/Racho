# 0004 - Arquitetura de produção: Supabase hospedado + API em Cloudflare Worker (Hono)

- **Status:** Substituída por [0006](./0006-cloudflare-d1-worker-google-auth.md) (2026-12-15): a
  produção passou a usar Cloudflare Worker + D1 e Google OAuth direto, sem Supabase Auth/Postgres.
- **Data:** 2026-12-15
- **Relacionadas:** `docs/decisions/0003-supabase-integration-pending.md`, `docs/DEPLOYMENT.md` §4-5,
  `docs/DATABASE_STANDARDS.md`, `docs/SECURITY.md`, `docs/API_CONTRACTS.md`, `docs/MCP_SETUP.md`,
  `supabase/README.md`, `src/app/core/seo/site.ts`.

## Contexto

O app funciona localmente com API Node 24 + PGlite (`server/api.ts`, migrations em
`server/migrations/001.sql`) e frontend estático Angular com 13 rotas SSG/PWA. Não há API pública;
o frontend sozinho no Cloudflare Pages não sustenta login/convidado/grupos. O usuário definiu:

- domínio público `https://racho.bellussi.dev` na zona `bellussi.dev` (Cloudflare, já ativa na
  conta; registro `racho` ainda não criado);
- direção de produção: **Supabase hospedado (Postgres/Auth) + API em Cloudflare Worker (Hono)**,
  mantendo a possibilidade de evolução gradual para PostgREST/Auth.

Credenciais atuais: Supabase CLI v3.6.0 instalada e stack local ativo, mas **sem login** no
Supabase (`~/.supabase/access-token` ausente; `supabase projects list` retorna
`AccessTokenRequiredError`) e MCP `supabase` hospedado em `AUTH_REQUIRED`. No Cloudflare, o
Wrangler CLI está autenticado (`enzobellussi3@gmail.com`, escopo `pages:write`) e a zona
`bellussi.dev` está ativa; ainda não há projeto Pages/Worker do Rachô.

## Decisão

1. **Banco e serviços gerenciados:** Supabase hospedado no projeto `bafotkzlvrdojmckdlyq`
   (Postgres, Auth, Storage e Realtime). O schema do Rachô (`users`, `sessions`, `groups`,
   `revisions`, `invites` e funções/RLS do `001.sql`) será versionado em `supabase/migrations/` e
   aplicado somente com OK explícito e após login/OAuth.
2. **API:** Cloudflare Worker com **Hono**, preservando o contrato REST atual
   (`/api/account`, `/api/session`, `/api/login`, `/api/join`, `/api/groups...`), a validação Zod
   (`writeSchema`/`checkChanges`), a idempotência (`baseVersion`/`operationId`) e a autoridade do
   servidor. O Worker conecta ao Postgres do Supabase via pooler/Hyperdrive; segredos ficam nas
   variáveis do Worker/Supabase, nunca no bundle.
3. **Auth incremental:** na primeira fase o Worker pode manter o contrato de token/sessão atual;
   depois migrar para Supabase Auth (Google e magic link), validando JWT no Worker e alinhando
   `users`/`people.userId` e RLS a `auth.uid()`. A API local Node+PGlite continua sendo o ambiente
   de desenvolvimento/testes rápidos.
4. **Frontend e domínio:** build estático (`dist/racho/browser`) servido no Cloudflare (Pages ou
   Workers Static Assets) em `https://racho.bellussi.dev`, com `/api` na mesma origem via Worker/
   proxy para manter `connect-src 'self'`. DNS/CNAME na zona `bellussi.dev` só após autorização
   explícita de publicação.
5. **Segurança antes de expor:** rate limit distribuído (Durable Object/KV) em vez do contador em
   memória, limpeza de sessões/convites expirados, recuperação de senha/verificação de e-mail,
   backups/PITR do Supabase, retenção/LGPD e validação de `_headers`/CSP no host real.
6. **Alternativas não escolhidas agora:** PostgREST/Auth direto no cliente (reescreveria contrato,
   fila offline e validação de invariantes financeiras; reavaliar depois) e servidor Node dedicado
   com volume persistente (atalho para testes, não é o alvo final).

## Fases

1. **Fase 0 (feita/local):** `SITE_URL` = `https://racho.bellussi.dev`, docs/ADR, validação local e
   preparação da migration Supabase.
2. **Fase 1 (remota, bloqueada):** `supabase login` + OAuth do MCP hospedado; linkar projeto;
   revisar/aplicar schema+RLS remotos com dry-run e OK explícito; guardar segredos só no servidor.
3. **Fase 2:** scaffold do Worker Hono + pool Postgres (Hyperdrive/pooler), portar handlers/rotas,
   rate limit distribuído, testes de API/RLS apontando para o banco de teste e deploy em preview.
4. **Fase 3:** Supabase Auth (Google/magic link), verificação de e-mail/recuperação de senha e
   adaptação das policies.
5. **Fase 4:** Storage privado com URLs assinadas, Realtime opcional, publicação em
   `racho.bellussi.dev` (DNS/CNAME), Search Console e validação de headers/PWA/performance em
   produção.

## Consequências

- O alvo definitivo deixa de depender de PGlite single-writer e habilita auth gerenciada, backups,
  Storage e Realtime; em troca exige portar o servidor para Worker/Postgres e mais trabalho de
  segurança/observabilidade.
- Até o login/OAuth e o OK explícito, nada é alterado no Supabase hospedado nem no DNS; o ambiente
  local continua 100% funcional em `http://localhost:4200` e no stack Supabase local.
- Publicar apenas o frontend estático em `racho.bellussi.dev` continua possível como vitrine
  parcial (páginas públicas/calculadoras), mas não substitui a API para testes completos.
