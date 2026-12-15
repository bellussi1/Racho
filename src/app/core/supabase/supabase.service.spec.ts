import { beforeEach, describe, expect, it, vi } from 'vitest';

type QueryResult = {
  data: Array<{ title: string }> | null;
  error: { message: string } | null;
};

const env = vi.hoisted(() => ({
  url: 'http://127.0.0.1:54321',
  publishableKey: 'pk-test',
}));

const mocks = vi.hoisted(() => {
  const order = vi.fn<(column: string) => Promise<QueryResult>>();
  const select = vi.fn<(columns: string) => { order: typeof order }>();
  const from = vi.fn<(table: string) => { select: typeof select }>();
  const createClient = vi.fn(() => ({ from }));
  select.mockReturnValue({ order });
  from.mockReturnValue({ select });
  return { order, select, from, createClient };
});

vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.createClient }));
vi.mock('../../../environments/supabase.generated', () => ({ SUPABASE_ENV: env }));

import { SupabaseService } from './supabase.service';

describe('SupabaseService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.url = 'http://127.0.0.1:54321';
    env.publishableKey = 'pk-test';
  });

  it('lê os títulos da tabela todos em ordem e reutiliza o cliente lazy', async () => {
    mocks.order.mockResolvedValue({
      data: [{ title: 'A' }, { title: 'B' }],
      error: null,
    });
    const service = new SupabaseService();
    expect(service.isConfigured).toBe(true);

    await expect(service.checkConnection()).resolves.toEqual({
      ok: true,
      rows: ['A', 'B'],
      message: 'Conexão com o Supabase local OK.',
    });
    await service.checkConnection();

    expect(mocks.createClient).toHaveBeenCalledTimes(1);
    expect(mocks.createClient).toHaveBeenCalledWith('http://127.0.0.1:54321', 'pk-test');
    expect(mocks.from).toHaveBeenCalledWith('todos');
    expect(mocks.select).toHaveBeenCalledWith('title');
    expect(mocks.order).toHaveBeenCalledWith('id');
  });

  it('informa quando a tabela está vazia', async () => {
    mocks.order.mockResolvedValue({ data: [], error: null });
    await expect(new SupabaseService().checkConnection()).resolves.toEqual({
      ok: true,
      rows: [],
      message: 'Conexão OK, mas a tabela todos está vazia.',
    });
  });

  it('devolve o erro da consulta sem lançar', async () => {
    mocks.order.mockResolvedValue({ data: null, error: { message: 'permission denied' } });
    await expect(new SupabaseService().checkConnection()).resolves.toEqual({
      ok: false,
      rows: [],
      message: 'permission denied',
    });
  });

  it('captura falhas de rede', async () => {
    mocks.order.mockRejectedValue(new Error('offline'));
    await expect(new SupabaseService().checkConnection()).resolves.toEqual({
      ok: false,
      rows: [],
      message: 'offline',
    });
  });

  it('indica não configurado quando falta a publishable key', async () => {
    env.publishableKey = '';
    const service = new SupabaseService();
    expect(service.isConfigured).toBe(false);
    await expect(service.checkConnection()).resolves.toEqual({
      ok: false,
      rows: [],
      message: 'Supabase não configurado. Crie .env.local e rode `pnpm env:sync`.',
    });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});
