---
name: Rachô Mobile UX
description: Mobile-first interaction rules for Rachô — bottom navigation, bottom sheets, compact forms, safe areas, virtual keyboard, touch targets, 320px support and adaptive desktop. Use before implementing or reviewing any screen or flow.
---

# Rachô Mobile UX

O Rachô é mobile-first e usado em pé, no bar ou no restaurante, muitas vezes com uma mão só.
Desktop não é mobile esticado: sidebar fixa + área contextual em telas largas.

## Metas de experiência

- Registrar uma despesa simples em ~5–10 s: valor, descrição, pagador, divisão → salvar. Campos
  essenciais primeiro; categoria/data/notas em “Data e detalhes” (progressive disclosure).
- Ação principal ao alcance do polegar; áreas de toque ≥48 px (mínimo absoluto 44 px).
- Nenhuma rolagem horizontal acidental; suporta 320 px de largura sem corte ou overflow.
- Feedback imediato: botões desabilitados durante envio, prévia de valores em tempo real,
  `role="status"`/`aria-live` para mensagens, `role="alert"` para erros.

## Navegação e layout

- Mobile (≤800 px): barra inferior fixa com 4 destinos (Início, Grupos, Atividade, Perfil) + botão
  central “+” de 48 px para nova despesa; `padding-bottom: calc(10px + env(safe-area-inset-bottom))`;
  conteúdo com respiro inferior (`calc(100px + env(safe-area-inset-bottom))`).
- Desktop: sidebar fixa de 224 px com os mesmos destinos e usuário no rodapé; botão “Nova despesa”
  no cabeçalho; atalhos `n` (nova despesa) e `/` (busca/atividade) fora de inputs.
- Páginas públicas: `PublicLayoutComponent`, container 1180 px, cabeçalho compacto em ≤480 px,
  colunas colapsam em ≤920 px, sem overflow em 320 px.
- Safe areas: topo (`env(safe-area-inset-top)`) e base; viewport com `viewport-fit=cover`.

## Modais, bottom sheets e formulários

- Use `<dialog>` nativo (`showModal()`); no mobile vira bottom sheet (raio superior 24 px, padding
  com safe area), fecha com Escape, X ou ação explícita. Foco vai para o primeiro campo útil.
- Formulários em uma coluna; grade de 2 colunas só quando há espaço real (colapsa em ≤520 px ou
  `@container`). Labels visíveis e associados; `inputmode="decimal"` para dinheiro, fonte ≥16 px
  para evitar zoom no iOS, `autocomplete` adequado.
- Chips de seleção usam `aria-pressed`; toggles/checkbox com label clicável; mensagens de erro
  próximas ao campo/ação e sem jargão técnico.
- Não use `autofocus` (regra ESLint de template); foque via código após abrir o diálogo.
- Não use gestos como única forma de ação; sempre haja botão/tecla equivalente.

## Conteúdo e acessibilidade

- Hierarquia clara: H1 único, seções com H2/H3, landmarks (`header`, `main`, `nav`, `footer`),
  skip link em páginas públicas.
- Valores com `money()`, tabulares, alinhados à direita; rótulos textuais junto de cores.
- Contraste AA; foco visível; alvos ≥44 px; ícones Lucide com `aria-hidden`/`alt=""` quando
  decorativos e `aria-label` em botões só de ícone.
- `prefers-reduced-motion` respeitado.
- Textos em pt-BR curtos, humanos, sem emoji; erros dizem o que fazer.

## Procedimento de verificação

1. Para qualquer mudança de UI, rode os testes existentes e `pnpm test:a11y`.
2. Suba `pnpm run dev` (API + app) e capture screenshots com `pnpm run audit:visual` (320, 390,
   1440; claro/escuro) ou use Playwright CLI (`pnpm exec playwright cli open http://localhost:4200`,
   `resize`, `screenshot --full-page`) e inspecione os arquivos.
3. Percorra o fluxo como usuário: criar grupo, nova despesa, editar, acerto Pix, offline/conflito,
   convite, calculadora → grupo. Verifique foco, teclado, estados vazios, erro e loading.
4. Corrija e repita até não haver overflow, corte, sobreposição ou violação de acessibilidade.

Critérios de aceitação: fluxo principal utilizável em 320 px e 390 px sem zoom; desktop
aproveitando o espaço; axe sem violações; screenshots revisados; nenhum botão decorativo sem ação.
