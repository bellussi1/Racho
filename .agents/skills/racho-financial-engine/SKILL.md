---
name: Rachô Financial Engine
description: Guides any change to Rachô's pure financial domain — money units, splits, rounding, ledger, balances, debt simplification, installments, currency conversion and Pix payloads. Use for calculation, finance or ledger tasks and before editing src/domain.
---

# Rachô Financial Engine

O motor financeiro é a parte mais crítica do produto. Ele vive em `src/domain/` e deve permanecer
**puro e determinístico**: sem Angular, Dexie, Zod, HTTP, DOM, storage ou relógio.

## Invariantes obrigatórios

1. Dinheiro é **inteiro em centavos** (safe integers no JSON) e produtos/frações usam **BigInt**.
   Nunca use ponto flutuante para cálculo monetário definitivo.
2. Para cada despesa: `Σ paid = total` e `Σ shares = total`; apenas participantes do grupo.
3. Para cada contexto financeiro (grupo/moeda): `Σ saldos = 0`.
   `saldo = pago − consumo + acertos enviados − acertos recebidos`.
4. Só acerto `confirmed` liquida dívida. `pending`, `disputed`, `reversed` e despesa `voided` ficam
   fora do cálculo.
5. Nenhum centavo criado ou perdido. Arredondamento determinístico:
   - Rateio entre pessoas: `split(total, weights, fixed)` — fixos primeiro, depois maiores restos,
     desempate por identificador em ordem lexicográfica; independente da ordem de entrada.
   - Valor único derivado (taxa %, gramas de carne): `proportional(amount, numerator, denominator)`
     com BigInt e meio centavo para cima.
   - Câmbio: `convert(amount, rate)` com taxa decimal string e arredondamento único half-up.
   - Parcelas: `installments(total, count)` joga centavos excedentes nas primeiras parcelas;
     `dueDate(start, index)` usa mês iniciado em zero e limita ao último dia do mês.
   - Comanda: `restaurant(items, fee, discount)` rateia cada item e depois aplica taxa/desconto em
     centavos proporcionalmente ao consumo agregado.
6. `simplify(values)` exige soma zero, usa algoritmo guloso O(n log n), preserva saldos individuais
   e gera até n−1 transferências. **Não** afirma ser o mínimo global; nunca executar por grupo/moeda
   diferentes juntos.
7. Pix (`src/domain/pix.ts`): payload estático TLV EMV, moeda 986, país BR, txid `***`, CRC16
   0x1021/0xFFFF. Não consulta DICT, não comprova titularidade nem pagamento. Chave não é salva nem
   logada. Não altere o vetor de teste do Manual do BCB.
8. Serialização: nunca converta BigInt para Number sem verificar `Number.isSafeInteger`; não use
   `JSON.stringify` em BigInt sem conversão explícita.

## Onde ficam as garantias (defense in depth)

- Domínio: `src/domain/money.ts`, `ledger.ts`, `pix.ts`, `index.ts`.
- Cliente: `src/app/features/expenses/allocation.ts` (prévia) e formulários; nunca é a única validação.
- Servidor: `server/validation.ts` (`writeSchema`, `checkChanges`) recalcula rateios e rejeita
  divergências; `server/api.ts` usa transações, versão base, `operationId` idempotente e revisões.
- Banco: constraints/RLS em `server/migrations/001.sql`; revisões imutáveis para o papel da API.
- Testes: `src/domain/finance.spec.ts`, `src/app/features/expenses/expense.component.spec.ts`,
  `server/api.test.ts`, `tests/flows.spec.ts`, `tests/sync.spec.ts`.

## Workflow para mudanças

1. Leia `docs/FINANCIAL_ENGINE.md` e o arquivo do domínio afetado antes de editar.
2. Escreva primeiro o teste que expressa o invariante (unitário e, quando envolver distribuição ou
   combinações, `fast-check`).
3. Implemente a menor mudança possível mantendo funções puras e nomes em inglês; sem `any`,
   sem `as` para mascarar erro, sem `!` injustificado.
4. Rode `pnpm test:property` e `pnpm test:coverage` (threshold do domínio: statements ≥95%,
   branches ≥90%, functions 100%, lines ≥95%). Rode `pnpm test:api` se tocar validação/persistência.
5. Atualize `docs/FINANCIAL_ENGINE.md` se o contrato mudar.

## Casos extremos que precisam de teste

- Totais que não dividem por n (sobra de centavos), empates de resto, pesos/isenções (0), listas
  vazias, valores zero/negativos/fracionários/overflow, `Number.MAX_SAFE_INTEGER`.
- Despesas anuladas, acertos em todos os estados, ids duplicados/ausentes, participantes
  desconhecidos, soma de saldos ≠ 0, datas inválidas e virada de mês/ano bissexto.
- Arredondamento de taxa/desconto em comanda, desconto maior que o subtotal, total zero.

## Critérios de aceitação

- Invariantes verificados por testes (incluindo property-based para alterações de algoritmo).
- Nenhuma dependência de framework/infra adicionada a `src/domain` (`pnpm check:architecture`).
- Documentação do contrato atualizada quando aplicável.

Referências: `docs/FINANCIAL_ENGINE.md`, `src/domain/*.ts`, `server/validation.ts`,
`docs/TESTING_STRATEGY.md`.
