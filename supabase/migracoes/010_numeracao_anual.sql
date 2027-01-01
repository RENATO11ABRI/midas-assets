-- 010 — Numeração anual por tipo de documento (MIDAS-BD-005).
-- ESTADO: APLICADA na base oficial a 1 Jan 2027, 16h51, depois da 011 (texto do commit 919676c). Corre depois da 006 à 009.
-- Ordem da Direcção (1 Jan 2027): cada documento tem a sua contagem, que recomeça em 000001 em cada ano civil,
-- pelo ano da emissão em Luanda, igual para todas as unidades. Nada do que já foi emitido muda.
--
--   REC recibo            pagamentos.recibo        só quando a Direcção confirma
--   TAL talão provisório  pagamentos.talao         ao registar um pagamento por confirmar
--   MIDAS estudante       estudantes.matricula     uma vez na vida do estudante
--   MAT matrícula         estudantes.numMatricula
--   CX fecho de caixa     fechos.numero            só o fecho do dia (o resumo de um funcionário não fecha)
--   DEC declaração        registos.numero          tipo «documento», tipoDocumento «Declaração»
--   EST estágio           registos.numero (colocação) e estagios.numero
--
-- O número é posto pela base na mesma transacção que grava o documento: se a gravação falha, o número não se
-- gasta; dois postos ao mesmo tempo nunca recebem o mesmo. A contagem nunca anda para trás, por isso o número
-- de um documento anulado ou apagado não volta a sair.
-- Não altera documentos existentes. Reversão: reverter/010_reverter.sql.
begin;

-- 1) CONTAGEM ------------------------------------------------------------------
create table if not exists public.numeracao (
  serie text   not null check (serie in ('REC','TAL','MIDAS','MAT','CX','DEC','EST')),
  ano   int    not null check (ano between 2000 and 2999),
  valor bigint not null check (valor >= 0),
  primary key (serie, ano)
);
alter table public.numeracao enable row level security;
revoke all on public.numeracao from public, anon, authenticated;
grant select on public.numeracao to authenticated;
drop policy if exists p_numeracao_sel on public.numeracao;
create policy p_numeracao_sel on public.numeracao for select to authenticated using ((select public.e_equipa()));

create or replace function public.ano_emissao()
returns int language sql stable set search_path = public as $$
  select extract(year from now() at time zone 'Africa/Luanda')::int
$$;

-- Dá o número seguinte. A linha fica presa até ao fim da transacção: quem vier a seguir espera.
create or replace function public.numero_seguinte(p_serie text)
returns text language plpgsql security definer set search_path = public as $$
declare a int := public.ano_emissao(); n bigint;
begin
  insert into public.numeracao as c (serie, ano, valor) values (p_serie, a, 1)
  on conflict (serie, ano) do update set valor = c.valor + 1 returning valor into n;
  return p_serie || '-' || a || '-' || lpad(n::text, greatest(6, length(n::text)), '0');
end $$;

-- Um número que já vem com o documento (importação, reposição de cópia) fica gasto: a contagem passa-lhe à frente.
create or replace function public.numero_gasto(p_serie text, p_numero text)
returns void language plpgsql security definer set search_path = public as $$
declare m text[] := regexp_match(p_numero, '^' || p_serie || '-(2\d{3})-(\d{1,12})$');
begin
  if m is null then return; end if;                                           -- numeração antiga, de outro formato
  if m[1]::int > public.ano_emissao() then raise exception 'O número % é de um ano que ainda não começou.', p_numero; end if;
  insert into public.numeracao as c (serie, ano, valor) values (p_serie, m[1]::int, m[2]::bigint)
  on conflict (serie, ano) do update set valor = greatest(c.valor, excluded.valor);
end $$;

-- Arranque: o que já existe conta como gasto. Repetir a migração não recua nada.
select public.numero_gasto('MIDAS', dados->>'matricula')    from public.estudantes;
select public.numero_gasto('MAT',   dados->>'numMatricula') from public.estudantes;
select public.numero_gasto('REC',   dados->>'recibo')       from public.pagamentos;
select public.numero_gasto('TAL',   dados->>'talao')        from public.pagamentos;
select public.numero_gasto('CX',    dados->>'numero')       from public.fechos;
select public.numero_gasto('DEC',   dados->>'numero')       from public.registos where dados->>'tipo' = 'documento';
select public.numero_gasto('EST',   dados->>'numero')       from public.registos where dados->>'tipo' = 'colocacao';
select public.numero_gasto('EST',   dados->>'numero')       from public.estagios;

-- 2) CONSERVAR: um número emitido não muda nem desaparece ------------------------
-- Corre ANTES da valida_pagamento (ordem alfabética dos gatilhos).
create or replace function public.conserva_numero()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text; antes text; agora text;
begin
  if auth.uid() is null then return new; end if;                               -- manutenção no servidor
  foreach k in array tg_argv loop
    antes := nullif(trim(old.dados->>k), ''); agora := nullif(trim(new.dados->>k), '');
    if agora is not null and agora is distinct from antes then
      raise exception 'O número de um documento não se altera (%).', coalesce(antes, 'é dado pela base'); end if;
    new.dados := new.dados - k;
    if old.dados ? k then new.dados := new.dados || jsonb_build_object(k, old.dados->k); end if;
  end loop;
  return new;
end $$;

-- 3) ATRIBUIR ------------------------------------------------------------------
-- Corre DEPOIS da valida_pagamento e da guarda_fecho: só gasta número o que já foi aceite.
create or replace function public.atribui_numero()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  livre boolean := auth.uid() is null or public.e_direccao();                  -- pode trazer número: importação e reposição
  d jsonb := new.dados; existe boolean; conf boolean; anul boolean; m text[];
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('numero:' || tg_table_name));         -- dois envios do mesmo documento: um de cada vez. Um bloqueio por tabela: por linha esgotava a memória em envios de milhares
    execute format('select exists (select 1 from public.%I where id = $1)', tg_table_name) into existe using new.id;
    if existe then return new; end if;                                         -- reenvio do mesmo documento
  end if;

  if tg_table_name = 'pagamentos' then
    conf := coalesce((d->>'confirmado')::boolean, true); anul := coalesce((d->>'anulado')::boolean, false);
    if tg_op = 'INSERT' then
      if not livre or coalesce(trim(d->>'recibo'), '') = '' then d := d - 'recibo'; end if;
      if not livre or coalesce(trim(d->>'talao'), '') = '' then d := d - 'talao'; end if;
      if d ? 'recibo' then perform public.numero_gasto('REC', d->>'recibo'); end if;
      if d ? 'talao' then perform public.numero_gasto('TAL', d->>'talao'); end if;
      if not (d ? 'recibo' or d ? 'talao') and not conf then d := d || jsonb_build_object('talao', public.numero_seguinte('TAL')); end if;
      if not (d ? 'recibo') and conf and not anul then d := d || jsonb_build_object('recibo', public.numero_seguinte('REC')); end if;
    -- A Direcção confirmou agora. Um talão anulado antes disso nunca chega a recibo.
    elsif conf and not anul and not coalesce((old.dados->>'confirmado')::boolean, true) and coalesce(trim(d->>'recibo'), '') = '' then
      d := d || jsonb_build_object('recibo', public.numero_seguinte('REC'));
    end if;

  elsif tg_table_name = 'estudantes' then                                      -- só INSERT
    -- A Secretaria importa estudantes com o número de anos anteriores; os deste ano saem daqui.
    m := regexp_match(coalesce(d->>'matricula', ''), '^MIDAS-(2\d{3})-\d+$');
    if coalesce(trim(d->>'matricula'), '') = '' or (not livre and m is not null and m[1]::int >= public.ano_emissao()) then
      d := d || jsonb_build_object('matricula', public.numero_seguinte('MIDAS'));
    else perform public.numero_gasto('MIDAS', d->>'matricula'); end if;
    if not livre or coalesce(trim(d->>'numMatricula'), '') = '' then d := d || jsonb_build_object('numMatricula', public.numero_seguinte('MAT'));
    else perform public.numero_gasto('MAT', d->>'numMatricula'); end if;

  else                                                                         -- fechos, estagios, registos: campo «numero»
    declare s text := case
      when tg_table_name = 'fechos' and coalesce(d->>'funcionario', 'Todos') in ('', 'Todos') then 'CX'
      when tg_table_name = 'estagios' then 'EST'
      when tg_table_name = 'registos' and d->>'tipo' = 'colocacao' then 'EST'
      when tg_table_name = 'registos' and d->>'tipo' = 'documento' and d->>'tipoDocumento' = 'Declaração' then 'DEC' end;
    begin
      if s is null then return new; end if;
      if coalesce(trim(d->>'numero'), '') = '' or (tg_op = 'INSERT' and not livre) then d := d || jsonb_build_object('numero', public.numero_seguinte(s));
      elsif tg_op = 'INSERT' then perform public.numero_gasto(s, d->>'numero'); end if;
    end;
  end if;
  new.dados := d;
  return new;
end $$;
revoke all on function public.numero_seguinte(text), public.numero_gasto(text, text), public.ano_emissao(), public.conserva_numero(), public.atribui_numero()
  from public, anon, authenticated;

drop trigger if exists a_conserva_numero on public.estudantes;
drop trigger if exists a_conserva_numero on public.pagamentos;
drop trigger if exists a_conserva_numero on public.fechos;
drop trigger if exists a_conserva_numero on public.estagios;
drop trigger if exists a_conserva_numero on public.registos;
create trigger a_conserva_numero before update on public.estudantes for each row execute function public.conserva_numero('matricula', 'numMatricula');
create trigger a_conserva_numero before update on public.pagamentos for each row execute function public.conserva_numero('recibo', 'talao');
create trigger a_conserva_numero before update on public.fechos     for each row execute function public.conserva_numero('numero');
create trigger a_conserva_numero before update on public.estagios   for each row execute function public.conserva_numero('numero');
create trigger a_conserva_numero before update on public.registos   for each row
  when (old.dados->>'tipo' in ('documento','colocacao')) execute function public.conserva_numero('numero');

drop trigger if exists z_atribui_numero on public.estudantes;
drop trigger if exists z_atribui_numero on public.pagamentos;
drop trigger if exists z_atribui_numero on public.fechos;
drop trigger if exists z_atribui_numero on public.estagios;
drop trigger if exists z_atribui_numero on public.registos;
drop trigger if exists z_atribui_numero_alterado on public.registos;
create trigger z_atribui_numero before insert on public.estudantes for each row execute function public.atribui_numero();
create trigger z_atribui_numero before insert or update on public.pagamentos for each row execute function public.atribui_numero();
create trigger z_atribui_numero before insert on public.fechos for each row execute function public.atribui_numero();
create trigger z_atribui_numero before insert on public.estagios for each row execute function public.atribui_numero();
create trigger z_atribui_numero before insert on public.registos for each row
  when (new.dados->>'tipo' in ('documento','colocacao')) execute function public.atribui_numero();
-- Um pedido que passa de «Certificado» a «Declaração» ganha número nesse momento.
create trigger z_atribui_numero_alterado before update on public.registos for each row
  when (new.dados->>'tipo' = 'documento' and new.dados->>'tipoDocumento' = 'Declaração' and old.dados->>'tipoDocumento' is distinct from 'Declaração')
  execute function public.atribui_numero();

-- 4) SEM REPETIDOS: a base recusa mesmo que alguém escreva directamente -----------
create unique index if not exists numero_talao_unico     on public.pagamentos ((dados->>'talao'))        where dados->>'talao' is not null;
create unique index if not exists numero_matricula_unico on public.estudantes ((dados->>'numMatricula')) where dados->>'numMatricula' is not null;
create unique index if not exists numero_fecho_unico     on public.fechos     ((dados->>'numero'))       where dados->>'numero' is not null;
create unique index if not exists numero_estagio_unico   on public.estagios   ((dados->>'numero'))       where dados->>'numero' is not null;
create unique index if not exists numero_registo_unico   on public.registos   ((dados->>'tipo'), (dados->>'numero'))
  where dados->>'tipo' in ('documento','colocacao') and dados->>'numero' is not null;

-- 5) CONTADOR ANTIGO ------------------------------------------------------------
-- Uma página antiga aberta num posto deixa de conseguir números da contagem velha.
create or replace function public.proximo_contador(p_tipo text)
returns bigint language plpgsql security definer set search_path = public as $$
begin
  if public.meu_perfil() is null then raise exception 'Sem permissão para gerar números.' using errcode = '42501'; end if;
  raise exception 'Esta página está desactualizada: feche-a e volte a abrir o sistema.' using errcode = '0A000';
end $$;
revoke all on function public.proximo_contador(text) from public, anon;
grant execute on function public.proximo_contador(text) to authenticated;
commit;
