-- ============================================================================
-- correccoes-auditoria.sql — Auditoria de 1 Jan 2027
-- Não apaga dados. Testado numa cópia isolada; POR APLICAR na base real.
-- Corre DEPOIS das migrações 001 a 004. Fecha o que elas deixaram aberto: contas
-- auto-registadas activas, Secretaria a alterar valores de pagamentos, fechos falsos,
-- pagamentos negativos ou repetidos, e edições simultâneas que se apagam.
-- ============================================================================
begin;

-- 1) Perfis: professor e delegado passam a existir; cada pessoa da Secretaria tem uma unidade.
alter table public.perfis drop constraint if exists perfis_perfil_check;
alter table public.perfis add constraint perfis_perfil_check
  check (perfil in ('admin','directora','secretaria','financeiro','coordenador','professor','delegado'));
alter table public.perfis add column if not exists unidade text;

-- 2) Só contas ACTIVAS têm perfil. Contas novas nascem inactivas.
create or replace function public.meu_perfil() returns text language sql stable security definer set search_path = public as $$
  select perfil from public.perfis where id = auth.uid() and ativo $$;
create or replace function public.e_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select perfil = 'admin' from public.perfis where id = auth.uid() and ativo), false) $$;
create or replace function public.minha_unidade() returns text language sql stable security definer set search_path = public as $$
  select nullif(unidade,'') from public.perfis where id = auth.uid() and ativo $$;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, perfil, ativo)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email), 'secretaria', false)
  on conflict (id) do nothing;
  return new;
end $$;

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
create policy le on public.configuracoes for select using ((select public.meu_perfil()) is not null);
create policy le on public.contadores    for select using ((select public.meu_perfil()) is not null);
create policy le on public.cursos        for select using ((select public.meu_perfil()) is not null);
create policy le on public.emolumentos   for select using ((select public.meu_perfil()) is not null);
create policy le on public.mensagens     for select using ((select public.meu_perfil()) in ('admin','directora','secretaria'));
create policy le on public.leads         for select using ((select public.meu_perfil()) in ('admin','directora','secretaria'));
create policy le on public.lixo          for select using ((select public.meu_perfil()) in ('admin','directora'));
create policy le on public.estagios      for select using ((select public.meu_perfil()) in ('admin','directora','secretaria','coordenador'));
create policy le on public.fechos        for select using ((select public.meu_perfil()) in ('admin','directora','secretaria','financeiro'));
create policy le on public.estudantes    for select using ((select public.meu_perfil()) in ('admin','directora','secretaria','financeiro','coordenador') and ((select public.unidade_restrita()) is null or dados->>'unidade' = (select public.unidade_restrita())));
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
create policy altera on public.pagamentos for update using ((select public.meu_perfil()) in ('admin','directora')) with check ((select public.meu_perfil()) in ('admin','directora'));
-- Sem política de DELETE: um pagamento nunca se apaga, anula-se com motivo.

-- 5) Regras do dinheiro garantidas pela base.
create or replace function public.valida_pagamento() returns trigger language plpgsql security definer set search_path = public as $$
declare v numeric; dia date; dir boolean;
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
    if exists (select 1 from public.fechos where left(dados->>'data',10) = dia::text and coalesce(dados->>'funcionario','Todos') in ('','Todos')) then
      raise exception 'O caixa do dia % já está fechado.', dia; end if;
    if not dir then  -- só a Direcção confirma
      new.dados := (new.dados - 'confirmadoPor' - 'confirmadoEm') || '{"confirmado": false}'::jsonb; end if;
  else
    if new.dados->>'recibo' is distinct from old.dados->>'recibo' or new.dados->>'valorPago' is distinct from old.dados->>'valorPago'
       or new.dados->>'estudanteId' is distinct from old.dados->>'estudanteId' or left(new.dados->>'data',10) is distinct from left(old.dados->>'data',10) then
      raise exception 'Um pagamento registado não se altera: anula-se com motivo e regista-se outro.'; end if;
    if coalesce((old.dados->>'anulado')::boolean,false) and not coalesce((new.dados->>'anulado')::boolean,false) then raise exception 'Um pagamento anulado não volta a valer.'; end if;
    if coalesce((new.dados->>'anulado')::boolean,false) and coalesce(trim(new.dados->>'motivoAnulacao'),'') = '' then raise exception 'A anulação exige motivo.'; end if;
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

-- 7) Nada disto é para visitantes sem conta.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.meu_perfil(), public.e_admin(), public.minha_unidade(), public.unidade_restrita(), public.proximo_contador(text), public.fundir_estudante(text,jsonb) to authenticated;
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
