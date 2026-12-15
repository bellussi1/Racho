# Active Context - Rachô

Última atualização: **2026-12-15** (modo 100% local implementado: sem login, dados no IndexedDB do
navegador, backup/importação JSON; ADR 0007).

## Estado atual

- **Modo local (ADR 0007):** o app abre direto com perfil local (`localStorage` `racho-profile`),
  sem visitante/Google/convites/sync. Dados em Dexie `racho-local` (`groups` + `revisions` locais).
  Escritas são transacionais e imediatas; sem chamadas `/api/*`.
- **Compartilhamento:** Perfil → Exportar/Importar backup JSON (validação em runtime em
  `src/app/core/state/backup.ts`, adoção do grupo pelo perfil local, cópia “(importado)” em colisão);
  grupo também exporta CSV/JSON/PDF em “Importar e exportar”. “Apagar dados deste dispositivo”
  remove tudo localmente.
- **Arquitetura frontend:** `AppShellComponent` mostra landing (`WelcomeComponent`) enquanto não
  houver perfil local em `/`; ao clicar em “Começar grátis/abrir app” ou entrar em rota do app
  (`/groups`, `/groups/:id`, `/activity`, `/profile`, `?comecar`, handoff de calculadora) cria o
  perfil e mostra o shell. Rotas `/`, `/groups`, `/groups/:id`, `/activity`, `/profile` + 12 rotas
  públicas/calculadoras pré-renderizadas.
  - `core/state/store.ts`, `backup.ts`, `group-view.service.ts`, `projections.ts`, `activity.ts`,
    `debounced-query.ts`, `core/theme/`, `shared/handoff/`, `shared/utilities/qr.ts`.
  - `features/{dashboard,groups,activity,profile,workspace,expenses,settlements,import-export,reports,welcome,calculators,content}`.
- **Migração suave:** `localStorage.session` legado e banco `racho-<userId>` antigo são convertidos
  para `racho-profile`/`racho-local` na primeira abertura; token antigo é removido.
- **Backend legado (dormente):** `server/`, D1 `racho-db`, Supabase (`bafotkzlvrdojmckdlyq`) e
  Google OAuth continuam no repositório como histórico (ADRs 0003-0006, substituídos pelo app em
  0007). Não são usados, chamados nem necessários para rodar/publicar o app; `pnpm test:api` segue
  validando o backend legado.
- **Produção:** `https://racho.bellussi.dev` (Cloudflare Worker Static Assets). O deploy do novo
  modo local ainda depende de autorização explícita de deploy; código validado localmente.
- **Tema/UX/SEO/PWA:** landing, megamenu de calculadoras, view transitions, tema claro/escuro/auto,
  PWA/service worker seletivo, 13 rotas SSG com SEO/JSON-LD/sitemap/robots/llms.txt.

## Evidências recentes (2026-12-15)

| Verificação              | Resultado real                                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm validate`          | exit 0: Prettier OK, ESLint 0 warnings, typecheck OK, Vitest **47/47 (10 arquivos)**, depcruise 67 módulos/161 deps/0 violações. |
| `pnpm test:e2e:chromium` | exit 0: **21/21** (fluxos, dados locais/offline/backup JSON, calculadoras, páginas públicas e axe WCAG 2.2 AA).                  |
| `pnpm build`             | exit 0: 13 rotas SSG; inicial **532,81 kB / 147,81 kB gzip**.                                                                    |
| `pnpm test:pwa`          | exit 0: rotas/voltar/reload/deep-link + offline de grupo/despesa + chunk público lazy (`lazyBefore 0 → lazyAfter 2`).            |
| `pnpm test:api`          | exit 0: **3/3** no backend legado (não usado pelo app).                                                                          |
| Qualidade                | `check:unused`, `check:secrets` OK; contas de backup em `backup.spec.ts` (4 testes).                                             |

## Pendências / próximos passos

1. **Deploy do modo local:** publicar nova versão do Worker Static Assets após OK explícito do
   usuário (`pnpm deploy`); o backend `/api/*` pode permanecer dormente ou ser removido depois.
2. **UX:** acompanhar uso real com amigos; backup JSON é o único caminho de troca entre aparelhos.
3. **Opcional:** remover/arquivar definitivamente `server/`, D1/Supabase e scripts de API quando não
   forem mais necessários; revisar docs históricos (ADRs 0003-0006 permanecem como registro).
4. **Nativo:** Android/iOS continuam bloqueados por JDK/SDK/Xcode; CI remoto não executado.

## Ambiente e processos

- Windows 11, Node 24.13.0, pnpm 10.28.1.
- Local: `pnpm dev` sobe apenas `ng serve` em `http://localhost:4200`; sem API/banco.
- Portas 4200/4300/8787 livres ao final das verificações.

## Comandos rápidos

```powershell
pnpm.cmd validate
pnpm.cmd test:e2e:chromium
pnpm.cmd build
pnpm.cmd test:pwa
pnpm.cmd dev
pnpm.cmd deploy
```
