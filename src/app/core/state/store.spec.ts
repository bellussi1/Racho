import { describe, expect, it } from 'vitest';

import type { Expense, Group } from '../../../model';
import { reconcile } from './store';

function expense(id: string, title: string): Expense {
  return {
    id,
    title,
    date: '2026-12-15T20:00:00.000Z',
    category: 'Outros',
    total: 1000,
    paid: { a: 1000 },
    shares: { a: 1000 },
    voided: false,
    authorId: 'a',
  };
}
function group(expenses: Expense[], version = 1, name = 'Grupo'): Group {
  return {
    id: 'g1',
    name,
    type: 'Amigos',
    people: [{ id: 'a', name: 'Ana', userId: 'user-a' }],
    expenses,
    settlements: [],
    version,
    ownerId: 'user-a',
  };
}

describe('reconcile', () => {
  it('combina alterações locais e remotas em registros diferentes', () => {
    const base = group([expense('e1', 'Jantar')]);
    const local = group([expense('e1', 'Jantar local'), expense('e2', 'Nova local')]);
    const remote = group([expense('e1', 'Jantar'), expense('e3', 'Nova remota')], 2);
    const merged = reconcile(base, local, remote);
    expect(merged.version).toBe(2);
    expect(merged.expenses.map((e) => e.title)).toEqual([
      'Jantar local',
      'Nova remota',
      'Nova local',
    ]);
  });

  it('mantém a versão remota quando o local não alterou o registro', () => {
    const base = group([expense('e1', 'Jantar')]);
    const local = group([expense('e1', 'Jantar')]);
    const remote = group([expense('e1', 'Jantar remoto')], 3);
    const merged = reconcile(base, local, remote);
    expect(merged.expenses[0]?.title).toBe('Jantar remoto');
  });

  it('recusa conflito no mesmo registro', () => {
    const base = group([expense('e1', 'Jantar')]);
    const local = group([expense('e1', 'Jantar local')]);
    const remote = group([expense('e1', 'Jantar remoto')], 2);
    expect(() => reconcile(base, local, remote)).toThrow('O mesmo registro mudou');
  });

  it('recusa conflito nos metadados do grupo', () => {
    const base = group([], 1, 'Grupo');
    const local = group([], 1, 'Local');
    const remote = group([], 2, 'Remoto');
    expect(() => reconcile(base, local, remote)).toThrow('O cadastro do grupo mudou');
  });
});
