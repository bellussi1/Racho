# Política de dependências e supply chain — Rachô

## Regras

1. **Gerenciador único:** pnpm 10.28.1 (`packageManager`) com `pnpm-lock.yaml` versionado;
   instalação reproduzível com `pnpm install --frozen-lockfile` (CI) e `.npmrc` com
   `engine-strict=true`. Node fixado em `.node-version` (24.13.0) e `engines`.
2. **Build scripts:** pnpm 10 bloqueia scripts de instalação por padrão. Permitidos explicitamente
   em `package.json > pnpm.onlyBuiltDependencies`: `esbuild`, `@parcel/watcher`, `lefthook`.
   Ignorados: `lmdb`, `msgpackr-extract` (opcionais; build/testes passam sem eles).
3. **Antes de adicionar dependência**, avalie e registre no PR/relatório: necessidade real,
   manutenção/atividade, licença, segurança, tamanho no bundle, compatibilidade com Angular 21/Node
   24/pnpm, dependências transitivas, alternativa nativa e impacto em `angular.json` budgets.
   Prefira APIs nativas/Web (ex.: `crypto.randomUUID`, `fetch`, `navigator.clipboard`, `dialog`).
   Não adicione dependência para operação trivial nem duas bibliotecas para a mesma função.
4. **Versões:** faça commit do lockfile; atualizações via Dependabot (semanal, agrupado: Angular
   separado; dev minor/patch; GitHub Actions). Majors de Angular/TypeScript exigem migração
   planejada (ignorados no Dependabot). Não use `pnpm audit fix --force` nem overrides forçados sem
   validar compatibilidade e rodar a suíte completa.
5. **Auditoria:** `pnpm check:security` = `pnpm audit --prod --audit-level high` (bloqueante no CI
   e local). `pnpm check:security:full` inclui devDependencies (relatório). Dependency Review no PR
   (`fail-on-severity: high`), CodeQL (javascript-typescript, `security-extended`) em repositório
   público, Gitleaks para segredos. Sem ferramentas redundantes: OSV-Scanner/Semgrep foram
   adiados (sobreposição e necessidade de token/serviço).
6. **Licenças:** dependências atuais são de licenças permissivas (MIT/Apache-2.0/ISC/BSD — Angular,
   RxJS, Dexie, Zod, Lucide, papaparse, qrcode, Plus Jakarta Sans OFL, Playwright Apache-2.0,
   Vitest MIT, fast-check MIT, ESLint MIT, Prettier MIT, Knip ISC, dependency-cruiser MIT,
   Lefthook MIT, commitlint MIT, lint-staged MIT, Angular ESLint MIT). Verificar licença antes de
   adicionar e registrar exceções (copyleft forte exige revisão). Não copiar código de terceiros
   sem checar licença/procedência.
7. **Segredos:** nunca em dependências/config versionada; use variáveis de ambiente/`{env:VAR}`;
   `pnpm check:secrets` + Gitleaks.
8. **Ferramentas de qualidade fixadas por major** no `package.json`/lockfile e GitHub Actions por
   tag principal (`@v4`, `@v3`); para maior rigor futuro, fixar Actions por SHA revisado. MCPs:
   Angular CLI local 21.2.33 (workspace), `chrome-devtools-mcp@1.16.0` (pinado), Context7/DeepWiki
   remotos, Supabase remoto por URL de projeto. Skills externas copiadas com origem/licença em
   `docs/SKILLS_REGISTRY.md`.

## Situação atual (2026-12-15)

- **Produção (`pnpm audit --prod`):** nenhuma vulnerabilidade conhecida.
- **Completo (`pnpm audit`, inclui dev):** **29 alertas** (8 moderate, 21 high), todos no `tar`
  transitivo de `@angular/cli > pacote > tar` (toolchain de build/dev; não vai para o runtime do
  app). Mitigação atual: não expor o toolchain a inputs não confiáveis; aguardar correção upstream
  do Angular CLI/pacote; **não** forçar override de `tar@8` sem validar a compatibilidade do
  pacote. Reavaliar em cada atualização do Angular CLI/Dependabot e registrar mudanças aqui.
- Dependências de runtime do produto (bundle): Angular, RxJS, tslib, Dexie, Zod, Lucide,
  papaparse, qrcode, Plus Jakarta Sans, Capacitor core (shells). Vigiar tamanho no build
  (~506 kB brutos / 141 kB gzip iniciais; budgets em `angular.json`).

## Procedimento de atualização

1. `pnpm outdated` / PR do Dependabot; ler changelog/migração (Context7 quando biblioteca).
2. Atualizar em branch própria; `pnpm install`; rodar `pnpm validate`, `pnpm test:api`,
   `pnpm build`, `pnpm test:e2e:chromium` e `pnpm check:security` (+ `:full` para relatório).
3. Conferir tamanho do bundle/budgets e comportamento visual (screenshots) quando Angular/UI mudar.
4. Commits `chore(deps): ...` separados de mudanças funcionais; atualizar lockfile e docs se a
   política/riscos mudarem.
