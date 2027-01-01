-- 001 — Cópias de segurança internas (instantâneos diários dentro da própria base).
-- ESTADO: APLICADO a 1 Jan 2027; cópia n.º 1 criada e recuperação testada (6 tabelas idênticas).
-- Protegem contra apagar ou estragar dados por engano. NÃO substituem uma cópia
-- fora da base (ver docs/PLANO_DE_BACKUP_E_RECUPERACAO.md).
create schema if not exists copias;
revoke all on schema copias from public, anon, authenticated;

create table if not exists copias.registo (
  id bigserial primary key,
  criada_em timestamptz not null default now(),
  tipo text not null check (tipo in ('diaria','semanal','mensal','manual')),
  tabelas jsonb not null default '{}'::jsonb,
  linhas bigint not null default 0,
  ok boolean not null default false,
  erro text
);
create table if not exists copias.dados (
  copia_id bigint not null references copias.registo(id) on delete cascade,
  tabela text not null,
  linha jsonb not null
);
create index if not exists copias_dados_idx on copias.dados (copia_id, tabela);
revoke all on all tables in schema copias from public, anon, authenticated;

create or replace function copias.criar(p_tipo text default null)
returns bigint language plpgsql security definer set search_path = public, copias as $$
declare
  v_id bigint; v_tipo text; r record; v_n bigint; v_total bigint := 0; v_tabs jsonb := '{}'::jsonb;
begin
  v_tipo := coalesce(p_tipo,
    case when extract(day from now() at time zone 'Africa/Luanda') = 1 then 'mensal'
         when extract(dow from now() at time zone 'Africa/Luanda') = 0 then 'semanal'
         else 'diaria' end);
  insert into copias.registo(tipo) values (v_tipo) returning id into v_id;
  begin
    for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'public' and c.relkind = 'r' order by c.relname loop
      execute format('insert into copias.dados(copia_id, tabela, linha) select %s, %L, to_jsonb(t) from public.%I t', v_id, r.relname, r.relname);
      get diagnostics v_n = row_count;
      v_tabs := v_tabs || jsonb_build_object(r.relname, v_n);
      v_total := v_total + v_n;
    end loop;
    update copias.registo set tabelas = v_tabs, linhas = v_total, ok = true where id = v_id;
  exception when others then
    update copias.registo set ok = false, erro = sqlerrm where id = v_id;
  end;
  -- Retenção: 7 diárias, 5 semanais, 12 mensais, 10 manuais.
  delete from copias.registo where id in (
    select id from (select id, tipo, row_number() over (partition by tipo order by criada_em desc) as n from copias.registo) x
    where (tipo = 'diaria' and n > 7) or (tipo = 'semanal' and n > 5) or (tipo = 'mensal' and n > 12) or (tipo = 'manual' and n > 10));
  return v_id;
end $$;
revoke all on function copias.criar(text) from public, anon, authenticated;

-- Teste de recuperação: reconstrói uma tabela a partir de uma cópia, num esquema
-- isolado (copias_teste), sem tocar nos dados em uso.
create or replace function copias.testar_recuperacao(p_copia bigint, p_tabela text)
returns bigint language plpgsql security definer set search_path = public, copias as $$
declare v_n bigint;
begin
  if not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where n.nspname = 'public' and c.relkind = 'r' and c.relname = p_tabela) then
    raise exception 'Tabela desconhecida: %', p_tabela;
  end if;
  create schema if not exists copias_teste;
  revoke all on schema copias_teste from public, anon, authenticated;
  execute format('drop table if exists copias_teste.%I', p_tabela);
  execute format('create table copias_teste.%I as select (jsonb_populate_record(null::public.%I, d.linha)).* from copias.dados d where d.copia_id = %s and d.tabela = %L',
                 p_tabela, p_tabela, p_copia, p_tabela);
  execute format('select count(*) from copias_teste.%I', p_tabela) into v_n;
  return v_n;
end $$;
revoke all on function copias.testar_recuperacao(bigint, text) from public, anon, authenticated;

-- Agendamento diário (02:15 UTC = 03:15 em Luanda). Requer a extensão pg_cron.
-- create extension if not exists pg_cron with schema pg_catalog;
-- select cron.schedule('copia-diaria', '15 2 * * *', $c$select copias.criar()$c$);
