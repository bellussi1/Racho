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

export interface ProjectionIndex {
  select(groups: Group[], userId: string): Map<string, GroupProjection>;
  readonly stats: { recomputed: number; reused: number };
  reset(): void;
}

type Projector = (group: Group, userId: string) => GroupProjection;

/**
 * Cache incremental por grupo: reutiliza a projeção quando a referência do
 * grupo e o usuário não mudaram. O Store preserva a referência de grupos
 * inalterados (inclusive entre polls e alterações locais pendentes), então
 * apenas o grupo alterado recalcula o ledger.
 */
export function createProjectionIndex(project: Projector = projectGroup): ProjectionIndex {
  const cache = new Map<string, { group: Group; userId: string; projection: GroupProjection }>();
  let recomputed = 0;
  let reused = 0;
  return {
    select(groups, userId) {
      const result = new Map<string, GroupProjection>();
      const alive = new Set<string>();
      for (const group of groups) {
        alive.add(group.id);
        const cached = cache.get(group.id);
        if (cached && cached.group === group && cached.userId === userId) {
          result.set(group.id, cached.projection);
          reused++;
        } else {
          const projection = project(group, userId);
          cache.set(group.id, { group, userId, projection });
          result.set(group.id, projection);
          recomputed++;
        }
      }
      for (const id of cache.keys()) {
        if (!alive.has(id)) cache.delete(id);
      }
      return result;
    },
    get stats() {
      return { recomputed, reused };
    },
    reset() {
      cache.clear();
      recomputed = 0;
      reused = 0;
    },
  };
}
