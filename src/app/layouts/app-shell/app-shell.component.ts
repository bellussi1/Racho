import { Component, computed, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import {
  ArrowLeft,
  Check,
  Clock,
  Home,
  LucideAngularModule,
  Plus,
  RefreshCw,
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
  private readonly route = inject(ActivatedRoute);
  private readonly handoffService = inject(HandoffService);
  private readonly destroyRef = inject(DestroyRef);
  readonly icons = { Plus, ArrowLeft, RefreshCw, Check };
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
    const authCode = params.get('auth_code');
    const authError = params.get('auth_error');
    if (authCode || authError) {
      params.delete('auth_code');
      params.delete('auth_error');
      const clean =
        location.pathname + (params.toString() ? '?' + params.toString() : '') + location.hash;
      history.replaceState(null, '', clean);
      if (authCode) {
        void this.workspace.finishGoogleAuth(authCode);
        return;
      }
      const messages: Record<string, string> = {
        google_cancelled: 'Entrada com Google cancelada.',
        google_state: 'A tentativa de entrada com Google expirou. Tente novamente.',
        google_in_use: 'Esta conta Google já está vinculada a outro usuário.',
        google_unverified: 'Confirme seu e-mail no Google e tente novamente.',
        google_unavailable: 'Login com Google indisponível neste ambiente.',
      };
      this.workspace.open('Entrar');
      this.workspace.error.set(
        messages[authError ?? ''] ?? 'Não foi possível entrar com o Google. Tente novamente.',
      );
      return;
    }
    const query = this.route.snapshot.queryParamMap;
    setTimeout(() => {
      if (this.workspace.invite) this.workspace.open(this.s.session() ? 'Convite' : 'Começar');
      else if (this.handoffService.pending()) {
        this.workspace.handoff = this.handoffService.pending();
        this.workspace.open(this.s.session() ? 'Grupo' : 'Começar');
      } else if (!this.s.session() && query.has('entrar')) this.workspace.open('Entrar');
      else if (!this.s.session() && query.has('comecar')) this.workspace.open('Começar');
    });
  }

  private currentPath(): string {
    const raw = this.url().split(/[?#]/)[0] ?? '/';
    if (raw.length > 1 && raw.endsWith('/')) return raw.slice(0, -1);
    return raw;
  }

  syncText(): string {
    return this.s.offline()
      ? 'Offline'
      : this.s.pending()
        ? this.s.pending() + ' na fila'
        : this.s.busy()
          ? 'Sincronizando'
          : 'Em dia';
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
