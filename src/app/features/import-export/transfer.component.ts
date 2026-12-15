import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FileSpreadsheet, LucideAngularModule, Upload } from 'lucide-angular';

import { money } from '../../../domain';
import type { Expense, Group } from '../../../model';
import { CheckboxComponent } from '../../shared/forms/checkbox/checkbox.component';
import { SelectComponent, type SelectOption } from '../../shared/forms/select/select.component';
import { csvInput, exportCsv, type Field, preview, report } from './csv';

@Component({
  selector: 'app-transfer',
  imports: [FormsModule, LucideAngularModule, SelectComponent, CheckboxComponent],
  templateUrl: './transfer.component.html',
  styleUrl: './transfer.component.scss',
})
export class TransferComponent {
  readonly group = input.required<Group>();
  readonly userId = input.required<string>();
  readonly imported = output<Expense[]>();
  readonly dismiss = output<void>();
  readonly money = money;
  readonly icons = { Upload, FileSpreadsheet };
  readonly data = signal<ReturnType<typeof csvInput> | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);
  readonly confirmed = signal(false);
  readonly columns: [Field, string][] = [
    ['date', 'Data'],
    ['title', 'Descrição'],
    ['amount', 'Valor'],
    ['payer', 'Pagador'],
    ['currency', 'Moeda (opcional)'],
    ['category', 'Categoria (opcional)'],
  ];
  readonly rows = computed(() => {
    const data = this.data();
    return data ? preview(data, this.group(), this.userId()) : [];
  });
  readonly valid = computed(() => this.rows().flatMap((row) => (row.expense ? [row.expense] : [])));
  readonly mappingOptions = computed<SelectOption[]>(() => {
    const data = this.data();
    const options: SelectOption[] = [{ value: '-1', label: 'Escolher coluna' }];
    if (data && !data.splitwise) {
      data.header.forEach((name, index) => {
        options.push({ value: String(index), label: name || `Coluna ${index + 1}` });
      });
    }
    return options;
  });

  mappingValue(field: Field): string {
    const data = this.data();
    return String(data?.mapping[field] ?? -1);
  }

  async load(file?: File) {
    this.error.set('');
    this.confirmed.set(false);
    this.data.set(null);
    if (!file) return;
    this.loading.set(true);
    try {
      if (file.size > 1024 * 1024) throw Error('O CSV deve ter até 1 MB.');
      this.data.set(csvInput(await file.text()));
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Não foi possível ler o CSV.');
    } finally {
      this.loading.set(false);
    }
  }

  map(field: Field, index: string) {
    this.confirmed.set(false);
    this.data.update(
      (data) => data && { ...data, mapping: { ...data.mapping, [field]: Number(index) } },
    );
  }

  describe(values: Record<string, number>) {
    return this.group()
      .people.filter((p) => (values[p.id] ?? 0) !== 0)
      .map((p) => p.name + ' ' + money(values[p.id] ?? 0))
      .join(', ');
  }

  download(format: 'csv' | 'json') {
    const blob = new Blob(
      [format === 'csv' ? exportCsv(this.group()) : JSON.stringify(this.group(), null, 2)],
      { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' },
    );
    const a = document.createElement('a');
    a.download = 'racho-' + this.group().id + '.' + format;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  print() {
    const page = window.open('', '_blank');
    if (!page) {
      this.error.set('Permita abrir uma nova aba para imprimir.');
      return;
    }
    page.opener = null;
    const doc = page.document;
    doc.title = 'Rachô · ' + this.group().name;
    doc.documentElement.lang = 'pt-BR';
    const heading = doc.createElement('h1');
    heading.textContent = doc.title;
    const table = doc.createElement('table');
    table.style.cssText =
      'width:100%;font:12px sans-serif;border-collapse:collapse;overflow-wrap:anywhere';
    report(this.group()).forEach((row, i) => {
      const tr = table.insertRow();
      row.forEach((value) => {
        const cell = doc.createElement(i ? 'td' : 'th');
        cell.textContent = value;
        cell.style.cssText = 'border:1px solid #aaa;padding:6px;text-align:left';
        tr.append(cell);
      });
    });
    doc.body.append(heading, table);
    page.print();
  }
}
