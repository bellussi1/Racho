# Dados locais, offline e backup JSON

Estado: **modo 100% local implementado e coberto por E2E** (`tests/sync.spec.ts`, ADR 0007).
Não há autenticação, servidor, fila remota nem sincronização automática entre dispositivos.
Código principal: `src/app/core/state/store.ts`, `src/app/core/state/backup.ts`,
`src/app/features/profile/profile-page.component.ts`, `tests/sync.spec.ts`.

## Modelo

- **Fonte de verdade:** IndexedDB do navegador, banco Dexie `racho-local`:
  - `groups` (chave `id`) — snapshot atual de cada grupo;
  - `revisions` (`++seq`, índice `groupId, version`) — histórico local de versões com autor/data.
- **Perfil local:** `localStorage` chave `racho-profile` (`userId`, `name`), criado ao clicar em
  “Começar grátis”/“Abrir app” ou ao acessar uma rota do app. É editável em Perfil (renomear também
  atualiza a pessoa vinculada ao usuário local nos grupos). Sessões antigas (`localStorage.session`)
  e o banco legado `racho-<userId>` são migrados automaticamente na primeira abertura.
- **Sem rede:** o app não chama `/api/*`; funciona offline depois de carregado (e instalado como
  PWA). O service worker (`ngsw-config.json`) cacheia apenas assets estáticos; dados vêm do Dexie.
- **Service worker:** `scripts/optimize-sw.mjs` mantém no precache inicial o app shell e as
  features essenciais; calculadoras/conteúdo público ficam em `lazy-code` sob demanda. O reload
  offline de rota essencial é validado em `pnpm test:pwa`.

## Escrita local

1. A UI chama `Store.save(group, base)`.
2. `save()` abre transação Dexie RW em `groups` + `revisions`: se o cache local já mudou em relação
   a `base`, aplica `reconcile(base, group, current)` (proteção contra edição concorrente em outra
   aba/estado antigo); incrementa `version`; grava o snapshot e uma revisão com data/hora e userId.
3. A UI só fecha o diálogo após a transação concluir; erro de transação vira alerta no diálogo.
4. `Store.history(groupId)` lê as revisões locais para o diálogo “Histórico”.
5. `Store.clear()` (“Apagar dados deste dispositivo”) fecha/apaga o banco Dexie e remove perfil,
   favoritos, último grupo, cálculo e handoff; depois recarrega a página inicial.

## Compartilhar / levar para outro aparelho (backup JSON)

- **Exportar:** Perfil → “Exportar backup JSON” baixa `racho.json` com a lista de grupos; no grupo,
  “Importar e exportar” baixa JSON/CSV ou imprime PDF.
- **Importar:** Perfil → “Importar backup JSON” aceita lista de grupos, grupo único ou
  `{ groups: [...] }`, valida o formato em runtime (`backup.ts`) e rejeita arquivos inválidos com
  mensagem clara (limite de 5 MB e 500 grupos).
- **Propriedade:** ao importar, o grupo passa a pertencer ao perfil local (dono = userId local; a
  pessoa “você”/dono antigo recebe o userId local; despesas do dono antigo passam a ter `authorId`
  local), então continua editável/gerenciável.
- **Colisão de id:** se já existe grupo igual, conta como ignorado; se existe com o mesmo id e
  conteúdo/versão diferente, o backup entra como cópia “(importado)” com novo id, sem sobrescrever.

## Invariantes

1. Toda despesa/acerto salvo está persistido no IndexedDB antes de a UI confirmar.
2. Versões incrementam monotonicamente e cada escrita gera revisão local; o cálculo financeiro
   continua vindo do domínio puro (saldos e soma zero).
3. Não existe escrita silenciosa de rede; nada sai do dispositivo sem ação explícita de exportar ou
   copiar Pix.
4. “Apagar dados deste dispositivo” remove grupos, histórico, perfil e favoritos, sem retorno.

## Cenário E2E obrigatório (`tests/sync.spec.ts`)

- Cria grupo e despesa; recarrega e confirma persistência no IndexedDB.
- Carrega o editor, fica offline, adiciona despesa e confirma saldo.
- Exporta backup JSON em Perfil; outro navegador começa vazio, importa o arquivo, vê o grupo com as
  mesmas despesas/saldos e consegue gerenciar o grupo importado.
- “Apagar dados do dispositivo” remove o grupo e volta para a landing; novo acesso começa vazio.

## Limitações e evolução

- Não há sincronização automática entre dispositivos, colaboração em tempo real nem convites.
- Sem background sync; não há servidor para sincronizar com o app fechado.
- Mudanças futuras no modelo `Group` devem considerar `this.version(n).stores(...).upgrade` no
  Dexie e atualização do validador de backup (`backup.ts`).
- O backend legado em `server/` não participa deste fluxo.
