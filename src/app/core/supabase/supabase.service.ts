import { Injectable } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

import { SUPABASE_ENV } from '../../../environments/supabase.generated';
import type { Database } from './database.types';

export interface SupabaseConnectionResult {
  ok: boolean;
  rows: string[];
  message: string;
}

/**
 * Cliente Supabase do Rachô. Usa apenas URL e publishable key (públicas) geradas por
 * scripts/sync-env.mjs; segredos de servidor nunca entram no bundle do navegador.
 * O SDK é carregado sob demanda (lazy) para não inflar o bundle inicial.
 */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly url: string = SUPABASE_ENV.url;
  readonly isConfigured: boolean = Boolean(SUPABASE_ENV.url && SUPABASE_ENV.publishableKey);
  private clientPromise: Promise<SupabaseClient<Database> | null> | null = null;

  private async client(): Promise<SupabaseClient<Database> | null> {
    if (!this.isConfigured) return null;
    this.clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
      createClient<Database>(SUPABASE_ENV.url, SUPABASE_ENV.publishableKey),
    );
    return this.clientPromise;
  }

  /** Verifica a conexão lendo a tabela pública `todos` (RLS de leitura pública). */
  async checkConnection(): Promise<SupabaseConnectionResult> {
    try {
      const client = await this.client();
      if (!client) {
        return {
          ok: false,
          rows: [],
          message: 'Supabase não configurado. Crie .env.local e rode `pnpm env:sync`.',
        };
      }
      const { data, error } = await client.from('todos').select('title').order('id');
      if (error) return { ok: false, rows: [], message: error.message };
      const rows = (data ?? []).map((row) => row.title);
      return {
        ok: true,
        rows,
        message: rows.length
          ? 'Conexão com o Supabase local OK.'
          : 'Conexão OK, mas a tabela todos está vazia.',
      };
    } catch (error) {
      return {
        ok: false,
        rows: [],
        message: error instanceof Error ? error.message : 'Falha ao conectar ao Supabase.',
      };
    }
  }
}
