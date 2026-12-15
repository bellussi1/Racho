# 0007 - App 100% local, sem login, no armazenamento do navegador

- **Status:** Aceita e implementada
- **Data:** 2026-12-15
- **Decisores:** Enzo Bellussi + agente (orquestrador)
- **Relacionadas:** substitui o uso de [0005](./0005-auth-guest-or-google.md) e
  [0006](./0006-cloudflare-d1-worker-google-auth.md) pelo app; `src/app/core/state/store.ts`,
  `src/app/core/state/backup.ts`, `src/app/features/profile/profile-page.component.*`,
  `docs/OFFLINE_SYNC.md`, `tests/sync.spec.ts`.

## Contexto

O produto será usado apenas pelo autor e por amigos, sem custo e sem necessidade de contas. O
login visitante/Google e o banco D1 exigiam configuração externa (OAuth Client, secrets, migração
e manutenção de API) e não eram necessários para esse uso. O usuário pediu explicitamente:
funcionalidades 100% gratuitas, sem autenticação e com dados no armazenamento do navegador.

## Decisão

1. **Sem autenticação:** o app abre direto com um perfil local (`localStorage` `racho-profile`),
   editável em Perfil. Foram removidos login visitante, Google OAuth, convites e “sair da conta”.
   Visitantes antigos com `localStorage.session` são migrados automaticamente para o perfil local.
2. **Dados somente no navegador:** Dexie/IndexedDB `racho-local` com tabelas `groups` e `revisions`
   (histórico versionado local). Toda escrita é imediata e transacional; não há fila nem chamadas
   `/api/*` no app. O service worker continua cacheando apenas assets.
3. **Compartilhamento entre amigos por backup JSON:** Perfil permite exportar todos os grupos
   (`racho.json`) e importar backup JSON validado em runtime; a tela “Importar e exportar” do grupo
   também baixa JSON/CSV/PDF. Na importação, o grupo passa a pertencer ao perfil local (dono,
   pessoa “você” e autor das despesas antigas), evitando colisão de id com cópia “(importado)”.
4. **Convites substituídos:** links/QR/WhatsApp de convite e a sincronização multiusuário foram
   removidos da UI. “Apagar dados deste dispositivo” remove grupos, histórico, perfil e favoritos
   após confirmação.
5. **Backend legado dormente:** `server/`, D1 e Supabase permanecem no repositório apenas como
   histórico/trabalho anterior; o frontend publicado não depende deles. Novos recursos devem
   seguir o modo local até nova decisão.

## Consequências

- Positivas: custo zero sem segredos/serviços externos, app estático funciona offline, dados
  privados ao navegador, mais simples de manter.
- Trade-offs: sem colaboração em tempo real nem sincronização automática entre aparelhos; trocar
  de navegador/aparelho exige exportar/importar backup; limpar dados do navegador apaga tudo se não
  houver backup; não há autenticação/autorização multiusuário (o app é para uso pessoal/amigos).
- Segurança: não há token nem sessão remota; os dados locais não têm criptografia própria e
  dependem da proteção do dispositivo/navegador.

## Evidências

- `src/app/core/state/store.ts`, `backup.ts`, `workspace.service.ts`, `app-shell`, `profile`.
- `pnpm validate` (Vitest inclui `backup.spec.ts`), `pnpm test:e2e:chromium` (fluxos, backup JSON,
  offline, a11y), `pnpm build`, `pnpm test:pwa` verdes.
