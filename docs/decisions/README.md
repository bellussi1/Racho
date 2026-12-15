# Decisões arquiteturais (ADRs)

Decisões recentes e históricas do Rachô. O registro consolidado D-01…D-17 está em
`../DECISIONS.md`; novas decisões estruturais (arquitetura, segurança, dados, custo, contratos,
ferramentas) devem ser adicionadas aqui como arquivos numerados usando o template
[`0000-template.md`](./0000-template.md), e resumidas em `../DECISIONS.md`.

## Índice

| ADR                                                | Título                                                                                           | Status                              | Data       |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------- | ---------- |
| D-01…D-17                                          | Ver [`../DECISIONS.md`](../DECISIONS.md)                                                         | Aceitas (com bloqueios registrados) | 2026-12-15 |
| [0001](./0001-engineering-foundation.md)           | Fundação de engenharia: pnpm, strict TS, ESLint/Prettier, Lefthook, dependency-cruiser, Knip, CI | Aceita                              | 2026-12-15 |
| [0002](./0002-opencode-agents-mcp-skills.md)       | Setup OpenCode: MCPs, Skills, subagentes e context engineering                                   | Aceita                              | 2026-12-15 |
| [0003](./0003-supabase-integration-pending.md)     | Integração Supabase (projeto Racho) - local-first                                                | Aceita (local)                      | 2026-12-15 |
| [0004](./0004-hosted-supabase-worker-api.md)       | Arquitetura de produção: Supabase hospedado + Cloudflare Worker (Hono)                           | Substituída por 0006                | 2026-12-15 |
| [0005](./0005-auth-guest-or-google.md)             | Autenticação: convidado ou Google Auth (sem login/senha próprio)                                 | Aceita e implementada               | 2026-12-15 |
| [0006](./0006-cloudflare-d1-worker-google-auth.md) | Produção: Cloudflare Worker + D1 e Google OAuth direto                                           | Substituída pelo app em 0007        | 2026-12-15 |
| [0007](./0007-local-only-browser-storage.md)       | App 100% local, sem login, dados no navegador e backup JSON                                      | Aceita e implementada               | 2026-12-15 |

## Template

Copie `0000-template.md` para `NNNN-titulo-kebab.md`, preencha contexto, decisão, alternativas,
consequências e status (`Proposta | Aceita | Substituída | Rejeitada`), e adicione a linha no índice.
