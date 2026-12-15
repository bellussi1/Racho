import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ArrowRight, LucideAngularModule } from 'lucide-angular';

import { money, parseMoney, proportional, split } from '../../../../domain';
import { breadcrumbJsonLd, type Faq, faqJsonLd, SeoService } from '../../../core/seo/seo';
import { PublicLayoutComponent } from '../../../layouts/public-layout/public-layout.component';
import { HandoffService } from '../../../shared/handoff/handoff';

const FAQ: Faq[] = [
  {
    q: 'Quanto de carne por pessoa em um churrasco?',
    a: 'Uma referência comum é de 350 a 500 gramas de carne por pessoa, dependendo do tipo de carne, dos acompanhamentos e da duração do churrasco. A calculadora começa com 400 g por pessoa e você pode ajustar para o seu grupo.',
  },
  {
    q: 'Como calcular o custo por pessoa?',
    a: 'O cálculo soma carne, bebidas e os custos extras (carvão, sal grosso, gelo, descartáveis), divide o total pelo número de pessoas e distribui os centavos restantes de forma que a soma sempre feche com o total.',
  },
  {
    q: 'O valor das bebidas entra como?',
    a: 'Você informa uma estimativa de bebida por pessoa. O total de bebidas é multiplicado pelo número de pessoas e entra no rateio igualitário. Se algumas pessoas bebem mais que outras, registre a diferença como despesa separada no grupo.',
  },
];

@Component({
  selector: 'app-churrasco',
  imports: [PublicLayoutComponent, LucideAngularModule],
  templateUrl: './churrasco.component.html',
})
export class ChurrascoComponent {
  private readonly seo = inject(SeoService);
  private readonly handoff = inject(HandoffService);
  private readonly router = inject(Router);
  readonly icons = { ArrowRight };
  readonly money = money;
  readonly faq = FAQ;
  readonly count = signal(10);
  readonly grams = signal('400');
  readonly priceKg = signal('54,90');
  readonly drinks = signal('25,00');
  readonly extras = signal('80,00');

  readonly calc = computed(() => {
    try {
      const count = this.count();
      if (!Number.isInteger(count) || count < 2 || count > 200)
        throw Error('Escolha de 2 a 200 pessoas.');
      const grams = Number(this.grams().trim().replace(',', '.'));
      if (!Number.isFinite(grams) || grams < 50 || grams > 3000)
        throw Error('Informe de 50 a 3000 gramas de carne por pessoa.');
      const gramsPerPerson = Math.round(grams);
      const price = parseMoney(this.priceKg());
      if (!price) throw Error('Informe o preço da carne por quilo.');
      const drinksPerPerson = this.drinks().trim() ? parseMoney(this.drinks()) : 0;
      const extrasCents = this.extras().trim() ? parseMoney(this.extras()) : 0;
      const totalGrams = count * gramsPerPerson;
      const meat = proportional(price, totalGrams, 1000);
      const drinksTotal = proportional(drinksPerPerson, count, 1);
      const total = meat + drinksTotal + extrasCents;
      if (!total) throw Error('Informe os custos do churrasco.');
      if (total > 999999999999) throw Error('O valor ultrapassa o limite de uma despesa.');
      const shares = Object.values(
        split(total, Object.fromEntries(Array.from({ length: count }, (_, i) => ['p' + i, 1]))),
      );
      const low = Math.min(...shares);
      const high = Math.max(...shares);
      const highCount = shares.filter((value) => value === high).length;
      return {
        ok: true as const,
        count,
        totalGrams,
        meat,
        drinksTotal,
        drinksPerPerson,
        extras: extrasCents,
        total,
        shares,
        low,
        high,
        highCount,
        lowCount: count - highCount,
        kg: (totalGrams / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }),
        gramsPerPerson,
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
      title: 'Calculadora de churrasco — carne, bebida e custo por pessoa | Rachô',
      description:
        'Calcule quanto de carne comprar, o custo total e quanto cada pessoa paga no churrasco. Lista de compras e divisão exata em centavos. Grátis e sem cadastro.',
      path: '/calculadora-de-churrasco',
      jsonLd: [
        faqJsonLd(FAQ),
        breadcrumbJsonLd([
          { name: 'Rachô', path: '/' },
          { name: 'Calculadora de churrasco', path: '/calculadora-de-churrasco' },
        ]),
      ],
    });
  }

  setCount(event: Event) {
    const value = Math.round(Number((event.target as HTMLInputElement).value));
    if (Number.isFinite(value)) this.count.set(Math.min(200, Math.max(2, value)));
  }

  create() {
    const result = this.calc();
    if (!result.ok) return;
    this.handoff.set({
      groupName: 'Churrasco',
      type: 'Churrasco',
      description: `Churrasco para ${result.count} pessoas: ${result.kg} kg de carne e bebidas.`,
      others: Array.from({ length: result.count - 1 }, (_, i) => 'Pessoa ' + (i + 2)),
      total: result.total,
      title: 'Churrasco',
      category: 'Alimentação',
      shares: result.shares,
    });
    void this.router.navigate(['/']);
  }
}
