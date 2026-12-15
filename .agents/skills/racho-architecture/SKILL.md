---
name: Rachô Architecture
description: Architecture rules and review checklist for Rachô — modular monolith, feature-first evolution, dependency boundaries, domain purity, cohesion/coupling and ADRs. Use before adding modules, moving files, introducing abstractions or reviewing architectural changes.
---

# Rachô Architecture

Rachô é um monólito modular web-first mantido por uma pessoa: simplicidade sustentável vence
sofisticação. Nada de microserviços, Kubernetes, filas, Redis ou event streaming sem necessidade
comprovada. Leia `docs/ARCHITECTURE.md` e `docs/DECISIONS.md` antes de mudanças estruturais.

## Camadas e fronteiras (verificadas automaticamente)

```
src/domain/      domínio financeiro puro (dinheiro, rateio, ledger, Pix) — sem Angular/infra
src/model.ts     tipos compartilhados de domínio/contrato (usado por src e server)
src/app/         apresentação + aplicação + estado/offline (Angular)
  home/          shell autenticado (dashboard, grupos, modais) — legado; extrair componentes
  expense/ settle/ reports/ transfer/   features do núcleo
  public/        calculadoras, conteúdo, SEO, handoff de cálculo
  shared/        utilitários de UI/plataforma sem regra de negócio
  core/          (alvo) auth/config/guards/interceptors/errors/platform
src/styles/public.scss  estilos globais das páginas públicas
server/          API local Node + PGlite (HTTP, validação Zod, RLS, migrações)
tests/           Playwright (E2E, sync, público, a11y)
```

Regras impostas por `depcruise` (`.dependency-cruiser.cjs`) e ESLint:

- `src/domain` não importa Angular, Dexie, RxJS, Zod, servidor, UI nem APIs de browser; consistem em
  funções puras/tipos determinísticos.
- `src/` não importa `server/`; `server/` não importa UI (`src/app`, `src/main`), só domínio/modelo.
- Sem dependências circulares; sem arquivos órfãos (entradas `main.ts`, `main.server.ts`,
  `server/index.ts`, `server/seed.ts` são exceções).
- Código de produção não importa specs; domínio tem regra extra de `no-restricted-imports`.
- `pnpm check:architecture` e `pnpm check:unused` (Knip) fazem parte do quality gate.

## Feature-first: como evoluir sem big-bang

- O layout atual (`src/app/<feature>/`) é aceito; ao criar features novas (ex.: `features/trips`,
  `features/restaurant`, `features/analytics`), use pastas coesas com apenas o necessário
  (`pages/`, `components/`, `services/`, `state/`, `models/`, `data-access/`, `<feature>.routes.ts`).
- Não crie diretórios vazios, barrel files, `shared/utils` gigantes ou camadas cerimoniais.
  Serviço/repository/store só quando houver responsabilidade real (HTTP, persistência, estado
  compartilhado). Casos de uso simples podem viver em funções puras/serviços pequenos.
- Estado local fica local; estado compartilhado só quando necessário; estado derivado é `computed`.
- Componentes não implementam cálculo financeiro crítico: chamam o domínio (`src/domain`) ou
  helpers puros testados (`expense/allocation.ts`, `public/*`).
- Domínio não conhece persistência; API/servidor é autoridade de autorização e integridade.
- Dependência nova exige justificativa (necessidade, manutenção, licença, segurança, tamanho,
  alternativa nativa) — ver `docs/DEPENDENCY_POLICY.md`.

## Revisão arquitetural (checklist)

1. Qual a responsabilidade única do módulo? Está no lugar certo (domínio/aplicação/infra/UI)?
2. Introduziu acoplamento, duplicação, abstração especulativa, interface com uma implementação sem
   benefício, wrapper inútil ou generalização prematura?
3. Existem dependências proibidas/circulares ou conhecimento de detalhes de persistência vazando
   na UI (ou vice-versa)?
4. Cabe em um arquivo/módulo pequeno? Se um arquivo cresceu, o que pode ser extraído sem cerimônia?
5. A decisão é reversível? Se afeta estrutura, segurança, dados ou custo, registre um ADR em
   `docs/decisions/` (índice em `docs/decisions/README.md`) e atualize `docs/DECISIONS.md`/
   `docs/ARCHITECTURE.md`/`docs/ACTIVE_CONTEXT.md`.
6. Testes proporcionais existem e `pnpm validate` + `pnpm check:architecture` + `pnpm check:unused`
   passam.

Critérios de aceitação: zero violações de arquitetura; solução mais simples que atende aos
requisitos; decisão documentada quando estrutural; sem “já que estamos aqui” fora do escopo.
