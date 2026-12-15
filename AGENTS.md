# AGENTS.md — Rachô

Guia operacional para agentes que trabalharem neste repositório. Leia este arquivo e
`docs/ACTIVE_CONTEXT.md` antes de editar. O produto, as decisões e o estado real estão em `docs/`.

## O que é

Rachô é um aplicativo brasileiro (pt-BR, BRL) para dividir despesas compartilhadas: grupos, despesas
com rateios exatos, saldos, acertos via Pix, funcionamento offline, importação/exportação e
calculadoras públicas indexáveis. O app não movimenta dinheiro.

## Stack e mapa

- `src/` — Angular 21 standalone + signals + Reactive Forms + SCSS com design tokens.
  - `src/domain/` — motor financeiro puro (sem Angular/Supabase): `money.ts`, `ledger.ts`, `pix.ts`.
  - `src/app/home/` — shell autenticado (dashboard, grupos, modais).
  - `src/app/expense|settle|reports|transfer/` — modais de despesa, acerto Pix, relatórios, import/export.
  - `src/app/public/` — calculadoras e páginas públicas (SSG/SEO), `seo.ts`, `site.ts`, `handoff.ts`.
  - `src/app/store.ts` — estado, cache IndexedDB (Dexie), fila offline e sincronização.
  - `src/app/shared/qr.ts` — interop do `qrcode` (CJS) para dev e produção.
  - `src/public.scss` — estilos globais das páginas públicas; `src/styles.scss` — tokens e base.
- `server/` — API local Node HTTP + PGlite (`api.ts`), validação Zod (`validation.ts`), migração SQL
  com RLS (`migrations/001.sql`), testes (`api.test.ts`), seed/demo.
- `tests/` — Playwright: `flows`, `sync` (offline/conflito/convite), `public` (calculadoras/SEO), `a11y` (axe).
- `scripts/` — `dev.mjs`, `preview.mjs`, `generate-assets.mjs`, `visual-audit.mjs`, `perf-audit.mjs`.
- `android/`, `ios/` — projetos Capacitor gerados (não publicados; veja `docs/DEPLOYMENT.md`).
- `public/` — ícones, manifest, OG image, robots, sitemap, `_headers`.
- `docs/` — fonte de verdade de produto, arquitetura, design, segurança e status.

## Comandos

No Windows deste ambiente, `npm.ps1`/`npm` podem ser bloqueados por ExecutionPolicy; use
`npm.cmd`/`npx.cmd` ou `cmd /c "npm ..."`.

| Comando | Função |
| --- | --- |
| `npm run dev` | Sobe API (8787) + `ng serve` (4200) juntos. |
| `npm run api` | Só a API local (PGlite em `.racho-data`). |
| `npm run build` | Build de produção com prerender (13 rotas), PWA e service worker. |
| `npm run preview` | Serve `dist/racho/browser` em 4300 com proxy `/api` (requer build + API). |
| `npm run test:unit` | Vitest (`src/**/*.spec.ts`): domínio, CSV, rotas/SEO, handoff. |
| `npm run test:api` | `node:test` da API com bancos descartáveis. |
| `npm run test:e2e` | Playwright (sobe API/dev server se necessário). `E2E_BROWSERS` escolhe browsers. |
| `npm run assets` | Regera ícones PWA, apple-touch-icon e OG image a partir do logo. |
| `npm run audit:visual` | Captura screenshots em `screenshots/` (requer API + dev server). |
| `npm run seed:demo` | Cria conta/grupo de demonstração (requer `DEMO_LOGIN`/`DEMO_PASSWORD` e API ativa). |

## Invariantes que não podem quebrar

1. **Dinheiro é inteiro em centavos.** Nunca use float para valores monetários. Cálculos com
   produto/fração usam BigInt (`split`, `convert`, `restaurant`, `proportional`). A soma dos
   pagamentos e a soma das parcelas de cada despesa fecham com o total; a soma dos saldos é zero.
2. **Domínio puro.** `src/domain` não importa Angular, rede, storage nem relógio.
3. **Servidor é a autoridade.** Toda escrita passa por `writeSchema` + `checkChanges` e por RLS
   (`racho_member`). Nunca desabilite RLS nem confie só no cliente.
4. **Concorrência.** PUT envia `baseVersion` + `operationId`; repetição idempotente devolve a mesma
   revisão; divergência retorna 409. A fila offline nunca sobrescreve conflito em silêncio.
5. **Pix é gerado no cliente** e a chave não é salva nem logada. Acerto só altera saldo com
   `confirmed`.
6. **Páginas públicas** são rotas lazy em `src/app/app.routes.ts`, listadas em
   `PUBLIC_PAGES` (`app.routes.server.ts`) e cobertas por `SeoService.apply` (title, description,
   canonical, OG, JSON-LD). O teste `src/app/app.routes.spec.ts` garante a paridade das listas.
7. **Prerender sem hydration.** O build gera HTML estático por rota; o cliente re-renderiza. Código
   de componentes não pode acessar `window`/`localStorage`/`navigator` no construtor sem guarda
   (`typeof window !== 'undefined'`), pois o prerender roda no servidor.
8. **`qrcode` é CommonJS.** Sempre use `qrDataUrl` de `src/app/shared/qr.ts` em vez de
   `import('qrcode').toDataURL` direto.
9. **`SITE_URL`** em `src/app/public/site.ts` e `index.html`/`public/sitemap.xml`/`robots.txt`/
   `scripts/generate-assets.mjs` usam o placeholder `https://racho.app.br`. Trocar em todos antes
   de publicar com domínio real.
10. **Sem credenciais no repositório.** `.env*` é ignorado, exceto `.env.example`.

## Convenções

- Componentes Angular em arquivos separados (`.component.ts/.html/.scss` ou `.ts/.html` +
  estilos globais para páginas públicas). Componentes novos devem ser pequenos e por feature; o
  `HomeComponent` é o shell legado e não deve crescer sem extrair componentes.
- Textos de interface em pt-BR natural, diretos, sem emoji e sem jargão. Valores com `money()`.
- Acessibilidade: alvos ≥ 44–48 px, foco visível, nomes acessíveis (texto visível incluído no nome
  acessível), contraste WCAG AA, `prefers-reduced-motion`.
- UI nova deve ser verificada no navegador (Playwright/screenshots) em 320 px, 390 px e desktop,
  temas claro e escuro. `tests/a11y.spec.ts` roda axe com WCAG 2.2 AA e deve continuar verde.
- Não adicione dependências sem necessidade justificada. Não há Tailwind/CDK/ESLint configurados
  (ver `docs/DECISIONS.md`).

## Verificação mínima antes de concluir uma mudança

```powershell
npx.cmd vitest run
npx.cmd tsx --test server/api.test.ts
npx.cmd ng build
npx.cmd playwright test --project=chromium
```

Para mudanças visuais, rode também `node scripts/visual-audit.mjs` com API + dev server (ou
aponte `AUDIT_BASE_URL` para o preview) e inspecione os screenshots. Atualize
`docs/IMPLEMENTATION_STATUS.md`, `docs/TEST_MATRIX.md` e `docs/ACTIVE_CONTEXT.md` quando o estado
mudar. Se um processo de servidor foi iniciado por você, encerre-o ao terminar.

## Bloqueios e limites conhecidos

Leia `docs/IMPLEMENTATION_STATUS.md`. Em resumo: não há Supabase/OAuth/Google/magic link reais,
OCR, recorrências, multi-moeda, notificações push, monetização, build Android/iOS (JDK 1.8 e
ambiente macOS ausentes) nem deploy público. Não declare essas partes como prontas.
