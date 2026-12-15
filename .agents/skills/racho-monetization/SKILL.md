---
name: Rachô Monetization
description: Guardrails and architecture for future Rachô monetization — free core, Group Plus, travel pass, supporter, feature flags, group entitlements, usage limits and payment-provider separation. Use when planning or implementing paid features, flags, entitlements or billing.
---

# Rachô Monetization

**Estado atual (2026-12-15): nada implementado.** Não existe tabela, flag, gateway, cobrança ou
UI de plano no código; a estratégia está apenas documentada em `docs/DEPLOYMENT.md`. Não trate
planos como funcionalidade existente e não ative cobranças reais sem decisão explícita do usuário.

## Princípios

1. **Núcleo gratuito:** grupos, despesas, todos os rateios fundamentais, Pix, WhatsApp, histórico,
   busca, offline, exportação básica e modo restaurante manual permanecem grátis.
2. **Sem anúncios e sem limites artificiais de despesas.**
3. **Cobrar por conveniência adicional** (ex.: OCR avançado, automações, relatórios avançados,
   personalizações, armazenamento ampliado, lembretes inteligentes).
4. **Nunca bloquear exportação dos próprios dados.**
5. **Não misturar assinatura comercial com valores compartilhados entre usuários:** dinheiro de
   rolê/acerto nunca passa pelo Rachô; cobrança é pela conveniência do app.
6. **Sem cobrança real em desenvolvimento/testes; sem serviços pagos contratados por agentes.**

## Modelo em estudo (hipóteses, não compromissos)

- **Free:** o núcleo acima.
- **Grupo Plus (hipótese R$ 9,90/mês):** uma pessoa paga e todos os membros do grupo recebem os
  benefícios de conveniência.
- **Passe Viagem (hipótese R$ 14,90/30 dias):** compra avulsa, sem renovação automática.
- **Apoiador:** contribuição avulsa/benefícios permanentes sem custo recorrente ilimitado.
- Meta comercial inicial: ~R$ 300/mês de lucro operacional com custo fixo mínimo.

## Arquitetura a seguir quando for implementar

Antes de codar, abra ADR em `docs/decisions/` e atualize `docs/IMPLEMENTATION_STATUS.md`.

- **Separação de contextos:** módulo/domínio `billing` separado de grupos/despesas/acertos;
  tabelas próprias (ex.: `plans`, `subscriptions`, `purchases`, `group_entitlements`,
  `feature_flags`, `usage_counters`, `webhook_events`) — nunca colunas de cobrança em `expenses`
  ou `settlements`.
- **Flags e entitlements:** avaliados no servidor (cliente só exibe); padrão seguro = free;
  entitlement por grupo resolve membros; limites de uso para serviços com custo (ex.: OCR/IA)
  checados antes do consumo e registrados de forma idempotente.
- **Provedores:** Stripe (web) e RevenueCat (mobile) apenas como integrações opcionais futuras;
  chaves/segredos só no servidor (Edge Function/Worker); nenhum segredo no bundle.
- **Webhooks:** verificam assinatura, idempotentes por id do evento, transacionais, sem confiar em
  status do cliente; restauração de compras e reconciliação de recibos.
- **RLS:** usuário só vê sua assinatura/uso; membros veem entitlement do grupo (somente leitura);
  somente servidor grava compras/assinaturas.
- **Testes:** flags/entitlements (matriz free/plus/passe/expirado/estornado), webhooks duplicados,
  limites de uso, restauração, e garantia de que exportação e recursos free nunca são bloqueados
  por engano.

## O que NÃO fazer nesta fase

- Não instalar Stripe/RevenueCat nem criar produtos/preços/cobranças.
- Não adicionar paywall, tela de plano ou “em breve” com botão decorativo fingindo integração.
- Não alterar o modo restaurante manual nem exportação para “versão paga”.
- Não usar dados financeiros de usuários para publicidade.

Critérios de aceitação (quando implementar): princípios acima preservados; isolamento de billing >
acertos; testes de autorização/limites; documentação e ADR atualizados; nenhuma cobrança real
ativada sem configuração explícita.
