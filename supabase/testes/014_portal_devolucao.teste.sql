-- Testes da migração 014, só para uma RÉPLICA isolada (dados fictícios; tudo é desfeito no fim).
begin;
create function pg_temp.ok(nome text, v boolean) returns void language plpgsql as $$ begin if v is not true then raise exception 'FALHA: %', nome; end if; raise notice 'ok  %', nome; end $$;
insert into public.estudantes (id, dados) values ('t014_a', '{"id":"t014_a","nome":"TESTE A","matricula":"T014-A","unidade":"Viana"}'), ('t014_b', '{"id":"t014_b","nome":"TESTE B","matricula":"T014-B","unidade":"Viana"}');
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000014001', 't014@teste.local');
update public.perfis set ativo = true, perfil = 'estudante', estudante_id = 't014_a', trocar_senha = false where id = '00000000-0000-4000-8000-000000014001';
insert into public.registos (id, dados) values
 ('t014_1', '{"tipo":"devolucao","estudanteId":"t014_a","unidade":"Viana","valor":5000,"data":"2026-12-02","reciboOrigem":"REC-2026-000001","motivo":"INTERNO","autor":"X"}'),
 ('t014_2', '{"tipo":"devolucao","estudanteId":"t014_a","unidade":"Viana","valor":100,"data":"2026-12-03"}'),
 ('t014_3', '{"tipo":"saldo_inicial","estudanteId":"t014_a","unidade":"Viana","valor":900,"reciboOrigem":"NAO-SAI"}'),
 ('t014_4', '{"tipo":"devolucao","estudanteId":"t014_b","unidade":"Viana","valor":7,"reciboOrigem":"DE-OUTRO"}');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000014001","role":"authenticated"}', true);
set local role authenticated;
create temp view r as select x from jsonb_array_elements(public.portal_dados()->'registos') x;
select pg_temp.ok('Devolução com o recibo de origem', (select x->>'reciboOrigem' from r where x->>'id' = 't014_1') = 'REC-2026-000001');
select pg_temp.ok('… sem motivo nem autor', (select not (x ? 'motivo' or x ? 'autor') from r where x->>'id' = 't014_1'));
select pg_temp.ok('Devolução antiga sem recibo: campo ausente', (select not x ? 'reciboOrigem' from r where x->>'id' = 't014_2'));
select pg_temp.ok('Dívida anterior: só valor e data, como antes', (select not x ? 'reciboOrigem' and x->>'valor' = '900' from r where x->>'id' = 't014_3'));
select pg_temp.ok('Nada de outro estudante', (select count(*) from r where x::text like '%DE-OUTRO%') = 0);
rollback;
