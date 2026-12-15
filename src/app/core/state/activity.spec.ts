import { describe, expect, it } from 'vitest';

import type { Expense, Group } from '../../../model';
import { activityText, filterActivity, recentActivity } from './activity';

function expense(id: string, title: string, date: string, notes = ''): Expense {
  return {
    id,
    title,
    date,
    category: 'Alimentação',
    total: 1000,
    paid: { a: 1000 },
    shares: { a: 1000 },
    voided: false,
    authorId: 'a',
    notes,
  };
}
function group(id: string, name: string, expenses: Expense[]): Group {
  return {
    id,
    name,
    type: 'Amigos',
    people: [{ id: 'a', name: 'Ana' }],
    expenses,
    settlements: [],
    version: 1,
    ownerId: 'a',
  };
}

describe('activity helpers', () => {
  const older = expense('e1', 'Jantar', '2026-12-10T20:00:00.000Z');
  const newest = expense('e2', 'Pizza', '2026-12-15T20:00:00.000Z');
  const middle = expense('e3', 'Táxi', '2026-12-12T10:00:00.000Z');
  const g1 = group('g1', 'Casa', [older, newest]);
  const g2 = group('g2', 'Viagem', [middle]);

  it('seleciona as mais recentes respeitando o limite sem ordenar tudo', () => {
    expect(recentActivity([g1, g2], 2).map((row) => row.e.id)).toEqual(['e2', 'e3']);
    expect(recentActivity([g1, g2], 5).map((row) => row.e.id)).toEqual(['e2', 'e3', 'e1']);
    expect(recentActivity([g1, g2], 0)).toEqual([]);
  });

  it('filtra por nome do grupo, descrição, categoria, valor e pessoa', () => {
    expect(filterActivity([g1, g2], 'viagem').map((row) => row.e.id)).toEqual(['e3']);
    expect(filterActivity([g1, g2], 'pizza').map((row) => row.e.id)).toEqual(['e2']);
    expect(filterActivity([g1, g2], 'ana')).toHaveLength(3);
    expect(filterActivity([g1, g2], '')).toHaveLength(3);
  });

  it('monta texto de busca normalizado', () => {
    expect(activityText(g1, newest)).toContain('pizza');
    expect(activityText(g1, newest)).toContain('casa');
    expect(activityText(g1, newest)).toContain('ana');
  });
});
