---
name: Rachô Database Standards
description: PostgreSQL/Supabase standards for Rachô — schema, constraints, migrations, RLS, indexes, transactions, SQL safety, types and RLS tests. Use when changing database schema, migrations, policies, queries or Supabase configuration.
---

# Rachô Database Standards

O banco é a última linha de defesa da integridade financeira e do isolamento entre grupos. Leia
`docs/DATABASE_STANDARDS.md`, `server/migrations/001.sql` e `docs/DECISIONS.md` (D-02/D-03) antes
de alterar schema, políticas ou consultas.

## Estado atual (desenvolvimento local)

- PGlite (PostgreSQL embutido) em `.racho-data/`; migração versionada `server/migrations/001.sql`
  aplicada em transação e registrada em `migrations(version)` no primeiro boot (`createApi`).
- Tabelas: `users` (id, name, login único, salt, verifier; check de consistência), `sessions`
  (digest PK, user_id FK, expires), `groups` (id, owner_id FK, version ≥1, data jsonb com check
  `data->>'id' = id::text`, `ownerId`, `version`; índice GIN em `people`), `revisions` (PK
  group_id+version, FK, user_id, occurred timestamptz, operation_id, request_hash, data; unique
  user_id+operation_id; imutável para o papel `racho_member`), `invites` (digest PK, group_id FK,
  person_id, expires, unique group_id+person_id).
- RLS habilitado em todas as tabelas; `actor()` lê `current_setting('racho.actor', true)`; papel
  `racho_member` sem BYPASSRLS com grants mínimos (select/insert em groups/revisions, update apenas
  version/data, CRUD em invites) e policies de membership/claim/owner/history.
- Acesso privilegiado (criar usuário/sessão, consumir convite) só no processo da API antes de
  assumir `racho_member` na mesma transação (`set local role` + `set_config`).
- **Supabase local (Docker, ferramenta de dev):** stack em `127.0.0.1:54321/54322`; banco `public`
  local vazio (0 migrations no momento); a UI não expõe painel de teste do Supabase. Migrations
  versionadas em `supabase/migrations/` são criadas com `supabase migration new <nome>` e aplicadas
  com `pnpm db:migrate` (CLI v3.6: `supabase migration up`); toda tabela em schema exposto tem RLS
  - policies testadas e grants explícitos. Tipos TS gerados via `pnpm db:types` em
    `src/app/core/supabase/database.types.ts` quando o schema existir. Guia da CLI v3.6:
    `.agents/skills/supabase/references/cli-v3.6-guidance.md`.
- **Supabase hospedado (`bafotkzlvrdojmckdlyq`)**: continua **pendente** de login/OAuth e
  aprovação explícita do usuário; não rode CLI/SQL remoto (`--remote=...`), `db push` nem
  migrations no hospedado sem OK explícito. MCP `supabase-local` é local; `apply_migration`/
  `execute_sql` por MCP exigem aprovação (`ask`).

## Regras obrigatórias

1. **Migrations versionadas e imutáveis:** toda mudança estrutural entra em nova migration
   (`server/migrations/NNN.sql`, incrementando `migrations.version`); nunca edite uma migration já
   aplicada em ambiente compartilhado. Migrations devem ser reproduzíveis, revisáveis e ter
   estratégia de rollback/correção progressiva documentada.
2. **Integridade no schema:** PKs estáveis (UUID), FKs, unique/check constraints, `NOT NULL` onde
   couber, integridade referencial. Não desabilite constraints para contornar inconsistência.
3. **Tipos:** dinheiro em inteiro de centavos (nunca float/double); taxas em `numeric` exato ou
   string decimal validada; instantes em `timestamptz` (UTC); datas civis em `date`; timezone
   explícito em recorrências/eventos; nomes snake_case; tabelas/colunas em inglês.
4. **RLS sempre:** toda tabela exposta com dados privados tem RLS habilitado e policies testadas.
   `SECURITY DEFINER` exige revisão específica de `search_path`, permissões e validação de
   identidade. Nunca usar service role/BYPASSRLS como atalho. Usuário sem autorização, de outro
   grupo, convidado, admin, membro comum, participante removido e convite revogado são cenários de
   teste obrigatórios.
5. **SQL seguro:** queries parametrizadas (`$1, $2...`), nunca concatenar input não confiável; JSONB
   validado pelo servidor (a API valida o snapshot; RLS filtra linhas).
6. **Transações e concorrência:** operações que alteram múltiplas entidades/versões são atômicas;
   escritas concorrentes usam versão otimista (409) e idempotência por operação.
7. **Performance:** índices baseados em padrões reais (ex.: GIN em `people` para membership); evitar
   N+1, consultas sem limite em históricos extensos, materialização de saldos redundante sem
   consistência; medir plano antes de indexar. O snapshot JSONB cresce com o grupo — normalização é
   evolução planejada para escala pública.
8. **Dados sensíveis:** sessões só como hash; convites só como hash; credenciais nunca em logs;
   backups contêm dados pessoais e devem ser protegidos.

## Verificação

```bash
pnpm test:api   # cria bancos descartáveis, testa RLS, migração, concorrência, reabertura
```

Adicione em `server/api.test.ts` testes negativos de RLS/autorização para qualquer mudança de
policy/schema. Para Supabase (quando aprovado): `supabase/schemas` + migrations versionadas,
`supabase db diff/push --dry-run` revisado e aprovado pelo usuário antes de aplicar no hospedado.

Critérios de aceitação: migration reproduzível testada; RLS demonstrada por teste; constraints e
índices justificados; nenhuma operação remota sem autorização.
