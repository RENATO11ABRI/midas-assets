-- AUD-04, AUD-05 e AUD-11: ensaio numa base vazia e isolada com as migrações 001 a 019. Só dados fictícios. Nunca correr na base oficial nem no midas-staging.
-- Resultado a 2 Jan 2027: A aceite; B recusado; C aceite; D, E e F aceites com o dia fechado; G recusado; H os dois bónus pagos; I as quatro operações na auditoria.
\pset tuples_only on
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000001','d@teste.local'),('00000000-0000-4000-8000-000000000002','s@teste.local');
update public.configuracoes set dados = dados || '{"unidades":["Zango 2","Viana","Cazenga"]}' where id=1;
insert into public.perfis(id) select id from auth.users on conflict do nothing;
update public.perfis set ativo=true, perfil='directora', nome='Direccao T' where id::text like '%0001';
update public.perfis set ativo=true, perfil='secretaria', unidade='Zango 2', nome='Secretaria T' where id::text like '%0002';
select id,perfil,unidade from public.perfis;
create table public._dia as select (now() at time zone 'Africa/Luanda')::date::text d; grant select on public._dia to authenticated;
insert into public.estudantes(id,dados) values('e1','{"nome":"TESTE","unidade":"Zango 2"}');
set role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',false);
\echo A despesa 5.000.000 sem comprovativo, pela Secretaria
insert into public.registos(id,dados) select 'dx', jsonb_build_object('tipo','despesa','unidade','Zango 2','data',d,'valor',5000000,'categoria','Material','forma','Numerário do caixa','descricao','x') from _dia;
\echo B fecho pela Secretaria
insert into public.fechos(id,dados) select 'f0', jsonb_build_object('data',d,'unidade','Zango 2','funcionario','Todos','totalGeral',0) from _dia;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',false);
\echo C fecho pela Direccao
insert into public.fechos(id,dados) select 'f1', jsonb_build_object('data',d,'unidade','Zango 2','funcionario','Todos','totalGeral',0) from _dia;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',false);
\echo D Secretaria muda o valor depois do fecho
update public.registos set dados = dados||'{"valor":1}' where id='dx';
\echo E Secretaria apaga depois do fecho
delete from public.registos where id='dx';
\echo F nova despesa em dia fechado
insert into public.registos(id,dados) select 'dy', jsonb_build_object('tipo','despesa','unidade','Zango 2','data',d,'valor',7000,'categoria','Material','forma','Depósito','descricao','y') from _dia;
\echo G despesa noutra unidade
insert into public.registos(id,dados) values('dz','{"tipo":"despesa","unidade":"Viana","valor":1}');
\echo H bonus: indicado repetido
insert into public.registos(id,dados) select 'i'||n, '{"tipo":"indicacao","unidade":"Zango 2","estudanteId":"e1","indicado":"Maria Ficticia","valorBonus":10000,"estado":"Pendente"}' from generate_series(1,2) n;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',false);
update public.registos set dados=dados||'{"estado":"Pago"}' where id in('i1','i2');
reset role;
\echo I o que ficou na auditoria
select tabela,registo_id,accao,utilizador_nome from public.auditoria where registo_id in('dx','dy') order by quando;
select column_name from information_schema.columns where table_name='auditoria' and table_schema='public';
