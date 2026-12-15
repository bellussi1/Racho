import { computed, Injectable, signal } from '@angular/core';
import Dexie, { type Table } from 'dexie';

import type { Group, Session } from '../../../model';
import { adoptImportedGroup, parseBackup } from './backup';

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
type Revision = {
  seq?: number;
  groupId: string;
  version: number;
  userId: string;
  date: string;
  group: Group;
};
type LocalProfile = { userId: string; name: string };

const PROFILE_KEY = 'racho-profile';
const LEGACY_SESSION_KEY = 'session';

class Cache extends Dexie {
  groups!: Table<Group, string>;
  revisions!: Table<Revision, number>;
  constructor() {
    super('racho-local');
    this.version(1).stores({ groups: 'id', revisions: '++seq, groupId, version' });
  }
}

const browser = typeof window !== 'undefined';
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function readStoredProfile(): { profile: LocalProfile | null; legacyUserId: string } {
  if (!browser) return { profile: null, legacyUserId: '' };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const data: unknown = JSON.parse(raw);
      if (
        isRecord(data) &&
        typeof data['userId'] === 'string' &&
        data['userId'] &&
        typeof data['name'] === 'string'
      ) {
        const name = data['name'].trim().slice(0, 80) || 'Você';
        return { profile: { userId: data['userId'], name }, legacyUserId: '' };
      }
    }
  } catch {
    // Perfil corrompido: tenta a sessão antiga e depois recomeça localmente.
  }
  try {
    // Migração única do formato antigo (sessão de convidado/Google) para o perfil local.
    const raw = localStorage.getItem(LEGACY_SESSION_KEY);
    if (raw) {
      const data: unknown = JSON.parse(raw);
      if (
        isRecord(data) &&
        typeof data['userId'] === 'string' &&
        data['userId'] &&
        typeof data['name'] === 'string'
      ) {
        const profile = {
          userId: data['userId'],
          name: data['name'].trim().slice(0, 80) || 'Você',
        };
        localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
        return { profile, legacyUserId: profile.userId };
      }
    }
  } catch {
    // Sessão antiga inválida: ignora.
  }
  return { profile: null, legacyUserId: '' };
}

async function readLegacyGroups(userId: string): Promise<Group[]> {
  const legacy = new Dexie('racho-' + userId);
  legacy.version(1).stores({ groups: 'id', queue: '++seq,id' });
  try {
    await legacy.open();
    return await legacy.table<Group, string>('groups').toArray();
  } catch {
    return [];
  } finally {
    try {
      legacy.close();
    } catch {
      // Banco antigo pode já estar fechado.
    }
  }
}

@Injectable({ providedIn: 'root' })
export class Store {
  private readonly initialProfile = readStoredProfile();
  private legacyUserId = this.initialProfile.legacyUserId;
  readonly profile = signal<LocalProfile | null>(this.initialProfile.profile);
  readonly session = computed<Session | null>(() => {
    const current = this.profile();
    return current
      ? { token: '', userId: current.userId, name: current.name, provider: 'local' }
      : null;
  });
  groups = signal<Group[]>([]);
  error = signal('');
  private db: Cache | undefined;
  private ready: Promise<void> = Promise.resolve();

  constructor() {
    if (!browser) return;
    if (this.profile()) this.ready = this.open();
  }

  start(name = 'Você'): void {
    if (!browser || this.profile()) return;
    const clean = name.trim().slice(0, 80) || 'Você';
    const profile = { userId: uuid(), name: clean };
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      this.error.set('Não foi possível salvar os dados neste navegador.');
      return;
    }
    this.profile.set(profile);
    this.ready = this.open();
  }

  private async open(): Promise<void> {
    const userId = this.profile()?.userId;
    if (!userId) return;
    this.db?.close();
    const db = new Cache();
    this.db = db;
    try {
      let groups = await db.groups.toArray();
      if (!groups.length && this.legacyUserId) {
        const legacyGroups = await readLegacyGroups(this.legacyUserId);
        if (legacyGroups.length) {
          const now = new Date().toISOString();
          await db.transaction('rw', db.groups, db.revisions, async () => {
            for (const group of legacyGroups) {
              await db.groups.put(group);
              await db.revisions.add({
                groupId: group.id,
                version: group.version,
                userId: this.legacyUserId,
                date: now,
                group,
              });
            }
          });
          groups = legacyGroups;
        }
      }
      if (this.legacyUserId) {
        localStorage.removeItem(LEGACY_SESSION_KEY);
        this.legacyUserId = '';
      }
      if (this.db === db) {
        this.groups.set(groups);
        this.error.set('');
      }
    } catch {
      if (this.db === db) this.error.set('Não foi possível carregar os dados locais.');
    }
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

  async save(group: Group, base?: Group): Promise<Group> {
    await this.ready;
    const db = this.db;
    const profile = this.profile();
    if (!db || !profile) throw Error('Os dados locais ainda não estão prontos.');
    let saved: Group | undefined;
    await db.transaction('rw', db.groups, db.revisions, async () => {
      const current = await db.groups.get(group.id);
      let next = group;
      if (current && base && !same(base, current)) next = reconcile(base, group, current);
      next = { ...next, version: (current?.version ?? 0) + 1 };
      await db.groups.put(next);
      await db.revisions.add({
        groupId: next.id,
        version: next.version,
        userId: profile.userId,
        date: new Date().toISOString(),
        group: next,
      });
      saved = next;
    });
    if (!saved) throw Error('Não foi possível salvar o grupo.');
    this.replaceGroup(saved);
    return saved;
  }

  async history(groupId: string): Promise<{ date: string; userId: string; group: Group }[]> {
    await this.ready;
    const db = this.db;
    if (!db) return [];
    const rows = await db.revisions.where('groupId').equals(groupId).toArray();
    return rows
      .sort((left, right) => right.version - left.version)
      .map((row) => ({ date: row.date, userId: row.userId, group: row.group }));
  }

  async rename(name: string): Promise<void> {
    const clean = name.trim();
    if (!clean || clean.length > 80) throw Error('Informe um nome de 1 a 80 caracteres.');
    const profile = this.profile();
    if (!profile || clean === profile.name) return;
    const nextProfile = { ...profile, name: clean };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
    this.profile.set(nextProfile);
    await this.ready;
    const db = this.db;
    if (!db) return;
    const changed: Group[] = [];
    await db.transaction('rw', db.groups, db.revisions, async () => {
      for (const group of await db.groups.toArray()) {
        if (
          !group.people.some((person) => person.userId === profile.userId && person.name !== clean)
        )
          continue;
        const next: Group = {
          ...group,
          version: group.version + 1,
          people: group.people.map((person) =>
            person.userId === profile.userId ? { ...person, name: clean } : person,
          ),
        };
        await db.groups.put(next);
        await db.revisions.add({
          groupId: next.id,
          version: next.version,
          userId: profile.userId,
          date: new Date().toISOString(),
          group: next,
        });
        changed.push(next);
      }
    });
    changed.forEach((group) => this.replaceGroup(group));
  }

  async importBackup(text: string): Promise<{ imported: number; skipped: number }> {
    const groups = parseBackup(text);
    await this.ready;
    const db = this.db;
    const profile = this.profile();
    if (!db || !profile) throw Error('Os dados locais ainda não estão prontos.');
    let imported = 0;
    let skipped = 0;
    const changed: Group[] = [];
    await db.transaction('rw', db.groups, db.revisions, async () => {
      for (const income of groups) {
        const adopted = adoptImportedGroup(income, profile.userId);
        const existing = await db.groups.get(adopted.id);
        let next: Group;
        if (existing && same(existing, adopted)) {
          skipped++;
          continue;
        } else if (existing && adopted.version <= existing.version) {
          next = adoptImportedGroup(
            { ...adopted, id: uuid(), name: (adopted.name + ' (importado)').slice(0, 80) },
            profile.userId,
          );
        } else {
          next = adopted;
        }
        await db.groups.put(next);
        await db.revisions.add({
          groupId: next.id,
          version: next.version,
          userId: profile.userId,
          date: new Date().toISOString(),
          group: next,
        });
        changed.push(next);
        imported++;
      }
    });
    changed.forEach((group) => this.replaceGroup(group));
    return { imported, skipped };
  }

  async clear(): Promise<void> {
    await this.ready;
    const db = this.db;
    this.db = undefined;
    if (db) {
      db.close();
      await db.delete();
    }
    if (browser) {
      localStorage.removeItem(PROFILE_KEY);
      localStorage.removeItem(LEGACY_SESSION_KEY);
      localStorage.removeItem('lastGroup');
      localStorage.removeItem('favorites');
      sessionStorage.removeItem('racho-calc');
      sessionStorage.removeItem('racho-handoff');
    }
    this.profile.set(null);
    this.groups.set([]);
    if (browser) location.assign('/');
  }
}
