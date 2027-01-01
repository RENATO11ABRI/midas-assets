-- Volta às permissões de origem do Supabase.
begin;
grant truncate, references, trigger on all tables in schema public to anon, authenticated;
grant insert, update, delete on public.auditoria to anon, authenticated;
alter default privileges in schema public grant truncate, references, trigger on tables to anon, authenticated;
commit;
