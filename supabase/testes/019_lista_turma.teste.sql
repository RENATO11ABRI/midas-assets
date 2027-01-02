-- Migração 019, só para uma RÉPLICA isolada: cada perfil recebe exactamente a mesma lista antes e depois. Tudo é desfeito no fim.
-- Correr da raiz do repositório: psql -Xq -v ON_ERROR_STOP=1 -d <replica> -f supabase/testes/019_lista_turma.teste.sql
begin;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000019001', 't019@teste.local');
insert into public.estudantes (id, dados) select 't19_' || n, jsonb_build_object('nome', 'TESTE ' || n, 'matricula', 'T19-' || n, 'unidade', (array['Viana','Cazenga','Zango 2'])[n % 3 + 1]) from generate_series(1, 30) n;
create function pg_temp.fotos() returns table (caso text, n bigint, soma text) language plpgsql as $$ declare p text; u text; a boolean; begin
  foreach p in array array['admin','directora','financeiro','secretaria','coordenador','coordenador_estagios','professor','delegado','estudante'] loop foreach u in array array['Viana', null] loop foreach a in array array[true, false] loop
    update public.perfis set perfil = p, unidade = u, ativo = a where id = '00000000-0000-4000-8000-000000019001';
    perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000019001","role":"authenticated"}', true);
    return query select concat_ws(' ', p, coalesce(u, 'sem unidade'), a), count(*), md5(string_agg(l::text, '|' order by l.id)) from public.lista_turma() l; end loop; end loop; end loop;
  perform set_config('request.jwt.claims', '', true); return query select 'sem sessão', count(*), md5(string_agg(l::text, '|' order by l.id)) from public.lista_turma() l; end $$;
create temp table depois as select * from pg_temp.fotos();
\i supabase/migracoes/reverter/019_reverter.sql
create temp table antes as select * from pg_temp.fotos();
do $$ declare r record; begin
  for r in select a.caso, a.n, a is not distinct from d as igual from antes a join depois d using (caso) loop if not r.igual then raise exception 'FALHA: % mudou', r.caso; end if; raise notice 'ok  % (%)', r.caso, r.n; end loop;
  if (select count(*) from antes where n > 0) not between 1 and 36 then raise exception 'FALHA: ensaio vazio'; end if; end $$;
rollback;
