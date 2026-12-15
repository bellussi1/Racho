# Contratos de API — Rachô

API compartilhada em `server/core.ts` (Web Request/Response), validação em `server/validation.ts`
(Zod 4 + domínio). Em produção roda em `server/worker.ts` no Cloudflare Worker `racho` + D1
(`server/db.ts`); local/testes rodam em `server/api.ts` (Node 24 + `node:sqlite`). Guia operacional:
skill `racho-api-contracts`. Estes contratos valem para local e produção.

## Convenções gerais

- Base: `/api`. Escritas exigem `Content-Type: application/json`; corpo máximo **2 MB** (413).
- Sucesso: `200` com JSON do recurso (sem envelope). Erro: `{ "error": "<mensagem pt-BR>" }` com
  status adequado — sem stack, SQL, tokens, detalhes de outros grupos ou causas internas.
- Status: `400` validação/Zod/JSON inválido, `401` sessão ausente/inválida, `403` autorização,
  `404` inexistente/invisível (RLS), `409` conflito/versão/idempotência/duplicado, `413` tamanho,
  `415` content-type, `429` rate limit, `500` erro genérico (log só com código).
- Autenticação: sessão visitante (`POST /api/session`) ou conta Google via OAuth direto; as rotas
  privadas usam `Authorization: Bearer <token>` (base64url 43 chars), sessões expiram em 30 dias.
  Não existe login/senha (`/api/account` e `/api/login` retornam 404).
- Erros de domínio/validação são convertidos para `Failure` com status; Zod → 400; constraint
  SQLite/D1 → 409; acesso a grupo de não participante → 404/403 conforme a rota.
- RFC 9457 (Problem Details) está **avaliado** para evolução; não implementado. Se adotado, fazer
  como mudança versionada de contrato com testes e atualização deste doc.
- Limites: 500 pessoas, 10 mil despesas, 10 mil acertos, valores em centavos ≤ 999999999999,
  soma bruta ≤ `Number.MAX_SAFE_INTEGER`, ids UUID minúsculos.
- Rate limit em D1 por IP: 600 requisições/min e 60 requisições/min em rotas de autenticação
  (`session`, `auth/*`, `POST/PUT/DELETE` em geral). Retorna 429.

## Rotas

| Método | Rota                        | Auth            | Entrada                               | Resposta                                                  | Observações                                                                                                      |
| ------ | --------------------------- | --------------- | ------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/auth/config`          | não             | —                                     | `{ google: boolean }`                                     | Informa se Google OAuth está configurado no ambiente                                                             |
| POST   | `/api/session`              | não             | `{ name }` (1–80, trim)               | `Session`                                                 | Visitante anônimo; `provider: "guest"`                                                                           |
| POST   | `/api/auth/google/start`    | bearer opcional | `{ returnTo? }` (caminho relativo)    | `{ url }` + cookie HttpOnly `racho_oauth_state`           | Bearer presente vincula o Google à sessão visitante; 503 se não configurado                                      |
| GET    | `/api/auth/google/callback` | cookie state    | `code`, `state` (query)               | `302` para `returnTo?auth_code=...` ou `/?auth_error=...` | Troca code no Google, consulta userinfo, cria/vincula por `google_sub`/e-mail verificado                         |
| POST   | `/api/auth/exchange`        | não             | `{ code }` (43 chars, uso único, 90s) | `Session` (`provider: "guest" \| "google"`)               | Emite sessão bearer de 30 dias                                                                                   |
| DELETE | `/api/session`              | bearer          | —                                     | `{}`                                                      | Logout revoga a sessão atual                                                                                     |
| POST   | `/api/join`                 | bearer          | `{ token }` (43 chars)                | `Group`                                                   | Consome convite de uso único; vincula `person.userId`; 404 inválido/expirado/usado; 409 vaga/sessão incompatível |
| GET    | `/api/groups`               | bearer          | —                                     | `Group[]`                                                 | Apenas grupos em que o usuário é dono ou participante vinculado                                                  |
| PUT    | `/api/groups/:id`           | bearer          | `{ group, baseVersion, operationId }` | `Group`                                                   | Snapshot completo; regras abaixo                                                                                 |
| GET    | `/api/groups/:id/history`   | bearer          | —                                     | `{ date, userId, group }[]`                               | Revisões completas em ordem decrescente; membros apenas                                                          |
| POST   | `/api/groups/:id/invite`    | bearer (dono)   | `{ personId }`                        | `{ token }`                                               | Cria convite para vaga sem `userId`; substitui convite anterior; expira em 7 dias; só hash no banco              |
| DELETE | `/api/groups/:id/invite`    | bearer (dono)   | —                                     | `{}`                                                      | Revoga todos os convites do grupo                                                                                |

## `PUT /api/groups/:id` — regras detalhadas

1. `writeSchema` (Zod strict) valida `id`, `name`, `type`, `version`, `ownerId`, `budget`,
   `archived`, `description`, `people` (1–500), `expenses` (≤10 mil), `settlements` (≤10 mil),
   campos opcionais de despesa (`notes`, `method`, `weights`, `items`, `discount`, `extra`), datas
   ISO e valores inteiros em centavos. Campos extras são rejeitados.
2. Idempotência: busca revisão por `(user_id = actor, operation_id)`. Se existir: mesmo hash do
   corpo → devolve a revisão original; hash diferente → 409.
3. Concorrência: `baseVersion` deve ser igual à versão atual (ou 0 para criação). Divergente → 409.
   Criação (`version 1`) insere o grupo com `owner_id = actor`; atualização faz
   `update ... where id=$1 and version=$2-1`.
4. `checkChanges(previous, group, actor)`:
   - dono obrigatório igual ao anterior; não-dono não altera metadados (nome, tipo, pessoas,
     orçamento, descrição, etc.); participantes existentes/`userId` imutáveis; despesa existente
     mantém `authorId` e só autor ou dono edita/anula; acertos existentes não podem ser removidos.
   - Criação: `ownerId === actor`, exatamente um participante com `userId === actor`, demais sem
     `userId` ou com o próprio ator.
   - Despesas: `authorId` de nova despesa = ator; `validateExpense` (pagamentos e shares fecham,
     participantes do grupo); recalcula `split` para `weights`/`method` (percentual soma 10.000;
     `equal` pesos 0/1) e `restaurant` para `items`/taxas; recusa divergência.
   - Acertos: ids não colidem com despesas; `from ≠ to`, ambos participantes; novo acerto nasce
     `pending` e representado pelo pagador (`(person.userId ?? ownerId) === actor`); transições
     permitidas: `pending → confirmed|disputed` pelo recebedor; `confirmed → reversed` pelo pagador.
     Representação: participante vinculado representa a si mesmo; dono representa sem-conta.
   - Soma bruta (despesas + acertos) ≤ `Number.MAX_SAFE_INTEGER`.
5. Grava snapshot + revisão (`group_id, version, data, user_id, operation_id, request_hash`) na
   mesma transação; devolve o grupo com `version` incrementada.

## Segurança e evolução

- D1/SQLite não tem RLS: a autorização por participante é verificada em `server/core.ts` antes de
  ler/alterar grupos, histórico e convites; snapshots/revisões são gravados em batch transacional;
  detalhes em `docs/DATABASE_STANDARDS.md` e `docs/THREAT_MODEL.md`.
- Nunca aceitar campos derivados/controlados pelo servidor sem checagem (`id`, `authorId`,
  `version`, `ownerId`, `userId`).
- Testes de contrato: `server/api.test.ts` (isolamento, autorização, idempotência, 409, convites,
  acertos, OAuth Google mockado, reabertura) e `tests/*.spec.ts` (cliente/sync).
- Paginação/ordenação/filtros não existem hoje (snapshot único); ao introduzir endpoints de lista
  (ex.: Supabase/PostgREST ou RPCs), definir paginação, ordenação, limites e testes.
- RPCs/Edge Functions futuras: contratos versionados em migrations, validação Zod, `SECURITY
DEFINER` revisado, testes de RLS.
