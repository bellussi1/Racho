# Design system — Rachô

Identidade brasileira, contemporânea, minimalista e divertida. Nada de dashboard administrativo,
template genérico ou biblioteca de componentes sem personalização. Referências conceituais: clareza
do Linear, apresentação de grupos do Airbnb, hierarquia de valores da Apple Wallet, simplicidade do
Notion e personalidade moderada do Duolingo — sem copiar marcas.

## 1. Marca

- **Logotipo tipográfico:** palavra `rachô` em Plus Jakarta Sans 800/850, tracking negativo
  (`-0.07em`), minúscula, com o símbolo de porcentagem estilizado (dois pontos + barra inclinada em
  retângulo lima arredondado, inclinado `-12°`). Arquivo: `public/logo.svg`.
- **Slogan:** “Rachou a conta. Resolveu.” / “Mais rolê, menos conta.”
- **Assets gerados por `scripts/generate-assets.mjs`:** `public/icons/icon-192.png`,
  `icon-512.png`, `icon-maskable-512.png` (fundo verde profundo, logo na zona segura),
  `public/apple-touch-icon.png` (180), `public/favicon.ico` (ICO multi-tamanho 16/32/48 gerado
  diretamente de `public/logo.svg`, com cantos arredondados e fundo transparente, empacotado no
  próprio script) e os cards `public/og-*.png` (1200×630).
- **Ilustrações:** `public/rio.svg` (praia carioca com bondinho, guarda-sol e mar) na landing e no
  card de saldo do dashboard; `public/illustrations/{notinha,restaurante,churrasco,casa,viagem}.svg`
  no topo das calculadoras correspondentes (moldura arredondada, paleta tropical e granulação; `casa`
  em 600×600, as demais em 600×530) e usadas para gerar os cards OG/Twitter via `pnpm assets`.

## 2. Tokens (CSS custom properties em `src/styles/index.scss`)

| Token                        | Claro              | Escuro                | Uso                                         |
| ---------------------------- | ------------------ | --------------------- | ------------------------------------------- |
| `--bg`                       | `#f8f9f3`          | `#11241f`             | Fundo da página                             |
| `--paper`                    | `#ffffff`          | `#1a332c`             | Cards, painéis, modais, inputs              |
| `--ink`                      | `#133b30`          | `#effbf3`             | Texto principal                             |
| `--muted`                    | `#50655c`          | `#b5c8c0`             | Texto secundário                            |
| `--line`                     | `#dfe6dd`          | `#38544b`             | Bordas e divisores                          |
| `--soft`                     | `#e9f2df`          | `#28463a`             | Fundos suaves, hover, chips                 |
| `--negative`                 | `#ad3d29`          | `#ffa38e`             | Débitos e erros (sempre com rótulo textual) |
| `--button` / `--button-text` | `#143e31` / `#fff` | `#c3f58a` / `#133a2f` | Ação primária                               |
| `--lime`                     | `#c1f377`          | `#c1f377`             | Marca, destaques, valores em cards escuros  |
| `--mark`                     | `#c1f377`          | `#2f5c49`             | Marca-texto em títulos (`<em>`)             |
| `--green`                    | `#194636`          | `#bff588`             | Suporte                                     |

Constantes da marca: verde profundo `#123d31`/`#163f33` (card de saldo e resultado das calculadoras),
lima `#c1f377`, off-white `#f8f9f3`, grafite `#252A28` (referência). Cores de avatar na landing:
lilás `#d3befc`, coral `#ffa67f`, azul `#8bdcd9`, lima `#c1f686`.

Formulários: nenhum controle visual nativo exposto. Campos de texto/textarea usam tokens
`--field`, `--field-border`, `--field-focus`, `--field-ring` e `--field-inset` (raio 16px, foco
com anel verde-lima, dark mode próprio, `appearance: none`, autofill tratado). `app-select` é um
listbox custom com CVA (teclado, `aria-expanded`, chevron próprio), `app-checkbox` usa caixa lima
com check Lucide, `app-datetime` abre calendário/horário próprios, e upload CSV usa dropzone
custom. Buscas usam wrapper `.search-field` com ícone Lucide e sem cancelamento nativo.

Tema: `ThemeService` global (`src/app/core/theme/theme.service.ts`) com preferência
`light | dark | system` (valor legado `auto` é lido como `system`), salva em `localStorage` e
sincronizada entre abas. `data-theme="light|dark"` em `<html>` quando manual; sem atributo quando
`system` (CSS usa `prefers-color-scheme`). `public/theme-init.js` (externo, CSP `script-src 'self'`)
aplica o tema antes do primeiro paint e atualiza `meta[name="theme-color"]`; o toggle acessível
(`app-theme-toggle`, Sol/Lua) aparece no cabeçalho do app, da landing e das páginas públicas, e o
seletor com as três opções fica no Perfil. `color-scheme` acompanha para controles nativos.

## 3. Tipografia

- Família: **Plus Jakarta Sans Variable** (self-hosted via `@fontsource-variable/plus-jakarta-sans`),
  fallback `sans-serif`. Sem requisições a fontes externas.
- `font-variant-numeric: tabular-nums` global para alinhar valores financeiros.
- Títulos: peso 750–850, tracking `-0.045em` a `-0.07em`; H1 do app `clamp(26px, 3vw, 38px)`;
  H1 de páginas públicas `clamp(34px, 5vw, 56px)`; números de saldo `clamp(32px, 4vw, 52px)`.
- Corpo: 14–16 px, linha 1.55–1.7; textos auxiliares 12–13 px.

## 4. Espaçamento, raios e elevação

- Grid base de 4 px; gaps comuns 8/12/16/22/24 px; padding de página `clamp(18px, 4vw, 40px)`.
- Raios: controles 12–14 px; cards 22–24 px; modais 24 px (bottom sheet no mobile); chips 999 px.
- Sombra apenas em elementos flutuantes (ticket da landing, modais via backdrop).
- Container público: `max-width: 1180px`; shell do app: `max-width: 1540px`, sidebar 224 px.

## 5. Componentes

- **Botões** (`src/styles/index.scss`): `.btn` (primário), `.soft` (secundário suave), `.outline` (borda);
  altura mínima 48 px, raio 14 px, peso 700, `:active { scale(.98) }`. Ícones Lucide 17–21 px.
- **Campos:** `input/select/textarea` com 48 px de altura mínima, fonte 16 px (evita zoom no iOS),
  borda `--line`, raio 12 px. `label` em grid com 8 px de gap. Erros com `role="alert"` e cor
  `--negative`.
- **Cards/painéis:** `.panel` (app) e `.calc-card` (público) com `--paper`, borda `--line`, raio 22–24.
- **Card de destaque:** fundo `#163f33`, valores em `--lime`, texto claro; usado no saldo do
  dashboard e no resultado das calculadoras (`.calc-result`, sticky no desktop).
- **Modal:** `<dialog>` nativo com `showModal()`, backdrop translúcido + blur, fecha com Escape ou X;
  no mobile vira bottom sheet com `env(safe-area-inset-bottom)`.
- **Navegação:** desktop sidebar fixa com destinos Início, Grupos, + (ação central), Atividade,
  Perfil e bloco de usuário no rodapé; mobile barra inferior fixa com 4 destinos e botão central “+”
  de 48 px; safe areas respeitadas. Landing e páginas públicas usam header pill sticky translúcido
  (`color-mix` + `backdrop-filter`, borda `--line` e sombra suave); na landing a navegação central
  é o megamenu “Calculadoras grátis”, com largura total do container do header, 8 rotas agrupadas
  em “Dividir contas” e “Casa e viagem” com descrições curtas (sem âncoras internas); no mobile
  vira menu acessível (`aria-expanded`, fecha com Escape/clique fora, foco volta ao botão) com as
  mesmas rotas, “Entrar” e “Começar grátis”.
- **Chips de seleção:** `.pub-chips button[aria-pressed]` nas calculadoras e `.chips` no modal de
  despesa (consumidores de item).
- **Listas financeiras:** linhas com divisores, valor alinhado à direita, tabular, rótulo textual
  (“Deve”, “Recebe”, “Em dia”, “A confirmar”) além de cor.
- **Estado vazio:** ícone Lucide, título, explicação curta e ação primária.

## 6. Páginas públicas

- `app-public-layout`: cabeçalho (logo, Entrar, Começar grátis), `<main id="conteudo">`, rodapé com
  links internos para calculadoras e institucional, skip link.
- Calculadoras: introdução (kicker, H1 com destaque `<em>`, lead), grid de 2 colunas (formulário +
  resultado), seção de explicação com cards de exemplo e FAQ em `<details>`.
- Conteúdo: `.prose` com largura máxima 780 px, H1/H2/H3, listas, CTA final.
- Responsivo: colunas colapsam em 920 px; campos em 520 px; cabeçalho compacto em 480 px; testado a
  partir de 320 px sem rolagem horizontal.

## 7. Movimento

- Transições curtas (0.15 s) em botões; hover de brilho leve; sem animações decorativas longas.
- Landing: o sublinhado de “conta.” é desenhado com `stroke-dashoffset` (`pathLength="1"`), o copy e a
  cena entram com `rise-in` escalonado e CTA/links têm hover sutil. O `.scene` usa parallax suave em
  `requestAnimationFrame` fora do `NgZone`, atualizando `--scene-progress` para imagem e ticket com
  amplitudes e rotação diferentes; listeners e frames são limpos no destroy.
- Valores de rateio são renderizados em partes `white-space: nowrap` para nunca quebrar “R$ 25,72”
  no meio em colunas estreitas.
- Troca de rotas: `withViewTransitions` (View Transitions API) com fade/deslocamento curto no
  conteúdo, `view-transition-name` para header público/landing (`site-header`) e sidebar/header do
  app (`app-sidebar`/`app-header`), restauração de scroll com `withInMemoryScrolling` e barra de
  progresso de 3 px que aparece apenas se a navegação lazy passar de 120 ms (`App`). Tudo desligado
  por `prefers-reduced-motion`.
- `@media (prefers-reduced-motion: reduce)` desliga transições, animações e smooth scroll, mantendo
  o sublinhado visível e a cena estática.

## 8. Acessibilidade (WCAG 2.2 AA)

- Alvos de toque ≥ 44–48 px (botões, inputs, ícones).
- Foco visível global: `outline: 3px solid #4088cc; outline-offset: 2px`.
- Contraste verificado por axe-core (`tests/a11y.spec.ts`) nas 13 páginas públicas (claro e escuro)
  e nos fluxos do app (login, dashboard, grupo, despesa, acerto, relatório).
- Nomes acessíveis incluem o texto visível (ex.: botão de sync tem nome “Sincronizar: Em dia”).
- Ícones decorativos com `alt=""`; QR Codes e ilustrações com `alt` descritivo.
- Títulos hierárquicos, landmarks (`header`, `main`, `nav`, `footer`), skip link nas páginas públicas,
  `aria-live` em resultados de cálculo e mensagens de status.
- Teclado: atalhos `n` (nova despesa) e `/` (buscar/atividade) no app; `Escape` fecha modais nativos.

## 9. Voz e microcopy

- Curta, calorosa, brasileira, sem emoji. “Quem vai dividir com você?”, “As despesas aparecerão
  aqui.”, “O registro não envia dinheiro. O saldo muda quando o recebedor confirmar.”, “Você revisa
  nomes e valores antes de salvar.”
- Erros explicam o que fazer: “As porcentagens precisam somar 100%.”, “Confira a chave Pix. Em
  telefones inclua o código do país, como +55.”
- Nunca culpar ou expor quem deve; o tom é de combinado entre amigos.

## 10. Verificação visual

Screenshots em `screenshots/` (gerados por `scripts/visual-audit.mjs`): landing, calculadoras e
conteúdo em 320/390/1440 px, claro/escuro; app (login, grupo, despesa, acerto, dashboard) em
390/1440 px, claro/escuro. A auditoria desta sessão corrigiu: quebra do cabeçalho em 320 px, destaque
de título ilegível no tema escuro, prefixo “R$” quebrando no modal de despesa e contraste do CTA das
páginas de conteúdo.
