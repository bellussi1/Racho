import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ArrowRight, LucideAngularModule, Minus, Plus } from 'lucide-angular';

import { money, parseMoney, split } from '../../../../domain';
import { breadcrumbJsonLd, type Faq, faqJsonLd, SeoService } from '../../../core/seo/seo';
import { PublicLayoutComponent } from '../../../layouts/public-layout/public-layout.component';
import { HandoffService } from '../../../shared/handoff/handoff';

const FAQ: Faq[] = [
  {
    q: 'Como dividir uma conta que não dá exato?',
    a: 'O Rachô usa o método dos maiores restos: cada pessoa recebe a parte inteira em centavos e os centavos que sobram vão para as primeiras pessoas em ordem estável. Nenhum centavo desaparece e a soma das partes sempre fecha com o total.',
  },
  {
    q: 'Preciso criar uma conta para calcular?',
    a: 'Não. A calculadora funciona no navegador sem cadastro. Se quiser registrar a despesa em um grupo, você pode continuar como convidado e vincular uma conta Google depois.',
  },
  {
    q: 'O cálculo vira um grupo de verdade?',
    a: 'Sim. Ao clicar em “Criar grupo no Rachô”, o valor e a divisão são levados para a criação de um grupo. Você revisa os nomes das pessoas antes de salvar e pode editar tudo depois.',
  },
];

@Component({
  selector: 'app-equal-split',
  imports: [PublicLayoutComponent, LucideAngularModule, RouterLink],
  templateUrl: './equal-split.component.html',
})
export class EqualSplitComponent {
  private readonly seo = inject(SeoService);
  private readonly handoff = inject(HandoffService);
  private readonly router = inject(Router);
  readonly icons = { ArrowRight, Minus, Plus };
  readonly money = money;
  readonly faq = FAQ;
  readonly amount = signal('180,00');
  readonly count = signal(4);

  readonly calc = computed(() => {
    try {
      const total = parseMoney(this.amount());
      const count = this.count();
      if (!Number.isInteger(count) || count < 2 || count > 100)
        throw Error('Escolha de 2 a 100 pessoas.');
      if (total < count) throw Error('O valor precisa ser de pelo menos R$ 0,01 por pessoa.');
      const shares = Object.values(
        split(total, Object.fromEntries(Array.from({ length: count }, (_, i) => ['p' + i, 1]))),
      );
      const low = Math.min(...shares);
      const high = Math.max(...shares);
      const highCount = shares.filter((value) => value === high).length;
      return {
        ok: true as const,
        total,
        count,
        low,
        high,
        highCount,
        lowCount: count - highCount,
        shares,
      };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : 'Confira o valor.' };
    }
  });

  constructor() {
    this.seo.apply({
      title: 'Dividir conta entre amigos — calculadora grátis | Rachô',
      description:
        'Divida uma conta em partes iguais entre quantas pessoas quiser, veja quanto sobra de centavos e transforme o cálculo em um grupo real no Rachô. Grátis e sem cadastro.',
      path: '/dividir-conta',
      jsonLd: [
        faqJsonLd(FAQ),
        breadcrumbJsonLd([
          { name: 'Rachô', path: '/' },
          { name: 'Dividir conta', path: '/dividir-conta' },
        ]),
      ],
    });
  }

  change(delta: number) {
    this.count.update((n) => Math.min(100, Math.max(2, n + delta)));
  }

  setCount(event: Event) {
    const value = Math.round(Number((event.target as HTMLInputElement).value));
    if (Number.isFinite(value)) this.count.set(Math.min(100, Math.max(2, value)));
  }

  create() {
    const result = this.calc();
    if (!result.ok) return;
    this.handoff.set({
      groupName: 'Conta dividida',
      type: 'Amigos',
      description: `Conta de ${money(result.total)} dividida entre ${result.count} pessoas.`,
      others: Array.from({ length: result.count - 1 }, (_, i) => 'Pessoa ' + (i + 2)),
      total: result.total,
      title: 'Conta compartilhada',
      category: 'Outros',
      shares: result.shares,
    });
    void this.router.navigate(['/']);
  }
}
