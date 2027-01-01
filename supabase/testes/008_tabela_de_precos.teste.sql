-- Teste da migração 008 numa RÉPLICA com contas fictícias (nunca na base oficial). Espera 29 linhas «ok» e nenhuma «FALHA».
\set QUIET on
begin;
grant all on public.registos to authenticated;
update perfis set unidade='Zango 2' where nome='TESTE Secretaria 1';
insert into estudantes(id,dados) values ('e1','{"id":"e1","nome":"T1","curso":"Curso Médio de Enfermagem","unidade":"Zango 2"}'),('e2','{"id":"e2","nome":"T2","curso":"Curso Médio de Enfermagem","unidade":"Viana"}');
insert into auth.users(email,raw_user_meta_data) values ('est@teste.local','{"nome":"Est"}');
update perfis set perfil='estudante', estudante_id='e1', ativo=true where nome='Est';
create or replace function t(p_nome text, quem text, q text, espera text) returns void language plpgsql as $$
declare r text; u uuid; begin
  select id into u from public.perfis where nome=quem;
  perform set_config('request.jwt.claims', json_build_object('sub',u)::text, true);
  begin execute 'set local role authenticated'; execute q into r; r := coalesce(r,'(sem linhas)'); exception when others then r := 'ERRO '||sqlerrm; end;
  execute 'reset role'; raise notice '% % → %', case when r ~ espera then 'ok   ' else 'FALHA' end, p_nome, r; end $$;
create or replace function p(id text, extra jsonb) returns jsonb language sql as $$ select '{"tipo":"preco","artigo":"Mensalidade","cursoId":"crs_1","valor":13500,"vigenteDe":"2027-02-01","estado":"Por confirmar"}'::jsonb||jsonb_build_object('id',id)||extra $$;
create or replace function up(id text, extra jsonb) returns text language sql as $$ select format('insert into public.registos(id,dados) values (%L,%L) on conflict (id) do update set dados=excluded.dados returning dados::text',id,p(id,extra)) $$;
select t('Secretaria não cria preço','TESTE Secretaria 1',up('a','{}'),'^ERRO');
select t('Financeiro não cria preço','TESTE Financeiro',up('a','{}'),'^ERRO');
select t('Director cria','TESTE Director',up('a','{}'),'Por confirmar');
select t('valor zero recusado','TESTE Director',up('z','{"valor":0}'),'^ERRO Valor');
select t('excepção sem motivo recusada','TESTE Director',up('z','{"estudanteId":"e1"}'),'^ERRO Uma excep');
select t('segundo preço igual recusado','TESTE Director',up('b','{"valor":15000}'),'^ERRO duplicate');
select t('Directora altera por confirmar','TESTE Directora',up('a','{"valor":14000}'),'14000');
select t('Director confirma; autor e hora são da base','TESTE Director',up('a','{"valor":14000,"estado":"Confirmado","confirmadoPor":"Falso","confirmadoEm":"2020-01-01T00:00:00"}'),'TESTE Director');
select t('confirmado não muda de valor','TESTE Director',up('a','{"valor":1,"estado":"Confirmado"}'),'^ERRO Um preço confirmado não se altera');
select t('confirmado não volta atrás','TESTE Director',up('a','{"valor":14000}'),'^ERRO Um preço confirmado não volta');
select t('confirmado não muda de tipo','TESTE Director','update public.registos set dados=dados||''{"tipo":"aviso"}'' where id=''a'' returning id','^ERRO O tipo');
select t('confirmado não se apaga','TESTE Director','delete from public.registos where id=''a'' returning id','^ERRO Um preço confirmado não se apaga');
select t('Secretaria lê','TESTE Secretaria 1','select count(*) from public.registos where dados->>''tipo''=''preco''','^1$');
select t('Coordenador não lê valores','TESTE Coordenador','select count(*) from public.registos where dados->>''tipo''=''preco''','^0$');
select t('Conta desactivada não lê','TESTE Conta Desactivada','select count(*) from public.registos','^0$');
select t('Secretaria não altera','TESTE Secretaria 1','update public.registos set dados=dados||''{"valor":1}'' where id=''a'' returning id','sem linhas|ERRO');
select t('excepção do próprio','TESTE Director',up('x1','{"estudanteId":"e1","valor":0,"motivo":"bolsa interna","estado":"Confirmado"}'),'Confirmado');
select t('excepção de outro','TESTE Director',up('x2','{"estudanteId":"e2","valor":5000,"motivo":"acordo","estado":"Confirmado"}'),'Confirmado');
select t('outro curso','TESTE Director',up('o','{"cursoId":"crs_2","estado":"Confirmado"}'),'Confirmado');
select t('por confirmar','TESTE Director',up('pc','{"modulo":"2"}'),'Por confirmar');
select t('portal: só os 2 dele','Est','select string_agg(x->>''id'','','' order by x->>''id'') from jsonb_array_elements(public.portal_precos()) x','^a,x1$');
select t('portal: sem motivos nem nomes','Est','select (public.portal_precos()::text ~ ''motivo|Por"|bolsa'')::text','^false$');
select t('estudante não lê a tabela','Est','select count(*) from public.registos','^0$');
select t('Secretaria não usa o portal','TESTE Secretaria 1','select public.portal_precos()::text','^ERRO Sem acesso');
select t('revogar no passado recusado','TESTE Director',up('a','{"valor":14000,"estado":"Confirmado","revogadoEm":"x","revogadoDesde":"2020-01-01","motivoRevogacao":"engano"}'),'^ERRO A revoga');
select t('revogar','TESTE Director',up('a','{"valor":14000,"estado":"Confirmado","revogadoEm":"x","revogadoDesde":"2099-01-01","motivoRevogacao":"engano"}'),'revogadoPor": "TESTE Director');
select t('novo preço igual após revogar','TESTE Director',up('b','{"valor":15000}'),'15000');
select t('apagar por confirmar','TESTE Director','delete from public.registos where id=''b'' returning id','^b$');
select t('outros registos sem efeito','TESTE Director','insert into public.registos(id,dados) values (''av'',''{"tipo":"aviso"}'') returning id','^av$');
rollback;
