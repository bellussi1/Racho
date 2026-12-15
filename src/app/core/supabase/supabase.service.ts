import { Injectable } from '@angular/core';
import { createClient } from '@supabase/supabase-js';

export interface SupabaseCheck {
  configured: boolean;
  title: string | null;
}

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  async readFirstTodo(): Promise<SupabaseCheck | null> {
    try {
      const configRes = await fetch('/api/supabase/config', {
        headers: { Accept: 'application/json' },
      });
      if (!configRes.ok) return null;
      const config = (await configRes.json()) as {
        configured?: boolean;
        url?: string;
        publishableKey?: string;
      };
      if (!config.configured || !config.url || !config.publishableKey) return null;
      const client = createClient(config.url, config.publishableKey);
      const { data, error } = await client
        .from('todos')
        .select('title')
        .limit(1)
        .maybeSingle<{ title: string }>();
      if (error) throw new Error(error.message);
      return { configured: true, title: data?.title ?? null };
    } catch (error) {
      if (error instanceof Error) throw error;
      throw new Error('Não foi possível consultar o Supabase.');
    }
  }
}
