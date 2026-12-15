import { Component, DestroyRef, inject, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterOutlet,
} from '@angular/router';

import { ThemeService } from './core/theme/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class App {
  readonly theme = inject(ThemeService);
  readonly navigating = signal(false);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const subscription = this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        if (this.timer) clearTimeout(this.timer);
        this.timer = setTimeout(() => this.navigating.set(true), 120);
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        if (this.timer) clearTimeout(this.timer);
        this.timer = undefined;
        this.navigating.set(false);
      }
    });
    this.destroyRef.onDestroy(() => {
      if (this.timer) clearTimeout(this.timer);
      subscription.unsubscribe();
    });
  }
}
