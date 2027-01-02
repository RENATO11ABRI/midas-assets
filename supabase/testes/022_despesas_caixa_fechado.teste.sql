-- Testes da migração 022 (com 001 a 019 e 022), só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -Xq -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/022_despesas_caixa_fechado.teste.sql
\set QUIET on
begin;
create schema teste; grant usage on schema teste to authenticated;
create function teste.sou(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000002201' || n, 'role', 'authenticated')::text, true) $$;
create function teste.v(nome text, q text, esperado text) returns void language plpgsql as $$ declare r text; n int; begin
  begin execute q; get diagnostics n = row_count; r := 'ok ' || n; exception when others then r := sqlstate || ' ' || sqlerrm; end;
  if r not like esperado || '%' then raise exception 'FALHA: % — esperado %, obtido %', nome, esperado, r; end if; raise notice 'ok  %', nome; end $$;
create function teste.igual(nome text, a text, b text) returns void language plpgsql as $$ begin if a is distinct from b then raise exception 'FALHA: % — esperado %, obtido %', nome, b, a; end if; raise notice 'ok  %', nome; end $$;
create function teste.hoje() returns text language sql as $$ select (now() at time zone 'Africa/Luanda')::date::text $$;
create function teste.pag(p_id text, p_est text, x jsonb) returns text language sql as $$ select format('insert into public.pagamentos(id, dados) values (%L, %L)', p_id, jsonb_build_object('estudanteId', p_est, 'unidade', 'Viana', 'data', teste.hoje()) || x) $$;
create function teste.art(p_id text, p_est text, artigo text, v numeric) returns text language sql as $$ select teste.pag(p_id, p_est, jsonb_build_object('categoria', artigo, 'emolumento', artigo, 'valorPago', v)) $$;
create function teste.col(p_id text, p_est text, t text, x jsonb default '{}') returns text language sql as $$ select format('insert into public.registos(id, dados) values (%L, %L)', p_id, jsonb_build_object('tipo', 'colocacao', 'estudanteId', p_est, 'tipoEstagio', t, 'estado', 'Colocado') || x) $$;
create function teste.p(p_id text, p_est text, artigo text, v numeric, x jsonb default '{}') returns text language sql as $$ select teste.pag(p_id, p_est, jsonb_build_object('categoria', artigo, 'emolumento', artigo, 'valorPago', v, 'formaPagamento', 'Depósito', 'confirmado', false) || x) $$;
create function teste.aut(p_id text, p_est text, artigo text, v numeric, x jsonb default '{}') returns text language sql as $$ select format('insert into public.registos(id, dados) values (%L, %L)', p_id, jsonb_build_object('tipo', 'autorizacao_parcial', 'estudanteId', p_est, 'artigo', artigo, 'valor', v, 'motivo', 'Família em dificuldade') || x) $$;
create function teste.d(p_id text) returns jsonb language sql as $$ select dados from public.pagamentos where id = p_id $$;
create function teste.d(p_id text, un text, dias int, x jsonb default '{}') returns text language sql as $$ select format('insert into public.registos(id, dados) values (%L, %L)', p_id, jsonb_build_object('tipo','despesa','unidade',un,'data',(teste.hoje()::date + dias)::text,'categoria','Material','descricao','TESTE','valor',1000) || x) $$;
grant execute on all functions in schema teste to authenticated;
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000002201' || n)::uuid, 't022_' || n || '@teste.local' from generate_series(1, 4) n;
update public.perfis p set ativo = true, perfil = v.p, unidade = v.u from (values (1,'directora',null),(2,'secretaria','Viana'),(3,'financeiro',null),(4,'coordenador_estagios',null)) v(n, p, u) where p.id = ('00000000-0000-4000-8000-00000002201' || v.n)::uuid;
update public.configuracoes set dados = dados || '{"unidades":["Zango 2","Viana","Cazenga"],"settings":{"academico":{"confirmacaoObrigatoria":true}}}' where id = 1;
delete from public.emolumentos;
insert into public.emolumentos (id, dados) select 't22_m' || n, jsonb_build_object('nome', a, 'categoria', a, 'valor', v, 'estado', 'ativo') from (values (1,'Estágio Preliminar',35000),(2,'Estágio Curricular',70000),(3,'Aula Prática',10000),(4,'Túnica',20000),(5,'Inscrição',17500),(6,'Mesa do Júri',19999),(7,'Multa',2000),(8,'Orientação',0)) x(n, a, v);
insert into public.cursos (id, dados) values ('t22_c', '{"id":"t22_c","nome":"T22 Curso","duracao":"18 meses","valorMensalidade":12500,"valorInscricao":17500}');
insert into public.estudantes (id, dados) select 't22_' || x, jsonb_build_object('id', 't22_' || x, 'nome', 'TESTE ' || x, 'curso', 'T22 Curso', 'unidade', 'Viana', 'estado', case x when 's' then 'suspenso' else 'ativo' end, 'dataMatricula', teste.hoje(),
  'inicioAulas', case x when 'd' then ((now() - interval '4 months')::date)::text else teste.hoje() end) from unnest(array['a','b','d','f','g','s']) x;

-- Ontem: uma despesa em Viana, e o caixa de Viana fecha. O do Zango 2 fica aberto.
insert into public.registos(id, dados) values ('t22_o', jsonb_build_object('tipo','despesa','unidade','Viana','data',(teste.hoje()::date - 1)::text,'valor',500,'descricao','TESTE'));
insert into public.fechos(id, dados) values ('t22_f', jsonb_build_object('data',(teste.hoje()::date - 1)::text,'unidade','Viana','funcionario','Todos'));
set local role authenticated;
select teste.sou(2);
select teste.v('Dia aberto: a Secretaria regista', teste.d('t22_a', 'Viana', 0), 'ok 1');
select teste.v('… e corrige', $$update public.registos set dados = dados || '{"valor":900}' where id = 't22_a'$$, 'ok 1');
select teste.v('Dia fechado: não acrescenta', teste.d('t22_b', 'Viana', -1), '42501 O caixa do dia');
select teste.v('… não altera', $$update public.registos set dados = dados || '{"valor":1}' where id = 't22_o'$$, '42501 O caixa do dia');
select teste.v('… não muda para um dia aberto', format($$update public.registos set dados = dados || '{"data":"%s"}' where id = 't22_o'$$, teste.hoje()), '42501 O caixa do dia');
select teste.v('… não muda o tipo', $$update public.registos set dados = dados || '{"tipo":"stock_mov"}' where id = 't22_o'$$, '42501 O caixa do dia');
select teste.v('… não elimina', $$delete from public.registos where id = 't22_o'$$, '42501 O caixa do dia');
select teste.v('… nem passa uma despesa de hoje para lá', format($$update public.registos set dados = dados || '{"data":"%s"}' where id = 't22_a'$$, (teste.hoje()::date - 1)::text), '42501 O caixa do dia');
select teste.v('Reenvio igual não dá erro', $$insert into public.registos(id, dados) select id, dados from public.registos where id = 't22_o' on conflict (id) do update set dados = excluded.dados$$, 'ok 1');
select teste.v('Reenvio com outro valor: recusado', $$insert into public.registos(id, dados) select id, dados || '{"valor":7}' from public.registos where id = 't22_o' on conflict (id) do update set dados = excluded.dados$$, '42501 O caixa do dia');
select teste.v('Data escrita ao contrário: recusada', teste.d('t22_c', 'Viana', 0, jsonb_build_object('data', to_char(teste.hoje()::date - 1, 'DD/MM/YYYY'))), '22023 Data da despesa');
select teste.v('Sem data válida: recusado', teste.d('t22_c', 'Viana', 0, '{"data":"ontem"}'), '22023 Data da despesa');
select teste.v('Dia aberto: elimina o que registou por engano', $$delete from public.registos where id = 't22_a'$$, 'ok 1');
select teste.sou(3);
select teste.v('Financeiro: dia fechado de Viana recusado', teste.d('t22_d', 'Viana', -1), '42501 O caixa do dia');
select teste.v('… o do Zango 2, aberto, passa', teste.d('t22_e', 'Zango 2', -1), 'ok 1');
select teste.sou(1);
select teste.v('A Direcção corrige um dia fechado', $$update public.registos set dados = dados || '{"valor":600}' where id = 't22_o'$$, 'ok 1');
select teste.v('… e acrescenta', teste.d('t22_g', 'Viana', -1), 'ok 1');
-- Indicações e stock
select teste.sou(2);
create function pg_temp.r(p_id text, x jsonb) returns text language sql as $$ select format('insert into public.registos(id, dados) values (%L, %L)', p_id, jsonb_build_object('unidade','Viana','data',teste.hoje()) || x) $$;
select teste.v('Indicação com o bónus oficial', pg_temp.r('t22_i1', '{"tipo":"indicacao","indicado":"TESTE Joana  Sá","valorBonus":10000,"estado":"Pendente"}'), 'ok 1');
select teste.v('… com outro bónus: recusada', pg_temp.r('t22_i2', '{"tipo":"indicacao","indicado":"TESTE Rui","valorBonus":90000,"estado":"Pendente"}'), '42501 O bónus é de 10.000 Kz');
select teste.v('… mudar o bónus depois: recusado', $$update public.registos set dados = dados || '{"valorBonus":90000}' where id = 't22_i1'$$, '42501 O bónus é de 10.000 Kz');
select teste.v('… corrigir o nome', $$update public.registos set dados = dados || '{"indicado":"TESTE Joana de Sá"}' where id = 't22_i1'$$, 'ok 1');
select teste.v('O mesmo indicado, com outras maiúsculas e sem acento: recusado', pg_temp.r('t22_i3', '{"tipo":"indicacao","indicado":"teste joana  de SA ","valorBonus":10000,"estado":"Pendente"}'), '23505 Já existe uma indicação');
select teste.v('Artigo de stock', pg_temp.r('t22_s', '{"tipo":"stock_item","nome":"TESTE Bata","minimo":0}'), 'ok 1');
select teste.v('Entrada de 10', pg_temp.r('t22_s1', '{"tipo":"stock_mov","itemId":"t22_s","sentido":"Entrada","quantidade":10}'), 'ok 1');
select teste.v('Saída de 11: recusada', pg_temp.r('t22_s2', '{"tipo":"stock_mov","itemId":"t22_s","sentido":"Saída","quantidade":11}'), '22023 Não há stock suficiente para esta saída. Existem 10.');
select teste.v('Saída de 10', pg_temp.r('t22_s2', '{"tipo":"stock_mov","itemId":"t22_s","sentido":"Saída","quantidade":10}'), 'ok 1');
select teste.v('Quantidade negativa: recusada', pg_temp.r('t22_s3', '{"tipo":"stock_mov","itemId":"t22_s","sentido":"Saída","quantidade":-5}'), '22023 A quantidade');
select teste.v('Movimento feito não se altera', $$update public.registos set dados = dados || '{"quantidade":1}' where id = 't22_s2'$$, '42501 Um movimento de stock');
select teste.v('… nem se elimina', $$delete from public.registos where id = 't22_s2'$$, '42501 Um movimento de stock');
select teste.v('… nem muda de tipo', $$update public.registos set dados = dados || '{"tipo":"indicacao"}' where id = 't22_s2'$$, '42501 O tipo');
select teste.v('Reenvio igual não dá erro', $$insert into public.registos(id, dados) select id, dados from public.registos where id = 't22_s2' on conflict (id) do update set dados = excluded.dados$$, 'ok 1');
select teste.v('Artigo com movimentos não se elimina', $$delete from public.registos where id = 't22_s'$$, '42501 Este artigo tem movimentos');
select teste.sou(1);
select teste.v('A Direcção muda o bónus', $$update public.registos set dados = dados || '{"valorBonus":15000}' where id = 't22_i1'$$, 'ok 1');
select teste.v('… e aceita outra pessoa com o mesmo nome', pg_temp.r('t22_i4', '{"tipo":"indicacao","indicado":"TESTE Joana de Sá","valorBonus":10000,"estado":"Pendente"}'), 'ok 1');
select teste.v('… e corrige um movimento', $$update public.registos set dados = dados || '{"quantidade":9}' where id = 't22_s2'$$, 'ok 1');
reset role;
select teste.igual('A correcção ficou na auditoria', (select (count(*) > 0)::text from public.auditoria where tabela = 'registos' and registo_id = 't22_o' and accao = 'UPDATE'), 'true');
rollback;
