import { Component, computed, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import {
  ArrowLeft,
  Check,
  Clock,
  Home,
  LucideAngularModule,
  Plus,
  UserRound,
  Users,
} from 'lucide-angular';

import { GroupViewService } from '../../core/state/group-view.service';
import { Store } from '../../core/state/store';
import { WelcomeComponent } from '../../features/welcome/welcome.component';
import { WorkspaceService } from '../../features/workspace/workspace.service';
import { WorkspaceDialogsComponent } from '../../features/workspace/workspace-dialogs.component';
import { HandoffService } from '../../shared/handoff/handoff';
import { ThemeToggleComponent } from '../../shared/theme-toggle/theme-toggle.component';

const browser = typeof window !== 'undefined';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    LucideAngularModule,
    WelcomeComponent,
    WorkspaceDialogsComponent,
    ThemeToggleComponent,
  ],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
})
export class AppShellComponent {
  readonly s = inject(Store);
  readonly workspace = inject(WorkspaceService);
  private readonly view = inject(GroupViewService);
  private readonly router = inject(Router);
  private readonly handoffService = inject(HandoffService);
  private readonly destroyRef = inject(DestroyRef);
  readonly icons = { Plus, ArrowLeft, Check };
  readonly nav = [
    { name: 'Início', icon: Home },
    { name: 'Grupos', icon: Users },
    { name: 'Atividade', icon: Clock },
    { name: 'Perfil', icon: UserRound },
  ];
  readonly url = signal(this.router.url);
  readonly active = computed(() => {
    const path = this.currentPath();
    if (path === '/' || path === '') return 'Início';
    if (path === '/groups' || path.startsWith('/groups/')) return 'Grupos';
    if (path === '/activity' || path.startsWith('/activity/')) return 'Atividade';
    if (path === '/profile' || path.startsWith('/profile/')) return 'Perfil';
    return '';
  });
  readonly showBack = computed(() => /^\/groups\/[^/?#]+/.test(this.currentPath()));
  readonly title = computed(() => {
    const user = this.s.session();
    if (!user) return '';
    const path = this.currentPath();
    if (path === '/' || path === '') return 'Olá, ' + user.name.split(' ')[0] + '!';
    if (path === '/groups') return 'Grupos';
    if (path.startsWith('/groups/')) {
      const match = /^\/groups\/([^/?#]+)/.exec(this.url().split(/[?#]/)[0] ?? '');
      const id = match?.[1] ? decodeURIComponent(match[1]) : '';
      return this.s.groups().find((group) => group.id === id)?.name ?? 'Grupo';
    }
    if (path === '/activity') return 'Atividade';
    if (path === '/profile') return 'Perfil';
    return '';
  });

  constructor() {
    const subscription = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) this.url.set(event.urlAfterRedirects);
    });
    this.destroyRef.onDestroy(() => subscription.unsubscribe());
    if (!browser) return;

    const params = new URLSearchParams(location.search);
    // Retornos antigos de login Google não existem mais neste modo local.
    if (params.has('auth_code') || params.has('auth_error')) {
      params.delete('auth_code');
      params.delete('auth_error');
      this.cleanUrl(params);
    }
    if (location.hash.startsWith('#convite=')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    const handoff = this.handoffService.pending();
    const wantsApp =
      params.has('comecar') ||
      params.has('entrar') ||
      location.pathname !== '/' ||
      Boolean(handoff);
    if (wantsApp && !this.s.session()) {
      this.s.start();
      if (params.has('comecar') || params.has('entrar')) {
        params.delete('comecar');
        params.delete('entrar');
        this.cleanUrl(params);
      }
    }
    if (handoff) {
      setTimeout(() => {
        if (!this.workspace.mode()) {
          this.workspace.handoff = handoff;
          this.workspace.open('Grupo');
        }
      });
    }
  }

  private cleanUrl(params: URLSearchParams): void {
    const query = params.toString();
    history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
  }

  start(): void {
    this.s.start();
  }

  private currentPath(): string {
    const raw = this.url().split(/[?#]/)[0] ?? '/';
    if (raw.length > 1 && raw.endsWith('/')) return raw.slice(0, -1);
    return raw;
  }

  navigateTo(name: string): void {
    const path =
      name === 'Início'
        ? '/'
        : name === 'Grupos'
          ? '/groups'
          : name === 'Atividade'
            ? '/activity'
            : '/profile';
    if (browser) window.scrollTo(0, 0);
    void this.router.navigateByUrl(path);
  }

  backToGroups(): void {
    void this.router.navigate(['/groups']);
  }

  @HostListener('window:keydown', ['$event']) key(ev: KeyboardEvent): void {
    if (
      !this.view.uid() ||
      this.workspace.mode() ||
      ev.target instanceof HTMLInputElement ||
      ev.target instanceof HTMLTextAreaElement
    )
      return;
    if (ev.key === 'n') this.workspace.add();
    if (ev.key === '/') {
      ev.preventDefault();
      void this.router.navigate(['/activity']);
      setTimeout(() => document.querySelector<HTMLInputElement>('#search')?.focus());
    }
  }
}
