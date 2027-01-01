-- Reverte a 009 e volta ao fecho da 006 (por dia, para todas as unidades). Não apaga fechos.
-- ATENÇÃO: depois disto, um fecho feito só para uma unidade passa a fechar o dia em todas.
begin;
drop trigger if exists guarda_fecho on public.fechos;
drop function if exists public.guarda_fecho();
create or replace function public.valida_pagamento()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v numeric; dia date; dir boolean; fechado boolean; anula boolean; nome_autor text;
  chaves_anulacao text[] := array['anulado','motivoAnulacao','anuladoPor','anuladoEm','valorOriginal','valorPago','itens'];
begin
  if auth.uid() is null then return new; end if;              -- manutenção no servidor
  dir := public.e_direccao();
  begin
    v := (new.dados->>'valorPago')::numeric;
    dia := left(new.dados->>'data', 10)::date;
  exception when others then raise exception 'Valor ou data do pagamento inválidos.'; end;
  if dia is null or dia > (now() at time zone 'Africa/Luanda')::date then raise exception 'Data do pagamento inválida ou no futuro.'; end if;
  fechado := exists (select 1 from public.fechos where left(dados->>'data', 10) = dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos'));

  if tg_op = 'INSERT' then
    if exists (select 1 from public.pagamentos where id = new.id) then return new; end if;  -- reenvio do mesmo registo
    if coalesce((new.dados->>'anulado')::boolean, false) then
      -- Só a Direcção, ao repor uma cópia: o recibo anulado volta completo, para a numeração não ficar com buracos.
      if not dir then raise exception 'Um pagamento não nasce anulado.'; end if;
      if v is distinct from 0 or coalesce((new.dados->>'valorOriginal')::numeric, 0) <= 0 or length(trim(coalesce(new.dados->>'motivoAnulacao', ''))) < 5 then
        raise exception 'Um pagamento anulado só se repõe completo: valor 0, valor original e motivo.'; end if;
    elsif v is null or v <= 0 then raise exception 'Valor do pagamento tem de ser maior do que zero.'; end if;
    if not exists (select 1 from public.estudantes where id = new.dados->>'estudanteId') then raise exception 'Estudante inexistente.'; end if;
    if not dir then  -- só a Direcção confirma e importa
      new.dados := (new.dados - 'confirmadoPor' - 'confirmadoEm' - 'importado' - 'lote') || '{"confirmado": false}'::jsonb;
    end if;
    if fechado and coalesce(new.dados->>'importado', '') <> 'true' then raise exception 'O caixa do dia % já está fechado.', dia; end if;
    return new;
  end if;

  -- UPDATE
  if coalesce((old.dados->>'anulado')::boolean, false) then raise exception 'Um pagamento anulado não se altera nem volta a valer.'; end if;
  if new.id is distinct from old.id or new.dados->>'recibo' is distinct from old.dados->>'recibo' or new.dados->>'estudanteId' is distinct from old.dados->>'estudanteId'
     or left(new.dados->>'data', 10) is distinct from left(old.dados->>'data', 10) or new.dados->>'unidade' is distinct from old.dados->>'unidade'
     or new.dados->>'importado' is distinct from old.dados->>'importado' or new.dados->>'lote' is distinct from old.dados->>'lote' then
    raise exception 'Um pagamento registado não se altera: anula-se com motivo e regista-se outro.';
  end if;
  anula := coalesce((new.dados->>'anulado')::boolean, false);
  if anula then
    if length(trim(coalesce(new.dados->>'motivoAnulacao', ''))) < 5 then raise exception 'A anulação exige motivo.'; end if;
    if v is distinct from 0 or (new.dados->>'valorOriginal')::numeric is distinct from (old.dados->>'valorPago')::numeric then
      raise exception 'A anulação tem de guardar o valor original.'; end if;
    if fechado and not dir then raise exception 'O caixa desse dia já está fechado. Só a Direcção pode anular.'; end if;
    if not dir and (new.dados - chaves_anulacao) is distinct from (old.dados - chaves_anulacao) then
      raise exception 'Ao anular não se alteram outros dados do pagamento.'; end if;
    select nome into nome_autor from public.perfis where id = auth.uid();
    new.dados := new.dados || jsonb_build_object('anuladoPor', nome_autor);
  else
    if not dir then raise exception 'Só a Direcção altera pagamentos.'; end if;
    if new.dados->>'valorPago' is distinct from old.dados->>'valorPago' or new.dados->'itens' is distinct from old.dados->'itens' then
      raise exception 'Um pagamento registado não se altera: anula-se com motivo e regista-se outro.'; end if;
  end if;
  return new;
end $$;
drop function if exists public.caixa_fechado(date, text);
drop policy if exists p_fechos_read on public.fechos;
create policy p_fechos_read  on public.fechos for select to authenticated using ((select public.meu_perfil()) in ('admin','directora','secretaria','financeiro'));
commit;
