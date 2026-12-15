import fc from 'fast-check';
import { expect, it } from 'vitest';

import type { Group, Settlement } from '../model';
import {
  balances,
  convert,
  dueDate,
  installments,
  ledger,
  money,
  normalizePixKey,
  parseMoney,
  pix,
  proportional,
  restaurant,
  simplify,
  split,
  sum,
  validateExpense,
} from './index';

const group: Group = {
  id: 'g',
  name: 'Viagem',
  type: 'Viagem',
  version: 1,
  ownerId: 'a',
  people: ['a', 'b', 'c'].map((id) => ({ id, name: id })),
  expenses: [
    {
      id: 'e',
      title: 'Jantar',
      date: '2026-12-15',
      category: 'Jantar',
      total: 3000,
      paid: { a: 2400, b: 600 },
      shares: { a: 1000, b: 1000, c: 1000 },
      voided: false,
      authorId: 'a',
    },
  ],
  settlements: [],
};

const baseExpense = group.expenses[0];
if (!baseExpense) throw new Error('Fixture de despesa ausente.');

it('preserves every cent with arbitrary shares and deterministic ties', () => {
  const weights = fc.array(fc.integer({ min: 1, max: 999999 }), { minLength: 1, maxLength: 25 });
  fc.assert(
    fc.property(fc.integer({ min: 1, max: Number.MAX_SAFE_INTEGER }), weights, (total, values) => {
      const pairs = values.map((w, i) => ['id' + i, w] as const);
      const amounts = split(total, Object.fromEntries(pairs));
      const reverse = split(total, Object.fromEntries(pairs.reverse()));
      return (
        sum(Object.values(amounts)) === total &&
        Object.entries(amounts).every(([k, n]) => reverse[k] === n)
      );
    }),
    { numRuns: 3000 },
  );
});

it('keeps every participant whole after greedy simplification', () => {
  const weights = fc.record({
    a: fc.nat(1000),
    b: fc.nat(1000),
    c: fc.integer({ min: 1, max: 1000 }),
  });
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 10000000 }),
      weights,
      weights,
      (total, payers, shares) => {
        const e = {
          ...baseExpense,
          total,
          paid: split(total, payers),
          shares: split(total, shares),
        };
        const g = { ...group, expenses: [e] };
        const values = balances(g);
        const settlements = simplify(values).map((t, i): Settlement => ({
          ...t,
          id: 's' + i,
          date: e.date,
          status: 'confirmed',
        }));
        return Object.values(balances({ ...g, settlements })).every((n) => n === 0);
      },
    ),
    { numRuns: 2000 },
  );
});

it('rejects imbalanced or foreign shares and invalid amounts', () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 200000 }), (n) => {
      const e = { ...baseExpense, shares: { a: 3000 + n } };
      try {
        validateExpense(e, group.people);
        return false;
      } catch {
        return true;
      }
    }),
    { numRuns: 1500 },
  );
  expect(() => validateExpense({ ...baseExpense, paid: { other: 3000 } }, group.people)).toThrow();
  for (const n of [0.1, -1, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity])
    expect(() => split(n, { a: 1 })).toThrow();
  expect(() => split(100, { a: 0 })).toThrow();
  expect(() => split(10, { a: 1 }, { b: 11 })).toThrow();
  expect(() => simplify({ a: 1, b: -2 })).toThrow();
});

it('handles percentages, equal, exact, fixed plus proportional, and item adjustments', () => {
  expect(split(100, { b: 1, c: 1, a: 1 })).toEqual({ a: 34, b: 33, c: 33 });
  expect(split(1000, { a: 2220, b: 7780 })).toEqual({ a: 222, b: 778 });
  expect(split(100, {}, { a: 5, b: 95 })).toEqual({ a: 5, b: 95 });
  expect(split(100, { a: 0, b: 2, c: 1 }, { a: 10 })).toEqual({ a: 10, b: 60, c: 30 });
  expect(
    restaurant(
      [
        { price: 100, quantity: 2, weights: { a: 1, b: 1 } },
        { price: 100, quantity: 1, weights: { b: 1 } },
      ],
      60,
      30,
    ),
  ).toEqual({ a: 110, b: 220 });
  expect(() => restaurant([{ price: 100, quantity: 1, weights: {} }])).toThrow();
});

it('recognizes confirmed payments once and excludes reversed entries', () => {
  const settlement: Settlement = {
    id: 's',
    amount: 200,
    from: 'b',
    to: 'a',
    date: '2026-12-15',
    status: 'confirmed',
  };
  expect(balances({ ...group, settlements: [settlement] })).toEqual({ a: 1200, b: -200, c: -1000 });
  for (const status of ['pending', 'disputed', 'reversed'] as const)
    expect(balances({ ...group, settlements: [{ ...settlement, status }] })).toEqual(
      balances(group),
    );
  expect(() => balances({ ...group, settlements: [settlement, settlement] })).toThrow();
  expect(balances({ ...group, expenses: [{ ...baseExpense, voided: true }] })).toEqual({
    a: 0,
    b: 0,
    c: 0,
  });
});

it('converts, schedules and formats without decimal drift', () => {
  expect(convert(15, '0,5')).toBe(8);
  expect(convert(1000, '5.6792')).toBe(5679);
  expect(proportional(500, 1, 3)).toBe(167);
  expect(proportional(1000, 1, 3)).toBe(333);
  expect(proportional(5490, 4000, 1000)).toBe(21960);
  expect(proportional(0, 999, 1000)).toBe(0);
  expect(() => proportional(1, 1, 0)).toThrow();
  expect(() => proportional(-1, 1, 1)).toThrow();
  expect(installments(100, 3)).toEqual([34, 33, 33]);
  expect(dueDate('2024-01-31', 1)).toBe('2024-02-29');
  expect(dueDate('2024-01-31', 2)).toBe('2024-03-31');
  expect(() => dueDate('2026-02-29', 0)).toThrow();
  expect(parseMoney('R$ 1.234,5')).toBe(123450);
  expect(parseMoney(money(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
  for (const text of ['-1', '1e5', '0,123', '', 'NaN']) expect(() => parseMoney(text)).toThrow();
});

it('matches the Banco Central static QR example in section 2.6.3', () => {
  const key = '123e4567-e12b-12d1-a456-426655440000';
  expect(pix(key, 'Fulano de Tal', 'BRASILIA')).toBe(
    '00020126580014br.gov.bcb.pix0136' +
      key +
      '5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D',
  );
  expect(pix(key, 'José', 'São Paulo', 1234)).toContain('540512.345802BR5904Jose6009Sao Paulo');
  expect(normalizePixKey('User@Example.com')).toBe('user@example.com');
  expect(() => normalizePixKey('11111111111')).toThrow();
  expect(() => pix(key, 'Jose', 'SP', 0)).toThrow();
});

it('covers Pix key formats, label sanitization and payload limits', () => {
  expect(normalizePixKey('529.982.247-25')).toBe('52998224725');
  expect(normalizePixKey('11.222.333/0001-81')).toBe('11222333000181');
  expect(normalizePixKey('+55 (11) 99999-9999')).toBe('+5511999999999');
  expect(normalizePixKey('123e4567-E12B-12D1-A456-426655440000')).toBe(
    '123e4567-e12b-12d1-a456-426655440000',
  );
  for (const invalid of [
    '',
    '123',
    'user@example',
    '12345678901',
    '11.222.333/0001-80',
    'a'.repeat(70) + '@example.com',
  ]) {
    expect(() => normalizePixKey(invalid)).toThrow();
  }
  const uuid = '123e4567-e12b-12d1-a456-426655440000';
  expect(() => pix(uuid, '   ', 'SP')).toThrow();
  expect(() => pix(uuid, 'Ana', '   ')).toThrow();
  expect(() => pix('11111111111', 'Ana', 'SP')).toThrow();
  expect(() => pix(uuid, 'Ana', 'SP', 10_000_000_000_000)).toThrow(/limite do formato Pix/);
  expect(pix(uuid, 'Ana & Cia.', 'São Paulo')).toContain('5908Ana  Cia6009Sao Paulo');
});

it('validates ledger entries, settlement states and malformed groups', () => {
  expect(ledger(group).reduce((total, posting) => total + posting.delta, 0)).toBe(0);
  expect(ledger({ ...group, expenses: [{ ...baseExpense, voided: true }] })).toEqual([]);
  const settlement: Settlement = {
    id: 's',
    from: 'a',
    to: 'b',
    amount: 100,
    date: '2026-01-01',
    status: 'confirmed',
  };
  expect(() => balances({ ...group, settlements: [{ ...settlement, to: 'a' }] })).toThrow(
    'Acerto inválido.',
  );
  expect(() => balances({ ...group, settlements: [{ ...settlement, to: 'x' }] })).toThrow(
    'Acerto inválido.',
  );
  expect(() =>
    balances({
      ...group,
      settlements: [{ ...settlement, status: 'paid' as Settlement['status'] }],
    }),
  ).toThrow('Acerto inválido.');
  expect(() => balances({ ...group, settlements: [settlement, settlement] })).toThrow(
    'Identificador ausente ou repetido.',
  );
  expect(() => balances({ ...group, settlements: [{ ...settlement, id: '' }] })).toThrow(
    'Identificador ausente ou repetido.',
  );
  expect(() =>
    balances({ ...group, people: [...group.people, { id: 'a', name: 'Outra' }] }),
  ).toThrow('Participante duplicado.');
  expect(() =>
    validateExpense(
      { ...baseExpense, paid: [] as unknown as Record<string, number> },
      group.people,
    ),
  ).toThrow('Participante inválido.');
  expect(() =>
    validateExpense(
      { ...baseExpense, shares: null as unknown as Record<string, number> },
      group.people,
    ),
  ).toThrow('Participante inválido.');
});

it('rejects invalid conversion, scheduling, installments and split inputs', () => {
  expect(convert(1000, '1,5')).toBe(1500);
  for (const rate of ['', '0', 'abc', '1.2.3', '-1', '1,']) {
    expect(() => convert(100, rate)).toThrow();
  }
  expect(installments(100, 1)).toEqual([100]);
  expect(installments(100, 100)).toHaveLength(100);
  expect(() => installments(100, 0)).toThrow();
  expect(() => installments(1, 2)).toThrow();
  expect(() => installments(1300, 1201)).toThrow();
  expect(dueDate('2026-01-01', 0)).toBe('2026-01-01');
  expect(dueDate('2026-01-01', 1)).toBe('2026-02-01');
  for (const [start, index] of [
    ['9999-12-31', 1],
    ['2026-1-1', 0],
    ['2026-02-30', 0],
    ['2026-01-01', -1],
  ] as const) {
    expect(() => dueDate(start, index)).toThrow();
  }
  expect(money(123456)).toBe('R$ 1.234,56');
  expect(money(-5)).toBe('-R$ 0,05');
  expect(parseMoney('12.5')).toBe(1250);
  expect(parseMoney('1.234,56')).toBe(123456);
  for (const text of ['1,234', '12,', '1.2.3']) expect(() => parseMoney(text)).toThrow();
  expect(() => split(10, { a: -1 })).toThrow();
  expect(() => split(100, { a: 1 }, { b: 100 })).not.toThrow();
  expect(() => restaurant([{ price: 100, quantity: 1, weights: { a: 1 } }], 0, 100)).toThrow();
});
