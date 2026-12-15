import { z } from 'zod';

import { restaurant, split, validateExpense } from '../src/domain';
import type { Group } from '../src/model';

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, index) => equal(value, b[index]))
    );
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && equal(left[key], right[key]))
  );
}

export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function requireThat(
  condition: unknown,
  status: number,
  message?: string,
): asserts condition {
  if (!condition)
    throw new Failure(
      status,
      message ??
        (
          {
            401: 'Sessão inválida ou expirada.',
            403: 'Você não pode fazer isso.',
            404: 'Registro indisponível.',
            409: 'Operação em conflito.',
            413: 'Grupo muito grande.',
            429: 'Tente novamente em um minuto.',
          } as Record<number, string>
        )[status] ??
        'Dados inválidos.',
    );
}

const id = z.uuid().refine((v) => v === v.toLowerCase());
const name = z.string().trim().min(1).max(80);
const cents = z.int().min(0).max(999999999999);
const date = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
const distribution = z.record(id, cents);
const expense = z.strictObject({
  id,
  authorId: id,
  title: z.string().trim().min(1).max(160),
  category: name,
  date,
  total: cents.positive(),
  paid: distribution,
  shares: distribution,
  voided: z.boolean(),
  notes: z.string().max(2000).optional(),
  method: name.optional(),
  weights: z.record(id, z.number().nonnegative().max(1e12)).optional(),
  discount: cents.optional(),
  extra: cents.optional(),
  items: z
    .array(
      z.strictObject({
        name: z.string().trim().min(1).max(160),
        quantity: z.int().positive().max(10000),
        unit: cents,
        people: z.array(id).min(1),
      }),
    )
    .max(500)
    .optional(),
});

const snapshot = z.strictObject({
  id,
  name,
  type: name,
  version: z.int().nonnegative(),
  ownerId: id,
  budget: cents.optional(),
  archived: z.boolean().optional(),
  description: z.string().max(2000).optional(),
  people: z
    .array(z.strictObject({ id, name, userId: id.optional() }))
    .min(1)
    .max(500),
  expenses: z.array(expense).max(10000),
  settlements: z
    .array(
      z.strictObject({
        id,
        from: id,
        to: id,
        amount: cents.positive(),
        date,
        status: z.enum(['pending', 'confirmed', 'disputed', 'reversed']),
      }),
    )
    .max(10000),
});

export const writeSchema = z.strictObject({
  group: snapshot,
  baseVersion: z.int().nonnegative(),
  operationId: id,
});
export type Snapshot = z.infer<typeof snapshot>;

function unique<T extends { id: string }>(list: T[]) {
  const index = new Map(list.map((item) => [item.id, item]));
  requireThat(index.size === list.length, 400);
  return index;
}

export function checkChanges(previous: Group | undefined, group: Snapshot, actor: string) {
  const owner = group.ownerId === actor;
  const people = unique(group.people);
  const expenses = unique(group.expenses);
  const settlements = unique(group.settlements);
  if (previous) {
    requireThat(previous.ownerId === group.ownerId, 403);
    if (!owner) {
      const metadata = ({ expenses, settlements, version, ...rest }: Group) => rest;
      requireThat(equal(metadata(previous), metadata(group)), 403);
    }
    for (const p of previous.people)
      requireThat(people.has(p.id) && p.userId === people.get(p.id)?.userId, 403);
    for (const e of previous.expenses) {
      const after = expenses.get(e.id);
      requireThat(after && after.authorId === e.authorId, 403);
      requireThat(owner || e.authorId === actor || equal(e, after), 403);
    }
    for (const s of previous.settlements) requireThat(settlements.has(s.id), 403);
  } else {
    requireThat(owner && group.people.filter((p) => p.userId === actor).length === 1, 403);
  }
  for (const p of group.people) {
    if (!previous) requireThat(!p.userId || p.userId === actor, 403);
    else if (p.userId)
      requireThat(
        previous.people.some((o) => o.id === p.id && p.userId === o.userId),
        403,
      );
  }
  const before = unique(previous?.expenses ?? []);
  let total = 0n;
  for (const e of group.expenses) {
    if (!before.has(e.id)) requireThat(e.authorId === actor, 403);
    total += BigInt(e.total);
    try {
      validateExpense(e, group.people);
      if (e.weights) {
        requireThat(
          Object.keys(e.weights).every((key) => people.has(key)),
          400,
        );
        if (e.method === 'percent')
          requireThat(Object.values(e.weights).reduce((a, b) => a + b, 0) === 10000, 400);
        if (e.method === 'equal')
          requireThat(
            Object.values(e.weights).every((w) => w === 0 || w === 1),
            400,
          );
        requireThat(equal(split(e.total, e.weights), e.shares), 400);
      }
      if (e.method === 'items' || e.items) {
        requireThat(e.items?.length, 400);
        const items = e.items.map((item) => {
          requireThat(
            item.people.every((p) => people.has(p)) &&
              new Set(item.people).size === item.people.length,
            400,
          );
          return {
            price: item.unit,
            quantity: item.quantity,
            weights: Object.fromEntries(item.people.map((id) => [id, 1])),
          };
        });
        requireThat(equal(restaurant(items, e.extra, e.discount), e.shares), 400);
      }
    } catch {
      throw new Failure(400, 'Rateio ou pagamento inconsistente.');
    }
  }
  const represents = (key: string) => (people.get(key)?.userId ?? group.ownerId) === actor;
  const old = unique(previous?.settlements ?? []);
  for (const s of group.settlements) {
    total += BigInt(s.amount);
    requireThat(!expenses.has(s.id), 400);
    requireThat(s.from !== s.to && people.has(s.from) && people.has(s.to), 400);
    const prior = old.get(s.id);
    if (!prior) {
      requireThat(s.status === 'pending' && represents(s.from), 403);
    } else if (!equal(prior, s)) {
      requireThat(equal({ ...prior, status: s.status }, s), 403);
      const received =
        prior.status === 'pending' &&
        ['confirmed', 'disputed'].includes(s.status) &&
        represents(s.to);
      const reversed =
        prior.status === 'confirmed' && s.status === 'reversed' && represents(s.from);
      requireThat(received || reversed, 403);
    }
  }
  requireThat(total <= BigInt(Number.MAX_SAFE_INTEGER), 400);
}
