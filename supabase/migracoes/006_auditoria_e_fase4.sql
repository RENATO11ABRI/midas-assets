-- ============================================================================
-- 006 — Correcções da auditoria e Fase 4 (1 Jan 2027)
-- ESTADO: POR APLICAR na base real. Testado só no laboratório.
-- Corre DEPOIS da 005. Não apaga dados. Reversão: 006_reversao.sql.
-- Acrescenta: fecho por unidade, meses pagos uma só vez (mensalidades e práticas), bónus
-- únicos e aprovados, movimentos que não se apagam, passagem de módulo numa só operação,
-- primeiro acesso do estudante com confirmação do BI e políticas rápidas com muitos dados.
-- ============================================================================
begin;

-- Secretaria com unidade atribuída só vê a sua. Sem unidade atribuída vê todas
-- (transição: atribuir a unidade a cada conta antes de abrir o sistema).
-- Devolve a unidade a que a pessoa está limitada, ou nulo se vê todas. É avaliada uma
-- vez por consulta (e não por linha): com 5.000 estudantes a diferença é de 29 s para 3 s.
create or replace function public.unidade_restrita() returns text language sql stable security definer set search_path = public as $$
  select case when perfil = 'secretaria' then nullif(unidade,'') end from public.perfis where id = auth.uid() and ativo $$;

-- 3) Leitura: exige perfil activo (antes bastava ter sessão).
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname='public'
    and tablename in ('configuracoes','contadores','cursos','emolumentos','estudantes','pagamentos','fechos','estagios','leads','mensagens','lixo','auditoria')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;
create policy le on public.configuracoes for select using ((select public.e_equipa()));
create policy le on public.contadores    for select using ((select public.e_equipa()));
create policy le on public.cursos        for select using ((select public.e_equipa()));
create policy le on public.emolumentos   for select using ((select public.e_equipa()));
create policy le on public.mensagens     for select using ((select public.meu_perfil()) in ('admin','directora','secretaria'));
create policy le on public.leads         for select using ((select public.meu_perfil()) in ('admin','directora','secretaria'));
create policy le on public.lixo          for select using ((select public.meu_perfil()) in ('admin','directora'));
create policy le on public.estagios      for select using ((select public.meu_perfil()) in ('admin','directora','secretaria','coordenador','coordenador_estagios'));
create policy le on public.fechos        for select using ((select public.meu_perfil()) in ('admin','directora','secretaria','financeiro'));
create policy le on public.estudantes    for select using ((select public.meu_perfil()) in ('admin','directora','secretaria','financeiro','coordenador','coordenador_estagios') and ((select public.unidade_restrita()) is null or dados->>'unidade' = (select public.unidade_restrita())));
create policy le on public.pagamentos    for select using ((select public.meu_perfil()) in ('admin','directora','secretaria','financeiro') and ((select public.unidade_restrita()) is null or dados->>'unidade' = (select public.unidade_restrita())));
create policy le on public.auditoria     for select using ((select public.meu_perfil()) = 'admin');  -- só o Director

-- 4) Escrita.
create policy escreve on public.configuracoes for all using ((select public.meu_perfil()) in ('admin','directora')) with check ((select public.meu_perfil()) in ('admin','directora'));
create policy escreve on public.cursos        for all using ((select public.meu_perfil()) in ('admin','directora')) with check ((select public.meu_perfil()) in ('admin','directora'));
create policy escreve on public.emolumentos   for all using ((select public.meu_perfil()) in ('admin','directora')) with check ((select public.meu_perfil()) in ('admin','directora'));
create policy escreve on public.mensagens     for all using ((select public.meu_perfil()) in ('admin','directora','secretaria')) with check ((select public.meu_perfil()) in ('admin','directora','secretaria'));
create policy escreve on public.leads         for all using ((select public.meu_perfil()) in ('admin','directora','secretaria')) with check ((select public.meu_perfil()) in ('admin','directora','secretaria'));
create policy escreve on public.lixo          for all using ((select public.meu_perfil()) in ('admin','directora')) with check ((select public.meu_perfil()) in ('admin','directora'));
create policy escreve on public.estagios      for all using ((select public.meu_perfil()) in ('admin','directora')) with check ((select public.meu_perfil()) in ('admin','directora'));
create policy escreve on public.fechos        for all using ((select public.meu_perfil()) in ('admin','directora')) with check ((select public.meu_perfil()) in ('admin','directora'));
create policy cria   on public.estudantes for insert with check ((select public.meu_perfil()) in ('admin','directora','secretaria') and ((select public.unidade_restrita()) is null or dados->>'unidade' = (select public.unidade_restrita())));
create policy altera on public.estudantes for update using ((select public.meu_perfil()) in ('admin','directora','secretaria') and ((select public.unidade_restrita()) is null or dados->>'unidade' = (select public.unidade_restrita()))) with check (true);
create policy apaga  on public.estudantes for delete using ((select public.meu_perfil()) in ('admin','directora'));
create policy cria   on public.pagamentos for insert with check ((select public.meu_perfil()) in ('admin','directora','secretaria','financeiro') and ((select public.unidade_restrita()) is null or dados->>'unidade' = (select public.unidade_restrita())));
-- A Secretaria só actualiza para anular com motivo ou contar reimpressões: o gatilho recusa o resto.
create policy altera on public.pagamentos for update
  using ((select public.meu_perfil()) in ('admin','directora') or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())))
  with check ((select public.meu_perfil()) in ('admin','directora') or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
-- Sem política de DELETE: um pagamento nunca se apaga, anula-se com motivo.

-- 5) Regras do dinheiro garantidas pela base.
-- Um fecho de uma unidade só fecha essa unidade; um fecho antigo, sem unidade, fecha todas.
create or replace function public.caixa_fechado(p_dia text, p_unidade text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.fechos where left(dados->>'data',10) = left(p_dia,10) and coalesce(dados->>'funcionario','Todos') in ('','Todos')
    and coalesce(dados->>'estado','fechado') <> 'reaberto' and (coalesce(dados->>'unidade','') = '' or dados->>'unidade' = p_unidade)) $$;
create unique index if not exists idx_fecho_unico on public.fechos ((left(dados->>'data',10)), (coalesce(dados->>'unidade','')))
  where coalesce(dados->>'funcionario','Todos') in ('','Todos') and coalesce(dados->>'estado','fechado') <> 'reaberto';
create or replace function public.valida_fecho() returns trigger language plpgsql security definer set search_path = public as $$
declare n int; v numeric; d text := left(new.dados->>'data',10); u text := coalesce(new.dados->>'unidade','');
begin
  if auth.uid() is null or coalesce(new.dados->>'funcionario','Todos') not in ('','Todos') then return new; end if;
  if tg_op = 'UPDATE' and coalesce(new.dados->>'estado','fechado') = 'reaberto' then
    if coalesce(trim(new.dados->>'motivoReabertura'),'') = '' then raise exception 'A reabertura exige motivo.'; end if;
    return new; end if;
  if tg_op = 'UPDATE' and old.dados->>'estado' = 'reaberto' then raise exception 'Um fecho reaberto não se altera: faça um fecho novo.'; end if;
  -- As contas do fecho são refeitas aqui: o valor do navegador tem de bater certo com a base.
  select count(*) filter (where dados->>'confirmado' = 'false'), coalesce(sum((dados->>'valorPago')::numeric) filter (where coalesce(dados->>'confirmado','true') <> 'false'),0) into n, v
    from public.pagamentos where left(dados->>'data',10) = d and (u = '' or dados->>'unidade' = u) and coalesce(dados->>'anulado','false') <> 'true';
  if n > 0 then raise exception 'Há % pagamento(s) por confirmar neste dia.', n; end if;
  if v <> coalesce((new.dados->>'totalGeral')::numeric,0) then raise exception 'O fecho não confere: a base tem % Kz e o ecrã %. Actualize a página.', v, new.dados->>'totalGeral'; end if;
  return new;
end $$;
drop trigger if exists valida_fecho on public.fechos;
create trigger valida_fecho before insert or update on public.fechos for each row execute function public.valida_fecho();

-- Despesas, devoluções, transferências e bónus: valor fixo, não se apagam, dia aberto.
create unique index if not exists idx_indicacao_unica on public.registos ((dados->>'indicadoId')) where dados->>'tipo' = 'indicacao' and coalesce(dados->>'anulado','false') <> 'true' and coalesce(dados->>'indicadoId','') <> '';
create index if not exists registos_turma_idx on public.registos ((coalesce(dados->>'turma', dados->>'nome'))) where dados->>'tipo' in ('pratica','turma','horario');
create or replace function public.valida_registo() returns trigger language plpgsql security definer set search_path = public as $$
declare t text := coalesce(new.dados->>'tipo',''); v numeric; anula boolean; dt text; velho jsonb; novo_id boolean;
begin
  if auth.uid() is null then return new; end if;
  select dados into velho from public.registos where id = new.id; -- upsert: o INSERT pode ser uma alteração
  novo_id := velho is null;
  if t = 'passagem' and not novo_id then raise exception 'O histórico de passagens não se altera.'; end if;
  if t not in ('despesa','devolucao','transferencia','indicacao') then return new; end if;
  v := coalesce((new.dados->>'valor')::numeric, (new.dados->>'valorBonus')::numeric);
  if v is null or v <= 0 then raise exception 'O valor tem de ser maior do que zero.'; end if;
  dt := case when t = 'indicacao' then new.dados->>'dataPagamento' else new.dados->>'data' end;
  if dt is not null and left(dt,10)::date > (now() at time zone 'Africa/Luanda')::date then raise exception 'A data não pode ser no futuro.'; end if;
  anula := coalesce((new.dados->>'anulado')::boolean,false);
  if anula and (coalesce(trim(new.dados->>'motivoAnulacao'),'') = '' or public.meu_perfil() not in ('admin','directora')) then raise exception 'Só a Direcção anula movimentos, com motivo.'; end if;
  if not novo_id then
    if coalesce((velho->>'anulado')::boolean,false) and not anula then raise exception 'Um movimento anulado não volta a valer.'; end if;
    if v <> coalesce((velho->>'valor')::numeric, (velho->>'valorBonus')::numeric) then raise exception 'O valor não se altera: anule e registe de novo.'; end if;
  end if;
  if t = 'indicacao' then
    if new.dados->>'estado' = 'Aprovada' and not anula and not exists (select 1 from public.pagamentos where estudante_id = new.dados->>'indicadoId' and dados->>'confirmado' is distinct from 'false' and coalesce(dados->>'anulado','false') <> 'true'
        and (lower(coalesce(dados->>'categoria','') || ' ' || coalesce(dados->>'emolumento','') || ' ' || coalesce((dados->'itens')::text,'')) like '%inscri%')) then raise exception 'A inscrição do indicado ainda não está confirmada.'; end if;
    if new.dados->>'estado' = 'Pago' and (novo_id or (velho->>'estado' not in ('Aprovada','Pago'))) then raise exception 'O bónus tem de ser aprovado antes de ser pago.'; end if;
    if new.dados->>'estado' = 'Pago' and coalesce(trim(new.dados->>'comprovativo'),'') = '' then raise exception 'Falta o comprovativo do bónus.'; end if;
  end if;
  if dt is not null and (novo_id or anula or (t = 'indicacao' and velho->>'estado' is distinct from new.dados->>'estado')) and public.caixa_fechado(dt, new.dados->>'unidade') then raise exception 'O caixa desse dia em % já está fechado.', coalesce(new.dados->>'unidade','—'); end if;
  return new;
end $$;
drop trigger if exists valida_registo on public.registos;
create trigger valida_registo before insert or update on public.registos for each row execute function public.valida_registo();

-- Registos: políticas avaliadas uma vez por consulta, tipos da Fase 4, nada de dinheiro se apaga.
create or replace function public.pode_escrever_registo(p_tipo text, p_dados jsonb) returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.meu_perfil() in ('admin','directora') then true
    when p_tipo = 'acesso' then public.e_equipa()
    when p_tipo = 'presenca' and p_dados->>'contexto' = 'estagio' then public.meu_perfil() in ('coordenador','coordenador_estagios')
    when p_tipo = 'presenca' then public.meu_perfil() = 'delegado'
    when p_tipo = 'pratica'   then public.meu_perfil() in ('coordenador','coordenador_estagios')
    when p_tipo = 'nota'      then public.meu_perfil() = 'professor' and coalesce((p_dados->>'publicada')::boolean, false) = false
    when p_tipo = 'documento' then public.meu_perfil() = 'secretaria'
    when p_tipo in ('turma','disciplina','horario') then public.meu_perfil() in ('secretaria','coordenador')
    when p_tipo in ('despesa','transferencia') then public.meu_perfil() = 'financeiro' or (public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = public.minha_unidade())
    when p_tipo = 'indicacao' then public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = public.minha_unidade() and coalesce(p_dados->>'estado','Pendente') = 'Pendente'
    when p_tipo in ('stock_item','stock_mov','lote') then public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = public.minha_unidade()
    else false end; $$;
drop policy if exists p_registos_read on public.registos;
create policy p_registos_read on public.registos for select using (
  case when dados->>'tipo' = 'acesso' then (select public.meu_perfil()) in ('admin','directora')
    when dados->>'tipo' in ('despesa','devolucao','indicacao','transferencia','stock_item','stock_mov','lote')
      then (select public.meu_perfil()) in ('admin','directora','financeiro') or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade()))
    when dados->>'tipo' = 'pessoal' then (select public.meu_perfil()) in ('admin','directora','secretaria','coordenador')
    when dados->>'tipo' = 'passagem' then (select public.meu_perfil()) in ('admin','directora','secretaria','coordenador')
    else (select public.e_equipa()) end);
drop policy if exists p_registos_del on public.registos;
create policy p_registos_del on public.registos for delete
  using (dados->>'tipo' not in ('acesso','despesa','devolucao','indicacao','transferencia','passagem') and public.pode_escrever_registo(dados->>'tipo', dados));

-- As mesmas contas do painel, feitas só na base: é o termo de comparação da reconciliação.
create or replace function public.resumo_financeiro(p_de text default '', p_ate text default '')
returns table (unidade text, entradas numeric, por_confirmar numeric, despesas numeric, bonus numeric, devolucoes numeric, transferencias numeric, saldo numeric)
language sql stable security invoker set search_path = public as $$
  with m as (
    select coalesce(dados->>'unidade','') u, left(dados->>'data',10) d, case when dados->>'confirmado' = 'false' then 'pc' else 'e' end t, (dados->>'valorPago')::numeric v from public.pagamentos where coalesce(dados->>'anulado','false') <> 'true'
    union all
    select coalesce(dados->>'unidade',''), left(case when dados->>'tipo' = 'indicacao' then dados->>'dataPagamento' else dados->>'data' end,10), dados->>'tipo', coalesce((dados->>'valor')::numeric,(dados->>'valorBonus')::numeric)
      from public.registos where dados->>'tipo' in ('despesa','devolucao','transferencia','indicacao') and coalesce(dados->>'anulado','false') <> 'true' and (dados->>'tipo' <> 'indicacao' or dados->>'estado' = 'Pago'))
  select u, coalesce(sum(v) filter (where t='e'),0), coalesce(sum(v) filter (where t='pc'),0), coalesce(sum(v) filter (where t='despesa'),0), coalesce(sum(v) filter (where t='indicacao'),0), coalesce(sum(v) filter (where t='devolucao'),0), coalesce(sum(v) filter (where t='transferencia'),0),
    coalesce(sum(v) filter (where t='e'),0) - coalesce(sum(v) filter (where t in ('despesa','indicacao','devolucao')),0)
  from m where (p_de = '' or d >= p_de) and (p_ate = '' or d <= p_ate) group by u order by u $$;

create or replace function public.valida_pagamento() returns trigger language plpgsql security definer set search_path = public as $$
declare v numeric; dia date; dir boolean; k text; anula boolean; rep text;
begin
  if auth.uid() is null then return new; end if;            -- manutenção feita no painel da base
  dir := public.meu_perfil() in ('admin','directora');
  v := (new.dados->>'valorPago')::numeric;
  if v is null or v <= 0 then raise exception 'Valor do pagamento tem de ser maior do que zero.'; end if;
  if not exists (select 1 from public.estudantes where id = new.dados->>'estudanteId') then raise exception 'Estudante inexistente.'; end if;
  dia := left(new.dados->>'data',10)::date;
  if dia is null or dia > (now() at time zone 'Africa/Luanda')::date then raise exception 'Data do pagamento inválida ou no futuro.'; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.pagamentos where id = new.id) then return new; end if; -- é uma actualização (upsert)
  if tg_op = 'INSERT' then
    if public.caixa_fechado(dia::text, new.dados->>'unidade') then
      raise exception 'O caixa do dia % em % já está fechado.', dia, coalesce(new.dados->>'unidade','—'); end if;
    if not dir then  -- só a Direcção confirma
      new.dados := (new.dados - 'confirmadoPor' - 'confirmadoEm') || '{"confirmado": false}'::jsonb; end if;
  else
    if new.dados->>'recibo' is distinct from old.dados->>'recibo' or new.dados->>'valorPago' is distinct from old.dados->>'valorPago'
       or new.dados->>'estudanteId' is distinct from old.dados->>'estudanteId' or left(new.dados->>'data',10) is distinct from left(old.dados->>'data',10) then
      raise exception 'Um pagamento registado não se altera: anula-se com motivo e regista-se outro.'; end if;
    anula := coalesce((new.dados->>'anulado')::boolean,false) and not coalesce((old.dados->>'anulado')::boolean,false);
    if anula and public.caixa_fechado(dia::text, old.dados->>'unidade') then raise exception 'O caixa desse dia já está fechado. Reabra o fecho antes de anular.'; end if;
    if not dir then
      for k in select chave from (select jsonb_object_keys(new.dados || old.dados) chave) x where new.dados->chave is distinct from old.dados->chave loop
        if k not in ('anulado','motivoAnulacao','anuladoPor','anuladoEm','valorOriginal','impressoes') then raise exception 'A Secretaria só pode anular um pagamento, não alterar «%».', k; end if;
      end loop;
    end if;
    if coalesce((old.dados->>'anulado')::boolean,false) and not coalesce((new.dados->>'anulado')::boolean,false) then raise exception 'Um pagamento anulado não volta a valer.'; end if;
    if coalesce((new.dados->>'anulado')::boolean,false) and coalesce(trim(new.dados->>'motivoAnulacao'),'') = '' then raise exception 'A anulação exige motivo.'; end if;
  end if;
  -- Um mês (mensalidade ou prática) só se paga uma vez, mesmo em dois computadores ao mesmo tempo.
  if jsonb_typeof(new.dados->'competencias') = 'array' and jsonb_array_length(new.dados->'competencias') > 0 and not coalesce((new.dados->>'anulado')::boolean,false) then
    perform pg_advisory_xact_lock(hashtext('comp:' || (new.dados->>'estudanteId')));
    select dados->>'recibo' into rep from public.pagamentos where estudante_id = new.dados->>'estudanteId' and id <> new.id and coalesce(dados->>'anulado','false') <> 'true'
      and dados->'competencias' ?| array(select jsonb_array_elements_text(new.dados->'competencias')) limit 1;
    if rep is not null then raise exception 'Este mês já está pago (recibo %).', rep; end if;
  end if;
  return new;
end $$;
drop trigger if exists valida_pagamento on public.pagamentos;
create trigger valida_pagamento before insert or update on public.pagamentos for each row execute function public.valida_pagamento();
-- A mesma mensalidade não se paga duas vezes, mesmo em unidades diferentes ao mesmo tempo.
create unique index if not exists idx_pag_mensalidade_unica on public.pagamentos ((dados->>'estudanteId'), (dados->>'mesReferencia'))
  where coalesce(dados->>'mesReferencia','') <> '' and dados->>'categoria' = 'Propina' and coalesce(dados->>'anulado','false') <> 'true';

-- 6) Edição simultânea: grava só os campos alterados, sem apagar o que outra pessoa mudou.
create or replace function public.fundir_estudante(p_id text, p_alteracoes jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare r jsonb;
begin
  update public.estudantes set dados = dados || p_alteracoes, atualizado_em = now() where id = p_id returning dados into r;
  return r;
end $$;

-- 6b) Passagem de módulo: ficha e histórico mudam juntos, e só se o módulo ainda for o esperado.
create or replace function public.passar_modulo(p_id text, p_de text, p_alteracoes jsonb, p_registo jsonb) returns void language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if coalesce(public.meu_perfil(),'') not in ('admin','directora') then raise exception 'Só a Direcção passa estudantes de módulo.' using errcode = '42501'; end if;
  select dados into d from public.estudantes where id = p_id for update;
  if d is null then raise exception 'Estudante não encontrado.'; end if;
  if coalesce(nullif(d->>'modulo',''),'1') <> p_de or d->>'estado' = 'concluído' then raise exception 'Este estudante já foi passado por outra pessoa. Actualize a página.'; end if;
  if exists (select 1 from jsonb_object_keys(p_alteracoes) k where k not in ('modulo','moduloDesde','historicoModulos','estado','concluidoEm','turma')) then raise exception 'Alteração não permitida nesta operação.'; end if;
  if not coalesce((p_registo->>'cumpria')::boolean,false) and length(coalesce(trim(p_registo->>'autorizacao'),'')) < 5 then raise exception 'Faltam requisitos: é precisa autorização com motivo.'; end if;
  update public.estudantes set dados = dados || p_alteracoes, atualizado_em = now() where id = p_id;
  insert into public.registos(id, dados) values (p_registo->>'id', p_registo || jsonb_build_object('tipo','passagem','estudanteId',p_id));
end $$;

-- 6c) Portal do estudante: o primeiro acesso exige o BI; sem senha própria não se vê a ficha.
alter table public.perfis add column if not exists bi_confirmado_em timestamptz;
alter table public.perfis add column if not exists tentativas_bi int not null default 0;
drop policy if exists p_perfis_portal on public.perfis;
create policy p_perfis_portal on public.perfis for select using (perfil = 'estudante' and (select public.meu_perfil()) = 'directora');
create or replace function public.portal_confirmar_bi(p_bi text) returns boolean language plpgsql security definer set search_path = public as $$
declare v_id text; v_bi text; n int;
begin
  select estudante_id, tentativas_bi into v_id, n from public.perfis where id = auth.uid() and ativo and perfil = 'estudante' for update;
  if v_id is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  if n >= 5 then raise exception 'Acesso bloqueado por 5 tentativas erradas. Fale com a Secretaria.' using errcode = '42501'; end if;
  select upper(regexp_replace(coalesce(dados->>'bi',''),'[^0-9A-Za-z]','','g')) into v_bi from public.estudantes where id = v_id;
  if v_bi = '' or v_bi is null then raise exception 'Falta o seu BI na ficha. Fale com a Secretaria.'; end if;
  if v_bi <> upper(regexp_replace(coalesce(p_bi,''),'[^0-9A-Za-z]','','g')) then update public.perfis set tentativas_bi = n + 1 where id = auth.uid(); return false; end if;
  update public.perfis set bi_confirmado_em = now(), tentativas_bi = 0 where id = auth.uid(); return true;
end $$;
create or replace function public.portal_senha_trocada() returns void language plpgsql security definer set search_path = public as $$
begin
  update public.perfis set trocar_senha = false where id = auth.uid() and perfil = 'estudante' and bi_confirmado_em is not null;
  if not found then raise exception 'Confirme primeiro o BI.' using errcode = '42501'; end if;
end $$;
create or replace function public.portal_dados() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_id text; v_est jsonb; v_troca boolean;
begin
  select estudante_id, trocar_senha into v_id, v_troca from public.perfis where id = auth.uid() and ativo and perfil = 'estudante';
  if v_id is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  if v_troca then return jsonb_build_object('trocarSenha', true); end if;
  select (dados - 'bi' - 'observacoes' - 'encarregadoContacto' - 'encarregado' - 'morada') || jsonb_build_object('id', id, 'historicoModulos', coalesce((select jsonb_agg(jsonb_build_object('de',h->'de','para',h->'para','desde',h->'desde','em',h->'em')) from jsonb_array_elements(dados->'historicoModulos') h), '[]'::jsonb))
    into v_est from public.estudantes where id = v_id;
  if v_est is null then raise exception 'Ficha não encontrada.' using errcode = '42501'; end if;
  return jsonb_build_object('estudante', v_est, 'trocarSenha', false,
    'curso', (select dados - 'historicoPrecos' from public.cursos where dados->>'nome' = v_est->>'curso' limit 1),
    'pagamentos', coalesce((select jsonb_agg(dados - 'contacto' - 'observacoes' - 'chaveOperacao' || jsonb_build_object('id', id)) from public.pagamentos where estudante_id = v_id), '[]'::jsonb),
    'registos', coalesce((select jsonb_agg(x) from (
      select case r.dados->>'tipo' when 'escala' then r.dados || jsonb_build_object('estudantes', jsonb_build_array(v_id)) when 'aviso' then r.dados - 'lidoPor' when 'turma' then r.dados - 'estudantes' - 'delegadoId'
        when 'indicacao' then jsonb_build_object('tipo','indicacao','quemIndicouId',v_id,'indicado',split_part(r.dados->>'indicado',' ',1),'estado',r.dados->'estado','valorBonus',r.dados->'valorBonus') else r.dados end || jsonb_build_object('id', r.id) x
      from public.registos r where (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' in ('colocacao','presenca','documento'))
         or (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' = 'nota' and coalesce((r.dados->>'publicada')::boolean, false))
         or (r.dados->>'tipo' = 'indicacao' and r.dados->>'quemIndicouId' = v_id and coalesce(r.dados->>'anulado','false') <> 'true')
         or r.dados->>'tipo' in ('aviso','provas','hospital')
         or (r.dados->>'tipo' = 'escala' and r.dados->'estudantes' ? v_id)
         or (r.dados->>'tipo' in ('pratica','turma','horario') and coalesce(r.dados->>'turma', r.dados->>'nome') = v_est->>'turma')) q), '[]'::jsonb),
    'academico', (select dados->'settings'->'academico' from public.configuracoes where id = 1),
    'instituicao', (select dados->'settings'->>'instituicao' from public.configuracoes where id = 1));
end $$;

-- 7) Nada disto é para visitantes sem conta.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.meu_perfil(), public.e_admin(), public.minha_unidade(), public.unidade_restrita(), public.proximo_contador(text), public.fundir_estudante(text,jsonb), public.e_equipa(), public.portal_dados(), public.portal_confirmar_bi(text), public.portal_senha_trocada(), public.passar_modulo(text,text,jsonb,jsonb), public.resumo_financeiro(text,text) to authenticated;
do $$ begin
  if to_regprocedure('public.lista_turma()') is not null then grant execute on function public.lista_turma() to authenticated; end if;
  if to_regprocedure('public.da_minha_unidade(text)') is not null then grant execute on function public.da_minha_unidade(text) to authenticated; end if;
end $$;
do $$ begin if to_regprocedure('public.pode_escrever_registo(text,jsonb)') is not null then grant execute on function public.pode_escrever_registo(text,jsonb) to authenticated; end if; end $$;
-- proximo_contador: só quem pode registar
create or replace function public.proximo_contador(p_tipo text) returns bigint language plpgsql security definer set search_path = public as $$
declare v bigint; begin
  if auth.uid() is not null and coalesce(public.meu_perfil(),'') not in ('admin','directora','secretaria','financeiro') then raise exception 'Sem permissão.'; end if;
  if p_tipo not in ('matricula','recibo') then raise exception 'Contador desconhecido.'; end if;
  insert into public.contadores(tipo,valor) values (p_tipo,1) on conflict (tipo) do update set valor = public.contadores.valor + 1 returning valor into v;
  return v; end $$;
commit;
