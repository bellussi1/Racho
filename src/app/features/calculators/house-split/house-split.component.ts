import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ArrowRight, LucideAngularModule, Plus, Trash2 } from 'lucide-angular';

import { money, parseMoney, proportional, split } from '../../../../domain';
import { breadcrumbJsonLd, type Faq, faqJsonLd, SeoService } from '../../../core/seo/seo';
import { PublicLayoutComponent } from '../../../layouts/public-layout/public-layout.component';
import { HandoffService } from '../../../shared/handoff/handoff';

type Variant = 'aluguel' | 'casal' | 'republica';
interface Person {
  id: string;
  name: string;
  income: string;
}
interface Bill {
  id: string;
  name: string;
  value: string;
}

const COPY: Record<
  Variant,
  {
    path: string;
    crumb: string;
    title: string;
    description: string;
    h1: string;
    lead: string;
    groupName: string;
    groupType: string;
    expenseTitle: string;
    defaultMode: 'equal' | 'income';
    defaultPeople: number;
    intro: string;
    exampleTitle: string;
    exampleBody: string;
    faq: Faq[];
  }
> = {
  aluguel: {
    path: '/dividir-aluguel',
    crumb: 'Dividir aluguel',
    title: 'Dividir aluguel por renda — calculadora grátis | Rachô',
    description:
      'Divida aluguel, condomínio e contas da casa em partes iguais ou proporcionais à renda de cada pessoa. Calculadora gratuita, sem cadastro.',
    h1: 'Dividir aluguel <em>na proporção da renda</em>',
    lead: 'Coloque aluguel, condomínio e contas da casa. Escolha dividir igualmente ou proporcional à renda de cada um e veja exatamente quanto cabe a cada pessoa.',
    groupName: 'Casa',
    groupType: 'Casa',
    expenseTitle: 'Aluguel e contas da casa',
    defaultMode: 'income',
    defaultPeople: 2,
    intro:
      'O rateio proporcional à renda usa a renda mensal de cada pessoa como peso. Quem ganha mais contribui com uma fatia maior do total, na mesma proporção. A conta é feita em centavos inteiros, então a soma das partes sempre fecha com o total.',
    exampleTitle: 'Exemplo de rateio por renda',
    exampleBody:
      'Se uma pessoa ganha R$ 5.000 e a outra R$ 3.000, a primeira fica com 62,5% das contas e a segunda com 37,5%. Em um total de R$ 2.900, ficam R$ 1.812,50 e R$ 1.087,50.',
    faq: [
      {
        q: 'Dividir aluguel por renda é obrigatório?',
        a: 'Não. É uma opção. Muitos casais e colegas preferem dividir igualmente (50/50) ou por outro critério. A calculadora permite trocar entre divisão igual e proporcional à renda a qualquer momento.',
      },
      {
        q: 'A calculadora guarda a renda que eu informar?',
        a: 'Não. O cálculo acontece no seu navegador e os valores não são enviados para nenhum servidor. Ao criar um grupo no Rachô, só o total da despesa e a divisão final entram no grupo.',
      },
      {
        q: 'Posso incluir condomínio, luz e internet?',
        a: 'Sim. Você pode adicionar, renomear ou remover qualquer conta. O rateio escolhido é aplicado ao total de todas as contas listadas.',
      },
    ],
  },
  casal: {
    path: '/dividir-gastos-casal',
    crumb: 'Gastos do casal',
    title: 'Dividir gastos do casal — calculadora 50/50 ou por renda | Rachô',
    description:
      'Calculadora para dividir gastos do casal: aluguel, mercado, contas e streaming em partes iguais ou proporcionais à renda. Grátis e sem cadastro.',
    h1: 'Dividir gastos do casal <em>sem briga no fim do mês</em>',
    lead: 'Liste as contas do mês e escolha entre 50/50 ou proporcional à renda. Fica claro quanto cada um contribui e quanto sobra para os planos a dois.',
    groupName: 'Nosso casal',
    groupType: 'Casal',
    expenseTitle: 'Contas do casal',
    defaultMode: 'income',
    defaultPeople: 2,
    intro:
      'O casal escolhe o critério que faz sentido para a relação: partes iguais ou proporção da renda. A calculadora mostra o valor e o percentual de cada pessoa sobre o total, e o grupo no Rachô acompanha o mês inteiro com histórico.',
    exampleTitle: 'Exemplo com rendas diferentes',
    exampleBody:
      'Renda de R$ 4.000 e R$ 2.000 com R$ 3.000 de contas: no rateio proporcional, a primeira pessoa contribui com R$ 2.000 (66,7%) e a segunda com R$ 1.000 (33,3%). No 50/50, cada uma paga R$ 1.500.',
    faq: [
      {
        q: 'Qual é melhor: 50/50 ou proporcional à renda?',
        a: 'Depende do combinado do casal. O 50/50 é simples e previsível quando as rendas são parecidas. O proporcional costuma ser percebido como mais justo quando a diferença de renda é grande. O importante é os dois concordarem com o critério.',
      },
      {
        q: 'Como acompanhar os gastos do mês inteiro?',
        a: 'Ao criar um grupo no Rachô, cada despesa registrada atualiza os saldos do casal. As contas fixas do mês podem ser lançadas como despesas e os acertos confirmados com Pix.',
      },
      {
        q: 'A renda informada fica salva?',
        a: 'Não. A renda é usada apenas no cálculo local desta página e não é enviada ao servidor nem incluída no grupo criado.',
      },
    ],
  },
  republica: {
    path: '/dividir-gastos-republica',
    crumb: 'Gastos da república',
    title: 'Dividir gastos de república — calculadora para dividir contas | Rachô',
    description:
      'Divida aluguel, energia, água, internet e contas da república entre os moradores. Calculadora grátis, com divisão igual ou por renda, sem cadastro.',
    h1: 'Dividir gastos da república <em>em partes iguais</em>',
    lead: 'Aluguel, condomínio, energia, água e internet para todos os moradores, com a divisão na régua. Se as rendas forem diferentes, dá para ratear proporcionalmente.',
    groupName: 'República',
    groupType: 'República',
    expenseTitle: 'Contas da república',
    defaultMode: 'equal',
    defaultPeople: 3,
    intro:
      'A opção padrão é dividir todas as contas igualmente entre os moradores, que é o combinado mais comum em repúblicas. Você pode adicionar ou remover contas e moradores, e trocar para rateio proporcional à renda se o grupo preferir.',
    exampleTitle: 'Exemplo com três moradores',
    exampleBody:
      'Se as contas somam R$ 3.650 por mês, cada um dos três moradores paga R$ 1.216,67, R$ 1.216,67 e R$ 1.216,66 — os centavos que sobram são distribuídos para que a soma feche exatamente com o total.',
    faq: [
      {
        q: 'Como dividir a conta de luz na república?',
        a: 'O mais simples é dividir igualmente, como esta calculadora faz. Se alguém viaja muito ou usa mais, uma alternativa é registrar a conta de luz como despesa com pesos diferentes ou valores exatos no grupo.',
      },
      {
        q: 'Posso dividir só algumas contas?',
        a: 'Sim. Remova as contas que não quiser e deixe apenas as que vão entrar no rateio, ou crie grupos separados para contas específicas.',
      },
      {
        q: 'Como cobrar quem atrasou?',
        a: 'No grupo do Rachô, os saldos mostram quem deve e para quem. Você pode gerar um Pix com o valor e enviar um lembrete pelo WhatsApp sem precisar cobrar na mão.',
      },
    ],
  },
};

const BILLS: Record<Variant, { name: string; value: string }[]> = {
  aluguel: [
    { name: 'Aluguel', value: '2.000,00' },
    { name: 'Condomínio', value: '600,00' },
    { name: 'Luz', value: '180,00' },
    { name: 'Internet', value: '120,00' },
  ],
  casal: [
    { name: 'Aluguel', value: '2.000,00' },
    { name: 'Mercado', value: '1.200,00' },
    { name: 'Luz e água', value: '250,00' },
    { name: 'Internet e streaming', value: '160,00' },
  ],
  republica: [
    { name: 'Aluguel', value: '2.400,00' },
    { name: 'Condomínio', value: '700,00' },
    { name: 'Energia', value: '320,00' },
    { name: 'Água', value: '110,00' },
    { name: 'Internet', value: '120,00' },
  ],
};

@Component({
  selector: 'app-house-split',
  imports: [PublicLayoutComponent, LucideAngularModule],
  templateUrl: './house-split.component.html',
})
export class HouseSplitComponent {
  private readonly seo = inject(SeoService);
  private readonly handoff = inject(HandoffService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly icons = { ArrowRight, Plus, Trash2 };
  readonly money = money;
  readonly variant: Variant = ['aluguel', 'casal', 'republica'].includes(
    this.route.snapshot.data['variant'],
  )
    ? (this.route.snapshot.data['variant'] as Variant)
    : 'aluguel';
  readonly copy = COPY[this.variant];
  readonly mode = signal<'equal' | 'income'>(this.copy.defaultMode);
  private nextPerson = this.copy.defaultPeople + 1;
  private nextBill = BILLS[this.variant].length + 1;
  readonly people = signal<Person[]>(
    Array.from({ length: this.copy.defaultPeople }, (_, i) => ({
      id: 'p' + (i + 1),
      name: i === 0 ? 'Você' : `Pessoa ${i + 1}`,
      income: '',
    })),
  );
  readonly bills = signal<Bill[]>(
    BILLS[this.variant].map((bill, i) => ({ id: 'b' + (i + 1), ...bill })),
  );
  readonly ctaError = signal('');

  readonly calc = computed(() => {
    try {
      const filled = this.bills().filter((bill) => bill.name.trim() || bill.value.trim());
      if (!filled.length) throw Error('Inclua pelo menos uma conta para dividir.');
      let total = 0;
      filled.forEach((bill, index) => {
        const value = parseMoney(bill.value);
        if (!value)
          throw Error(`Informe o valor de ${bill.name.trim() || 'conta ' + (index + 1)}.`);
        total += value;
        if (total > 999999999999) throw Error('O valor ultrapassa o limite de uma despesa.');
      });
      const people = this.people();
      const mode = this.mode();
      const weights: Record<string, number> = {};
      for (const person of people) {
        if (mode === 'income') {
          const income = parseMoney(person.income);
          if (!income)
            throw Error(
              'Informe a renda mensal de todas as pessoas ou escolha dividir igualmente.',
            );
          weights[person.id] = income;
        } else {
          weights[person.id] = 1;
        }
      }
      const shares = split(total, weights);
      return {
        ok: true as const,
        total,
        mode,
        rows: people.map((person) => ({
          id: person.id,
          name: person.name.trim() || 'Sem nome',
          value: shares[person.id] ?? 0,
          percent: proportional(shares[person.id] ?? 0, 10000, total),
        })),
      };
    } catch (e) {
      return {
        ok: false as const,
        message: e instanceof Error ? e.message : 'Confira os valores.',
      };
    }
  });

  constructor() {
    const copy = this.copy;
    this.seo.apply({
      title: copy.title,
      description: copy.description,
      path: copy.path,
      jsonLd: [
        faqJsonLd(copy.faq),
        breadcrumbJsonLd([
          { name: 'Rachô', path: '/' },
          { name: copy.crumb, path: copy.path },
        ]),
      ],
    });
  }

  percentLabel(basisPoints: number) {
    return (basisPoints / 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  }

  renamePerson(id: string, field: 'name' | 'income', value: string) {
    this.people.update((list) => list.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
    this.ctaError.set('');
  }

  addPerson() {
    if (this.people().length >= 12) return;
    const id = 'p' + this.nextPerson++;
    this.people.update((list) => [...list, { id, name: `Pessoa ${list.length + 1}`, income: '' }]);
  }

  removePerson(id: string) {
    if (this.people().length <= 2) return;
    this.people.update((list) => list.filter((p) => p.id !== id));
  }

  renameBill(id: string, field: 'name' | 'value', value: string) {
    this.bills.update((list) => list.map((b) => (b.id === id ? { ...b, [field]: value } : b)));
  }

  addBill() {
    if (this.bills().length >= 20) return;
    const id = 'b' + this.nextBill++;
    this.bills.update((list) => [...list, { id, name: '', value: '' }]);
  }

  removeBill(id: string) {
    if (this.bills().length <= 1) return;
    this.bills.update((list) => list.filter((b) => b.id !== id));
  }

  create() {
    const result = this.calc();
    if (!result.ok) return;
    const names = this.people().map((p, i) => p.name.trim() || `Pessoa ${i + 1}`);
    if (
      names.some((name) => !name || name.length > 80) ||
      new Set(names.map((n) => n.toLowerCase())).size !== names.length
    ) {
      this.ctaError.set('Use nomes diferentes, com até 80 caracteres, para cada pessoa.');
      return;
    }
    const copy = this.copy;
    this.handoff.set({
      groupName: copy.groupName,
      type: copy.groupType,
      description: `Rateio ${result.mode === 'income' ? 'proporcional à renda' : 'em partes iguais'} de ${money(result.total)}.`,
      others: names.slice(1),
      total: result.total,
      title: copy.expenseTitle,
      category: 'Casa',
      shares: result.rows.map((row) => row.value),
    });
    void this.router.navigate(['/']);
  }
}
