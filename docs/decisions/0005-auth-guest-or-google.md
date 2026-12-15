# 0005 — Autenticação: convidado ou Google Auth

- **Status:** Aceita e implementada (ativação do Google em produção depende das credenciais OAuth)
- **Data:** 2026-12-15
- **Decisores:** Enzo Bellussi + agentes (orquestrador)
- **Relacionadas:** `docs/decisions/0006-cloudflare-d1-worker-google-auth.md`,
  `docs/PRODUCT_SPEC.md`, `docs/SECURITY.md`, `docs/API_CONTRACTS.md`, `docs/ACTIVE_CONTEXT.md`.

## Contexto

O Rachô promete dividir contas sem cadastro obrigatório e usa convites por link/WhatsApp. A API
local mantinha login/senha próprio (scrypt) e o usuário decidiu remover autenticação própria e não
usar Supabase Auth.

## Decisão

1. **Duas únicas formas de identidade:** usuário **convidado** (sessão anônima) ou **conta Google**
   via OAuth 2.0/OpenID Connect direto na API (Cloudflare Worker; Node local em testes). Não há
   login/senha, scrypt, cadastro com senha nem Supabase Auth.
2. **Convidado continua sendo o padrão** para começar a usar, criar grupo e aceitar convite sem
   cadastro. Ao escolher “Continuar com Google”, a identidade Google é vinculada à conta anônima
   existente (preservando `user.id`, grupos e histórico) e o usuário vira conta permanente.
3. **Login/senha sai do produto:** `/api/account` e `/api/login` retornam 404; o frontend mostra
   apenas “Continuar com Google” (quando configurado) e “Continuar como convidado”.
4. **OAuth direto:** `GET /api/auth/config` informa se o provedor está configurado;
   `POST /api/auth/google/start` cria `state` de uso único (hash no banco), cookie HttpOnly e URL do
   Google; `GET /api/auth/google/callback` valida state/cookie, troca o code por token, consulta o
   userinfo, cria/vincula usuário por `google_sub`/e-mail verificado e redireciona com código de
   login de uso único; `POST /api/auth/exchange` troca o código por sessão bearer de 30 dias.
5. **Segredos:** `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` ficam em secrets do Worker
   (`wrangler secret put`) e nunca no bundle; redirect URI é `<APP_ORIGIN>/api/auth/google/callback`.

## Alternativas consideradas

- **Manter login/senha local:** mais controle e independência de provedor, mas mantém recuperação de
  senha, verificação de e-mail, credential stuffing e custo de manutenção; rejeitado pelo usuário.
- **Só Google (sem convidado):** reduz código de sessão anônima, mas quebra a promessa “sem cadastro
  obrigatório” e aumenta atrito nos convites; rejeitado.
- **Supabase Auth:** forneceria Google pronto, mas foi recusado pelo usuário; além disso o acesso
  remoto ao Supabase estava bloqueado.
- **Outro provedor (Auth0/Clerk/Firebase):** adiciona fornecedor externo sem necessidade nesta fase;
  magic link fica como evolução futura sem mudar o domínio.

## Consequências

- Positivas: remove armazenamento/recuperação de senha e parte da superfície de ataque de
  credenciais; mantém conversão sem cadastro e permite conta permanente com Google.
- Trade-offs: dependência do Google; contas sem Google ficam no modo convidado; ainda é necessário
  cuidar de sessão, autorização, convites, LGPD e rate limit da API.
- Estado em produção: fluxo visitante e API pública **ativos** no Worker + D1; o botão Google só
  aparece quando `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` estiverem configurados no Worker.
- Reversão/evolução: adicionar magic link/outro provedor no mesmo módulo de auth sem alterar o
  modelo de grupos/convites.

## Evidências

- `server/core.ts` (rotas de auth), `server/worker.ts` (produção), `server/api.ts` (local),
  `src/app/features/workspace/`, `tests/public.spec.ts`.
- `server/api.test.ts`: fluxo Google mockado com vínculo de visitante, preservação de `userId`,
  uso único de state/código e erro de state; `pnpm test:api` 3/3.
- Smoke real em `https://racho.bellussi.dev/api/*` com D1 de produção (sessão visitante, grupos,
  convite, join, histórico e logout).
