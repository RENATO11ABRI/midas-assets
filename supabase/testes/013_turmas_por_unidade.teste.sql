-- Testes da migração 013, só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
-- Correr: psql -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/013_turmas_por_unidade.teste.sql
begin;
create schema teste; grant usage on schema teste to anon, authenticated;
create function teste.sou(n int) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000001301' || n, 'role', 'authenticated')::text, true) $$;
create function teste.tenta(q text) returns text language plpgsql as $$ declare n int; begin execute q; get diagnostics n = row_count; return n::text; exception when others then return 'ERRO ' || sqlerrm; end $$;
create function teste.igual(nome text, obtido text, esperado text) returns void language plpgsql as $$ begin
  if obtido is distinct from esperado and not (esperado like 'ERRO%' and obtido like esperado || '%') then raise exception 'FALHA: % — esperado %, obtido %', nome, esperado, obtido; end if;
  raise notice 'ok  %', nome; end $$;
grant execute on all functions in schema teste to anon, authenticated;
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000001301' || n)::uuid, 't013_' || n || '@teste.local' from generate_series(1, 4) n;
update public.perfis p set ativo = true, perfil = v.p, unidade = v.u from (values (1,'directora',''),(2,'secretaria','Zango 2'),(3,'secretaria',''),(4,'coordenador','')) v(n, p, u) where p.id = ('00000000-0000-4000-8000-00000001301' || v.n)::uuid;
insert into public.registos (id, dados) values
 ('t013_z', '{"id":"t013_z","tipo":"turma","nome":"T013 Z","unidade":"Zango 2","estudantes":["a"]}'), ('t013_v', '{"id":"t013_v","tipo":"turma","nome":"T013 V","unidade":"Viana","estudantes":["b","c"]}'),
 ('t013_hz', '{"id":"t013_hz","tipo":"horario","turma":"T013 Z","dia":"Segunda"}'), ('t013_hv', '{"id":"t013_hv","tipo":"horario","turma":"T013 V","dia":"Segunda"}'),
 ('t013_d', '{"id":"t013_d","tipo":"disciplina","nome":"T013 D","curso":"x","modulo":"1"}');
set local role authenticated;
select teste.sou(2);
select teste.igual('Secretaria altera a turma da sua unidade', teste.tenta($$update public.registos set dados = dados || '{"estudantes":["a","d"]}' where id = 't013_z'$$), '1');
select teste.igual('… não altera a de outra unidade', teste.tenta($$update public.registos set dados = dados || '{"estudantes":[]}' where id = 't013_v'$$), '0');
select teste.igual('… nem pelo caminho que a aplicação usa (gravar por cima)', teste.tenta($$insert into public.registos(id, dados) values ('t013_v', '{"tipo":"turma","nome":"T013 V","unidade":"Viana","estudantes":[]}') on conflict (id) do update set dados = excluded.dados$$), 'ERRO');
select teste.igual('… nem a puxa para a sua unidade', teste.tenta($$insert into public.registos(id, dados) values ('t013_v', '{"tipo":"turma","nome":"T013 V","unidade":"Zango 2","estudantes":[]}') on conflict (id) do update set dados = excluded.dados$$), 'ERRO');
select teste.igual('… nem empurra a sua para outra', teste.tenta($$update public.registos set dados = dados || '{"unidade":"Viana"}' where id = 't013_z'$$), 'ERRO');
select teste.igual('… não cria turma noutra unidade', teste.tenta($$insert into public.registos(id, dados) values ('t013_n', '{"tipo":"turma","nome":"N","unidade":"Viana"}')$$), 'ERRO');
select teste.igual('… não cria turma sem unidade', teste.tenta($$insert into public.registos(id, dados) values ('t013_n', '{"tipo":"turma","nome":"N"}')$$), 'ERRO');
select teste.igual('… cria na sua', teste.tenta($$insert into public.registos(id, dados) values ('t013_n', '{"tipo":"turma","nome":"T013 N","unidade":"Zango 2"}')$$), '1');
select teste.igual('… não apaga a de outra', teste.tenta($$delete from public.registos where id = 't013_v'$$), '0');
select teste.igual('Horário: altera o da sua turma', teste.tenta($$update public.registos set dados = dados || '{"dia":"Terça"}' where id = 't013_hz'$$), '1');
select teste.igual('… não altera o de outra', teste.tenta($$update public.registos set dados = dados || '{"dia":"Terça"}' where id = 't013_hv'$$), '0');
select teste.igual('… não apaga o de outra', teste.tenta($$delete from public.registos where id = 't013_hv'$$), '0');
select teste.igual('… não cria para outra', teste.tenta($$insert into public.registos(id, dados) values ('t013_h2', '{"tipo":"horario","turma":"T013 V"}')$$), 'ERRO');
select teste.igual('… apaga o da sua', teste.tenta($$delete from public.registos where id = 't013_hz'$$), '1');
select teste.igual('… e apaga a sua turma', teste.tenta($$delete from public.registos where id = 't013_n'$$), '1');
select teste.igual('… cria aula e apaga a turma antes da aula', teste.tenta($$insert into public.registos(id, dados) values ('t013_t2', '{"tipo":"turma","nome":"T013 T2","unidade":"Zango 2"}')$$) || teste.tenta($$insert into public.registos(id, dados) values ('t013_h3', '{"tipo":"horario","turma":"T013 T2"}')$$) || teste.tenta($$delete from public.registos where id = 't013_t2'$$), '111');
select teste.igual('… a aula sem turma não se altera', teste.tenta($$update public.registos set dados = dados || '{"dia":"Sexta"}' where id = 't013_h3'$$), '0');
select teste.igual('… mas apaga-se', teste.tenta($$delete from public.registos where id = 't013_h3'$$), '1');
select teste.igual('Disciplinas (do curso): como estavam', teste.tenta($$update public.registos set dados = dados || '{"modulo":"2"}' where id = 't013_d'$$), '1');
select teste.igual('Continua a ver as turmas de todas as unidades', (select count(*)::text from public.registos where id in ('t013_z','t013_v')), '2');
select teste.sou(3);
select teste.igual('Secretaria sem unidade atribuída não altera nenhuma', teste.tenta($$update public.registos set dados = dados where id in ('t013_z','t013_v')$$), '0');
select teste.sou(4);
select teste.igual('Coordenação altera as duas', teste.tenta($$update public.registos set dados = dados where id in ('t013_z','t013_v')$$), '2');
select teste.sou(1);
select teste.igual('Direcção altera as duas', teste.tenta($$update public.registos set dados = dados where id in ('t013_z','t013_v')$$), '2');
select teste.igual('… e a lista da outra unidade ficou inteira', (select dados->>'estudantes' from public.registos where id = 't013_v'), '["b", "c"]');
rollback;
