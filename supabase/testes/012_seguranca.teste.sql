-- Evidências de segurança da base (MIDAS-SEG-010), só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/012_seguranca.teste.sql
begin;
-- Esta bateria usa pagamentos incompletos e sem forma de propósito. Com a 021 aplicada, essa regra (que tem bateria própria) fica desligada só aqui dentro.
do $$ begin if exists (select 1 from pg_trigger where tgname = 'x_integral') then alter table public.pagamentos disable trigger x_integral; end if; end $$;
-- As datas e os estágios desta bateria são fixos; as regras da 016 sobre eles têm testes próprios.
do $$ declare t record; begin for t in select tgname, tgrelid::regclass::text r from pg_trigger where tgname in ('guarda_data_pagamento', 'fecha_estagios') loop
  execute format('alter table %s disable trigger %I', t.r, t.tgname); end loop; end $$;
create schema teste; grant usage on schema teste to anon, authenticated;
create function teste.sou(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000001201' || n, 'role', 'authenticated')::text, true) $$;
create function teste.tenta(q text) returns text language plpgsql as $$ declare n int; begin execute q; get diagnostics n = row_count; return n::text; exception when others then return 'ERRO ' || sqlerrm; end $$;
create function teste.le(q text) returns text language plpgsql as $$ declare r text; begin execute q into r; return coalesce(r, '-'); exception when others then return 'ERRO ' || sqlerrm; end $$;
create function teste.igual(nome text, obtido text, esperado text) returns void language plpgsql as $$ begin
  if obtido is distinct from esperado and not (esperado like 'ERRO%' and obtido like esperado || '%') then raise exception 'FALHA: % — esperado %, obtido %', nome, esperado, obtido; end if;
  raise notice 'ok  %', nome; end $$;
grant execute on all functions in schema teste to anon, authenticated;
-- No Supabase verdadeiro já é assim; a réplica simples não traz estas permissões.
grant usage on schema storage to authenticated; grant select, insert, update, delete on storage.objects to authenticated;

insert into auth.users (id, email, raw_app_meta_data) select ('00000000-0000-4000-8000-00000001201' || n)::uuid, 't012_' || n || '@teste.local', jsonb_strip_nulls(jsonb_build_object('perfil', p, 'unidade', u))
from (values (1,'admin',null),(2,'directora',null),(3,'secretaria','Zango 2'),(4,'secretaria','Viana'),(5,'financeiro',null)) v(n, p, u);
update public.perfis p set ativo = true, perfil = v.p, unidade = coalesce(v.u, ''), nome = 'TESTE ' || v.p from (values (1,'admin',null),(2,'directora',null),(3,'secretaria','Zango 2'),(4,'secretaria','Viana'),(5,'financeiro',null)) v(n, p, u)
  where p.id = ('00000000-0000-4000-8000-00000001201' || v.n)::uuid;
insert into public.estudantes (id, dados) values ('t012_a', '{"id":"t012_a","nome":"TESTE A","matricula":"T012-A","unidade":"Zango 2"}'), ('t012_b', '{"id":"t012_b","nome":"TESTE B","matricula":"T012-B","unidade":"Viana"}');

set local role authenticated;
-- Auditoria: toda a alteração deixa rasto, com quem a fez, e ninguém o altera.
select teste.sou(3);
select teste.igual('Secretaria regista um pagamento', teste.tenta($$insert into public.pagamentos(id, dados) values ('t012_p', '{"id":"t012_p","recibo":"T012-1","estudanteId":"t012_a","unidade":"Zango 2","valorPago":1000,"data":"2019-01-02","confirmado":false}')$$), '1');
select teste.igual('Secretaria corrige a ficha', teste.tenta($$update public.estudantes set dados = dados || '{"contacto":"900000000"}' where id = 't012_a'$$), '1');
select teste.sou(1);
select teste.igual('Auditoria: pagamento com autor e valor', teste.le($$select count(*) from public.auditoria where tabela = 'pagamentos' and registo_id = 't012_p' and accao = 'INSERT' and utilizador = '00000000-0000-4000-8000-000000012013' and utilizador_nome = 'TESTE secretaria' and dados->'dados'->>'valorPago' = '1000'$$), '1');
select teste.igual('Auditoria: correcção da ficha com autor', teste.le($$select count(*) from public.auditoria where tabela = 'estudantes' and registo_id = 't012_a' and accao = 'UPDATE' and utilizador = '00000000-0000-4000-8000-000000012013'$$), '1');
do $$ declare n int; q text; begin foreach n in array array[1, 2, 3, 5] loop perform teste.sou(n);
  foreach q in array array['insert into public.auditoria(tabela, registo_id, accao) values (''x'', ''x'', ''INSERT'')', 'update public.auditoria set registo_id = ''falso''', 'delete from public.auditoria', 'truncate public.auditoria', 'truncate public.pagamentos'] loop
    if teste.tenta(q) not like 'ERRO%' then raise exception 'FALHA: o perfil % não foi recusado (as regras podem ter deixado 0 linhas): %', n, q; end if; end loop;
  raise notice 'ok  Perfil % não escreve, não altera, não apaga e não esvazia a auditoria', n; end loop; end $$;

-- Isolamento entre unidades, comprovativos incluídos.
select teste.sou(4);
select teste.igual('Secretaria de Viana não vê o estudante do Zango 2', teste.le($$select count(*) from public.estudantes where id = 't012_a'$$), '0');
select teste.igual('… nem o pagamento', teste.le($$select count(*) from public.pagamentos where id = 't012_p'$$), '0');
select teste.igual('… nem o altera', teste.tenta($$update public.pagamentos set dados = dados || '{"valorPago":1}' where id = 't012_p'$$), '0');
select teste.igual('… nem junta um comprovativo ao pagamento', teste.tenta($$insert into storage.objects(bucket_id, name) values ('comprovativos', 't012_p/falso.pdf')$$), 'ERRO');
select teste.sou(3);
select teste.igual('Secretaria do Zango 2 junta o comprovativo', teste.tenta($$insert into storage.objects(bucket_id, name) values ('comprovativos', 't012_p/c.pdf')$$), '1');
select teste.igual('… e vê-o', teste.le($$select count(*) from storage.objects where name = 't012_p/c.pdf'$$), '1');
select teste.igual('… não o substitui', teste.tenta($$update storage.objects set name = 't012_p/d.pdf' where name = 't012_p/c.pdf'$$), '0');
select teste.igual('… e não confirma o próprio pagamento', teste.le($$with x as (update public.pagamentos set dados = dados || '{"confirmado":true}' where id = 't012_p' returning dados) select dados->>'confirmado' from x$$), 'ERRO');
select teste.sou(4);
select teste.igual('Viana não vê o comprovativo do Zango 2', teste.le($$select count(*) from storage.objects where name = 't012_p/c.pdf'$$), '0');

-- Conta desactivada com a sessão ainda aberta: perde tudo no pedido seguinte.
reset role; update public.perfis set ativo = false where id = '00000000-0000-4000-8000-000000012013'; set local role authenticated;
select teste.sou(3);
select teste.igual('Conta desactivada: não lê estudantes', teste.le('select count(*) from public.estudantes'), '0');
select teste.igual('… nem pagamentos', teste.le('select count(*) from public.pagamentos'), '0');
select teste.igual('… nem comprovativos', teste.le('select count(*) from storage.objects'), '0');
select teste.igual('… não regista pagamentos', teste.tenta($$insert into public.pagamentos(id, dados) values ('t012_z', '{"id":"t012_z","estudanteId":"t012_a","unidade":"Zango 2","valorPago":1}')$$), 'ERRO');
select teste.igual('… não se reactiva', teste.tenta('update public.perfis set ativo = true where id = auth.uid()'), '0');
reset role;
-- Sem sessão.
set local role anon; select set_config('request.jwt.claims', '{}', true);
do $$ declare t text; n int; begin for t in select tablename from pg_tables where schemaname = 'public' loop
  begin execute format('select count(*) from public.%I', t) into n; exception when insufficient_privilege then n := 0; end;
  if n <> 0 then raise exception 'FALHA: sem sessão lê %', t; end if; end loop; raise notice 'ok  Sem sessão não se lê nenhuma tabela'; end $$;
rollback;
