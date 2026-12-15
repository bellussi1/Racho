---
name: Rachô Security
description: Security rules for Rachô — authentication, authorization, RLS, invites, guest sessions, group isolation, secrets, rate limiting, privacy and negative authorization tests. Use when touching auth, permissions, database policies, invites, API routes or handling sensitive data.
---

# Rachô Security

Segurança é requisito de aceitação, não etapa final. Baseie decisões em OWASP Top 10/ASVS/API
Security Top 10 e no threat model do projeto (`docs/THREAT_MODEL.md`, `docs/SECURITY.md`). Trate
todo input externo como não confiável; valide no servidor; nunca confie só no cliente.

## Proibições absolutas

- Nunca desabilitar RLS, remover policies ou usar papel com `BYPASSRLS` para "resolver" erro.
- Nunca expor `service_role`/secret keys, tokens, senhas, chaves Pix ou dados de outros grupos em
  frontend, logs, respostas de erro, commits ou relatórios.
- Nunca permitir acesso a grupo só por conhecer UUID; toda operação passa por RLS + validação de
  participação.
- Nunca usar produção para testes autônomos nem credenciais reais em testes.
- Nunca logar corpo de requisição com dados financeiros/Pix, stacks públicas ou SQL interno.
- Nunca inserir segredo em arquivo versionado; `.env*` é ignorado (exceto `.env.example`).

## Modelo atual (API local Node + PGlite)

- Sessões bearer de 256 bits, só digest SHA-256 no banco, expiração 30 dias.
- Senhas: scrypt (N=131072, r=8, p=1, salt aleatório), 12–128 caracteres; login local sem
  verificação de e-mail (limitação conhecida).
- Convites: token aleatório de 256 bits, só hash, uso único (`delete ... returning`), expiração 7
  dias, revogáveis; vinculam a exatamente uma vaga sem `userId`; novo convite invalida o anterior.
- Transação de grupo assume papel `racho_member` (sem BYPASSRLS), configura `racho.actor`/claim e
  aplica policies; `checkChanges` valida autoria e consistência do snapshot JSONB.
- PUT idempotente por `(user_id, operation_id)` + hash do corpo; conflito de versão → 409; revisões
  imutáveis para o papel da API.
- Rate limit local: 600 req/min e 24 tentativas de conta/login por minuto (proteção de dev).
- CORS apenas para `https://localhost` e `capacitor://localhost` quando `RACHO_NATIVE=1`.
- Pix gerado no cliente; chave não é enviada nem salva.

## Checklist para mudanças sensíveis

1. Identifique ativos, ator, trust boundary e o que um usuário de outro grupo conseguiria fazer.
2. Autorização server-side em toda rota: autenticação → RLS → validação de autoria/negócio.
3. Valide entrada com Zod estrito (sem campos extras), limites de tamanho, inteiros, UUIDs.
4. Evite mass assignment: campos derivados/controlados pelo servidor (ids, autoria, versão) nunca
   vêm livres do cliente sem checagem.
5. Uploads (quando existirem): bucket privado, limite de tamanho, MIME + conteúdo real, nome gerado,
   URL temporária, sem metadados desnecessários; nada de acesso por UUID público.
6. Segredos: use `{env:VAR}`/variáveis de ambiente; nunca os leia em logs. `pnpm check:secrets`.
7. Headers/CSP: `public/_headers` (CSP, X-Frame-Options, nosniff, Referrer-Policy,
   Permissions-Policy) — ajuste `connect-src` se a API mudar de origem; valide em preview/deploy.
8. Privacidade: minimize coleta; analytics/logs sem valores individuais, chaves Pix, tokens ou
   comprovantes; session replay desabilitado/mascarado; não afirme conformidade LGPD automática.

## Testes negativos obrigatórios (proporcionais ao risco)

- Usuário de outro grupo não lista, lê histórico, salva, convida nem assume vaga (IDOR).
- Convite expirado, revogado ou já usado falha; vaga já vinculada não pode ser reivindicada.
- Participante comum não altera metadados do grupo nem despesa de outro autor; autor/dono podem.
- Acerto só é confirmado/contestado por quem representa o recebedor e revertido por quem pagou.
- Replay idempotente devolve a mesma revisão; corpo divergente na mesma operação → 409.
- Entradas malformadas/overflow/rateio inconsistente → 400/403 sem vazar detalhes internos.

Onde testar: `server/api.test.ts` (RLS, autorização, concorrência), `tests/sync.spec.ts` (convite,
isolamento, conflito), `tests/flows.spec.ts` (permissões de despesa/acerto), `tests/a11y.spec.ts`.

## Comandos

```bash
pnpm test:api
pnpm test:e2e:chromium
pnpm check:secrets
pnpm check:security        # pnpm audit --prod --audit-level high
pnpm check:security:full   # inclui devDependencies (relatório; ver DEPENDENCY_POLICY.md)
```

Critérios de aceitação: nenhum invariante de autorização quebrado; testes negativos verdes;
segredos ausentes; documentação (`docs/SECURITY.md`/`docs/THREAT_MODEL.md`) atualizada quando o
modelo de ameaça mudar.
