export type Amounts = Record<string, number>;

export function integer(n: number, minimum = 0): number {
  if (!Number.isSafeInteger(n) || n < minimum) throw new Error('Valor inválido ou fora do limite.');
  return n;
}

export function sum(values: number[]): number {
  return values.reduce((acc, value) => integer(acc + integer(value)), 0);
}

export function parseMoney(text: string): number {
  const raw = text.trim().replace(/^R\$\s*/, '');
  const match =
    /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(raw) ?? /^(\d+)\.(\d{1,2})$/.exec(raw);
  const whole = match?.[1];
  if (!whole) throw new Error('Informe um valor como 12,50.');
  return integer(Number(whole.replaceAll('.', '') + (match?.[2] ?? '').padEnd(2, '0')));
}

const br = new Intl.NumberFormat('pt-BR');
export function money(cents: number): string {
  const value = BigInt(integer(Math.abs(cents)));
  return (
    (cents < 0 ? '-' : '') +
    'R$ ' +
    br.format(value / 100n) +
    ',' +
    String(value % 100n).padStart(2, '0')
  );
}

// Fixed shares are allocated first. Weights apply only to the remainder.
export function split(total: number, weights: Amounts, fixed: Amounts = {}): Amounts {
  const rest = BigInt(integer(integer(total) - sum(Object.values(fixed))));
  const denominator = BigInt(sum(Object.values(weights)));
  if (rest && !denominator)
    throw new Error('Confira a divisão. O total ainda não foi distribuído.');
  const result: Amounts = { ...fixed };
  const order = Object.keys(weights).sort();
  let left = rest;
  const ranked = order.map((id) => {
    const product = rest * BigInt(weights[id] ?? 0);
    const share = product / (denominator || 1n);
    left -= share;
    Object.defineProperty(result, id, {
      value: Number(share) + (Object.hasOwn(fixed, id) ? (fixed[id] ?? 0) : 0),
      writable: true,
      enumerable: true,
      configurable: true,
    });
    return { id, remainder: product % (denominator || 1n) };
  });
  ranked.sort((a, b) => Number(b.remainder - a.remainder));
  for (const { id } of ranked.slice(0, Number(left))) result[id] = (result[id] ?? 0) + 1;
  return result;
}

export function convert(amount: number, rate: string): number {
  if (!/^\d{1,15}([.,]\d{1,15})?$/.test(rate)) throw new Error('Câmbio inválido.');
  const [whole, fraction = ''] = rate.split(/[.,]/);
  const numerator = BigInt(whole + fraction);
  if (!numerator) throw new Error('O câmbio precisa ser positivo.');
  const denominator = 10n ** BigInt(fraction.length);
  return integer(Number((BigInt(integer(amount)) * numerator + denominator / 2n) / denominator));
}

// Exact amount * numerator / denominator, rounded half-up to the nearest cent.
export function proportional(amount: number, numerator: number, denominator: number): number {
  const a = BigInt(integer(amount));
  const n = BigInt(integer(numerator));
  const d = BigInt(integer(denominator, 1));
  return integer(Number((a * n + d / 2n) / d));
}

export function installments(total: number, count: number): number[] {
  if (integer(count, 1) > 1200 || count > integer(total))
    throw new Error('Número de parcelas inválido.');
  const amount = BigInt(total);
  const n = BigInt(count);
  return Array.from({ length: count }, (_, i) => Number(amount / n) + (i < amount % n ? 1 : 0));
}

export function dueDate(start: string, index: number): string {
  const date = new Date(start + 'T00:00:00Z');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
    !Number.isFinite(+date) ||
    !date.toISOString().startsWith(start)
  )
    throw new Error('Data inválida.');
  const day = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + integer(index) + 1, 0);
  date.setUTCDate(Math.min(day, date.getUTCDate()));
  if (!Number.isFinite(+date) || date.getUTCFullYear() > 9999)
    throw new Error('Vencimento inválido.');
  return date.toISOString().slice(0, 10);
}

export function restaurant(
  items: { price: number; quantity: number; weights: Amounts }[],
  fee = 0,
  discount = 0,
): Amounts {
  const consumption = new Map<string, number>();
  for (const item of items) {
    const subtotal = integer(item.price, 1) * integer(item.quantity, 1);
    for (const [id, cents] of Object.entries(split(subtotal, item.weights))) {
      consumption.set(id, integer((consumption.get(id) ?? 0) + cents));
    }
  }
  const base = sum([...consumption.values()]);
  return split(
    integer(integer(base - integer(discount)) + integer(fee), 1),
    Object.fromEntries(consumption),
  );
}
