# 0005 — Autenticação: convidado ou Google Auth

- **Status:** Aceita (implementação bloqueada por credenciais/OK remoto)
- **Data:** 2026-12-15
- **Decisores:** Enzo Bellussi + agentes (orquestrador)
- **Relacionadas:** `docs/decisions/0004-hosted-supabase-worker-api.md`, `docs/PRODUCT_SPEC.md`,
  `docs/SECURITY.md`, `docs/API_CONTRACTS.md`, `docs/ACTIVE_CONTEXT.md`.

## Contexto

O Rachô promete dividir contas sem cadastro obrigatório e usa convites por link/WhatsApp. A API
local atual mantém login/senha próprio (scrypt), sessões bearer e modo convidado apenas para
desenvolvimento; a produção publicada é somente frontend estático. O usuário definiu que não quer
manter autenticação própria.

## Decisão

1. **Duas únicas formas de identidade:** usuário **convidado** (sessão anônima) ou **Google Auth**
   via Supabase Auth (OAuth/OIDC). Não haverá login/senha próprio nem cadastro com senha.
2. **Convidado continua sendo o padrão** para começar a usar, criar grupo e aceitar convite sem
   cadastro. Ao escolher “Continuar com Google”, a identidade Google é vinculada à conta anônima
   existente (preservando `user.id`, grupos e histórico) e o usuário vira conta permanente.
3. **Login/senha sai do produto:** `POST /api/account`, `POST /api/login`, `PUT /api/account` no
   formato atual e o hash scrypt serão substituídos por sessão Supabase Auth + validação de JWT no
   Worker (ADR 0004). O backend continua autoridade sobre autorização, RLS, convites e convidados.
4. **Google Cloud + Supabase Auth:** escopos básicos de identidade (`openid`, `email`, `profile`),
   redirect URIs para local/preview/produção e secrets apenas no servidor/Supabase.
5. **Sessão e offline:** avaliar cookie HttpOnly emitido pelo Worker versus sessão persistida para
   a fila offline; refresh de token expirado deve ser tratado antes de drenar a fila.

## Alternativas consideradas

- **Manter login/senha local:** mais controle e independência de provedor, mas mantém recuperação de
  senha, verificação de e-mail, credential stuffing, rate limit de login e custo de manutenção;
  rejeitado pelo usuário.
- **Só Google (sem convidado):** reduz código de sessão anônima, mas quebra a promessa “sem cadastro
  obrigatório”, aumenta atrito nos convites e fere o fluxo atual; rejeitado.
- **Outro provedor (Auth0/Clerk/Firebase):** adiciona fornecedor fora da arquitetura já escolhida;
  rejeitado nesta fase. Magic link fica como evolução futura sem mudar o domínio.

## Consequências

- Positivas: remove armazenamento/recuperação de senha e boa parte da superfície de ataque de
  credenciais; mantém conversão sem cadastro e permite conta permanente com Google.
- Trade-offs: dependência do Google/Supabase; contas sem Google ficam no modo convidado; ainda é
  necessário implementar sessão, autorização, RLS `auth.uid()`, convites, LGPD e rate limit da API.
- Produção atual não muda até configurar Supabase hospedado + Worker + OAuth client e obter OK
  explícito para alterações remotas (`supabase login`/OAuth pendente).
- Reversão/evolução: adicionar magic link ou outro provider no Supabase Auth sem alterar o modelo
  de grupos/convites.

## Evidências

- Decisão do usuário em 2026-12-15: “Ter convidado ou Google Auth”.
- Restrições atuais em `docs/ACTIVE_CONTEXT.md` e `docs/decisions/0004-hosted-supabase-worker-api.md`.
- Fluxo atual de convidado/convite: `docs/PRODUCT_SPEC.md`, `server/api.ts`, `server/migrations/001.sql`.
