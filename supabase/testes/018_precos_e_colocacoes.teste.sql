-- Testes da migração 018, só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -Xq -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/018_precos_e_colocacoes.teste.sql
\set QUIET on
begin;
-- Esta bateria usa pagamentos incompletos e sem forma de propósito. Com a 021 aplicada, essa regra (que tem bateria própria) fica desligada só aqui dentro.
do $$ begin if exists (select 1 from pg_trigger where tgname = 'x_integral') then alter table public.pagamentos disable trigger x_integral; end if; end $$;
create schema teste; grant usage on schema teste to authenticated;
create function teste.sou(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000001801' || n, 'role', 'authenticated')::text, true) $$;
create function teste.v(nome text, q text, esperado text) returns void language plpgsql as $$ declare r text; n int; begin
  begin execute q; get diagnostics n = row_count; r := 'ok ' || n; exception when others then r := sqlstate || ' ' || sqlerrm; end;
  if r not like esperado || '%' then raise exception 'FALHA: % — esperado %, obtido %', nome, esperado, r; end if; raise notice 'ok  %', nome; end $$;
create function teste.igual(nome text, a text, b text) returns void language plpgsql as $$ begin if a is distinct from b then raise exception 'FALHA: % — esperado %, obtido %', nome, b, a; end if; raise notice 'ok  %', nome; end $$;
create function teste.hoje() returns text language sql as $$ select (now() at time zone 'Africa/Luanda')::date::text $$;
create function teste.pag(p_id text, p_est text, x jsonb) returns text language sql as $$ select format('insert into public.pagamentos(id, dados) values (%L, %L)', p_id, jsonb_build_object('estudanteId', p_est, 'unidade', 'Viana', 'data', teste.hoje()) || x) $$;
create function teste.art(p_id text, p_est text, artigo text, v numeric) returns text language sql as $$ select teste.pag(p_id, p_est, jsonb_build_object('categoria', artigo, 'emolumento', artigo, 'valorPago', v)) $$;
create function teste.col(p_id text, p_est text, t text, x jsonb default '{}') returns text language sql as $$ select format('insert into public.registos(id, dados) values (%L, %L)', p_id, jsonb_build_object('tipo', 'colocacao', 'estudanteId', p_est, 'tipoEstagio', t, 'estado', 'Colocado') || x) $$;
grant execute on all functions in schema teste to authenticated;
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000001801' || n)::uuid, 't018_' || n || '@teste.local' from generate_series(1, 4) n;
update public.perfis p set ativo = true, perfil = v.p, unidade = v.u from (values (1,'directora',null),(2,'secretaria','Viana'),(3,'financeiro',null),(4,'coordenador_estagios',null)) v(n, p, u) where p.id = ('00000000-0000-4000-8000-00000001801' || v.n)::uuid;
update public.configuracoes set dados = dados || '{"unidades":["Zango 2","Viana","Cazenga"],"settings":{"academico":{"confirmacaoObrigatoria":true}}}' where id = 1;
delete from public.emolumentos;
insert into public.emolumentos (id, dados) select 't18_m' || n, jsonb_build_object('nome', a, 'categoria', a, 'valor', v, 'estado', 'ativo') from (values (1,'Estágio Preliminar',35000),(2,'Estágio Curricular',70000),(3,'Aula Prática',10000),(4,'Túnica',20000),(5,'Inscrição',17500),(6,'Mesa do Júri',19999),(7,'Multa',2000),(8,'Orientação',0)) x(n, a, v);
insert into public.cursos (id, dados) values ('t18_c', '{"id":"t18_c","nome":"T18 Curso","duracao":"18 meses","valorMensalidade":12500,"valorInscricao":17500}');
insert into public.estudantes (id, dados) select 't18_' || x, jsonb_build_object('id', 't18_' || x, 'nome', 'TESTE ' || x, 'curso', 'T18 Curso', 'unidade', 'Viana', 'estado', case x when 's' then 'suspenso' else 'ativo' end, 'dataMatricula', teste.hoje(),
  'inicioAulas', case x when 'd' then ((now() - interval '4 months')::date)::text else teste.hoje() end) from unnest(array['a','b','d','f','g','s']) x;

set local role authenticated;
-- N-52d: preço
select teste.sou(2);
select teste.v('90.000 Kz por um artigo de 35.000: recusado', teste.art('t18_p1', 't18_a', 'Estágio Preliminar', 90000), '22023 O preço oficial de «Estágio Preliminar» é 35.000 Kz. Corrija o valor.');
select teste.v('Primeira parte', teste.art('t18_p2', 't18_a', 'Estágio Preliminar', 20000), 'ok 1');
select teste.v('Segunda parte que passa do preço', teste.art('t18_p3', 't18_a', 'Estágio Preliminar', 20000), '22023 O preço oficial de «Estágio Preliminar» é 35.000 Kz, dos quais já estão pagos 20.000 Kz.');
select teste.v('O que falta, certo', teste.art('t18_p3', 't18_a', 'Estágio Preliminar', 15000), 'ok 1');
select teste.v('Reenvio do mesmo pagamento depois de tudo pago', teste.art('t18_p3', 't18_a', 'Estágio Preliminar', 15000) || ' on conflict (id) do nothing', 'ok 0');
select teste.v('Duas linhas do mesmo estágio no mesmo recibo', teste.pag('t18_p4', 't18_b', '{"valorPago":70000,"itens":[{"emolumento":"Estágio Preliminar","valorPago":35000},{"emolumento":"Estágio Preliminar","valorPago":35000}]}'), '22023 O preço oficial');
select teste.v('Dois recibos no mesmo envio, que juntos passam do preço', format('insert into public.pagamentos(id, dados) select ''t18_k'' || n, %L::jsonb from generate_series(1, 2) n', jsonb_build_object('estudanteId','t18_b','unidade','Viana','data',teste.hoje(),'emolumento','Estágio Preliminar','valorPago',35000)), '22023 O preço oficial');
select teste.v('Total do recibo diferente das linhas', teste.pag('t18_p4', 't18_b', '{"valorPago":90000,"itens":[{"emolumento":"Estágio Preliminar","valorPago":35000}]}'), '22023 O total do recibo não bate certo');
select teste.v('Linha negativa a esconder outra', teste.pag('t18_p4', 't18_b', '{"valorPago":35000,"itens":[{"emolumento":"Estágio Preliminar","valorPago":90000},{"emolumento":"Estágio Preliminar","valorPago":-55000}]}'), '22023 O valor de cada linha');
select teste.v('Aula prática: meio mês não', teste.art('t18_p5', 't18_a', 'Aula Prática', 5000), '22023 O preço oficial de «Aula Prática» é 10.000 Kz por mês; só se paga por meses inteiros.');
select teste.v('Aula prática: dois meses', teste.art('t18_p5', 't18_a', 'Aula Prática', 20000), 'ok 1');
select teste.v('Túnica: 25.000 não', teste.art('t18_p6', 't18_a', 'Túnica', 25000), '22023 O preço oficial de «Túnica» é 20.000 Kz.');
select teste.v('Túnica: em partes', teste.art('t18_p6', 't18_a', 'Túnica', 8000), 'ok 1');
select teste.v('Multa: 3.000 não', teste.art('t18_p7', 't18_a', 'Multa', 3000), '22023 O preço oficial de «Multa» é 2.000 Kz.');
select teste.v('Artigo fora da tabela de estágios: vale o emolumento', teste.art('t18_p7', 't18_a', 'Mesa do Júri', 30000), '22023 O preço oficial de «Mesa do Júri» é 19.999 Kz.');
select teste.v('Artigo sem preço: entra como até aqui', teste.art('t18_p7', 't18_a', 'Orientação', 33333), 'ok 1');
select teste.v('Artigo desconhecido: entra como até aqui', teste.art('t18_p8', 't18_a', 'Coisa nova', 1234), 'ok 1');
select teste.v('Mensalidade: esta regra não lhe toca', teste.art('t18_p9', 't18_a', 'Propina', 12500), 'ok 1');
select teste.v('A Secretaria não passa com um número inventado', teste.pag('t18_q1', 't18_b', '{"recibo":"X-1","importado":true,"emolumento":"Estágio Preliminar","valorPago":90000}'), '22023 O preço oficial');
select teste.v('Matrícula nova com a inscrição errada: não fica nem a ficha', format($$select public.gravar_lote('[{"tabela":"estudantes","id":"t18_n","dados":{"nome":"N","curso":"T18 Curso","unidade":"Viana"}},{"tabela":"pagamentos","id":"t18_np","dados":{"estudanteId":"t18_n","unidade":"Viana","valorPago":27500,"categoria":"Inscrição","data":"%s"}}]')$$, teste.hoje()), '22023 Linha 2: O preço oficial de «Inscrição» é 17.500 Kz. Corrija o valor. Nada foi gravado.');
select teste.igual('… confirmado', (select count(*)::text from public.estudantes where id = 't18_n'), '0');
select teste.sou(3);
select teste.v('O financeiro também não passa do preço', teste.art('t18_q2', 't18_b', 'Estágio Curricular', 90000), '22023 O preço oficial');
select teste.sou(4);
select teste.v('Quem não cobra continua recusado pela permissão, sem ver valores', teste.art('t18_q3', 't18_a', 'Estágio Preliminar', 90000), '42501');
select teste.sou(1);
select teste.v('A Direcção também não, sem criar a excepção', teste.art('t18_q4', 't18_a', 'Estágio Preliminar', 90000), '22023 O preço oficial');
select teste.v('Anular uma parte', $$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":15000,"motivoAnulacao":"engano"}' where id = 't18_p3'$$, 'ok 1');
select teste.v('… volta a poder pagar-se', teste.art('t18_q5', 't18_a', 'Estágio Preliminar', 15000), 'ok 1');
select teste.v('Confirmar', $$update public.pagamentos set dados = dados || '{"confirmado":true}' where id in ('t18_p2', 't18_q5')$$, 'ok 2');
select teste.v('Repor de uma cópia um recibo com preço antigo', teste.pag('t18_r1', 't18_b', '{"recibo":"REC-2026-000900","confirmado":true,"emolumento":"Estágio Preliminar","valorPago":45000}'), 'ok 1');
select teste.v('… e um talão por confirmar', teste.pag('t18_r2', 't18_b', '{"talao":"TAL-2026-000900","confirmado":false,"emolumento":"Estágio Preliminar","valorPago":45000}'), 'ok 1');
select teste.v('… e um recibo anulado', teste.pag('t18_r3', 't18_b', '{"recibo":"REC-2026-000901","confirmado":true,"anulado":true,"valorPago":0,"valorOriginal":90000,"motivoAnulacao":"engano","emolumento":"Estágio Preliminar"}'), 'ok 1');
select teste.v('Repor outra vez, por cima', $$insert into public.pagamentos(id, dados) select id, dados from public.pagamentos where id like 't18%' and not dados ? 'anulado' on conflict (id) do update set dados = excluded.dados$$, 'ok');
select teste.v('Importação de histórico', teste.pag('t18_r4', 't18_b', '{"importado":true,"lote":"l","confirmado":true,"emolumento":"Estágio Curricular","valorPago":99000}'), 'ok 1');
select teste.v('Anular o recibo com preço antigo', $$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":45000,"motivoAnulacao":"engano"}' where id in ('t18_r1')$$, 'ok 1');
select teste.v('Bolsa de 50 % no curricular', format($$insert into public.registos(id, dados) values ('t18_bolsa', '{"tipo":"preco","artigo":"Curricular","estudanteId":"t18_f","desconto":50,"motivo":"TESTE bolsa","vigenteDe":"%s","estado":"Por confirmar"}')$$, teste.hoje()), 'ok 1');
select teste.v('… confirmada', $$update public.registos set dados = dados || '{"estado":"Confirmado"}' where id = 't18_bolsa'$$, 'ok 1');
select teste.v('… paga metade, não mais', teste.art('t18_s1', 't18_f', 'Estágio Curricular', 70000), '22023 O preço oficial de «Estágio Curricular» é 35.000 Kz.');
select teste.v('… metade certa', teste.pag('t18_s1', 't18_f', '{"emolumento":"Estágio Curricular","valorPago":35000,"confirmado":true}'), 'ok 1');

-- N-57b: colocação
select teste.v('Sem pagar', teste.col('t18_c1', 't18_g', 'Curricular'), '22023 Não pode ser colocado: Estágio por pagar (0 de 70.000 Kz confirmados).');
select teste.v('… nem no registo antigo', $$insert into public.estagios(id, dados) values ('t18_e1', '{"estudanteId":"t18_g","tipo":"Curricular","estado":"Em curso"}')$$, '42501 Os estágios registam-se nas colocações');
select teste.v('… nem num lote', $$select public.gravar_lote('[{"tabela":"registos","id":"t18_c1","dados":{"tipo":"colocacao","estudanteId":"t18_g","tipoEstagio":"Curricular"}}]')$$, '22023 Linha 1: Não pode ser colocado');
select teste.v('Sem tipo', teste.col('t18_c1', 't18_g', ''), '22023 Escolha o tipo de estágio');
select teste.v('Tipo escrito de outra maneira', teste.col('t18_c1', 't18_g', 'curricular '), '22023 Escolha o tipo de estágio');
select teste.v('Estudante inexistente', teste.col('t18_c1', 'nao_ha', 'Curricular'), '22023 Estudante inexistente');
select teste.v('Pago mas por confirmar', teste.pag('t18_g1', 't18_g', '{"emolumento":"Estágio Curricular","valorPago":70000,"confirmado":false}'), 'ok 1');
select teste.v('… ainda não', teste.col('t18_c1', 't18_g', 'Curricular'), '22023 Não pode ser colocado: Estágio por pagar (0 de 70.000 Kz confirmados).');
select teste.v('Confirma', $$update public.pagamentos set dados = dados || '{"confirmado":true}' where id = 't18_g1'$$, 'ok 1');
select teste.v('… já pode', teste.col('t18_c1', 't18_g', 'Curricular'), 'ok 1');
select teste.v('Mudar para um tipo que não pagou', $$update public.registos set dados = dados || '{"tipoEstagio":"Preliminar"}' where id = 't18_c1'$$, '22023 Não pode ser colocado: Estágio por pagar (0 de 35.000 Kz confirmados).');
select teste.v('Passar a colocação para quem não pagou', $$update public.registos set dados = dados || '{"estudanteId":"t18_d"}' where id = 't18_c1'$$, '22023 Não pode ser colocado');
select teste.v('O pagamento é anulado depois', $$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":70000,"motivoAnulacao":"engano"}' where id = 't18_g1'$$, 'ok 1');
select teste.v('… mudar o estado e a nota da colocação continua a funcionar', $$update public.registos set dados = dados || '{"estado":"Concluído","nota":15}' where id = 't18_c1'$$, 'ok 1');
select teste.v('… desistir também', $$update public.registos set dados = dados || '{"estado":"Desistiu"}' where id = 't18_c1'$$, 'ok 1');
select teste.v('… mas voltar da desistência sem pagamento não', $$update public.registos set dados = dados || '{"estado":"Em curso"}' where id = 't18_c1'$$, '22023 Não pode ser colocado: Estágio por pagar');
select teste.v('Com a bolsa paga', teste.col('t18_c2', 't18_f', 'Curricular'), 'ok 1');
select teste.v('… desistir e voltar, com o estágio pago', $$update public.registos set dados = dados || '{"estado":"Desistiu"}' where id = 't18_c2'$$, 'ok 1');
select teste.v('… volta', $$update public.registos set dados = dados || '{"estado":"Em curso"}' where id = 't18_c2'$$, 'ok 1');
select teste.v('Pago em duas partes', teste.col('t18_c3', 't18_a', 'Preliminar'), 'ok 1');
select teste.v('Mensalidades em atraso e estágio por pagar', teste.col('t18_c4', 't18_d', 'Preliminar'), '22023 Não pode ser colocado: Estágio por pagar (0 de 35.000 Kz confirmados); Mensalidade em atraso.');
select teste.v('Excepção fora do prazo', $$insert into public.registos(id, dados) values ('t18_x', '{"tipo":"excepcao","estudanteId":"t18_d","activa":true,"autorizadoPor":"Director","nota":"TESTE","ate":"2026-01-01"}')$$, 'ok 1');
select teste.v('… não serve', teste.col('t18_c4', 't18_d', 'Preliminar'), '22023 Não pode ser colocado');
select teste.v('Excepção até hoje', format($$update public.registos set dados = dados || '{"ate":"%s"}' where id = 't18_x'$$, teste.hoje()), 'ok 1');
select teste.v('… serve', teste.col('t18_c4', 't18_d', 'Preliminar'), 'ok 1');
select teste.v('Estudante suspenso, mesmo sem dever', $$insert into public.registos(id, dados) values ('t18_y', '{"tipo":"excepcao","estudanteId":"t18_s","activa":true,"autorizadoPor":"Director","nota":"TESTE"}')$$, 'ok 1');
select teste.v('… não é colocado', teste.col('t18_c5', 't18_s', 'Preliminar'), '22023 Não pode ser colocado: Estudante suspenso.');
select teste.v('Repor de uma cópia uma colocação', teste.col('t18_c6', 't18_b', 'Curricular', '{"numero":"EST-2026-000900"}'), 'ok 1');
select teste.v('… e repor outra por cima, com outro tipo', $$insert into public.registos(id, dados) select id, dados || '{"tipoEstagio":"Preliminar"}' from public.registos where id = 't18_c1' on conflict (id) do update set dados = excluded.dados$$, 'ok 1');
select teste.v('Importação de estágios antigos', teste.col('t18_c7', 't18_b', 'Curricular', '{"importado":true}'), 'ok 1');
select teste.sou(4);
select teste.v('Coordenação de estágios: continua sem permissão para colocar, sem ver dívidas', teste.col('t18_c8', 't18_d', 'Curricular'), '42501');
select teste.v('As contas internas não se chamam de fora', $$select public.motivos_colocacao('{"id":"t18_d"}', 'Curricular')$$, '42501');
rollback;
