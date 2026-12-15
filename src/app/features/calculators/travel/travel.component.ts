import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ArrowRight, LucideAngularModule } from 'lucide-angular';

import { money, parseMoney, proportional, split } from '../../../../domain';
import { breadcrumbJsonLd, type Faq, faqJsonLd, SeoService } from '../../../core/seo/seo';
import { PublicLayoutComponent } from '../../../layouts/public-layout/public-layout.component';
import { HandoffService } from '../../../shared/handoff/handoff';

const FAQ: Faq[] = [
  {
    q: 'Como dividir os gastos de uma viagem entre amigos?',
    a: 'Some hospedagem, transporte, passeios e alimentação, divida por pessoa e depois registre cada gasto real no grupo. Assim quem pagou a pousada ou o carro fica com saldo a receber e o acerto final sai automático.',
  },
  {
    q: 'Como calcular o custo por dia da viagem?',
    a: 'A calculadora pega o total estimado e divide pelo número de pessoas e de dias. A alimentação já é calculada por pessoa e por dia; hospedagem, transporte e passeios entram como valores totais do grupo.',
  },
  {
    q: 'E se alguém só participar de parte da viagem?',
    a: 'O orçamento aqui considera todos os dias para todos. Para participação parcial, crie o grupo no Rachô e use pesos (quantidade de noites ou dias) ou valores exatos na despesa de hospedagem.',
  },
];

@Component({
  selector: 'app-travel',
  imports: [PublicLayoutComponent, LucideAngularModule],
  templateUrl: './travel.component.html',
})
export class TravelComponent {
  private readonly seo = inject(SeoService);
  private readonly handoff = inject(HandoffService);
  private readonly router = inject(Router);
  readonly icons = { ArrowRight };
  readonly money = money;
  readonly faq = FAQ;
  readonly count = signal(4);
  readonly days = signal(7);
  readonly lodging = signal('3.200,00');
  readonly transport = signal('1.600,00');
  readonly food = signal('90,00');
  readonly tours = signal('800,00');

  readonly calc = computed(() => {
    try {
      const count = this.count();
      const days = this.days();
      if (!Number.isInteger(count) || count < 2 || count > 50)
        throw Error('Escolha de 2 a 50 pessoas.');
      if (!Number.isInteger(days) || days < 1 || days > 120)
        throw Error('Informe de 1 a 120 dias de viagem.');
      const lodging = this.lodging().trim() ? parseMoney(this.lodging()) : 0;
      const transport = this.transport().trim() ? parseMoney(this.transport()) : 0;
      const foodPerDay = this.food().trim() ? parseMoney(this.food()) : 0;
      const tours = this.tours().trim() ? parseMoney(this.tours()) : 0;
      const foodTotal = count * days * foodPerDay;
      const total = lodging + transport + foodTotal + tours;
      if (total <= 0) throw Error('Informe pelo menos um custo da viagem.');
      if (total > 999999999999) throw Error('O valor ultrapassa o limite de uma despesa.');
      const weights = Object.fromEntries(Array.from({ length: count }, (_, i) => ['p' + i, 1]));
      const shares = Object.values(split(total, weights));
      const low = Math.min(...shares);
      const high = Math.max(...shares);
      const highCount = shares.filter((value) => value === high).length;
      const splitPerPerson = (value: number) =>
        value ? (Object.values(split(value, weights))[0] ?? 0) : 0;
      const averagePerPerson = proportional(total, 1, count);
      return {
        ok: true as const,
        count,
        days,
        total,
        shares,
        low,
        high,
        highCount,
        lowCount: count - highCount,
        foodPerDay,
        foodTotal,
        lodging,
        transport,
        tours,
        lodgingPerPerson: splitPerPerson(lodging),
        transportPerPerson: splitPerPerson(transport),
        toursPerPerson: splitPerPerson(tours),
        foodPerPerson: days * foodPerDay,
        perDay: proportional(averagePerPerson, 1, days),
      };
    } catch (e) {
      return {
        ok: false as const,
        message: e instanceof Error ? e.message : 'Confira os valores.',
      };
    }
  });

  constructor() {
    this.seo.apply({
      title: 'Dividir gastos de viagem — calculadora de orçamento | Rachô',
      description:
        'Calcule o custo de uma viagem em grupo: hospedagem, transporte, alimentação por dia e passeios divididos entre os viajantes. Grátis e sem cadastro.',
      path: '/dividir-viagem',
      jsonLd: [
        faqJsonLd(FAQ),
        breadcrumbJsonLd([
          { name: 'Rachô', path: '/' },
          { name: 'Dividir viagem', path: '/dividir-viagem' },
        ]),
      ],
    });
  }

  setNumber(field: 'count' | 'days', event: Event, min: number, max: number) {
    const value = Math.round(Number((event.target as HTMLInputElement).value));
    if (Number.isFinite(value)) this[field].set(Math.min(max, Math.max(min, value)));
  }

  create() {
    const result = this.calc();
    if (!result.ok) return;
    this.handoff.set({
      groupName: 'Viagem',
      type: 'Viagem',
      description: `Orçamento de ${result.days} dias para ${result.count} pessoas.`,
      others: Array.from({ length: result.count - 1 }, (_, i) => 'Pessoa ' + (i + 2)),
      total: result.total,
      title: 'Orçamento da viagem',
      category: 'Lazer',
      shares: result.shares,
    });
    void this.router.navigate(['/']);
  }
}
