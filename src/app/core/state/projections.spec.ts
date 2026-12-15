import { describe, expect, it } from 'vitest';

import type { Expense, Group } from '../../../model';
import { createProjectionIndex, projectGroup } from './projections';

const people = [
  { id: 'a', name: 'Ana', userId: 'user-a' },
  { id: 'b', name: 'Bia', userId: 'user-b' },
  { id: 'c', name: 'Caio' },
];
const expense: Expense = {
  id: 'e1',
  title: 'Jantar',
  date: '2026-12-15T20:00:00.000Z',
  category: 'Alimentação',
  total: 6000,
  paid: { a: 6000 },
  shares: { a: 2000, b: 2000, c: 2000 },
  voided: false,
  authorId: 'user-a',
};
function group(expenses: Expense[] = [expense], settlements: Group['settlements'] = []): Group {
  return {
    id: 'g1',
    name: 'Casa',
    type: 'Casa',
    people,
    expenses,
    settlements,
    version: 1,
    ownerId: 'user-a',
  };
}

describe('projectGroup', () => {
  it('projeta saldos, linhas e acertos uma vez para o grupo', () => {
    const result = projectGroup(group(), 'user-b');
    expect(result.meId).toBe('b');
    expect(result.myBalance).toBe(-2000);
    expect(result.balances).toEqual({ a: 4000, b: -2000, c: -2000 });
    expect(result.balanceRows).toEqual([
      { id: 'a', name: 'Ana', isMe: false, value: 4000 },
      { id: 'b', name: 'Bia', isMe: true, value: -2000 },
      { id: 'c', name: 'Caio', isMe: false, value: -2000 },
    ]);
    expect(result.planRows).toEqual([
      { fromName: 'Bia', toName: 'Ana', amount: 2000 },
      { fromName: 'Caio', toName: 'Ana', amount: 2000 },
    ]);
  });

  it('considera acertos confirmados e anulações no cálculo', () => {
    const voided = { ...expense, id: 'e2', voided: true };
    const settlement: Group['settlements'][number] = {
      id: 's1',
      from: 'b',
      to: 'a',
      amount: 1000,
      status: 'confirmed',
      date: '2026-12-15T21:00:00.000Z',
    };
    const result = projectGroup(group([expense, voided], [settlement]), 'user-b');
    expect(result.balances).toEqual({ a: 3000, b: -1000, c: -2000 });
  });

  it('trata ausência do usuário no grupo sem lançar', () => {
    const result = projectGroup(group(), 'outsider');
    expect(result.meId).toBe('');
    expect(result.myBalance).toBe(0);
    expect(result.balanceRows.every((row) => !row.isMe)).toBe(true);
  });
});

describe('createProjectionIndex', () => {
  it('reutiliza projeções de grupos inalterados e recalcula só o grupo novo', () => {
    const first = group();
    const second = { ...group(), id: 'g2', name: 'Viagem' };
    const index = createProjectionIndex();
    const initial = index.select([first, second], 'user-a');
    expect(index.stats).toEqual({ recomputed: 2, reused: 0 });
    expect(initial.get('g1')?.myBalance).toBe(4000);

    const nextFirst = {
      ...first,
      expenses: [
        expense,
        {
          ...expense,
          id: 'e2',
          title: 'Táxi',
          total: 1000,
          paid: { b: 1000 },
          shares: { a: 1000 },
        },
      ],
    };
    const next = index.select([nextFirst, second], 'user-a');
    expect(index.stats).toEqual({ recomputed: 3, reused: 1 });
    expect(next.get('g1')?.myBalance).toBe(3000);
    expect(next.get('g2')).toBe(initial.get('g2'));
  });

  it('recalcula todos quando o usuário muda e limpa grupos removidos', () => {
    const first = group();
    const index = createProjectionIndex();
    index.select([first], 'user-a');
    index.select([first], 'user-b');
    expect(index.stats).toEqual({ recomputed: 2, reused: 0 });
    index.select([], 'user-b');
    index.select([{ ...first, id: 'g1' }], 'user-b');
    expect(index.stats).toEqual({ recomputed: 3, reused: 0 });
  });
});
