-- Reverte a 012 e volta às regras da 006–011. Não apaga pagamentos, fechos nem registos.
-- ATENÇÃO: um fecho reaberto volta a contar como fechado nesse dia e unidade. O contador de tentativas do BI perde-se.
begin;
drop trigger if exists valida_registo on public.registos;
drop policy if exists p_fechos_ins on public.fechos;
drop policy if exists p_fechos_upd on public.fechos;
drop policy if exists p_fechos_del on public.fechos;
drop policy if exists p_registos_read on public.registos;
drop policy if exists p_registos_del on public.registos;
drop policy if exists p_perfis_portal on public.perfis;
drop index if exists public.idx_indicacao_unica;
drop index if exists public.registos_turma_idx;
CREATE OR REPLACE FUNCTION public.pode_escrever_registo(p_tipo text, p_dados jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(case
    when public.meu_perfil() in ('admin','directora') then true
    when p_tipo = 'acesso' then public.e_equipa()
    when p_tipo = 'presenca' and p_dados->>'contexto' = 'estagio' then public.meu_perfil() in ('coordenador','coordenador_estagios')
    when p_tipo = 'presenca' then public.meu_perfil() = 'delegado'
    when p_tipo = 'pratica'   then public.meu_perfil() in ('coordenador','coordenador_estagios')
    when p_tipo = 'nota'      then public.meu_perfil() = 'professor' and coalesce((p_dados->>'publicada')::boolean, false) = false
    when p_tipo = 'documento' then public.meu_perfil() = 'secretaria'
    when p_tipo in ('turma','disciplina','horario') then public.meu_perfil() in ('secretaria','coordenador')
    when p_tipo = 'despesa'   then public.meu_perfil() = 'financeiro'
                                or (public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = public.minha_unidade())
    when p_tipo in ('indicacao','stock_item','stock_mov','lote')
                              then public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = public.minha_unidade()
                                   and coalesce(p_dados->>'estado','') <> 'Pago'     -- só a Direcção paga bónus
    else false end, false)                                                           -- o resto: só a Direcção
$function$;
revoke execute on function public.pode_escrever_registo(text,jsonb) from public, anon, authenticated;
grant execute on function public.pode_escrever_registo(text,jsonb) to authenticated;
CREATE OR REPLACE FUNCTION public.portal_dados()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id text; v_est jsonb; v_troca boolean;
begin
  select estudante_id, trocar_senha into v_id, v_troca from public.perfis where id = auth.uid() and ativo and perfil = 'estudante';
  if v_id is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  -- Enquanto não confirmar o BI e escolher a sua senha, o estudante não recebe nenhum dado.
  if coalesce(v_troca, false) then return jsonb_build_object('trocarSenha', true); end if;
  select dados - 'bi' - 'observacoes' - 'encarregadoContacto' || jsonb_build_object('id', id) into v_est from public.estudantes where id = v_id;
  if v_est is null then raise exception 'Ficha não encontrada.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'estudante', v_est,
    'trocarSenha', coalesce(v_troca, false),
    'curso', (select dados from public.cursos where dados->>'nome' = v_est->>'curso' limit 1),
    'pagamentos', coalesce((select jsonb_agg(dados - 'contacto' - 'observacoes' || jsonb_build_object('id', id)) from public.pagamentos where dados->>'estudanteId' = v_id), '[]'::jsonb),
    'registos', coalesce((
      select jsonb_agg(case when r.dados->>'tipo' = 'escala' then r.dados || jsonb_build_object('id', r.id, 'estudantes', jsonb_build_array(v_id)) else r.dados || jsonb_build_object('id', r.id) end)
      from public.registos r
      where (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' in ('colocacao','presenca','documento','indicacao'))
         or (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' = 'nota' and coalesce((r.dados->>'publicada')::boolean, false))
         or (r.dados->>'tipo' in ('aviso','provas','hospital'))
         or (r.dados->>'tipo' = 'escala' and r.dados->'estudantes' ? v_id)
         or (r.dados->>'tipo' in ('pratica','turma','horario') and coalesce(r.dados->>'turma', r.dados->>'nome') = v_est->>'turma')
    ), '[]'::jsonb)
    -- Dívida anterior e devoluções do próprio: sem elas, a conta do portal não batia com a da Secretaria. Só o que a conta usa.
    || coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'tipo', r.dados->'tipo', 'estudanteId', v_id, 'valor', r.dados->'valor', 'data', r.dados->'data'))
      from public.registos r where r.dados->>'estudanteId' = v_id and r.dados->>'tipo' in ('saldo_inicial','devolucao')), '[]'::jsonb),
    'academico', (select dados->'settings'->'academico' from public.configuracoes where id = 1),
    'instituicao', (select dados->'settings'->>'instituicao' from public.configuracoes where id = 1)
  );
end $function$;
revoke execute on function public.portal_dados() from public, anon, authenticated;
grant execute on function public.portal_dados() to authenticated;
CREATE OR REPLACE FUNCTION public.valida_pagamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  -- Um fecho e um pagamento do mesmo dia nunca correm ao mesmo tempo (ver guarda_fecho).
  perform pg_advisory_xact_lock_shared(hashtext('midas-caixa'), hashtext(dia::text));
  fechado := public.caixa_fechado(dia, new.dados->>'unidade');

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
end $function$;
revoke execute on function public.valida_pagamento() from public, anon, authenticated;
revoke execute on function public.portal_activar(text) from public, anon, authenticated;
grant execute on function public.portal_activar(text) to authenticated;
CREATE OR REPLACE FUNCTION public.caixa_fechado(p_dia date, p_unidade text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.fechos
    where left(dados->>'data', 10) = p_dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos')
      and (coalesce(dados->>'unidade', 'Todas') in ('', 'Todas') or dados->>'unidade' = p_unidade))
$function$;
revoke execute on function public.caixa_fechado(date,text) from public, anon, authenticated;
CREATE OR REPLACE FUNCTION public.guarda_fecho()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare dia date; un text; geral boolean; n int; soma numeric; nome_autor text;
begin
  if auth.uid() is null then return new; end if;                              -- manutenção no servidor
  if tg_op = 'UPDATE' then
    if (new.dados - 'observacoes' - 'fechadoPor') is distinct from (old.dados - 'observacoes' - 'fechadoPor') then
      raise exception 'Um fecho guardado não se altera: a Direcção elimina-o e fecha de novo.'; end if;
    new.dados := new.dados || jsonb_build_object('fechadoPor', old.dados->'fechadoPor');
    return new;
  end if;
  if exists (select 1 from public.fechos where id = new.id) then return new; end if;  -- reenvio do mesmo fecho
  begin dia := left(new.dados->>'data', 10)::date; exception when others then dia := null; end;
  if dia is null or dia > (now() at time zone 'Africa/Luanda')::date then raise exception 'Data do fecho inválida ou no futuro.'; end if;
  if coalesce(new.dados->>'funcionario', 'Todos') not in ('', 'Todos') then return new; end if;  -- resumo de um funcionário: não fecha o dia
  un := coalesce(nullif(new.dados->>'unidade', ''), 'Todas'); geral := un = 'Todas';
  perform pg_advisory_xact_lock(hashtext('midas-caixa'), hashtext(dia::text));
  if exists (select 1 from public.fechos where left(dados->>'data', 10) = dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos')
      and (geral or coalesce(dados->>'unidade', 'Todas') in ('', 'Todas') or dados->>'unidade' = un)) then
    raise exception 'O caixa do dia % já tem fecho (%).', dia, un; end if;
  -- Importação de histórico e reposição de cópias: entram como estavam.
  if coalesce(new.dados->>'importacao', '') = 'true' or left(coalesce(new.dados->>'fechadoEm', ''), 10) < (now() at time zone 'Africa/Luanda')::date::text then
    if coalesce(new.dados->>'importacao', '') = 'true' or coalesce(new.dados->>'fechadoEm', '') <> '' then return new; end if;
  end if;
  select count(*) filter (where not coalesce((dados->>'anulado')::boolean, false) and coalesce((dados->>'confirmado')::boolean, true) = false),
         coalesce(sum((dados->>'valorPago')::numeric), 0)
    into n, soma from public.pagamentos
    where left(dados->>'data', 10) = dia::text and (geral or dados->>'unidade' = un);
  if n > 0 then raise exception 'Há % pagamento(s) deste dia por confirmar. Confirme ou anule antes do fecho.', n; end if;
  if (new.dados->>'totalGeral')::numeric is distinct from soma then
    raise exception 'O fecho não bate certo: o documento diz % Kz e a base tem % Kz. Actualize a página e feche de novo.', new.dados->>'totalGeral', soma; end if;
  select nome into nome_autor from public.perfis where id = auth.uid();
  new.dados := new.dados || jsonb_build_object('unidade', un, 'fechadoPor', nome_autor);
  return new;
end $function$;
revoke execute on function public.guarda_fecho() from public, anon, authenticated;
create policy p_fechos_write on public.fechos as permissive for all to authenticated using (( SELECT e_direccao() AS e_direccao)) with check (( SELECT e_direccao() AS e_direccao));
create policy p_registos_read on public.registos as permissive for select to authenticated using (
CASE
    WHEN ((dados ->> 'tipo'::text) = 'acesso'::text) THEN ( SELECT e_direccao() AS e_direccao)
    WHEN ((dados ->> 'tipo'::text) = ANY (ARRAY['despesa'::text, 'devolucao'::text, 'indicacao'::text, 'stock_item'::text, 'stock_mov'::text, 'lote'::text, 'saldo_inicial'::text])) THEN ((( SELECT meu_perfil() AS meu_perfil) = ANY (ARRAY['admin'::text, 'directora'::text, 'financeiro'::text])) OR ((( SELECT meu_perfil() AS meu_perfil) = 'secretaria'::text) AND ((dados ->> 'unidade'::text) = ( SELECT minha_unidade() AS minha_unidade))))
    ELSE ( SELECT e_equipa() AS e_equipa)
END);
create policy p_registos_del on public.registos as permissive for delete to authenticated using ((((dados ->> 'tipo'::text) <> 'acesso'::text) AND pode_escrever_registo((dados ->> 'tipo'::text), dados)));
drop function if exists public.resumo_financeiro(text,text);
drop function if exists public.valida_registo();
drop function if exists public.passar_modulo(text,text,jsonb,jsonb);
drop function if exists public.portal_confirmar_bi(text);
drop function if exists public.acesso_turma(date,text);
drop function if exists public.pratica_livre(text,date);
alter table public.perfis drop column if exists tentativas_bi;
commit;
