-- Testes da migração 006, só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/006_permissoes.sql
-- Cada verificação escreve "ok"; a primeira falha pára com erro.
begin;
-- Esta bateria usa pagamentos incompletos e sem forma de propósito. Com a 021 aplicada, essa regra (que tem bateria própria) fica desligada só aqui dentro.
do $$ begin if exists (select 1 from pg_trigger where tgname = 'x_integral') then alter table public.pagamentos disable trigger x_integral; end if; end $$;
-- As datas e os estágios desta bateria são fixos; as regras da 016 sobre eles têm testes próprios.
do $$ declare t record; begin for t in select tgname, tgrelid::regclass::text r from pg_trigger where tgname in ('guarda_data_pagamento', 'fecha_estagios') loop
  execute format('alter table %s disable trigger %I', t.r, t.tgname); end loop; end $$;
create schema teste; grant usage on schema teste to anon, authenticated;
create function teste.sou(p uuid) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true) $$;
-- Corre um comando com o perfil actual e devolve 'N' linhas ou o erro.
create function teste.tenta(q text) returns text language plpgsql as $$ declare n int; begin execute q; get diagnostics n = row_count; return n::text; exception when others then return 'ERRO ' || sqlerrm; end $$;
create function teste.conta(q text) returns text language plpgsql as $$ declare n int; begin execute 'select count(*) from ' || q into n; return n::text; exception when others then return 'ERRO ' || sqlerrm; end $$;
create function teste.igual(nome text, obtido text, esperado text) returns void language plpgsql as $$ begin
  if obtido is distinct from esperado and not (esperado like 'ERRO%' and obtido like esperado || '%') then raise exception 'FALHA: % — esperado %, obtido %', nome, esperado, obtido; end if;
  raise notice 'ok  %', nome; end $$;
grant execute on all functions in schema teste to anon, authenticated;

insert into auth.users (id, email, raw_app_meta_data) select ('00000000-0000-4000-8000-00000000000' || n)::uuid, 't006_' || p || '@teste.local',
  jsonb_strip_nulls(jsonb_build_object('perfil', p, 'unidade', u, 'estudante_id', e))
from (values (1,'admin',null,null),(2,'directora',null,null),(3,'secretaria','Zango 2',null),(4,'secretaria','Viana',null),(5,'financeiro',null,null),(6,'coordenador_estagios',null,null),(7,'professor',null,null),(8,'delegado',null,null),(9,'estudante',null,'t006_a')) v(n,p,u,e)
where p <> 'secretaria' or true on conflict do nothing;
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-4000-8000-0000000000aa', 't006_intruso@teste.local', '{"nome":"Intruso","perfil":"admin"}');
insert into public.estudantes (id, dados) values
 ('t006_a', '{"id":"t006_a","nome":"TESTE A","matricula":"T006-A","unidade":"Zango 2","bi":"TESTE-BI","curso":"x"}'),
 ('t006_b', '{"id":"t006_b","nome":"TESTE B","matricula":"T006-B","unidade":"Viana","curso":"x"}');
insert into public.fechos (id, dados) values ('t006_f', '{"id":"t006_f","data":"2026-01-05","funcionario":"Todos"}');
insert into public.pagamentos (id, dados) values
 ('t006_p', '{"id":"t006_p","recibo":"T006-1","estudanteId":"t006_a","unidade":"Zango 2","valorPago":12500,"data":"2026-02-01","categoria":"Propina","mesReferencia":"2026-02","confirmado":true}'),
 ('t006_q', '{"id":"t006_q","recibo":"T006-2","estudanteId":"t006_b","unidade":"Viana","valorPago":12500,"data":"2026-02-01","confirmado":false}'),
 ('t006_x', '{"id":"t006_x","recibo":"T006-3","estudanteId":"t006_a","unidade":"Zango 2","valorPago":500,"data":"2026-01-05","confirmado":true}');
insert into public.registos (id, dados) values ('t006_n', '{"id":"t006_n","tipo":"nota","estudanteId":"t006_a","publicada":false,"p1":9}'), ('t006_d', '{"id":"t006_d","tipo":"devolucao","unidade":"Viana","valor":1}'),
  ('t006_s1', '{"tipo":"saldo_inicial","estudanteId":"t006_a","unidade":"Zango 2","valor":20000,"descricao":"interna"}'), ('t006_s2', '{"tipo":"devolucao","estudanteId":"t006_a","unidade":"Zango 2","valor":500,"motivo":"interno"}'), ('t006_s3', '{"tipo":"saldo_inicial","estudanteId":"t006_b","unidade":"Viana","valor":7}');

set local role anon; select set_config('request.jwt.claims', '{}', true);
select teste.igual('Sem sessão: estudantes', teste.conta('public.estudantes'), '0');
select teste.igual('Sem sessão: cursos (a tarefa que mantém a base acordada continua a ter resposta)', teste.conta('public.cursos'), '0');
select teste.igual('Sem sessão: números de recibo', teste.tenta('select public.proximo_contador(''recibo'')'), 'ERRO');
set local role authenticated;

select teste.sou('00000000-0000-4000-8000-0000000000aa');
select teste.igual('Auto-registo: não lê cursos', teste.conta('public.cursos'), '0');
select teste.igual('Auto-registo: não lê estudantes', teste.conta('public.estudantes'), '0');
select teste.igual('Auto-registo: não se activa', teste.tenta('update public.perfis set ativo = true, perfil = ''admin'''), '0');
select teste.igual('Auto-registo: não gera recibos', teste.tenta('select public.proximo_contador(''recibo'')'), 'ERRO');

select teste.sou('00000000-0000-4000-8000-000000000003');  -- Secretaria Zango 2
select teste.igual('Secretaria: só a sua unidade', teste.conta('public.estudantes where id like ''t006%'''), '1');
select teste.igual('Secretaria: só os seus pagamentos', teste.conta('public.pagamentos where id like ''t006%'''), '2');
select teste.igual('Secretaria: não inscreve noutra unidade', teste.tenta($$insert into public.estudantes(id,dados) values('t006_z','{"unidade":"Viana"}')$$), 'ERRO');
select teste.igual('Secretaria: regista pagamento', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_c','{"recibo":"T006-4","estudanteId":"t006_a","unidade":"Zango 2","valorPago":12500,"data":"2026-02-02","confirmado":true,"confirmadoPor":"Director","importado":true,"chaveOperacao":"op1"}')$$), '1');
select teste.igual('Secretaria: o pagamento fica por confirmar e não conta como importado', (select (dados->>'confirmado') || coalesce(dados->>'confirmadoPor','') || coalesce(dados->>'importado','') from public.pagamentos where id = 't006_c'), 'false');
select teste.igual('Secretaria: o mesmo clique não entra duas vezes', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_c2','{"recibo":"T006-5","estudanteId":"t006_a","unidade":"Zango 2","valorPago":12500,"data":"2026-02-02","chaveOperacao":"op1"}')$$), 'ERRO duplicate');
select teste.igual('Secretaria: a mesma mensalidade não se paga duas vezes', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_c3','{"recibo":"T006-6","estudanteId":"t006_a","unidade":"Zango 2","valorPago":12500,"data":"2026-02-02","categoria":"Propina","mesReferencia":"2026-02"}')$$), 'ERRO duplicate');
select teste.igual('Secretaria: valor negativo', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_c4','{"estudanteId":"t006_a","unidade":"Zango 2","valorPago":-5,"data":"2026-02-02"}')$$), 'ERRO Valor');
select teste.igual('Secretaria: dia fechado', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_c5','{"estudanteId":"t006_a","unidade":"Zango 2","valorPago":5,"data":"2026-01-05"}')$$), 'ERRO O caixa');
select teste.igual('Secretaria: não muda o valor', teste.tenta($$update public.pagamentos set dados = dados || '{"valorPago":1}' where id='t006_p'$$), 'ERRO Só a Direcção');
select teste.igual('Secretaria: não confirma', teste.tenta($$update public.pagamentos set dados = dados || '{"confirmado":true}' where id='t006_c'$$), 'ERRO');
select teste.igual('Secretaria: não insere um pagamento já anulado', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_r0','{"recibo":"t006_r0","estudanteId":"t006_a","unidade":"Zango 2","data":"2026-02-02","anulado":true,"valorPago":0,"valorOriginal":900,"motivoAnulacao":"engano","anuladoPor":"Autor antigo"}')$$), 'ERRO Um pagamento não nasce');
select teste.igual('Secretaria: não anula sem motivo', teste.tenta($$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":12500}' where id='t006_p'$$), 'ERRO A anulação exige');
select teste.igual('Secretaria: não anula sem guardar o valor original', teste.tenta($$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":1,"motivoAnulacao":"engano"}' where id='t006_p'$$), 'ERRO A anulação tem');
select teste.igual('Secretaria: não anula num dia fechado', teste.tenta($$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":500,"motivoAnulacao":"engano"}' where id='t006_x'$$), 'ERRO O caixa');
select teste.igual('Secretaria: anula com motivo', teste.tenta($$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":12500,"motivoAnulacao":"engano","anuladoPor":"Outra pessoa"}' where id='t006_p'$$), '1');
select teste.igual('Anulação: o autor é quem entrou', (select dados->>'anuladoPor' from public.pagamentos where id='t006_p'), 't006_secretaria@teste.local');
select teste.igual('Secretaria: não apaga pagamentos', teste.tenta('delete from public.pagamentos'), '0');
select teste.igual('Secretaria: não fecha o caixa', teste.tenta($$insert into public.fechos(id,dados) values('t006_g','{"data":"2026-02-01"}')$$), 'ERRO');
select teste.igual('Secretaria: não vê devoluções de outra unidade', teste.conta('public.registos where id=''t006_d'''), '0');
select teste.igual('Secretaria: acesso fica registado', teste.tenta($$insert into public.registos(id,dados) values('t006_ac','{"tipo":"acesso"}')$$), '1');
select teste.igual('Secretaria: não lê os acessos', teste.conta('public.registos where id=''t006_ac'''), '0');
select teste.igual('Secretaria: edita a ficha só com os campos mudados', (public.fundir_estudante('t006_a','{"contacto":"900000000"}')->>'nome'), 'TESTE A');
select teste.igual('Secretaria: não edita ficha de outra unidade', teste.tenta($$select public.fundir_estudante('t006_b','{"nome":"x"}')$$), 'ERRO Sem permissão');

select teste.sou('00000000-0000-4000-8000-000000000005');  -- Financeiro
select teste.igual('Financeiro: vê todos os pagamentos', teste.conta('public.pagamentos where id like ''t006%'''), '4');
select teste.igual('Financeiro: não altera pagamentos', teste.tenta($$update public.pagamentos set dados = dados || '{"confirmado":true}' where id='t006_q'$$), '0');

select teste.sou('00000000-0000-4000-8000-000000000006');  -- Coordenador de Estágios
select teste.igual('Coord. Estágios: vê estudantes', teste.conta('public.estudantes where id like ''t006%'''), '2');
select teste.igual('Coord. Estágios: não vê dinheiro', teste.conta('public.pagamentos'), '0');

select teste.sou('00000000-0000-4000-8000-000000000007');  -- Professor
select teste.igual('Professor: não lê fichas nem dinheiro', teste.conta('public.estudantes') || teste.conta('public.pagamentos'), '00');
select teste.igual('Professor: recebe a lista da turma', teste.conta('public.lista_turma() where id like ''t006%'''), '2');
select teste.igual('Professor: lança nota', teste.tenta($$update public.registos set dados = dados || '{"p1":12}' where id='t006_n'$$), '1');
select teste.igual('Professor: não publica notas', teste.tenta($$update public.registos set dados = dados || '{"publicada":true}' where id='t006_n'$$), 'ERRO');
select teste.sou('00000000-0000-4000-8000-000000000008');  -- Delegado
select teste.igual('Delegado: não altera notas', teste.tenta($$update public.registos set dados = dados || '{"p1":20}' where id='t006_n'$$), '0');

select teste.sou('00000000-0000-4000-8000-000000000009');  -- Estudante
select teste.igual('Estudante: não lê tabelas', teste.conta('public.estudantes') || teste.conta('public.cursos') || teste.conta('public.registos') || teste.conta('public.pagamentos'), '0000');
select teste.igual('Estudante: recebe só a sua ficha, sem BI', (select (d->'estudante'->>'nome') || coalesce(d->'estudante'->>'bi','') || jsonb_array_length(d->'registos') from public.portal_dados() d), 'TESTE A2');
select teste.igual('Estudante: dívida anterior e devoluções só as suas, sem notas internas', (select string_agg((r->>'tipo') || (r->>'valor') || coalesce(r->>'descricao', r->>'motivo', ''), ',' order by r->>'tipo') from public.portal_dados() d, jsonb_array_elements(d->'registos') r), 'devolucao500,saldo_inicial20000');

reset role; update public.perfis set trocar_senha = true where id = '00000000-0000-4000-8000-000000000009'; set local role authenticated;
select teste.igual('Estudante por activar: não recebe dados', (select public.portal_dados()::text), '{"trocarSenha": true}');

select teste.sou('00000000-0000-4000-8000-000000000002');  -- Directora
select teste.igual('Directora: confirma', teste.tenta($$update public.pagamentos set dados = dados || '{"confirmado":true}' where id='t006_q'$$), '1');
select teste.igual('Directora: nem ela muda o valor', teste.tenta($$update public.pagamentos set dados = dados || '{"valorPago":1}' where id='t006_q'$$), 'ERRO Um pagamento registado');
select teste.igual('Directora: um anulado não volta a valer', teste.tenta($$update public.pagamentos set dados = dados || '{"anulado":false,"valorPago":12500}' where id='t006_p'$$), 'ERRO Um pagamento anulado');
select teste.igual('Directora: anula num dia fechado', teste.tenta($$update public.pagamentos set dados = dados || '{"anulado":true,"valorPago":0,"valorOriginal":500,"motivoAnulacao":"engano"}' where id='t006_x'$$), '1');
select teste.igual('Directora: repõe um anulado completo', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_r1','{"recibo":"t006_r1","estudanteId":"t006_a","unidade":"Zango 2","data":"2026-02-02","anulado":true,"valorPago":0,"valorOriginal":900,"motivoAnulacao":"engano","anuladoPor":"Autor antigo"}')$$), '1');
select teste.igual('Reposição: mantém quem anulou', (select dados->>'anuladoPor' from public.pagamentos where id='t006_r1'), 'Autor antigo');
select teste.igual('Directora: anulado com valor a contar é recusado', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_r2','{"recibo":"t006_r2","estudanteId":"t006_a","unidade":"Zango 2","data":"2026-02-02","anulado":true,"valorPago":900,"valorOriginal":900,"motivoAnulacao":"engano","anuladoPor":"Autor antigo"}')$$), 'ERRO Um pagamento anulado só');
select teste.igual('Directora: anulado sem valor original é recusado', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_r2','{"recibo":"t006_r2","estudanteId":"t006_a","unidade":"Zango 2","data":"2026-02-02","anulado":true,"valorPago":0,"motivoAnulacao":"engano","anuladoPor":"Autor antigo"}')$$), 'ERRO Um pagamento anulado só');
select teste.igual('Directora: anulado sem motivo é recusado', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_r2','{"recibo":"t006_r2","estudanteId":"t006_a","unidade":"Zango 2","data":"2026-02-02","anulado":true,"valorPago":0,"valorOriginal":900,"anuladoPor":"Autor antigo"}')$$), 'ERRO Um pagamento anulado só');
select teste.igual('Directora: importa para um dia fechado', teste.tenta($$insert into public.pagamentos(id,dados) values('t006_i','{"recibo":"T006-9","estudanteId":"t006_a","unidade":"Zango 2","valorPago":5,"data":"2026-01-05","importado":true,"lote":"L1"}')$$), '1');
select teste.igual('Directora: só apaga linhas importadas', teste.tenta('delete from public.pagamentos where id like ''t006%'''), '1');
select teste.igual('Directora: não lê a auditoria', teste.conta('public.auditoria'), '0');
select teste.sou('00000000-0000-4000-8000-000000000001');  -- Director
select teste.igual('Director: lê a auditoria', (teste.conta('public.auditoria where registo_id=''t006_i''')), '2');
rollback;
