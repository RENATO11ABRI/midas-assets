-- Testes da migração 017, só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -Xq -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/017_identificadores.teste.sql
\set QUIET on
begin;
-- Esta bateria usa pagamentos incompletos e sem forma de propósito. Com a 021 aplicada, essa regra (que tem bateria própria) fica desligada só aqui dentro.
do $$ begin if exists (select 1 from pg_trigger where tgname = 'x_integral') then alter table public.pagamentos disable trigger x_integral; end if; end $$;
create schema teste; grant usage on schema teste to authenticated;
create function teste.sou(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000001701' || n, 'role', 'authenticated')::text, true) $$;
create function teste.v(nome text, q text, esperado text) returns void language plpgsql as $$ declare r text; n int; begin
  begin execute q; get diagnostics n = row_count; r := 'ok ' || n; exception when others then r := sqlstate || ' ' || sqlerrm; end;
  if r not like esperado || '%' then raise exception 'FALHA: % — esperado %, obtido %', nome, esperado, r; end if; raise notice 'ok  %', nome; end $$;
create function teste.igual(nome text, a text, b text) returns void language plpgsql as $$ begin if a is distinct from b then raise exception 'FALHA: % — esperado %, obtido %', nome, b, a; end if; raise notice 'ok  %', nome; end $$;
create function teste.hoje() returns text language sql as $$ select (now() at time zone 'Africa/Luanda')::date::text $$;
create function teste.r(p_id text) returns jsonb language sql security definer as $$ select dados from public.registos where id = p_id union all select dados from public.estudantes where id = p_id union all select dados from public.pagamentos where id = p_id union all select dados from public.fechos where id = p_id $$;
grant execute on all functions in schema teste to authenticated;
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000001701' || n)::uuid, 't017_' || n || '@teste.local' from generate_series(1, 5) n;
update public.configuracoes set dados = dados || '{"unidades":["Zango 2","Viana","Cazenga"]}' where id = 1;
update public.perfis p set ativo = true, perfil = v.p, unidade = v.u from (values (1,'directora',null),(2,'secretaria','Viana'),(3,'secretaria','Zango 2'),(4,'coordenador',null),(5,'professor',null)) v(n, p, u) where p.id = ('00000000-0000-4000-8000-00000001701' || v.n)::uuid;
insert into public.cursos (id, dados) values ('t17_c', '{"id":"t17_c","nome":"T17 Curso","duracao":"18 meses","valorMensalidade":12500}'), ('t17_c2', '{"id":"t17_c2","nome":"T17 Outro"}');
insert into public.registos (id, dados) values ('t17_t', '{"tipo":"turma","nome":"T17 Turma","curso":"T17 Curso","unidade":"Viana","modulo":"1"}'),
  ('t17_d', '{"tipo":"disciplina","nome":"T17 Anatomia","curso":"T17 Curso","modulo":"1"}'), ('t17_d2', '{"tipo":"disciplina","nome":"T17 Anatomia","curso":"T17 Outro","modulo":"1"}'),
  ('t17_hosp', '{"tipo":"hospital","nome":"H"}');

set local role authenticated;
select teste.sou(2);
-- Ligação ao gravar
select teste.v('Matrícula só com nomes, como faz um ecrã antigo', $$insert into public.estudantes(id, dados) values ('t17_e', '{"id":"t17_e","nome":"TESTE E","curso":"T17 Curso","unidade":"Viana","turma":"T17 Turma","modulo":"1","bi":"000000017LA117"}')$$, 'ok 1');
select teste.igual('… a base liga curso, unidade e turma', concat_ws('|', teste.r('t17_e')->>'cursoId', teste.r('t17_e')->>'turmaId', (teste.r('t17_e')->>'unidadeId') like 'uni_%'), 't17_c|t17_t|t');
select teste.v('Ecrã antigo troca só o nome do curso', $$select public.fundir_estudante('t17_e', '{"curso":"T17 Outro"}')$$, 'ok 1');
select teste.igual('… o identificador acompanha', teste.r('t17_e')->>'cursoId', 't17_c2');
select teste.v('Ecrã novo troca só o identificador', $$select public.fundir_estudante('t17_e', '{"cursoId":"t17_c"}')$$, 'ok 1');
select teste.igual('… o nome acompanha', teste.r('t17_e')->>'curso', 'T17 Curso');
select teste.v('Gravar por cima sem identificadores', $$insert into public.estudantes(id, dados) select id, dados - 'cursoId' - 'unidadeId' - 'turmaId' from public.estudantes where id = 't17_e' on conflict (id) do update set dados = excluded.dados$$, 'ok 1');
select teste.igual('… não os perde', concat_ws('|', teste.r('t17_e')->>'cursoId', teste.r('t17_e')->>'turmaId'), 't17_c|t17_t');
select teste.v('Identificador inventado não entra', $$select public.fundir_estudante('t17_e', '{"cursoId":"nao_existe"}')$$, 'ok 1');
select teste.igual('… fica o verdadeiro', teste.r('t17_e')->>'cursoId', 't17_c');
select teste.v('Pagamento', format($$insert into public.pagamentos(id, dados) values ('t17_p', '{"estudanteId":"t17_e","curso":"T17 Curso","unidade":"Viana","valorPago":12500,"categoria":"Propina","data":"%s"}')$$, teste.hoje()), 'ok 1');
select teste.igual('… nasce ligado', concat_ws('|', teste.r('t17_p')->>'cursoId', (teste.r('t17_p')->>'unidadeId') is not null), 't17_c|t');
select teste.sou(5);
select teste.v('Nota do professor', $$insert into public.registos(id, dados) values ('t17_n', '{"tipo":"nota","estudanteId":"t17_e","turma":"T17 Turma","modulo":"1","disciplina":"t17 anatomia","p1":14}')$$, 'ok 1');
select teste.igual('… liga-se à disciplina do curso certo', concat_ws('|', teste.r('t17_n')->>'disciplinaId', teste.r('t17_n')->>'disciplina', teste.r('t17_n')->>'turmaId'), 't17_d|T17 Anatomia|t17_t');
select teste.sou(1);
select teste.v('Publicar a nota, pôr aula e prova', $$insert into public.registos(id, dados) values ('t17_h', '{"tipo":"horario","turma":"T17 Turma","disciplina":"T17 Anatomia"}'), ('t17_pv', '{"tipo":"provas","turma":"T17 Turma","disciplina":"T17 Anatomia"}'), ('t17_pv0', '{"tipo":"provas","turma":"","disciplina":"T17 Anatomia"}'), ('t17_av', '{"tipo":"aviso","alvoTipo":"turma","alvo":"T17 Turma"}'), ('t17_av2', '{"tipo":"aviso","alvoTipo":"unidade","alvo":"Viana"}'), ('t17_doc', '{"tipo":"documento","estudanteId":"t17_e","curso":"T17 Curso","unidade":"Viana","turma":"T17 Turma"}'), ('t17_de', '{"tipo":"despesa","unidade":"Viana","valor":100}'), ('t17_pc', '{"tipo":"preco","artigo":"Mensalidade","cursoId":"t17_c","unidade":"Viana","valor":11000,"vigenteDe":"2027-02-01","estado":"Confirmado"}')$$, 'ok 8');
select teste.igual('… prova sem turma e com nome em dois cursos fica sem ligação', (teste.r('t17_pv0') ? 'disciplinaId')::text, 'false');
-- Disciplina e turma
select teste.v('Mudar a disciplina gravando a linha', $$update public.registos set dados = dados || '{"nome":"X"}' where id = 't17_d'$$, '23503 O nome de «T17 Anatomia»');
select teste.igual('Mudar o nome da disciplina', public.renomear('disciplina', 't17_d', 'T17 Anatomia Humana')::text, '{"nome": "T17 Anatomia Humana", "outros": 0, "anterior": "T17 Anatomia", "registos": 3, "estudantes": 0}');
select teste.igual('… nota, aula e prova acompanham; a do outro curso não', concat_ws('|', teste.r('t17_n')->>'disciplina', teste.r('t17_h')->>'disciplina', teste.r('t17_pv')->>'disciplina', teste.r('t17_d2')->>'nome'), 'T17 Anatomia Humana|T17 Anatomia Humana|T17 Anatomia Humana|T17 Anatomia');
select teste.igual('… e a nota é a mesma', teste.r('t17_n')->>'p1', '14');
select teste.v('Eliminar disciplina com notas', $$delete from public.registos where id = 't17_d'$$, '23503 «T17 Anatomia Humana» não se pode eliminar');
select teste.v('Eliminar turma com estudantes', $$delete from public.registos where id = 't17_t'$$, '23503 «T17 Turma» não se pode eliminar: tem 1 estudante(s)');
select teste.sou(3);
select teste.v('Secretaria de outra unidade não muda a turma', $$select public.renomear('turma', 't17_t', 'T17 Roubada')$$, '42501');
select teste.v('… nem a grava', $$select public.gravar_turma('{"id":"t17_t","nome":"T17 Turma","unidade":"Zango 2"}', '{}')$$, '42501');
select teste.v('Secretaria não muda cursos nem unidades', $$select public.renomear('unidade', (select id from public.unidades where nome = 'Viana'), 'X novo')$$, '42501');
select teste.sou(5);
select teste.v('Professor não muda turmas', $$select public.renomear('turma', 't17_t', 'T17 Nova')$$, '42501');
select teste.sou(2);
select teste.igual('Secretaria da unidade muda o nome da turma', public.renomear('turma', 't17_t', 'T17 Turma B')::text, '{"nome": "T17 Turma B", "outros": 0, "anterior": "T17 Turma", "registos": 4, "estudantes": 1}');
select teste.igual('… estudante, nota, aula, prova e aviso acompanham; o documento não', concat_ws('|', teste.r('t17_e')->>'turma', teste.r('t17_n')->>'turma', teste.r('t17_h')->>'turma', teste.r('t17_pv')->>'turma', teste.r('t17_av')->>'alvo', teste.r('t17_doc')->>'turma'), 'T17 Turma B|T17 Turma B|T17 Turma B|T17 Turma B|T17 Turma B|T17 Turma');
-- Gravar turma
select teste.v('Segundo estudante', $$insert into public.estudantes(id, dados) values ('t17_f', '{"nome":"TESTE F","curso":"T17 Curso","unidade":"Viana"}')$$, 'ok 1');
select teste.sou(3);
select teste.v('Estudante da outra unidade', $$insert into public.estudantes(id, dados) values ('t17_g', '{"nome":"TESTE G","curso":"T17 Curso","unidade":"Zango 2"}')$$, 'ok 1');
select teste.sou(2);
select teste.igual('Gravar a turma: entra um, sai outro', public.gravar_turma('{"id":"t17_t","nome":"T17 Turma B","modulo":"2","delegadoId":"t17_f"}', '{t17_f}')::text, '{"id": "t17_t", "nome": "T17 Turma B", "sairam": 1, "estudantes": 1}');
select teste.igual('… as duas fichas ficam certas', concat_ws('|', teste.r('t17_f')->>'turma', teste.r('t17_f')->>'modulo', teste.r('t17_f')->>'delegado', teste.r('t17_e')->>'turma', teste.r('t17_e') ? 'turmaId'), 'T17 Turma B|2|true||f');
select teste.v('Com um estudante de outra unidade, nada se grava', $$select public.gravar_turma('{"id":"t17_t","nome":"T17 Mudada","modulo":"3"}', '{t17_e,t17_g}')$$, '42501 Há um estudante');
select teste.igual('… a turma e as fichas ficam como estavam', concat_ws('|', teste.r('t17_t')->>'nome', teste.r('t17_t')->>'modulo', teste.r('t17_e')->>'turma', teste.r('t17_f')->>'modulo'), 'T17 Turma B|2||2');
select teste.igual('Gravar com nome novo leva tudo', public.gravar_turma('{"id":"t17_t","nome":"T17 Turma C"}', '{t17_e,t17_f}')->>'estudantes' || (teste.r('t17_n')->>'turma') || (teste.r('t17_t')->>'nomesAnteriores'), '2T17 Turma C["T17 Turma", "T17 Turma B"]');
select teste.igual('Turma nova', public.gravar_turma('{"id":"t17_t9","nome":"T17 Turma 9","curso":"T17 Curso","unidade":"Viana"}', '{}')->>'nome', 'T17 Turma 9');
select teste.v('… com o nome antigo de outra, não', $$select public.gravar_turma('{"id":"t17_t8","nome":"t17 túrma","curso":"T17 Curso","unidade":"Viana"}', '{}')$$, '23505 Já existe');
select teste.v('Turma vazia elimina-se', $$delete from public.registos where id = 't17_t9'$$, 'ok 1');
select teste.sou(4);
select teste.igual('A coordenação também grava a turma e as fichas', public.gravar_turma('{"id":"t17_t","nome":"T17 Turma C"}', '{t17_e,t17_f}')->>'estudantes', '2');
-- Duas pessoas na mesma turma (p_antes: quem cada ecrã mostrava ao abrir)
select teste.sou(2);
select teste.v('Mais dois estudantes e outra turma', $$insert into public.estudantes(id, dados) values ('t17_h1', '{"nome":"TESTE H1","curso":"T17 Curso","unidade":"Viana"}'), ('t17_h2', '{"nome":"TESTE H2","curso":"T17 Curso","unidade":"Viana"}')$$, 'ok 2');
select teste.v('Turma D, com H1 e H2', $$select public.gravar_turma('{"id":"t17_td","nome":"T17 Turma D","curso":"T17 Curso","unidade":"Viana","delegadoId":"t17_h1"}', '{t17_h1,t17_h2}', null)$$, 'ok 1');
select teste.v('Ecrã 1 junta H1 à turma C', $$select public.gravar_turma('{"id":"t17_t"}', '{t17_e,t17_f,t17_h1}', '{t17_e,t17_f}')$$, 'ok 1');
select teste.v('Ecrã 2, aberto antes, tira F', $$select public.gravar_turma('{"id":"t17_t"}', '{t17_e}', '{t17_e,t17_f}')$$, 'ok 1');
select teste.igual('… valem as duas alterações, nas fichas e na lista', concat_ws('|', teste.r('t17_e')->>'turmaId', teste.r('t17_h1')->>'turmaId', teste.r('t17_f')->>'turma', teste.r('t17_t')->>'estudantes'), 't17_t|t17_t||["t17_e", "t17_h1"]');
select teste.igual('… e a turma D perde H1 da lista e de delegado', concat_ws('|', teste.r('t17_td')->>'estudantes', teste.r('t17_td')->>'delegadoId'), '["t17_h2"]|');
select teste.v('Repetir o pedido do ecrã 1', $$select public.gravar_turma('{"id":"t17_t"}', '{t17_e,t17_f,t17_h1}', '{t17_e,t17_f}')$$, 'ok 1');
select teste.igual('… não traz de volta quem saiu', teste.r('t17_f')->>'turma' || (teste.r('t17_t')->>'estudantes'), '["t17_e", "t17_h1"]');
select teste.v('Com p_antes não se leva um estudante de outra unidade', $$select public.gravar_turma('{"id":"t17_tx","nome":"T17 Turma X","curso":"T17 Curso","unidade":"Viana"}', '{t17_g}', '{t17_g}')$$, '42501 Há um estudante');
select teste.v('Repor F na turma C', $$select public.gravar_turma('{"id":"t17_t"}', '{t17_e,t17_f}', '{t17_e,t17_h1}')$$, 'ok 1');
-- Presenças de aula: o refId é o nome da turma
reset role;
alter table public.registos disable trigger a_liga_ids;
insert into public.registos(id, dados) values ('t17_pa', '{"tipo":"presenca","contexto":"aula","refId":"T17 Turma C","estudanteId":"t17_e","data":"2026-12-01","estado":"falta"}');
alter table public.registos enable trigger a_liga_ids;
update public.registos set dados = dados where id = 't17_pa';   -- é o que a migração faz às que já existem
select teste.igual('Presença já gravada fica ligada', concat_ws('|', teste.r('t17_pa')->>'turma', teste.r('t17_pa')->>'turmaId', teste.r('t17_pa')->>'estado'), 'T17 Turma C|t17_t|falta');
set local role authenticated; select teste.sou(1);
select teste.v('Presença nova, só com refId e nome antigo', $$insert into public.registos(id, dados) values ('t17_pn', '{"tipo":"presenca","contexto":"aula","refId":"T17 Turma B","estudanteId":"t17_e","data":"2026-12-02","estado":"presente"}')$$, 'ok 1');
select teste.v('Mudar a turma com presenças', $$select public.renomear('turma', 't17_t', 'T17 Turma E')$$, 'ok 1');
select teste.igual('… as duas acompanham, em turma e em refId', concat_ws('|', teste.r('t17_pa')->>'turma', teste.r('t17_pa')->>'refId', teste.r('t17_pn')->>'turma', teste.r('t17_pn')->>'refId'), 'T17 Turma E|T17 Turma E|T17 Turma E|T17 Turma E');
-- Unidade
select teste.sou(1);
select teste.v('Fecho do dia de ontem na unidade', format($$insert into public.fechos(id, dados) values ('t17_fe', '{"data":"%s","unidade":"Viana","totalGeral":0}')$$, (teste.hoje()::date - 1)::text), 'ok 1');
reset role; create temp table antes as select id, dados from public.pagamentos union all select id, dados from public.fechos; grant select on antes to authenticated; set local role authenticated;
select teste.igual('Mudar o nome da unidade', (public.renomear('unidade', (select id from public.unidades where nome = 'Viana'), 'Viana Vila') - 'outros')::text, '{"nome": "Viana Vila", "anterior": "Viana", "registos": 4, "estudantes": 4}');
select teste.igual('… pagamentos e fechos iguais', (select count(*)::text from antes a where a.dados is distinct from teste.r(a.id)), '0');
select teste.igual('… despesa e documento guardam o nome da época', concat_ws('|', teste.r('t17_de')->>'unidade', teste.r('t17_doc')->>'unidade'), 'Viana|Viana');
select teste.igual('… preço confirmado e aviso acompanham', concat_ws('|', teste.r('t17_pc')->>'unidade', teste.r('t17_pc')->>'valor', teste.r('t17_av2')->>'alvo'), 'Viana Vila|11000|Viana Vila');
select teste.igual('… a lista das configurações também', (select (dados->'unidades')::text || (dados->'unidadesRegisto' @> '[{"nome":"Viana Vila","nomesAnteriores":["Viana"],"activa":true}]')::text from public.configuracoes where id = 1), '["Zango 2", "Viana Vila", "Cazenga"]true');
select teste.v('O preço confirmado continua protegido', $$update public.registos set dados = dados || '{"unidade":"Zango 2"}' where id = 't17_pc'$$, '42501');
select teste.v('O ecrã não escreve a lista de identificadores', $$update public.configuracoes set dados = dados || '{"unidadesRegisto":[]}' where id = 1$$, 'ok 1');
select teste.igual('… (confirmado)', (select jsonb_array_length(dados->'unidadesRegisto')::text from public.configuracoes where id = 1), (select count(*)::text from public.unidades));
select teste.v('Um ecrã com a lista antiga não traz o nome antigo de volta', $$update public.configuracoes set dados = dados || '{"unidades":["Zango 2","Viana","Cazenga"]}' where id = 1$$, 'ok 1');
select teste.igual('… (confirmado)', (select (dados->'unidades')::text from public.configuracoes where id = 1), '["Zango 2", "Viana Vila", "Cazenga"]');
select teste.v('Nome antigo não se reutiliza', $$select public.renomear('unidade', (select id from public.unidades where nome = 'Cazenga'), 'viana')$$, '23505 Já existe');
select teste.v('Eliminar a unidade mudada', $$update public.configuracoes set dados = jsonb_set(dados, '{unidades}', (dados->'unidades') - 'Viana Vila') where id = 1$$, '23503 A unidade «Viana Vila»');
select teste.sou(2);
select teste.igual('A Secretaria continua a ver a sua unidade: estudantes, pagamento, despesa e fecho', concat_ws('|', (select count(*) from public.estudantes where id like 't17%'), (select count(*) from public.pagamentos where id like 't17%'), (select count(*) from public.registos where id = 't17_de'), (select count(*) from public.fechos where id = 't17_fe')), '4|1|1|1');
select teste.v('Caixa fechado antes da mudança continua fechado', format($$insert into public.pagamentos(id, dados) values ('t17_p2', '{"estudanteId":"t17_e","unidade":"Viana Vila","valorPago":1,"data":"%s"}')$$, (teste.hoje()::date - 1)::text), 'P0001 O caixa do dia');
select teste.v('Pagamento de um ecrã ainda com o nome antigo', format($$insert into public.pagamentos(id, dados) values ('t17_p3', '{"estudanteId":"t17_e","unidade":"Viana","valorPago":5,"data":"%s"}')$$, teste.hoje()), 'ok 1');
select teste.igual('… entra com o nome actual', teste.r('t17_p3')->>'unidade', 'Viana Vila');
select teste.v('Anular um pagamento anterior, com um ecrã que manda o nome actual', $$update public.pagamentos set dados = (dados - 'unidadeId') || '{"unidade":"Viana Vila","anulado":true,"motivoAnulacao":"erro de valor","valorOriginal":12500,"valorPago":0}' where id = 't17_p'$$, 'ok 1');
select teste.igual('… fica com o nome da época', teste.r('t17_p')->>'unidade', 'Viana');
select teste.v('… mudar de unidade a sério é recusado', $$update public.pagamentos set dados = dados || '{"unidade":"Zango 2"}' where id = 't17_p3'$$, 'P0001');
select teste.sou(3);
select teste.igual('A outra Secretaria continua sem os ver', (select count(*)::text from public.pagamentos where id like 't17%'), '0');
select teste.sou(1);
select teste.v('Fecho do dia com nomes misturados: recusa total errado', format($$insert into public.fechos(id, dados) values ('t17_f2', '{"data":"%s","unidade":"Viana Vila","totalGeral":1}')$$, teste.hoje()), 'P0001');
-- Curso, com turma própria e pagamentos antigos
select teste.igual('Mudar o curso pela operação geral', public.renomear('curso', 't17_c', 'T17 Curso Novo')->>'estudantes', '5');
select teste.v('Curso com histórico no nome antigo não se elimina', $$delete from public.cursos where id = 't17_c'$$, '23503');
-- Lote
select teste.v('Lote com uma linha errada', $$select public.gravar_lote('[{"tabela":"estudantes","id":"t17_l1","dados":{"nome":"L1","curso":"T17 Outro","unidade":"Cazenga"}},{"tabela":"registos","id":"t17_l2","dados":{"tipo":"nota","estudanteId":"t17_l1"}},{"tabela":"estudantes","id":"t17_l3","dados":{"nome":"L3","bi":"mau"}}]')$$, '22023 Linha 3: Número do BI inválido');
select teste.igual('… nada ficou gravado', (teste.r('t17_l1') is null)::text, 'true');
create temp table l as select public.gravar_lote(format('[{"tabela":"estudantes","id":"t17_l1","dados":{"nome":"L1","curso":"T17 Outro","unidade":"Cazenga"}},{"tabela":"pagamentos","id":"t17_l2","dados":{"estudanteId":"t17_l1","unidade":"Cazenga","valorPago":17500,"categoria":"Inscrição","data":"%s","confirmado":true}},{"tabela":"estudantes","id":"t17_f","alteracoes":{"modulo":"3"}}]', teste.hoje())::jsonb) as x;
select teste.igual('Lote certo: estudante, pagamento e alteração, pela ordem', (select concat_ws('|', x->0->>'id', (x->0->'dados'->>'matricula') is not null, x->1->>'id', (x->1->'dados'->>'recibo') is not null, x->2->'dados'->>'modulo') from l), 't17_l1|t|t17_l2|t|3');
select teste.igual('Repetir o mesmo lote devolve os mesmos números, sem duplicar', (select (public.gravar_lote(format('[{"tabela":"estudantes","id":"t17_l1","dados":{"nome":"L1","curso":"T17 Outro","unidade":"Cazenga"}},{"tabela":"pagamentos","id":"t17_l2","dados":{"estudanteId":"t17_l1","unidade":"Cazenga","valorPago":17500,"categoria":"Inscrição","data":"%s","confirmado":true}},{"tabela":"estudantes","id":"t17_f","alteracoes":{"modulo":"3"}}]', teste.hoje())::jsonb) = x)::text from l), 'true');
reset role; create temp table cont as select * from public.contadores; set local role authenticated;
select teste.v('Repetir outra vez', format($$select public.gravar_lote('[{"tabela":"pagamentos","id":"t17_l2","dados":{"estudanteId":"t17_l1","unidade":"Cazenga","valorPago":17500,"categoria":"Inscrição","data":"%s","confirmado":true}}]')$$, teste.hoje()), 'ok 1');
reset role; select teste.igual('… não gasta números', (select count(*)::text from (select * from public.contadores except select * from cont) x), '0'); set local role authenticated;
select teste.v('Importação: pagamento antigo e, no fim, o fecho desse dia', $$select public.gravar_lote('[{"tabela":"pagamentos","id":"t17_i1","dados":{"estudanteId":"t17_l1","unidade":"Cazenga","valorPago":500,"categoria":"Inscrição","data":"2024-03-05","confirmado":true,"importado":true}},{"tabela":"fechos","id":"t17_i2","dados":{"data":"2024-03-05","unidade":"Cazenga","totalGeral":500}}]')$$, 'ok 1');
select teste.v('… repetir não duplica o fecho', $$select public.gravar_lote('[{"tabela":"fechos","id":"t17_i2","dados":{"data":"2024-03-05","unidade":"Cazenga","totalGeral":500}}]')$$, 'ok 1');
select teste.v('… com o total errado, nem o pagamento fica', $$select public.gravar_lote('[{"tabela":"pagamentos","id":"t17_i3","dados":{"estudanteId":"t17_l1","unidade":"Cazenga","valorPago":500,"categoria":"Inscrição","data":"2024-03-06","confirmado":true,"importado":true}},{"tabela":"fechos","id":"t17_i4","dados":{"data":"2024-03-06","unidade":"Cazenga","totalGeral":499}}]')$$, 'P0001 Linha 2:');
select teste.igual('… (confirmado)', concat_ws('|', teste.r('t17_i1') is not null, teste.r('t17_i2') is not null, teste.r('t17_i3') is null, teste.r('t17_i4') is null), 't|t|t|t');
select teste.sou(4);
select teste.v('A coordenação não coloca estudantes em estágio', $$insert into public.registos(id, dados) values ('t17_co', '{"tipo":"colocacao","estudanteId":"t17_e","hospitalId":"t17_hosp"}')$$, '42501');
select teste.sou(5);
select teste.v('… nem o professor', $$insert into public.registos(id, dados) values ('t17_co', '{"tipo":"colocacao","estudanteId":"t17_e","hospitalId":"t17_hosp"}')$$, '42501');
select teste.sou(2);
select teste.v('… nem a Secretaria, mesmo num lote', $$select public.gravar_lote('[{"tabela":"registos","id":"t17_co","dados":{"tipo":"colocacao","estudanteId":"t17_e","hospitalId":"t17_hosp"}}]')$$, '42501 Linha 1:');
select teste.v('No lote valem as permissões de cada um', $$select public.gravar_lote('[{"tabela":"estudantes","id":"t17_l1","alteracoes":{"nome":"X"}}]')$$, '42501 Linha 1:');
select teste.v('… e só três tabelas', $$select public.gravar_lote('[{"tabela":"perfis","id":"x","alteracoes":{}}]')$$, '22023 Linha 1:');
select teste.v('… nem a tabela das unidades se escreve', $$insert into public.unidades(id, nome) values ('x', 'X')$$, '42501');
rollback;
