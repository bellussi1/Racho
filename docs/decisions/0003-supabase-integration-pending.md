# 0003 — Integração Supabase (projeto Racho) — proposta aguardando aprovação

- **Status:** Proposta (aguardando go-ahead do usuário; nenhum arquivo/CLI/SQL remoto foi executado)
- **Data:** 2026-12-15
- **Relacionadas:** `docs/DEPLOYMENT.md` §5, `docs/DATABASE_STANDARDS.md`,
  `docs/MCP_SETUP.md`, `opencode.json` (MCP `supabase`).

## Contexto

O usuário forneceu os dados públicos do projeto Supabase **Racho**:
`project_ref=bafotkzlvrdojmckdlyq`, URL `https://bafotkzlvrdojmckdlyq.supabase.co`, publishable key
`sb_publishable_...` (não é segredo), JWKS URL e connection strings (senha do banco NÃO fornecida).
Pediu plano antes de qualquer alteração e ainda não respondeu às confirmações (local-first x
direto; escopo inicial banco+auth; integração incremental x migração total).

Estado do ambiente: `supabase/` não existe, `@supabase/supabase-js` não instalado, não há
`.env`/`.env.local`, Docker CLI presente mas daemon parado. MCP `supabase` configurado e com
transporte conectado, porém `needs authentication` (OAuth pendente).

## Decisão proposta

1. Aguardar OK do usuário e respostas (local/Docker x direto; escopo; incremental).
2. Instalar CLI `supabase` como devDependency, `supabase init`; instalar plugin/MCP conforme
   instruções do usuário; usuário faz `supabase login` no próprio terminal e adiciona
   `SUPABASE_DB_PASSWORD`/secret key em `.env.local` (nunca no chat); agente não lê `.env.local`.
3. Conexão incremental do app Angular ao Supabase (cliente `@supabase/supabase-js` + bridge de
   env pública para o cliente; secret key só no servidor), sem big-bang na API local PGlite.
4. Schema/migrations versionadas em `supabase/schemas`/`migrations`; RLS testada; nenhuma mudança
   no hospedado sem dry-run + explicação + OK explícito.
5. Validação de conexão: se banco vazio, tabela `todos` mínima com RLS de leitura + leitura no app;
   se já houver tabelas, apenas leitura.

## Consequências

- Nada muda no produto até aprovação; o MCP já está pronto para login manual.
- Ao aprovar, atualizar este ADR para Aceita, `docs/IMPLEMENTATION_STATUS.md`, `docs/MCP_SETUP.md`
  e `docs/DEPLOYMENT.md`.
