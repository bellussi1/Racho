import type { Expense, Group, Person, Settlement } from '../../../model';

const MAX_GROUPS = 500;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value);

function parseNumberMap(value: unknown, label: string): Record<string, number> {
  if (!isRecord(value)) throw Error(`Backup inválido: ${label} deve ser um objeto de valores.`);
  const result: Record<string, number> = {};
  for (const [key, amount] of Object.entries(value)) {
    if (!isInteger(amount) || amount < 0) {
      throw Error(`Backup inválido: ${label}.${key} deve ser um valor em centavos.`);
    }
    result[key] = amount;
  }
  return result;
}

function parsePerson(value: unknown, index: number): Person {
  if (!isRecord(value)) throw Error(`Backup inválido: pessoa ${index + 1}.`);
  const id = value['id'];
  const name = value['name'];
  if (!isText(id) || !id || !isText(name) || !name.trim()) {
    throw Error(`Backup inválido: pessoa ${index + 1} sem id ou nome.`);
  }
  const userId = value['userId'];
  if (userId !== undefined && !isText(userId)) {
    throw Error(`Backup inválido: pessoa ${index + 1} com usuário inválido.`);
  }
  return userId === undefined ? { id, name } : { id, name, userId };
}

function parseExpense(value: unknown, index: number): Expense {
  if (!isRecord(value)) throw Error(`Backup inválido: despesa ${index + 1}.`);
  const id = value['id'];
  const title = value['title'];
  const date = value['date'];
  const category = value['category'];
  const total = value['total'];
  const authorId = value['authorId'];
  const voided = value['voided'];
  if (
    !isText(id) ||
    !id ||
    !isText(title) ||
    !isText(date) ||
    !isText(category) ||
    !isInteger(total) ||
    total < 0 ||
    !isText(authorId) ||
    typeof voided !== 'boolean'
  ) {
    throw Error(`Backup inválido: despesa ${index + 1} incompleta.`);
  }
  const expense: Expense = {
    id,
    title,
    date,
    category,
    total,
    paid: parseNumberMap(value['paid'], `despesa ${index + 1} pago`),
    shares: parseNumberMap(value['shares'], `despesa ${index + 1} consumo`),
    voided,
    authorId,
  };
  const notes = value['notes'];
  const method = value['method'];
  const discount = value['discount'];
  const extra = value['extra'];
  if (notes !== undefined) {
    if (!isText(notes))
      throw Error(`Backup inválido: despesa ${index + 1} com observação inválida.`);
    expense.notes = notes;
  }
  if (method !== undefined) {
    if (!isText(method)) throw Error(`Backup inválido: despesa ${index + 1} com método inválido.`);
    expense.method = method;
  }
  if (discount !== undefined) {
    if (!isInteger(discount))
      throw Error(`Backup inválido: despesa ${index + 1} com desconto inválido.`);
    expense.discount = discount;
  }
  if (extra !== undefined) {
    if (!isInteger(extra))
      throw Error(`Backup inválido: despesa ${index + 1} com acréscimo inválido.`);
    expense.extra = extra;
  }
  const weights = value['weights'];
  if (weights !== undefined) {
    expense.weights = parseNumberMap(weights, `despesa ${index + 1} pesos`);
  }
  const items = value['items'];
  if (items !== undefined) {
    if (!Array.isArray(items))
      throw Error(`Backup inválido: despesa ${index + 1} com itens inválidos.`);
    expense.items = items.map((item, itemIndex) => {
      if (!isRecord(item)) {
        throw Error(`Backup inválido: item ${itemIndex + 1} da despesa ${index + 1}.`);
      }
      const name = item['name'];
      const quantity = item['quantity'];
      const unit = item['unit'];
      const people = item['people'];
      if (
        !isText(name) ||
        typeof quantity !== 'number' ||
        !Number.isFinite(quantity) ||
        !isInteger(unit) ||
        unit < 0 ||
        !Array.isArray(people) ||
        !people.every(isText)
      ) {
        throw Error(`Backup inválido: item ${itemIndex + 1} da despesa ${index + 1}.`);
      }
      return { name, quantity, unit, people: [...people] };
    });
  }
  return expense;
}

const SETTLEMENT_STATUSES = ['pending', 'confirmed', 'disputed', 'reversed'] as const;

function parseSettlement(value: unknown, index: number): Settlement {
  if (!isRecord(value)) throw Error(`Backup inválido: acerto ${index + 1}.`);
  const id = value['id'];
  const from = value['from'];
  const to = value['to'];
  const amount = value['amount'];
  const status = value['status'];
  const date = value['date'];
  if (
    !isText(id) ||
    !id ||
    !isText(from) ||
    !isText(to) ||
    !isInteger(amount) ||
    amount < 0 ||
    !isText(date) ||
    !isText(status) ||
    !(SETTLEMENT_STATUSES as readonly string[]).includes(status)
  ) {
    throw Error(`Backup inválido: acerto ${index + 1} incompleto.`);
  }
  return { id, from, to, amount, date, status: status as Settlement['status'] };
}

function parseGroup(value: unknown, index: number): Group {
  if (!isRecord(value)) throw Error(`Backup inválido: grupo ${index + 1}.`);
  const id = value['id'];
  const name = value['name'];
  const ownerId = value['ownerId'];
  const version = value['version'];
  const people = value['people'];
  const expenses = value['expenses'];
  const settlements = value['settlements'];
  if (
    !isText(id) ||
    !id ||
    !isText(name) ||
    !name.trim() ||
    !isText(ownerId) ||
    !isInteger(version) ||
    version < 0 ||
    !Array.isArray(people) ||
    !people.length ||
    !Array.isArray(expenses) ||
    !Array.isArray(settlements)
  ) {
    throw Error(`Backup inválido: grupo ${index + 1} incompleto.`);
  }
  const type = value['type'];
  const budget = value['budget'];
  const archived = value['archived'];
  const description = value['description'];
  const group: Group = {
    id,
    name,
    type: isText(type) && type.trim() ? type : 'Amigos',
    people: people.map(parsePerson),
    expenses: expenses.map(parseExpense),
    settlements: settlements.map(parseSettlement),
    version,
    ownerId,
  };
  if (budget !== undefined) {
    if (!isInteger(budget) || budget < 0)
      throw Error(`Backup inválido: orçamento do grupo ${index + 1}.`);
    group.budget = budget;
  }
  if (archived !== undefined) {
    if (typeof archived !== 'boolean')
      throw Error(`Backup inválido: arquivado do grupo ${index + 1}.`);
    group.archived = archived;
  }
  if (description !== undefined) {
    if (!isText(description)) throw Error(`Backup inválido: descrição do grupo ${index + 1}.`);
    group.description = description;
  }
  return group;
}

export function parseBackupData(data: unknown): Group[] {
  let list: unknown[];
  if (Array.isArray(data)) {
    list = data;
  } else if (isRecord(data) && Array.isArray(data['groups']) && !('people' in data)) {
    list = data['groups'];
  } else if (isRecord(data) && 'id' in data && 'people' in data) {
    list = [data];
  } else {
    throw Error('Backup inválido: esperado um grupo ou uma lista de grupos.');
  }
  if (!list.length) throw Error('Backup sem grupos.');
  if (list.length > MAX_GROUPS) throw Error('Backup grande demais.');
  return list.map(parseGroup);
}

export function parseBackup(text: string): Group[] {
  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch {
    throw Error('O arquivo não é um JSON válido.');
  }
  return parseBackupData(data);
}

/**
 * Grupo exportado por outra pessoa passa a pertencer a quem importa, para continuar editável
 * neste navegador (onde existe um único perfil local).
 */
export function adoptImportedGroup(group: Group, userId: string): Group {
  const owner =
    group.people.find((person) => person.userId === group.ownerId) ??
    group.people.find((person) => person.name.trim().toLowerCase() === 'você') ??
    group.people[0];
  if (!owner) return { ...group, ownerId: userId };
  const previousOwner = group.ownerId;
  return {
    ...group,
    ownerId: userId,
    people: group.people.map((person) => (person.id === owner.id ? { ...person, userId } : person)),
    expenses: group.expenses.map((expense) =>
      expense.authorId === previousOwner ? { ...expense, authorId: userId } : expense,
    ),
  };
}
