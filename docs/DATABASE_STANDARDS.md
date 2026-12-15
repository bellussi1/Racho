# Padrões de banco de dados — Rachô

## Stack atual

- **Produção:** Cloudflare D1 `racho-db` (SQLite gerenciado, região ENAM), binding `DB` em
  `wrangler.jsonc`. Acesso apenas pelo Worker `server/worker.ts` via `createD1Adapter`
  (`server/db.ts`).
- **Local/testes:** `node:sqlite` no arquivo `.racho-data/racho.sqlite` (ou `:memory:`), usando o
  mesmo SQL e o mesmo `server/core.ts`. Não há mais PGlite/Postgres/Supabase no runtime.
- Schema único e idempotente: `server/schema.sql`. Em D1, aplicar com
  `wrangler d1 execute racho-db --remote --file=server/schema.sql`; alterações de schema devem ser
  compatíveis com SQLite/D1 e atualizar docs/testes.
- Supabase/Auth **não** são usados (ADR 0006); `supabase/` restante é histórico local.

## Tabelas (`server/schema.sql`)

- `users(id text pk, name, email unique, google_sub unique, picture, created_at)` — visitante tem
  `email`/`google_sub` nulos; conta Google tem `google_sub` e e-mail verificado.
- `sessions(digest text pk, user_id, expires_at, created_at)` — apenas SHA-256 do bearer token,
  validade de 30 dias; índice por usuário.
- `groups(id text pk, owner_id, version, data text)` — snapshot JSON validado por Zod;
  `CHECK json_extract(...)` garante `id`/`ownerId`/`version` coerentes com as colunas.
- `revisions(group_id, version, user_id, occurred, operation_id, request_hash, data)` — histórico
  completo; `PRIMARY KEY(group_id, version)`, `UNIQUE(user_id, operation_id)` para idempotência;
  índice por grupo/versão desc.
- `invites(digest text pk, group_id, person_id, expires_at)` — token só como hash; único por
  grupo/pessoa; expira em 7 dias.
- `oauth_states(digest text pk, link_user_id, return_to, expires_at)` — state OAuth de uso único
  (hash, 10 min), opcionalmente vinculado a uma sessão visitante.
- `auth_codes(digest text pk, user_id, expires_at)` — código de troca única pós-Google (90s).
- `rate_limits(key text pk, window_start integer, count integer)` — janela fixa por minuto por IP.
- `schema_meta(version integer pk)` — versão do schema (atual 1).

## Regras de escrita e isolamento

1. **Servidor é autoridade:** toda escrita passa por Zod strict (`writeSchema`) e
   `checkChanges`; campos derivados (`id`, `authorId`, `version`, `ownerId`, `userId`) são
   verificados no servidor.
2. **Autorização em código:** D1 não tem RLS; `server/core.ts` filtra grupos por dono/participante
   vinculado e retorna 404 para grupos inacessíveis em leitura/histórico/convite.
3. **Transações:** operações multi-statement (criar/atualizar grupo, revisão, consumir convite)
   usam `db.batch` (D1 batch transacional / BEGIN IMMEDIATE no Node) com condições de guarda no
   `WHERE`/`EXISTS`; resultados são inspecionados e violação vira 409 sem efeitos parciais.
4. **Concorrência/idempotência:** update condicional por `version`; revisão inserida somente se o
   grupo estiver na nova versão/dados; replay por `(user_id, operation_id)` devolve a revisão
   original e divergência retorna 409.
5. **Tokens/hashes:** sessão, convite, state e auth code são aleatórios (32 bytes) e só o SHA-256
   fica no banco; nunca logar valores em claro.
6. **Limpeza:** sessões/convites/states/codes expirados são deletados nas rotas de sessão/auth;
   rate_limits pode ser limpo periodicamente (linhas antigas não têm efeito).
7. **Backup:** `wrangler d1 export racho-db --remote --output=...`; restauração deve ser ensaiada
   em banco separado antes de produção.

## Testes

```bash
pnpm.cmd test:api     # SQLite em memória: auth, Google mockado, isolamento, convites, concorrência
pnpm.cmd test:e2e:chromium
```

Não usar SQL interpolado com dados do usuário; sempre `?` + parâmetros vinculados.
