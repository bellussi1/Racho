# Active Context — Rachô

Última atualização: 2026-12-15 (sessão de continuação após o MVP herdado).

## Estado atual

Produto executável localmente com núcleo funcional + páginas públicas SSG + PWA + auditoria de
acessibilidade/visual + documentação operacional. Build de produção validado em Chromium, Firefox e
WebKit (15 E2E cada), 24 testes unitários e 2 testes de API passando.

### O que foi feito nesta sessão

1. **Build destravado:** `App` herdado chamava `actor`, `personName`, `toggleExpense` e
   `NgTemplateOutlet` ausentes; import de fonte apontava para arquivo inexistente (`latin.css`).
2. **Roteamento e SSG:** `App` raiz com `<router-outlet>`; shell autenticado movido para
   `src/app/home/home.component.*`; 12 páginas públicas novas + `/`; `@angular/ssr` com
   `outputMode: "static"` e `RenderMode.Prerender` para 13 rotas; `Store`/`HomeComponent` seguros
   para SSR; sem hydration (cliente re-renderiza).
3. **Páginas públicas:** `PublicShellComponent`, `SeoService` (title, description, canonical, OG,
   Twitter, JSON-LD FAQ/Breadcrumb/WebApplication), 6 calculadoras reais
   (`equal-split`, `item-split` para restaurante e por item, `churrasco`, `house-split` para
   aluguel/casal/república, `travel`) e páginas de conteúdo (`alternativa-splitwise`, `ajuda`,
   `privacidade`, `termos`). Todas convertem o cálculo em grupo real via `HandoffService`.
4. **PWA/SEO:** `manifest.webmanifest`, ícones 192/512/maskable + apple-touch + `og-image.png`
   (script `generate-assets.mjs`), `ngsw-config.json` + `provideServiceWorker`, `index.html` pt-BR
   com metas, `robots.txt`, `sitemap.xml`, `_headers`.
5. **Bug de produção corrigido:** `import('qrcode').toDataURL` falhava no bundle AOT; criado
   `src/app/shared/qr.ts` (`qrDataUrl`) usado em acerto e convite.
6. **Auditoria visual:** screenshots em 320/390/1440 px, claro/escuro; corrigidos cabeçalho em
   320 px, destaque de título no escuro (`--mark`), prefixo “R$” no modal e contraste do CTA das
   páginas de conteúdo.
7. **Acessibilidade:** `tests/a11y.spec.ts` com axe WCAG 2.2 AA; corrigido nome acessível do botão
   de sincronização (“Sincronizar: Em dia”) e contraste do CTA. Tudo verde.
8. **Scripts:** `dev.mjs`, `preview.mjs`, `visual-audit.mjs`, `perf-audit.mjs`; `package.json` com
   scripts de teste/build/preview; Playwright com `webServer` automático e workers=1.
9. **Testes:** `tests/public.spec.ts` (8 E2E), `handoff.service.spec.ts`,
   `app.routes.spec.ts`, `proportional` no domínio, QR de convite no `sync.spec.ts`.
10. **Docs:** `AGENTS.md`, `README.md`, `.env.example`, `.github/workflows/ci.yml`, e os docs em
    `docs/` (produto, arquitetura, design, decisões, status, matriz de testes, deploy, este arquivo).

## Decisões-chave para retomar

- Dinheiro = centavos inteiros + BigInt; domínio puro em `src/domain`.
- API local = Node + PGlite com RLS; produção bloqueada por falta de credenciais/adaptação.
- Páginas públicas: adicionar nova rota exige entrada em `app.routes.ts`, `PUBLIC_PAGES` e
  `public/sitemap.xml`, além de `SeoService.apply` no componente (teste de paridade acusa se faltar).
- `SITE_URL` é `https://racho.app.br` (placeholder) — trocar em todos os lugares listados no AGENTS.
- `qrcode` sempre via `qrDataUrl`.
- Sem hydration; não usar `window`/`localStorage` sem guarda em construtores.

## Próximos passos recomendados

1. Backend público: PostgreSQL gerenciado/Supabase + deploy da API + auth Google/magic link.
2. Domínio real (`SITE_URL`) + deploy Cloudflare Pages + validar `_headers`/CSP.
3. Base URL de API para Capacitor + plugins oficiais + builds nativos (JDK 21/SDK; macOS).
4. Funcionalidades pendentes: recorrências, parcelamento na UI, OCR opcional, multi-moeda,
   notificações, restauração de backup JSON, anexos privados.
5. Qualidade: ESLint/Prettier no código herdado, testes de componente com TestBed, validar CI no
   GitHub, Lighthouse/INP de campo.

## Ambiente e processos

- Windows 11; Node 24.13.0; npm 11.6.2; Playwright com Chromium/Firefox/WebKit instalados.
- JDK 1.8 (bloqueia Android); sem Android SDK; sem macOS/Xcode; sem Docker necessário.
- API local escuta `127.0.0.1:8787` com dados em `.racho-data/` (ignorado pelo git).
- Os testes E2E podem subir API/dev server sozinhos via `webServer` do Playwright
  (`reuseExistingServer: true`).
- Logs e `screenshots/` são ignorados pelo git (`*.log`, `/screenshots/`).

## Comandos rápidos

```powershell
npx.cmd vitest run
npx.cmd tsx --test server/api.test.ts
npx.cmd ng build
E2E_BASE_URL=http://localhost:4300 npx.cmd playwright test --project=chromium   # com preview + API
```
