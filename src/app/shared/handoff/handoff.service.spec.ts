import { afterEach, describe, expect, it } from 'vitest';

import { type Handoff, HandoffService } from './handoff';

const sample: Handoff = {
  groupName: 'Churrasco',
  type: 'Churrasco',
  others: ['Ana', 'Bia'],
  total: 30000,
  title: 'Churrasco',
  category: 'Alimentação',
  shares: [10000, 10000, 10000],
};

function withStorage<T>(fn: () => T): T {
  const store = new Map<string, string>();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  });
  try {
    return fn();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
    else delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
  }
}

afterEach(() => {
  delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
});

describe('HandoffService', () => {
  it('guarda o cálculo, sobrevive a um recarregamento e limpa ao consumir', () => {
    withStorage(() => {
      const first = new HandoffService();
      expect(first.pending()).toBeNull();
      first.set(sample);
      expect(first.pending()).toEqual(sample);
      const second = new HandoffService();
      expect(second.pending()).toEqual(sample);
      second.clear();
      expect(second.pending()).toBeNull();
      expect(new HandoffService().pending()).toBeNull();
    });
  });

  it('ignora conteúdo inválido no armazenamento', () => {
    withStorage(() => {
      sessionStorage.setItem('racho-handoff', '{"quebrado":true}');
      expect(new HandoffService().pending()).toBeNull();
      sessionStorage.setItem('racho-handoff', 'não é json');
      expect(new HandoffService().pending()).toBeNull();
    });
  });

  it('funciona sem sessionStorage (ambiente de servidor)', () => {
    const service = new HandoffService();
    service.set(sample);
    expect(service.pending()).toEqual(sample);
    service.clear();
    expect(service.pending()).toBeNull();
  });
});
