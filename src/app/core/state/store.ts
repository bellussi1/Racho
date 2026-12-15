import { Injectable, signal } from '@angular/core';
import Dexie, { type Table } from 'dexie';

import type { Group, Session } from '../../../model';
export const uuid = () => crypto.randomUUID();
const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const left = Object.entries(a),
    right = Object.entries(b);
  return (
    left.length === right.length &&
    left.every(([k, v]) => Object.hasOwn(b, k) && same(v, Reflect.get(b, k)))
  );
};
function mergeRows<T extends { id: string }>(base: T[], local: T[], remote: T[]) {
  const rows = new Map(remote.map((row) => [row.id, row]));
  const previous = new Map(base.map((row) => [row.id, row]));
  for (const row of local) {
    const before = previous.get(row.id),
      current = rows.get(row.id);
    if (same(before, row) || same(current, row)) continue;
    if (!same(before, current)) throw Error('O mesmo registro mudou em outro dispositivo.');
    rows.set(row.id, row);
  }
  return [...rows.values()];
}
export function reconcile(base: Group, local: Group, remote: Group): Group {
  const meta = ({ version, expenses, settlements, ...rest }: Group) => rest;
  if (
    !same(meta(base), meta(local)) &&
    !same(meta(remote), meta(local)) &&
    !same(meta(base), meta(remote))
  )
    throw Error('O cadastro do grupo mudou.');
  return {
    ...(same(meta(base), meta(local)) ? remote : local),
    version: remote.version,
    expenses: mergeRows(base.expenses, local.expenses, remote.expenses),
    settlements: mergeRows(base.settlements, local.settlements, remote.settlements),
  };
}
type Job = { seq?: number; id: string; base: Group; group: Group; operationId: string };
class Cache extends Dexie {
  groups!: Table<Group, string>;
  queue!: Table<Job, number>;
  constructor(id: string) {
    super('racho-' + id);
    this.version(1).stores({ groups: 'id', queue: '++seq,id' });
  }
}
class HttpError extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
  }
}
const browser = typeof window !== 'undefined';
function storedSession(): Session | null {
  if (!browser) return null;
  try {
    return JSON.parse(localStorage.getItem('session') || 'null');
  } catch {
    return null;
  }
}
@Injectable({ providedIn: 'root' })
export class Store {
  session = signal<Session | null>(storedSession());
  groups = signal<Group[]>([]);
  pending = signal(0);
  error = signal('');
  offline = signal(false);
  busy = signal(false);
  private db: Cache | undefined;
  private retry = 0;
  private next = 0;
  constructor() {
    if (!browser) return;
    this.offline.set(!navigator.onLine);
    if (this.session()) void this.open();
    window.addEventListener('online', () => {
      void this.sync(true);
    });
    window.addEventListener('offline', () => this.offline.set(true));
    window.addEventListener('focus', () => {
      void this.sync(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void this.sync(true);
    });
    setInterval(() => {
      if (!document.hidden && navigator.onLine && Date.now() > this.next) void this.sync();
    }, 7000);
  }
  async api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
    const res = await fetch('/api/' + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + (this.session()?.token ?? ''),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    const json = await res.json().catch(() => ({ error: 'Servidor indisponível' }));
    if (!res.ok) throw new HttpError(res.status, json.error || 'Operação recusada');
    return json;
  }
  async auth(path: string, data: object) {
    const s = await this.api<Session>(
      path,
      data,
      path === 'account' && this.session() ? 'PUT' : 'POST',
    );
    localStorage.setItem('session', JSON.stringify(s));
    this.session.set(s);
    await this.open();
  }
  private async open() {
    this.db?.close();
    this.db = new Cache(this.session()!.userId);
    await this.refresh(this.db);
    await this.sync(true);
  }
  private async refresh(db: Cache) {
    const groups = await db.groups.toArray(),
      n = await db.queue.count();
    if (db === this.db) {
      this.groups.set(groups);
      this.pending.set(n);
    }
  }
  async logout() {
    if (this.pending() || this.busy()) throw Error('Espere a sincronização antes de sair.');
    if (navigator.onLine) {
      try {
        await this.api('session', undefined, 'DELETE');
      } catch {
        // Servidor indisponível/401: encerra a sessão local mesmo assim; o token expira no servidor.
      }
    }
    const db = this.db;
    this.db = undefined;
    localStorage.removeItem('session');
    this.session.set(null);
    this.groups.set([]);
    await db?.delete();
    location.assign('/');
  }
  async join(token: string) {
    const group = await this.api<Group>('join', { token });
    await this.db!.groups.put(group);
    await this.refresh(this.db!);
    return group;
  }
  async save(group: Group, base?: Group) {
    const db = this.db!;
    await db.transaction('rw', db.groups, db.queue, async () => {
      const current = await db.groups.get(group.id);
      if (current && base && !same(base, current)) group = reconcile(base, group, current);
      await db.queue.add({ id: group.id, group, base: current ?? group, operationId: uuid() });
      await db.groups.put(group);
    });
    await this.refresh(db);
    void this.sync(true);
  }
  async discard(id: string) {
    const db = this.db!;
    if (this.busy()) return;
    const remote = await this.api<Group[]>('groups');
    const group = remote.find((g) => g.id === id);
    await db.transaction('rw', db.groups, db.queue, async () => {
      await db.queue.where('id').equals(id).delete();
      if (group) await db.groups.put(group);
      else await db.groups.delete(id);
    });
    await this.refresh(db);
    await this.sync(true);
  }
  failedId = signal('');
  async sync(force = false) {
    const db = this.db;
    if (!db || this.busy() || !navigator.onLine || (!force && this.failedId())) return;
    this.busy.set(true);
    this.failedId.set('');
    let id = '';
    try {
      const remote = new Map((await this.api<Group[]>('groups')).map((g) => [g.id, g]));
      this.offline.set(false);
      for (const job of await db.queue.toArray()) {
        id = job.id;
        let current = remote.get(id);
        const put = (group: Group, operationId: string) =>
          this.api<Group>(
            'groups/' + id,
            { group, baseVersion: group.version, operationId },
            'PUT',
          );
        let saved: Group;
        try {
          saved = await put(job.group, job.operationId);
        } catch (e) {
          if (!(e instanceof HttpError && e.code === 409)) throw e;
          current = (await this.api<Group[]>('groups')).find((g) => g.id === id);
          if (!current) throw e;
          const merged = reconcile(job.base, job.group, current);
          if (same(merged, current)) saved = current;
          else {
            const replacement = { ...job, base: current, group: merged, operationId: uuid() };
            await db.queue.put(replacement);
            saved = await put(merged, replacement.operationId);
          }
        }
        remote.set(id, current && current.version > saved.version ? current : saved);
        await db.transaction('rw', db.queue, db.groups, async () => {
          await db.queue.delete(job.seq!);
          if (!(await db.queue.where('id').equals(id).count()))
            await db.groups.put(remote.get(id)!);
        });
      }
      id = '';
      await db.transaction('rw', db.queue, db.groups, async () => {
        const pending = new Set((await db.queue.toArray()).map((j) => j.id));
        for (const g of await db.groups.toArray())
          if (!remote.has(g.id) && !pending.has(g.id)) await db.groups.delete(g.id);
        for (const group of remote.values())
          if (!pending.has(group.id) && (await db.groups.get(group.id))?.version !== group.version)
            await db.groups.put(group);
      });
      this.error.set('');
      this.retry = this.next = 0;
    } catch (e) {
      if (
        e instanceof TypeError ||
        e instanceof DOMException ||
        (e instanceof HttpError && e.code >= 500)
      ) {
        this.offline.set(true);
        this.next = Date.now() + Math.min(60000, 2000 * 2 ** this.retry++);
      } else {
        this.failedId.set(id);
        this.error.set(e instanceof Error ? e.message : 'Falha na sincronização');
      }
    } finally {
      if (db === this.db) await this.refresh(db);
      this.busy.set(false);
    }
  }
}
