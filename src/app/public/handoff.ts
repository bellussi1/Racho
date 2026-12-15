import { Injectable, signal } from '@angular/core';

/** Resultado de uma calculadora pública que será transformado em grupo real. */
export interface Handoff {
  groupName: string;
  type: string;
  description?: string;
  /** Nomes das outras pessoas do grupo (sem você). */
  others: string[];
  total: number;
  title: string;
  category: string;
  /** Parcelas em centavos na ordem [você, ...others]. */
  shares: number[];
}

const KEY = 'racho-handoff';

@Injectable({ providedIn: 'root' })
export class HandoffService {
  readonly pending = signal<Handoff | null>(null);

  constructor() {
    if (typeof sessionStorage === 'undefined') return;
    try {
      const raw = sessionStorage.getItem(KEY);
      const data = raw ? (JSON.parse(raw) as Handoff) : null;
      if (data && Array.isArray(data.shares) && Array.isArray(data.others)) this.pending.set(data);
    } catch {
      sessionStorage.removeItem(KEY);
    }
  }

  set(data: Handoff) {
    this.pending.set(data);
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(KEY, JSON.stringify(data));
  }

  clear() {
    this.pending.set(null);
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(KEY);
  }
}
