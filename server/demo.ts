import { randomUUID as uuid } from 'node:crypto';

import type { Group } from '../src/model';

export function demo(ownerId: string): Group {
  const a = uuid(),
    b = uuid(),
    c = uuid();
  const expenses = [
    ['Pousada', 72000, 'Hospedagem', a],
    ['Almoço no centro', 16550, 'Alimentação', b],
    ['Gasolina', 18833, 'Transporte', c],
    ['Passeio de barco', 33000, 'Lazer', a],
    ['Padaria', 3930, 'Alimentação', b],
  ] as const;
  return {
    id: uuid(),
    type: 'Viagem',
    name: 'Fim de semana em Paraty',
    budget: 200000,
    version: 0,
    ownerId,
    people: [
      { id: a, name: 'Eu', userId: ownerId },
      { id: b, name: 'Lia' },
      { id: c, name: 'Caio' },
    ],
    settlements: [],
    expenses: expenses.map(([title, total, category, payer], i) => {
      const third = Math.floor(total / 3);
      return {
        id: uuid(),
        title,
        total,
        category,
        paid: { [payer]: total },
        authorId: ownerId,
        date: new Date(Date.now() - (4 - i) * 86400000).toISOString().slice(0, 10),
        shares: {
          [a]: third + Number(total % 3 > 0),
          [b]: third + Number(total % 3 > 1),
          [c]: third,
        },
        voided: false,
      };
    }),
  };
}
