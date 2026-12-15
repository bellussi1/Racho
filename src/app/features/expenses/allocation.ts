import { parseMoney, restaurant, split, sum as totalOf } from '../../../domain';
import type { Expense } from '../../../model';

export interface PersonInput {
  id: string;
  included: boolean;
  exact: string;
  weight: string;
  percent: string;
  paid: string;
}

export interface ItemInput {
  name: string;
  quantity: string;
  unit: string;
  people: string[];
}

export const decimal = (n = 0) => Math.trunc(n / 100) + ',' + String(n % 100).padStart(2, '0');
function read(s: string) {
  const value = s.trim() ? parseMoney(s.trim()) : 0;
  if (value > 999999999999) throw Error('O valor excede o limite de uma despesa.');
  return value;
}

function amounts(rows: PersonInput[], field: 'exact' | 'weight' | 'percent' | 'paid') {
  return Object.fromEntries(
    rows.map((row) => [row.id, read(row[field])]).filter(([, n]) => n !== 0),
  ) as Record<string, number>;
}

export function sum(map: Record<string, number>) {
  return totalOf(Object.values(map));
}

type Allocation = Pick<Expense, 'total' | 'shares' | 'items' | 'extra' | 'discount' | 'weights'>;

export function allocate(input: {
  rows: PersonInput[];
  method: string;
  amount: string;
  items: ItemInput[];
  extra: string;
  discount: string;
}): Allocation {
  const { rows, method } = input;
  if (method === 'items') {
    if (!input.items.length) throw Error('Inclua um item na comanda.');
    const items = input.items.map(({ name, quantity, unit, people }, i) => {
      if (
        !name.trim() ||
        !/^\d+$/.test(quantity) ||
        Number(quantity) < 1 ||
        Number(quantity) > 10000 ||
        !read(unit)
      )
        throw Error('Confira o nome, a quantidade e o preço do item ' + (i + 1) + '.');
      if (!people.length) throw Error('Escolha quem consumiu ' + name + '.');
      return { name: name.trim(), quantity: Number(quantity), unit: read(unit), people };
    });
    const extra = read(input.extra);
    const discount = read(input.discount);
    const shares = restaurant(
      items.map((item) => ({
        price: item.unit,
        quantity: item.quantity,
        weights: Object.fromEntries(item.people.map((id) => [id, 1])),
      })),
      extra,
      discount,
    );
    return { items, shares, total: sum(shares), extra, discount };
  }
  const total = read(input.amount);
  if (!total) throw Error('Informe o valor da despesa.');
  if (method === 'exact') {
    const shares = amounts(rows, 'exact');
    if (sum(shares) !== total) throw Error('As partes precisam somar o total da despesa.');
    return { total, shares };
  }
  const weights =
    method === 'equal'
      ? Object.fromEntries(rows.filter((row) => row.included).map((row) => [row.id, 1]))
      : amounts(rows, method === 'percent' ? 'percent' : 'weight');
  if (!sum(weights)) throw Error('Inclua alguém na divisão.');
  if (method === 'percent' && sum(weights) !== 10000)
    throw Error('As porcentagens precisam somar 100%.');
  return { total, weights, shares: split(total, weights) };
}

export function payments(payer: string, rows: PersonInput[], allocation: Allocation) {
  if (payer === 'individual') return { ...allocation.shares };
  if (payer !== 'multiple') return { [payer]: allocation.total };
  const paid = amounts(rows, 'paid');
  if (sum(paid) !== allocation.total)
    throw Error('Os pagamentos precisam somar o total da despesa.');
  return paid;
}
