-- Reverte a 008. Não apaga os preços guardados em registos.
begin;
drop trigger if exists guarda_preco on public.registos;
drop function if exists public.fn_guarda_preco();
drop function if exists public.portal_precos();
drop index if exists public.registos_preco_unico;
drop policy if exists p_registos_preco on public.registos;
drop policy if exists p_registos_preco_escrita on public.registos;
commit;
