import { money } from '../../../domain';
import type { Expense, Group } from '../../../model';

export interface ActivityRow {
  g: Group;
  e: Expense;
}

export interface SearchableActivityRow extends ActivityRow {
  text: string;
}

export function activityText(g: Group, e: Expense): string {
  const people = g.people
    .filter((person) => e.paid[person.id] || e.shares[person.id])
    .map((person) => person.name);
  return [g.name, e.title, e.category, e.date, money(e.total), e.notes ?? '', ...people]
    .join(' ')
    .toLowerCase();
}

/** Filtra e ordena despesas de um escopo de grupos por texto (já normalizado). */
export function filterActivity(groups: Group[], query: string): SearchableActivityRow[] {
  const needle = query.trim().toLowerCase();
  const rows: SearchableActivityRow[] = [];
  for (const g of groups) {
    for (const e of g.expenses) {
      if (needle) {
        const text = activityText(g, e);
        if (!text.includes(needle)) continue;
        rows.push({ g, e, text });
      } else {
        rows.push({ g, e, text: '' });
      }
    }
  }
  rows.sort((a, b) => b.e.date.localeCompare(a.e.date));
  return rows;
}

/**
 * Seleciona as N despesas mais recentes sem ordenar nem montar índice de busca
 * de todo o histórico (O(n·limit), limit pequeno).
 */
export function recentActivity(groups: Group[], limit = 5): ActivityRow[] {
  if (limit <= 0) return [];
  const top: ActivityRow[] = [];
  for (const g of groups) {
    for (const e of g.expenses) {
      if (top.length === limit && e.date <= top[top.length - 1]!.e.date) continue;
      let index = top.findIndex((row) => e.date > row.e.date);
      if (index === -1) index = top.length;
      top.splice(index, 0, { g, e });
      if (top.length > limit) top.pop();
    }
  }
  return top;
}
