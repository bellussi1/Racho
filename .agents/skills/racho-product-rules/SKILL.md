---
name: Rachô Product Rules
description: Product rules, business invariants and scope guardrails for Rachô (groups, participants, expenses, settlements, permissions, terminology). Use when specifying, implementing or reviewing product behavior, permissions or scope decisions.
---

# Rachô Product Rules

Aplique estas regras antes de aceitar qualquer requisito ou mudança de comportamento no Rachô. Em
conflito, valem: pedido atual do usuário > documentação versionada (`docs/PRODUCT_SPEC.md`,
`docs/IMPLEMENTATION_STATUS.md`) > esta Skill > suposições.

## Invariantes de produto

1. **Participar não exige instalar nada nem cadastro permanente.** Convite individual por link
   (`/#convite=<token>`) dá acesso à vaga; convidado pode virar conta vinculando login.
2. **Sem anúncios, sem limites artificiais de despesas e sem paywall na exportação dos próprios
   dados.**
3. **O Rachô não movimenta dinheiro.** Não custodia valores, não confirma pagamento bancário, não
   simula integração Pix. Acerto só altera saldo com confirmação manual de quem recebe.
4. **Despesa ≠ pagamento.** Despesa é consumo rateado; acerto é transferência entre pessoas.
   Movimentação de acerto não entra como despesa nem infla "consumo do mês".
5. **Sem pressão social.** Nunca criar ranking público de devedores, pontuação de confiabilidade,
   exposição de inadimplência ou cobrança automática. Lembretes via WhatsApp são abertos pelo
   usuário, com texto pronto, sem envio automático.
6. **Transparência financeira.** Saldos derivam de despesas e acertos confirmados; toda alteração
   gera nova versão no histórico do grupo com autor e data. Não sobrescrever histórico.
7. **Identidade segura.** Participante financeiro pode existir sem conta. Uma vaga sem titular só
   pode ser assumida por convite válido, de uso único, expirando em 7 dias e revogável. Nunca
   permitir reivindicar vaga já vinculada ou participante de outro grupo.
8. **Permissões atuais:** qualquer membro lança despesas e acertos; editar/anular/restaurar despesa
   exige autor ou dono do grupo; dono gerencia grupo, convites, participantes e representa
   convidados sem conta nos acertos; acerto só muda saldo via confirmação do recebedor; pagador
   pode reverter um acerto confirmado; recebedor pode contestar pendente.
9. **Complexidade só com benefício real.** Preferir funções puras no domínio, reutilizar
   primitivas existentes, evitar abstrações especulativas, dependências novas e telas extras.
10. **Idioma:** interface e mensagens em pt-BR natural, diretas, sem emoji e sem culpa; código,
    APIs, banco e commits em inglês. Valores em BRL formatados por `money()`/`money` (centavos).

## Regras de grupo, despesa e acerto

- Grupos: nome obrigatório, ≥ 2 pessoas com nomes distintos (≤ 80 caracteres), tipos da lista
  existente (`Amigos`, `Viagem`, `Restaurante`, `Churrasco`, `Festa`, `Casa`, `República`,
  `Casal`, `Assinaturas`, `Personalizado`), orçamento opcional, descrição, arquivar/reabrir;
  arquivado não aceita nova despesa/acerto até reabrir.
- Despesa: `total` positivo em centavos; soma de `paid` = total; soma de `shares` = total; apenas
  participantes do grupo; `voided` exclui do cálculo mas mantém histórico; `authorId` imutável.
- Aviso de duplicata: mesmo título (case-insensitive), total e dia com despesa ativa existente
  pede confirmação explícita ("Salvar mesmo assim").
- Acertos: estados `pending → confirmed|disputed`; `confirmed → reversed` (pelo pagador);
  `pending` não altera saldo; sugestões de acerto reservam pendências apenas para não sugerir
  transferência já em andamento.
- Convidados e calculadoras: resultado de calculadora pública vira grupo real com uma despesa paga
  pela primeira pessoa ("Você") e parcelas calculadas; validar soma antes de salvar.

## Terminologia

Use os termos já adotados na UI: grupo, participantes, despesa, rateio/divisão, acerto, saldo
("Deve"/"Recebe"/"Em dia"), convite, comanda, orçamento, histórico. Evite "split", "settle",
"wallet", "carteira", "transação" na interface.

## Limites de escopo (estado real em 2026-12-15)

- Implementado: ver `docs/IMPLEMENTATION_STATUS.md`. Não descreva como pronto o que está
  PARTIAL/PENDING/BLOCKED (Google/magic link, OCR, recorrências, multi-moeda na UI, notificações,
  anexos, modo restaurante colaborativo em tempo real, monetização, apps publicados, API pública).
- O backend local atual é Node + PGlite (`server/`). Supabase está planejado/em integração; não
  invente tabelas ou endpoints já implementados no Supabase.
- Toda nova feature deve nascer com critérios de aceitação em `docs/PRODUCT_SPEC.md` quando
  alterar regra de produto, e com testes proporcionais.

## Critérios de aceitação

- A regra alterada está coberta por teste unitário/property-based (domínio), de API/RLS
  (autorização) ou E2E (fluxo), conforme o risco.
- Nenhum invariante acima foi violado; textos de UI em pt-BR; permissões verificadas no servidor.

Referências: `docs/PRODUCT_SPEC.md`, `docs/FINANCIAL_ENGINE.md`, `docs/ARCHITECTURE.md`,
`docs/IMPLEMENTATION_STATUS.md`, `src/domain/ledger.ts`, `server/validation.ts`.
