-- 006 — A "5.ª alteração", numa só versão.
-- Junta 005_perfis_portal_financas.sql (perfis, portal, registos de finanças) e
-- 005_correccoes_auditoria.sql (auditoria de 1 Jan 2027). Substitui as duas.
-- ESTADO: APLICADA na base oficial a 1 Jan 2027, 16h18. Testada numa réplica isolada. Corre depois de 001 a 005.
-- Não apaga dados. Deve correr como uma só transacção.
--
-- Onde as duas versões se contradiziam, ficou:
--  * Secretaria sem unidade atribuída: não vê nada (a auditoria deixava ver tudo).
--  * Anular: a Secretaria anula com motivo na sua unidade e com o caixa aberto (decisões
--    da Direcção); com o caixa fechado, só a Direcção. Um pagamento não muda de outra forma.
--  * Apagar pagamentos: só linhas importadas, pela Direcção, para reverter um lote.
--  * Coordenador de Estágios e Estudante existem como perfis; o Estudante não lê tabelas.
--  * Conta nova: desactivada, salvo se criada no servidor com o perfil em app_metadata
--    (o utilizador não consegue escrever esse campo).

-- 1) PERFIS -------------------------------------------------------------------
alter table public.perfis drop constraint if exists perfis_perfil_check;
alter table public.perfis add constraint perfis_perfil_check
  check (perfil in ('admin','directora','secretaria','financeiro','coordenador','coordenador_estagios','professor','delegado','estudante'));
alter table public.perfis add column if not exists unidade text;
alter table public.perfis add column if not exists estudante_id text;
alter table public.perfis add column if not exists trocar_senha boolean not null default false;
create unique index if not exists perfis_estudante_unico on public.perfis (estudante_id) where estudante_id is not null;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_perfil text := new.raw_app_meta_data->>'perfil';
begin
  insert into public.perfis (id, nome, perfil, ativo, unidade, estudante_id, trocar_senha)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email),
          coalesce(v_perfil, 'secretaria'), v_perfil is not null,
          new.raw_app_meta_data->>'unidade', new.raw_app_meta_data->>'estudante_id',
          coalesce((new.raw_app_meta_data->>'trocar_senha')::boolean, false))
  on conflict (id) do nothing;
  return new;
end $$;

-- 2) QUEM É QUEM ----------------------------------------------------------------
create or replace function public.minha_unidade()
returns text language sql stable security definer set search_path = public as $$
  select nullif(unidade, '') from public.perfis where id = auth.uid() and ativo
$$;
create or replace function public.e_equipa()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_perfil() <> 'estudante', false)
$$;
create or replace function public.e_direccao()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_perfil() in ('admin','directora'), false)
$$;

-- 3) POLÍTICAS --------------------------------------------------------------------
-- Todas "to authenticated": quem não tem sessão recebe zero linhas sem executar função nenhuma.
-- "(select f())" faz a base avaliar a função uma vez por consulta e não por linha
-- (medido na auditoria com 5.000 estudantes: 29 s contra 3 s).
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('perfis','configuracoes','contadores','cursos','emolumentos','estudantes','pagamentos','fechos','estagios','leads','mensagens','lixo','auditoria','registos')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;

create policy p_perfis_self  on public.perfis for select to authenticated using (id = (select auth.uid()) or (select public.e_admin()));
create policy p_perfis_admin on public.perfis for all to authenticated using ((select public.e_admin())) with check ((select public.e_admin()));

create policy p_cfg_read    on public.configuracoes for select to authenticated using ((select public.e_equipa()));
create policy p_cont_sel    on public.contadores    for select to authenticated using ((select public.e_equipa()));
create policy p_cursos_read on public.cursos        for select to authenticated using ((select public.e_equipa()));
create policy p_emol_read   on public.emolumentos   for select to authenticated using ((select public.e_equipa()));
create policy p_cfg_write    on public.configuracoes for all to authenticated using ((select public.e_direccao())) with check ((select public.e_direccao()));
create policy p_cursos_write on public.cursos        for all to authenticated using ((select public.e_direccao())) with check ((select public.e_direccao()));
create policy p_emol_write   on public.emolumentos   for all to authenticated using ((select public.e_direccao())) with check ((select public.e_direccao()));

create policy p_leads on public.leads     for all to authenticated using ((select public.meu_perfil()) in ('admin','directora','secretaria')) with check ((select public.meu_perfil()) in ('admin','directora','secretaria'));
create policy p_msg   on public.mensagens for all to authenticated using ((select public.meu_perfil()) in ('admin','directora','secretaria')) with check ((select public.meu_perfil()) in ('admin','directora','secretaria'));
create policy p_lixo  on public.lixo      for all to authenticated using ((select public.e_direccao())) with check ((select public.e_direccao()));
create policy p_estagios_read  on public.estagios for select to authenticated using ((select public.meu_perfil()) in ('admin','directora','secretaria','coordenador','coordenador_estagios'));
create policy p_estagios_write on public.estagios for all to authenticated using ((select public.e_direccao())) with check ((select public.e_direccao()));
create policy p_fechos_read  on public.fechos for select to authenticated using ((select public.meu_perfil()) in ('admin','directora','secretaria','financeiro'));
create policy p_fechos_write on public.fechos for all to authenticated using ((select public.e_direccao())) with check ((select public.e_direccao()));
create policy p_aud_read on public.auditoria for select to authenticated using ((select public.e_admin()));  -- só o Director

create policy p_est_read on public.estudantes for select to authenticated using (
  (select public.meu_perfil()) in ('admin','directora','financeiro','coordenador','coordenador_estagios')
  or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
create policy p_est_ins on public.estudantes for insert to authenticated with check (
  (select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
create policy p_est_upd on public.estudantes for update to authenticated
  using ((select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())))
  with check ((select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
create policy p_est_del on public.estudantes for delete to authenticated using ((select public.e_direccao()));

create policy p_pag_read on public.pagamentos for select to authenticated using (
  (select public.meu_perfil()) in ('admin','directora','financeiro')
  or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
create policy p_pag_ins on public.pagamentos for insert to authenticated with check (
  (select public.meu_perfil()) in ('admin','directora','financeiro')
  or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
-- A Secretaria só actualiza para anular; quem garante é o gatilho valida_pagamento.
create policy p_pag_upd on public.pagamentos for update to authenticated
  using ((select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())))
  with check ((select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
create policy p_pag_del on public.pagamentos for delete to authenticated
  using ((select public.e_direccao()) and dados->>'importado' = 'true' and coalesce(dados->>'lote','') <> '');

-- 4) REGRAS DO DINHEIRO GARANTIDAS PELA BASE ------------------------------------------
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
drop trigger if exists valida_pagamento on public.pagamentos;
create trigger valida_pagamento before insert or update on public.pagamentos for each row execute function public.valida_pagamento();

-- A mesma mensalidade não se paga duas vezes, nem o mesmo clique entra duas vezes.
create unique index if not exists idx_pag_mensalidade_unica on public.pagamentos ((dados->>'estudanteId'), (dados->>'mesReferencia'))
  where coalesce(dados->>'mesReferencia', '') <> '' and dados->>'categoria' = 'Propina' and coalesce(dados->>'anulado', 'false') <> 'true';
create unique index if not exists idx_pag_operacao_unica on public.pagamentos ((dados->>'chaveOperacao')) where coalesce(dados->>'chaveOperacao', '') <> '';

-- Edição simultânea da ficha: grava só os campos alterados.
create or replace function public.fundir_estudante(p_id text, p_alteracoes jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare r jsonb;
begin
  update public.estudantes set dados = dados || p_alteracoes, atualizado_em = now() where id = p_id returning dados into r;
  if r is null then raise exception 'Sem permissão para alterar esta ficha.' using errcode = '42501'; end if;
  return r;
end $$;

-- 5) REGISTOS (estágios, turmas, finanças, acessos) ---------------------------------------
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
create policy p_registos_ins on public.registos for insert to authenticated with check (public.pode_escrever_registo(dados->>'tipo', dados));
create policy p_registos_upd on public.registos for update to authenticated
  using (dados->>'tipo' <> 'acesso' and public.pode_escrever_registo(dados->>'tipo', dados))
  with check (dados->>'tipo' <> 'acesso' and public.pode_escrever_registo(dados->>'tipo', dados));
create policy p_registos_del on public.registos for delete to authenticated
  using (dados->>'tipo' <> 'acesso' and public.pode_escrever_registo(dados->>'tipo', dados));

create or replace function public.lista_turma()
returns table (id text, matricula text, nome text, curso text, periodo text, unidade text, modulo text, turma text, estado text)
language sql stable security definer set search_path = public as $$
  select e.id, e.dados->>'matricula', e.dados->>'nome', e.dados->>'curso', e.dados->>'periodo',
         e.dados->>'unidade', e.dados->>'modulo', e.dados->>'turma', coalesce(e.dados->>'estado','ativo')
  from public.estudantes e
  where public.meu_perfil() in ('admin','directora','coordenador','coordenador_estagios','professor','delegado')
     or (public.meu_perfil() = 'secretaria' and e.dados->>'unidade' = public.minha_unidade())
$$;

-- 6) PORTAL DO ESTUDANTE ------------------------------------------------------
-- Devolve só a ficha de quem entrou: os seus pagamentos, as suas notas publicadas,
-- as suas presenças, o seu estágio e os avisos. Sem BI, sem dados de outros estudantes.
create or replace function public.portal_dados()
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
end $$;
revoke all on function public.portal_dados() from public, anon;
grant execute on function public.portal_dados() to authenticated;

-- Primeira activação: depois de escolher a sua senha, a marca de troca desaparece.
create or replace function public.portal_senha_trocada()
returns void language sql security definer set search_path = public as $$
  update public.perfis set trocar_senha = false where id = auth.uid() and perfil = 'estudante'
$$;
revoke all on function public.portal_senha_trocada() from public, anon;
grant execute on function public.portal_senha_trocada() to authenticated;

-- 7) QUEM PODE CHAMAR FUNÇÕES ---------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
revoke execute on function public.handle_new_user(), public.valida_pagamento(), public.fn_auditoria(), public.fn_guarda_confirmacao() from authenticated;
grant execute on function public.meu_perfil(), public.e_admin(), public.e_equipa(), public.e_direccao(), public.minha_unidade(), public.da_minha_unidade(text),
  public.pode_escrever_registo(text, jsonb), public.lista_turma(), public.proximo_contador(text), public.get_proximo_numero_recibo(),
  public.fundir_estudante(text, jsonb), public.portal_dados(), public.portal_senha_trocada() to authenticated;
