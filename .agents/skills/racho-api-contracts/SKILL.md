---
name: Rachô API Contracts
description: API contract rules for Rachô — HTTP semantics, Zod validation, error shape, idempotency, concurrency, limits, pagination and DTO boundaries. Use when adding or changing endpoints, RPCs, request/response schemas or client API calls.
---

# Rachô API Contracts

A API é a fronteira de confiança: o cliente nunca é autoridade sobre autorização, autoria, ids,
versão ou cálculo financeiro. Contratos explícitos e validados em runtime (Zod) evitam mass
assignment e divergência entre agentes. Leia `docs/API_CONTRACTS.md` e `server/validation.ts`.

## Contrato atual (API local Node + PGlite em `server/api.ts`)

- `Content-Type: application/json` obrigatório em escritas; corpo ≤ 2 MB; JSON inválido → 400.
- Sucesso: JSON direto (sem envelope); erro: `{ "error": "<mensagem pt-BR segura>" }` com status
  adequado. Stack traces, SQL, tokens, detalhes de outros grupos e causas internas nunca aparecem.
  (RFC 9457 Problem Details está avaliado como evolução; se adotar, faça migração versionada de
  contrato + testes + documentação — não misture com outros endpoints.)
- Rotas: `POST /api/account` (login/senha), `POST /api/session` (convidado anônimo),
  `POST /api/login`, `PUT /api/account` (vincular login ao convidado; troca sessão),
  `DELETE /api/session` (logout), `POST /api/join` (consumir convite), `GET /api/groups`,
  `PUT /api/groups/:id` (snapshot + `baseVersion` + `operationId`), `POST|DELETE
/api/groups/:id/invite`, `GET /api/groups/:id/history`.
- Status usados: 200, 400 (Zod/validação), 401 (sessão), 403 (autorização/autoria), 404 (inexistente
  ou invisível por RLS), 409 (versão/conflito/idempotência divergente/duplicado), 413 (corpo/grupo
  grande), 415 (content-type), 429 (rate limit), 500 (genérico sem vazamento).
- `PUT /api/groups/:id`: `writeSchema` (Zod strict) → replay idempotente por
  `(user_id, operation_id)` + hash do corpo (mesma operação + mesmo corpo devolve revisão original;
  corpo diferente → 409) → confere `baseVersion` (409 se divergente) → `checkChanges` (autoria,
  rateio via domínio, acertos) → grava snapshot + revisão na mesma transação.
- Limites: 500 pessoas, 10 mil despesas, 10 mil acertos, valores em centavos ≤ 999999999999, UUIDs
  minúsculos; parâmetros e ids validados com `z.uuid()`/regex restritiva.
- Autenticação: `Authorization: Bearer <token>` (base64url 43 chars), digest SHA-256 no banco.

## Regras ao criar/alterar endpoint

1. Método HTTP semanticamente correto; rota no padrão `/api/...`; nenhum endpoint devolve dados de
   grupos que o ator não participa (RLS + checagem explícita).
2. Schema Zod estrito para entrada (sem campos extras) e, quando útil, para saída; reutilize
   `writeSchema`/contratos de domínio; nunca confie em validação do frontend.
3. Autorização server-side com testes negativos (ator errado, outro grupo, convite inválido,
   replay, conflito). Não exponha existência de recursos alheios (404 quando invisível).
4. Escritas que alteram múltiplas entidades/versões são atômicas em transação; idempotência
   explícita quando o cliente pode repetir (sync offline); concorrência otimista com versão.
5. Limites explícitos (tamanho, paginação, rate limit) e mensagens de erro em pt-BR que ajudem o
   usuário sem vazar detalhes internos.
6. Novos campos modificáveis são definidos explicitamente; campos derivados/controlados pelo
   servidor (`id`, `authorId`, `version`, datas de servidor) nunca aceitos sem checagem.
7. Para RPCs/Postgres/Supabase futuros: contratos versionados em migrations, `SECURITY DEFINER` só
   com revisão de `search_path`/permissões/identidade, e testes de RLS correspondentes.

## Checklist de testes

- Caso feliz + entradas inválidas (tipo, faixa, campo extra, JSON malformado, corpo grande).
- Autorização negativa e isolamento (IDOR) em `server/api.test.ts`.
- Idempotência (mesma operação/corpo), divergência (409), concorrência (duas escritas simultâneas).
- Efeitos colaterais de UI/sync cobertos por E2E quando o fluxo for de usuário.

Critérios de aceitação: contrato documentado em `docs/API_CONTRACTS.md` quando mudar; `pnpm
test:api` e `pnpm test:e2e:chromium` verdes; nenhum detalhe interno em respostas/logs.
