import { type Amounts, balances, simplify, type Transfer } from '../../../domain';
import type { Group } from '../../../model';

export interface BalanceRow {
  id: string;
  name: string;
  isMe: boolean;
  value: number;
}

export interface PlanRow {
  fromName: string;
  toName: string;
  amount: number;
}

export interface GroupProjection {
  group: Group;
  meId: string;
  balances: Amounts;
  plan: Transfer[];
  myBalance: number;
  balanceRows: BalanceRow[];
  planRows: PlanRow[];
}

/**
 * Projeta saldos e acertos de um grupo uma única vez para a versão atual do estado.
 * Evita recalcular o ledger por participante no template e trata ausência de
 * participante do usuário sem non-null assertion.
 */
export function projectGroup(group: Group, userId: string): GroupProjection {
  const meId = group.people.find((person) => person.userId === userId)?.id ?? '';
  const values = balances(group);
  const plan = simplify(values);
  const names = new Map(group.people.map((person) => [person.id, person.name]));
  return {
    group,
    meId,
    balances: values,
    plan,
    myBalance: values[meId] ?? 0,
    balanceRows: group.people.map((person) => ({
      id: person.id,
      name: person.name,
      isMe: person.id === meId,
      value: values[person.id] ?? 0,
    })),
    planRows: plan.map((transfer) => ({
      fromName: names.get(transfer.from) ?? '',
      toName: names.get(transfer.to) ?? '',
      amount: transfer.amount,
    })),
  };
}
