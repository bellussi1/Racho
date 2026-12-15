import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  NgZone,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Menu,
  Minus,
  Plus,
  QrCode,
  Receipt,
  WifiOff,
  X,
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
  readonly icons = {
    ArrowRight,
    Check,
    ChevronDown,
    Menu,
    Minus,
    Plus,
    ArrowUpRight,
    Receipt,
    WifiOff,
    QrCode,
    X,
  };
  readonly toolGroups = [
    {
      title: 'Dividir contas',
      links: [
        {
          path: '/dividir-conta',
          label: 'Dividir conta',
          description: 'Igual, com centavos certos',
        },
        {
          path: '/dividir-conta-restaurante',
          label: 'Conta de restaurante',
          description: 'Por item, com taxa de 10%',
        },
        {
          path: '/dividir-conta-por-item',
          label: 'Dividir conta por item',
          description: 'Cada um paga o que pediu',
        },
        {
          path: '/calculadora-de-churrasco',
          label: 'Calculadora de churrasco',
          description: 'Carne, bebida e custo por pessoa',
        },
      ],
    },
    {
      title: 'Casa e viagem',
      links: [
        {
          path: '/dividir-aluguel',
          label: 'Dividir aluguel',
          description: 'Proporcional à renda',
        },
        {
          path: '/dividir-gastos-casal',
          label: 'Gastos do casal',
          description: 'Contas a dois, sem planilha',
        },
        {
          path: '/dividir-gastos-republica',
          label: 'Gastos da república',
          description: 'Rateio entre moradores',
        },
        {
          path: '/dividir-viagem',
          label: 'Dividir viagem',
          description: 'Orçamento por pessoa e dia',
        },
      ],
    },
  ];
  startRequested = output<string>();
  calculate = output<{ total: number; count: number }>();
  count = signal(4);
  amount = signal('180,00');
  readonly menuOpen = signal(false);
  readonly toolsOpen = signal(false);
  private readonly menuToggle = viewChild<ElementRef<HTMLButtonElement>>('menuToggle');
  private readonly toolsToggle = viewChild<ElementRef<HTMLButtonElement>>('toolsToggle');
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    inject(SeoService).apply({
      title: 'Rachô — Divida contas com amigos sem dor de cabeça',
      description:
        'Divida despesas com amigos, casais e colegas, acerte por Pix e resolva as contas do rolê. Grátis, sem anúncios e sem cadastro obrigatório.',
      path: '/',
      jsonLd: [webApplicationJsonLd(), websiteJsonLd(), organizationJsonLd()],
    });
    afterNextRender(() => this.zone.runOutsideAngular(() => this.setupSceneParallax()));
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    if (this.toolsOpen() && !target?.closest('.tools-wrap')) this.toolsOpen.set(false);
    if (!this.menuOpen()) return;
    const header = (this.host.nativeElement as HTMLElement).querySelector('header');
    if (!target || !header || !header.contains(target)) this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.toolsOpen()) {
      this.toolsOpen.set(false);
      this.toolsToggle()?.nativeElement.focus();
      return;
    }
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.menuToggle()?.nativeElement.focus();
  }

  toggleTools(): void {
    this.menuOpen.set(false);
    this.toolsOpen.update((open) => !open);
  }

  closeTools(): void {
    this.toolsOpen.set(false);
  }

  toggleMenu(): void {
    this.toolsOpen.set(false);
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  private setupSceneParallax(): void {
    const scene = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>('.scene');
    if (!scene) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      if (reducedMotion.matches || !scene.isConnected) {
        scene.style.removeProperty('--scene-progress');
        return;
      }
      const rect = scene.getBoundingClientRect();
      const viewport = window.innerHeight || 1;
      const center = rect.top + rect.height / 2;
      const range = viewport / 2 + rect.height / 2;
      const progress = Math.max(-1, Math.min(1, (viewport / 2 - center) / range));
      scene.style.setProperty('--scene-progress', progress.toFixed(3));
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const motionChange = () => schedule();
    reducedMotion.addEventListener('change', motionChange);
    this.destroyRef.onDestroy(() => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reducedMotion.removeEventListener('change', motionChange);
    });
    update();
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
        extra,
        parts: extra ? [`${extra} × ${money(low + 1)}`, `e ${count - extra} × ${money(low)}`] : [],
      };
    } catch {
      return null;
    }
  });
}
