# Registro de agentes e subagentes

Definições em `.opencode/agents/racho-*.md` (frontmatter = descrição, modo, modelo, permissões;
corpo = system prompt). Configuração do projeto em `opencode.json` (`default_agent:
racho-orchestrator`, MCPs e permissões globais do workspace). Agentes built-in preservados: `build`,
`plan`, `explore`, `general` (e `repo-scan` global legado em `~/.config/opencode/opencode.json`).

**Reconhecimento verificado:** `opencode-cli debug agents` lista os 18 agentes `racho-*` com modo e
modelo abaixo (26 agentes no total). **Smoke tests de delegação** executados em 2026-12-15:
`racho-researcher` (Context7/Angular), `racho-documentation` (auditoria factual) e
`racho-security-auditor` (revisão de autorização/RLS) — resultados registrados em
`docs/ACTIVE_CONTEXT.md` e no relatório de setup.

## Mapeamento de modelos (nomes pedidos × modelos reais disponíveis)

Os nomes “Astra 6.3 Medium/Low” e “Sol 6.2 Medium” não existem neste ambiente. Resolvidos a partir
de `opencode models` / metadados (`tools.opencode.models`):

| Papel                | Modelo configurado          | Variante | Custo metadata (in/out) | Racional                                                                   |
| -------------------- | --------------------------- | -------- | ----------------------- | -------------------------------------------------------------------------- |
| Capaz (“Medium/Mid”) | `opencode-go/glm-5.4`       | `#high`  | 1.4 / 4.4               | Decisões arquiteturais, finanças, segurança, revisão, design, orquestração |
| Econômico (“Low”)    | `opencode-go/glm-5.3-flash` | `#low`   | 0.15 / 0.5              | Implementação rotineira, docs, QA, infraestrutura, pesquisa                |

Outros modelos ativos disponíveis (não usados por padrão): `deepseek-v4.1-flash` (0.15/0.6, já
usado pelo `repo-scan` global), `glm-5.3` (1.4/4.4), `glm-5.4#max`, `hy4-flash` (0.07/0.281) e
modelos `opencode/*-free`. Variantes `low/high/max` existem em `glm-5.4` e `glm-5.3-flash`.

## Agentes

| Agente                        | Modo              | Modelo            | Responsabilidade                                                           | Skills principais                                                                                       | MCPs / ferramentas                                                     | Permissões (resumo)                                                                       |
| ----------------------------- | ----------------- | ----------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `racho-orchestrator`          | primary (default) | glm-5.4#high      | Arquitetura, contratos, delegação, integração, revisão final               | `racho-orchestrator` + específicas                                                                      | Todos os MCPs permitidos; subagentes                                   | Herda permissões do projeto (edit amplo no workspace; `git push`/deploy ask; `.env` deny) |
| `racho-researcher`            | subagent          | glm-5.3-flash#low | Pesquisa técnica somente leitura (Context7, DeepWiki, web, GitHub leitura) | —                                                                                                       | Context7, DeepWiki, angular-cli, websearch/webfetch, GitHub/CF leitura | **edit deny, shell deny, subagent deny**; MCP de escrita negado; `supabase_*` negado      |
| `racho-frontend`              | subagent          | glm-5.3-flash#low | UI Angular, componentes, formulários, estilos, testes de UI                | angular-developer, racho-code-standards, racho-design-system, racho-mobile-ux, racho-seo, racho-testing | angular-cli, context7, playwright-cli                                  | edit/shell no workspace (herda regras do projeto)                                         |
| `racho-designer`              | subagent          | glm-5.4#high      | Direção de arte, design system, revisão visual, usabilidade                | frontend-design, web-design-guidelines, racho-design-system, racho-mobile-ux, racho-seo                 | playwright-cli, chrome-devtools                                        | edit/shell no workspace                                                                   |
| `racho-backend`               | subagent          | glm-5.3-flash#low | API, validação, autorização, integrações                                   | racho-api-contracts, racho-security, racho-database-standards, racho-code-standards, supabase           | context7, supabase (quando autenticado)                                | edit/shell                                                                                |
| `racho-financial-engineer`    | subagent          | glm-5.4#high      | Domínio financeiro puro, rateios, ledger, PBT                              | racho-financial-engine, racho-testing, racho-code-standards                                             | —                                                                      | edit/shell                                                                                |
| `racho-database`              | subagent          | glm-5.4#high      | Schema, constraints, índices, RLS, migrations, transações                  | supabase-postgres-best-practices, racho-database-standards, racho-security, racho-api-contracts         | supabase (quando autenticado), context7                                | edit/shell; proibido tocar Supabase remoto sem aprovação (regra de prompt)                |
| `racho-offline`               | subagent          | glm-5.4#high      | Dexie, fila, sync, reconciliação, conflitos, retry                         | racho-offline-sync, racho-platform, racho-testing                                                       | playwright-cli                                                         | edit/shell                                                                                |
| `racho-mobile`                | subagent          | glm-5.3-flash#low | PWA, Capacitor, adaptadores, deep links, permissões, assets                | racho-platform, racho-mobile-ux, racho-testing                                                          | playwright-cli, chrome-devtools                                        | edit/shell                                                                                |
| `racho-security-auditor`      | subagent          | glm-5.4#high      | Auditoria independente de segurança, testes negativos, ameaças             | racho-security, racho-code-review, racho-devsecops                                                      | shell para testes; GitHub/CF leitura                                   | **edit deny, subagent deny**; MCP de escrita negado; `supabase_*` negado                  |
| `racho-qa`                    | subagent          | glm-5.3-flash#low | Testes, regressões, casos extremos, evidências                             | racho-testing, racho-code-review, racho-pix, racho-financial-engine                                     | playwright-cli, chrome-devtools                                        | edit/shell (testes; produção só se autorizado no contrato)                                |
| `racho-performance-auditor`   | subagent          | glm-5.3-flash#low | Core Web Vitals, bundle, rendering, cache, queries; medir antes/depois     | racho-performance, web-perf                                                                             | chrome-devtools, angular-cli, shell                                    | **edit deny, subagent deny**                                                              |
| `racho-infrastructure`        | subagent          | glm-5.3-flash#low | Cloudflare, GitHub Actions, ambientes, deploy com aprovação                | racho-devsecops, cloudflare, workers-best-practices, racho-platform, supabase                           | personal_cloudflare_api (leitura), personal_github (leitura), context7 | edit/shell no escopo de infra; sem deploy/push                                            |
| `racho-documentation`         | subagent          | glm-5.3-flash#low | README, ADRs, docs, setup, troubleshooting, status/Active Context          | racho-git-workflow, específicas sob demanda                                                             | —                                                                      | edit/shell                                                                                |
| `racho-code-quality`          | subagent          | glm-5.3-flash#low | ESLint, Prettier, TypeScript, convenções, código morto, gates              | racho-code-standards, racho-architecture, racho-devsecops                                               | shell                                                                  | edit/shell; não altera regras globais sem autorização                                     |
| `racho-architecture-reviewer` | subagent          | glm-5.4#high      | Revisão de arquitetura, fronteiras, acoplamento, complexidade              | racho-architecture, racho-code-review                                                                   | shell (check:architecture/typecheck), GitHub/CF leitura                | **edit deny, subagent deny**; MCP de escrita negado                                       |
| `racho-devsecops`             | subagent          | glm-5.3-flash#low | Workflows, hooks, supply chain, segredos, CI/CD, deploy prep               | racho-devsecops, racho-git-workflow, racho-security                                                     | shell, GitHub/CF leitura                                               | edit/shell no escopo; **subagent deny**; GitHub MCP escrita negado; sem push/deploy       |
| `racho-code-reviewer`         | subagent          | glm-5.4#high      | Revisão independente, severidade, critérios, regressões                    | racho-code-review, racho-code-standards, racho-security + domínio                                       | shell (testes), GitHub/CF leitura                                      | **edit deny, subagent deny**; MCP de escrita negado                                       |

Legenda de permissões: o OpenCode aplica primeiro a política base (tudo permitido; leitura de `.env`
ask), depois as permissões do projeto (`opencode.json`) e por último as do agente. O projeto nega
leitura de `.env`/`.env.*`/`*.pem`/`*.key` (exceto `.env.example`), nega edição de `.git/**`,
`node_modules/**`, `dist/**`, nega `rm -rf /*` e `git push --force*`, e pede aprovação (`ask`) para
`git push`, `publish`, `supabase db push/reset/functions deploy/config push` e `wrangler deploy`.
Mesmo com `edit deny`, um agente com `shell` tecnicamente pode escrever via comandos; o system
prompt de cada auditor/revisor proíbe edições e a revisão independente é feita sobre o diff.

## Delegação recomendada

- **Orquestrador** distribui; cada tarefa tem um dono e arquivos delimitados.
- **Domínio financeiro:** `racho-financial-engineer` implementa + `racho-code-reviewer` revisa;
  `racho-qa` adiciona property tests faltantes se necessário.
- **Backend/API:** `racho-backend` (rotas/validação) ou `racho-database` (schema/RLS/migrations);
  `racho-security-auditor` revisa quando envolver autorização/superfície sensível.
- **UI:** `racho-designer` define/revisa direção e `racho-frontend` implementa; para dúvidas de
  comportamento mobile usar `racho-mobile-ux` via `racho-designer`/`racho-frontend`.
- **Offline/sync:** `racho-offline`; E2E multi-dispositivo com `racho-qa`.
- **Plataforma/PWA:** `racho-mobile`; **infra/CI:** `racho-infrastructure` ou `racho-devsecops`.
- **Docs:** `racho-documentation`; **qualidade mecânica:** `racho-code-quality`.
- **Pesquisa:** `racho-researcher` (somente leitura) antes de decidir APIs/arquitetura.

Não ative todos ao mesmo tempo: apenas agentes com trabalho relevante e independente. Tarefas que
editam o mesmo arquivo são sequenciais. O prompt de cada agente já contém contrato de retorno
(status, arquivos, decisões, comandos/resultados reais, falhas/bloqueios, próximos passos).
