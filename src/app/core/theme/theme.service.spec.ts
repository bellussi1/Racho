import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeService } from './theme.service';

function mediaMock(initial: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const media = {
    matches: initial,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_event: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.add(listener),
    removeEventListener: (_event: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.delete(listener),
    change(matches: boolean) {
      media.matches = matches;
      for (const listener of listeners) listener({ matches } as MediaQueryListEvent);
    },
  };
  return media;
}

describe('ThemeService', () => {
  let media: ReturnType<typeof mediaMock>;
  let service: ThemeService;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.head.innerHTML = '<meta name="theme-color" content="#000" />';
    media = mediaMock(false);
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => media),
    );
  });

  afterEach(() => {
    service?.ngOnDestroy();
    vi.unstubAllGlobals();
    document.head.innerHTML = '';
  });

  it('aplica e persiste a preferência manual', () => {
    localStorage.setItem('theme', 'dark');
    service = new ThemeService();
    expect(service.preference()).toBe('dark');
    expect(service.resolved()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#11241f',
    );

    service.set('light');
    expect(localStorage.getItem('theme')).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#f8f9f3',
    );
  });

  it('mapeia o valor legado "auto" para system e segue o sistema', () => {
    localStorage.setItem('theme', 'auto');
    service = new ThemeService();
    expect(service.preference()).toBe('system');
    expect(service.resolved()).toBe('light');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);

    media.change(true);
    expect(service.resolved()).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#11241f',
    );
  });

  it('alterna entre claro e escuro e reage à sincronização entre abas', () => {
    service = new ThemeService();
    service.toggle();
    expect(service.preference()).toBe('dark');
    service.toggle();
    expect(service.preference()).toBe('light');

    window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'dark' }));
    expect(service.preference()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});
