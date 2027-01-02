-- Teste da migração 009, só numa RÉPLICA (dados fictícios; tudo é desfeito no fim). A primeira falha pára com erro.
-- Correr: psql -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/009_fecho_por_unidade.teste.sql
\set QUIET on
begin;
-- Esta bateria usa pagamentos incompletos e sem forma de propósito. Com a 021 aplicada, essa regra (que tem bateria própria) fica desligada só aqui dentro.
do $$ begin if exists (select 1 from pg_trigger where tgname = 'x_integral') then alter table public.pagamentos disable trigger x_integral; end if; end $$;
-- As datas e os estágios desta bateria são fixos; as regras da 016 sobre eles têm testes próprios.
do $$ declare t record; begin for t in select tgname, tgrelid::regclass::text r from pg_trigger where tgname in ('guarda_data_pagamento', 'fecha_estagios') loop
  execute format('alter table %s disable trigger %I', t.r, t.tgname); end loop; end $$;
create schema teste9; grant usage on schema teste9 to authenticated;
create function teste9.v(nome text, n int, q text, espera text) returns void language plpgsql as $$ declare r text; begin
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-9000-00000000000' || n)::text, true);
  begin execute 'set local role authenticated'; execute q into r; r := coalesce(r, '(nada)'); exception when others then r := 'ERRO ' || sqlerrm; end;
  execute 'reset role';
  if r !~ espera then raise exception 'FALHA: % → %', nome, r; end if; raise notice 'ok  %', nome; end $$;
create function teste9.pag(id text, un text, valor int, extra text default '{}') returns text language sql as $$
  select format('insert into public.pagamentos(id,dados) values (%L,%L) returning id', id, jsonb_build_object('recibo','R'||id,'estudanteId',case un when 'Viana' then 't9_v' else 't9_z' end,'unidade',un,'valorPago',valor,'data','2026-11-03T10:00:00') || extra::jsonb) $$;
create function teste9.fec(id text, un text, total int, extra text default '{}') returns text language sql as $$
  select format('insert into public.fechos(id,dados) values (%L,%L) returning dados::text', id, jsonb_build_object('data','2026-11-03','funcionario','Todos','totalGeral',total,'fechadoEm',to_char(now() at time zone 'Africa/Luanda','YYYY-MM-DD"T"HH24:MI:SS'),'fechadoPor','Falso') || case when un is null then '{}'::jsonb else jsonb_build_object('unidade',un) end || extra::jsonb) $$;
insert into auth.users (id, email, raw_app_meta_data) select ('00000000-0000-4000-9000-00000000000' || n)::uuid, 't9_' || n || '@teste.local', jsonb_strip_nulls(jsonb_build_object('perfil', p, 'unidade', u))
  from (values (1,'directora',null),(2,'secretaria','Zango 2'),(3,'secretaria','Viana')) v(n,p,u);
insert into public.estudantes (id, dados) values ('t9_z','{"nome":"TESTE Z","matricula":"T9-Z","unidade":"Zango 2"}'), ('t9_v','{"nome":"TESTE V","matricula":"T9-V","unidade":"Viana"}');

select teste9.v('Zango recebe', 2, teste9.pag('z1','Zango 2',1000), '^z1$');
select teste9.v('Viana recebe', 3, teste9.pag('v1','Viana',700), '^v1$');
select teste9.v('Não fecha com talão por confirmar', 1, teste9.fec('f1','Zango 2',1000), '^ERRO Há 1');
select teste9.v('Direcção confirma', 1, 'update public.pagamentos set dados = dados || ''{"confirmado":true}'' where id = ''z1'' returning id', '^z1$');
select teste9.v('Total que não bate certo por 1 Kz é recusado', 1, teste9.fec('f1','Zango 2',1001), '^ERRO O fecho não bate certo');
select teste9.v('Secretaria não fecha', 2, teste9.fec('f1','Zango 2',1000), '^ERRO');
select teste9.v('Fecha só o Zango; o autor é quem entrou', 1, teste9.fec('f1','Zango 2',1000), 't9_1@teste.local');
select teste9.v('Zango fechado não recebe', 2, teste9.pag('z2','Zango 2',5), '^ERRO O caixa');
select teste9.v('Viana continua aberta', 3, teste9.pag('v2','Viana',300), '^v2$');
select teste9.v('Secretaria do Zango não anula depois do fecho', 2, 'update public.pagamentos set dados = dados || ''{"anulado":true,"valorPago":0,"valorOriginal":1000,"motivoAnulacao":"engano"}'' where id = ''z1'' returning id', '^ERRO O caixa');
select teste9.v('Secretaria de Viana ainda anula', 3, 'update public.pagamentos set dados = dados || ''{"anulado":true,"valorPago":0,"valorOriginal":300,"motivoAnulacao":"engano"}'' where id = ''v2'' returning id', '^v2$');
select teste9.v('O Zango não fecha duas vezes', 1, teste9.fec('f2','Zango 2',1000), '^ERRO O caixa do dia');
select teste9.v('Não se fecha «Todas» por cima do Zango', 1, teste9.fec('f2','Todas',1700), '^ERRO O caixa do dia');
select teste9.v('Reenvio do mesmo fecho não duplica', 1, teste9.fec('f1','Zango 2',1000), '^ERRO duplicate');
select teste9.v('Um fecho não se altera', 1, 'update public.fechos set dados = dados || ''{"totalGeral":1}'' where id = ''f1'' returning id', '^ERRO Um fecho guardado');
select teste9.v('Nota do fecho pode mudar', 1, 'update public.fechos set dados = dados || ''{"observacoes":"x"}'' where id = ''f1'' returning id', '^f1$');
select teste9.v('Viana não vê o fecho do Zango', 3, 'select count(*) from public.fechos', '^0$');
select teste9.v('Zango vê o seu', 2, 'select count(*) from public.fechos', '^1$');
select teste9.v('Direcção confirma Viana', 1, 'update public.pagamentos set dados = dados || ''{"confirmado":true}'' where id = ''v1'' returning id', '^v1$');
select teste9.v('Fecha Viana; o anulado não conta', 1, teste9.fec('f3','Viana',700), 'Viana');
select teste9.v('Importação de histórico entra como estava', 1, teste9.fec('f4',null,5,'{"data":"2026-10-01","importacao":true}'), 'importacao');
select teste9.v('Fecho antigo sem unidade fecha todas', 3, teste9.pag('v3','Viana',5,'{"data":"2026-10-01"}'), '^ERRO O caixa');
select teste9.v('Cópia antiga repõe-se como estava', 1, teste9.fec('f5','Viana',5,'{"data":"2026-09-01","fechadoEm":"2026-09-01T18:00:00"}'), 'Viana');
select teste9.v('Direcção reabre', 1, 'delete from public.fechos where id = ''f1'' returning id', '^f1$');
select teste9.v('Zango volta a receber', 2, teste9.pag('z3','Zango 2',5), '^z3$');
select teste9.v('Ninguém chama a função interna', 2, 'select public.caixa_fechado(''2026-11-03'',''Viana'')::text', '^ERRO permission');
select teste9.v('Direcção repõe um anulado completo', 1, teste9.pag('a1','Viana',0,'{"data":"2026-10-02","anulado":true,"valorOriginal":900,"motivoAnulacao":"engano"}'), '^a1$');
select teste9.v('Secretaria não o pode fazer', 3, teste9.pag('a2','Viana',0,'{"data":"2026-10-02","anulado":true,"valorOriginal":900,"motivoAnulacao":"engano"}'), '^ERRO Um pagamento não nasce');
select teste9.v('Anulado com valor a contar é recusado', 1, teste9.pag('a2','Viana',900,'{"data":"2026-10-02","anulado":true,"valorOriginal":900,"motivoAnulacao":"engano"}'), '^ERRO Um pagamento anulado só');
rollback;
