# Plataformas — Web, PWA, Capacitor, Android e iOS

Uma única base Angular 21 para Web desktop, Web mobile, PWA e shells Capacitor. Instalação nunca é
obrigatória: convite abre no navegador e participa imediatamente.

## Matriz de estado (2026-12-15)

| Capacidade                                        | Web/PWA                                      | Android          | iOS              | Observação                                                                     |
| ------------------------------------------------- | -------------------------------------------- | ---------------- | ---------------- | ------------------------------------------------------------------------------ |
| App Angular + rotas públicas/SSG                  | OK                                           | shell pronto     | shell pronto     | 13 rotas pré-renderizadas; app em `/`                                          |
| Instalação PWA (manifest, ícones, SW)             | OK                                           | —                | —                | `manifest.webmanifest`, `ngsw-worker.js`, ícones 192/512/maskable, apple-touch |
| Funcionamento offline (dados)                     | OK                                           | herda web        | herda web        | Dexie + fila (`docs/OFFLINE_SYNC.md`); SW não cacheia `/api`                   |
| API local via proxy mesma origem                  | OK (dev/preview)                             | **lacuna**       | **lacuna**       | cliente usa `/api` relativo; shell nativo precisa de base URL + API HTTPS/CORS |
| Deep links / App Links / Universal Links          | parcial (`/#convite=<token>`)                | não configurado  | não configurado  | exige domínio + `assetlinks.json`/`apple-app-site-association` + signing       |
| Web Push / notificações                           | não implementado                             | não implementado | não implementado | sem VAPID/servidor; planejado com consentimento e horários silenciosos         |
| Câmera / upload de recibos                        | não implementado                             | não implementado | não implementado | sem plugins; OCR é evolução futura                                             |
| Compartilhar (share nativo / clipboard / háptico) | `navigator.clipboard` e `wa.me` no navegador | não implementado | não implementado | adaptadores por plataforma obrigatórios antes de plugins                       |
| Armazenamento seguro                              | não criptografado                            | não implementado | não implementado | sessão em `localStorage`; revisar antes de produção (ver `docs/SECURITY.md`)   |
| Build/execução em dispositivo                     | OK no navegador                              | **BLOCKED**      | **BLOCKED**      | Android: JDK 1.8/sem SDK; iOS: sem macOS/Xcode/conta Apple                     |
| Publicação em lojas                               | —                                            | não publicada    | não publicada    | nunca afirmar publicação sem execução                                          |

## PWA (implementado)

- `public/manifest.webmanifest`: nome, short_name, descrição, `lang pt-BR`, `start_url /`, standalone,
  tema `#123d31`, fundo `#f8f9f3`, ícones 192/512/any + 512/maskable, atalhos (`/dividir-conta`,
  `/?comecar=1`).
- `public/icons/*`, `public/apple-touch-icon.png`, `public/og-image.png` gerados por
  `scripts/generate-assets.mjs` (`pnpm run assets`).
- `ngsw-config.json`: prefetch de assets do app; cache lazy de imagens/fontes; `index /index.html`;
  `navigationRequestStrategy: "freshness"`; sem `dataGroups` para `/api`.
- Registro em `src/app/app.config.ts` via `provideServiceWorker('ngsw-worker.js', { enabled:
!isDevMode(), registrationStrategy: 'registerWhenStable:30000' })`.
- `src/index.html`: `viewport-fit=cover`, theme-color, apple meta tags, manifest, ícones, OG/Twitter
  padrão, `<noscript>`.
- Sem UI customizada de instalação/atualização de versão (o navegador cuida); evolução futura:
  `SwUpdate` para avisar nova versão.

## Capacitor (parcial)

- `capacitor.config.ts`: `appId br.app.racho`, `appName Rachô`, `webDir dist/racho/browser`,
  `backgroundColor #123d31`, `server: { hostname: 'localhost', androidScheme: 'https', iosScheme:
'capacitor' }`.
- Projetos gerados: `android/` e `ios/` (Capacitor 8.7.x). Sem plugins instalados.
- Scripts: `pnpm run mobile:sync` (`cap sync`), `pnpm run mobile:android` (`cap open android`),
  `pnpm run mobile:ios` (`cap open ios`). Sempre rode `pnpm run build` antes do sync.
- **Lacuna obrigatória antes de uso nativo:** base URL configurável para a API. O cliente chama
  `/api/...` relativo; no shell isso aponta para `https://localhost/api/...`. É preciso um
  provedor de configuração (`provideApiBase`/`environment`) lido pelo `Store.api()`, e API pública
  HTTPS com `RACHO_NATIVE=1` (CORS restrito a `https://localhost` e `capacitor://localhost`).
- **Bloqueios de build:** Android exige JDK 21 + Android SDK (ambiente atual: JDK 1.8, sem SDK);
  iOS exige macOS/Xcode/CocoaPods/SPM + conta Apple. Nenhum build nativo foi compilado ou executado.

## Regras para adaptadores de plataforma

1. Componentes comuns não importam plugins Capacitor diretamente. Defina um contrato (ex.:
   `ShareService`, `HapticsService`, `ClipboardService` em `src/app/core/platform/` ou
   `shared/platform/`) com implementação web usando APIs nativas do navegador e implementação
   nativa usando Capacitor, escolhidas por token/factory (`isPlatformBrowser` +
   `Capacitor.isNativePlatform()`).
2. O app deve funcionar quando o plugin não existe (fallback web ou recurso oculto/desabilitado com
   explicação). Nunca quebrar o fluxo principal no navegador por causa de recurso nativo.
3. Permissões (câmera, notificações etc.): pedir só no momento do uso, com justificativa; negar
   deve degradar com elegância.
4. Deep links: manter `/#convite=<token>` funcionando na web; App Links/Universal Links entram como
   camada extra após domínio e signing.
5. Armazenamento seguro (quando necessário): usar plugin oficial mantido; nunca guardar tokens em
   logs/URLs; revisar política de sessão.
6. Splash/ícones nativos: gerar a partir da marca atual (não usar placeholders padrão do Capacitor).

## Checklist para nova capacidade de plataforma

- [ ] Contrato/adaptador web + nativo com fallback e detecção de disponibilidade.
- [ ] Permissões e erros tratados; fluxo principal web intacto.
- [ ] Testes: E2E web verdes; testes unitários do adaptador quando a lógica for pura.
- [ ] `docs/PLATFORM.md` e `docs/DEPLOYMENT.md` atualizados (suporte por plataforma, passos manuais).
- [ ] Evidência real do que foi executado x o que ficou bloqueado (não afirmar compilação/publicação
      sem log/artefato).
