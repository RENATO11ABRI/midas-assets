-- Teste da activação do estudante (007), só numa RÉPLICA. Tudo é desfeito no fim; a primeira falha pára com erro.
\set QUIET on
begin;
insert into auth.users (id, email, raw_app_meta_data) values ('00000000-0000-4000-7000-000000000001', 't7@teste.local', '{"perfil":"estudante","estudante_id":"t7_a","trocar_senha":"true"}');
insert into public.estudantes (id, dados) values ('t7_a', '{"nome":"TESTE","matricula":"T7","unidade":"Viana","bi":"00 TESTE-7"}');
create function pg_temp.ok(nome text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FALHA: %', nome; end if; raise notice 'ok  %', nome; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-7000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select pg_temp.ok('Por activar: não recebe a ficha', public.portal_dados() = '{"trocarSenha":true}');
do $$ begin perform public.portal_senha_trocada(); raise exception 'FALHA: activou sem BI'; exception when insufficient_privilege then raise notice 'ok  Não se activa sem confirmar o BI'; end $$;
select pg_temp.ok('BI errado é recusado', not public.portal_activar('99TESTE9'));
select pg_temp.ok('BI certo é aceite, com ou sem espaços', public.portal_activar('00teste7'));
select public.portal_senha_trocada();
select pg_temp.ok('Activada: recebe a sua ficha', public.portal_dados()->'estudante'->>'nome' = 'TESTE');
rollback;
