-- Linha única de verificação de conexão (tabela temporária todos).
insert into public.todos (title)
select 'Conexão Supabase funcionando'
where not exists (select 1 from public.todos);
