-- Texto corrido na base oficial escola-gestao. Gerado a partir dos ficheiros indicados; não editar.
-- Autorizado pelo Director a 1 Jan 2027: 006 a 009 às 15h06, preços às 15h21, depois da 1.ª cópia externa
-- (feita e reposta às 16h11, midas-copias, execução 53156741376). Uma só transacção: ou entra tudo, ou nada.
begin;
do $$ begin
  if to_regprocedure('public.fn_guarda_preco()') is not null then raise exception 'As alterações 006 a 009 já estão aplicadas.'; end if;
  if exists (select 1 from public.estudantes) or exists (select 1 from public.pagamentos) then raise exception 'A base já tem dados: parar e rever.'; end if;
end $$;
select copias.criar('manual');

-- >>> supabase/migracoes/006_seguranca_perfis_financas.sql
-- 006 — A "5.ª alteração", numa só versão.
-- Junta 005_perfis_portal_financas.sql (perfis, portal, registos de finanças) e
-- 005_correccoes_auditoria.sql (auditoria de 1 Jan 2027). Substitui as duas.
-- ESTADO: POR APLICAR. Testada numa réplica isolada. Corre depois de 001 a 005.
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

-- >>> supabase/migracoes/007_fase5_operacao.sql
-- 007 — Operação (Fase 5): comprovativos em ficheiro, reimpressão numerada,
-- transferências entre unidades, resumo semanal e activação do estudante.
-- ESTADO: POR APLICAR na base oficial. Aplicada e testada só na base de testes local.
-- Cria objectos novos e refaz portal_senha_trocada (passa a exigir o BI confirmado). Não altera políticas existentes. Aplica-se depois da
-- alteração de perfis e portal (usa perfis.estudante_id e perfis.trocar_senha).

-- 1) COMPROVATIVOS -----------------------------------------------------------
-- Pasta privada. Caminho: <id do pagamento>/<ficheiro>. Quem vê o pagamento vê o comprovativo:
-- a consulta a pagamentos corre com as permissões de quem pede.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovativos', 'comprovativos', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists comprovativos_ler on storage.objects;
create policy comprovativos_ler on storage.objects for select to authenticated
  using (bucket_id = 'comprovativos' and exists (select 1 from public.pagamentos p where p.id = (storage.foldername(name))[1]));
drop policy if exists comprovativos_juntar on storage.objects;
create policy comprovativos_juntar on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovativos' and public.meu_perfil() in ('admin','directora','secretaria','financeiro')
    and exists (select 1 from public.pagamentos p where p.id = (storage.foldername(name))[1]));
-- Sem políticas de alteração nem de eliminação: um comprovativo junto não se troca nem se apaga.

-- 2) IMPRESSÕES ----------------------------------------------------------------
create table if not exists public.impressoes (
  id bigint generated always as identity primary key,
  pagamento_id text not null,
  documento text not null check (documento in ('talao','recibo','anulado')),
  numero int not null,
  quem uuid default auth.uid(),
  quem_nome text not null default '',
  quando timestamptz not null default now(),
  unique (pagamento_id, documento, numero)
);
alter table public.impressoes enable row level security;
revoke all on public.impressoes from anon, authenticated;
grant select on public.impressoes to authenticated;
drop policy if exists p_imp_ler on public.impressoes;
create policy p_imp_ler on public.impressoes for select to authenticated
  using (exists (select 1 from public.pagamentos p where p.id = pagamento_id));

-- Conta a impressão e devolve o número: 1 = original, 2 = reimpressão n.º 1, e assim por diante.
create or replace function public.registar_impressao(p_pagamento text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb; v_doc text; v_n int; v_nome text;
begin
  if coalesce(public.meu_perfil(), '') not in ('admin','directora','secretaria','financeiro') then
    raise exception 'Sem permissão para imprimir recibos.' using errcode = '42501';
  end if;
  select dados into v from public.pagamentos where id = p_pagamento for update; -- uma impressão de cada vez
  if v is null or not public.da_minha_unidade(v->>'unidade') then
    raise exception 'Pagamento não encontrado.' using errcode = '42501';
  end if;
  v_doc := case when coalesce((v->>'anulado')::boolean, false) then 'anulado'
                when coalesce((v->>'confirmado')::boolean, true) then 'recibo' else 'talao' end;
  select nome into v_nome from public.perfis where id = auth.uid();
  select coalesce(max(numero), 0) + 1 into v_n from public.impressoes where pagamento_id = p_pagamento and documento = v_doc;
  insert into public.impressoes (pagamento_id, documento, numero, quem_nome) values (p_pagamento, v_doc, v_n, coalesce(v_nome, ''));
  return jsonb_build_object('documento', v_doc, 'numero', v_n, 'quem', coalesce(v_nome, ''), 'quando', now());
end $$;
revoke all on function public.registar_impressao(text) from public, anon;
grant execute on function public.registar_impressao(text) to authenticated;

-- 3) TRANSFERÊNCIAS ENTRE UNIDADES ---------------------------------------------
-- A Secretaria de origem pede; a de destino aceita ou recusa. A Direcção pode fazer as duas coisas.
-- Os pagamentos antigos ficam na unidade onde o dinheiro entrou.
create table if not exists public.transferencias (
  id bigint generated always as identity primary key,
  estudante_id text not null references public.estudantes(id) on delete cascade,
  matricula text, nome text, curso text, turma_origem text,
  origem text not null, destino text not null check (destino <> origem),
  motivo text not null check (length(trim(motivo)) >= 5),
  estado text not null default 'Pedida' check (estado in ('Pedida','Aceite','Recusada')),
  pedida_por text not null default '', pedida_em timestamptz not null default now(),
  decidida_por text, decidida_em timestamptz, nota text
);
create unique index if not exists transferencias_uma_pedida on public.transferencias (estudante_id) where estado = 'Pedida';
alter table public.transferencias enable row level security;
revoke all on public.transferencias from anon, authenticated;
grant select on public.transferencias to authenticated;
drop policy if exists p_transf_ler on public.transferencias;
create policy p_transf_ler on public.transferencias for select to authenticated
  using (public.meu_perfil() in ('admin','directora') or (public.meu_perfil() = 'secretaria' and public.minha_unidade() in (origem, destino)));

create or replace function public.pedir_transferencia(p_estudante text, p_destino text, p_motivo text)
returns bigint language plpgsql security definer set search_path = public as $$
declare e jsonb; v_id bigint; v_nome text;
begin
  select dados into e from public.estudantes where id = p_estudante;
  if e is null or coalesce(public.meu_perfil(), '') not in ('admin','directora','secretaria') or not public.da_minha_unidade(e->>'unidade') then
    raise exception 'Estudante não encontrado na sua unidade.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.configuracoes where id = 1 and dados->'unidades' ? p_destino) then
    raise exception 'Unidade de destino desconhecida.' using errcode = '22023';
  end if;
  if p_destino = e->>'unidade' then raise exception 'O estudante já está nessa unidade.' using errcode = '22023'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escreva o motivo da transferência.' using errcode = '22023'; end if;
  select nome into v_nome from public.perfis where id = auth.uid();
  insert into public.transferencias (estudante_id, matricula, nome, curso, turma_origem, origem, destino, motivo, pedida_por)
  values (p_estudante, e->>'matricula', e->>'nome', e->>'curso', e->>'turma', e->>'unidade', p_destino, trim(p_motivo), coalesce(v_nome, ''))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Este estudante já tem uma transferência por decidir.' using errcode = '23505';
end $$;

create or replace function public.decidir_transferencia(p_id bigint, p_aceitar boolean, p_nota text default '')
returns void language plpgsql security definer set search_path = public as $$
declare t public.transferencias; v_nome text;
begin
  select * into t from public.transferencias where id = p_id for update;
  if t.id is null or not (coalesce(public.meu_perfil(), '') in ('admin','directora')
      or (public.meu_perfil() = 'secretaria' and public.minha_unidade() = t.destino)) then
    raise exception 'Só a unidade de destino ou a Direcção decidem esta transferência.' using errcode = '42501';
  end if;
  if t.estado <> 'Pedida' then raise exception 'Esta transferência já foi decidida.' using errcode = '22023'; end if;
  if not p_aceitar and length(trim(coalesce(p_nota, ''))) < 5 then raise exception 'Escreva o motivo da recusa.' using errcode = '22023'; end if;
  select nome into v_nome from public.perfis where id = auth.uid();
  if p_aceitar then
    update public.estudantes set atualizado_em = now(),
      dados = dados || jsonb_build_object('unidade', t.destino, 'turma', '', 'delegado', false, 'transferidoDe', t.origem, 'transferidoEm', to_char(now() at time zone 'Africa/Luanda', 'YYYY-MM-DD'))
      where id = t.estudante_id and dados->>'unidade' = t.origem;
    if not found then raise exception 'O estudante já não está na unidade de origem.' using errcode = '22023'; end if;
  end if;
  update public.transferencias set estado = case when p_aceitar then 'Aceite' else 'Recusada' end,
    decidida_por = coalesce(v_nome, ''), decidida_em = now(), nota = trim(coalesce(p_nota, '')) where id = p_id;
end $$;
revoke all on function public.pedir_transferencia(text, text, text) from public, anon;
revoke all on function public.decidir_transferencia(bigint, boolean, text) from public, anon;
grant execute on function public.pedir_transferencia(text, text, text), public.decidir_transferencia(bigint, boolean, text) to authenticated;

-- Um estudante transferido traz a conta atrás: a Secretaria de destino lê (não altera) os pagamentos
-- feitos na unidade antiga. Sem isto, o sistema mostrava-lhe uma dívida que não existe.
-- A lista de estudantes da unidade calcula-se uma vez por consulta (e não por linha), e passa pelas
-- permissões da própria tabela de estudantes.
drop policy if exists p_pag_read_transferido on public.pagamentos;
create policy p_pag_read_transferido on public.pagamentos for select to authenticated
  using ((select public.meu_perfil()) = 'secretaria' and dados->>'estudanteId' in (
    select e.id from public.estudantes e where e.dados->>'unidade' = (select public.minha_unidade())));

-- 4) RESUMO SEMANAL ---------------------------------------------------------------
-- Um por semana, guardado como ficou. Só a Direcção cria e lê; ninguém altera.
create table if not exists public.resumos_semanais (
  semana date primary key check (extract(isodow from semana) = 1),
  dados jsonb not null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
alter table public.resumos_semanais enable row level security;
revoke all on public.resumos_semanais from anon, authenticated;
grant select, insert on public.resumos_semanais to authenticated;
drop policy if exists p_res_ler on public.resumos_semanais;
create policy p_res_ler on public.resumos_semanais for select to authenticated using (public.meu_perfil() in ('admin','directora'));
drop policy if exists p_res_criar on public.resumos_semanais;
create policy p_res_criar on public.resumos_semanais for insert to authenticated with check (public.meu_perfil() in ('admin','directora'));

-- 5) PRIMEIRA ENTRADA DO ESTUDANTE: confirma o BI ------------------------------------
alter table public.perfis add column if not exists bi_confirmado_em timestamptz;
create or replace function public.portal_activar(p_bi text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_bi text; v_dado text := upper(regexp_replace(coalesce(p_bi, ''), '[^0-9A-Za-z]', '', 'g'));
begin
  select upper(regexp_replace(coalesce(e.dados->>'bi', ''), '[^0-9A-Za-z]', '', 'g')) into v_bi
    from public.perfis p join public.estudantes e on e.id = p.estudante_id
    where p.id = auth.uid() and p.ativo and p.perfil = 'estudante';
  if v_bi is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  if v_bi = '' or v_bi <> v_dado then return false; end if;
  update public.perfis set bi_confirmado_em = now() where id = auth.uid();
  return true;
end $$;
-- Sem o BI confirmado há menos de 30 minutos, a conta não fica activada, mesmo por chamada directa.
create or replace function public.portal_senha_trocada()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.perfis set trocar_senha = false, bi_confirmado_em = null
    where id = auth.uid() and perfil = 'estudante' and ativo and bi_confirmado_em > now() - interval '30 minutes';
  if not found then raise exception 'Confirme primeiro o número do BI.' using errcode = '42501'; end if;
end $$;
revoke all on function public.portal_activar(text) from public, anon;
grant execute on function public.portal_activar(text) to authenticated;

-- >>> supabase/migracoes/008_tabela_de_precos.sql
-- 008 — Tabela de preços: mensalidade e restantes artigos, bolsas, descontos e isenções (registos do tipo 'preco').
-- ESTADO: POR APLICAR. Corre depois da 006 (usa perfis.estudante_id e pode_escrever_registo).
-- Não apaga nem altera dados. Não redefine funções de outras migrações.
-- Escrita: pode_escrever_registo já reserva à Direcção os tipos que não nomeia; 'preco' é um deles.
-- Reverter: ver o fim do ficheiro.

-- Valores só para quem lida com dinheiro: restringe a leitura, seja qual for a política geral de registos.
drop policy if exists p_registos_preco on public.registos;
create policy p_registos_preco on public.registos as restrictive for select
  using (dados->>'tipo' is distinct from 'preco' or (select public.meu_perfil()) in ('admin','directora','financeiro','secretaria'));
drop policy if exists p_registos_preco_escrita on public.registos;
create policy p_registos_preco_escrita on public.registos as restrictive for insert
  with check (dados->>'tipo' is distinct from 'preco' or (select public.meu_perfil()) in ('admin','directora'));

-- A base garante: valores válidos, autor e hora verdadeiros, e que um preço confirmado não muda nem desaparece.
create or replace function public.fn_guarda_preco() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  agora timestamp := now() at time zone 'Africa/Luanda';
  quem text;
  nucleo text[] := array['tipo','artigo','cursoId','modulo','geracao','unidade','estudanteId','valor','vigenteDe','vigenteAte','motivo','desconto','natureza'];
  mensal boolean; desconto numeric;
  k text;
begin
  if tg_op = 'DELETE' then
    if old.dados->>'tipo' = 'preco' and old.dados->>'estado' = 'Confirmado' then
      raise exception 'Um preço confirmado não se apaga: revoga-se.' using errcode = '42501'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and (old.dados->>'tipo' = 'preco') is distinct from (new.dados->>'tipo' = 'preco') then
    raise exception 'O tipo de um registo de preço não muda.' using errcode = '22023'; end if;
  if new.dados->>'tipo' is distinct from 'preco' then return new; end if;
  select nome into quem from public.perfis where id = auth.uid();

  mensal := coalesce(nullif(new.dados->>'artigo',''), 'Mensalidade') = 'Mensalidade';
  if mensal and coalesce(new.dados->>'cursoId','') = '' then raise exception 'Preço sem curso.' using errcode = '22023'; end if;
  if new.dados ? 'desconto' then
    if jsonb_typeof(new.dados->'desconto') is distinct from 'number' then raise exception 'Desconto inválido.' using errcode = '22023'; end if;
    desconto := (new.dados->>'desconto')::numeric;
    if desconto <= 0 or desconto > 100 or coalesce(new.dados->>'estudanteId','') = '' or new.dados ? 'valor' then
      raise exception 'Desconto inválido: entre 1 e 100%%, só para um estudante e sem valor ao lado.' using errcode = '22023'; end if;
  elsif jsonb_typeof(new.dados->'valor') is distinct from 'number' or (new.dados->>'valor')::numeric < 0
     or ((new.dados->>'valor')::numeric = 0 and coalesce(new.dados->>'estudanteId','') = '') then
    raise exception 'Valor de preço inválido.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'vigenteDe','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Preço sem data de entrada em vigor.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'estudanteId','') <> '' and length(trim(coalesce(new.dados->>'motivo',''))) < 5 then
    raise exception 'Uma excepção exige motivo.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'estado','') not in ('Por confirmar','Confirmado') then raise exception 'Estado de preço desconhecido.' using errcode = '22023'; end if;

  if tg_op = 'INSERT' and exists (select 1 from public.registos where id = new.id) then return new; end if; -- é uma actualização (upsert)

  if tg_op = 'UPDATE' and old.dados->>'estado' = 'Confirmado' then
    foreach k in array nucleo loop
      if new.dados->k is distinct from old.dados->k then
        raise exception 'Um preço confirmado não se altera: revoga-se e cria-se outro.' using errcode = '42501'; end if;
    end loop;
    if new.dados->>'estado' <> 'Confirmado' then raise exception 'Um preço confirmado não volta atrás: revoga-se.' using errcode = '42501'; end if;
    new.dados := new.dados || jsonb_build_object('confirmadoPor', old.dados->'confirmadoPor', 'confirmadoEm', old.dados->'confirmadoEm');
    if old.dados ? 'revogadoEm' then
      new.dados := new.dados || jsonb_build_object('revogadoEm', old.dados->'revogadoEm', 'revogadoDesde', old.dados->'revogadoDesde', 'revogadoPor', old.dados->'revogadoPor', 'motivoRevogacao', old.dados->'motivoRevogacao');
    elsif new.dados ? 'revogadoEm' then
      if coalesce(new.dados->>'revogadoDesde','') !~ '^\d{4}-\d{2}-\d{2}$' or (new.dados->>'revogadoDesde')::date < agora::date then
        raise exception 'A revogação só vale de hoje em diante.' using errcode = '22023'; end if;
      if length(trim(coalesce(new.dados->>'motivoRevogacao',''))) < 5 then raise exception 'A revogação exige motivo.' using errcode = '22023'; end if;
      new.dados := new.dados || jsonb_build_object('revogadoEm', to_char(agora,'YYYY-MM-DD"T"HH24:MI:SS'), 'revogadoPor', coalesce(quem, new.dados->>'revogadoPor'));
    end if;
  else
    new.dados := new.dados - 'revogadoEm' - 'revogadoDesde' - 'revogadoPor' - 'motivoRevogacao' - 'confirmadoEm' - 'confirmadoPor';
    if new.dados->>'estado' = 'Confirmado' then
      new.dados := new.dados || jsonb_build_object('confirmadoEm', to_char(agora,'YYYY-MM-DD"T"HH24:MI:SS'), 'confirmadoPor', coalesce(quem, 'Manutenção'));
    end if;
  end if;
  return new;
end $$;
revoke all on function public.fn_guarda_preco() from public, anon, authenticated;
drop trigger if exists guarda_preco on public.registos;
create trigger guarda_preco before insert or update or delete on public.registos for each row execute function public.fn_guarda_preco();

-- Dois preços para o mesmo caso e a mesma data não podem coexistir.
create unique index if not exists registos_preco_unico on public.registos (
  coalesce(nullif(dados->>'artigo',''),'Mensalidade'), coalesce(dados->>'cursoId',''), coalesce(dados->>'estudanteId',''), coalesce(dados->>'modulo',''), lower(coalesce(dados->>'geracao','')), coalesce(dados->>'unidade',''), (dados->>'vigenteDe'))
  where dados->>'tipo' = 'preco' and not (dados ? 'revogadoEm');

-- Portal: o estudante recebe só os preços confirmados do seu curso e as suas próprias excepções, sem motivos nem nomes.
create or replace function public.portal_precos() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_id text; v_curso text;
begin
  select estudante_id into v_id from public.perfis where id = auth.uid() and ativo and perfil = 'estudante';
  if v_id is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  select c.id into v_curso from public.estudantes e join public.cursos c on c.dados->>'nome' = e.dados->>'curso' where e.id = v_id limit 1;
  return coalesce((select jsonb_agg(r.dados - 'motivo' - 'motivoRevogacao' - 'criadoPor' - 'alteradoPor' - 'confirmadoPor' - 'revogadoPor' || jsonb_build_object('id', r.id))
    from public.registos r where r.dados->>'tipo' = 'preco' and r.dados->>'estado' = 'Confirmado' and (r.dados->>'cursoId' = v_curso or coalesce(r.dados->>'cursoId','') = '')
      and coalesce(r.dados->>'estudanteId','') in ('', v_id)), '[]'::jsonb);
end $$;
revoke all on function public.portal_precos() from public, anon;
grant execute on function public.portal_precos() to authenticated;

-- Reversão: reverter/008_reverter.sql (não apaga os preços guardados).

-- >>> supabase/migracoes/009_fecho_por_unidade.sql
-- 009 — Fecho de caixa por unidade (MIDAS-FIN-001).
-- ESTADO: POR APLICAR. Testada numa réplica isolada. Corre depois da 006 (usa valida_pagamento e e_direccao).
-- Decisão da Direcção: «Fecho de caixa diário obrigatório por unidade» (docs/decisoes-estagios-portal.md).
-- Até aqui, fechar o Zango 2 fechava também Viana e Cazenga. Agora cada fecho diz a sua unidade.
-- Um fecho sem unidade, ou com «Todas», continua a fechar o dia em todas (fechos antigos e importações).
-- Não apaga dados. Reversão: reverter/009_reverter.sql.

create or replace function public.caixa_fechado(p_dia date, p_unidade text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.fechos
    where left(dados->>'data', 10) = p_dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos')
      and (coalesce(dados->>'unidade', 'Todas') in ('', 'Todas') or dados->>'unidade' = p_unidade))
$$;
revoke all on function public.caixa_fechado(date, text) from public, anon, authenticated;

-- Igual à da 006; só muda a pergunta «o caixa está fechado?», que passa a olhar para a unidade.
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
end $$;

-- O FECHO TEM DE BATER CERTO COM OS PAGAMENTOS: tolerância de 0 Kz.
create or replace function public.guarda_fecho()
returns trigger language plpgsql security definer set search_path = public as $$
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
end $$;
revoke all on function public.guarda_fecho() from public, anon, authenticated;
drop trigger if exists guarda_fecho on public.fechos;
create trigger guarda_fecho before insert or update on public.fechos for each row execute function public.guarda_fecho();

-- A Secretaria lê os fechos da sua unidade e os gerais (precisa deles para saber se o dia está fechado).
drop policy if exists p_fechos_read on public.fechos;
create policy p_fechos_read on public.fechos for select to authenticated using (
  (select public.meu_perfil()) in ('admin','directora','financeiro')
  or ((select public.meu_perfil()) = 'secretaria' and coalesce(nullif(dados->>'unidade', ''), 'Todas') in ('Todas', (select public.minha_unidade()))));

-- >>> supabase/correccoes/precos_oficiais.sql
-- Correcção de valores na base oficial, para ficarem iguais a docs/financeiro/PRECOS_OFICIAIS.md (MIDAS-FIN-002).
-- ESTADO: POR APLICAR. Autorizada pelo Director a 1 Jan 2027, 15h21, só depois da 1.ª cópia externa feita e reposta com sucesso.
-- Muda 12 preços em 11 registos e põe certificados e declaração sem emolumento (decisão de 31 Dez 2026, 14:47).
-- Só mexe se cada registo tiver o valor lido a 1 Jan 2027; se algum for outro, pára sem mudar nada.
-- No site antigo, a aptidão para a defesa ainda pede o certificado pago: desligar lá esse critério se ele continuar em uso.
-- Recusa-se a correr se já houver pagamentos: nesse caso o preço muda-se no sistema, com data de entrada em vigor.
-- Antes: select copias.criar('manual');   Reverter: trocar «de» com «para» nas duas listas e voltar a correr.
-- Fica de fora, por decidir: termo de frequência, júri, sala, defesa, exame prático e os sete cursos curtos.
do $$
declare x record; n int; feitos int := 0;
begin
  if exists (select 1 from public.pagamentos) then raise exception 'Já há pagamentos: mude o preço em Finanças › Preços.'; end if;
  for x in select * from (values
    ('cursos', 'Curso Médio de Enfermagem',         'valorTotal',       235000, 242500),
    ('cursos', 'Curso Médio de Farmácia',           'valorTotal',       235000, 242500),
    ('cursos', 'Curso Médio de Análises Clínicas',  'valorTotal',       235000, 242500),
    ('cursos', 'Técnico de Fisioterapia',           'valorMensalidade',      0,  12500),
    ('cursos', 'Técnico de Fisioterapia',           'valorTotal',            0, 242500),
    ('emolumentos', 'Inscrição',                    'valor',                 0,  17500),
    ('emolumentos', 'Estágio Preliminar',           'valor',                 0,  35000),
    ('emolumentos', 'Estágio Curricular',           'valor',             60000,  70000),
    ('emolumentos', 'Túnica',                       'valor',                 0,  20000),
    ('emolumentos', 'Aula Prática',                 'valor',                 0,  10000),
    ('emolumentos', 'Fascículo',                    'valor',                 0,  18000),
    ('emolumentos', 'Cartão de Estudante',          'valor',                 0,   2500)  -- segunda via; a primeira está na inscrição
  ) v(tabela, nome, campo, de, para) loop
    execute format('update public.%I set dados = jsonb_set(dados, array[$1], to_jsonb($2)) where dados->>''nome'' = $3 and (dados->>$1)::numeric = $4', x.tabela)
      using x.campo, x.para, x.nome, x.de;
    get diagnostics n = row_count;
    if n <> 1 then raise exception '%, %: esperava 1 registo com %, encontrei %. Nada foi alterado.', x.nome, x.campo, x.de, n; end if;
    feitos := feitos + 1;
  end loop;
  for x in select * from (values
    ('Certificado de Fim do Curso',   59998, 0, 'ativo',   'inativo'),
    ('Certificado de Participação',       0, 0, 'ativo',   'inativo'),
    ('Declaração',                    10000, 0, 'inativo', 'inativo')
  ) v(nome, de, para, estado_de, estado_para) loop
    update public.emolumentos set dados = dados || jsonb_build_object('valor', x.para, 'estado', x.estado_para)
      where dados->>'nome' = x.nome and (dados->>'valor')::numeric = x.de and dados->>'estado' = x.estado_de;
    get diagnostics n = row_count;
    if n <> 1 then raise exception '%: esperava 1 registo com % e %, encontrei %. Nada foi alterado.', x.nome, x.de, x.estado_de, n; end if;
    feitos := feitos + 1;
  end loop;
  raise notice '% correcções feitas', feitos;
end $$;
commit;
