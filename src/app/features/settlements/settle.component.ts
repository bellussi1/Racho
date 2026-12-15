import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { balances, money, parseMoney, pix, simplify } from '../../../domain';
import type { Group, Settlement } from '../../../model';
import { SelectComponent } from '../../shared/forms/select/select.component';
import { qrDataUrl } from '../../shared/utilities/qr';

@Component({
  selector: 'app-settle',
  imports: [FormsModule, SelectComponent],
  templateUrl: './settle.component.html',
  styleUrl: './settle.component.scss',
})
export class SettleComponent {
  group = input.required<Group>();
  me = input.required<string>();
  saved = output<Settlement>();
  dismiss = output<void>();
  money = money;
  displayDate(value: string) {
    if (value.length === 10) return value.split('-').reverse().join('/');
    return new Date(value).toLocaleDateString('pt-BR');
  }
  status = {
    pending: 'A confirmar',
    confirmed: 'Confirmado',
    disputed: 'Contestado',
    reversed: 'Revertido',
  };
  history = computed(() => [...this.group().settlements].reverse());
  options = computed(() => {
    const net = balances(this.group());
    // Reserve pending amounts for suggestions only. Never change the posted balance.
    for (const s of this.history()) {
      if (s.status !== 'pending') continue;
      const fromBalance = net[s.from] ?? 0;
      const toBalance = net[s.to] ?? 0;
      const reserved = Math.max(0, Math.min(s.amount, -fromBalance, toBalance));
      net[s.from] = fromBalance + reserved;
      net[s.to] = toBalance - reserved;
    }
    return simplify(net).sort(
      (a, b) => Number(b.from === this.me()) - Number(a.from === this.me()),
    );
  });
  index = linkedSignal(() =>
    this.options().findIndex((o) => this.represents(o.from) || o.to === this.me()),
  );
  readonly transferOptions = computed(() =>
    this.options().map((option, index) => ({
      value: String(index),
      label: `${this.name(option.from)} → ${this.name(option.to)} · ${money(option.amount)}`,
    })),
  );
  readonly selectedIndex = computed(() => String(this.index() < 0 ? 0 : this.index()));
  choice = computed(() => this.options()[this.index() < 0 ? 0 : this.index()]);
  amount = linkedSignal(() => {
    const cents = this.choice()?.amount;
    return cents ? money(cents).replace('R$ ', '') : '';
  });
  details = linkedSignal<{ payload: string; url: string } | null>(() => {
    this.choice();
    return null;
  });
  message = signal('');
  loading = signal(false);
  private revision = 0;
  name(id: string) {
    return this.group().people.find((p) => p.id === id)?.name ?? '';
  }
  represents(id: string) {
    const people = this.group().people;
    const person = people.find((p) => p.id === id);
    const actor = people.find((p) => p.id === this.me())?.userId;
    return !!person && !!actor && (person.userId ?? this.group().ownerId) === actor;
  }
  reset() {
    this.revision++;
    this.loading.set(false);
    this.details.set(null);
    this.message.set('');
  }
  private read() {
    const choice = this.choice();
    const amount = parseMoney(this.amount());
    if (!choice || !amount || amount > choice.amount)
      throw Error('Informe um valor positivo até o saldo sugerido.');
    return amount;
  }
  private error(e: unknown) {
    this.message.set(e instanceof Error ? e.message : 'Não foi possível concluir.');
  }
  declare() {
    try {
      const choice = this.choice();
      if (!choice) return;
      const { from, to } = choice;
      if (!this.represents(from)) return;
      this.saved.emit({
        id: crypto.randomUUID(),
        from,
        to,
        amount: this.read(),
        date: new Date().toISOString(),
        status: 'pending',
      });
    } catch (e) {
      this.error(e);
    }
  }
  change(s: Settlement, status: Settlement['status']) {
    if (status === 'reversed' && !confirm('Reverter este pagamento? O valor voltará ao saldo.'))
      return;
    this.saved.emit({ ...s, status });
  }
  async generate(key: string, city: string) {
    this.reset();
    const revision = this.revision;
    const transfer = this.choice();
    if (!transfer) return;
    try {
      const payload = pix(key, this.name(transfer.to), city, this.read());
      this.loading.set(true);
      const url = await qrDataUrl(payload, 300, 4);
      if (this.revision === revision && this.choice() === transfer)
        this.details.set({ payload, url });
    } catch (e) {
      if (this.revision === revision) this.error(e);
    } finally {
      if (this.revision === revision) this.loading.set(false);
    }
  }
  async copy(payload: string) {
    try {
      await navigator.clipboard.writeText(payload);
      this.message.set('Pix copiado.');
    } catch {
      this.message.set('Selecione e copie o código manualmente.');
    }
  }
  sharePix(payload: string) {
    if (confirm('Abrir o WhatsApp com o código Pix? A chave e o valor estarão visíveis no link.'))
      window.open(
        'https://wa.me/?text=' + encodeURIComponent(payload),
        '_blank',
        'noopener,noreferrer',
      );
  }
  share() {
    try {
      const choice = this.choice();
      if (!choice) return;
      const { from, to } = choice;
      const text =
        'Oi, ' +
        this.name(from) +
        '! O acerto de ' +
        this.group().name +
        ' ficou em ' +
        money(this.read()) +
        ' para ' +
        this.name(to) +
        '. Quando pagar, avise no Rachô.';
      window.open(
        'https://wa.me/?text=' + encodeURIComponent(text),
        '_blank',
        'noopener,noreferrer',
      );
    } catch (e) {
      this.error(e);
    }
  }
}
