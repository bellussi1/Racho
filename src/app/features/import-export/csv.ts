import Papa from 'papaparse';

import { money, parseMoney, split, validateExpense } from '../../../domain';
import type { Expense, Group } from '../../../model';
import { decimal } from '../expenses/allocation';

const key = (text: string) => text.trim().toLocaleLowerCase('pt-BR');
const columns = {
  title: ['description', 'descrição', 'descricao', 'título'],
  date: ['date', 'data'],
  amount: ['cost', 'valor', 'total', 'custo'],
  payer: ['payer', 'pagador', 'quem pagou'],
  category: ['category', 'categoria'],
  currency: ['currency', 'moeda'],
};
export type Field = keyof typeof columns;
export type MapColumns = Record<Field, number>;
export function csvInput(text: string) {
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: 'greedy',
    delimitersToGuess: [',', ';', '\t'],
  });
  if (parsed.errors.length || parsed.data.length < 2)
    throw Error('Confira o cabeçalho, delimitadores e aspas do CSV.');
  if (parsed.data.length > 501) throw Error('Importe até 500 despesas por arquivo.');
  const header = parsed.data[0];
  if (!header) throw Error('Confira o cabeçalho, delimitadores e aspas do CSV.');
  const rows = parsed.data.slice(1);
  if (header.length > 505) throw Error('Muitas colunas no CSV.');
  const mapping = Object.fromEntries(
    Object.entries(columns).map(([field, names]) => [
      field,
      header.findIndex((h) => names.includes(key(h))),
    ]),
  ) as MapColumns;
  const splitwise =
    mapping.date === 0 &&
    mapping.title === 1 &&
    mapping.category === 2 &&
    mapping.amount === 3 &&
    mapping.currency === 4 &&
    header.length > 5;
  return { header, rows, mapping, splitwise };
}
type Csv = ReturnType<typeof csvInput>;
export type Preview = { line: number; error: string; expense?: Expense };

function dateOnly(s: string) {
  const date = s.trim().replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');
  const iso = date + 'T12:00:00.000Z';
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(iso)) ||
    new Date(iso).toISOString() !== iso
  )
    throw Error('Use uma data válida em DD/MM/AAAA ou AAAA-MM-DD.');
  return iso;
}

function singlePayer(
  values: string[],
  names: string[],
  identify: (s: string) => string,
  total: number,
) {
  const entries = values.map((value, i) => {
    const text = value.trim();
    if (!text) throw Error('Saldo em branco.');
    const amount = parseMoney(text.replace(/^[-+]/, '')) * (text.startsWith('-') ? -1 : 1);
    if (Math.abs(amount) > total) throw Error('Saldo superior ao valor da despesa.');
    return { id: identify(names[i] ?? ''), amount };
  });
  const creditors = entries.filter((e) => e.amount > 0);
  const creditor = creditors[0];
  if (
    new Set(entries.map((e) => e.id)).size !== entries.length ||
    creditors.length !== 1 ||
    !creditor ||
    entries.reduce((a, b) => a + b.amount, 0) !== 0
  )
    throw Error('Saldos inconsistentes ou pagador ambíguo.');
  const payer = creditor.id;
  return {
    paid: { [payer]: total },
    shares: Object.fromEntries(entries.map((e) => [e.id, (e.id === payer ? total : 0) - e.amount])),
  };
}

export function preview(csv: Csv, group: Group, userId: string): Preview[] {
  const { header, rows, mapping: m, splitwise } = csv;
  const identify = (name: string) => {
    const matches = group.people.filter((p) => key(p.name) === key(name));
    const match = matches[0];
    if (matches.length !== 1 || !match)
      throw Error('Confira o participante “' + name + '” no grupo.');
    return match.id;
  };
  const fingerprint = (e: Expense) => JSON.stringify([key(e.title), e.date.slice(0, 10), e.total]);
  const known = new Set(group.expenses.filter((e) => !e.voided).map(fingerprint));
  return rows.map((row, i) => {
    const line = i + 2;
    try {
      if (row.length !== header.length) throw Error('Número incorreto de colunas.');
      if (
        !splitwise &&
        new Set(Object.values(m).filter((index) => index >= 0)).size !==
          Object.values(m).filter((index) => index >= 0).length
      )
        throw Error('Não repita colunas no mapeamento.');
      if (m.currency >= 0 && key(row[m.currency] ?? '') !== 'brl') throw Error('Apenas BRL.');
      const category = row[m.category]?.trim() || 'Outros';
      if (
        [
          'pagamento',
          'payment',
          'settlement',
          'acerto',
          'reembolso',
          'refund',
          'transfer',
          'transferência',
        ].includes(key(category))
      )
        throw Error('Registre acertos separadamente.');
      const title = row[m.title]?.trim();
      const rawAmount = row[m.amount];
      const rawDate = row[m.date];
      if (!title || title.length > 160 || category.length > 80 || !rawAmount || !rawDate)
        throw Error('Confira descrição, categoria, data e valor.');
      const total = parseMoney(rawAmount);
      if (!total || total > 999999999999) throw Error('Valor fora do limite.');
      const date = dateOnly(rawDate);
      const allocation = splitwise
        ? singlePayer(row.slice(5), header.slice(5), identify, total)
        : {
            paid: { [identify(row[m.payer] ?? '')]: total },
            shares: split(total, Object.fromEntries(group.people.map((p) => [p.id, 1]))),
          };
      const expense: Expense = {
        id: crypto.randomUUID(),
        authorId: userId,
        category,
        title,
        total,
        date,
        voided: false,
        method: 'exact',
        ...allocation,
      };
      validateExpense(expense, group.people);
      if (known.has(fingerprint(expense))) throw Error('Possível duplicata.');
      known.add(fingerprint(expense));
      return { line, expense, error: '' };
    } catch (e) {
      return { line, error: e instanceof Error ? e.message : 'Linha inválida.' };
    }
  });
}

export function report(group: Group) {
  const describe = (map: Record<string, number>) =>
    group.people
      .filter((p) => (map[p.id] ?? 0) !== 0)
      .map((p) => p.name + ' ' + money(map[p.id] ?? 0))
      .join(', ');
  return [
    ['Data', 'Descrição', 'Categoria', 'Total BRL', 'Pagamentos', 'Consumo', 'Status'],
    ...group.expenses.map((e) => [
      e.date.slice(0, 10),
      e.title,
      e.category,
      decimal(e.total),
      describe(e.paid),
      describe(e.shares),
      e.voided ? 'Anulada' : 'Ativa',
    ]),
    ...group.settlements.map((s) => [
      s.date.slice(0, 10),
      'Acerto',
      'Transferência',
      decimal(s.amount),
      describe({ [s.from]: s.amount }),
      describe({ [s.to]: s.amount }),
      s.status,
    ]),
  ];
}
export function exportCsv(group: Group) {
  return (
    '\uFEFF' + Papa.unparse(report(group), { delimiter: ';', escapeFormulae: /^[\s]*[=+@\-\t\r]/ })
  );
}
