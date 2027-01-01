-- Testes da migração 011, só para uma RÉPLICA isolada com 001 a 011 (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/011_delegado_e_documentos.teste.sql
-- A conta do bloqueio compara-se com o ecrã em 011_paridade.mjs; aqui provam-se os acessos.
begin;
create schema teste; grant usage on schema teste to anon, authenticated;
create function teste.sou(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000001101' || n, 'role', 'authenticated')::text, true) $$;
create function teste.tenta(q text) returns text language plpgsql as $$ declare n int; begin execute q; get diagnostics n = row_count; return n::text; exception when others then return 'ERRO ' || sqlerrm; end $$;
create function teste.le(q text) returns text language plpgsql as $$ declare r text; begin execute q into r; return coalesce(r, '-'); exception when others then return 'ERRO ' || sqlerrm; end $$;
create function teste.igual(nome text, obtido text, esperado text) returns void language plpgsql as $$ begin
  if obtido is distinct from esperado and not (esperado like 'ERRO%' and obtido like esperado || '%') then raise exception 'FALHA: % — esperado %, obtido %', nome, esperado, obtido; end if;
  raise notice 'ok  %', nome; end $$;
grant execute on all functions in schema teste to anon, authenticated;

insert into auth.users (id, email, raw_app_meta_data) select ('00000000-0000-4000-8000-00000001101' || n)::uuid, 't011_' || n || '@teste.local', jsonb_strip_nulls(jsonb_build_object('perfil', p, 'unidade', u, 'estudante_id', e))
from (values (1,'directora',null,null),(2,'secretaria','Zango 2',null),(3,'secretaria','Viana',null),(4,'secretaria',null,null),(5,'coordenador_estagios',null,null),(6,'professor',null,null),(7,'delegado',null,null),(8,'estudante',null,'t011_b'),(9,'delegado',null,'t011_a'),(0,'financeiro',null,null)) v(n,p,u,e);
insert into public.estudantes (id, dados) values
 ('t011_a', '{"id":"t011_a","nome":"TESTE A","matricula":"T011-A","unidade":"Zango 2","turma":"T011 X"}'),
 ('t011_b', '{"id":"t011_b","nome":"TESTE B","matricula":"T011-B","unidade":"Viana","turma":"T011 X"}'),
 ('t011_c', '{"id":"t011_c","nome":"TESTE C","matricula":"T011-C","unidade":"Zango 2","turma":"T011 X"}');
insert into public.registos (id, dados) select 't011_' || t || '_' || e, jsonb_build_object('id', 't011_' || t || '_' || e, 'tipo', t, 'estudanteId', 't011_' || e, 'tipoDocumento', 'Cartão', 'publicada', false)
from unnest(array['documento','colocacao','excepcao','nota']) t, unnest(array['a','b']) e;
insert into public.registos (id, dados) values ('t011_av', '{"id":"t011_av","tipo":"aviso","texto":"TESTE"}'), ('t011_orfao', '{"id":"t011_orfao","tipo":"documento"}');
create function teste.docs() returns text language sql as $$ select count(*) filter (where dados->>'estudanteId' = 't011_a') || '/' || count(*) filter (where dados->>'estudanteId' = 't011_b') from public.registos where id like 't011%' $$;
grant execute on function teste.docs() to authenticated;
create function teste.acesso(t text) returns text language sql as $$ select teste.le('select string_agg(id, '','' order by id) from public.acesso_aulas(null, ' || coalesce(quote_literal(t), 'null') || ') where id like ''t011%''') $$;
grant execute on function teste.acesso(text) to anon, authenticated;

set local role anon; select set_config('request.jwt.claims', '{}', true);
select teste.igual('Sem sessão: sem lista de presenças', teste.acesso(null), 'ERRO permission denied');
set local role authenticated;

-- Quem recebe o sinal de Presenças
select teste.sou(7); select teste.igual('Delegado: recebe o sinal', teste.acesso(null), 't011_a,t011_b,t011_c');
select teste.igual('Delegado: só três colunas, sem valores nem motivos', teste.le('select string_agg(k, '','' order by k) from (select jsonb_object_keys(to_jsonb(x)) k from (select * from public.acesso_aulas() limit 1) x) y'), 'aulas_bloqueadas,id,praticas_livres');
select teste.igual('Delegado: continua sem ler pagamentos', teste.le('select count(*)::text from public.pagamentos'), '0');
select teste.igual('Delegado: não chama as contas internas', teste.le('select public.aa_num(''1'')::text'), 'ERRO permission denied');
select teste.igual('Uma turma só', teste.acesso('T011 X'), 't011_a,t011_b,t011_c');
select teste.igual('Turma que não existe', teste.acesso('T011 Y'), '-');
select teste.sou(9); select teste.igual('Delegado com conta ligada a um estudante: só a sua turma e unidade', teste.acesso(null), 't011_a,t011_c');
select teste.sou(6); select teste.igual('Professor: recebe', teste.acesso(null), 't011_a,t011_b,t011_c');
select teste.sou(5); select teste.igual('Coordenador de Estágios: recebe', teste.acesso(null), 't011_a,t011_b,t011_c');
select teste.sou(1); select teste.igual('Directora: recebe', teste.acesso(null), 't011_a,t011_b,t011_c');
select teste.sou(2); select teste.igual('Secretaria: não usa esta função', teste.acesso(null), 'ERRO Sem permissão');
select teste.sou(0); select teste.igual('Financeiro: não usa esta função', teste.acesso(null), 'ERRO Sem permissão');
select teste.sou(8); select teste.igual('Estudante: não usa esta função', teste.acesso(null), 'ERRO Sem permissão');

-- Processo académico por unidade
select teste.sou(2); select teste.igual('Secretaria Zango 2: lê os 4 do seu estudante e nenhum do outro', teste.docs(), '4/0');
select teste.igual('Secretaria: continua a ler os avisos', teste.le('select count(*)::text from public.registos where id = ''t011_av'''), '1');
select teste.igual('Secretaria: não lê documento sem estudante', teste.le('select count(*)::text from public.registos where id = ''t011_orfao'''), '0');
select teste.igual('Secretaria: cria documento do seu estudante', teste.tenta($$insert into public.registos(id,dados) values('t011_n1','{"id":"t011_n1","tipo":"documento","estudanteId":"t011_a","tipoDocumento":"Declaração"}')$$), '1');
select teste.igual('… e a declaração recebe número', teste.le('select (dados->>''numero'' like ''DEC-%'')::text from public.registos where id = ''t011_n1'''), 'true');
select teste.igual('Secretaria: reenvia o mesmo documento', teste.tenta($$insert into public.registos(id,dados) values('t011_documento_a','{"id":"t011_documento_a","tipo":"documento","estudanteId":"t011_a","estado":"Entregue"}') on conflict (id) do update set dados = excluded.dados$$), '1');
select teste.igual('Secretaria: não cria documento de outra unidade', teste.tenta($$insert into public.registos(id,dados) values('t011_n2','{"tipo":"documento","estudanteId":"t011_b"}')$$), 'ERRO new row violates');
select teste.igual('Secretaria: não altera documento de outra unidade', teste.tenta($$update public.registos set dados = dados || '{"estado":"Entregue"}' where id = 't011_documento_b'$$), '0');
select teste.igual('Secretaria: não passa um documento para outra unidade', teste.tenta($$update public.registos set dados = dados || '{"estudanteId":"t011_b"}' where id = 't011_documento_a'$$), 'ERRO new row violates');
select teste.igual('Secretaria: não apaga documento de outra unidade', teste.tenta($$delete from public.registos where id = 't011_documento_b'$$), '0');
select teste.igual('Secretaria: continua sem lançar notas', teste.tenta($$insert into public.registos(id,dados) values('t011_n3','{"tipo":"nota","estudanteId":"t011_a"}')$$), 'ERRO');
select teste.sou(3); select teste.igual('Secretaria Viana: só os do seu estudante', teste.docs(), '0/4');
select teste.sou(4); select teste.igual('Secretaria sem unidade: nenhum', teste.docs(), '0/0');
select teste.sou(1); select teste.igual('Directora: todos', teste.docs(), '5/4');
select teste.sou(5); select teste.igual('Coordenador de Estágios: como estava', teste.docs(), '5/4');
select teste.sou(6); select teste.igual('Professor: como estava', teste.docs(), '5/4');
select teste.igual('Professor: continua a lançar notas', teste.tenta($$insert into public.registos(id,dados) values('t011_n4','{"id":"t011_n4","tipo":"nota","estudanteId":"t011_b","publicada":false}')$$), '1');
select teste.sou(8); select teste.igual('Estudante: o portal continua a dar-lhe o seu documento e a colocação', teste.le('select count(*)::text from jsonb_array_elements(public.portal_dados()->''registos'') r where r->>''tipo'' in (''documento'',''colocacao'')'), '2');

-- Transferência: o processo segue o estudante
reset role; update public.estudantes set dados = dados || '{"unidade":"Viana"}' where id = 't011_a'; set local role authenticated;
select teste.sou(3); select teste.igual('Depois da transferência, a nova unidade lê o processo', teste.docs(), '5/5');
select teste.sou(2); select teste.igual('… e a antiga deixa de o ler', teste.docs(), '0/0');
do $$ begin raise notice 'TUDO CERTO: migração 011 validada nesta réplica.'; end $$;
rollback;
