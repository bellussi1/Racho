import { describe, expect, it } from 'vitest';

import type { Group } from '../../../model';
import { adoptImportedGroup, parseBackup, parseBackupData } from './backup';

function sample(overrides: Partial<Group> = {}): Group {
  return {
    id: 'g1',
    name: 'Viagem',
    type: 'Viagem',
    ownerId: 'owner-1',
    version: 2,
    people: [
      { id: 'p1', name: 'Você', userId: 'owner-1' },
      { id: 'p2', name: 'Ana' },
    ],
    expenses: [
      {
        id: 'e1',
        title: 'Pousada',
        date: '2026-12-15T12:00:00.000Z',
        category: 'Hospedagem',
        total: 20000,
        paid: { p1: 20000 },
        shares: { p1: 10000, p2: 10000 },
        voided: false,
        authorId: 'owner-1',
        notes: 'Duas diárias',
      },
    ],
    settlements: [
      {
        id: 's1',
        from: 'p2',
        to: 'p1',
        amount: 10000,
        status: 'pending',
        date: '2026-12-15T13:00:00.000Z',
      },
    ],
    ...overrides,
  };
}

describe('backup JSON local', () => {
  it('aceita lista de grupos, grupo único e envelope { groups }', () => {
    const group = sample();
    expect(parseBackup(JSON.stringify([group]))).toEqual([group]);
    expect(parseBackup(JSON.stringify(group))).toEqual([group]);
    expect(parseBackupData({ groups: [group] })).toEqual([group]);
  });

  it('rejeita arquivo inválido ou incompleto com mensagem clara', () => {
    expect(() => parseBackup('não é json')).toThrow('não é um JSON válido');
    expect(() => parseBackup('{}')).toThrow('Backup inválido');
    expect(() => parseBackup('[]')).toThrow('Backup sem grupos');
    expect(() =>
      parseBackupData([
        { ...sample(), expenses: [{ ...sample().expenses[0], paid: { p1: 10.5 } }] },
      ]),
    ).toThrow('valor em centavos');
    expect(() => parseBackupData([{ ...sample(), people: [] }])).toThrow('grupo 1 incompleto');
  });

  it('quando outra pessoa importa, o grupo fica editável no perfil local', () => {
    const adopted = adoptImportedGroup(sample(), 'local-user');
    expect(adopted.ownerId).toBe('local-user');
    expect(adopted.people.find((person) => person.id === 'p1')?.userId).toBe('local-user');
    expect(adopted.people.find((person) => person.id === 'p2')?.userId).toBeUndefined();
    expect(adopted.expenses[0]?.authorId).toBe('local-user');
  });

  it('preserva o grupo quando não há pessoa correspondente ao dono', () => {
    const group = sample({
      people: [{ id: 'p1', name: 'Ana' }],
      expenses: [],
      settlements: [],
    });
    const adopted = adoptImportedGroup(group, 'local-user');
    expect(adopted.people[0]?.userId).toBe('local-user');
    expect(adopted.ownerId).toBe('local-user');
  });
});
