# Matriz de testes e verificações

> **Atualização principal — modo 100% local (ADR 0007, 2026-12-15):** o app não tem autenticação nem
> API; os dados ficam no IndexedDB do navegador e o compartilhamento é por backup JSON. Evidência
> atual: `pnpm validate` exit 0 (Vitest **47/47 em 10 arquivos**, incluindo `backup.spec.ts`;
> depcruise 67 módulos/161 deps/0 violações), `pnpm build` 13 rotas SSG (532,77 kB / 147,75 kB
> gzip), `pnpm test:e2e:chromium` verde (fluxos, dados locais/offline/backup JSON, calculadoras,
> público e axe WCAG 2.2 AA), `pnpm test:pwa` OK, `pnpm test:api` 3/3 no backend legado,
> `check:unused`/`check:secrets` OK. As seções históricas abaixo descrevem fases anteriores
> (login/D1/sync) e permanecem como registro; `tests/sync.spec.ts` agora cobre persistência local,
> offline, backup JSON entre navegadores e apagar dados.

Última atualização: **2026-12-15** (fase 2: rotas/App Shell, projeções incrementais, Store,
PWA/test:pwa), Windows 11, Node 24.13.0, pnpm 10.28.1. Valores atuais: **42 testes unitários em 9
arquivos**, dependency-cruiser 57 módulos/139 deps/0 violações, build 504,07 kB (142,25 kB gzip),
E2E Chromium 15/15 e `pnpm test:pwa` OK. O histórico das seções 6-8 registra execuções anteriores;
ver seção 9 para a evidência mais recente.

## 1. Resumo dos resultados reais

| Suíte                                        | Comando                                                                | Resultado                               | Observações                                                                                                                                                                                                                                           |
| -------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domínio + unidade (Vitest)                   | `pnpm test:unit`                                                       | **43/43 testes, 9 arquivos**            | `finance.spec.ts` (10), `expense.component.spec.ts` (8), `csv.spec.ts` (3), `app.routes.spec.ts` (4), `handoff.service.spec.ts` (3), `projections.spec.ts` (5), `theme.service.spec.ts` (3), `store.spec.ts` (4), `activity.spec.ts` (3).             |
| Cobertura                                    | `pnpm test:coverage`                                                   | **OK (exit 0)**                         | Domínio: 98,35% stmts / 93,16% branches / 100% funcs / 100% lines; thresholds 95/90/100/95.                                                                                                                                                           |
| API / RLS / concorrência                     | `pnpm test:api`                                                        | **2/2**                                 | Contas, isolamento, snapshots, idempotência, 409, convites, acertos, RLS, reabertura sem repetir migração.                                                                                                                                            |
| Qualidade agregada                           | `pnpm validate`                                                        | **OK (exit 0)**                         | Prettier, ESLint (0 warnings), typecheck (app/spec/node), Vitest 43/43, dependency-cruiser (57 módulos, 139 deps, 0 violações).                                                                                                                       |
| Código/deps não usados                       | `pnpm check:unused`                                                    | **OK (exit 0)**                         | Knip sem issues.                                                                                                                                                                                                                                      |
| Segredos                                     | `pnpm check:secrets`                                                   | **OK**                                  | `check-secrets: OK (arquivos versionados)`. Gitleaks configurado no CI (não executado em runner).                                                                                                                                                     |
| Dependências (produção)                      | `pnpm check:security`                                                  | **OK**                                  | `pnpm audit --prod --audit-level high`: nenhuma vulnerabilidade conhecida.                                                                                                                                                                            |
| Dependências (completo)                      | `pnpm check:security:full`                                             | **29 alertas**                          | 8 moderate + 21 high, todos `tar` via `@angular/cli>pacote>tar` (dev toolchain); ver `DEPENDENCY_POLICY.md`.                                                                                                                                          |
| Build de produção                            | `pnpm build`                                                           | **OK**                                  | 13 rotas pré-renderizadas; 504,07 kB brutos / 142,25 kB gzip iniciais; `ngsw-worker.js`/`ngsw.json` pós-processados (34 URLs precache essenciais + 7 chunks públicos lazy de 82,2 kB); budgets ok. Avisos apenas de CommonJS (`qrcode`, `papaparse`). |
| E2E + a11y (Chromium, pós-fundação)          | `pnpm test:e2e:chromium`                                               | **15/15**                               | API + `ng serve` via `webServer` do Playwright (`reuseExistingServer: true`).                                                                                                                                                                         |
| E2E + a11y (build de produção, pré-fundação) | `E2E_BASE_URL=http://localhost:4300 pnpm test:e2e --project=<browser>` | **15/15** em Chromium, Firefox e WebKit | Contra `dist/racho/browser` + `scripts/preview.mjs` com service worker ativo; não repetido em Firefox/WebKit após o refactor.                                                                                                                         |
| HTML pré-renderizado                         | inspeção em `dist/racho/browser`                                       | **OK**                                  | 13 `index.html` com title/H1 próprios, canonical, OG e JSON-LD absolutos, inputs das calculadoras presentes.                                                                                                                                          |
| Preview de produção                          | `pnpm preview` + requisições HTTP                                      | **OK**                                  | `/dividir-conta` 200 com HTML pré-renderizado; manifest `application/manifest+json`; ícone 192 e `ngsw-worker.js` 200.                                                                                                                                |

## 2. Detalhe por arquivo

### 2.1 `src/domain/finance.spec.ts` (10 testes, fast-check)

- 3.000 divisões aleatórias: soma exata, independência da ordem, determinismo.
- 2.000 conciliações aleatórias: saldos zerados após acertos `confirmed` gerados por `simplify`.
- 1.500 divisões inválidas: shares desbalanceados, pagador estranho, valores não inteiros/negativos/
  overflow, `simplify` com soma ≠ 0.
- Casos de porcentagem, iguais, exatos, fixo+proporcional, `restaurant` com taxa e desconto.
- Só `confirmed` altera saldo; `pending`/`disputed`/`reversed` e despesas anuladas não; ID duplicado
  lança erro.
- `convert`, `proportional`, `installments`, `dueDate` (bissexto/fim de mês), `parseMoney`/`money`.
- Pix: payload sem valor igual ao exemplo da seção 2.6.3 do Manual do BCB; valor embutido;
  normalização de chave; rejeição de CPF inválido e valor zero.
- Cobertura extra da fundação: formatos de chave Pix (CPF, CNPJ, telefone, UUID, e-mail inválido,
  limite de payload, sanitização de nome/cidade); ledger inválido (acerto para si/desconhecido/status
  inválido/id vazio/duplicado, pessoas duplicadas, `paid`/`shares` malformados); `convert` inválido;
  `installments`/`dueDate` extremos; `parseMoney`/`money`; `split`/`restaurant` inválidos.

### 2.2 `src/app/features/import-export/csv.spec.ts` (3 testes)

- Reconstrói saldos líquidos de um pagador no formato Splitwise; recusa valores ambíguos, acertos e
  moedas diferentes; mapeia colunas, isola linhas rejeitadas e protege a planilha contra injeção de
  fórmula.

### 2.3 `src/app/features/expenses/expense.component.spec.ts` (8 testes)

- `allocate`/`payments` para igual, exato, percentual, pesos e itens; comanda exige atribuição por
  item e quantidade válida; valida pagamentos e participações; preserva centavos na edição.

### 2.4 `src/app/app.routes.spec.ts` (3 testes)

- Paridade entre rotas públicas do router e `PUBLIC_PAGES` (SSG); documentos de conteúdo
  (`privacidade`, `termos`, `ajuda`, `alternativa-splitwise`); `absoluteUrl` e JSON-LD de FAQ.

### 2.5 `src/app/shared/handoff/handoff.service.spec.ts` (3 testes)

- Persistência em `sessionStorage`, sobrevivência a nova instância, limpeza ao consumir, descarte de
  conteúdo inválido, funcionamento sem storage (servidor).

### 2.6 `server/api.test.ts` (2 testes, `node:test` + PGlite descartável)

- Contas, isolamento entre usuários/grupos, snapshots, idempotência (mesma operação/corpo devolve a
  revisão; corpo divergente 409), concorrência (200/409), RLS direto sob `racho_member`, convite
  revogado/reutilizado, acertos (pagador declara, recebedor confirma; não pagador não confirma),
  edição/validação de rateio, logout invalida sessão.
- Adicionados na fundação: convite criado por membro comum → 403; convite para vaga já vinculada →
  409; dono tentando desvincular membro → 403; convite expirado → 404; RLS direto sob
  `racho_member` (membro do grupo A não vê grupo nem revisões do grupo B).
- Reabertura do banco preserva dados sem repetir migração.

### 2.7 `tests/flows.spec.ts` (3 E2E)

1. Criar grupo como convidado, registrar despesa, editar para valores exatos, anular, conferir
   histórico (versões), restaurar.
2. Gerar Pix parcial (payload válido + QR), registrar pagamento; saldo só muda após confirmação.
3. Comanda por item com taxa, detecção de duplicata, importação CSV (linha duplicada rejeitada),
   exportação CSV/JSON.

### 2.8 `tests/sync.spec.ts` (1 E2E longo)

Convite individual por link e QR; convidado entra sem cadastro; terceiro não vê grupo/histórico nem
reutiliza convite; edições offline concorrentes em despesas diferentes fazem merge; conflito no
mesmo registro gera erro e descarte local; ambos os dispositivos convergem.

### 2.9 `tests/public.spec.ts` (8 E2E)

`/dividir-conta` (R$ 100 para 3 → 33,34/33,33/33,33; grupo real com saldo R$ 66,66);
`/dividir-conta-restaurante` (consumo individual + taxa 10% → R$ 79,20; grupo real); churrasco
(lista de compras, 12 pessoas, handoff); aluguel (proporcional à renda e partes iguais); viagem
(R$ 8.120 totais, R$ 2.030/pessoa, R$ 290/dia); conteúdo (title/H1/canonical/`og:url`); rota
desconhecida → `/`; navegação pelas 13 rotas sem erros de console.

### 2.10 `tests/a11y.spec.ts` (3 E2E com axe-core, tags WCAG 2.0/2.1/2.2 A e AA)

13 páginas públicas (tema claro), home/calculadoras (tema escuro), fluxos do app (modal de entrada,
início vazio, grupo, modal de despesa, grupo com despesa, modal de acerto, relatório). Zero
violações na última execução.

## 3. Auditoria visual

`scripts/visual-audit.mjs` (API + dev server): 23 screenshots em `screenshots/` cobrindo
320×568, 390×844 e 1440×900, temas claro e escuro, landing, páginas de calculadora/conteúdo e fluxo
autenticado. Nenhum overflow horizontal detectado pelo script. Inspeção manual encontrou e corrigiu:
cabeçalho público quebrando em 320 px; destaque `<em>` ilegível no tema escuro (token `--mark`);
prefixo “R$” quebrando no modal de despesa; contraste do CTA da página “Alternativa ao Splitwise”.

## 4. Performance local (não é medição de campo)

`node scripts/perf-audit.mjs` contra `http://127.0.0.1:4300` (build de produção, cache limpo por
contexto, 1,2 s de espera). Números em localhost são otimistas e servem apenas como linha de base.

| Página                       | Viewport | LCP    | FCP    | CLS    | Long tasks | Transferido |
| ---------------------------- | -------- | ------ | ------ | ------ | ---------- | ----------- |
| `/`                          | 390×844  | 156 ms | 156 ms | 0,0202 | 1 (59 ms)  | 527 kB      |
| `/dividir-conta`             | 390×844  | 156 ms | 84 ms  | 0      | 0          | 538 kB      |
| `/dividir-conta-restaurante` | 390×844  | 172 ms | 84 ms  | 0      | 0          | 545 kB      |
| `/calculadora-de-churrasco`  | 390×844  | 124 ms | 64 ms  | 0      | 0          | 539 kB      |
| `/`                          | 1440×900 | 144 ms | 76 ms  | 0      | 0          | 527 kB      |
| `/dividir-conta`             | 1440×900 | 132 ms | 72 ms  | 0      | 0          | 538 kB      |
| `/dividir-conta-restaurante` | 1440×900 | 128 ms | 68 ms  | 0      | 0          | 545 kB      |
| `/calculadora-de-churrasco`  | 1440×900 | 132 ms | 72 ms  | 0      | 0          | 539 kB      |

Bundle inicial: ~506 kB brutos / ~141 kB gzip (avisos CommonJS de `qrcode`/`papaparse`);
calculadoras e conteúdo são chunks lazy de 15–42 kB brutos cada. **Não medido:** INP em campo,
Lighthouse, rede 3G/4G simulada, dispositivos reais, memória. As metas p75 de LCP/INP/CLS só podem
ser afirmadas após medição de campo/Lighthouse representativa.

## 5. Lacunas de teste

- Sem testes de componente Angular com TestBed (dependem de E2E).
- Testes negativos do auditor de segurança foram adicionados em `server/api.test.ts` (convite
  expirado, convite por não dono 403, vaga já vinculada 409, dono tentando desvincular 403, RLS
  direto de membro do grupo A sem acesso a grupo/revisões do grupo B). Ainda não há teste para
  convite revogado por não dono (coberto apenas por sondagem do auditor) nem carga/estresse.
- Sem testes de Web Push, notificações, OCR, recorrência, multi-moeda ou anexos (não implementados).
- Sem teste de carga/estresse da API ou de grupos com milhares de despesas; sem teste real de
  restauração de backup do diretório `.racho-data`; sem teste de upload grande de CSV (lógica coberta).
- Sem execução dos workflows de CI em runner do GitHub (Quality/Integration/Security/Dependabot).
- E2E em Firefox/WebKit não foi reexecutado após o refactor de strict/lint (somente Chromium);
  E2E pós-fundação rodou contra dev server, não contra preview de produção.
- Testes E2E rodam contra servidor/API locais, não contra deploy público.

## 6. Validações da fundação de engenharia e do setup de agentes (2026-12-15)

| Item                                  | Evidência / resultado                                                                                                                                                                                                                                                               |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instalação reproduzível               | `pnpm install --frozen-lockfile` exit 0; hooks sincronizados (`prepare` → lefthook).                                                                                                                                                                                                |
| Hooks                                 | `.git/hooks/{pre-commit,commit-msg,pre-push}` instalados; commitlint testado (mensagem válida exit 0; inválida exit 1); `check:secrets --staged` executado no commit desta sessão.                                                                                                  |
| TypeScript strict                     | Flags adicionadas (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `forceConsistentCasingInFileNames`); 42 erros iniciais no app + ~20 em specs/node corrigidos sem `any`/`@ts-ignore`; `pnpm typecheck` exit 0.                                                          |
| ESLint/Prettier                       | Baseline Prettier aplicado; ESLint flat com Angular ESLint/template a11y/type-aware; 14 erros iniciais corrigidos (floating promises, imports, output nativo `cancel`→`dismiss`, `autofocus`, label sem controle, restrição de import no domínio); `pnpm lint` exit 0 (0 warnings). |
| Arquitetura/limites                   | dependency-cruiser: 43 módulos, 88 dependências, 0 violações. Knip: 0 issues.                                                                                                                                                                                                       |
| Cobertura                             | Thresholds do domínio aplicados; cobertura real 98,35/93,16/100/100.                                                                                                                                                                                                                |
| Auditoria de segurança do agente      | `racho-security-auditor`: APROVAR no escopo (IDOR, convites, replay, RLS), 0 Critical/High; 2 Low (THREAT_MODEL ausente — criado nesta sessão; testes negativos faltantes — registrados em Lacunas) e 2 Info (409 em UUID conhecido; hash de replay sensível à ordem de chaves).    |
| Validação de documentação pelo agente | `racho-documentation`: apontou uso de npm em README/AGENTS/TEST_MATRIX (corrigido para pnpm) e scripts novos ausentes na tabela do README (atualizada).                                                                                                                             |
| Pesquisa pelo agente                  | `racho-researcher`: resumo de `linkedSignal` via Context7 (`/websites/angular_dev`) em 4 bullets + fonte; sem edição.                                                                                                                                                               |
| MCPs                                  | `opencode-cli mcp list`: 9 conectados (`angular-cli`, `context7`, `deepwiki`, `chrome-devtools`, `fastsh`, `personal_cloudflare_api`, `personal_github`, `personal_supabase`…); `supabase` needs authentication. Validações de leitura reais registradas em `docs/MCP_SETUP.md`.    |
| Agentes                               | `opencode-cli debug agents`: 18 agentes `racho-*` (26 no total) com modo/modelo reconhecidos.                                                                                                                                                                                       |
| Skills                                | `.agents/skills`: 33 diretórios (13 externas + 20 racho-*); reconhecimento confirmado na sessão (lista de Skills atualizada a quente). Skills globais `frontend-design`/`web-design-guidelines` reutilizadas.                                                                       |
| CI                                    | Workflows criados/revisados (`quality.yml`, `integration.yml`, `security.yml`), Dependabot e PR template; sintaxe validada por Prettier/YAML; **não executados em runner real** (sem push).                                                                                         |

## 7. Validações do domínio, Supabase local e arquitetura (2026-12-15)

| Item                      | Evidência / resultado                                                                                                                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase local            | Stack Docker em `127.0.0.1:54321/54322`; banco `public` **vazio** (0 tabelas, 0 migrations) após remover a migration temporária `todos` e resetar o local; MCP `supabase-local` validado (`get_project_url`, `list_tables`, `list_migrations`). A UI não expõe painel de status local.      |
| Domínio                   | `SITE_URL` = `https://racho.bellussi.dev` em código/SEO/testes; `pnpm build` gera canonical/OG/JSON-LD e sitemap com o domínio; dev local com fluxo convidado OK; `tests/public.spec.ts` 8/8 Chromium.                                                                                      |
| Validação no app          | `pnpm validate` exit 0 (Prettier, ESLint 0, typecheck, Vitest 27/27 em 5 arquivos, depcruise 47 módulos/92 deps/0 violações); `pnpm build` exit 0 (13 rotas SSG); `pnpm test:e2e` 45/45 (Chromium/Firefox/WebKit); `pnpm test:api` 2/2; `check:unused`/`check:secrets`/`check:security` OK. |
| Secret scanning           | `gitleaks git --config .gitleaks.toml`: `no leaks found`; falso positivo de exemplo `API_KEY` em skill vendorizada allowlistado.                                                                                                                                                            |
| Reorganização do frontend | `src/app/{core,layouts,features,shared}` + `src/styles/`; rotas lazy e imports atualizados; `app.routes.spec.ts` de paridade SEO continua verde.                                                                                                                                            |
| Segredos                  | `check:secrets` OK; `.env.local` e `src/environments/supabase.generated.ts` gitignored; apenas URL + publishable key via `scripts/sync-env.mjs` (sem cliente Supabase no bundle atual).                                                                                                     |

## 8. Polish de performance, UX e tema (2026-12-15)

| Item                  | Evidência / resultado                                                                                                                                                                                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projeções financeiras | `core/state/projections.ts` (`projectGroup`) usado em computeds do App Shell; `projections.spec.ts` cobre saldos, acertos e ausência do usuário; `pnpm bench` mede 12×–109× menos tempo que o padrão anterior (N+3 → 1 chamada ao ledger; ver `docs/BENCHMARKS.md`). |
| Tema global           | `ThemeService` + `app-theme-toggle` no app/landing/páginas públicas + `public/theme-init.js` (sem flash, CSP self); `theme.service.spec.ts` cobre persistência, `auto`→system, mídia do sistema, toggle e storage entre abas; Perfil mantém seletor das 3 opções.    |
| Store/segurança       | `reconcile` otimizado com `Map` (sem `find` em loop) e 4 testes; logout offline quando fila vazia; sincronização em foco/visibilidade; remoção de non-null assertion na identidade (`me` seguro).                                                                    |
| Busca                 | `appliedQuery` com debounce de 140 ms e `baseActivity` ordenada uma vez; cards de grupo/projeções memoizados.                                                                                                                                                        |
| Despesa               | Datalist das últimas descrições, botões “Todos”/“Só eu” na divisão igual, último grupo usado (`lastGroup`); preview por pessoa mantido; validação E2E manual em Playwright.                                                                                          |
| Service worker        | `scripts/optimize-sw.mjs`: precache inicial 29→15 URLs (23→9 JS; 170,5 kB lazy fora do install), grupo `lazy-code`, `ngsw.index=/index.html`; reload offline de `/` validado no preview com SW controlando.                                                          |
| Validação final       | `pnpm validate` exit 0; `test:coverage` exit 0; `test:api` 2/2; `pnpm build` exit 0; `pnpm test:e2e:chromium` 15/15 (inclui axe); `check:unused`/`check:secrets`/`check:security` OK; visual audit sem overflow; `screenshots/` atualizados.                         |

## 9. Fase 2 — rotas/App Shell leve, projeções incrementais e PWA offline (2026-12-15)

| Item                   | Evidência / resultado                                                                                                                                                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rotas e features       | `AppShellComponent` só layout/navegação; páginas lazy em `features/{dashboard,groups,activity,profile}`; `WorkspaceService` + `WorkspaceDialogsComponent` para diálogos; rotas `/`, `/groups`, `/groups/:id`, `/activity`, `/profile`; voltar/reload/deep link e páginas públicas preservados.                   |
| Projeções incrementais | `createProjectionIndex` + `GroupViewService`; `pnpm bench`: 100 grupos × 50 despesas, primeira seleção 13,06 ms (100 projeções), após alteração local 0,13 ms (1 recalculada/99 reutilizadas); `projections.spec.ts` cobre reuso, troca de usuário e limpeza.                                                    |
| Store/atividade        | Store preserva referências de grupos inalterados, evita `toArray()` de grupos em save/sync e só atualiza signals com mudança; `recentActivity(5)` em 10.000 despesas 1,94 ms sem montar busca/ordenar tudo; `filterActivity`/debounce 140 ms; testes `store.spec.ts`/`activity.spec.ts`.                         |
| Rotas/PWA no build     | `pnpm test:pwa` exit 0: dashboard/grupos/grupo/perfil/voltar/reload/deep-link; SW pronto/controlando; reload offline de `/groups/:id` com despesa e modal; chunk público lazy sob demanda (`lazyBefore 0 → lazyAfter 2`).                                                                                        |
| Quality gates          | `pnpm validate` 43/43 em 9 arquivos, depcruise 57/139/0; `pnpm build` 504,07 kB/142,25 gzip, 34 precache + 7 lazy (82,2 kB); `pnpm test:e2e:chromium` 15/15 (axe incluso); `check:unused`/`secrets`/`security` OK.                                                                                               |
| Pendências da fase 2   | Sync por operações/Realtime/entidades normalizadas, backend Worker Hono + Supabase Auth/RLS/Storage/rate limit distribuído, cookies HttpOnly/storage seguro, atualização de versão do SW em teste dedicado e benchmarks completos de UI autenticada ficaram DEFERRED/BLOCKED (ver `ACTIVE_CONTEXT.md`/ADR 0004). |
