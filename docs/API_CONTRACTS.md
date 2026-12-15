# Contratos de API — Rachô

API local em `server/api.ts` (Node 24 HTTP nativo, `127.0.0.1:8787`), validação em
`server/validation.ts` (Zod 4 + domínio). Guia operacional: skill `racho-api-contracts`. Em
produção o alvo é PostgreSQL/Supabase + Worker/API dedicada (ver `docs/DEPLOYMENT.md`); estes
contratos são a referência de comportamento a preservar.

## Convenções gerais

- Base: `/api`. Escritas exigem `Content-Type: application/json`; corpo máximo **2 MB** (413).
- Sucesso: `200` com JSON do recurso (sem envelope). Erro: `{ "error": "<mensagem pt-BR>" }` com
  status adequado — sem stack, SQL, tokens, detalhes de outros grupos ou causas internas.
- Status: `400` validação/Zod/JSON inválido, `401` sessão ausente/inválida, `403` autorização,
  `404` inexistente/invisível (RLS), `409` conflito/versão/idempotência/duplicado, `413` tamanho,
  `415` content-type, `429` rate limit, `500` erro genérico (log só com código).
- Autenticação: `Authorization: Bearer <token>` (base64url 43 chars). Sessões expiram em 30 dias.
- Erros de domínio/validação são convertidos para `Failure` com status; Zod → 400; unique
  violation (23505) → 409; RLS (42501) → 403.
- RFC 9457 (Problem Details) está **avaliado** para evolução; não implementado. Se adotado, fazer
  como mudança versionada de contrato com testes e atualização deste doc.
- Limites: 500 pessoas, 10 mil despesas, 10 mil acertos, valores em centavos ≤ 999999999999,
  soma bruta ≤ `Number.MAX_SAFE_INTEGER`, ids UUID minúsculos.
- Rate limit local: 600 requisições/min e 24 tentativas de `/api/account` ou `/api/login` por
  minuto por processo (proteção de desenvolvimento; não substitui limites distribuídos em produção).

## Rotas

| Método | Rota                      | Auth          | Entrada                                                                            | Resposta                          | Observações                                                                                                      |
| ------ | ------------------------- | ------------- | ---------------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/account`            | não           | `{ name, login, password }` (login 3–80 `[a-zA-Z0-9._@-]` minúsculo; senha 12–128) | `Session { token, userId, name }` | Cria conta com scrypt (N=131072,r=8,p=1)                                                                         |
| POST   | `/api/session`            | não           | `{ name }` (1–80, trim)                                                            | `Session`                         | Convidado anônimo; identidade só neste dispositivo                                                               |
| POST   | `/api/login`              | não           | `{ login, password }`                                                              | `Session`                         | 401 genérico para login/senha inválidos                                                                          |
| PUT    | `/api/account`            | bearer        | `{ login, password }`                                                              | `Session`                         | Só para usuário anônimo (`login is null`); vincula login, revoga sessões antigas e emite nova                    |
| DELETE | `/api/session`            | bearer        | —                                                                                  | `{}`                              | Logout revoga a sessão atual                                                                                     |
| POST   | `/api/join`               | bearer        | `{ token }` (43 chars)                                                             | `Group`                           | Consome convite de uso único; vincula `person.userId`; 404 inválido/expirado/usado; 409 vaga/sessão incompatível |
| GET    | `/api/groups`             | bearer        | —                                                                                  | `Group[]`                         | Apenas grupos visíveis por RLS (membership)                                                                      |
| PUT    | `/api/groups/:id`         | bearer        | `{ group, baseVersion, operationId }`                                              | `Group`                           | Snapshot completo; regras abaixo                                                                                 |
| GET    | `/api/groups/:id/history` | bearer        | —                                                                                  | `{ date, userId, group }[]`       | Revisões completas em ordem decrescente; membros apenas                                                          |
| POST   | `/api/groups/:id/invite`  | bearer (dono) | `{ personId }`                                                                     | `{ token }`                       | Cria convite para vaga sem `userId`; substitui convite anterior; expira em 7 dias; só hash no banco              |
| DELETE | `/api/groups/:id/invite`  | bearer (dono) | —                                                                                  | `{}`                              | Revoga todos os convites do grupo                                                                                |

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

- RLS + `racho_member` são aplicados na mesma transação após autenticação; detalhes em
  `docs/DATABASE_STANDARDS.md` e `docs/THREAT_MODEL.md`.
- Nunca aceitar campos derivados/controlados pelo servidor sem checagem (`id`, `authorId`,
  `version`, `ownerId`, `userId`).
- Testes de contrato: `server/api.test.ts` (isolamento, RLS, idempotência, 409, convites, acertos,
  validação, reabertura) e `tests/*.spec.ts` (cliente/sync).
- Paginação/ordenação/filtros não existem hoje (snapshot único); ao introduzir endpoints de lista
  (ex.: Supabase/PostgREST ou RPCs), definir paginação, ordenação, limites e testes.
- RPCs/Edge Functions futuras: contratos versionados em migrations, validação Zod, `SECURITY
DEFINER` revisado, testes de RLS.
