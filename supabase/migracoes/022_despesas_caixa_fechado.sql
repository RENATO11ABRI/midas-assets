-- ============================================================================
-- 022 — Depois de o caixa fechar, só a Direcção acrescenta, altera ou elimina despesas desse dia e dessa unidade (AUD-05).
-- ESTADO: POR APLICAR na base oficial e no midas-staging. Ensaiada só na réplica. Não depende da 020 nem da 021.
-- Até aqui a regra só valia para pagamentos: um pedido directo da Secretaria ou do Financeiro mudava despesas de um dia fechado.
-- Também por pedido directo, fora da Direcção:
--   indicação: o bónus é o valor oficial e não muda depois; o mesmo indicado não entra duas vezes;
--   stock: um movimento feito não se altera nem elimina, uma saída não passa do que existe, e um artigo com movimentos não se elimina.
-- São as regras que os ecrãs já mostram (js/financas-app.js); só a do indicado repetido é nova.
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
    begin dia := case when l->>'data' ~ '^\d{4}-\d{2}-\d{2}([T ]|$)' then left(l->>'data', 10)::date end; exception when others then dia := null; end;
    if dia is null then
      if tg_op = 'DELETE' then continue; end if;
      raise exception 'Data da despesa inválida: use AAAA-MM-DD.' using errcode = '22023'; end if;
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

create or replace function public.guarda_indicacao_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare t text := case when tg_op = 'INSERT' then new.dados->>'tipo' else old.dados->>'tipo' end; oficial numeric; saldo numeric; q numeric; item jsonb;
begin
  if auth.uid() is null or public.e_direccao() then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.registos where id = new.id) then return new; end if;
  elsif tg_op = 'UPDATE' then
    if new.dados is not distinct from old.dados then return new; end if;
    if new.dados->>'tipo' is distinct from old.dados->>'tipo' then raise exception 'O tipo de um registo não muda.' using errcode = '42501'; end if;
  end if;
  if t = 'stock_item' then                                                                 -- só ao eliminar
    if exists (select 1 from public.registos where dados->>'tipo' = 'stock_mov' and dados->>'itemId' = old.id) then raise exception 'Este artigo tem movimentos de stock. Só a Direcção o pode eliminar.' using errcode = '42501'; end if;
    return old;
  elsif t = 'stock_mov' then
    if tg_op <> 'INSERT' then raise exception 'Um movimento de stock não se altera nem elimina. Registe o movimento contrário.' using errcode = '42501'; end if;
    if jsonb_typeof(new.dados->'quantidade') is distinct from 'number' or not (new.dados->>'quantidade')::numeric > 0 then raise exception 'A quantidade tem de ser maior que zero.' using errcode = '22023'; end if;
    if coalesce(new.dados->>'sentido', '') not in ('Entrada', 'Saída') then raise exception 'Escolha entrada ou saída.' using errcode = '22023'; end if;
    perform pg_advisory_xact_lock(hashtext('midas-stock'), hashtext(new.dados->>'itemId'));  -- duas saídas ao mesmo tempo: a segunda espera
    select dados into item from public.registos where id = new.dados->>'itemId' and dados->>'tipo' = 'stock_item';
    if item is null or not coalesce(item->>'unidade' = any (public.nomes_unidade(new.dados->>'unidade')), false) then raise exception 'Este artigo não é do stock desta unidade.' using errcode = '42501'; end if;
    if new.dados->>'sentido' = 'Saída' then
      q := (new.dados->>'quantidade')::numeric;
      select coalesce(sum(case when dados->>'sentido' = 'Saída' then -1 else 1 end * public.aa_num(dados->>'quantidade')::numeric), 0) into saldo from public.registos where dados->>'tipo' = 'stock_mov' and dados->>'itemId' = new.dados->>'itemId';
      if q > saldo then raise exception 'Não há stock suficiente para esta saída. Existem %.', saldo using errcode = '22023'; end if;
    end if;
    return new;
  end if;
  -- Indicação
  if tg_op = 'UPDATE' and new.dados->'valorBonus' is not distinct from old.dados->'valorBonus' then null;
  else
    oficial := coalesce(nullif((select public.aa_num(dados->'settings'->'academico'->>'bonusIndicacao') from public.configuracoes where id = 1), 0), 10000);
    if tg_op = 'UPDATE' or new.dados->'valorBonus' is distinct from to_jsonb(oficial) then raise exception 'O bónus é de % Kz. Só a Direcção o pode mudar.', public.aa_kz(oficial::double precision) using errcode = '42501'; end if;
  end if;
  if public.aa_norm(new.dados->>'indicado') !~ '[a-z]' then raise exception 'Escreva o nome de quem foi indicado.' using errcode = '22023'; end if;
  if tg_op = 'INSERT' or public.aa_norm(new.dados->>'indicado') is distinct from public.aa_norm(old.dados->>'indicado') then
    perform pg_advisory_xact_lock(hashtext('midas-indicacao'), hashtext(regexp_replace(trim(public.aa_norm(new.dados->>'indicado')), '\s+', ' ', 'g')));
    if exists (select 1 from public.registos where dados->>'tipo' = 'indicacao' and id <> new.id and regexp_replace(trim(public.aa_norm(dados->>'indicado')), '\s+', ' ', 'g') = regexp_replace(trim(public.aa_norm(new.dados->>'indicado')), '\s+', ' ', 'g')) then
      raise exception 'Já existe uma indicação de «%». Se for outra pessoa com o mesmo nome, peça à Direcção.', left(trim(new.dados->>'indicado'), 60) using errcode = '23505'; end if;
  end if;
  return new;
end $$;
drop trigger if exists guarda_indicacao_stock on public.registos;
drop trigger if exists guarda_indicacao_stock_mudar on public.registos;
drop trigger if exists guarda_indicacao_stock_apagar on public.registos;
create trigger guarda_indicacao_stock before insert on public.registos for each row when (new.dados->>'tipo' in ('indicacao','stock_mov')) execute function public.guarda_indicacao_stock();
create trigger guarda_indicacao_stock_mudar before update on public.registos for each row when (old.dados->>'tipo' in ('indicacao','stock_mov')) execute function public.guarda_indicacao_stock();
create trigger guarda_indicacao_stock_apagar before delete on public.registos for each row when (old.dados->>'tipo' in ('stock_item','stock_mov')) execute function public.guarda_indicacao_stock();
revoke all on function public.guarda_indicacao_stock() from public, anon, authenticated;
revoke all on function public.guarda_despesa_caixa() from public, anon, authenticated;
commit;
