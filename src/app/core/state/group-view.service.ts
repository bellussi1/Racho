import { computed, inject, Injectable, signal } from '@angular/core';

import type { Group } from '../../../model';
import { createProjectionIndex, type GroupProjection } from './projections';
import { Store } from './store';

const FAVORITES_KEY = 'favorites';
const browser = typeof window !== 'undefined';

function loadFavorites(): string[] {
  if (!browser) return [];
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
    return Array.isArray(stored) && stored.every((id) => typeof id === 'string') ? stored : [];
  } catch {
    return [];
  }
}

/** Estado derivado compartilhado (grupos ordenados, projeções incrementais e resumo). */
@Injectable({ providedIn: 'root' })
export class GroupViewService {
  private readonly store = inject(Store);
  private readonly index = createProjectionIndex();

  readonly uid = computed(() => this.store.session()?.userId ?? '');
  readonly projections = computed(() => this.index.select(this.store.groups(), this.uid()));
  readonly favorites = signal<string[]>(loadFavorites());
  readonly groups = computed(() => {
    const favorites = this.favorites();
    return [...this.store.groups()].sort(
      (a, b) =>
        Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)) ||
        Number(a.archived || false) - Number(b.archived || false) ||
        a.name.localeCompare(b.name, 'pt-BR'),
    );
  });
  readonly summary = computed(() => {
    let incoming = 0,
      outgoing = 0,
      spent = 0;
    const now = new Date();
    const debts: Array<{
      g: Group;
      t: GroupProjection['plan'][number];
      receive: boolean;
      name: string;
    }> = [];
    const projections = this.projections();
    for (const g of this.groups()) {
      const projection = projections.get(g.id);
      if (!projection) continue;
      const id = projection.meId;
      const n = projection.myBalance;
      incoming += Math.max(n, 0);
      outgoing += Math.max(-n, 0);
      if (!id) continue;
      for (const e of g.expenses) {
        const d = new Date(e.date);
        if (!e.voided && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear())
          spent += e.shares[id] ?? 0;
      }
      projection.plan.forEach((t, index) => {
        if (t.from !== id && t.to !== id) return;
        const row = projection.planRows[index];
        debts.push({
          g,
          t,
          receive: t.to === id,
          name: row ? (t.to === id ? row.fromName : row.toName) : '',
        });
      });
    }
    return { incoming, outgoing, spent, debts };
  });

  favorite(id: string): void {
    this.favorites.update((ids) =>
      ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
    );
    if (browser) localStorage.setItem(FAVORITES_KEY, JSON.stringify(this.favorites()));
  }

  projection(id: string): GroupProjection | null {
    return this.projections().get(id) ?? null;
  }
}
