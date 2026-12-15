# Matriz de testes e verificações

Última execução completa: **2026-12-15**, Windows 11, Node 24.13.0, npm 11.6.2.

## 1. Resumo dos resultados reais

| Suíte | Comando | Resultado | Observações |
| --- | --- | --- | --- |
| Domínio + unidade (Vitest) | `npx vitest run` | **24/24 testes, 5 arquivos** | `finance.spec.ts` (7), `expense.component.spec.ts` (8), `csv.spec.ts` (3), `app.routes.spec.ts` (3), `handoff.service.spec.ts` (3). |
| API / RLS / concorrência | `npx tsx --test server/api.test.ts` | **2/2** | Contas, isolamento, snapshots, idempotência, conflito 409, convites, acertos, RLS, reabertura do banco sem repetir migração. |
| E2E + acessibilidade (Chromium) | `E2E_BASE_URL=http://localhost:4300 npx playwright test --project=chromium` | **15/15** | Contra o build de produção pré-visualizado (`npm run build` + `npm run preview`), com service worker ativo. |
| E2E + acessibilidade (Firefox) | `E2E_BASE_URL=http://localhost:4300 npx playwright test --project=firefox` | **15/15** | Firefox do Playwright. |
| E2E + acessibilidade (WebKit) | `E2E_BASE_URL=http://localhost:4300 npx playwright test --project=webkit` | **15/15** | WebKit 27.2 do Playwright. |
| Build de produção | `npx ng build` | **OK** | 13 rotas pré-renderizadas; `ngsw-worker.js`, `ngsw.json`, manifest; avisos apenas de CommonJS (`qrcode`, `papaparse`). |
| Verificação do HTML pré-renderizado | script de inspeção em `dist/racho/browser` | **OK** | 13 `index.html` com title e H1 próprios; canonical, OG e JSON-LD absolutos; inputs das calculadoras presentes. |
| Preview de produção | `node scripts/preview.mjs` + requisições HTTP | **OK** | `/dividir-conta` 200 com HTML pré-renderizado; manifest `application/manifest+json`; ícone 192 e `ngsw-worker.js` 200. |

## 2. Detalhe por arquivo

### 2.1 `src/domain/finance.spec.ts` (7 testes, fast-check)
- 3.000 divisões aleatórias: soma exata, independência da ordem, determinismo.
- 2.000 conciliações aleatórias: saldos zerados após acertos `confirmed` gerados por `simplify`.
- 1.500 divisions inválidas: rejeição de shares desbalanceados, pagador estranho, valores não inteiros/negativos/overflow, `simplify` com soma ≠ 0.
- Casos de porcentagem, iguais, exatos, fixo+proporcional, `restaurant` com taxa e desconto.
- Confirmação de que só `confirmed` altera saldo; `pending`/`disputed`/`reversed` e despesas anuladas não; ID duplicado lança erro.
- `convert`, `proportional`, `installments`, `dueDate` (bissexto e fim de mês), `parseMoney`/`money` (ida e volta no limite seguro).
- Pix: payload sem valor igual ao exemplo da seção 2.6.3 do Manual do BCB; valor embutido; normalização de chave; rejeição de CPF inválido e valor zero.

### 2.2 `src/app/transfer/csv.spec.ts` (3 testes)
- Reconstrói saldos líquidos de um pagador no formato Splitwise; recusa valores ambíguos, acertos e moedas diferentes; mapeia colunas, isola linhas rejeitadas e protege a planilha contra injeção de fórmula.

### 2.3 `src/app/expense/expense.component.spec.ts` (8 testes)
- `allocate`/`payments` para igual, exato, percentual, pesos e itens; comanda exige atribuição por item e quantidade válida; valida pagamentos e participações; preserva centavos na edição.

### 2.4 `src/app/app.routes.spec.ts` (3 testes)
- Paridade entre rotas públicas do router e `PUBLIC_PAGES` (SSG).
- Documentos de conteúdo (`privacidade`, `termos`, `ajuda`, `alternativa-splitwise`) com seções/descrição.
- `absoluteUrl` e JSON-LD de FAQ.

### 2.5 `src/app/public/handoff.service.spec.ts` (3 testes)
- Persistência em `sessionStorage`, sobrevivência a nova instância, limpeza ao consumir, descarte de conteúdo inválido, funcionamento sem storage (servidor).

### 2.6 `tests/flows.spec.ts` (3 E2E)
1. Criar grupo como convidado, registrar despesa, editar para valores exatos, anular, conferir histórico (versões), restaurar.
2. Gerar Pix parcial (payload válido + QR), registrar pagamento, saldo só muda após confirmação do recebedor.
3. Comanda por item com taxa, detecção de duplicata, importação CSV com linha duplicada rejeitada, exportação CSV/JSON com conteúdo.

### 2.7 `tests/sync.spec.ts` (1 E2E longo)
- Convite individual por link e QR; convidado entra sem cadastro; terceiro não vê grupo nem histórico nem reutiliza convite; edições offline concorrentes em despesas diferentes fazem merge; conflito no mesmo registro gera erro e descarte local; ambos os dispositivos convergem.

### 2.8 `tests/public.spec.ts` (8 E2E)
- `/dividir-conta`: centavos determinísticos (R$ 100 para 3 → 33,34/33,33/33,33) e conversão em grupo real (saldo R$ 66,66).
- `/dividir-conta-restaurante`: consumo individual + taxa 10% (R$ 79,20; 35,20/22,00/22,00) e grupo real com saldos.
- `/calculadora-de-churrasco`: lista de compras, recálculo para 12 pessoas, handoff para grupo tipo Churrasco.
- `/dividir-aluguel`: proporcional à renda (1.812,50 / 1.087,50) e troca para partes iguais.
- `/dividir-viagem`: R$ 8.120 totais, R$ 2.030/pessoa, R$ 290/dia, recálculo com 10 dias.
- Páginas de conteúdo: título, H1, canonical e `og:url` por rota.
- Rota desconhecida volta para `/`.
- Navegação pelas 13 rotas sem erros de console.

### 2.9 `tests/a11y.spec.ts` (3 E2E com axe-core, tags WCAG 2.0/2.1/2.2 A e AA)
- 13 páginas públicas no tema claro.
- Home, `/dividir-conta` e `/dividir-conta-restaurante` no tema escuro.
- Fluxos do app: modal de entrada, início vazio, grupo, modal de despesa, grupo com despesa, modal de acerto, relatório.

## 3. Auditoria visual

Script `scripts/visual-audit.mjs` (API + dev server): 23 screenshots em `screenshots/` cobrindo
320×568, 390×844 e 1440×900, temas claro e escuro, landing, 6 páginas de calculadora/conteúdo e
fluxo autenticado (login, grupo, nova despesa, acerto, início). Nenhum overflow horizontal foi
detectado pelo script. Inspeção manual dos PNGs encontrou e corrigiu:

1. Cabeçalho público quebrando em 320 px (marca e botões em duas linhas) → `nowrap`, tamanhos compactos.
2. Destaque `<em>` do título com texto branco sobre lima no tema escuro → token `--mark`.
3. Prefixo “R$” quebrando em duas linhas no campo de valor do modal de despesa → `white-space: nowrap`.
4. CTA da página “Alternativa ao Splitwise” herdando cor de link (contraste 1,03:1) → `a:not(.btn)`.

## 4. Performance local (não é medição de campo)

`node scripts/perf-audit.mjs` contra `http://127.0.0.1:4300` (build de produção, cache limpo por
contexto, 1,2 s de espera). Os números em localhost são otimistas e servem apenas como linha de base.

| Página | Viewport | LCP | FCP | CLS | Long tasks | Transferido |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | 390×844 | 156 ms | 156 ms | 0,0202 | 1 (59 ms) | 527 kB |
| `/dividir-conta` | 390×844 | 156 ms | 84 ms | 0 | 0 | 538 kB |
| `/dividir-conta-restaurante` | 390×844 | 172 ms | 84 ms | 0 | 0 | 545 kB |
| `/calculadora-de-churrasco` | 390×844 | 124 ms | 64 ms | 0 | 0 | 539 kB |
| `/` | 1440×900 | 144 ms | 76 ms | 0 | 0 | 527 kB |
| `/dividir-conta` | 1440×900 | 132 ms | 72 ms | 0 | 0 | 538 kB |
| `/dividir-conta-restaurante` | 1440×900 | 128 ms | 68 ms | 0 | 0 | 545 kB |
| `/calculadora-de-churrasco` | 1440×900 | 132 ms | 72 ms | 0 | 0 | 539 kB |

Bundle inicial do build: **~505 kB brutos / ~141 kB gzip** (avisos de CommonJS de `qrcode` e
`papaparse`); calculadoras e conteúdo são chunks lazy de 15–42 kB brutos cada.

**Não medido:** INP em campo (não houve sessão de usuários reais), Lighthouse, rede 3G/4G simulada,
dispositivos móveis reais, memória. As metas de LCP ≤ 2,5 s / CLS ≤ 0,1 / INP ≤ 200 ms só podem ser
afirmadas após medição de campo ou Lighthouse em condições representativas.

## 5. Lacunas de teste

- Sem testes de componente Angular com TestBed (dependem de E2E).
- Sem testes de Web Push, notificações, OCR, recorrência, multi-moeda ou anexos (funcionalidades não implementadas).
- Sem teste de carga/estresse da API ou de grupos com milhares de despesas.
- Sem teste de upload de arquivos grandes (limite CSV de 1 MB coberto por lógica, não por E2E).
- Sem teste de restauração real de backup do diretório `.racho-data`.
- Sem execução do workflow de CI em runner do GitHub.
- Testes E2E rodam contra servidor/API locais, não contra deploy público.
