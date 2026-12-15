import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  type OnInit,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Check, LucideAngularModule, Plus, Trash2, X } from 'lucide-angular';

import { money, validateExpense } from '../../../domain';
import type { Expense, Group } from '../../../model';
import { CheckboxComponent } from '../../shared/forms/checkbox/checkbox.component';
import { DateTimeComponent } from '../../shared/forms/datetime/datetime.component';
import { SelectComponent, type SelectOption } from '../../shared/forms/select/select.component';
import { allocate, decimal, type ItemInput, payments, type PersonInput } from './allocation';

function localTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

@Component({
  selector: 'app-expense',
  imports: [
    ReactiveFormsModule,
    LucideAngularModule,
    SelectComponent,
    CheckboxComponent,
    DateTimeComponent,
  ],
  templateUrl: './expense.component.html',
  styleUrl: './expense.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseComponent implements OnInit {
  readonly group = input.required<Group>();
  readonly me = input.required<string>();
  readonly expense = input<Expense>();
  readonly saved = output<Expense>();
  readonly dismiss = output<void>();
  readonly icons = { Check, Plus, Trash2, X };
  readonly money = money;
  readonly categories = [
    'Alimentação',
    'Mercado',
    'Transporte',
    'Hospedagem',
    'Lazer',
    'Casa',
    'Saúde',
    'Compras',
    'Outros',
  ];
  readonly methodOptions: SelectOption[] = [
    { value: 'equal', label: 'Igualmente' },
    { value: 'exact', label: 'Valores exatos' },
    { value: 'percent', label: 'Porcentagem' },
    { value: 'weights', label: 'Pesos ou cotas' },
    { value: 'items', label: 'Por item · Comanda' },
  ];
  readonly payerOptions = computed<SelectOption[]>(() => [
    ...this.group().people.map((person) => ({
      value: person.id,
      label: person.name + (person.id === this.me() ? ' (você)' : ''),
    })),
    { value: 'multiple', label: 'Várias pessoas' },
    { value: 'individual', label: 'Cada um pagou sua parte' },
  ]);
  readonly categoryOptions = computed<SelectOption[]>(() => {
    this.group();
    this.expense();
    return this.categories.map((category) => ({ value: category, label: category }));
  });
  private readonly fb = inject(FormBuilder).nonNullable;
  private row(data: PersonInput) {
    return this.fb.group(data);
  }
  private item(data: ItemInput) {
    return this.fb.group({ ...data, people: this.fb.control(data.people) });
  }
  readonly rows = this.fb.array<ReturnType<typeof this.row>>([]);
  readonly items = this.fb.array<ReturnType<typeof this.item>>([]);
  readonly form = this.fb.group({
    title: '',
    amount: '',
    category: 'Alimentação',
    date: localTime(new Date()),
    payer: '',
    method: 'equal',
    notes: '',
    rows: this.rows,
    items: this.items,
    extra: '',
    discount: '',
  });
  private readonly changes = toSignal(this.form.valueChanges);
  readonly preview = computed(() => {
    this.changes();
    try {
      return { result: allocate(this.form.getRawValue()), message: '' };
    } catch (e) {
      return { result: undefined, message: e instanceof Error ? e.message : 'Confira os valores.' };
    }
  });
  readonly recentTitles = computed(() => {
    const seen = new Set<string>();
    const titles: string[] = [];
    for (const expense of [...this.group().expenses].sort((a, b) => b.date.localeCompare(a.date))) {
      const title = expense.title.trim();
      const key = title.toLowerCase();
      if (!title || seen.has(key)) continue;
      seen.add(key);
      titles.push(title);
      if (titles.length >= 6) break;
    }
    return titles;
  });
  readonly attempted = signal(false);
  readonly duplicate = signal(false);
  readonly error = signal('');

  setIncluded(mode: 'all' | 'me'): void {
    const me = this.me();
    this.rows.controls.forEach((row, index) => {
      const id = this.group().people[index]?.id;
      row.controls.included.setValue(mode === 'all' || id === me);
    });
  }

  ngOnInit() {
    const e = this.expense();
    const payers = Object.keys(e?.paid ?? {}).filter((id) => e?.paid[id]);
    const method =
      e?.method ?? (e ? 'exact' : this.group().type === 'Restaurante' ? 'items' : 'equal');
    this.form.patchValue({
      title: e?.title ?? '',
      amount: e ? decimal(e.total) : '',
      method,
      payer: payers.length > 1 ? 'multiple' : (payers[0] ?? this.me()),
      category: e?.category ?? 'Alimentação',
      date: localTime(e ? new Date(e.date) : new Date()),
      notes: e?.notes ?? '',
      extra: e?.extra ? decimal(e.extra) : '',
      discount: e?.discount ? decimal(e.discount) : '',
    });
    if (e && !this.categories.includes(e.category)) this.categories.push(e.category);
    for (const { id } of this.group().people) {
      this.rows.push(
        this.row({
          id,
          included: !e || !!(e.weights ?? e.shares)[id],
          exact: e?.shares[id] ? decimal(e.shares[id]) : '',
          paid: e?.paid[id] ? decimal(e.paid[id]) : '',
          weight: method === 'weights' ? decimal(e?.weights?.[id]) : '1',
          percent: method === 'percent' ? decimal(e?.weights?.[id]) : '',
        }),
      );
    }
    for (const it of e?.items ?? [])
      this.items.push(this.item({ ...it, quantity: String(it.quantity), unit: decimal(it.unit) }));
    if (!this.items.length) this.addItem();
  }

  addItem() {
    this.items.push(
      this.item({
        name: '',
        unit: '',
        quantity: '1',
        people: this.group().people.map((p) => p.id),
      }),
    );
  }

  toggle(i: number, id: string) {
    const control = this.items.at(i).controls.people;
    const ids = control.value;
    control.setValue(ids.includes(id) ? ids.filter((p) => p !== id) : [...ids, id]);
  }

  resetWarnings() {
    this.error.set('');
    this.duplicate.set(false);
  }

  save() {
    this.attempted.set(true);
    const data = this.form.getRawValue();
    const current = this.expense();
    const result = this.preview().result;
    try {
      if (!data.title.trim()) throw Error('Dê um nome à despesa.');
      if (!result) throw Error(this.preview().message);
      if (!Number.isFinite(Date.parse(data.date))) throw Error('Confira a data e a hora.');
      const authorId =
        current?.authorId ?? this.group().people.find((p) => p.id === this.me())?.userId;
      if (!authorId) throw Error('Não foi possível identificar a sua conta.');
      const entry: Expense = {
        id: current?.id ?? crypto.randomUUID(),
        authorId,
        title: data.title.trim(),
        method: data.method,
        category: data.category,
        notes: data.notes.trim(),
        voided: current?.voided ?? false,
        date:
          current && data.date === localTime(new Date(current.date))
            ? current.date
            : new Date(data.date).toISOString(),
        paid: payments(data.payer, data.rows, result),
        ...result,
      };
      validateExpense(entry, this.group().people);
      if (entry.total > 999999999999) throw Error('O valor excede o limite de uma despesa.');
      if (
        !this.duplicate() &&
        this.group().expenses.some(
          (other) =>
            other.id !== entry.id &&
            !other.voided &&
            other.total === entry.total &&
            other.title.toLowerCase() === entry.title.toLowerCase() &&
            localTime(new Date(other.date)).slice(0, 10) === data.date.slice(0, 10),
        )
      ) {
        this.duplicate.set(true);
        throw Error(
          'Já existe uma despesa com esse nome e valor no mesmo dia. Salvar mesmo assim?',
        );
      }
      this.saved.emit(entry);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Confira os dados e tente de novo.');
    }
  }
}
