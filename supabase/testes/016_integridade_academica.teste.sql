-- Testes da migração 016, só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -Xq -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/016_integridade_academica.teste.sql
\set QUIET on
begin;
-- Esta bateria usa pagamentos incompletos e sem forma de propósito. Com a 021 aplicada, essa regra (que tem bateria própria) fica desligada só aqui dentro.
do $$ begin if exists (select 1 from pg_trigger where tgname = 'x_integral') then alter table public.pagamentos disable trigger x_integral; end if; end $$;
create schema teste; grant usage on schema teste to authenticated;
create function teste.sou(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000001601' || n, 'role', 'authenticated')::text, true) $$;
create function teste.v(nome text, q text, esperado text) returns void language plpgsql as $$ declare r text; n int; begin
  begin execute q; get diagnostics n = row_count; r := 'ok ' || n; exception when others then r := sqlstate || ' ' || sqlerrm; end;
  if r not like esperado || '%' then raise exception 'FALHA: % — esperado %, obtido %', nome, esperado, r; end if; raise notice 'ok  %', nome; end $$;
create function teste.igual(nome text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALHA: %', nome; end if; raise notice 'ok  %', nome; end $$;
create function teste.dia(n int) returns text language sql as $$ select ((now() at time zone 'Africa/Luanda')::date + n)::text $$;
create function teste.est(p_id text, x jsonb) returns text language sql as $$ select format('insert into public.estudantes(id, dados) values (%L, %L)', p_id, jsonb_build_object('id', p_id, 'nome', 'TESTE ' || p_id, 'unidade', 'Viana', 'curso', 'T16 Curso') || x) $$;
create function teste.pag(p_id text, x jsonb) returns text language sql as $$ select format('insert into public.pagamentos(id, dados) values (%L, %L)', p_id, jsonb_build_object('id', p_id, 'estudanteId', 't16_1', 'curso', 'T16 Curso', 'unidade', 'Viana', 'valorPago', 12500, 'categoria', 'Propina', 'data', teste.dia(0)) || x) $$;
grant execute on all functions in schema teste to authenticated;
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000001601' || n)::uuid, 't016_' || n || '@teste.local' from generate_series(1, 2) n;
update public.perfis p set ativo = true, perfil = v.p, unidade = v.u from (values (1,'directora',''),(2,'secretaria','Viana')) v(n, p, u) where p.id = ('00000000-0000-4000-8000-00000001601' || v.n)::uuid;
update public.configuracoes set dados = dados || '{"unidades":["Zango 2","Viana","Cazenga","T16 Vazia"]}' where id = 1;
insert into public.cursos (id, dados) values
  ('t16_c', '{"id":"t16_c","nome":"T16 Curso","duracao":"18 meses","valorMensalidade":12500,"valorInscricao":17500}'), ('t16_d', '{"id":"t16_d","nome":"T16 Outro"}'), ('t16_v', '{"id":"t16_v","nome":"T16 Vazio"}');
insert into public.estudantes (id, dados) values ('t16_antigo', '{"nome":"TESTE ANTIGO","unidade":"Zango 2","curso":"T16 Curso","bi":"INVALIDO1","dataMatricula":"2030-01-01","desconto":5000}'),
  ('t16_z', '{"nome":"TESTE Z","unidade":"Zango 2","curso":"T16 Outro","bi":"000000016LA116"}');
insert into public.registos (id, dados) values ('t16_t', '{"id":"t16_t","tipo":"turma","nome":"T16 Curso · Manhã","curso":"T16 Curso","unidade":"Viana"}'), ('t16_disc', '{"tipo":"disciplina","nome":"D","curso":"T16 Curso"}'),
  ('t16_pr', '{"tipo":"presenca","contexto":"aula","turma":"T16 Curso · Tarde"}'), ('t16_av', '{"tipo":"aviso","alvoTipo":"curso","alvo":"T16 Curso"}'), ('t16_av2', '{"tipo":"aviso","alvoTipo":"turma","alvo":"T16 Curso · Tarde"}'),
  ('t16_doc', '{"tipo":"documento","estudanteId":"t16_z","curso":"T16 Curso","turma":"T16 Curso · Tarde"}');
insert into public.emolumentos (id, dados) values ('t16_e', '{"nome":"T16 Aula","curso":"T16 Curso"}');

set local role authenticated;
select teste.sou(2);
-- BI
select teste.v('BI válido entra', teste.est('t16_1', '{"bi":"001234567la041"}'), 'ok 1');
select teste.igual('… e fica em maiúsculas', (select dados->>'bi' from public.estudantes where id = 't16_1') = '001234567LA041');
select teste.v('BI repetido, com espaços e minúsculas', teste.est('t16_2', '{"bi":"001 234 567 la 041"}'), '23505 Já existe um estudante');
select teste.v('BI repetido noutra unidade: recusado sem dizer de quem é', teste.est('t16_2', '{"bi":"000000016LA116"}'), '23505 Já existe um estudante com este número de documento. Confirme');
select teste.v('BI com letras a mais', teste.est('t16_2', '{"bi":"00TESTE7"}'), '22023 Número do BI inválido');
select teste.v('BI só com sinais', teste.est('t16_2', '{"bi":"---"}'), '22023 Número do BI inválido');
select teste.v('Passaporte declarado entra', teste.est('t16_2', '{"bi":"N1234567","documentoTipo":"Passaporte"}'), 'ok 1');
select teste.v('… curto demais não', teste.est('t16_3', '{"bi":"N12","documentoTipo":"Outro"}'), '22023 Número do documento inválido');
select teste.v('… tipo desconhecido não', teste.est('t16_3', '{"bi":"N1234567","documentoTipo":"X"}'), '22023 Tipo de documento');
select teste.v('… passar a BI sem mudar o número não', $$select public.fundir_estudante('t16_2', '{"documentoTipo":"BI"}')$$, '22023 Número do BI inválido');
select teste.v('Sem BI entra (entrega depois)', teste.est('t16_3', '{}'), 'ok 1');
select teste.v('Alterar para um BI repetido não', $$select public.fundir_estudante('t16_3', '{"bi":"001234567LA041"}')$$, '23505');
select teste.v('Gravar a mesma ficha outra vez passa', teste.est('t16_1', '{"bi":"001234567LA041"}') || ' on conflict (id) do update set dados = excluded.dados', 'ok 1');
-- Matrícula
select teste.v('Matrícula de hoje', teste.est('t16_4', jsonb_build_object('dataMatricula', teste.dia(0))), 'ok 1');
select teste.v('Matrícula de amanhã', teste.est('t16_5', jsonb_build_object('dataMatricula', teste.dia(1))), '22023 A data da matrícula não pode ser futura');
select teste.v('Mudar para data futura', format($$select public.fundir_estudante('t16_4', '{"dataMatricula":"%s"}')$$, teste.dia(30)), '22023 A data da matrícula');
select teste.v('Data que não existe', teste.est('t16_5', '{"dataMatricula":"2026-02-31"}'), '22023 Data da matrícula inválida');
select teste.v('Curso que não existe', teste.est('t16_5', '{"curso":"T16 Inventado"}'), '23503 O curso');
-- Desconto
select teste.v('Secretaria não inscreve com desconto', teste.est('t16_5', '{"desconto":1000}'), '42501 Só a Direcção dá');
select teste.v('… nem o escreve depois', $$select public.fundir_estudante('t16_1', '{"desconto":"1000"}')$$, '42501 Só a Direcção dá');
select teste.v('… inscreve com os valores do curso e desconto 0', teste.est('t16_5', '{"desconto":0,"valorInscricao":17500,"valorMatricula":0}'), 'ok 1');
select teste.v('… não baixa a inscrição', $$select public.fundir_estudante('t16_5', '{"valorInscricao":1}')$$, '42501 O valor da inscrição');
-- Pagamentos
select teste.v('Pagamento de hoje', teste.pag('t16_p1', '{}'), 'ok 1');
select teste.v('… de há 7 dias', teste.pag('t16_p2', jsonb_build_object('data', teste.dia(-7))), 'ok 1');
select teste.v('… de há 8 dias', teste.pag('t16_p3', jsonb_build_object('data', teste.dia(-8))), '22023 A data do pagamento');
select teste.v('… do século passado', teste.pag('t16_p3', '{"data":"1999-01-01"}'), '22023 A data do pagamento');
select teste.v('… «importado» escrito pela Secretaria não serve de atalho', teste.pag('t16_p3', '{"data":"1999-01-01","importado":true}'), '22023 A data do pagamento');
select teste.v('… de amanhã', teste.pag('t16_p3', jsonb_build_object('data', teste.dia(1))), 'P0001 Data do pagamento inválida ou no futuro');
select teste.v('Depois dos erros, o seguinte entra', teste.pag('t16_p3', '{}'), 'ok 1');
-- Preços e estágios
select teste.v('Secretaria não muda o preço de um artigo', $$update public.emolumentos set dados = dados || '{"valor":1}' where id = 't16_e'$$, 'ok 0');
select teste.v('… nem cria', $$insert into public.emolumentos(id, dados) values ('t16_e2', '{}')$$, '42501');
select teste.v('… nem muda o curso', $$update public.cursos set dados = dados || '{"valorMensalidade":1}' where id = 't16_c'$$, 'ok 0');
select teste.v('… nem coloca em estágio', $$insert into public.registos(id, dados) values ('t16_col', '{"tipo":"colocacao","estudanteId":"t16_1"}')$$, '42501');
select teste.v('… nem usa a função do nome do curso', $$select public.renomear_curso('t16_c', 'X novo')$$, '42501 Só a Direcção');
select teste.v('… nem a lista antiga de estágios', $$insert into public.estagios(id, dados) values ('t16_eg', '{"estudanteId":"t16_1","unidade":"Viana"}')$$, '42501 Os estágios registam-se');

select teste.sou(1);
select teste.v('Direcção: pagamento de há 300 dias', teste.pag('t16_p4', jsonb_build_object('data', teste.dia(-300))), 'ok 1');
select teste.v('… de há 2 anos não', teste.pag('t16_p5', jsonb_build_object('data', teste.dia(-800))), '22023 A data do pagamento');
select teste.v('… importado, sim', teste.pag('t16_p5', jsonb_build_object('data', teste.dia(-800), 'importado', true)), 'ok 1');
select teste.v('… dá um desconto', $$select public.fundir_estudante('t16_1', '{"desconto":1000}')$$, 'ok 1');
select teste.v('… também não usa a lista antiga de estágios', $$insert into public.estagios(id, dados) values ('t16_eg', '{"estudanteId":"t16_1"}')$$, '42501 Os estágios');
select teste.v('Ficha antiga com BI inválido, data futura e desconto continua editável', $$select public.fundir_estudante('t16_antigo', '{"contacto":"900"}')$$, 'ok 1');
-- Unidades
create temp table un as select dados->'unidades' as u from public.configuracoes where id = 1;
select teste.v('Tirar uma unidade sem uso', $$update public.configuracoes set dados = jsonb_set(dados, '{unidades}', (dados->'unidades') - 'T16 Vazia') where id = 1$$, 'ok 1');
select teste.v('Tirar uma com estudantes', $$update public.configuracoes set dados = jsonb_set(dados, '{unidades}', (dados->'unidades') - 'Viana') where id = 1$$, '23503 A unidade «Viana»');
select teste.v('Mudar-lhe o nome', $$update public.configuracoes set dados = jsonb_set(dados, '{unidades}', ((dados->'unidades') - 'Viana') || '["Viana 2"]') where id = 1$$, '23503 A unidade «Viana»');
select teste.v('Apagar a lista', $$update public.configuracoes set dados = dados - 'unidades' where id = 1$$, '23503 A unidade');
select teste.v('Apagar as configurações', $$delete from public.configuracoes where id = 1$$, '23503 A unidade');
select teste.v('Acrescentar uma unidade e mudar outra definição', $$update public.configuracoes set dados = jsonb_set(dados, '{unidades}', (dados->'unidades') || '["T16 Nova"]') || '{"regimes":[]}' where id = 1$$, 'ok 1');
-- Cursos
select teste.v('Eliminar curso com estudantes', $$delete from public.cursos where id = 't16_c'$$, '23503 O curso «T16 Curso» não se pode eliminar: tem 6 estudante(s), ');
select teste.v('Eliminar curso sem uso', $$delete from public.cursos where id = 't16_v'$$, 'ok 1');
select teste.v('Mudar o nome gravando a linha', $$update public.cursos set dados = dados || '{"nome":"T16 X"}' where id = 't16_c'$$, '23503 O nome do curso');
select teste.v('… ou por cima, como faz a aplicação', $$insert into public.cursos(id, dados) values ('t16_c', '{"nome":"T16 X"}') on conflict (id) do update set dados = excluded.dados$$, '23503 O nome do curso');
select teste.v('Mudar a mensalidade gravando a linha', $$update public.cursos set dados = dados || '{"valorMensalidade":13000}' where id = 't16_c'$$, 'ok 1');
select teste.v('Nome de outro curso, com outros acentos e maiúsculas', $$select public.renomear_curso('t16_c', ' t16  ÓUTRO ')$$, '23505 Já existe');
select teste.v('Curso novo com nome repetido', $$insert into public.cursos(id, dados) values ('t16_n', '{"nome":"t16 curso"}')$$, '23505 Já existe');
select teste.v('Nome vazio', $$select public.renomear_curso('t16_c', '  ')$$, '22023');
reset role; create temp table antes as select id, dados from public.pagamentos; grant select on antes to authenticated; set local role authenticated;
select teste.igual('Mudar o nome leva estudantes e registos', public.renomear_curso('t16_c', 'T16 Novo') @> '{"estudantes":6,"registos":5,"nome":"T16 Novo"}');
select teste.igual('… nenhum estudante fica no nome antigo', not exists (select 1 from public.estudantes where dados->>'curso' = 'T16 Curso'));
select teste.igual('… turma, presença, disciplina e avisos', (select string_agg(coalesce(dados->>'nome', '') || '|' || coalesce(dados->>'curso', '') || '|' || coalesce(dados->>'turma', '') || '|' || coalesce(dados->>'alvo', ''), ';' order by id) from public.registos where id in ('t16_t','t16_disc','t16_pr','t16_av','t16_av2'))
  = '||' || '|T16 Novo;||' || '|T16 Novo · Tarde;D|T16 Novo||;||T16 Novo · Tarde|;T16 Novo · Manhã|T16 Novo||');
select teste.igual('… o documento emitido fica como estava', (select dados->>'curso' from public.registos where id = 't16_doc') = 'T16 Curso');
select teste.igual('… os pagamentos ficam iguais', not exists (select 1 from antes a join public.pagamentos p using (id) where a.dados is distinct from p.dados));
select teste.igual('… o nome antigo fica guardado', (select dados->'nomesAnteriores' from public.cursos where id = 't16_c') = '["T16 Curso"]');
select teste.v('… e um ecrã desactualizado não o apaga', $$update public.cursos set dados = (dados - 'nomesAnteriores') || '{"condicoes":"x"}' where id = 't16_c'$$, 'ok 1');
select teste.igual('… (confirmado)', (select dados->'nomesAnteriores' from public.cursos where id = 't16_c') = '["T16 Curso"]');
select teste.v('Ninguém reutiliza o nome antigo', $$insert into public.cursos(id, dados) values ('t16_n', '{"nome":"T16 Curso"}')$$, '23505 Já existe');
select teste.sou(2);
select teste.v('Matrícula de um ecrã com o nome antigo', teste.est('t16_9', '{"bi":"009999999LA099"}'), 'ok 1');
select teste.igual('… entra no nome novo', (select dados->>'curso' from public.estudantes where id = 't16_9') = 'T16 Novo');
select teste.v('Turma de um ecrã com o nome antigo', $$insert into public.registos(id, dados) values ('t16_t2', '{"tipo":"turma","nome":"TT","curso":"T16 Curso","unidade":"Viana"}')$$, 'ok 1');
select teste.igual('… também', (select dados->>'curso' from public.registos where id = 't16_t2') = 'T16 Novo');
select teste.sou(1);
select teste.v('Presença de um ecrã com o nome antigo', $$insert into public.registos(id, dados) values ('t16_pr2', '{"tipo":"presenca","turma":"T16 Curso · Tarde"}')$$, 'ok 1');
select teste.igual('… fica no grupo certo', (select dados->>'turma' from public.registos where id = 't16_pr2') = 'T16 Novo · Tarde');
select teste.igual('Voltar ao nome antigo é permitido', public.renomear_curso('t16_c', 'T16 Curso')->>'estudantes' = '7');
select teste.v('O desvio só vale dentro da função', $$update public.cursos set dados = dados || '{"nome":"T16 Y"}' where id = 't16_c'$$, '23503 O nome do curso');
rollback;
