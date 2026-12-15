import { Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Minus,
  Plus,
  QrCode,
  Receipt,
  WifiOff,
} from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';

import { money, parseMoney, split } from '../../../domain';
import {
  organizationJsonLd,
  SeoService,
  webApplicationJsonLd,
  websiteJsonLd,
} from '../../core/seo/seo';
import { ThemeToggleComponent } from '../../shared/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-welcome',
  imports: [FormsModule, RouterLink, LucideAngularModule, ThemeToggleComponent],
  templateUrl: './welcome.component.html',
  styleUrl: './welcome.component.scss',
})
export class WelcomeComponent {
  readonly icons = { ArrowRight, Check, Minus, Plus, ArrowUpRight, Receipt, WifiOff, QrCode };
  startRequested = output<string>();
  calculate = output<{ total: number; count: number }>();
  count = signal(4);
  amount = signal('180,00');

  constructor() {
    inject(SeoService).apply({
      title: 'Rachô — Divida contas com amigos sem dor de cabeça',
      description:
        'Divida despesas com amigos, casais e colegas, acerte por Pix e resolva as contas do rolê. Grátis, sem anúncios e sem cadastro obrigatório.',
      path: '/',
      jsonLd: [webApplicationJsonLd(), websiteJsonLd(), organizationJsonLd()],
    });
  }

  result = computed(() => {
    try {
      const total = parseMoney(this.amount()),
        count = this.count();
      if (total < count || !Number.isInteger(count) || count < 2 || count > 50) return null;
      const shares = Object.values(
        split(total, Object.fromEntries(Array.from({ length: count }, (_, i) => ['p' + i, 1]))),
      );
      const low = Math.min(...shares),
        extra = total - low * count;
      return {
        total,
        count,
        label: money(low),
        extra: extra
          ? extra + ' × ' + money(low + 1) + ' e ' + (count - extra) + ' × ' + money(low)
          : '',
      };
    } catch {
      return null;
    }
  });
}
