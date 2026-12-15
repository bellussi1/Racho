# 0006 — Produção: Cloudflare Worker + D1 e Google OAuth direto

- **Status:** Aceita e implementada
- **Data:** 2026-12-15
- **Decisores:** Enzo Bellussi + agentes (orquestrador)
- **Relacionadas:** substitui [0004](./0004-hosted-supabase-worker-api.md); complementa
  [0005](./0005-auth-guest-or-google.md); `wrangler.jsonc`, `server/schema.sql`, `server/core.ts`,
  `server/worker.ts`, `docs/DEPLOYMENT.md`, `docs/API_CONTRACTS.md`.

## Contexto

O frontend já estava publicado em `https://racho.bellussi.dev` como Cloudflare Worker Static Assets,
mas a API `/api/*` não existia em produção (caía no fallback do SPA). O projeto Supabase hospedado
estava vazio e o acesso remoto bloqueado; além disso, o usuário decidiu não usar Supabase Auth e
manter somente **convidado ou Google**.

## Decisão

1. **Banco:** Cloudflare D1 (`racho-db`, SQLite gerenciado, região ENAM) com o schema
   `server/schema.sql` (`users`, `sessions`, `groups`, `revisions`, `invites`, `oauth_states`,
   `auth_codes`, `rate_limits`, `schema_meta`).
2. **Backend único:** `server/core.ts` implementa o contrato REST com Web `Request`/`Response`,
   Zod, `writeSchema`/`checkChanges`, idempotência, concorrência otimista, convites, histórico e
   autorização por participante em código (substituindo RLS). Dois adaptadores finos:
   - produção: `server/worker.ts` + `createD1Adapter` no Cloudflare Worker `racho`;
   - desenvolvimento/testes: `server/api.ts` + `node:sqlite` no mesmo arquivo/diretório
     `.racho-data/racho.sqlite`.
3. **Roteamento:** `wrangler.jsonc` usa `main: server/worker.ts`, assets do build Angular com
   `not_found_handling: single-page-application` e `run_worker_first: ["/api/*"]`; rotas públicas
   continuam servidas como assets e `/api/*` vai ao Worker.
4. **Auth:** OAuth 2.0 direto no Worker (`server/core.ts`) com Google, sem Supabase Auth, e sessão
   visitante anônima; ver ADR 0005.
5. **Segurança:** rate limit persistido em D1 por IP (600 req/min e 60 req/min em autenticação),
   tokens de sessão/convite/state/auth_code só em hash SHA-256, cookies HttpOnly de state OAuth,
   validação de e-mail verificado do Google, respostas sem stack/SQL, `Cache-Control: no-store`.
6. **SEO/GEO/SPA:** `robots.txt` continua bloqueando `/api`; fallback SPA agora não captura mais
   `/api/*` (o Worker responde JSON/erro real).

## Consequências

- Positivas: API e banco realmente em produção, banco gerenciado sem servidor para manter, um único
  código de backend testável localmente e em produção, HTTPS/domínio já existentes.
- Trade-offs: D1 é SQLite (sem RLS nativa; isolamento é testado na camada de aplicação), sem
  Realtime/Storage ainda; backups/limites do D1 devem ser monitorados conforme o uso.
- Google em produção: o código está pronto, mas permanece desativado até configurar
  `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (Wrangler secrets) e o redirect URI no Google Cloud.
- Supabase local/MCP continua apenas como ferramenta histórica de desenvolvimento; não é necessário
  para rodar nem publicar o Rachô.

## Evidências

- `wrangler.jsonc`, `server/schema.sql`, `server/db.ts`, `server/core.ts`, `server/worker.ts`,
  `server/api.ts`.
- `pnpm test:api` (isolamento, concorrência, convites, Google mockado, reabertura) e smoke real em
  `https://racho.bellussi.dev/api/*` com D1 (`session`, `groups`, `invite`, `join`, `history`,
  logout e limpeza dos dados de teste).
- Build/deploy: Worker `racho` versão publicada com binding `DB` (`racho-db`) e `APP_ORIGIN`.
