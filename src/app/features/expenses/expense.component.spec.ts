import { describe, expect, it } from 'vitest';

import { allocate, decimal, payments } from './allocation';

const rows = [
  { id: 'a', included: true, weight: '2', exact: '6,50', percent: '75', paid: '4' },
  { id: 'b', included: true, weight: '1', exact: '3,50', percent: '25', paid: '6' },
];
const input = {
  amount: '10,00',
  method: 'equal',
  rows,
  extra: '1',
  discount: '2',
  items: [
    { name: 'Café', quantity: '2', unit: '3,50', people: ['a'] },
    { name: 'Bolo', quantity: '1', unit: '3', people: ['a', 'b'] },
  ],
};

describe('Formulário de despesa', () => {
  it.each([
    ['equal', { a: 500, b: 500 }],
    ['exact', { a: 650, b: 350 }],
    ['percent', { a: 750, b: 250 }],
    ['weights', { a: 667, b: 333 }],
    ['items', { a: 765, b: 135 }],
  ] as const)('reconcilia %s', (method, shares) => {
    const allocation = allocate({ ...input, method });
    expect(allocation.shares).toEqual(shares);
    expect(payments('individual', rows, allocation)).toEqual(shares);
    expect(payments('a', rows, allocation)).toEqual({ a: allocation.total });
  });
  it('comanda exige atribuição por item e quantidade válida', () => {
    const item = input.items[0];
    if (!item) throw new Error('Fixture de item ausente.');
    for (const invalid of [
      { people: [] },
      { quantity: '1.5' },
      { name: '' },
      { unit: '0' },
      { quantity: '10001' },
    ]) {
      expect(() =>
        allocate({ ...input, method: 'items', items: [{ ...item, ...invalid }] }),
      ).toThrow();
    }
  });
  it('valida pagamentos e participações', () => {
    expect(payments('multiple', rows, allocate(input))).toEqual({ a: 400, b: 600 });
    expect(() => payments('multiple', rows.slice(1), allocate(input))).toThrow();
    for (const method of ['exact', 'percent']) {
      expect(() => allocate({ ...input, method, rows: rows.slice(1) })).toThrow();
    }
    expect(() => allocate({ ...input, rows: [] })).toThrow();
  });
  it('preserva centavos em edição', () => {
    expect(decimal(5)).toBe('0,05');
    expect(decimal(999999999999)).toBe('9999999999,99');
    expect(() => allocate({ ...input, amount: '10000000000' })).toThrow();
  });
});
