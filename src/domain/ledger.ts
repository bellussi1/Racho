import type { Expense, Group, Person } from '../model';
import { type Amounts, integer, sum } from './money';

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}
export interface Posting {
  source: string;
  participant: string;
  delta: number;
}

export function validateExpense(e: Expense, people: Person[]): void {
  integer(e.total, 1);
  const members = new Set(people.map((p) => p.id));
  for (const values of [e.paid, e.shares]) {
    if (
      !values ||
      typeof values !== 'object' ||
      Array.isArray(values) ||
      Object.keys(values).some((id) => !members.has(id))
    )
      throw new Error('Participante inválido.');
    if (sum(Object.values(values)) !== e.total)
      throw new Error('Pagamentos e divisão precisam fechar com o total.');
  }
}

export function ledger(group: Group): Posting[] {
  const ids = new Set(group.people.map((p) => p.id));
  if (ids.size !== group.people.length) throw new Error('Participante duplicado.');
  const seen = new Set<string>();
  const entries: Posting[] = [];
  function register(id: string) {
    if (!id || seen.has(id)) throw new Error('Identificador ausente ou repetido.');
    seen.add(id);
  }
  for (const e of group.expenses) {
    register(e.id);
    validateExpense(e, group.people);
    if (e.voided) continue;
    for (const [participant, delta] of Object.entries(e.paid))
      entries.push({ source: e.id, participant, delta });
    for (const [participant, value] of Object.entries(e.shares))
      entries.push({ source: e.id, participant, delta: -value });
  }
  for (const s of group.settlements) {
    register(s.id);
    if (
      !ids.has(s.from) ||
      !ids.has(s.to) ||
      s.from === s.to ||
      !['confirmed', 'pending', 'disputed', 'reversed'].includes(s.status)
    )
      throw new Error('Acerto inválido.');
    integer(s.amount, 1);
    if (s.status !== 'confirmed') continue;
    entries.push(
      { source: s.id, participant: s.from, delta: s.amount },
      { source: s.id, participant: s.to, delta: -s.amount },
    );
  }
  return entries;
}

export function balances(group: Group): Amounts {
  const totals = new Map(group.people.map((p) => [p.id, 0n]));
  for (const entry of ledger(group))
    totals.set(entry.participant, totals.get(entry.participant)! + BigInt(entry.delta));
  return Object.fromEntries(
    [...totals].map(([id, n]) => [id, integer(Number(n), Number.MIN_SAFE_INTEGER)]),
  );
}

export function simplify(values: Amounts): Transfer[] {
  const positions = Object.keys(values)
    .sort()
    .map((id) => {
      const value = values[id];
      if (value === undefined) throw new Error('Saldo ausente.');
      return { id, amount: integer(value, Number.MIN_SAFE_INTEGER) };
    });
  if (positions.reduce((total, p) => total + BigInt(p.amount), 0n))
    throw new Error('A soma dos saldos deve ser zero.');
  const payers = positions.filter((p) => p.amount < 0).sort((a, b) => a.amount - b.amount);
  const receivers = positions.filter((p) => p.amount > 0).sort((a, b) => b.amount - a.amount);
  const result: Transfer[] = [];
  let i = 0;
  for (const payer of payers) {
    while (payer.amount < 0) {
      const receiver = receivers[i];
      if (!receiver) throw new Error('Saldos inconsistentes.');
      const amount = Math.min(-payer.amount, receiver.amount);
      result.push({ from: payer.id, to: receiver.id, amount });
      payer.amount += amount;
      receiver.amount -= amount;
      if (!receiver.amount) i++;
    }
  }
  return result;
}
