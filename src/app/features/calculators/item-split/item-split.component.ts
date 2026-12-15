import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ArrowRight, Check, LucideAngularModule, Plus, Trash2 } from 'lucide-angular';

import { money, parseMoney, proportional, restaurant } from '../../../../domain';
import { breadcrumbJsonLd, type Faq, faqJsonLd, SeoService } from '../../../core/seo/seo';
import { PublicLayoutComponent } from '../../../layouts/public-layout/public-layout.component';
import { HandoffService } from '../../../shared/handoff/handoff';

interface Person {
  id: string;
  name: string;
}
interface Item {
  id: string;
  name: string;
  price: string;
  quantity: string;
  consumers: string[];
}

const COPY = {
  restaurante: {
    path: '/dividir-conta-restaurante',
    crumb: 'Conta de restaurante',
    title: 'Dividir conta de restaurante por consumo — calculadora grátis | Rachô',
    description:
      'Divida a conta do restaurante pelo que cada um consumiu, com taxa de serviço de 10% e desconto rateados na proporção certa. Calculadora grátis, sem cadastro.',
    h1: 'Dividir a conta do restaurante <em>pelo que cada um pediu</em>',
    lead: 'Cada pessoa marca os itens que consumiu. A taxa de serviço, a gorjeta e o desconto entram na proporção do consumo, sem achismo e sem sobra de centavo.',
    groupName: 'Conta do restaurante',
    expenseTitle: 'Conta do restaurante',
    serviceLabel: 'Taxa de serviço (%)',
    serviceHint: 'Couvert, gorjeta ou taxa de 10% já inclusa. Deixe 0 se não houver.',
    intro:
      'A calculadora soma cada item pelo preço unitário vezes a quantidade, divide o valor entre quem consumiu e depois aplica taxa e desconto proporcionalmente ao total de cada pessoa. É o mesmo cálculo usado no Modo Restaurante do Rachô.',
    faq: [
      {
        q: 'Como ratear a taxa de serviço de 10%?',
        a: 'A taxa é calculada sobre o subtotal dos itens e distribuída na proporção do consumo de cada pessoa. Quem consumiu mais recebe uma fatia maior da taxa, e a soma das fatias fecha exatamente com o valor da taxa.',
      },
      {
        q: 'Como funciona para itens divididos por várias pessoas?',
        a: 'Marque mais de uma pessoa no item. O valor do item é dividido igualmente entre os marcados, com os centavos que sobram distribuídos de forma determinística.',
      },
      {
        q: 'E se alguém pagou a conta inteira?',
        a: 'Ao criar o grupo no Rachô, a primeira pessoa da lista (Você) fica como pagadora da conta inteira e cada uma fica devendo o próprio consumo. Assim os saldos já saem certos.',
      },
    ] as Faq[],
    exampleTitle: 'Quando usar esta calculadora',
    exampleBody:
      'Ideal para restaurantes, bares, pizzarias e delivery em que cada um pediu coisas diferentes. Se a conta for dividida igualmente, a calculadora de divisão simples resolve mais rápido.',
  },
  item: {
    path: '/dividir-conta-por-item',
    crumb: 'Dividir conta por item',
    title: 'Dividir conta por item — calculadora de rateio | Rachô',
    description:
      'Calculadora para dividir uma conta item por item: marque quem consumiu cada produto, inclua taxa ou desconto e veja quanto cada pessoa deve. Grátis e sem cadastro.',
    h1: 'Dividir conta por item, <em>centavo por centavo</em>',
    lead: 'Adicione os itens da compra ou da comanda, marque quem usou cada um e veja o total por pessoa. Taxas e descontos entram proporcionais ao consumo.',
    groupName: 'Conta por item',
    expenseTitle: 'Comanda por item',
    serviceLabel: 'Acréscimo ou taxa (%)',
    serviceHint: 'Opcional. Use para embalagem, entrega ou acréscimo combinado.',
    intro:
      'Funciona para comanda de bar, compra de mercado, encomenda ou qualquer conta em que as pessoas consumiram coisas diferentes. O valor de cada item é dividido entre os marcados e os acréscimos ou descontos são rateados conforme o total de cada pessoa.',
    faq: [
      {
        q: 'Posso dividir um item entre várias pessoas?',
        a: 'Sim. Marque todas as pessoas que consumiram o item. O valor é dividido em partes iguais entre elas, com os centavos restantes distribuídos pela ordem dos participantes.',
      },
      {
        q: 'Como entram taxa de entrega ou desconto?',
        a: 'O acréscimo em porcentagem é calculado sobre o subtotal dos itens. O desconto é um valor em reais. Os dois são rateados na proporção do consumo de cada pessoa, então quem consumiu mais recebe uma fatia proporcional.',
      },
      {
        q: 'Os valores são confiáveis?',
        a: 'Sim. Todo o cálculo é feito em centavos com inteiros e aritmética exata. A soma das partes sempre é igual ao total da conta e cada centavo tem um destino.',
      },
    ] as Faq[],
    exampleTitle: 'Exemplo de rateio por item',
    exampleBody:
      'Duas pizzas grandes divididas entre três pessoas, mais uma bebida que só uma pessoa consumiu. O valor da bebida fica todo com quem bebeu; as pizzas são divididas entre os três; taxa e desconto são proporcionais ao consumo de cada um.',
  },
} as const;

@Component({
  selector: 'app-item-split',
  imports: [PublicLayoutComponent, LucideAngularModule],
  templateUrl: './item-split.component.html',
})
export class ItemSplitComponent {
  private readonly seo = inject(SeoService);
  private readonly handoff = inject(HandoffService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly icons = { ArrowRight, Check, Plus, Trash2 };
  readonly money = money;
  readonly variant: 'restaurante' | 'item' =
    this.route.snapshot.data['variant'] === 'item' ? 'item' : 'restaurante';
  readonly copy = COPY[this.variant];

  private nextPerson = 4;
  private nextItem = 2;
  readonly people = signal<Person[]>([
    { id: 'p1', name: 'Você' },
    { id: 'p2', name: 'Pessoa 2' },
    { id: 'p3', name: 'Pessoa 3' },
  ]);
  readonly items = signal<Item[]>([
    { id: 'i1', name: '', price: '', quantity: '1', consumers: ['p1', 'p2', 'p3'] },
  ]);
  readonly service = signal(this.variant === 'restaurante' ? '10' : '0');
  readonly discount = signal('');
  readonly ctaError = signal('');

  readonly calc = computed(() => {
    try {
      const ids = new Set(this.people().map((p) => p.id));
      const filled = this.items().filter((item) => item.name.trim() || item.price.trim());
      if (!filled.length) throw Error('Inclua pelo menos um item com preço para calcular.');
      let subtotal = 0;
      const parsed = filled.map((item, index) => {
        const quantity = Number(item.quantity);
        if (!/^\d{1,4}$/.test(item.quantity.trim()) || quantity < 1 || quantity > 9999)
          throw Error(`Confira a quantidade do item ${index + 1}.`);
        const unit = parseMoney(item.price);
        if (!unit) throw Error(`Informe o preço do item ${index + 1}.`);
        subtotal += unit * quantity;
        if (subtotal > 999999999999) throw Error('O valor ultrapassa o limite de uma despesa.');
        const consumers = item.consumers.filter((id) => ids.has(id));
        if (!consumers.length) throw Error(`Escolha quem consumiu o item ${index + 1}.`);
        return {
          name: item.name.trim() || `Item ${index + 1}`,
          price: unit,
          quantity,
          weights: Object.fromEntries(consumers.map((id) => [id, 1])),
        };
      });
      const feeRate = this.service().trim() ? parseMoney(this.service()) : 0;
      if (feeRate > 10000) throw Error('A taxa pode ir até 100%.');
      const fee = proportional(subtotal, feeRate, 10000);
      const discountCents = this.discount().trim() ? parseMoney(this.discount()) : 0;
      if (discountCents > subtotal) throw Error('O desconto não pode ser maior que o subtotal.');
      const total = subtotal - discountCents + fee;
      if (total <= 0) throw Error('O total precisa ser positivo.');
      if (total > 999999999999) throw Error('O valor ultrapassa o limite de uma despesa.');
      const allocated = restaurant(
        parsed.map(({ price, quantity, weights }) => ({ price, quantity, weights })),
        fee,
        discountCents,
      );
      return {
        ok: true as const,
        subtotal,
        fee,
        discount: discountCents,
        total,
        shares: this.people().map((p) => ({
          id: p.id,
          name: p.name.trim() || 'Sem nome',
          value: allocated[p.id] ?? 0,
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
        faqJsonLd([...copy.faq]),
        breadcrumbJsonLd([
          { name: 'Rachô', path: '/' },
          { name: copy.crumb, path: copy.path },
        ]),
      ],
    });
  }

  renamePerson(id: string, name: string) {
    this.people.update((list) => list.map((p) => (p.id === id ? { ...p, name } : p)));
    this.ctaError.set('');
  }

  addPerson() {
    if (this.people().length >= 20) return;
    const id = 'p' + this.nextPerson++;
    this.people.update((list) => [...list, { id, name: `Pessoa ${list.length + 1}` }]);
  }

  removePerson(id: string) {
    if (this.people().length <= 2) return;
    this.people.update((list) => list.filter((p) => p.id !== id));
    this.items.update((items) =>
      items.map((item) => ({ ...item, consumers: item.consumers.filter((c) => c !== id) })),
    );
  }

  addItem() {
    if (this.items().length >= 50) return;
    this.items.update((items) => [
      ...items,
      {
        id: 'i' + this.nextItem++,
        name: '',
        price: '',
        quantity: '1',
        consumers: this.people().map((p) => p.id),
      },
    ]);
  }

  removeItem(id: string) {
    if (this.items().length <= 1) return;
    this.items.update((items) => items.filter((item) => item.id !== id));
  }

  updateItem(id: string, patch: Partial<Item>) {
    this.items.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  toggleConsumer(itemId: string, personId: string) {
    this.items.update((items) =>
      items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              consumers: item.consumers.includes(personId)
                ? item.consumers.filter((c) => c !== personId)
                : [...item.consumers, personId],
            }
          : item,
      ),
    );
  }

  setNumber(event: Event, field: 'price' | 'quantity' | 'name', id: string) {
    this.updateItem(id, { [field]: (event.target as HTMLInputElement).value });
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
      type: 'Restaurante',
      description: `Conta dividida por item: ${copy.expenseTitle}.`,
      others: names.slice(1),
      total: result.total,
      title: copy.expenseTitle,
      category: 'Alimentação',
      shares: result.shares.map((s) => s.value),
    });
    void this.router.navigate(['/']);
  }
}
