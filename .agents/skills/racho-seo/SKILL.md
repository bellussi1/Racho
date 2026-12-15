---
name: Rachô SEO
description: SEO/AEO/GEO rules for Rachô's public landing and calculator pages — prerender, metadata, canonical, Open Graph, JSON-LD, sitemap, robots, semantic HTML and indexation boundaries. Use when adding or changing public routes/content, metadata or SEO tests.
---

# Rachô SEO

Páginas públicas do Rachô devem ser úteis de verdade, rápidas e indexáveis; grupos, convites,
dados pessoais, páginas autenticadas e despesas **nunca** devem ser indexados.

## Regras de indexação

- Indexável: `/` (landing) e as rotas públicas de calculadora/conteúdo listadas em
  `PUBLIC_PAGES` (`src/app/app.routes.server.ts`): `/dividir-conta`,
  `/dividir-conta-restaurante`, `/dividir-conta-por-item`, `/calculadora-de-churrasco`,
  `/dividir-aluguel`, `/dividir-gastos-casal`, `/dividir-gastos-republica`, `/dividir-viagem`,
  `/alternativa-splitwise`, `/ajuda`, `/privacidade`, `/termos`.
- Não indexável: qualquer estado autenticado (dashboard, grupos, despesas, acertos, histórico) e
  `/api/*` (`public/robots.txt` bloqueia `/api/`). Não criar rotas públicas com dados de grupos ou
  tokens de convite.
- Não criar dezenas de páginas vazias para posicionamento; cada página precisa de ferramenta real
  ou conteúdo substancial e original. Não publicar comparações enganosas/afirmações não verificadas
  sobre concorrentes (ver `/alternativa-splitwise`).

## Arquitetura atual

- Rotas públicas lazy em `src/app/app.routes.ts`; prerender estático Angular (`outputMode: "static"`)
  em `src/app/app.routes.server.ts` (`RenderMode.Prerender` para `PUBLIC_PAGES` e `**` Client).
- `SeoService.apply({ title, description, path, jsonLd? })` em `src/app/core/seo/seo.ts` define
  title, description, robots, canonical absoluto, Open Graph (`og:url/title/description/image/type/
locale/site_name`), Twitter card e JSON-LD (FAQ, Breadcrumb, WebApplication). O `WelcomeComponent`
  aplica SEO da home; páginas de conteúdo/calculadoras aplicam no construtor.
- `SITE_URL = 'https://racho.app.br'` e `OG_IMAGE` em `src/app/core/seo/site.ts` (placeholder até o
  domínio real). `public/sitemap.xml`, `public/robots.txt`, metas padrão em `src/index.html`,
  `public/og-image.png` (gerada por `scripts/generate-assets.mjs`).
- Testes: `src/app/app.routes.spec.ts` (paridade router × `PUBLIC_PAGES`, docs de conteúdo) e
  `tests/public.spec.ts` (título, H1, canonical, `og:url`, rota desconhecida, sem erros de console).

## Checklist para nova página pública

1. Componente standalone com H1 único, HTML semântico (`header`/`main`/`section`/`footer` via
   `PublicLayoutComponent`), conteúdo real em pt-BR e internal links no rodapé quando fizer sentido.
2. Registrar rota lazy em `app.routes.ts` **e** em `PUBLIC_PAGES` (o teste de paridade acusa se
   faltar) e adicionar URL em `public/sitemap.xml` (e links internos em `PublicLayoutComponent`/
   `WelcomeComponent`).
3. Chamar `SeoService.apply` com title (≤ ~60 chars), description útil (~120–160 chars), `path`
   correto e JSON-LD apropriado (`faqJsonLd`, `breadcrumbJsonLd`, `webApplicationJsonLd`).
4. Garantir dados estruturados válidos (sem avaliações falsas nem preços inventados).
5. Adicionar/atualizar testes em `tests/public.spec.ts`; a página entra automaticamente na varredura
   de acessibilidade se adicionada a `PUBLIC_PAGES` do spec.
6. Rodar `pnpm build` e conferir o HTML em `dist/racho/browser/<rota>/index.html` (title, canonical,
   JSON-LD, conteúdo pré-renderizado) e `pnpm test:unit` / `pnpm test:e2e:chromium`.

## Antes de publicar com domínio real

Trocar `https://racho.app.br` em `src/app/core/seo/site.ts`, `src/index.html`, `public/sitemap.xml`,
`public/robots.txt`, `public/_headers`, `scripts/generate-assets.mjs` (rodar `pnpm run assets`);
validar canonical/OG/JSON-LD no HTML gerado e configurar Search Console. Isso é BLOCKED até a
definição do domínio.

## AEO/GEO

Responda perguntas reais em linguagem natural (FAQ em `<details>` + `FAQPage` JSON-LD), exemplos
concretos com números corretos, definições claras e conteúdo que corresponda exatamente ao que a
ferramenta calcula. Nunca inventar citações, avaliações ou dados de mercado.
