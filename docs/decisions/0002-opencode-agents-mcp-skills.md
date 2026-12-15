# 0002 — Setup OpenCode: MCPs, Skills, subagentes e context engineering

- **Status:** Aceita
- **Data:** 2026-12-15
- **Relacionadas:** `opencode.json`, `.opencode/agents/*`, `.agents/skills/*`,
  `docs/MCP_SETUP.md`, `docs/SKILLS_REGISTRY.md`, `docs/AGENT_REGISTRY.md`,
  `docs/CONTEXT_ENGINEERING.md`.

## Contexto

OpenCode Desktop 2.5.1 (V2) neste Windows tinha apenas configuração global mínima (fastsh, plugin
de dashboard, agente global repo-scan, MCPs legados `dalibre`/`cloudflare-api`). Era necessário
preparar MCPs, Skills oficiais e próprias, subagentes especializados, permissões e contexto para
uma execução one-shot de qualidade no Rachô.

## Decisão

- **Configuração do projeto** em `opencode.json` (schema V2): `default_agent: racho-orchestrator`;
  MCPs `angular-cli` (local, `ng mcp --read-only`), `context7`, `deepwiki`, `supabase` (remoto,
  restrito a `project_ref=bafotkzlvrdojmckdlyq`) e `chrome-devtools` (local, `1.16.0` headless,
  isolated, sem telemetria/CrUX); permissões de workspace (deny `.env`/chaves/edição de `.git`,
  `node_modules`, `dist`/`rm -rf /*`/force push; ask para push, publish, Supabase push/config/
  functions deploy e wrangler deploy).
- **Limpeza global:** removidos `dalibre` (ECONNREFUSED em servidor local inexistente) e
  `cloudflare-api` (exigia auth e duplicava `personal_cloudflare_api`) de
  `~/.config/opencode/opencode.json` com backup `.bak-2026-12-15`.
- **MCPs complementares:** `personal_cloudflare_api` cobre Cloudflare Docs + Workers (sem segundo
  servidor); `personal_github` validado e restrito a leitura em agentes somente leitura;
  Exa/Firecrawl/Socket/Figma/Linear/Resend e futuros (Sentry, PostHog, Stripe, RevenueCat, Bitrise,
  Better Stack) adiados por falta de chave/necessidade.
- **Playwright:** CLI + skill (`.agents/skills/playwright-cli`) em vez de MCP, por economia de
  contexto; Chrome DevTools MCP fica como complemento de diagnóstico.
- **Skills externas** (13) copiadas para `.agents/skills/` a partir dos repositórios oficiais
  (angular/skills, supabase/agent-skills, cloudflare/skills, obra/superpowers via clone raso;
  playwright-cli via instalador oficial), com licenças quando disponíveis; `frontend-design` e
  `web-design-guidelines` reutilizadas do global `~/.config/opencode/skills`.
- **20 Skills próprias `racho-*`** em `.agents/skills/` (produto, finanças, design, mobile,
  segurança, offline, Pix, plataforma, testes, performance, SEO, monetização, orquestração,
  padrões de código, arquitetura, API, banco, DevSecOps, code review, git).
- **18 subagentes `racho-*`** em `.opencode/agents/` (1 primary orquestrador + 17 subagentes),
  usando modelos reais disponíveis: `opencode-go/glm-5.4#high` (capaz) e
  `opencode-go/glm-5.3-flash#low` (econômico), pois “Astra 6.3/Sol 6.2” não existem.
- **Context engineering:** `AGENTS.md` compacto + docs especializados + skills sob demanda;
  contrato de delegação e formato de retorno obrigatórios; Active Context.

## Consequências

- Positivas: agentes recebem herramientas/padrões consistentes; MCPs validados com operações reais;
  permissões de leitura/escrita separadas; delegação testada com 3 smoke tests reais; riscos de
  segredos mitigados por regras deny.
- Trade-offs/limitações: `supabase` e `personal_supabase` exigem login manual (AUTH_REQUIRED);
  `personal_supabase` fica redundante após conectar o `supabase` (remover/desabilitar); Context7
  anônimo (sem chave) tem taxa menor; `edit deny` não impede escrita via shell (confiança no
  system prompt do auditor); OpenCode ainda permite `shell` a revisores para rodar testes.
- Alterações de config do OpenCode aplicam a quente; `/reload` disponível se necessário.
