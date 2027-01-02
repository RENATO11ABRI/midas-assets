-- ============================================================================
-- 022 — Depois de o caixa fechar, só a Direcção acrescenta, altera ou elimina despesas desse dia e dessa unidade (AUD-05).
-- ESTADO: POR APLICAR na base oficial e no midas-staging. Ensaiada só na réplica. Não depende da 020 nem da 021.
-- Até aqui a regra só valia para pagamentos: um pedido directo da Secretaria ou do Financeiro mudava despesas de um dia fechado.
-- Não altera dados. Reverter: reverter/022_reverter.sql.
-- ============================================================================
begin;
create or replace function public.guarda_despesa_caixa() returns trigger language plpgsql security definer set search_path = public as $$
declare l jsonb; dia date;
begin
  if auth.uid() is null or public.e_direccao() then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.registos where id = new.id) then return new; end if;   -- reenvio: o que já existe passa pela regra da alteração
  elsif tg_op = 'UPDATE' then
    if new.dados is not distinct from old.dados then return new; end if;
  end if;
  for l in select x from unnest(array[case when tg_op <> 'INSERT' then old.dados end, case when tg_op <> 'DELETE' then new.dados end]) x
    where x->>'tipo' = 'despesa' order by left(coalesce(x->>'data',''), 10) loop
    begin dia := left(l->>'data', 10)::date; exception when others then dia := null; end;
    if dia is null then
      if tg_op = 'DELETE' then continue; end if;
      raise exception 'Data da despesa inválida.' using errcode = '22023'; end if;
    perform pg_advisory_xact_lock_shared(hashtext('midas-caixa'), hashtext(dia::text));     -- nunca ao mesmo tempo que o fecho desse dia
    if public.caixa_fechado(dia, l->>'unidade') then raise exception 'O caixa do dia % já está fechado. Só a Direcção mexe nas despesas desse dia.', dia using errcode = '42501'; end if;
  end loop;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists guarda_despesa_caixa on public.registos;
drop trigger if exists guarda_despesa_caixa_mudar on public.registos;
drop trigger if exists guarda_despesa_caixa_apagar on public.registos;
create trigger guarda_despesa_caixa before insert on public.registos for each row when (new.dados->>'tipo' = 'despesa') execute function public.guarda_despesa_caixa();
create trigger guarda_despesa_caixa_mudar before update on public.registos for each row when (old.dados->>'tipo' = 'despesa' or new.dados->>'tipo' = 'despesa') execute function public.guarda_despesa_caixa();
create trigger guarda_despesa_caixa_apagar before delete on public.registos for each row when (old.dados->>'tipo' = 'despesa') execute function public.guarda_despesa_caixa();
revoke all on function public.guarda_despesa_caixa() from public, anon, authenticated;
commit;
