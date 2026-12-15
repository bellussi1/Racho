# Rachô

**Rachou a conta. Resolveu.**

Aplicativo brasileiro para dividir despesas entre amigos, casais, colegas e repúblicas. Registra
quem pagou o quê, calcula saldos em centavos exatos, sugere acertos, gera Pix Copia e Cola/QR Code
e funciona offline. Inclui calculadoras públicas gratuitas e indexáveis que viram grupos reais.

> Princípio do produto: **mais rolê, menos conta.** O Rachô não movimenta dinheiro e não tem
> anúncios.

## Estado atual (15/12/2026)

Núcleo funcional real, testado e executável localmente. Ainda **não é um lançamento público**:
veja [Limitações conhecidas](#limitações-conhecidas) e `docs/IMPLEMENTATION_STATUS.md`.

- **OK e verificado:** motor financeiro em centavos inteiros, contas/login/convidadas, grupos e
  convites individuais, despesas com 5 formas de rateio (incluindo comanda por item), acertos com
  Pix e confirmação manual, offline-first com detecção de conflito, histórico versionado,
  importação CSV (Splitwise e genérica), exportação CSV/JSON/impressão, relatórios por grupo,
  PWA instalável com service worker, 13 páginas públicas pré-renderizadas (calculadoras + conteúdo)
  com SEO/JSON-LD/sitemap, testes unitários, de API, E2E em Chromium/Firefox/WebKit e axe WCAG 2.2 AA.
- **Parcial / não implementado:** login Google e magic link, OCR/leitura de recibos, recorrências,
  multi-moeda, notificações, busca avançada, recursos sociais, monetização, builds nativos e deploy
  público da API. Detalhes e motivos em `docs/IMPLEMENTATION_STATUS.md`.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Frontend | Angular 21 (standalone, signals, Reactive Forms), TypeScript strict, SCSS com design tokens, Lucide Icons |
| Dados locais/offline | Dexie (IndexedDB) com fila persistente e reconciliação |
| PWA / SSG | `@angular/service-worker`, Web App Manifest, prerender estático (`outputMode: static`) |
| API local | Node 24 + HTTP nativo, Zod, PGlite (PostgreSQL embutido) com SQL versionado e Row Level Security |
| Multiplataforma | Capacitor 8 (projetos `android/` e `ios/` gerados) |
| Testes | Vitest + fast-check, `node:test`, Playwright, `@axe-core/playwright` |
| Bibliotecas | `qrcode`, `papaparse`, `@fontsource-variable/plus-jakarta-sans` |

## Começando

Pré-requisitos: **Node 24** (testado com 24.13) e npm 11. No Windows, se `npm` for bloqueado por
ExecutionPolicy, use `npm.cmd`/`npx.cmd` ou `cmd /c "npm ..."`.

```bash
npm install
npm run dev        # sobe API em http://127.0.0.1:8787 e app em http://localhost:4200
```

Abra `http://localhost:4200`. Sem credenciais externas, tudo funciona localmente. A API grava em
`.racho-data/` (PGlite). Para rodar separado: `npm run api` e `npm start`.

### Build de produção e pré-visualização

```bash
npm run build      # dist/racho/browser: 13 rotas pré-renderizadas, ngsw, manifest, ícones
npm run api        # em outro terminal
npm run preview    # http://127.0.0.1:4300 servindo o build com proxy /api
```

O `preview` permite testar o service worker, o HTML pré-renderizado e o bundle de produção sem
infraestrutura externa.

### Seed de demonstração (opcional)

Com a API rodando, crie uma conta nova e um grupo de viagem com 5 despesas:

```powershell
$env:DEMO_LOGIN='demo'; $env:DEMO_PASSWORD='uma-senha-local-com-12+'
npm run seed:demo
Remove-Item Env:DEMO_LOGIN, Env:DEMO_PASSWORD
```

## Scripts

| Script | Descrição |
| --- | --- |
| `npm run dev` | API + dev server Angular juntos. |
| `npm run api` | API local (PGlite). |
| `npm run build` | Build de produção com prerender e PWA. |
| `npm run preview` | Servidor estático local do build com proxy `/api`. |
| `npm run test:unit` | Testes Vitest (domínio, CSV, rotas/SEO, handoff). |
| `npm run test:api` | Testes da API/RLS/concorrência com bancos descartáveis. |
| `npm run test:e2e` | Playwright (fluxos, offline/convite, calculadoras, axe). |
| `npm run test:e2e:chromium` | Só Chromium. `E2E_BROWSERS=firefox,webkit` seleciona browsers. |
| `npm run assets` | Regera ícones PWA/OG a partir do logo. |
| `npm run audit:visual` | Captura screenshots de auditoria em `screenshots/`. |
| `node scripts/perf-audit.mjs` | Mede LCP/CLS/long tasks locais no preview. |

Os testes E2E sobem API e dev server automaticamente (ou reutilizam os que já estiverem rodando).
Para rodar contra o build de produção: `E2E_BASE_URL=http://localhost:4300 npx playwright test`.

## Funcionalidades

- **Contas e convidados:** sessão anônima autenticada, conta com login/senha (scrypt), vínculo de
  login ao convidado, sessão de 30 dias, sair com limpeza do cache local.
- **Grupos:** tipos (Amigos, Viagem, Restaurante, Churrasco, Festa, Casa, República, Casal,
  Assinaturas, Personalizado), favoritos, descrição, orçamento, arquivar/reabrir, convites
  individuais via link/QR/WhatsApp com expiração de 7 dias e revogação.
- **Despesas:** múltiplos pagadores, divisão igual, valores exatos, porcentagem, pesos/cotas e
  comanda por item (consumo individual + taxa/desconto proporcionais), categorias, notas, detecção
  de duplicata, editar, anular/restaurar, duplicar.
- **Saldos e acertos:** ledger auditável, simplificação gulosa, acerto parcial/total, Pix estático
  (Copia e Cola + QR) gerado no cliente, estados pendente/confirmado/contestado/revertido, somente
  confirmação altera saldo.
- **Offline-first:** cache IndexedDB, fila de operações com UUID idempotente, sync ao voltar
  online/focar, conflito no mesmo registro exige decisão manual, descarte de alterações locais.
- **Relatórios e dados:** consumo por pessoa, categoria, período, orçamento vs realizado, mudança
  mensal, resumo copiável; importação CSV (Splitwise ou mapeamento manual) com prévia e rejeições;
  exportação CSV, JSON e impressão/PDF.
- **Páginas públicas:** `/dividir-conta`, `/dividir-conta-restaurante`, `/dividir-conta-por-item`,
  `/calculadora-de-churrasco`, `/dividir-aluguel`, `/dividir-gastos-casal`,
  `/dividir-gastos-republica`, `/dividir-viagem`, `/alternativa-splitwise`, `/ajuda`,
  `/privacidade`, `/termos`. Todas calculam de verdade, sem cadastro, e levam o resultado para um
  grupo real.
- **PWA:** manifest, ícones 192/512/maskable, apple-touch-icon, service worker (assets; API não é
  cacheada pelo SW — o offline é responsabilidade do Dexie).

Capturas de auditoria ficam em `screenshots/` (geradas localmente, não versionadas).

## Estrutura

```
src/
  domain/            motor financeiro puro + testes property-based
  app/
    home/            shell autenticado (dashboard, grupos, modais)
    expense/ settle/ reports/ transfer/
    public/          calculadoras, content pages, SEO, handoff
    shared/qr.ts     interop do qrcode
    store.ts         estado + Dexie + fila offline
  styles.scss        tokens e base; public.scss estilos públicos
server/              API local, validação Zod, migração SQL/RLS, testes, seed
tests/               Playwright: flows, sync, public, a11y
scripts/             dev, preview, assets, visual-audit, perf-audit
public/              manifest, ícones, og-image, robots, sitemap, _headers
android/ ios/        projetos Capacitor (não publicados)
docs/                especificação, arquitetura, design, segurança, decisões, status, testes, deploy
```

## Documentação

- [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) — escopo e regras de produto.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — arquitetura, fluxos e estrutura.
- [docs/FINANCIAL_ENGINE.md](docs/FINANCIAL_ENGINE.md) — contrato matemático do dinheiro.
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — identidade, tokens e componentes.
- [docs/SECURITY.md](docs/SECURITY.md) — modelo de ameaças, RLS, privacidade e limites.
- [docs/DECISIONS.md](docs/DECISIONS.md) — decisões arquiteturais e trade-offs.
- [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) — o que está OK, parcial ou bloqueado.
- [docs/TEST_MATRIX.md](docs/TEST_MATRIX.md) — testes executados, resultados e lacunas.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — deploy, Android/iOS, backup, custos, monetização, roadmap.
- [docs/ACTIVE_CONTEXT.md](docs/ACTIVE_CONTEXT.md) — handoff entre sessões.
- [AGENTS.md](AGENTS.md) — guia para agentes que editam o repositório.

## Variáveis de ambiente

Nenhuma é obrigatória para rodar localmente. Todas estão documentadas em `.env.example`:
`RACHO_PORT`, `RACHO_DATA_DIR`, `RACHO_NATIVE`, `DEMO_LOGIN`, `DEMO_PASSWORD`,
`RACHO_PREVIEW_PORT`, `RACHO_API_URL`, `E2E_BASE_URL`, `E2E_BROWSERS`, `AUDIT_BASE_URL`.

## Limitações conhecidas

- A API é um processo Node local com PGlite; **não há deploy público da API** nem adapter para
  PostgreSQL/Supabase gerenciado ou Cloudflare Workers. O frontend estático pode ir para Cloudflare
  Pages, mas precisa de uma API pública para as funções de conta/grupos.
- Login Google, magic link, OCR/recibos, recorrências, parcelamento na UI, multi-moeda, notificações
  push, anexos, comentários/reações, monetização e busca avançada **não estão implementados**.
- Android/iOS: projetos Capacitor gerados, mas o build não foi compilado neste ambiente (JDK 1.8,
  sem Android SDK; iOS exige macOS/Xcode) e falta configurar a URL da API para o shell nativo.
- `SITE_URL` (`https://racho.app.br`) é placeholder até a definição do domínio real.
- Logos, ícones e textos foram criados para o projeto. Licença de distribuição ainda não definida.
