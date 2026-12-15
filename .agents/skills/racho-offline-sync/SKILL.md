---
name: Rachô Offline Sync
description: Offline-first rules for Rachô — Dexie/IndexedDB cache, persistent operation queue, optimistic updates, idempotency, versioning, reconciliation, retries, conflicts and realtime plans. Use when touching src/app/core/state/store.ts, sync, cache or offline flows.
---

# Rachô Offline Sync

O Rachô precisa funcionar sem internet sem jamais duplicar despesas ou sobrescrever mudanças
concorrentes em silêncio. Leia `docs/OFFLINE_SYNC.md` antes de alterar sincronização.

## Invariantes

1. Reenvio de operação nunca duplica despesa/acerto (idempotência por `operationId` no servidor).
2. Alterações financeiras concorrentes no mesmo registro jamais são sobrescritas silenciosamente:
   conflito real para, mostra erro e oferece decisão explícita.
3. Operações locais pendentes permanecem recuperáveis e visíveis (“n na fila”, “Offline”,
   “Sincronizando”, “Em dia”).
4. Dados locais são isolados por identidade: banco `racho-<userId>`; logout apaga o banco Dexie e a
   sessão.
5. Após sincronizar, os saldos são derivados do estado reconciliado e continuam consistentes
   (ledger/saldos no domínio).

## Como funciona hoje (mapa)

- `src/app/core/state/store.ts`: `Cache` (Dexie) com tabelas `groups` (snapshot por id) e `queue` (`++seq`,
  `id`, `base`, `group`, `operationId`). `Store.save()` grava grupo + job numa transação Dexie e
  chama `sync()`. `sync()` envia `PUT /api/groups/:id` com `baseVersion` e `operationId`; em 409
  busca o remoto e aplica `reconcile(base, local, remote)`. Erros de rede/5xx viram `offline` com
  backoff exponencial (2 s → 60 s); erros de negócio marcam `failedId` para descarte manual.
- `reconcile(base, local, remote)`: faz merge por registro (`id`) de despesas e acertos; metadados
  divergentes geram erro; o mesmo id alterado nos dois lados gera erro de conflito.
- Gatilhos de sync: `online`, `focus`, polling de 7 s quando a aba está visível, botão de sync e
  após salvar. Não existe background sync garantido; não prometa execução com app fechado.
- Servidor: `server/api.ts` (`save`, replay por `revision(user_id, operation_id)`, 409 por versão);
  RLS + `checkChanges`.
- Service worker (`ngsw-config.json`): cacheia apenas assets; **não** cacheia `/api`. Dados offline
  vêm do Dexie.

## Regras ao alterar

- Não remova nem enfraqueça `reconcile`, a checagem de `baseVersion`/409 ou a idempotência.
- Mudou o modelo de `Group`/`Expense`/`Settlement`? Ajuste schema/validação do servidor e considere
  migração de cache Dexie (`this.version(n).stores(...).upgrade(...)`) e limpeza de fila antiga.
- Não use `localStorage` para dados financeiros; somente Dexie (cache) e `localStorage` para
  sessão/tema/favoritos.
- Não faça cache de API no service worker para “resolver offline”; isso esconde dados velhos.
- Realtime (Supabase) é plano futuro; hoje é polling. Se introduzir, mantenha a fila e o reconcile
  como fonte de verdade offline.
- Logout com fila pendente ou sync em andamento deve ser bloqueado (comportamento atual: erro
  “Espere a sincronização antes de sair.”).
- Testes de multi-dispositivo/interrupção são obrigatórios: `tests/sync.spec.ts` cobre offline,
  convite, conflito, descarte e convergência. Adicione cenários ao spec em vez de criar mocks.

## Procedimento de verificação

1. `pnpm run test:e2e:chromium` (o teste de sync usa dois contextos de browser + `setOffline`).
2. Para mudanças de schema local, teste abrir o app com cache antigo ou adicione upgrade Dexie.
3. Verifique UI: indicador de sync, aviso de erro com “Descartar alterações locais do grupo” e
   “Tentar novamente”.
4. `pnpm run typecheck` e `pnpm run validate`.

Critérios de aceitação: nenhuma duplicação em retry; conflito real exige ação; dados locais somem no
logout; saldos idênticos nos dois dispositivos ao final; testes E2E de sync verdes.
