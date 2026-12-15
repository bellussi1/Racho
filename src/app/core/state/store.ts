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
  authConfig = signal<{ google: boolean }>({ google: false });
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
    if (navigator.onLine) void this.loadAuthConfig();
    if (this.session()) void this.open();
    window.addEventListener('online', () => {
      void this.loadAuthConfig();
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
  async loadAuthConfig(): Promise<void> {
    try {
      const response = await fetch('/api/auth/config', {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return;
      const data = (await response.json()) as { google?: boolean };
      this.authConfig.set({ google: Boolean(data.google) });
    } catch {
      // API indisponível/offline: mantém provedores desativados até a próxima carga.
    }
  }
  async api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = this.session()?.token;
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch('/api/' + path, {
      method,
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    const json = await res.json().catch(() => ({ error: 'Servidor indisponível' }));
    if (!res.ok) throw new HttpError(res.status, json.error || 'Operação recusada');
    return json;
  }
  private applySession(s: Session): void {
    localStorage.setItem('session', JSON.stringify(s));
    this.session.set(s);
  }
  async guest(name: string): Promise<void> {
    const session = await this.api<Session>('session', { name }, 'POST');
    this.applySession(session);
    await this.open();
  }
  async startGoogle(): Promise<string> {
    const returnTo = location.pathname + location.search + location.hash;
    const { url } = await this.api<{ url: string }>('auth/google/start', { returnTo }, 'POST');
    return url;
  }
  async exchangeGoogle(code: string): Promise<Session> {
    const session = await this.api<Session>('auth/exchange', { code }, 'POST');
    this.applySession(session);
    await this.open();
    return session;
  }
  private async open() {
    this.db?.close();
    this.db = new Cache(this.session()!.userId);
    const groups = await this.db.groups.toArray();
    const pending = await this.db.queue.count();
    if (this.db) {
      this.groups.set(groups);
      this.pending.set(pending);
    }
    await this.sync(true);
  }
  private replaceGroup(group: Group): void {
    const current = this.groups();
    const index = current.findIndex((item) => item.id === group.id);
    if (index < 0) {
      this.groups.set([...current, group]);
      return;
    }
    if (current[index] === group) return;
    const next = current.slice();
    next[index] = group;
    this.groups.set(next);
  }
  private removeGroup(id: string): void {
    const current = this.groups();
    if (current.some((group) => group.id === id)) {
      this.groups.set(current.filter((group) => group.id !== id));
    }
  }
  private setGroups(next: Group[]): void {
    const current = this.groups();
    if (current.length === next.length && current.every((group, index) => group === next[index]))
      return;
    this.groups.set(next);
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
    this.replaceGroup(group);
    return group;
  }
  async save(group: Group, base?: Group) {
    const db = this.db!;
    let next = group;
    await db.transaction('rw', db.groups, db.queue, async () => {
      const current = await db.groups.get(group.id);
      if (current && base && !same(base, current)) next = reconcile(base, group, current);
      await db.queue.add({ id: next.id, group: next, base: current ?? next, operationId: uuid() });
      await db.groups.put(next);
    });
    this.replaceGroup(next);
    this.pending.set(await db.queue.count());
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
    if (group) this.replaceGroup(group);
    else this.removeGroup(id);
    this.pending.set(await db.queue.count());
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
      const previous = new Map(this.groups().map((group) => [group.id, group]));
      const jobs = await db.queue.toArray();
      const pendingAtStart = new Set(jobs.map((job) => job.id));
      const remote = new Map<string, Group>();
      for (const incoming of await this.api<Group[]>('groups')) {
        const prev = previous.get(incoming.id);
        // Versão igual e sem alteração local pendente => snapshot imutável: preserva a referência.
        remote.set(
          incoming.id,
          prev && !pendingAtStart.has(incoming.id) && prev.version === incoming.version
            ? prev
            : incoming,
        );
      }
      this.offline.set(false);
      const persisted = new Set<string>();
      for (const job of jobs) {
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
          if (!(await db.queue.where('id').equals(id).count())) {
            await db.groups.put(remote.get(id)!);
            persisted.add(id);
          }
        });
      }
      id = '';
      const pendingJobs = await db.queue.toArray();
      const pendingIds = new Set(pendingJobs.map((job) => job.id));
      const latest = new Map(this.groups().map((group) => [group.id, group]));
      const next: Group[] = [];
      await db.transaction('rw', db.queue, db.groups, async () => {
        for (const groupId of latest.keys()) {
          if (!remote.has(groupId) && !pendingIds.has(groupId)) await db.groups.delete(groupId);
        }
        for (const [groupId, remoteGroup] of remote) {
          if (pendingIds.has(groupId)) {
            const local = latest.get(groupId);
            if (local) next.push(local);
            continue;
          }
          const old = latest.get(groupId);
          if (!persisted.has(groupId) && (!old || old.version !== remoteGroup.version)) {
            await db.groups.put(remoteGroup);
          }
          next.push(remoteGroup);
        }
        for (const [groupId, local] of latest) {
          if (!remote.has(groupId) && pendingIds.has(groupId)) next.push(local);
        }
      });
      this.setGroups(next);
      this.pending.set(pendingJobs.length);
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
      if (db === this.db) this.busy.set(false);
    }
  }
}
