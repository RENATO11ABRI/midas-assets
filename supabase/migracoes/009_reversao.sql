-- 009_reversao — desfaz a 009 e repõe as funções e políticas da 006. Não apaga dados.
-- As duas colunas novas de perfis (bi_confirmado_em, tentativas_bi) ficam: são inofensivas.
drop trigger if exists valida_fecho on public.fechos; drop trigger if exists valida_registo on public.registos;
drop trigger if exists acerta_contador on public.pagamentos; drop trigger if exists acerta_contador on public.estudantes;
drop index if exists public.idx_fecho_unico; drop index if exists public.idx_indicacao_unica; drop index if exists public.registos_turma_idx;
drop policy if exists p_perfis_portal on public.perfis; drop policy if exists p_registos_read on public.registos; drop policy if exists p_registos_del on public.registos;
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
    if v is null or v <= 0 then raise exception 'Valor do pagamento tem de ser maior do que zero.'; end if;
    if coalesce((new.dados->>'anulado')::boolean, false) then raise exception 'Um pagamento não nasce anulado.'; end if;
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
create or replace function public.pode_escrever_registo(p_tipo text, p_dados jsonb)
returns boolean language sql stable security definer set search_path = public as $$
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
$$;
create policy p_registos_read on public.registos for select to authenticated using (
  case
    when dados->>'tipo' = 'acesso' then (select public.e_direccao())
    when dados->>'tipo' in ('despesa','devolucao','indicacao','stock_item','stock_mov','lote','saldo_inicial')
      then (select public.meu_perfil()) in ('admin','directora','financeiro')
           or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade()))
    else (select public.e_equipa())
  end);
create policy p_registos_del on public.registos for delete to authenticated
  using (dados->>'tipo' <> 'acesso' and public.pode_escrever_registo(dados->>'tipo', dados));

create or replace function public.portal_dados()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_id text; v_est jsonb; v_troca boolean;
begin
  select estudante_id, trocar_senha into v_id, v_troca from public.perfis where id = auth.uid() and ativo and perfil = 'estudante';
  if v_id is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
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
    ), '[]'::jsonb),
    'academico', (select dados->'settings'->'academico' from public.configuracoes where id = 1),
    'instituicao', (select dados->'settings'->>'instituicao' from public.configuracoes where id = 1)
  );
end $$;
drop function if exists public.portal_senha_trocada();
create or replace function public.portal_senha_trocada()
returns void language sql security definer set search_path = public as $$
  update public.perfis set trocar_senha = false where id = auth.uid() and perfil = 'estudante'
$$;
revoke all on function public.portal_senha_trocada() from public, anon;
grant execute on function public.portal_senha_trocada() to authenticated;

drop function if exists public.passar_modulo(text,text,jsonb,jsonb); drop function if exists public.portal_confirmar_bi(text); drop function if exists public.resumo_financeiro(text,text);
drop function if exists public.valida_fecho(); drop function if exists public.valida_registo(); drop function if exists public.acerta_contador(); drop function if exists public.caixa_fechado(text,text);
