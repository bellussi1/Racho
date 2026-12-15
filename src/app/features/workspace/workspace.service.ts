import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';

import { parseMoney, split, sum } from '../../../domain';
import { type Expense, type Group, type Settlement } from '../../../model';
import { GroupViewService } from '../../core/state/group-view.service';
import { Store, uuid } from '../../core/state/store';
import { type Handoff, HandoffService } from '../../shared/handoff/handoff';
import { qrDataUrl } from '../../shared/utilities/qr';

const upsert = <T extends { id: string }>(rows: T[], item: T) =>
  rows.some((r) => r.id === item.id)
    ? rows.map((r) => (r.id === item.id ? item : r))
    : [...rows, item];
const browser = typeof window !== 'undefined';
const CALC_KEY = 'racho-calc';

/** Diálogos e operações da área autenticada (mantém o App Shell só com layout/navegação). */
@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  readonly store = inject(Store);
  readonly view = inject(GroupViewService);
  private readonly router = inject(Router);
  private readonly handoffService = inject(HandoffService);

  readonly types = [
    'Amigos',
    'Viagem',
    'Restaurante',
    'Churrasco',
    'Festa',
    'Casa',
    'República',
    'Casal',
    'Assinaturas',
    'Personalizado',
  ];
  readonly typeOptions = this.types.map((type) => ({ value: type, label: type }));

  readonly mode = signal('');
  readonly error = signal('');
  readonly waiting = signal(false);
  readonly googleEnabled = computed(() => this.store.authConfig().google);

  name = '';
  title = '';
  type = 'Amigos';
  people = '';
  budget = '';
  description = '';
  link = '';
  qr = '';
  copied = false;
  base: Group | undefined;
  expense: Expense | undefined;
  calc: { total: number; count: number } | undefined;
  handoff: Handoff | null = null;
  history: { date: string; userId: string; group: Group }[] = [];
  invite: string | null = null;

  constructor() {
    if (!browser) return;
    this.invite = new URLSearchParams(location.hash.slice(1)).get('convite');
    try {
      const raw = sessionStorage.getItem(CALC_KEY);
      if (raw) {
        const data = JSON.parse(raw) as { total?: unknown; count?: unknown };
        if (typeof data.total === 'number' && typeof data.count === 'number') {
          this.calc = { total: data.total, count: data.count };
        }
      }
    } catch {
      sessionStorage.removeItem(CALC_KEY);
    }
  }

  uid(): string {
    return this.store.session()?.userId ?? '';
  }

  me(g: Group): string {
    return g.people.find((person) => person.userId === this.uid())?.id ?? '';
  }

  startCalculation(calc: { total: number; count: number }): void {
    this.calc = calc;
    if (browser) sessionStorage.setItem(CALC_KEY, JSON.stringify(calc));
    this.open('Começar');
  }

  async run(fn: () => Promise<void>): Promise<void> {
    if (this.waiting()) return;
    this.waiting.set(true);
    this.error.set('');
    try {
      await fn();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Não foi possível concluir.');
    } finally {
      this.waiting.set(false);
    }
  }

  open(mode: string, g?: Group, e?: Expense): void {
    this.base = g;
    if (mode === 'Despesa' && g && browser) localStorage.setItem('lastGroup', g.id);
    this.expense = e;
    this.error.set('');
    this.link = this.qr = '';
    this.copied = false;
    if (mode === 'Grupo') {
      const h = g ? null : this.handoff;
      this.title = g?.name ?? h?.groupName ?? '';
      this.type = g?.type ?? h?.type ?? 'Amigos';
      this.people = g
        ? ''
        : h
          ? h.others.join(', ')
          : this.calc
            ? Array.from({ length: this.calc.count - 1 }, (_, i) => 'Pessoa ' + (i + 2)).join(', ')
            : '';
      this.budget = g?.budget
        ? (BigInt(g.budget) / 100n).toString() + ',' + String(g.budget % 100).padStart(2, '0')
        : '';
      this.description = g?.description ?? h?.description ?? '';
    }
    this.mode.set(mode);
  }

  close(): void {
    this.mode.set('');
    this.error.set('');
    this.calc = undefined;
    if (browser) sessionStorage.removeItem(CALC_KEY);
    this.handoff = null;
    this.handoffService.clear();
  }

  private afterAuth(): void {
    if (this.invite) this.open('Convite');
    else if (this.calc || this.handoff || this.handoffService.pending()) {
      this.handoff = this.handoff ?? this.handoffService.pending();
      this.open('Grupo');
    } else this.close();
  }

  async authenticate(): Promise<void> {
    const name = this.name.trim();
    if (!name) throw Error('Informe seu nome.');
    await this.store.guest(name);
    this.afterAuth();
  }

  async startGoogle(): Promise<void> {
    const url = await this.store.startGoogle();
    location.assign(url);
  }

  async finishGoogleAuth(code: string): Promise<void> {
    this.mode.set('Entrar');
    await this.run(async () => {
      await this.store.exchangeGoogle(code);
      this.afterAuth();
    });
  }

  async join(): Promise<void> {
    const group = await this.store.join(this.invite!);
    this.invite = null;
    history.replaceState(null, '', '/');
    this.close();
    await this.router.navigate(['/groups', group.id]);
  }

  async saveGroup(): Promise<void> {
    const g = this.base;
    const additions = this.people
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean)
      .map((name) => ({ id: uuid(), name }));
    const people = [
      ...(g?.people ?? [
        { id: uuid(), name: this.store.session()?.name ?? 'Você', userId: this.uid() },
      ]),
      ...additions,
    ];
    const first = people[0];
    if (
      !first ||
      !this.title.trim() ||
      people.length < 2 ||
      people.some((p) => p.name.length > 80) ||
      new Set(people.map((p) => p.name.toLowerCase())).size !== people.length
    )
      throw Error(
        'Informe o grupo e pelo menos duas pessoas com nomes diferentes de até 80 caracteres.',
      );
    const next: Group = {
      ...(g ?? { id: uuid(), version: 0, ownerId: this.uid(), expenses: [], settlements: [] }),
      name: this.title.trim(),
      type: this.type,
      people,
      budget: this.budget ? parseMoney(this.budget) : 0,
      description: this.description,
    };
    const handoff = this.handoff;
    if (handoff && !g) {
      if (people.length !== handoff.shares.length)
        throw Error('Preserve a quantidade de pessoas do cálculo.');
      if (sum(handoff.shares) !== handoff.total)
        throw Error('O cálculo não fecha com o total. Refaça a conta.');
      next.expenses = [
        {
          id: uuid(),
          title: handoff.title,
          category: handoff.category,
          total: handoff.total,
          date: new Date().toISOString(),
          authorId: this.uid(),
          voided: false,
          paid: { [first.id]: handoff.total },
          shares: Object.fromEntries(people.map((p, i) => [p.id, handoff.shares[i] ?? 0])),
        },
      ];
    } else if (this.calc) {
      const total = this.calc.total;
      if (people.length !== this.calc.count)
        throw Error('Preserve a quantidade de pessoas do cálculo.');
      next.expenses = [
        {
          id: uuid(),
          title: 'Conta compartilhada',
          category: 'Outros',
          total,
          date: new Date().toISOString(),
          authorId: this.uid(),
          voided: false,
          paid: { [first.id]: total },
          shares: split(total, Object.fromEntries(people.map((p) => [p.id, 1]))),
        },
      ];
    }
    await this.store.save(next, g);
    this.close();
    await this.router.navigate(['/groups', next.id]);
  }

  add(): void {
    const groups = this.view.groups().filter((g) => !g.archived);
    const match = /^\/groups\/([^/?#]+)/.exec(this.router.url);
    const activeId = match?.[1] ? decodeURIComponent(match[1]) : '';
    const active = groups.find((g) => g.id === activeId);
    const lastId = browser ? localStorage.getItem('lastGroup') : null;
    const last = groups.find((g) => g.id === lastId);
    if (active) this.open('Despesa', active);
    else if (last) this.open('Despesa', last);
    else if (groups.length === 1) this.open('Despesa', groups[0]);
    else this.open(groups.length ? 'Escolher' : 'Grupo');
  }

  async update(next: Group): Promise<void> {
    await this.store.save(next, this.base);
    this.close();
  }

  saveExpense(e: Expense): void {
    const g = this.base!;
    void this.run(() => this.update({ ...g, expenses: upsert(g.expenses, e) }));
  }

  saveSettlement(t: Settlement): void {
    const g = this.base!;
    void this.run(() => this.update({ ...g, settlements: upsert(g.settlements, t) }));
  }

  imported(rows: Expense[]): void {
    const g = this.base!;
    void this.run(() => this.update({ ...g, expenses: [...g.expenses, ...rows] }));
  }

  duplicate(e: Expense): void {
    this.open('Despesa', this.base, {
      ...e,
      id: uuid(),
      authorId: this.uid(),
      date: new Date().toISOString(),
      voided: false,
    });
  }

  toggleExpense(e: Expense): void {
    const g = this.base!;
    void this.run(() =>
      this.update({ ...g, expenses: upsert(g.expenses, { ...e, voided: !e.voided }) }),
    );
  }

  toggleArchive(): Promise<void> {
    const g = this.base!;
    return this.update({ ...g, archived: !g.archived });
  }

  async invitePerson(id: string): Promise<void> {
    this.link = this.qr = '';
    this.copied = false;
    const { token } = await this.store.api<{ token: string }>(
      'groups/' + this.base!.id + '/invite',
      { personId: id },
    );
    this.link = location.origin + '/#convite=' + encodeURIComponent(token);
    this.qr = await qrDataUrl(this.link);
  }

  async revoke(): Promise<void> {
    await this.store.api('groups/' + this.base!.id + '/invite', undefined, 'DELETE');
    this.link = this.qr = '';
    this.copied = true;
  }

  async audit(): Promise<void> {
    this.history = await this.store.api('groups/' + this.base!.id + '/history');
  }

  async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.link);
    this.copied = true;
  }

  whatsapp(): string {
    return (
      'https://wa.me/?text=' +
      encodeURIComponent('Vamos dividir a conta no Rachô? Este convite é só seu. ' + this.link)
    );
  }

  discard(): void {
    const id = this.store.failedId();
    if (confirm('Descartar todas as alterações locais pendentes deste grupo?'))
      void this.run(() => this.store.discard(id));
  }

  backup(): void {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(this.view.groups(), null, 2)], { type: 'application/json' }),
    );
    a.download = 'racho.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
}
