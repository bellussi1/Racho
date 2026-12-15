import { computed, Injectable, type OnDestroy, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme';
const LIGHT_COLOR = '#f8f9f3';
const DARK_COLOR = '#11241f';
const browser = typeof window !== 'undefined';

function parsePreference(value: string | null | undefined): ThemePreference {
  if (value === 'light' || value === 'dark') return value;
  if (value === 'system' || value === 'auto') return 'system';
  return 'system';
}

function initialPreference(): ThemePreference {
  if (!browser) return 'system';
  try {
    return parsePreference(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'system';
  }
}

function systemPrefersDark(): boolean {
  if (!browser || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Preferência de tema global (light/dark/system), sincronizada entre abas,
 * persistida em localStorage e aplicada no documento antes da primeira pintura
 * pelo `public/theme-init.js`. A UI lê apenas signals.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService implements OnDestroy {
  readonly preference = signal<ThemePreference>(initialPreference());
  private readonly systemDark = signal(systemPrefersDark());
  readonly resolved = computed<'light' | 'dark'>(() => {
    const preference = this.preference();
    if (preference !== 'system') return preference;
    return this.systemDark() ? 'dark' : 'light';
  });
  private readonly media =
    browser && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  private readonly onSystemChange = (event: MediaQueryListEvent) => {
    this.systemDark.set(event.matches);
    if (this.preference() === 'system') this.apply();
  };

  private readonly onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    this.preference.set(parsePreference(event.newValue));
    this.apply();
  };

  constructor() {
    if (!browser) return;
    this.media?.addEventListener('change', this.onSystemChange);
    window.addEventListener('storage', this.onStorage);
    this.apply();
  }

  set(preference: ThemePreference): void {
    this.preference.set(preference);
    if (browser) {
      try {
        localStorage.setItem(STORAGE_KEY, preference);
      } catch {
        // Armazenamento indisponível: mantém a preferência só nesta sessão.
      }
    }
    this.apply();
  }

  toggle(): void {
    this.set(this.resolved() === 'dark' ? 'light' : 'dark');
  }

  ngOnDestroy(): void {
    if (!browser) return;
    this.media?.removeEventListener('change', this.onSystemChange);
    window.removeEventListener('storage', this.onStorage);
  }

  private apply(): void {
    if (typeof document === 'undefined') return;
    if (this.preference() === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset['theme'] = this.preference();
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', this.resolved() === 'dark' ? DARK_COLOR : LIGHT_COLOR);
  }
}
