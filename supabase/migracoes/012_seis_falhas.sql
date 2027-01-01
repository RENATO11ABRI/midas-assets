-- 012 — Seis falhas da auditoria: o que faltava à base depois da 006–011.
--  1. Reabrir um fecho com motivo, sem o apagar. 2. Cada mês (mensalidade ou prática) pago uma só vez.
--  3. Bónus: um por inscrição, aprovado antes de pago, com comprovativo. Nenhum movimento de dinheiro se apaga.
--  4. Passagem de módulo numa só operação. 5. Cinco BI errados bloqueiam o primeiro acesso; sem senha própria não sai a ficha.
--  6. Um mês de práticas pago vale só para esse mês, também na resposta ao delegado. 7. Resumo financeiro feito só na base, para reconciliar com o ecrã.
-- ESTADO: POR APLICAR. Testada no laboratório com o serviço de entrada verdadeiro do Supabase. Corre depois da 011.
-- Não apaga dados. Reversão: reverter/012_reverter.sql.
begin;

-- 1) FECHO: reabrir com motivo ------------------------------------------------------------
create or replace function public.caixa_fechado(p_dia date, p_unidade text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.fechos
    where left(dados->>'data', 10) = p_dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos') and coalesce(dados->>'estado', 'fechado') <> 'reaberto'
      and (coalesce(dados->>'unidade', 'Todas') in ('', 'Todas') or dados->>'unidade' = p_unidade))
$$;

create or replace function public.guarda_fecho()
returns trigger language plpgsql security definer set search_path = public as $$
declare dia date; un text; geral boolean; n int; soma numeric; nome_autor text;
begin
  if auth.uid() is null then return new; end if;                              -- manutenção no servidor
  if tg_op = 'UPDATE' then
    if old.dados->>'estado' = 'reaberto' then raise exception 'Um fecho reaberto não se altera: faça um fecho novo.'; end if;
    if new.dados->>'estado' = 'reaberto' then
      if not public.e_direccao() then raise exception 'Só a Direcção reabre um fecho.' using errcode = '42501'; end if;
      if length(trim(coalesce(new.dados->>'motivoReabertura', ''))) < 5 then raise exception 'A reabertura exige motivo.'; end if;
      select nome into nome_autor from public.perfis where id = auth.uid();
      new.dados := old.dados || jsonb_build_object('estado', 'reaberto', 'motivoReabertura', new.dados->>'motivoReabertura', 'reabertoPor', nome_autor, 'reabertoEm', new.dados->>'reabertoEm');
      return new;
    end if;
    if (new.dados - 'observacoes' - 'fechadoPor') is distinct from (old.dados - 'observacoes' - 'fechadoPor') then
      raise exception 'Um fecho guardado não se altera: a Direcção reabre-o, com motivo, e fecha de novo.'; end if;
    new.dados := new.dados || jsonb_build_object('fechadoPor', old.dados->'fechadoPor');
    return new;
  end if;
  if exists (select 1 from public.fechos where id = new.id) then return new; end if;  -- reenvio do mesmo fecho
  begin dia := left(new.dados->>'data', 10)::date; exception when others then dia := null; end;
  if dia is null or dia > (now() at time zone 'Africa/Luanda')::date then raise exception 'Data do fecho inválida ou no futuro.'; end if;
  if coalesce(new.dados->>'funcionario', 'Todos') not in ('', 'Todos') then return new; end if;  -- resumo de um funcionário: não fecha o dia
  un := coalesce(nullif(new.dados->>'unidade', ''), 'Todas'); geral := un = 'Todas';
  perform pg_advisory_xact_lock(hashtext('midas-caixa'), hashtext(dia::text));
  if new.dados->>'estado' = 'reaberto' then return new; end if;  -- histórico reposto de uma cópia
  if exists (select 1 from public.fechos where coalesce(dados->>'estado', 'fechado') <> 'reaberto' and left(dados->>'data', 10) = dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos')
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
-- Um fecho não se apaga (só os criados por uma importação, ao reverter o lote).
drop policy if exists p_fechos_write on public.fechos; drop policy if exists p_fechos_ins on public.fechos; drop policy if exists p_fechos_upd on public.fechos; drop policy if exists p_fechos_del on public.fechos;
create policy p_fechos_ins on public.fechos for insert to authenticated with check ((select public.e_direccao()));
create policy p_fechos_upd on public.fechos for update to authenticated using ((select public.e_direccao())) with check ((select public.e_direccao()));
create policy p_fechos_del on public.fechos for delete to authenticated using ((select public.e_direccao()) and dados->>'importacao' = 'true' and coalesce(dados->>'lote', '') <> '');

-- 2) CADA MÊS PAGO UMA SÓ VEZ -----------------------------------------------------------------
create or replace function public.valida_pagamento()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v numeric; dia date; dir boolean; fechado boolean; anula boolean; nome_autor text; rep text;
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
    if fechado and coalesce(new.dados->>'importado', '') <> 'true' then raise exception 'O caixa do dia % em % já está fechado.', dia, coalesce(new.dados->>'unidade', '—'); end if;
    -- Um mês (mensalidade «M:» ou prática «P:») só se paga uma vez, mesmo em dois computadores ao mesmo tempo.
    if jsonb_typeof(new.dados->'competencias') = 'array' and jsonb_array_length(new.dados->'competencias') > 0 then
      perform pg_advisory_xact_lock(hashtext('comp:' || (new.dados->>'estudanteId')));
      select coalesce(dados->>'recibo', dados->>'talao', id) into rep from public.pagamentos where estudante_id = new.dados->>'estudanteId' and id <> new.id and coalesce(dados->>'anulado', 'false') <> 'true'
        and dados->'competencias' ?| array(select jsonb_array_elements_text(new.dados->'competencias')) limit 1;
      if rep is not null then raise exception 'Este mês já está pago (recibo %).', rep; end if;
    end if;
    return new;
  end if;

  -- UPDATE
  if coalesce((old.dados->>'anulado')::boolean, false) then raise exception 'Um pagamento anulado não se altera nem volta a valer.'; end if;
  if new.id is distinct from old.id or new.dados->>'recibo' is distinct from old.dados->>'recibo' or new.dados->>'estudanteId' is distinct from old.dados->>'estudanteId'
     or left(new.dados->>'data', 10) is distinct from left(old.dados->>'data', 10) or new.dados->>'unidade' is distinct from old.dados->>'unidade'
     or new.dados->>'importado' is distinct from old.dados->>'importado' or new.dados->>'lote' is distinct from old.dados->>'lote' then
    raise exception 'Um pagamento registado não se altera: anula-se com motivo e regista-se outro.';
  end if;
  if new.dados->'competencias' is distinct from old.dados->'competencias' then raise exception 'O mês pago não se altera: anule e registe outro.'; end if;
  anula := coalesce((new.dados->>'anulado')::boolean, false);
  if anula then
    if length(trim(coalesce(new.dados->>'motivoAnulacao', ''))) < 5 then raise exception 'A anulação exige motivo.'; end if;
    if v is distinct from 0 or (new.dados->>'valorOriginal')::numeric is distinct from (old.dados->>'valorPago')::numeric then
      raise exception 'A anulação tem de guardar o valor original.'; end if;
    -- Anular depois do fecho fazia o fecho assinado deixar de bater certo: primeiro reabre-se, com motivo.
    if fechado and coalesce(old.dados->>'importado', '') <> 'true' then raise exception 'O caixa desse dia já está fechado. A Direcção tem de o reabrir antes de anular.'; end if;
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

-- 3) DESPESAS, DEVOLUÇÕES, TRANSFERÊNCIAS E BÓNUS ----------------------------------------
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
  if dt is not null and (novo_id or anula or (t = 'indicacao' and velho->>'estado' is distinct from new.dados->>'estado')) and public.caixa_fechado(left(dt,10)::date, new.dados->>'unidade') then raise exception 'O caixa desse dia em % já está fechado.', coalesce(new.dados->>'unidade','—'); end if;
  return new;
end $$;
drop trigger if exists valida_registo on public.registos;
create trigger valida_registo before insert or update on public.registos for each row execute function public.valida_registo();

-- Registos: políticas avaliadas uma vez por consulta, tipos da Fase 4, nada de dinheiro se apaga.
create or replace function public.pode_escrever_registo(p_tipo text, p_dados jsonb) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(case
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
    else false end, false); $$;
drop policy if exists p_registos_read on public.registos;
create policy p_registos_read on public.registos for select to authenticated using (
  case when dados->>'tipo' = 'acesso' then (select public.meu_perfil()) in ('admin','directora')
    when dados->>'tipo' in ('despesa','devolucao','indicacao','transferencia','stock_item','stock_mov','lote','saldo_inicial')
      then (select public.meu_perfil()) in ('admin','directora','financeiro') or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade()))
    when dados->>'tipo' = 'pessoal' then (select public.meu_perfil()) in ('admin','directora','secretaria','coordenador')
    when dados->>'tipo' = 'passagem' then (select public.meu_perfil()) in ('admin','directora','secretaria','coordenador')
    else (select public.e_equipa()) end);
drop policy if exists p_registos_del on public.registos;
create policy p_registos_del on public.registos for delete to authenticated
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

-- 4) PASSAGEM DE MÓDULO --------------------------------------------------------------------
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

-- 5) PORTAL -----------------------------------------------------------------------------------
alter table public.perfis add column if not exists bi_confirmado_em timestamptz;
alter table public.perfis add column if not exists tentativas_bi int not null default 0;
drop policy if exists p_perfis_portal on public.perfis;
create policy p_perfis_portal on public.perfis for select to authenticated using (perfil = 'estudante' and (select public.meu_perfil()) = 'directora');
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
        when 'indicacao' then jsonb_build_object('tipo','indicacao','quemIndicouId',v_id,'indicado',split_part(r.dados->>'indicado',' ',1),'estado',r.dados->'estado','valorBonus',r.dados->'valorBonus')
        when 'saldo_inicial' then jsonb_build_object('tipo','saldo_inicial','estudanteId',v_id,'valor',r.dados->'valor','data',r.dados->'data')
        when 'devolucao' then jsonb_build_object('tipo','devolucao','estudanteId',v_id,'valor',r.dados->'valor','data',r.dados->'data') else r.dados end || jsonb_build_object('id', r.id) x
      from public.registos r where (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' in ('colocacao','presenca','documento'))
         or (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' = 'nota' and coalesce((r.dados->>'publicada')::boolean, false))
         or (r.dados->>'tipo' = 'indicacao' and r.dados->>'quemIndicouId' = v_id and coalesce(r.dados->>'anulado','false') <> 'true')
         or r.dados->>'tipo' in ('aviso','provas','hospital')
         or (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' in ('saldo_inicial','devolucao') and coalesce(r.dados->>'anulado','false') <> 'true')
         or (r.dados->>'tipo' = 'escala' and r.dados->'estudantes' ? v_id)
         or (r.dados->>'tipo' in ('pratica','turma','horario') and coalesce(r.dados->>'turma', r.dados->>'nome') = v_est->>'turma')) q), '[]'::jsonb),
    'academico', (select dados->'settings'->'academico' from public.configuracoes where id = 1),
    'instituicao', (select dados->'settings'->>'instituicao' from public.configuracoes where id = 1));
end $$;

-- 6) AULAS PRÁTICAS: UM MÊS PAGO VALE PARA ESSE MÊS ------------------------------------------
-- A mesma regra do ecrã (D.praticaLivre em js/academico-data.js). Só para uso interno: não devolve valores.
create or replace function public.pratica_livre(p_est text, p_dia date) returns boolean language plpgsql stable security definer set search_path = public as $$
declare e jsonb; cfg jsonb; c jsonb; modulo text; ini date; alvo date := date_trunc('month', p_dia)::date; pagos date[]; velhos int; unit numeric; m date; k int;
begin
  select dados into e from public.estudantes where id = p_est; if e is null then return false; end if;
  modulo := coalesce(nullif(e->>'modulo',''), '1');
  begin ini := date_trunc('month', left(coalesce(nullif(e->>'moduloDesde',''), case when modulo = '1' then coalesce(nullif(e->>'inicioAulas',''), e->>'dataMatricula') end), 10)::date)::date; exception when others then ini := null; end;
  -- Meses pagos e confirmados, escritos no próprio pagamento («P:módulo:AAAA-MM»).
  select coalesce(array_agg((split_part(x, ':', 3) || '-01')::date), '{}') into pagos
    from public.pagamentos p cross join lateral jsonb_array_elements_text(case when jsonb_typeof(p.dados->'competencias') = 'array' then p.dados->'competencias' else '[]'::jsonb end) x
    where p.estudante_id = p_est and coalesce(p.dados->>'anulado','false') <> 'true' and coalesce(p.dados->>'confirmado','true') <> 'false' and x like 'P:' || modulo || ':____-__';
  -- Pagamentos antigos, sem mês: contam para os primeiros meses do módulo ainda por pagar.
  select public.aa_num(m2.dados->>'valor')::numeric into unit from public.emolumentos m2 where public.aa_norm(m2.dados->>'nome') = 'aula pratica' and m2.dados->>'estado' is distinct from 'inativo' order by (coalesce(m2.dados->>'curso','') = e->>'curso') desc limit 1;
  select dados->'settings'->'academico' into cfg from public.configuracoes where id = 1;
  if e->>'delegado' = 'true' then unit := round(unit * (1 - coalesce((cfg->>'descontoDelegado')::numeric, 0.15))); end if;
  select coalesce(sum(greatest(1, floor(v / nullif(unit, 0)))), 0)::int, coalesce(ini, min(date_trunc('month', left(d, 10)::date)::date)) into velhos, ini from (
    select p.dados->>'data' d, sum(public.aa_num(l->>'valorPago'))::numeric v from public.pagamentos p cross join lateral jsonb_array_elements(
      case when jsonb_typeof(p.dados->'itens') = 'array' and p.dados->'itens' <> '[]'::jsonb then p.dados->'itens' else jsonb_build_array(p.dados) end) l
    where p.estudante_id = p_est and coalesce(p.dados->>'anulado','false') <> 'true' and coalesce(p.dados->>'confirmado','true') <> 'false' and coalesce(nullif(p.dados->>'modulo',''), '1') = modulo
      and coalesce(p.dados->>'competencias','') not like '%"P:%' and public.aa_norm(coalesce(l->>'categoria','') || ' ' || coalesce(l->>'emolumento','')) like '%pratica%'
    group by p.id, 1) q where v > 0;
  m := ini;
  while velhos > 0 and m is not null loop
    if not m = any (pagos) then pagos := pagos || m; velhos := velhos - 1; end if;
    m := (m + interval '1 month')::date;
  end loop;
  c := cfg->'praticas'->(public.aa_norm(e->>'curso') || '|' || modulo);
  if coalesce(c->>'meses','') <> '' and ini is not null then
    for k in 0 .. (c->>'meses')::int - 1 loop
      m := (ini + make_interval(months => greatest(1, coalesce((c->>'inicio')::int, 1)) - 1 + k))::date;
      if m <= alvo and not m = any (pagos) then return false; end if;
    end loop;
    return true;
  end if;
  return alvo = any (pagos);
end $$;
-- O que o ecrã de presenças pergunta: o bloqueio das aulas vem da 011; as práticas, da regra acima.
create or replace function public.acesso_turma(p_data date default null, p_turma text default null)
returns table (id text, aulas_bloqueadas boolean, praticas_livres boolean) language sql stable security definer set search_path = public as $$
  select a.id, a.aulas_bloqueadas, public.pratica_livre(a.id, coalesce(p_data, (now() at time zone 'Africa/Luanda')::date)) from public.acesso_aulas(p_data, p_turma) a $$;

-- 7) QUEM PODE CHAMAR -----------------------------------------------------------------------
revoke execute on function public.caixa_fechado(date,text), public.guarda_fecho(), public.valida_registo(), public.valida_pagamento() from public, anon, authenticated;
revoke execute on function public.resumo_financeiro(text,text), public.passar_modulo(text,text,jsonb,jsonb), public.portal_confirmar_bi(text), public.portal_dados(), public.acesso_turma(date,text) from public, anon;
grant execute on function public.resumo_financeiro(text,text), public.passar_modulo(text,text,jsonb,jsonb), public.portal_confirmar_bi(text), public.portal_dados(), public.acesso_turma(date,text) to authenticated;
revoke execute on function public.pratica_livre(text,date) from public, anon, authenticated;
-- A activação da 007 não contava tentativas: fica só a nova.
revoke execute on function public.portal_activar(text) from authenticated;
commit;
