# Threat Model — Rachô

> **Modo atual (ADR 0007, 2026-12-15):** o app é 100% local e gratuito, sem login e sem API; os dados
> ficam no IndexedDB do navegador e o compartilhamento é por backup JSON. As seções sobre
> visitante/Google, convites, API/D1/Supabase e sincronização descrevem o backend legado
> (`server/`), preservado como histórico e não usado pelo frontend. Ver `docs/ACTIVE_CONTEXT.md` e
> `docs/OFFLINE_SYNC.md`.

Modelo proporcional ao risco (OWASP Top 10 / ASVS / API Security Top 10 como referência). Revisar
quando auth, autorização, convites, uploads, Pix ou integrações mudarem. Complementa
`docs/SECURITY.md`.

## 1. Ativos

- Dados de grupos: participantes, despesas, valores, divisões, acertos, histórico/revisões.
- Identidade/sessões: usuários visitantes/Google, hashes de sessão, convites (tokens só como hash).
- Chaves Pix e dados de recebedor digitados no cliente (não persistidos pelo Rachô) e payloads Pix.
- Integridade dos cálculos financeiros (centavos, saldos, ledger) e do sync offline.
- Segredos de infraestrutura (Cloudflare/Google/CI), banco D1 `racho-db` e SQLite local.
- Disponibilidade do app e confiança do usuário (sem pressão social/vergonha).

## 2. Atores e trust boundaries

| Ator                               | Confiança      | Pode                                                                                            |
| ---------------------------------- | -------------- | ----------------------------------------------------------------------------------------------- |
| Convidado anônimo (`/api/session`) | baixa          | criar grupos próprios; acessar apenas o que possui/entrou por convite                           |
| Usuário com conta Google           | média          | sessão bearer 30 dias; acessa grupos dos quais participa                                        |
| Participante sem conta             | —              | existe no grupo; representado pelo dono; sem sessão                                             |
| Dono do grupo                      | alta no grupo  | metadados, convites, despesas/acertos de convidados                                             |
| Autor de despesa                   | média no grupo | editar/anular a própria despesa                                                                 |
| Outro membro                       | média no grupo | lançar despesas; ver saldos/histórico; acertar o próprio saldo                                  |
| Externo/outro grupo                | zero           | não deve ver nem alterar nada (IDOR/autorização na API)                                         |
| Processo da API                    | privilegiado   | cria usuários/sessões, consome convite, opera batches transacionais; checa membership em código |
| Agentes/ferramentas de dev         | variável       | acessam código/ambiente local; nunca produção sem autorização                                   |

Fronteiras: navegador ↔ API HTTPS em `racho.bellussi.dev/api` (mesma origem; local em
`127.0.0.1:8787` via proxy) ↔ Cloudflare Worker ↔ D1 `racho-db`/SQLite local; Worker ↔ Google
OAuth/userinfo (HTTPS); agentes ↔ MCPs/segredos.

## 3. Ameaças e contramedidas atuais

| Ameaça (OWASP)               | Cenário                                                                                              | Contramedidas                                                                                                                                                   | Testes/evidência                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Broken access control / IDOR | Conhecer UUID do grupo e ler histórico/salvar/baixar                                                 | Checagem de membership no servidor (`server/core.ts`) em toda leitura/escrita, filtro SQL por dono/participante, `checkChanges` para autoria, 404 sem vazamento | `server/api.test.ts` (outro usuário não lista lê histórico/atualiza); `tests/sync.spec.ts`     |
| Convite abusado/replay       | Reutilizar link, assumir vaga ocupada, enumerar tokens                                               | Token 256 bits só hash, uso único (`delete returning`), expiração 7 dias, unique vaga, revogação, novo invalida anterior; claim só para vaga sem `userId`       | `server/api.test.ts` (revogado/consumido 404); `tests/sync.spec.ts`                            |
| Replay/idempotência          | Reenviar PUT offline e duplicar despesa                                                              | `operationId` + hash do corpo por usuário; replay devolve revisão original; corpo diferente 409; `baseVersion` 409                                              | `server/api.test.ts`; `tests/sync.spec.ts`                                                     |
| Manipulação financeira       | Enviar `shares`/`paid` que não fecham, participantes estranhos, totais fora do limite, campos extras | Zod estrito (`writeSchema`), `checkChanges` recalcula `split`/`restaurant`, `validateExpense`, limites de tamanho/valor, transação atômica                      | `server/api.test.ts` (total++ → 400); unitários/PBT do domínio                                 |
| Session hijacking/fixation   | Adivinhar/forjar token; sessão eterna                                                                | Bearer 256 bits, digest SHA-256 no banco, expiração 30 dias, logout revoga; vincular Google revoga sessões antigas do visitante                                 | `server/api.test.ts` (logout/vínculo → token antigo 401)                                       |
| OAuth/CSRF/login Google      | State forjado, replay de callback/código, conta trocada                                              | State aleatório hash em D1 + cookie HttpOnly SameSite=Lax 10 min, uso único; code de troca 90s; e-mail verificado; conflito `google_sub`/e-mail → erro          | `server/api.test.ts` (state inválido, exchange único, vínculo preserva userId); smoke produção |
| Brute force/abuso            | Automatizar sessões/convites/requisições                                                             | Sem senhas; rate limit persistido em D1 600 req/min + 60/min auth/escritas; tokens 256 bits                                                                     | Não testado por carga; limite distribuído documentado                                          |
| XSS                          | Injeção em nomes/descrições/notas exibidos                                                           | Angular escapa por padrão; sem `bypassSecurityTrustHtml`; `[innerHTML]` só com constantes de copy estáticas (calculadora); CSP em `public/_headers`             | `tests/public.spec.ts` sem erros de console; CSP não validada em deploy                        |
| CSRF                         | Ação em nome da vítima                                                                               | API privada usa bearer token em header (não cookie), CORS nativo restrito; cookie OAuth é só de state HttpOnly/SameSite=Lax                                     | Revisão de código                                                                              |
| Mass assignment              | Cliente envia `ownerId`, `authorId`, `version` adulterados                                           | Schema estrito + `checkChanges` valida autoria/metadados; servidor define `version`                                                                             | `server/api.test.ts` (403/400)                                                                 |
| Exposição de segredos        | Tokens em repo/logs/config                                                                           | `.env*` gitignored, `.env.example`, `check:secrets` (local/hook), Gitleaks (CI), `.env` deny no OpenCode, logs sem dados sensíveis                              | `pnpm check:secrets`; revisão                                                                  |
| Pix/chave exposta            | Logar payload, salvar chave                                                                          | Geração client-side em memória; nenhuma persistência/envio/log; UI avisa sobre WhatsApp                                                                         | `tests/flows.spec.ts`; revisão de `settle`/`pix`                                               |
| Supply chain                 | Dependência maliciosa/vulnerável                                                                     | lockfile, frozen install, Dependabot, `pnpm audit --prod`, Dependency Review, CodeQL (público)                                                                  | `pnpm audit --prod` limpo; 29 alertas dev `tar` documentados                                   |
| Offline/corrupção local      | XSS/perfil acessa Dexie/localStorage; dados de outro usuário                                         | Cache por `racho-<userId>`, logout apaga banco; sem criptografia local (limitação)                                                                              | `tests/sync.spec.ts`                                                                           |
| SSRF/upload/path traversal   | Ainda não há uploads/URLs externas no runtime                                                        | Sem superfície atual; regras futuras (bucket privado, MIME real, tamanho, nome gerado, URL temporária) em `racho-security`                                      | N/A (registrar ao implementar)                                                                 |
| Negação de serviço local     | Grupo gigante/JSON enorme                                                                            | Corpo ≤2 MB, 500 pessoas, 10 mil despesas/acertos, soma ≤ MAX_SAFE_INTEGER                                                                                      | `server/validation.ts`; não testado por carga                                                  |

## 4. Riscos residuais e aceitos nesta fase

- Produção em HTTPS (Cloudflare Worker + D1), mas ainda com sessão bearer em `localStorage` e Dexie
  sem criptografia no dispositivo; XSS/acesso ao perfil do navegador comprometem.
- Google em produção depende de secrets OAuth bem configurados; enquanto ausentes, apenas o modo
  visitante fica disponível (botão Google oculto). Exclusão automatizada de conta/LGPD pendente.
- 29 alertas de vulnerabilidade (high) em `tar` via toolchain dev `@angular/cli>pacote>tar`;
  dependências de produção sem vulnerabilidades conhecidas. Não usar `audit fix --force`.
- `public/_headers` CSP permite `style-src 'unsafe-inline'` (Angular injeta estilos de componente);
  revisar nonce/hash se possível.
- Exclusão automatizada de conta, retenção e canal de contato LGPD ainda não implementados.
- MCP Supabase precisa de OAuth; até conectar, nenhuma operação de banco remoto foi validada.
  Ao conectar, restringir ao projeto `Racho` (já na URL) e revisar permissões de escrita.

## 5. Próximos passos obrigatórios antes de lançamento público

Ativar Google em produção com secrets OAuth e redirect URI corretos, migrar sessão para cookie
HttpOnly, exclusão de conta/retenção/LGPD e revisão jurídica, backup/restauração ensaiados do D1,
rate limit/monitoramento em escala, CSP/headers validados, revisão de segredos e pentest/testes
negativos adicionais. Detalhes em `docs/SECURITY.md` e `docs/DEPLOYMENT.md`.
