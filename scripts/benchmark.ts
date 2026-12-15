// Microbenchmark reproduzível de projeções financeiras (Node 24, tsx).
// Uso: pnpm bench
import { performance } from 'node:perf_hooks';

import type { Expense, Group, Person } from '../src/model';
import { balances, simplify } from '../src/domain';
import { filterActivity, recentActivity } from '../src/app/core/state/activity';
import { createProjectionIndex, projectGroup } from '../src/app/core/state/projections';

function makeGroup(peopleCount: number, expenseCount: number): Group {
  const people: Person[] = Array.from({ length: peopleCount }, (_, i) => ({
    id: 'p' + i,
    name: 'Pessoa ' + (i + 1),
    userId: i === 0 ? 'user-0' : undefined,
  }));
  const participants = people.slice(0, Math.min(4, people.length));
  const share = Math.floor(1000 / participants.length);
  const shares: Record<string, number> = {};
  let rest = 1000;
  participants.forEach((person, index) => {
    const value = index === participants.length - 1 ? rest : share;
    shares[person.id] = value;
    rest -= value;
  });
  const expenses: Expense[] = Array.from({ length: expenseCount }, (_, i) => ({
    id: 'e' + i,
    title: 'Despesa ' + i,
    date: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
    category: 'Outros',
    total: 1000,
    paid: { [people[i % people.length]!.id]: 1000 },
    shares,
    voided: false,
    authorId: 'user-0',
  }));
  return {
    id: 'g1',
    name: 'Benchmark',
    type: 'Amigos',
    people,
    expenses,
    settlements: [],
    version: 1,
    ownerId: 'user-0',
  };
}

function oldTemplatePattern(group: Group, userId: string): number {
  let sum = 0;
  // Simula o template anterior: balances() por participante, simplify(balances()) e
  // myBalance() repetido no cartão do grupo.
  for (const person of group.people) sum += balances(group)[person.id] ?? 0;
  for (const transfer of simplify(balances(group))) sum += transfer.amount;
  const me = group.people.find((person) => person.userId === userId)?.id ?? '';
  const first = balances(group)[me] ?? 0;
  const second = balances(group)[me] ?? 0;
  return sum + first + second;
}

function sharedProjection(group: Group, userId: string): number {
  const projection = projectGroup(group, userId);
  let sum = projection.myBalance;
  for (const row of projection.balanceRows) sum += row.value;
  for (const row of projection.planRows) sum += row.amount;
  return sum;
}

function measure(label: string, fn: () => number, runs = 3): { label: string; ms: number } {
  fn();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return { label, ms: Number(times[Math.floor(times.length / 2)]!.toFixed(2)) };
}

const cases = [
  { people: 2, expenses: 100 },
  { people: 10, expenses: 1000 },
  { people: 20, expenses: 1000 },
  { people: 50, expenses: 5000 },
  { people: 100, expenses: 10000 },
];

const groups = Array.from({ length: 100 }, (_, index) => ({
  ...makeGroup(5, 50),
  id: 'g' + index,
  name: 'Grupo ' + index,
}));
const index = createProjectionIndex();
const startInitial = performance.now();
index.select(groups, 'user-0');
const initialMs = Number((performance.now() - startInitial).toFixed(2));
const initialStats = { ...index.stats };
const changedGroup = {
  ...groups[0]!,
  expenses: [
    ...groups[0]!.expenses,
    { ...groups[0]!.expenses[0]!, id: 'local-extra', title: 'Alteração local pendente' },
  ],
};
const changedGroups = [changedGroup, ...groups.slice(1)];
const startChange = performance.now();
index.select(changedGroups, 'user-0');
const oneChangeMs = Number((performance.now() - startChange).toFixed(2));
const afterChange = { ...index.stats };

const bigGroup = makeGroup(20, 10000);
const recentRun = measure('5 recentes', () =>
  recentActivity([bigGroup], 5).reduce((sum, row) => sum + row.e.total, 0),
);
const fullRun = measure('histórico completo', () =>
  filterActivity([bigGroup], '').reduce((sum, row) => sum + row.e.total, 0),
);
const searchRun = measure('busca pontual', () =>
  filterActivity([bigGroup], 'despesa 9999').reduce((sum, row) => sum + row.e.total, 0),
);

console.log(
  JSON.stringify(
    {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      cases: cases.map(({ people, expenses }) => {
        const group = makeGroup(people, expenses);
        const oldRun = measure('antigo', () => oldTemplatePattern(group, 'user-0'));
        const newRun = measure('projeção única', () => sharedProjection(group, 'user-0'));
        return {
          people,
          expenses,
          oldPatternMs: oldRun.ms,
          sharedProjectionMs: newRun.ms,
          speedup: Number((oldRun.ms / Math.max(newRun.ms, 0.01)).toFixed(1)),
          ledgerCalls: { old: people + 3, new: 1 },
        };
      }),
      incrementalProjections: {
        groups: 100,
        expensesPerGroup: 50,
        initialMs,
        initialRecomputed: initialStats.recomputed,
        afterOneLocalChangeMs: oneChangeMs,
        recomputedOnChange: afterChange.recomputed - initialStats.recomputed,
        reusedOnChange: afterChange.reused - initialStats.reused,
      },
      activity: {
        expenses: 10000,
        recent5Ms: recentRun.ms,
        fullSortedMs: fullRun.ms,
        searchOneMs: searchRun.ms,
      },
    },
    null,
    2,
  ),
);
