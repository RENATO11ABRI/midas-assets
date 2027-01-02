-- Reverte a 022.
begin;
drop trigger if exists guarda_despesa_caixa on public.registos;
drop trigger if exists guarda_despesa_caixa_mudar on public.registos;
drop trigger if exists guarda_despesa_caixa_apagar on public.registos;
drop function if exists public.guarda_despesa_caixa();
commit;
