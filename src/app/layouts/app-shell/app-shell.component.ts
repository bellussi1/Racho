import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  type ElementRef,
  HostListener,
  inject,
  type OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  ChartPie,
  Check,
  ChevronRight,
  Clock,
  Copy,
  History,
  Home,
  LucideAngularModule,
  Menu,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Star,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-angular';

import { money, parseMoney, split, sum } from '../../../domain';
import { type Expense, type Group, type Settlement } from '../../../model';
import { type GroupProjection, projectGroup } from '../../core/state/projections';
import { Store, uuid } from '../../core/state/store';
import { ThemeService } from '../../core/theme/theme.service';
import { ExpenseComponent } from '../../features/expenses/expense.component';
import { TransferComponent } from '../../features/import-export/transfer.component';
import { ReportsComponent } from '../../features/reports/reports.component';
import { SettleComponent } from '../../features/settlements/settle.component';
import { WelcomeComponent } from '../../features/welcome/welcome.component';
import { type Handoff, HandoffService } from '../../shared/handoff/handoff';
import { ThemeToggleComponent } from '../../shared/theme-toggle/theme-toggle.component';
import { qrDataUrl } from '../../shared/utilities/qr';

const upsert = <T extends { id: string }>(rows: T[], item: T) =>
  rows.some((r) => r.id === item.id)
    ? rows.map((r) => (r.id === item.id ? item : r))
    : [...rows, item];
const browser = typeof window !== 'undefined';

@Component({
  selector: 'app-shell',
  imports: [
    FormsModule,
    DatePipe,
    NgTemplateOutlet,
    LucideAngularModule,
    WelcomeComponent,
    ExpenseComponent,
    SettleComponent,
    TransferComponent,
    ReportsComponent,
    ThemeToggleComponent,
  ],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
})
export class AppShellComponent implements OnDestroy {
  readonly s = inject(Store);
  readonly theme = inject(ThemeService);
  private readonly route = inject(ActivatedRoute);
  private readonly handoffService = inject(HandoffService);
  readonly icons = {
    Plus,
    Search,
    ArrowDownLeft,
    ArrowUpRight,
    ChevronRight,
    ArrowLeft,
    Receipt,
    Settings,
    Check,
    X,
    Copy,
    Share2,
    History,
    Wallet,
    Menu,
    Star,
    RefreshCw,
    ChartPie,
  };
  readonly nav = [
    { name: 'Início', icon: Home },
    { name: 'Grupos', icon: Users },
    { name: 'Atividade', icon: Clock },
    { name: 'Perfil', icon: UserRound },
  ];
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
  readonly money = money;
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  page = signal('Início');
  selected = signal('');
  mode = signal('');
  error = signal('');
  waiting = signal(false);
  query = signal('');
  private readonly appliedQuery = signal('');
  private queryTimer: ReturnType<typeof setTimeout> | undefined;
  favorites = signal<string[]>([]);
  group = computed(() => this.s.groups().find((g) => g.id === this.selected()));
  uid = computed(() => this.s.session()?.userId ?? '');
  me = (g: Group) => g.people.find((p) => p.userId === this.uid())?.id ?? '';
  readonly projections = computed(() => {
    const userId = this.uid();
    return new Map(this.s.groups().map((group) => [group.id, projectGroup(group, userId)]));
  });
  actor(h: { userId: string; group: Group }) {
    return h.group.people.find((p) => p.userId === h.userId)?.name ?? 'Administrador';
  }
  groups = computed(() =>
    [...this.s.groups()].sort(
      (a, b) =>
        Number(this.favorites().includes(b.id)) - Number(this.favorites().includes(a.id)) ||
        Number(a.archived || false) - Number(b.archived || false) ||
        a.name.localeCompare(b.name, 'pt-BR'),
    ),
  );
  setQuery(value: string): void {
    this.query.set(value);
    if (this.queryTimer) clearTimeout(this.queryTimer);
    this.queryTimer = setTimeout(() => this.appliedQuery.set(value), 140);
  }

  private resetQuery(): void {
    if (this.queryTimer) clearTimeout(this.queryTimer);
    this.query.set('');
    this.appliedQuery.set('');
  }

  ngOnDestroy(): void {
    if (this.queryTimer) clearTimeout(this.queryTimer);
  }

  groupCards = computed(() => {
    const query = this.appliedQuery().trim().toLowerCase();
    const page = this.page();
    const projections = this.projections();
    const favorites = new Set(this.favorites());
    const cards: Array<{ g: Group; projection: GroupProjection; favorite: boolean; text: string }> =
      [];
    for (const g of this.groups()) {
      if (page === 'Início' && g.archived) continue;
      const projection = projections.get(g.id);
      if (!projection) continue;
      const text = `${g.name} ${g.type} ${g.people.map((p) => p.name).join(' ')}`.toLowerCase();
      if (query && !text.includes(query)) continue;
      cards.push({ g, projection, favorite: favorites.has(g.id), text });
    }
    return cards;
  });
  selectedView = computed(() => {
    const g = this.group();
    return g ? (this.projections().get(g.id) ?? null) : null;
  });
  summary = computed(() => {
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
  private readonly baseActivity = computed(() => {
    const groups = this.group() ? [this.group()!] : this.groups();
    const rows: Array<{ g: Group; e: Group['expenses'][number]; text: string }> = [];
    for (const g of groups) {
      for (const e of g.expenses) {
        const people = g.people.filter((p) => e.paid[p.id] || e.shares[p.id]).map((p) => p.name);
        rows.push({
          g,
          e,
          text: [g.name, e.title, e.category, e.date, money(e.total), e.notes ?? '', ...people]
            .join(' ')
            .toLowerCase(),
        });
      }
    }
    rows.sort((a, b) => b.e.date.localeCompare(a.e.date));
    return rows;
  });
  activity = computed(() => {
    const query = this.appliedQuery().trim().toLowerCase();
    return query
      ? this.baseActivity().filter((row) => row.text.includes(query))
      : this.baseActivity();
  });
  activityFeed = computed(() =>
    this.page() === 'Início' ? this.activity().slice(0, 5) : this.activity(),
  );
  name = '';
  login = '';
  password = '';
  title = '';
  type = 'Amigos';
  people = '';
  budget = '';
  description = '';
  link = '';
  qr = '';
  copied = false;
  report = false;
  base: Group | undefined;
  expense: Expense | undefined;
  calc: { total: number; count: number } | undefined;
  handoff: Handoff | null = null;
  history: { date: string; userId: string; group: Group }[] = [];
  invite: string | null = null;

  constructor() {
    if (!browser) return;
    try {
      this.favorites.set(JSON.parse(localStorage.getItem('favorites') || '[]'));
    } catch {
      this.favorites.set([]);
    }
    this.invite = new URLSearchParams(location.hash.slice(1)).get('convite');
    const query = this.route.snapshot.queryParamMap;
    setTimeout(() => {
      if (this.invite) this.open(this.s.session() ? 'Convite' : 'Começar');
      else if (this.handoffService.pending()) {
        this.handoff = this.handoffService.pending();
        this.open(this.s.session() ? 'Grupo' : 'Começar');
      } else if (!this.s.session() && query.has('entrar')) this.open('Entrar');
      else if (!this.s.session() && query.has('comecar')) this.open('Começar');
    });
  }

  syncText() {
    return this.s.offline()
      ? 'Offline'
      : this.s.pending()
        ? this.s.pending() + ' na fila'
        : this.s.busy()
          ? 'Sincronizando'
          : 'Em dia';
  }

  favorite(id: string) {
    this.favorites.update((a) => (a.includes(id) ? a.filter((v) => v !== id) : [...a, id]));
    if (browser) localStorage.setItem('favorites', JSON.stringify(this.favorites()));
  }

  go(page: string, g?: Group) {
    this.page.set(page);
    this.selected.set(g?.id || '');
    this.resetQuery();
    this.report = false;
    if (browser) window.scrollTo(0, 0);
  }

  @HostListener('window:keydown', ['$event']) key(ev: KeyboardEvent) {
    if (
      !this.uid() ||
      this.mode() ||
      ev.target instanceof HTMLInputElement ||
      ev.target instanceof HTMLTextAreaElement
    )
      return;
    if (ev.key === 'n') this.add();
    if (ev.key === '/') {
      ev.preventDefault();
      this.go('Atividade');
      setTimeout(() => document.querySelector<HTMLInputElement>('#search')?.focus());
    }
  }

  async run(fn: () => Promise<void>) {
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

  open(mode: string, g?: Group, e?: Expense) {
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
    const d = this.dialog().nativeElement;
    if (!d.open) d.showModal();
    d.scrollTop = 0;
    setTimeout(() => d.querySelector<HTMLElement>('input:not([type=hidden]), select')?.focus());
  }

  close() {
    this.dialog().nativeElement.close();
    this.mode.set('');
    this.error.set('');
    this.password = '';
    this.calc = undefined;
    this.handoff = null;
    this.handoffService.clear();
  }

  async authenticate() {
    const mode = this.mode(),
      convert = mode === 'Vincular';
    await this.s.auth(mode === 'Entrar' ? 'login' : mode === 'Começar' ? 'session' : 'account', {
      ...(mode !== 'Entrar' && !convert ? { name: this.name.trim() } : {}),
      ...(mode !== 'Começar' ? { login: this.login.trim(), password: this.password } : {}),
    });
    this.password = '';
    if (this.invite) this.open('Convite');
    else if (this.calc || this.handoff) this.open('Grupo');
    else this.close();
  }

  async join() {
    const g = await this.s.join(this.invite!);
    this.invite = null;
    history.replaceState(null, '', '/');
    this.close();
    this.go('Grupos', g);
  }

  async saveGroup() {
    const g = this.base;
    const additions = this.people
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean)
      .map((name) => ({ id: uuid(), name }));
    const people = [
      ...(g?.people ?? [
        { id: uuid(), name: this.s.session()?.name ?? 'Você', userId: this.uid() },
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
    await this.s.save(next, g);
    this.close();
    this.go('Grupos', next);
  }

  add() {
    const groups = this.groups().filter((g) => !g.archived);
    const active = this.group();
    const lastId = browser ? localStorage.getItem('lastGroup') : null;
    const last = groups.find((g) => g.id === lastId);
    if (active && !active.archived) this.open('Despesa', active);
    else if (last) this.open('Despesa', last);
    else if (groups.length === 1) this.open('Despesa', groups[0]);
    else this.open(groups.length ? 'Escolher' : 'Grupo');
  }

  async update(next: Group) {
    await this.s.save(next, this.base);
    this.close();
  }

  saveExpense(e: Expense) {
    const g = this.base!;
    void this.run(() => this.update({ ...g, expenses: upsert(g.expenses, e) }));
  }

  saveSettlement(t: Settlement) {
    const g = this.base!;
    void this.run(() => this.update({ ...g, settlements: upsert(g.settlements, t) }));
  }

  imported(rows: Expense[]) {
    const g = this.base!;
    void this.run(() => this.update({ ...g, expenses: [...g.expenses, ...rows] }));
  }

  duplicate(e: Expense) {
    this.open('Despesa', this.base, {
      ...e,
      id: uuid(),
      authorId: this.uid(),
      date: new Date().toISOString(),
      voided: false,
    });
  }

  toggleExpense(e: Expense) {
    const g = this.base!;
    void this.run(() =>
      this.update({ ...g, expenses: upsert(g.expenses, { ...e, voided: !e.voided }) }),
    );
  }

  toggleArchive() {
    const g = this.base!;
    return this.update({ ...g, archived: !g.archived });
  }

  async invitePerson(id: string) {
    this.link = this.qr = '';
    this.copied = false;
    const { token } = await this.s.api<{ token: string }>('groups/' + this.base!.id + '/invite', {
      personId: id,
    });
    this.link = location.origin + '/#convite=' + encodeURIComponent(token);
    this.qr = await qrDataUrl(this.link);
  }

  async revoke() {
    await this.s.api('groups/' + this.base!.id + '/invite', undefined, 'DELETE');
    this.link = this.qr = '';
    this.copied = true;
  }

  async audit() {
    this.history = await this.s.api('groups/' + this.base!.id + '/history');
  }

  async copy() {
    await navigator.clipboard.writeText(this.link);
    this.copied = true;
  }

  whatsapp() {
    return (
      'https://wa.me/?text=' +
      encodeURIComponent('Vamos dividir a conta no Rachô? Este convite é só seu. ' + this.link)
    );
  }

  discard() {
    const id = this.s.failedId();
    if (confirm('Descartar todas as alterações locais pendentes deste grupo?'))
      void this.run(() => this.s.discard(id));
  }

  backup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(this.groups(), null, 2)], { type: 'application/json' }),
    );
    a.download = 'racho.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
}
