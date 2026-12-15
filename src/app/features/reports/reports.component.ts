import { Component, computed, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { money, sum } from '../../../domain';
import type { Group } from '../../../model';
import { SelectComponent } from '../../shared/forms/select/select.component';

function localMonth(iso: string) {
  if (iso.length === 10) return iso.slice(0, 7);
  const date = new Date(iso);
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
}

@Component({
  selector: 'app-reports',
  imports: [FormsModule, SelectComponent],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent {
  group = input.required<Group>();
  me = input.required<string>();
  money = money;
  period = signal('');
  copied = signal('');
  active = computed(() => this.group().expenses.filter((e) => !e.voided));
  months = computed(() =>
    Array.from(new Set(this.active().map((e) => localMonth(e.date))))
      .sort()
      .reverse(),
  );
  readonly periodOptions = computed(() => [
    { value: '', label: 'Todo o período' },
    ...this.months().map((month) => ({ value: month, label: this.month(month) })),
  ]);
  filtered = computed(() =>
    this.period()
      ? this.active().filter((e) => localMonth(e.date) === this.period())
      : this.active(),
  );
  total = computed(() => sum(this.filtered().map((e) => e.total)));
  allTime = computed(() => sum(this.active().map((e) => e.total)));
  budgetLeft = computed(() => (this.group().budget ?? 0) - this.allTime());
  people = computed(() => {
    const payments = new Map<string, number>();
    const shares = new Map<string, number>();
    for (const expense of this.filtered()) {
      for (const [id, value] of Object.entries(expense.paid))
        payments.set(id, (payments.get(id) ?? 0) + value);
      for (const [id, value] of Object.entries(expense.shares))
        shares.set(id, (shares.get(id) ?? 0) + value);
    }
    return this.group()
      .people.map((p) => {
        const paid = payments.get(p.id) ?? 0;
        const consumed = shares.get(p.id) ?? 0;
        return { ...p, paid, consumed, advanced: Math.max(0, paid - consumed) };
      })
      .sort((a, b) => b.consumed - a.consumed);
  });
  categories = computed(() => {
    const amounts = new Map<string, number>();
    for (const e of this.filtered())
      amounts.set(e.category, (amounts.get(e.category) ?? 0) + e.total);
    return [...amounts].sort((a, b) => b[1] - a[1]);
  });
  change = computed(() => {
    if (!this.period()) return null;
    const date = new Date(this.period() + '-01T00:00:00Z');
    date.setUTCMonth(date.getUTCMonth() - 1);
    const previous = date.toISOString().slice(0, 7);
    const expenses = this.active().filter((e) => localMonth(e.date) === previous);
    return expenses.length ? this.total() - sum(expenses.map((e) => e.total)) : null;
  });
  month(value: string) {
    if (!value) return 'Todo o período';
    return new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(value + '-01T00:00:00Z'));
  }
  summary = computed(() =>
    [
      'Rachô • ' + this.group().name,
      this.month(this.period()) + ' · ' + money(this.total()),
      ...this.categories().map(([name, total]) => name + ' — ' + money(total)),
    ].join('\n'),
  );
  async copy() {
    try {
      await navigator.clipboard.writeText(this.summary());
      this.copied.set('Resumo por categoria copiado.');
    } catch {
      this.copied.set('Selecione e copie o resumo abaixo.');
    }
  }
}
