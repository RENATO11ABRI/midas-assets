-- Teste da migração 010, só numa RÉPLICA (dados fictícios; tudo é desfeito no fim). A primeira falha pára com erro.
-- Correr: psql -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/010_numeracao_anual.teste.sql
\set QUIET on
begin;
-- Esta bateria usa pagamentos incompletos e sem forma de propósito. Com a 021 aplicada, essa regra (que tem bateria própria) fica desligada só aqui dentro.
do $$ begin if exists (select 1 from pg_trigger where tgname = 'x_integral') then alter table public.pagamentos disable trigger x_integral; end if; end $$;
-- As datas e os estágios desta bateria são fixos; as regras da 016 sobre eles têm testes próprios.
do $$ declare t record; begin for t in select tgname, tgrelid::regclass::text r from pg_trigger where tgname in ('guarda_data_pagamento', 'fecha_estagios') loop
  execute format('alter table %s disable trigger %I', t.r, t.tgname); end loop; end $$;
create schema teste10; grant usage on schema teste10 to authenticated;
create function teste10.v(nome text, n int, q text, espera text) returns void language plpgsql as $$ declare r text; begin
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-a000-00000000000' || n)::text, true);
  begin execute 'set local role authenticated'; execute q into r; r := coalesce(r, '(nada)'); exception when others then r := 'ERRO ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  if r !~ espera then raise exception 'FALHA: % → %', nome, r; end if; raise notice 'ok  %', nome; end $$;
create function teste10.pag(id text, un text, extra text default '{}') returns text language sql as $$
  select format('insert into public.pagamentos(id,dados) values (%L,%L) returning coalesce(dados->>''talao'',''-'')||''|''||coalesce(dados->>''recibo'',''-'')', id,
    jsonb_build_object('estudanteId',case un when 'Viana' then 't10_v' else 't10_z' end,'unidade',un,'valorPago',1000,'data','2026-11-03T10:00:00') || extra::jsonb) $$;
create function teste10.est(id text, extra text default '{}') returns text language sql as $$
  select format('insert into public.estudantes(id,dados) values (%L,%L) returning (dados->>''matricula'')||''|''||(dados->>''numMatricula'')', id, '{"nome":"TESTE","unidade":"Zango 2"}'::jsonb || extra::jsonb) $$;
create function teste10.alt(tabela text, id text, d text) returns text language sql as $$
  select format('update public.%I set dados = dados || %L where id = %L returning coalesce(dados->>''talao'',''-'')||''|''||coalesce(dados->>''recibo'',''-'')||''|''||coalesce(dados->>''matricula'',''-'')||''|''||coalesce(dados->>''numero'',''-'')', tabela, d, id) $$;
-- Relógio do teste: a base diz em que ano se emite.
create function teste10.ano(a int) returns void language plpgsql as $$ begin
  execute format('create or replace function public.ano_emissao() returns int language sql stable set search_path = public as ''select %s''', a); end $$;
insert into auth.users (id, email, raw_app_meta_data) select ('00000000-0000-4000-a000-00000000000' || n)::uuid, 't10_' || n || '@teste.local', jsonb_strip_nulls(jsonb_build_object('perfil', p, 'unidade', u))
  from (values (1,'directora',null),(2,'secretaria','Zango 2'),(3,'secretaria','Viana'),(4,'professor','Viana')) v(n,p,u);
delete from public.numeracao;

-- O ano é o de Luanda, não o da base (UTC): às 23h30 de 31/12 em UTC já é ano novo em Luanda.
do $$ begin
  if public.ano_emissao() <> extract(year from now() at time zone 'Africa/Luanda')::int then raise exception 'FALHA: ano de Luanda'; end if;
  if extract(year from timestamptz '2026-12-31 23:30+00' at time zone 'Africa/Luanda') <> 2027 then raise exception 'FALHA: fuso de Luanda'; end if;
end $$;

-- 2026 -------------------------------------------------------------------------
select teste10.ano(2026);
select teste10.v('Estudante: número próprio e matrícula à parte', 2, teste10.est('t10_z'), '^MIDAS-2026-000001\|MAT-2026-000001$');
select teste10.v('Outra unidade continua a mesma contagem', 3, teste10.est('t10_v', '{"unidade":"Viana"}'), '^MIDAS-2026-000002\|MAT-2026-000002$');
select teste10.v('Talão ao registar, sem recibo', 2, teste10.pag('p1','Zango 2'), '^TAL-2026-000001\|-$');
select teste10.v('Viana recebe o talão seguinte', 3, teste10.pag('p2','Viana'), '^TAL-2026-000002\|-$');
select teste10.v('A Secretaria não escolhe o número', 2, teste10.pag('p3','Zango 2','{"recibo":"REC-2026-000777","talao":"TAL-2026-000777"}'), '^TAL-2026-000003\|-$');
select teste10.v('Gravação recusada', 2, teste10.pag('px','Zango 2','{"valorPago":0}'), '^ERRO Valor');
select teste10.v('A gravação recusada não gastou número', 2, teste10.pag('p4','Zango 2','{"recibo":""}'), '^TAL-2026-000004\|-$');
select teste10.v('Secretaria não confirma nem cria recibo', 2, teste10.alt('pagamentos','p1','{"confirmado":true}'), '^ERRO');
select teste10.v('Confirmação dá o recibo e guarda o talão', 1, teste10.alt('pagamentos','p2','{"confirmado":true}'), '^TAL-2026-000002\|REC-2026-000001\|');
select teste10.v('Confirmar outra vez conserva o recibo', 1, teste10.alt('pagamentos','p2','{"confirmado":true}'), '\|REC-2026-000001\|');
select teste10.v('Nem a Direcção muda o recibo', 1, teste10.alt('pagamentos','p2','{"recibo":"REC-2026-000050"}'), '^ERRO O número');
select teste10.v('Nem o talão', 1, teste10.alt('pagamentos','p2','{"talao":"TAL-2026-000050"}'), '^ERRO O número');
select teste10.v('Número em falta no envio é reposto', 1, 'update public.pagamentos set dados = dados - ''recibo'' - ''talao'' where id = ''p2'' returning (dados->>''talao'')||''|''||(dados->>''recibo'')', '^TAL-2026-000002\|REC-2026-000001$');
select teste10.v('Talão anulado nunca chega a recibo', 2, teste10.alt('pagamentos','p3','{"anulado":true,"valorPago":0,"valorOriginal":1000,"motivoAnulacao":"engano"}'), '^TAL-2026-000003\|-\|');
select teste10.v('Anulado não se confirma', 1, teste10.alt('pagamentos','p3','{"confirmado":true}'), '^ERRO');
select teste10.v('Recibo anulado conserva o número', 1, teste10.alt('pagamentos','p2','{"anulado":true,"valorPago":0,"valorOriginal":1000,"motivoAnulacao":"engano"}'), '\|REC-2026-000001\|');
select teste10.v('O recibo seguinte não reutiliza o anulado', 1, teste10.alt('pagamentos','p1','{"confirmado":true}'), '^TAL-2026-000001\|REC-2026-000002\|');
select teste10.v('Direcção regista já confirmado: recibo directo', 1, teste10.pag('p5','Viana','{"confirmado":true}'), '^-\|REC-2026-000003$');
select teste10.v('Reenvio do mesmo pagamento não gasta número', 2, 'insert into public.pagamentos(id,dados) select id, dados - ''talao'' from public.pagamentos where id = ''p4'' on conflict (id) do update set dados = public.pagamentos.dados returning dados->>''talao''', '^(TAL-2026-000004|ERRO Só a Direcção altera)');
select teste10.v('Contagem do talão intacta depois do reenvio', 1, 'select valor from public.numeracao where serie = ''TAL'' and ano = 2026', '^4$');
select teste10.v('O número do estudante não muda', 1, teste10.alt('estudantes','t10_z','{"matricula":"MIDAS-2026-000099"}'), '^ERRO O número');
select teste10.v('A ficha altera-se e conserva o número', 2, teste10.alt('estudantes','t10_z','{"contacto":"900000000"}'), '\|MIDAS-2026-000001\|');

-- Fecho, declaração e estágio
select teste10.v('Anula o que falta confirmar', 2, teste10.alt('pagamentos','p4','{"anulado":true,"valorPago":0,"valorOriginal":1000,"motivoAnulacao":"engano"}'), '^TAL');
create function teste10.fec(id text, un text, f text default 'Todos') returns text language sql as $$
  select format('insert into public.fechos(id,dados) values (%L,%L) returning coalesce(dados->>''numero'',''-'')', id, jsonb_build_object('data','2026-11-03','unidade',un,'funcionario',f,'totalGeral',1000)) $$;
select teste10.v('Fecho do Zango', 1, teste10.fec('f1','Zango 2'), '^CX-2026-000001$');
select teste10.v('Fecho repetido recusado', 1, teste10.fec('fx','Zango 2'), '^ERRO');
select teste10.v('Fecho de Viana: número seguinte, sem buraco', 1, teste10.fec('f2','Viana'), '^CX-2026-000002$');
select teste10.v('Resumo de um funcionário não gasta número', 1, teste10.fec('f3','Viana','Ana'), '^-$');
create function teste10.reg(id text, d text) returns text language sql as $$ select format('insert into public.registos(id,dados) values (%L,%L) returning coalesce(dados->>''numero'',''-'')', id, d) $$;
select teste10.v('Declaração', 2, teste10.reg('d1','{"tipo":"documento","estudanteId":"t10_z","tipoDocumento":"Declaração"}'), '^DEC-2026-000001$');
select teste10.v('Certificado não usa a contagem das declarações', 2, teste10.reg('d2','{"tipo":"documento","estudanteId":"t10_z","tipoDocumento":"Certificado"}'), '^-$');
select teste10.v('Certificado que passa a declaração ganha número', 2, teste10.alt('registos','d2','{"tipoDocumento":"Declaração"}'), 'DEC-2026-000002$');
select teste10.v('Número da declaração não muda', 1, teste10.alt('registos','d1','{"numero":"DEC-2026-000009"}'), '^ERRO O número');
select teste10.v('Estágio', 1, teste10.reg('e1','{"tipo":"colocacao","estudanteId":"t10_z","importado":true}'), '^EST-2026-000001$');
select teste10.v('Estágio do módulo antigo segue a mesma contagem', 1, 'insert into public.estagios(id,dados) values (''e2'',''{"estudanteId":"t10_z"}'') returning dados->>''numero''', '^EST-2026-000002$');
select teste10.v('Os outros registos ficam como estavam', 1, teste10.reg('a1','{"tipo":"aviso","titulo":"x"}'), '^-$');
select teste10.v('Declaração apagada', 1, 'delete from public.registos where id = ''d2'' returning id', '^d2$');
select teste10.v('O número apagado não volta a sair', 2, teste10.reg('d3','{"tipo":"documento","estudanteId":"t10_z","tipoDocumento":"Declaração"}'), '^DEC-2026-000003$');
select teste10.v('Pagamento por confirmar na passagem de ano', 3, teste10.pag('p6','Viana','{"data":"2026-11-04T10:00:00"}'), '^TAL-2026-000005\|-$');

-- Passagem para 2027, sem ninguém mexer em nada ------------------------------------
select teste10.ano(2027);
select teste10.v('2027 recomeça no 1: estudante', 2, teste10.est('t10_n'), '^MIDAS-2027-000001\|MAT-2027-000001$');
select teste10.v('2027 recomeça no 1: talão', 2, teste10.pag('q1','Zango 2','{"data":"2026-11-05T10:00:00"}'), '^TAL-2027-000001\|-$');
select teste10.v('Talão de 2026 confirmado em 2027: o recibo é do ano da emissão', 1, teste10.alt('pagamentos','p6','{"confirmado":true}'), '^TAL-2026-000005\|REC-2027-000001\|');
select teste10.v('O estudante de 2026 conserva o número', 2, teste10.alt('estudantes','t10_z','{"modulo":"2"}'), '\|MIDAS-2026-000001\|');
select teste10.v('2026 fica como estava', 1, 'select string_agg(serie || valor, '','' order by serie) from public.numeracao where ano = 2026', '^CX2,DEC3,EST2,MAT2,MIDAS2,REC3,TAL5$');

-- Importação e reposição de cópias
select teste10.v('Secretaria importa estudante antigo com o seu número', 2, teste10.est('i1','{"matricula":"MIDAS-2026-000040"}'), '^MIDAS-2026-000040\|MAT-2027-000002$');
select teste10.v('Secretaria não escolhe número deste ano', 2, teste10.est('i2','{"matricula":"MIDAS-2027-000500"}'), '^MIDAS-2027-000002\|');
select teste10.v('Número repetido é recusado', 1, teste10.est('i3','{"matricula":"MIDAS-2026-000040"}'), '^ERRO .*idx_est_matricula');
select teste10.v('Direcção repõe recibo; a contagem passa-lhe à frente', 1, teste10.pag('r1','Viana','{"data":"2026-11-06T10:00:00","confirmado":true,"recibo":"REC-2027-000009"}'), '^-\|REC-2027-000009$');
select teste10.v('Recibo seguinte ao reposto', 1, teste10.pag('r2','Viana','{"data":"2026-11-06T10:00:00","confirmado":true}'), '^-\|REC-2027-000010$');
select teste10.v('Número de um ano que não começou é recusado', 1, teste10.pag('r3','Viana','{"data":"2026-11-06T10:00:00","confirmado":true,"recibo":"REC-2028-000001"}'), '^ERRO .*ainda não começou');
select teste10.v('Talão antigo com recibo conserva-o ao confirmar', 1, teste10.pag('r4','Viana','{"data":"2026-11-06T10:00:00","confirmado":false,"recibo":"REC-2026-0042"}'), '^-\|REC-2026-0042$');
select teste10.v('… e não recebe outro', 1, teste10.alt('pagamentos','r4','{"confirmado":true}'), '^-\|REC-2026-0042\|');

-- Acessos
select teste10.v('Secretaria vê a contagem', 2, 'select count(*) > 0 from public.numeracao', '^true$');
select teste10.v('Ninguém mexe na contagem', 1, 'update public.numeracao set valor = 0 returning 1', '^ERRO permission denied');
select teste10.v('Ninguém pede números por fora', 1, 'select public.numero_seguinte(''REC'')', '^ERRO permission denied');
select teste10.v('Página antiga não recebe número', 2, 'select public.proximo_contador(''recibo'')', '^ERRO Esta página está desactualizada');
select teste10.v('Professor não cria estudante', 4, teste10.est('z9'), '^ERRO');
-- Mais de 999.999 documentos: o número cresce, não é cortado.
update public.numeracao set valor = 999999 where serie = 'MAT' and ano = 2027;
select teste10.v('Depois de 999999 vem 1000000', 2, teste10.est('g1'), '\|MAT-2027-1000000$');
do $$ begin raise notice 'TUDO CERTO: migração 010 validada nesta réplica.'; end $$;
rollback;
