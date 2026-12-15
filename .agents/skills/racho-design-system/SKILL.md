---
name: Rachô Design System
description: Rachô's visual identity, design tokens, typography, surfaces, buttons, forms, states and light/dark theming. Use when creating or reviewing UI, choosing colors/spacing/components, or updating docs/DESIGN_SYSTEM.md.
---

# Rachô Design System

Identidade brasileira, contemporânea, minimalista e divertida — premium sem parecer template de IA
ou dashboard administrativo. Referência conceitual: clareza do Linear, grupos do Airbnb,
hierarquia de valores da Apple Wallet, simplicidade do Notion, personalidade moderada do Duolingo.
Nunca copie marcas ou interfaces de terceiros.

## Tokens (fonte: `src/styles/index.scss`)

Use sempre `var(--token)`; não espalhe cores hexadecimais arbitrárias em componentes.

| Token                        | Claro              | Escuro                | Uso                                     |
| ---------------------------- | ------------------ | --------------------- | --------------------------------------- |
| `--bg`                       | `#f8f9f3`          | `#11241f`             | Fundo                                   |
| `--paper`                    | `#ffffff`          | `#1a332c`             | Cards, painéis, inputs, modais          |
| `--ink`                      | `#133b30`          | `#effbf3`             | Texto principal                         |
| `--muted`                    | `#50655c`          | `#b5c8c0`             | Texto secundário                        |
| `--line`                     | `#dfe6dd`          | `#38544b`             | Bordas/divisores                        |
| `--soft`                     | `#e9f2df`          | `#28463a`             | Hover/chips/fundo suave                 |
| `--negative`                 | `#ad3d29`          | `#ffa38e`             | Débito/erro (sempre com rótulo textual) |
| `--button` / `--button-text` | `#143e31` / `#fff` | `#c3f58a` / `#133a2f` | Ação primária                           |
| `--lime`                     | `#c1f377`          | `#c1f377`             | Marca e valores em cards escuros        |
| `--mark`                     | `#c1f377`          | `#2f5c49`             | Destaque `<em>` em títulos públicos     |

Marca: verde profundo `#123d31`/`#163f33` (card de saldo/resultado), lima `#c1f377`, off-white
`#f8f9f3`, grafite `#252A28` (referência). Logo: `public/logo.svg`; ilustração: `public/rio.svg`.
Tema via `data-theme="auto|light|dark"` com `prefers-color-scheme` para automático.

## Tipografia e números

- Plus Jakarta Sans Variable (self-hosted). Títulos 750–850 com tracking negativo; corpo 14–16 px,
  linha 1.55–1.7; auxiliares 12–13 px.
- `font-variant-numeric: tabular-nums` é obrigatório para valores; use `money()` (domínio/UI) e
  nunca formate moeda manualmente com `toFixed`.
- Valores em cards escuros (`.balance`, `.calc-result`) usam `--lime`; nunca use só cor para
  indicar débito — inclua “Deve”, “Recebe”, “Em dia”.

## Componentes e padrões

- Botões globais: `.btn` (primário), `.soft` (secundário), `.outline` (borda); altura ≥48 px, raio
  14 px, peso 700. Campos: altura ≥48 px, fonte 16 px, raio 12 px, borda `--line`.
- Cards: `.panel` (app) e `.calc-card` (páginas públicas), `--paper` + borda `--line`, raio 22–24.
- Resultado de calculadora e saldo: card verde escuro `#163f33` com valor `--lime`.
- Modal: `<dialog>` nativo; bottom sheet no mobile (≤620 px) com `env(safe-area-inset-bottom)`.
- Páginas públicas: `src/styles/public.scss` (`.calc-intro`, `.calc-layout`, `.calc-result`, `.pub-info`,
  `.prose`, `.pub-faq`) + `PublicLayoutComponent` (cabeçalho, skip link, rodapé com links internos).
- Estados: vazio com ícone + título + explicação + ação; loading com texto curto ou skeleton sem
  layout shift; erro com `role="alert"` e orientação do que fazer.

## Regras

1. Reutilize componentes/padrões existentes antes de criar novos; crie componente reutilizável só
   quando houver segunda necessidade real ou contrato visual definido (Button, Input, Currency
   Input, Select, Dialog, Bottom Sheet, Empty State, Amount Display, Balance Indicator etc. —
   `docs/DESIGN_SYSTEM.md` lista o catálogo planejado).
2. Evite: excesso de gradientes, glassmorphism, sombras pesadas, pills em tudo, emoji no lugar de
   ícone, badges decorativos, animações lentas, layout shifting, ícones inconsistentes (use Lucide).
3. Use progressive disclosure (detalhes avançados em `<details>`/seções secundárias).
4. Acessibilidade: contraste WCAG AA (axe verde em claro e escuro), foco visível global
   (`outline: 3px solid #4088cc; outline-offset: 2px`), áreas de toque ≥44–48 px, `aria-label` em
   botões só de ícone, nomes acessíveis contendo o texto visível.
5. Movimento curto (0.15 s) e funcional; `prefers-reduced-motion` desliga transições/animações.
6. Tailwind **não** está configurado neste repositório; use SCSS + tokens. Se propuser migração,
   registre ADR e faça-a isoladamente — não misture com feature.

## Verificação visual obrigatória

```bash
pnpm run audit:visual   # requer API + dev server (ou AUDIT_BASE_URL para preview)
pnpm run test:a11y      # axe WCAG 2.2 AA (Playwright)
```

Inspecione screenshots em 320×568, 390×844 e 1440×900, temas claro e escuro; verifique ausência de
overflow horizontal, texto cortado, sobreposição e estados vazios/erro. Registre mudanças de design
em `docs/DESIGN_SYSTEM.md`.
