# Matriz de testes e verificações

Última atualização: **2026-12-15** (sessão de fundação de engenharia), Windows 11, Node 24.13.0,
pnpm 10.28.1. Os testes E2E em Firefox/WebKit contra o build de produção (15/15 cada) foram
executados antes da fundação de engenharia (refactor de strict TS/lint/renames); após a fundação, a
suíte E2E completa foi reexecutada em Chromium (dev server autostart, 15/15). Ver seção 6.

## 1. Resumo dos resultados reais

| Suíte                                        | Comando                                                                | Resultado                               | Observações                                                                                                                                                                    |
| -------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Domínio + unidade (Vitest)                   | `pnpm test:unit`                                                       | **27/27 testes, 5 arquivos**            | `finance.spec.ts` (10), `expense.component.spec.ts` (8), `csv.spec.ts` (3), `app.routes.spec.ts` (3), `handoff.service.spec.ts` (3).                                           |
| Cobertura                                    | `pnpm test:coverage`                                                   | **OK (exit 0)**                         | Domínio: 98,35% stmts / 93,16% branches / 100% funcs / 100% lines; thresholds 95/90/100/95.                                                                                    |
| API / RLS / concorrência                     | `pnpm test:api`                                                        | **2/2**                                 | Contas, isolamento, snapshots, idempotência, 409, convites, acertos, RLS, reabertura sem repetir migração.                                                                     |
| Qualidade agregada                           | `pnpm validate`                                                        | **OK (exit 0)**                         | Prettier, ESLint (0 warnings), typecheck (app/spec/node), Vitest 27/27, dependency-cruiser (43 módulos, 88 deps, 0 violações).                                                 |
| Código/deps não usados                       | `pnpm check:unused`                                                    | **OK (exit 0)**                         | Knip sem issues.                                                                                                                                                               |
| Segredos                                     | `pnpm check:secrets`                                                   | **OK**                                  | `check-secrets: OK (arquivos versionados)`. Gitleaks configurado no CI (não executado em runner).                                                                              |
| Dependências (produção)                      | `pnpm check:security`                                                  | **OK**                                  | `pnpm audit --prod --audit-level high`: nenhuma vulnerabilidade conhecida.                                                                                                     |
| Dependências (completo)                      | `pnpm check:security:full`                                             | **29 alertas**                          | 8 moderate + 21 high, todos `tar` via `@angular/cli>pacote>tar` (dev toolchain); ver `DEPENDENCY_POLICY.md`.                                                                   |
| Build de produção                            | `pnpm build`                                                           | **OK**                                  | 13 rotas pré-renderizadas; 506,02 kB brutos / 141,21 kB gzip iniciais; `ngsw-worker.js`, `ngsw.json`, manifest; budgets ok. Avisos apenas de CommonJS (`qrcode`, `papaparse`). |
| E2E + a11y (Chromium, pós-fundação)          | `pnpm test:e2e:chromium`                                               | **15/15**                               | API + `ng serve` via `webServer` do Playwright (`reuseExistingServer: true`).                                                                                                  |
| E2E + a11y (build de produção, pré-fundação) | `E2E_BASE_URL=http://localhost:4300 pnpm test:e2e --project=<browser>` | **15/15** em Chromium, Firefox e WebKit | Contra `dist/racho/browser` + `scripts/preview.mjs` com service worker ativo; não repetido em Firefox/WebKit após o refactor.                                                  |
| HTML pré-renderizado                         | inspeção em `dist/racho/browser`                                       | **OK**                                  | 13 `index.html` com title/H1 próprios, canonical, OG e JSON-LD absolutos, inputs das calculadoras presentes.                                                                   |
| Preview de produção                          | `pnpm preview` + requisições HTTP                                      | **OK**                                  | `/dividir-conta` 200 com HTML pré-renderizado; manifest `application/manifest+json`; ícone 192 e `ngsw-worker.js` 200.                                                         |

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

## 7. Validações do Supabase local e da reorganização arquitetural (2026-12-15)

| Item                      | Evidência / resultado                                                                                                                                                                                                                                                                                          |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase local            | Stack Docker em `127.0.0.1:54321/54322`; `supabase migration up` aplicou `20261215164333_create_todos_table.sql`; MCP `supabase-local` validado (`get_project_url`, `list_migrations`, `list_tables`).                                                                                                         |
| RLS e leitura pública     | `public.todos`: RLS `true`, policy de `select` para `anon`/`authenticated` + `grant select`; leitura feita pelo cliente Angular em **Perfil → Conexão Supabase** (Playwright: 1 linha exibida, 0 erros de console).                                                                                            |
| Validação no app          | `pnpm validate` exit 0 (Prettier, ESLint 0, typecheck, Vitest 32/32 em 6 arquivos, depcruise 47 módulos/92 deps/0 violações); `pnpm build` exit 0 (13 rotas SSG, initial 509,74 kB); `pnpm test:e2e` 45/45 (Chromium/Firefox/WebKit); `pnpm test:api` 2/2; `check:unused`/`check:secrets`/`check:security` OK. |
| Cobertura nova do cliente | `src/app/core/supabase/supabase.service.spec.ts`: sucesso/ordem/uso lazy do cliente, tabela vazia, erro de consulta, exceção de rede e não configurado.                                                                                                                                                        |
| Secret scanning           | `gitleaks git --config .gitleaks.toml`: `no leaks found`; falso positivo de exemplo `API_KEY` em skill vendorizada allowlistado.                                                                                                                                                                               |
| Auditoria visual          | Painel Conexão Supabase em 320/390/1440 × claro/escuro: sem overflow horizontal, conexão OK e linha `todos` visíveis nos 6 combos.                                                                                                                                                                             |
| Reorganização do frontend | `src/app/{core,layouts,features,shared}` + `src/styles/`; rotas lazy e imports atualizados; `app.routes.spec.ts` de paridade SEO continua verde.                                                                                                                                                               |
| Segredos                  | `check:secrets` OK; `.env.local` e `src/environments/supabase.generated.ts` gitignored; apenas URL + publishable key no bundle.                                                                                                                                                                                |
