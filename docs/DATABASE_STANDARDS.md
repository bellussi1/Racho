# Padrões de banco de dados — Rachô

Aplicável ao PostgreSQL local da API (PGlite, `server/migrations/`) e ao Supabase local (stack
Docker, `supabase/migrations/`). O projeto hospedado (`bafotkzlvrdojmckdlyq`) somente recebe
mudanças com login/OAuth e aprovação explícita. Guia operacional: skill
`racho-database-standards`; ameaças: `docs/THREAT_MODEL.md`.

## Estado atual (implementado e testado)

- Migração versionada `server/migrations/001.sql` aplicada em transação e registrada em
  `migrations(version)` por `createApi()` (`server/api.ts`); reabertura não reaplica.
- Tabelas:
  - `users(id uuid pk, name, login unique, salt, verifier bytea)` com check de consistência
    login/salt/verifier.
  - `sessions(digest text pk, user_id uuid fk, expires timestamptz)` — só hash SHA-256 do token.
  - `groups(id uuid pk, owner_id uuid fk, version int ≥1, data jsonb)` com check
    `data->>'id' = id::text`, `data->>'ownerId' = owner_id::text`, `(data->>'version')::int =
version`; índice GIN em `(data->'people') jsonb_path_ops`.
  - `revisions(group_id, version, user_id, occurred timestamptz, operation_id, request_hash, data)`
    — PK (`group_id`,`version`), unique (`user_id`,`operation_id`); histórico imutável para
    `racho_member` (sem grant de update/delete).
  - `invites(digest pk, group_id fk, person_id, expires timestamptz)` — unique
    (`group_id`,`person_id`), só hash do token.
- RLS habilitado em todas as tabelas. `actor()` lê `current_setting('racho.actor', true)`.
  Policies: membership/claim em `groups` (select/update), creator em insert (`owner_id = actor()`
  e `version = 1`), history em `revisions` via grupo visível, record em insert conferindo que a
  revisão corresponde ao snapshot atual do grupo e `user_id = actor()`, manage em `invites` só
  para o dono.
- Papel `racho_member` sem BYPASSRLS com grants mínimos: select/insert em groups/revisions,
  update apenas (`version`,`data`) em groups, select/insert/delete em invites.
- API: acesso privilegiado (criar usuário/sessão, consumir convite) ocorre no processo antes de
  `set local role racho_member` + `set_config('racho.actor'/'racho.claim')` na mesma transação.
- Testes: `server/api.test.ts` usa bancos descartáveis; cobre isolamento direto sob
  `racho_member`, membership, convite revogado/reutilizado, concorrência (200/409) e reabertura
  sem reaplicar migração.

## Supabase local (Docker, conectado em 2026-12-15)

- Stack em `127.0.0.1:54321` (API REST/Auth/MCP) e `54322` (Postgres); `supabase/config.jsonc`
  versionado (CLI v3.6.0). Comandos: `pnpm db:start|stop|status|reset|new|migrate|types`
  (ver `supabase/README.md`). Use `supabase migration new <nome>` + `pnpm db:migrate`; nunca edite
  migration já aplicada. No CLI v3, alvos remotos usam `--remote=<ref|branch|url>`.
- Tabela de validação `public.todos` (migration `20261215164333_create_todos_table.sql`):
  `id bigint identity pk`, `title text not null check (1..200)`, `created_at timestamptz default now()`.
  RLS habilitado; policy `todos are publicly readable` (`for select to anon, authenticated using
(true)`) + `grant select` para `anon, authenticated`; **sem** policies/grants de escrita.
  Esses grants explícitos são necessários porque o Data API só expõe o que o papel pode acessar.
- Cliente: `src/app/core/supabase/supabase.service.ts` (SDK lazy, apenas URL + publishable key
  geradas por `scripts/sync-env.mjs`); segredos (`SUPABASE_SECRET_KEY`, `SUPABASE_DB_PASSWORD`,
  `SERVICE_ROLE_KEY`, `JWT_SECRET`) nunca entram no bundle nem no git.
- MCP `supabase-local` (leitura validada: `list_tables`, `list_migrations`, `get_project_url`);
  `apply_migration`/`execute_sql` exigem aprovação (`ask`) no OpenCode.
- Projeto hospedado: intocado; `supabase login`/OAuth e qualquer push remoto dependem de OK
  explícito do usuário.

## Regras obrigatórias

1. **Migrations:** toda alteração estrutural em nova migration numerada e versionada; nunca editar
   migration já aplicada em ambiente compartilhado; reproduzível, revisável, testável; documentar
   estratégia de rollback/correção progressiva; compatível com o deploy.
2. **Integridade:** PKs estáveis (UUID), FKs, unique/check constraints, `NOT NULL`; integridade
   referencial; nunca desabilitar constraints para contornar inconsistência; estratégia de exclusão
   explícita (soft/hard/cascade) definida antes de implementar.
3. **Tipos:** dinheiro = inteiro de centavos (nunca float/double/real); taxas de câmbio = decimal
   exato/string validada; instantes = `timestamptz` em UTC; datas civis sem horário = `date`;
   timezone explícito para recorrências/eventos; `snake_case` em inglês.
4. **RLS:** todas as tabelas privadas expostas com RLS + policies; `SECURITY DEFINER` exige revisão
   específica de `search_path`, grants e validação de identidade; nunca usar service role/BYPASSRLS
   como atalho. Testes negativos obrigatórios: anônimo, convidado, membro comum, admin de grupo,
   usuário de outro grupo, participante removido, convite revogado, usuário sem autorização.
5. **SQL seguro:** sempre parametrizado; nunca concatenar input não confiável; JSONB é validado
   pela API antes de persistir (a validação do snapshot é responsabilidade de `server/validation.ts`
   - domínio).
6. **Transações/concorrência:** operações multi-entidade atômicas; concorrência otimista por
   `version` (409); idempotência por `(user_id, operation_id)` + hash do corpo.
7. **Performance:** índices orientados a padrões reais de acesso (ex.: GIN de membership); evitar
   N+1, consultas sem limite em históricos, saldos materializados sem reconciliação; medir plano
   antes de indexar. O snapshot JSONB cresce com o grupo (limites: 2 MB, 10 mil despesas/acertos);
   normalização é evolução planejada para escala pública.
8. **Dados sensíveis:** sessões/convites só como hash; senhas com scrypt+salt; sem chaves Pix no
   banco; backups contêm dados pessoais (proteger e testar restauração).

## Supabase (planejado — NÃO executado)

- Projeto: `bafotkzlvrdojmckdlyq`, URL `https://bafotkzlvrdojmckdlyq.supabase.co` (publishable key
  é pública; secret key e senha do banco nunca no chat/repo).
- Fluxo acordado com o usuário (pendente de go-ahead): CLI `supabase` como devDependency,
  `supabase init`, `supabase login` manual do usuário, link com o project ref, migrations
  versionadas em `supabase/schemas`/`supabase/migrations`; antes de qualquer mudança no hospedado:
  explicar em linguagem simples, `db push --dry-run`, aprovação explícita, depois `db push --yes
--remote` (e `config push`/`functions deploy` só se necessário).
- MCP `supabase` (`https://mcp.supabase.com/mcp?project_ref=bafotkzlvrdojmckdlyq`) exige OAuth
  (AUTH_REQUIRED); usar leitura em auditorias e nunca como dependência de runtime.

## Verificação

```bash
pnpm test:api     # PGlite descartável: migrations, RLS, isolamento, concorrência, reabertura
```

Ao mudar schema/policies/registro de migration, adicione testes negativos correspondentes em
`server/api.test.ts` e registre em `docs/TEST_MATRIX.md`.
