-- Testes da migração 015, só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
\set QUIET on
begin;
create function pg_temp.ok(nome text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALHA: %', nome; end if; raise notice 'ok  %', nome; end $$;
create function pg_temp.erra(vezes int) returns int language plpgsql as $$ declare n int := 0; begin for i in 1..vezes loop if not public.portal_activar('ERRADO' || i) then n := n + 1; end if; end loop; return n; end $$;
create function pg_temp.presa(bi text) returns boolean language plpgsql as $$ begin perform public.portal_activar(bi); return false; exception when sqlstate 'PT429' then return sqlerrm like '%senha provisória nova%'; end $$;
insert into public.estudantes (id, dados) values ('t15_a', '{"nome":"TESTE A","matricula":"T15-A","unidade":"Viana","bi":"00 TESTE-15"}'), ('t15_b', '{"nome":"TESTE B","matricula":"T15-B","unidade":"Viana","bi":"OUTRO15"}');
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000015001', 't15a@teste.local'), ('00000000-0000-4000-8000-000000015002', 't15b@teste.local');
update public.perfis set ativo = true, perfil = 'estudante', estudante_id = case when id = '00000000-0000-4000-8000-000000015001' then 't15_a' else 't15_b' end, trocar_senha = true where id in ('00000000-0000-4000-8000-000000015001', '00000000-0000-4000-8000-000000015002');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000015001","role":"authenticated"}', true);
set local role authenticated;
select pg_temp.ok('Nove erros: cada um devolve false, como antes', pg_temp.erra(9) = 9);
select pg_temp.ok('Campo vazio não gasta tentativa', not public.portal_activar(' ') and not public.portal_activar(null));
select pg_temp.ok('À décima ainda aceita o BI certo', public.portal_activar('00teste15'));
select pg_temp.ok('Décimo erro', pg_temp.erra(1) = 1);
select pg_temp.ok('Presa: recusa o BI errado e diz o que fazer', pg_temp.presa('ERRADO'));
select pg_temp.ok('Presa: recusa também o BI certo', pg_temp.presa('00teste15'));
update public.perfis set bi_tentativas = 0, trocar_senha = true where id = auth.uid();
select pg_temp.ok('O estudante não se solta sozinho', pg_temp.presa('00teste15'));
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000015002","role":"authenticated"}', true);
select pg_temp.ok('Outro estudante não é afectado', public.portal_activar('outro15'));
reset role; select set_config('request.jwt.claims', '', true);
select pg_temp.ok('Os erros ficam na auditoria', (select count(*) from public.auditoria where tabela = 'perfis' and registo_id = '00000000-0000-4000-8000-000000015001' and dados->>'bi_tentativas' <> antes->>'bi_tentativas') = 10);
update public.perfis set trocar_senha = true where id = '00000000-0000-4000-8000-000000015001'; -- o que a acção «repor» escreve
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000015001","role":"authenticated"}', true);
set local role authenticated;
select pg_temp.ok('Senha reposta pela Direcção: volta a poder confirmar', public.portal_activar('00 TESTE-15'));
select public.portal_senha_trocada();
select pg_temp.ok('E conclui a activação', public.portal_dados()->'estudante'->>'nome' = 'TESTE A');
rollback;
