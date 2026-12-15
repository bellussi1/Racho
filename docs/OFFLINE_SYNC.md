# Offline-first e sincronização

Estado: **implementado e coberto por E2E** (`tests/sync.spec.ts`). Realtime e background sync não
existem; são evolução futura. Código principal: `src/app/core/state/store.ts`, `server/api.ts`,
`server/validation.ts`, `tests/sync.spec.ts`.

## Modelo

- **Fonte de verdade:** banco PostgreSQL (PGlite local) — `groups.data` (snapshot JSONB) +
  `revisions` imutáveis. `groups.version` incrementa a cada escrita.
- **Cache local:** Dexie/IndexedDB por identidade (`racho-<userId>`), tabelas:
  - `groups` (chave `id`) — último snapshot conhecido;
  - `queue` (`++seq`, `id`, `base`, `group`, `operationId`) — fila persistente de operações.
- **Identidade:** trocar de usuário/sair fecha e apaga o banco local (`Store.logout()`); logout é
  bloqueado se houver fila pendente ou sync em andamento, mas funciona offline/servidor
  indisponível quando a fila está vazia (limpa a sessão local; o token expira no servidor).
- **Service worker:** `ngsw-config.json` cacheia apenas assets estáticos; `/api` nunca é cacheado no
  SW. O offline de dados é responsabilidade do Dexie. O pós-build `scripts/optimize-sw.mjs` usa o
  `stats.json` do Angular para manter no precache inicial o app shell e todas as features essenciais
  (dashboard, grupos, atividade, perfil, modais, relatórios, import/export, QR/Pix, `theme-init.js`)
  — 34 URLs; apenas calculadoras/conteúdo públicos (7 chunks, 82,2 kB) ficam em `lazy-code` sob
  demanda. O script também ajusta `ngsw.index` para `/index.html` (evita tela em branco no reload
  offline). `pnpm test:pwa` valida instalação/ativação do SW, reload offline de `/groups/:id` com
  despesa/modal, rotas/voltar/deep-link e cache lazy público sob demanda.

## Fluxo de escrita e sincronização

1. UI altera um snapshot de grupo e chama `Store.save(group, base)`.
2. `save()` abre transação Dexie RW em `groups`+`queue`: se o cache já mudou em relação a `base`,
   aplica `reconcile(base, group, current)`; grava o job com `operationId` novo e o grupo otimista;
   dispara `sync(true)`.
3. `sync()` (exclusivo via `busy`) busca `GET /api/groups` e envia cada job em ordem com
   `PUT /api/groups/:id { group, baseVersion, operationId }`.
4. Servidor (`server/api.ts`):
   - valida com `writeSchema` + `checkChanges` (autoria, rateio, acertos, limites);
   - replay idempotente: mesmo `(user_id, operation_id)` + mesmo hash de corpo devolve a revisão
     original; corpo diferente → 409;
   - `baseVersion` divergente → 409;
   - grava snapshot + revisão na mesma transação; devolve o grupo com `version` incrementada.
5. Em 200: job removido; se não houver mais jobs do grupo, cache atualizado com o remoto.
6. Em 409: cliente busca o remoto e aplica `reconcile(job.base, job.group, current)`:
   - despesas e acertos são mesclados por `id` (registro alterado só de um lado prevalece);
   - metadados do grupo (nome, tipo, pessoas, orçamento…) divergentes → erro explícito;
   - o mesmo registro alterado nos dois lados → erro “O mesmo registro mudou em outro dispositivo.”
   - se o merge for igual ao remoto, salva; senão reenvia com novo `base` e `operationId`.
   - erro de negócio (não rede/5xx) marca `failedId` e mostra aviso com “Descartar alterações
     locais do grupo” e “Tentar novamente”.
7. Erros de rede/5xx/timeout → `offline` com backoff exponencial (2 s → 60 s, teto).

Gatilhos de sync: evento `online`, foco da janela (`focus`), polling de 7 s quando a aba está
visível e após `save()`, além do botão manual de sincronização. Indicador de estado: “Em dia”,
“Offline”, “Sincronizando”, “n na fila”.

## Invariantes

1. Reenvio nunca duplica operação (idempotência no servidor + fila local).
2. Conflito real no mesmo registro nunca é sobrescrito silenciosamente.
3. Operações locais pendentes são persistidas, visíveis e recuperáveis após reload/interrupção.
4. Dados locais são isolados por identidade e removidos no logout.
5. Após convergir, saldos derivados por `balances()` são iguais nos dois dispositivos e a soma é
   zero (o domínio permanece a única fonte de cálculo).

## Cenário E2E obrigatório (`tests/sync.spec.ts`)

Dispositivo A entra offline e registra despesa; dispositivo B registra outra despesa e sincroniza;
A volta online e ambos convergem com os mesmos saldos. Em seguida A e B editam a mesma despesa
offline; B sincroniza; A recebe erro de conflito e descarta a alteração local; A converge para a
versão remota. O mesmo teste cobre convite individual (link/QR), isolamento de grupo por terceiro
e uso único do convite.

## Limitações conhecidas e evolução

- Sync é pull completo (`GET /api/groups`) — sem paginação incremental nem Realtime/WebSocket;
  escala para grupos pequenos/médios dentro dos limites atuais (2 MB, 10 mil despesas/acertos).
- Sem background sync garantido com app fechado; não prometer esse comportamento.
- Cache Dexie tem versão 1; mudanças futuras de modelo exigem `this.version(n).stores(...).upgrade`
  e tratamento de fila antiga.
- Supabase Realtime, quando adotado, deve manter Dexie + fila + reconcile como fonte offline, não
  substituí-los.

## Como estender com segurança

- Mudou o formato de `Group`/`Expense`/`Settlement`? Atualize `server/validation.ts`
  (`writeSchema`/`checkChanges`), `server/api.test.ts` e considere migração de cache/fila.
- Não enfraqueça `reconcile`, `baseVersion`/409 ou idempotência; adicione casos ao
  `tests/sync.spec.ts` em vez de mocks.
- Rode `pnpm test:e2e:chromium` (sobe API + dev server via `webServer`), `pnpm typecheck`, `pnpm lint`.
