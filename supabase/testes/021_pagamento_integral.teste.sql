-- Testes da migração 021 (com 001 a 019 e 021), só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -Xq -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/021_pagamento_integral.teste.sql
\set QUIET on
begin;
create schema teste; grant usage on schema teste to authenticated;
create function teste.sou(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000002101' || n, 'role', 'authenticated')::text, true) $$;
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
grant execute on all functions in schema teste to authenticated;
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000002101' || n)::uuid, 't021_' || n || '@teste.local' from generate_series(1, 4) n;
update public.perfis p set ativo = true, perfil = v.p, unidade = v.u from (values (1,'directora',null),(2,'secretaria','Viana'),(3,'financeiro',null),(4,'coordenador_estagios',null)) v(n, p, u) where p.id = ('00000000-0000-4000-8000-00000002101' || v.n)::uuid;
update public.configuracoes set dados = dados || '{"unidades":["Zango 2","Viana","Cazenga"],"settings":{"academico":{"confirmacaoObrigatoria":true}}}' where id = 1;
delete from public.emolumentos;
insert into public.emolumentos (id, dados) select 't21_m' || n, jsonb_build_object('nome', a, 'categoria', a, 'valor', v, 'estado', 'ativo') from (values (1,'Estágio Preliminar',35000),(2,'Estágio Curricular',70000),(3,'Aula Prática',10000),(4,'Túnica',20000),(5,'Inscrição',17500),(6,'Mesa do Júri',19999),(7,'Multa',2000),(8,'Orientação',0)) x(n, a, v);
insert into public.cursos (id, dados) values ('t21_c', '{"id":"t21_c","nome":"T21 Curso","duracao":"18 meses","valorMensalidade":12500,"valorInscricao":17500}');
insert into public.estudantes (id, dados) select 't21_' || x, jsonb_build_object('id', 't21_' || x, 'nome', 'TESTE ' || x, 'curso', 'T21 Curso', 'unidade', 'Viana', 'estado', case x when 's' then 'suspenso' else 'ativo' end, 'dataMatricula', teste.hoje(),
  'inicioAulas', case x when 'd' then ((now() - interval '4 months')::date)::text else teste.hoje() end) from unnest(array['a','b','d','f','g','s']) x;

update public.configuracoes set dados = dados || '{"formasPagamento":["Transferência","Depósito","TPA do Midas"]}' where id = 1;
set local role authenticated;
-- Forma de pagamento
select teste.sou(2);
select teste.v('Sem forma de pagamento: recusado', teste.art('t21_p1', 't21_a', 'Inscrição', 17500), '22023 Indique a forma de pagamento.');
select teste.v('Forma só com espaços: recusado', teste.p('t21_p1', 't21_a', 'Inscrição', 17500, '{"formaPagamento":"  "}'), '22023 Indique a forma');
select teste.v('Forma com mudança de linha, tabulação ou espaço fixo: recusado', teste.p('t21_p1', 't21_a', 'Inscrição', 17500, jsonb_build_object('formaPagamento', E'\n\t' || chr(160))), '22023 Indique a forma');
select teste.v('Forma com o número 0: recusado', teste.p('t21_p1', 't21_a', 'Inscrição', 17500, '{"formaPagamento":0}'), '22023 Indique a forma');
select teste.v('Forma com o texto 0: recusado', teste.p('t21_p1', 't21_a', 'Inscrição', 17500, '{"formaPagamento":"0"}'), '22023 Indique a forma');
select teste.v('Forma fora da lista: recusada', teste.p('t21_p1', 't21_a', 'Inscrição', 17500, '{"formaPagamento":"Fiado"}'), '22023 A forma de pagamento «Fiado» não está na lista');
select teste.v('Data escrita ao contrário: recusada', teste.p('t21_p1', 't21_a', 'Inscrição', 17500, '{"data":"01/01/2027"}'), '22023 Data do pagamento inválida');
select teste.v('Artigo inventado: recusado', teste.p('t21_p1', 't21_a', 'Insc.', 5000), '22023 O artigo «Insc.» não está na tabela');
select teste.v('… também como linha de um recibo', teste.pag('t21_p1', 't21_a', '{"formaPagamento":"Depósito","valorPago":22500,"itens":[{"emolumento":"Inscrição","valorPago":17500},{"emolumento":"1.ª parte","valorPago":5000}]}'), '22023 O artigo «1.ª parte»');
select teste.sou(1);
select teste.v('A Direcção também não recebe sem forma', teste.art('t21_p1', 't21_a', 'Inscrição', 17500), '22023 Indique a forma');
select teste.sou(3);
select teste.v('Nem o financeiro', teste.art('t21_p1', 't21_a', 'Inscrição', 17500), '22023 Indique a forma');
-- Integral por defeito
select teste.sou(2);
select teste.v('Inscrição de 1.000: recusada', teste.p('t21_p1', 't21_a', 'Inscrição', 1000), '22023 Faltam 16.500 Kz para pagar «Inscrição» por completo. Em partes, só com autorização da Direcção.');
select teste.v('Inscrição inteira', teste.p('t21_p1', 't21_a', 'Inscrição', 17500), 'ok 1');
select teste.igual('… sem nada em partes', (teste.d('t21_p1') ? 'parcial')::text, 'false');
select teste.v('A Secretaria não se autoriza com um motivo', teste.p('t21_p2', 't21_b', 'Inscrição', 10000, '{"parcialMotivo":"A Direcção deixou"}'), '22023 Faltam 7.500 Kz');
select teste.v('… nem a inventar o campo «parcial»', teste.p('t21_p2', 't21_b', 'Inscrição', 10000, '{"parcial":{"autorizadoPor":"Director","motivo":"inventado"}}'), '22023 Faltam 7.500 Kz');
select teste.v('… nem a criar a autorização', teste.aut('t21_x0', 't21_b', 'Inscrição', 5000), '42501');
select teste.v('… nem com uma que não existe', teste.p('t21_p2', 't21_b', 'Inscrição', 10000, '{"autorizacaoParcialId":"nada"}'), '42501 Esta autorização não é');
select teste.v('Ficha e inscrição incompleta no mesmo envio: não fica nem a ficha', format($$select public.gravar_lote('[{"tabela":"estudantes","id":"t21_n","dados":{"nome":"N","curso":"T21 Curso","unidade":"Viana"}},{"tabela":"pagamentos","id":"t21_np","dados":{"estudanteId":"t21_n","unidade":"Viana","valorPago":5000,"categoria":"Inscrição","formaPagamento":"Depósito","data":"%s"}}]')$$, teste.hoje()), '22023 Linha 2: Faltam 12.500 Kz');
select teste.igual('… confirmado', (select count(*)::text from public.estudantes where id = 't21_n'), '0');
select teste.v('Estágio em partes: recusado', teste.p('t21_p2', 't21_b', 'Estágio Preliminar', 20000), '22023 Faltam 15.000 Kz');
select teste.v('Túnica em partes: recusada', teste.p('t21_p2', 't21_b', 'Túnica', 8000), '22023 Faltam 12.000 Kz');
select teste.v('Duas túnicas inteiras', teste.p('t21_p3', 't21_b', 'Túnica', 40000), 'ok 1');
select teste.v('Artigo sem preço: como até aqui', teste.p('t21_p4', 't21_b', 'Orientação', 3333), 'ok 1');
select teste.v('Dívida anterior em partes: como até aqui', teste.p('t21_p5', 't21_b', 'Dívida anterior', 1000), 'ok 1');
select teste.v('Uma linha certa não esconde outra incompleta', teste.pag('t21_p6', 't21_f', '{"formaPagamento":"Depósito","valorPago":22500,"itens":[{"emolumento":"Inscrição","valorPago":17500},{"emolumento":"Estágio Preliminar","valorPago":5000}]}'), '22023 Faltam 30.000 Kz para pagar «Estágio Preliminar»');
-- Mensalidade: só inteira
select teste.v('Meia mensalidade: recusada', teste.p('t21_m1', 't21_d', 'Propina', 6000), '22023 A mensalidade só se paga inteira. A próxima (1.ª) é de 12.500 Kz.');
select teste.v('Duas mensalidades', teste.p('t21_m1', 't21_d', 'Propina', 25000), 'ok 1');
select teste.v('A seguinte continua a contar', teste.p('t21_m2', 't21_d', 'Propina', 13000), '22023 A mensalidade só se paga inteira. A próxima (3.ª)');
select teste.v('As 16 que faltam', teste.p('t21_m2', 't21_d', 'Propina', 200000), 'ok 1');
select teste.v('Depois das 18, nenhuma', teste.p('t21_m3', 't21_d', 'Propina', 12500), '22023 Este estudante não tem mensalidades por pagar.');
select teste.sou(1);
select teste.v('Nem a Direcção parte uma mensalidade', teste.p('t21_m4', 't21_b', 'Propina', 6000, '{"parcialMotivo":"Autorizado por mim"}'), '22023 A mensalidade só se paga inteira');
select teste.v('… nem a autoriza', teste.aut('t21_x1', 't21_b', 'Mensalidade', 6000), '22023 Escolha o artigo. A mensalidade');
-- Autorização da Direcção
select teste.v('Direcção sem motivo: recusado', teste.p('t21_q1', 't21_b', 'Inscrição', 10000), '22023 Faltam 7.500 Kz para pagar «Inscrição» por completo. Em partes, só com autorização da Direcção: escreva o motivo.');
select teste.v('Autorização sem motivo: recusada', teste.aut('t21_x1', 't21_b', 'Inscrição', 5000, '{"motivo":""}'), '22023 Escreva o motivo.');
select teste.v('Autorização sem valor: recusada', teste.aut('t21_x1', 't21_b', 'Inscrição', 0), '22023 Escreva o valor');
select teste.v('Autorização certa', teste.aut('t21_x1', 't21_b', 'Inscrição', 5000, '{"autorizadoPor":"Outra pessoa"}'), 'ok 1');
select teste.igual('… com o nome de quem a deu', (select dados->>'autorizadoPor' from public.registos where id = 't21_x1'), (select nome from public.perfis where id = auth.uid()));
select teste.v('Não se muda depois', $$update public.registos set dados = dados || '{"valor":1,"estudanteId":"t21_a","tipo":"nota"}' where id = 't21_x1'$$, 'ok 1');
select teste.igual('… ficou igual', (select dados->>'valor' || (dados->>'estudanteId') || (dados->>'tipo') from public.registos where id = 't21_x1'), '5000t21_bautorizacao_parcial');
select teste.v('Autorização com prazo passado', teste.aut('t21_x2', 't21_f', 'Inscrição', 5000, '{"ate":"2026-01-01"}'), 'ok 1');
select teste.v('Autorização para retirar', teste.aut('t21_x3', 't21_f', 'Inscrição', 5000), 'ok 1');
select teste.v('… retirada', $$update public.registos set dados = dados || '{"revogada":true}' where id = 't21_x3'$$, 'ok 1');
select teste.sou(2);
select teste.v('Abaixo do mínimo autorizado', teste.p('t21_q1', 't21_b', 'Inscrição', 4000, '{"autorizacaoParcialId":"t21_x1"}'), '22023 A Direcção autorizou receber pelo menos 5.000 Kz.');
select teste.v('Autorização de outro estudante', teste.p('t21_q1', 't21_f', 'Inscrição', 10000, '{"autorizacaoParcialId":"t21_x1"}'), '42501 Esta autorização não é');
select teste.v('Autorização de outro artigo', teste.p('t21_q1', 't21_b', 'Estágio Preliminar', 10000, '{"autorizacaoParcialId":"t21_x1"}'), '42501 Esta autorização não é');
select teste.v('Prazo passado', teste.p('t21_q1', 't21_f', 'Inscrição', 10000, '{"autorizacaoParcialId":"t21_x2"}'), '42501 Esta autorização acabou');
select teste.v('Retirada', teste.p('t21_q1', 't21_f', 'Inscrição', 10000, '{"autorizacaoParcialId":"t21_x3"}'), '42501 Esta autorização foi retirada');
select teste.v('A Secretaria usa a autorização', teste.p('t21_q1', 't21_b', 'Inscrição', 10000, '{"autorizacaoParcialId":"t21_x1","parcial":{"saldoPendente":0}}'), 'ok 1');
select teste.igual('… motivo, valor recebido, saldo, artigo', (select concat_ws('|', x->>'motivo', x->>'valorRecebido', x->>'saldoPendente', x->>'artigo') from (select teste.d('t21_q1')->'parcial' x) y), 'Família em dificuldade|10000|7500|Inscrição');
select teste.igual('… quem autorizou não é quem registou', (select ((x->>'autorizadoPor') is not null and (x->>'registadoPor') is not null and x->>'autorizadoEm' like teste.hoje() || '%')::text from (select teste.d('t21_q1')->'parcial' x) y), 'true');
select teste.v('Não serve duas vezes', teste.p('t21_q2', 't21_b', 'Inscrição', 5000, '{"autorizacaoParcialId":"t21_x1"}'), '42501 Esta autorização já foi usada.');
select teste.v('Reenvio do mesmo pagamento', teste.p('t21_q1', 't21_b', 'Inscrição', 10000, '{"autorizacaoParcialId":"t21_x1"}') || ' on conflict (id) do nothing', 'ok 0');
select teste.v('O que falta paga-se sem nova autorização', teste.p('t21_q2', 't21_b', 'Inscrição', 7500), 'ok 1');
select teste.sou(1);
select teste.v('Autorização usada não se elimina', $$delete from public.registos where id = 't21_x1'$$, '23503 Uma autorização já usada');
select teste.v('Confirmar e tentar mudar o que ficou escrito', $$update public.pagamentos set dados = dados || '{"confirmado":true,"formaPagamento":"","parcial":{"motivo":"outro"}}' where id = 't21_q1'$$, 'ok 1');
select teste.igual('… ficou igual', (select concat_ws('|', x->>'confirmado', x->>'formaPagamento', x->'parcial'->>'motivo') from (select teste.d('t21_q1') x) y), 'true|Depósito|Família em dificuldade');
select teste.v('Confirmar sem mandar o campo', $$update public.pagamentos set dados = dados - 'parcial' where id = 't21_q1'$$, 'ok 1');
select teste.igual('… continua lá', teste.d('t21_q1')->'parcial'->>'saldoPendente', '7500');
select teste.v('Anular a parte', $$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":10000,"motivoAnulacao":"engano"}' where id = 't21_q1'$$, 'ok 1');
select teste.sou(2);
select teste.v('… a autorização volta a servir', teste.p('t21_q3', 't21_b', 'Inscrição', 5000, '{"autorizacaoParcialId":"t21_x1"}'), 'ok 1');
select teste.igual('… com o saldo certo', teste.d('t21_q3')->'parcial'->>'saldoPendente', '5000');
-- Artigo que se compra mais de uma vez
select teste.sou(1);
select teste.v('Dois artigos em partes no mesmo recibo: recusado', teste.pag('t21_u0', 't21_f', '{"formaPagamento":"Depósito","parcialMotivo":"Recebe no dia 30","valorPago":13000,"itens":[{"emolumento":"Túnica","valorPago":8000},{"emolumento":"Inscrição","valorPago":5000}]}'), '22023 Uma autorização vale para um só artigo');
select teste.v('A Direcção regista com motivo', teste.p('t21_u1', 't21_f', 'Túnica', 8000, '{"parcialMotivo":"Recebe no dia 30"}'), 'ok 1');
select teste.sou(2);
select teste.v('Falta: passa do que falta', teste.p('t21_u2', 't21_f', 'Túnica', 15000), '22023 De «Túnica» faltam só 12.000 Kz.');
select teste.v('Falta: outra parte sem autorização', teste.p('t21_u2', 't21_f', 'Túnica', 5000), '22023 Faltam 7.000 Kz');
select teste.v('Com saldo por pagar, outra túnica inteira entra', teste.p('t21_u9', 't21_f', 'Túnica', 20000), 'ok 1');
select teste.v('O que falta, certo', teste.p('t21_u2', 't21_f', 'Túnica', 12000), 'ok 1');
select teste.v('Túnica nova, inteira', teste.p('t21_u3', 't21_f', 'Túnica', 20000), 'ok 1');
select teste.v('Túnica nova em partes: recusada', teste.p('t21_u4', 't21_f', 'Túnica', 12000), '22023 Faltam 8.000 Kz');
-- Importação e reposição
select teste.sou(1);
select teste.v('Repor um recibo antigo, sem forma e incompleto', teste.pag('t21_r1', 't21_g', '{"recibo":"REC-2026-000900","confirmado":true,"emolumento":"Inscrição","valorPago":1000}'), 'ok 1');
select teste.v('Importar histórico', teste.pag('t21_r2', 't21_g', '{"importado":true,"confirmado":true,"emolumento":"Estágio Preliminar","valorPago":1000}'), 'ok 1');
select teste.sou(2);
select teste.v('A Secretaria não passa como importação', teste.pag('t21_r3', 't21_g', '{"importado":true,"recibo":"REC-2026-000901","emolumento":"Inscrição","valorPago":1000}'), '22023 Indique a forma');
select teste.v('Recusados não gastam número: o talão seguinte é o seguinte', teste.p('t21_z1', 't21_g', 'Multa', 2000), 'ok 1');
reset role;
select teste.igual('… talões seguidos', (select (max(n) - min(n) + 1 = count(*))::text from (select split_part(dados->>'talao','-',3)::int n from public.pagamentos where dados->>'talao' like 'TAL-' || public.ano_emissao() || '-%' and id like 't21_%') x), 'true');
rollback;
