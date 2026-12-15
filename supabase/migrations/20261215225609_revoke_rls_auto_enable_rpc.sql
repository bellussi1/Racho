-- A função padrão do Supabase rls_auto_enable() é um event trigger SECURITY DEFINER.
-- O trigger pode continuar ativo (executa como postgres), mas a função não deve ser
-- chamável via RPC por PUBLIC/anon/authenticated.
do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'rls_auto_enable'
  ) then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end
$$;
