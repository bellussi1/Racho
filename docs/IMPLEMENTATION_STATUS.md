# Estado de implementação — Rachô

Atualizado em 2026-12-15. Status: **OK** (implementado e verificado), **PARTIAL** (incompleto ou
com lacuna relevante), **BLOCKED** (depende de credencial/permissão/ambiente indisponível),
**REJECTED** (descartado com justificativa), **PENDING** (não iniciado).

## Plataforma e arquitetura

| Requisito | Status | Evidência / observação |
| --- | --- | --- |
| Angular estável + TS strict + standalone + signals + Reactive Forms + Router | OK | Angular 21.2.x; `ng build` sem erros; router com rotas lazy públicas. |
| CSS custom properties + design tokens + tema claro/escuro/auto | OK | `src/styles.scss`, `DESIGN_SYSTEM.md`, screenshots. |
| Tailwind CSS / Angular CDK | REJECTED | Mantido SCSS com tokens e `<dialog>` nativo (D-13). |
| IndexedDB com Dexie | OK | `src/app/store.ts`, testes E2E de offline/conflito. |
| Capacitor (projetos Android/iOS) | PARTIAL | Projetos gerados; sem plugins; URL de API nativa não resolvida; build não compilado. |
| PWA: manifest, ícones, service worker | OK | `manifest.webmanifest`, `ngsw-config.json`, `ngsw-worker.js` no build; ícones gerados; SW validado no preview. |
| Instalação PWA / prompt customizado | PARTIAL | Instalável pelo navegador (manifest+SW+HTTPS); sem UI de instalação/atualização de versão. |
| Cloudflare Workers/Hono + PostgreSQL + Supabase | BLOCKED | Sem credenciais/projeto; API local Node+PGlite entrega o contrato. Sem adapter de produção. |
| Monólito modular, baixo custo, sem microserviços/filas | OK | Domínio puro, API única, sem infraestrutura extra. |
| Estrutura `apps/`/`packages/` | REJECTED | Mantida estrutura simples herdada (`src/`, `server/`) — suficiente para um mantenedor. |

## Identidade, autenticação e grupos

| Requisito | Status | Evidência / observação |
| --- | --- | --- |
| Login Google | BLOCKED | Depende de OAuth/Supabase Auth e credenciais. |
| Magic link por e-mail | BLOCKED | Depende de provedor de e-mail/Supabase Auth. |
| Sessão anônima autenticada (convidado) | OK | `POST /api/session`; E2E. |
| Criar conta com login/senha (scrypt, 12–128) | OK | `POST /api/account`; teste de API. |
| Vincular login ao convidado | OK | `PUT /api/account`; testado na API. |
| Participante convidado sem sessão própria | OK | `people[].userId` opcional. |
| Reivindicação segura de identidade (convite individual) | OK | Token 256 bits, hash, uso único, 7 dias, revogação; testado API/E2E. |
| Convites por link, QR Code e WhatsApp | OK | `invitePerson` + `qrDataUrl`; E2E verifica link e QR. |
| Gerenciamento de perfil (avatar, apelido, preferências) | PARTIAL | Nome e tema; sem avatar, apelido separado ou edição de nome. |
| Chave Pix no perfil | PARTIAL | Chave digitada no acerto, não armazenada (decisão de privacidade); sem cofre de chaves. |
| Gerenciamento de sessões | PARTIAL | Logout revoga sessão atual; expiração 30 dias; sem lista/revogação de outras sessões. |
| Exclusão de conta / dados pessoais | PARTIAL | Exportação JSON/CSV e logout com limpeza local; exclusão de conta não implementada (documentada como pendência LGPD). |
| Grupos: criar, editar, arquivar, reabrir, favoritar, orçamento, descrição, tipos | OK | UI + API; E2E básico. |
| Duplicar grupo / excluir grupo / capas, ícones, cores | PENDING | Não implementado; exclusão só via arquivamento. |
| Administradores e permissões | OK | Dono gerencia; autor/dono editam despesa; validado em `checkChanges` + testes. |
| Despesas entre duas pessoas sem grupo | PARTIAL | Grupo mínimo com 2 pessoas; não há atalho “só entre nós dois”. |

## Despesas e motor financeiro

| Requisito | Status | Evidência / observação |
| --- | --- | --- |
| Centavos inteiros, BigInt, sem float | OK | `src/domain/money.ts`, property-based tests. |
| Igual, valores exatos, porcentagem, pesos/cotas | OK | `split` + `allocation.ts` + UI. |
| Consumo individual / quantidades / comanda por item | OK | `restaurant`, `ExpenseComponent`; E2E. |
| Dias de hospedagem / renda / proporção / isenções / ajustes | PARTIAL | Pesos cobrem noites/renda/isenção; calculadoras públicas de renda; sem UI dedicada para “dias”. |
| Divisão híbrida (fixo + proporcional) | PARTIAL | `split` suporta fixos + pesos no domínio; UI não expõe. |
| Múltiplos pagadores e “cada um pagou sua parte” | OK | UI + validação. |
| CRUD, anulação, restauração, duplicação, auditoria | OK | E2E `flows`. |
| Detecção de duplicatas | OK | Aviso no modal; E2E/CSV. |
| Parcelamento | PARTIAL | `installments` no domínio com teste; sem UI. |
| Recorrência | PENDING | Não implementado. |
| Modelos reutilizáveis, rascunhos, edição em lote | PENDING | Não implementado. |
| Anexos (comprovantes, fotos) | PENDING | Sem Supabase Storage/bucket; não implementado. |
| Localização, forma de pagamento, tags | PENDING | Campos não existem no modelo. |
| Ledger auditável, saldos, soma zero | OK | `ledger.ts` + testes + histórico. |
| Simplificação de dívidas (gulosa) | OK | `simplify` + testes; documentado que não é mínimo global. |
| Compensação entre grupos, perdão de dívidas | PENDING | Não implementado. |
| Concorrência e idempotência | OK | `operationId`, `baseVersion`, 409; testes. |

## Pix, acertos e restaurante

| Requisito | Status | Evidência / observação |
| --- | --- | --- |
| Pix estático Copia e Cola + QR com valor | OK | `pix.ts` validado contra exemplo do BCB; QR via `qrDataUrl`; E2E prod. |
| Pagamentos parciais/totais, declarar/confirmar/contestar/reverter | OK | `SettleComponent` + E2E. |
| Somente confirmação liquida; sem dupla liquidação | OK | Estado único do acerto; `ledger` só inclui `confirmed`. |
| Registro de dinheiro/transferência e anexar comprovante | PARTIAL | Registro manual sem meio de pagamento; anexo pendente. |
| WhatsApp: convites, lembretes, resumo, Pix | OK | `wa.me` aberto manualmente; sem envio automático. |
| Modo restaurante manual por item + taxa + desconto | OK | Item split + `ExpenseComponent`; testes. |
| Foto de recibo / OCR / QR NFC-e | PENDING | Sem OCR nem integração fiscal; manual é o caminho suportado. |
| Seleção de consumo pelo celular em tempo real | PENDING | Sem sessão por participante no modo restaurante nem Realtime. |

## Offline, dados e estatísticas

| Requisito | Status | Evidência / observação |
| --- | --- | --- |
| Cache local, fila persistente, UUIDs, idempotência, retry, indicador | OK | `store.ts`; grade de sync visível (“Em dia”, “Offline”, “n na fila”). |
| Reconciliação e conflito explícito | OK | E2E `sync.spec.ts` (offline, conflito, descarte). |
| Tempo real (Supabase Realtime/WebSocket) | PENDING | Sync por polling 7 s + foco/online. |
| Segurança/limpeza de dados locais ao sair | OK | `logout()` apaga banco Dexie do usuário e sessão. |
| Relatórios por grupo: categoria, pessoa, período, orçamento, mês | OK | `ReportsComponent`; E2E de render? axe cobre relatório. |
| Comparação mensal e evolução temporal | PARTIAL | Comparação com mês anterior; sem série histórica/gráficos. |
| Retrospectiva anual/de viagem, relatórios compartilháveis | PARTIAL | Resumo copiável/impressão; sem retrospectiva. |
| Estatísticas pessoais entre grupos | PARTIAL | Resumo do dashboard (a receber, a pagar, consumo do mês). |
| Busca global e filtros avançados | PARTIAL | Busca textual em grupos/atividade e despesas do grupo; sem filtros por valor/moeda/status etc. |
| Importação CSV Splitwise + CSV genérico | OK | `csv.ts`, testes Vitest + E2E. |
| Exportação CSV, JSON, PDF/impressão | OK | `TransferComponent` (impressão via janela); E2E de download. |
| Backup JSON restaurável | PARTIAL | Exporta JSON; restauração não implementada. |
| Modos viagem/evento/casa/casal/república | PARTIAL | Tipos de grupo + calculadoras públicas + orçamento; sem orçamento individual, lista de compras persistida, recorrências ou câmbio na UI. |
| Multi-moeda e câmbio histórico | PARTIAL | `convert` no domínio com teste; sem UI/campos de moeda. |
| IA/OCR/voz/linguagem natural | PENDING | Fora do essencial; nenhum provedor configurado. |
| Comentários, reações, enquetes, conquistas | PENDING | Não implementado. |

## Landing, SEO, distribuição e monetização

| Requisito | Status | Evidência / observação |
| --- | --- | --- |
| Landing pública de alta qualidade | OK | `WelcomeComponent`, screenshots 320/390/1440, claro/escuro. |
| 9 rotas de calculadora/conteúdo + privacidade/termos/ajuda | OK | 12 rotas públicas + `/`; todas pré-renderizadas e testadas. |
| Calculadoras funcionais sem cadastro | OK | 6 calculadoras reais; E2E de cálculos e conversão em grupo. |
| HTML semântico, title/description/canonical/OG/Twitter/JSON-LD | OK | `SeoService`; verificado nos HTMLs pré-renderizados. |
| Sitemap, robots.txt, prerender | OK | `public/sitemap.xml`, `robots.txt`, 13 rotas SSG. |
| Core Web Vitals | OK (local) | LCP 124–172 ms, CLS 0–0,02, 1 long task de 59 ms na home mobile em localhost; sem teste de campo/rede lenta. |
| Índice de grupos privados/convites | OK | Rotas autenticadas não são pré-renderizadas nem linkadas no sitemap; `robots` permite `/` mas não expõe dados. |
| SEO de domínio real / Search Console | BLOCKED | `SITE_URL` é placeholder; domínio e propriedade não definidos. |
| Notificações push / lembretes automáticos | PENDING | Sem Web Push/VAPID nem agendamento. |
| Monetização (flags, entitlements, planos, webhooks) | PARTIAL | Estratégia documentada em `DEPLOYMENT.md`; nenhum código ou cobrança implementado. |
| Android build/publicação | BLOCKED | JDK 1.8 (Capacitor/AGP exigem JDK 21) e Android SDK ausentes; sem URL de API nativa. |
| iOS build/publicação | BLOCKED | Requer macOS/Xcode, conta Apple e signing; não disponível neste ambiente. |

## Qualidade, segurança e documentação

| Requisito | Status | Evidência / observação |
| --- | --- | --- |
| Testes de domínio unitários + property-based | OK | 7 testes em `finance.spec.ts` (3.000 divisões, 2.000 conciliações, 1.500 inválidas). |
| Testes de API/RLS/concorrência/migração | OK | 2 testes `node:test`. |
| Testes de componentes/unidade Angular | PARTIAL | `allocation`, CSV, rotas/SEO, handoff; sem TestBed de templates (dependem de E2E). |
| E2E Playwright (fluxos, offline, convite, calculadoras, a11y) | OK | 15 testes × 3 browsers no build de produção. |
| Auditoria de acessibilidade | OK | axe WCAG 2.2 AA: 13 páginas (claro), 3 (escuro), fluxos do app. |
| Auditoria visual | OK | `scripts/visual-audit.mjs` + inspeção de screenshots; 4 correções visuais aplicadas. |
| ESLint | PENDING | Não configurado (D-14). |
| GitHub Actions | PARTIAL | Workflow criado; não executado em runner real. |
| Segurança: RLS, validação, rate limit local, hash de sessão/convite | OK | `server/api.ts`, `SECURITY.md`. |
| CSP/cabeçalhos no host | PARTIAL | `public/_headers` + preview local; não validado em Cloudflare Pages. |
| Anexos privados/URLs temporárias | PENDING | Requer Storage. |
| Documentação operacional (AGENTS, README, docs/*) | OK | Ver `README.md`. |
| Deploy público | BLOCKED | Sem credenciais Cloudflare/Supabase/domínio; frontend estático pronto para deploy. |
