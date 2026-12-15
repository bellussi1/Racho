---
name: Rachô Platform
description: Platform rules for Rachô across Web, PWA, Capacitor, Android and iOS — deep links, push, camera, clipboard, share, haptics, permissions, secure storage and platform adapters. Use when changing PWA/Capacitor config or adding native capabilities.
---

# Rachô Platform

Uma única base Angular para Web desktop, Web mobile, PWA e shells Capacitor (Android/iOS). O
navegador é sempre o caminho principal; instalar é opcional. Leia `docs/PLATFORM.md` para o estado
atual e lacunas.

## Estado atual (não invente além disso)

- **PWA (OK):** `public/manifest.webmanifest` (nome, ícones 192/512/maskable, shortcuts,
  standalone), `public/icons/*`, `public/apple-touch-icon.png`, `ngsw-config.json` +
  `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy:
'registerWhenStable:30000' })`, `@angular/service-worker`, ícones/OG gerados por
  `scripts/generate-assets.mjs`. SW cacheia somente assets; API não entra no SW.
- **Capacitor (PARTIAL):** `capacitor.config.ts` (`appId br.app.racho`, `webDir
dist/racho/browser`, `hostname localhost`, `androidScheme https`, `iosScheme capacitor`),
  projetos `android/` e `ios/` gerados. Sem plugins instalados. Scripts `mobile:sync`,
  `mobile:android`, `mobile:ios`.
- **Lacuna crítica para nativo:** o cliente chama `/api/...` relativo; no shell Capacitor isso
  resolve para `https://localhost/api/...` e não encontra a API. Antes de gerar app útil é preciso
  uma base URL de API configurável por ambiente/plataforma + API HTTPS com `RACHO_NATIVE=1` e CORS
  restrito às origens do app.
- **Builds nativos bloqueados neste ambiente:** Android exige JDK 21 + Android SDK (máquina tem
  JDK 1.8, sem SDK); iOS exige macOS/Xcode/conta Apple. Nunca afirme compilação/publicação sem
  executar e evidenciar.
- **Deep links / Universal Links / App Links:** não configurados (exigem domínio, `assetlinks.json`,
  `apple-app-site-association` e signing).
- **Push, câmera, clipboard nativo, share nativo, háptico, armazenamento seguro:** não
  implementados; qualquer adição deve passar por adaptador de plataforma.

## Regras de arquitetura

1. Componentes comuns não importam plugins Capacitor diretamente. Crie interface/adaptador (ex.:
   `src/app/core/platform/` ou `shared/`) com implementação web (APIs do navegador) e nativa
   (Capacitor), escolhida por token/`isPlatformBrowser` + `Capacitor.isNativePlatform()`; o app
   deve funcionar quando o plugin não existe (fallback web ou recurso oculto).
2. Recursos progressivos: instalação nunca obrigatória; convite abre no navegador; PWA e app
   compartilham o mesmo código e rotas.
3. Service worker: não cachear `/api`; cuidado com `navigationRequestStrategy: 'freshness'` e
   atualização de versão; não prometer background sync onde a plataforma não garante.
4. Deep links: manter o formato atual de convite (`/#convite=<token>`) funcionando na web; App
   Links/Universal Links entram como camada adicional após domínio definido.
5. Permissões: pedir apenas no momento do uso, com explicação; negar deve degradar com elegância.
   Uploads/fotos (quando existirem): validar tipo/tamanho, bucket privado, URLs temporárias.
6. Splash/ícones nativos: gerar assets a partir da marca atual (não usar placeholders padrão).
7. Scripts Capacitor: rode `pnpm run build` antes de `pnpm run mobile:sync`; não commitar
   `android/local.properties`, keystores ou credenciais de signing.

## Checklist ao adicionar capacidade de plataforma

- [ ] Adaptador web + nativo (ou fallback) e detecção de disponibilidade.
- [ ] Funciona no navegador sem plugin instalado; testes E2E continuam verdes.
- [ ] Permissões e erros tratados; nada de crash silencioso.
- [ ] Documentado em `docs/PLATFORM.md` (suporte por plataforma, limitações, passos manuais).
- [ ] Comandos reais executados e registrados (o que foi compilado/testado x o que ficou bloqueado).

Referências: `docs/PLATFORM.md`, `docs/DEPLOYMENT.md`, `capacitor.config.ts`, `ngsw-config.json`,
`public/manifest.webmanifest`, `scripts/generate-assets.mjs`.
