# Migração 017, só para uma RÉPLICA isolada: ligação cortada a meio, edições ao mesmo tempo e o mesmo pedido de dois computadores. Corre sobre a base criada por 017_volume.cjs.
# Uso: PGHOST=… PGPORT=… bash supabase/testes/017_interrupcoes.sh <base>.  1 Jan 2027: nada fica a meio, 0 impasses, 0 duplicados.
ERR=$(mktemp)
B=$1
Q="-Xqt -A -d $B"
S="select set_config('request.jwt.claims','{\"sub\":\"00000000-0000-4000-8000-0000000170f1\",\"role\":\"authenticated\"}',false); set role authenticated;"
foto(){ psql $Q -c "select md5(string_agg(x,'' order by x)) from (select id||(dados)::text x from estudantes union all select id||dados::text from registos union all select id||dados::text from pagamentos union all select id||dados::text from cursos union all select id||nome from unidades) z"; }
corta(){ # nome, sql : corta a ligação a meio e compara
  a=$(foto)
  psql $Q -c "$S begin; $2; select pg_sleep(20); commit" >/dev/null 2>&1 &
  sleep 1.5
  psql $Q -c "select count(pg_terminate_backend(pid)) from pg_stat_activity where datname='$B' and query like '%pg_sleep(20)%' and pid<>pg_backend_pid()" >/dev/null
  wait; b=$(foto); [ "$a" = "$b" ] && echo "ok  $1: nada ficou a meio" || echo "FALHA $1"; }
CUR="select renomear('curso','crs_vol','Curso Cortado')"
corta "ligação cortada a mudar o curso" "$CUR"
corta "ligação cortada a mudar a unidade" "select renomear('unidade',(select id from unidades where nome='Viana Vila'),'Viana Cortada')"
corta "ligação cortada a gravar a turma" "select gravar_turma('{\"id\":\"tv\",\"nome\":\"Turma Cortada\",\"modulo\":\"9\"}','{}')"
corta "ligação cortada numa importação" "select gravar_lote((select jsonb_agg(jsonb_build_object('tabela','estudantes','id','imp'||n,'dados',jsonb_build_object('nome','TESTE I'||n,'unidade','Cazenga'))) from generate_series(1,500) n))"
echo "== edições ao mesmo tempo que os nomes mudam (impasses)"
for r in 1 2 3 4 5; do
  psql $Q -c "$S select renomear('curso','crs_vol','Curso Volta $r')" >/dev/null 2>>$ERR &
  psql $Q -c "$S select renomear('unidade',(select id from unidades where nome like 'Viana V%' ),'Viana Volta $r')" >/dev/null 2>>$ERR &
  for i in 1 2 3 4 5 6 7 8; do psql $Q -c "$S select fundir_estudante('est_v_'||(n*8+$i), jsonb_build_object('contacto','9$r'||n)) from generate_series(0,12) n" >/dev/null 2>>$ERR & done
  psql $Q -c "$S select gravar_turma('{\"id\":\"tv\",\"nome\":\"Turma Volta $r\"}', (select array_agg(id) from estudantes where dados->>'turmaId'='tv'))" >/dev/null 2>>$ERR &
  psql $Q -c "$S select gravar_lote((select jsonb_agg(jsonb_build_object('tabela','estudantes','id','c${r}_'||n,'dados',jsonb_build_object('nome','TESTE C','unidade','Viana','curso','Curso TESTE Volume'))) from generate_series(1,100) n))" >/dev/null 2>>$ERR &
  wait
done
sort $ERR | uniq -c | cut -c1-200
psql $Q -c "select 'cursos diferentes do actual', count(*) from estudantes e join cursos c on c.id='crs_vol' where e.dados->>'cursoId'='crs_vol' and e.dados->>'curso'<>c.dados->>'nome'" -c "select 'estudantes sem ligação ao curso', count(*) from estudantes where (id like 'est_v%' or id like 'c_\_%') and dados->>'cursoId' is distinct from 'crs_vol'" -c "select 'unidades fora da lista', count(*) from estudantes where dados->>'unidade' not in (select nome from unidades)" -c "select 'importados', count(*) from estudantes where id like 'c_\_%'" -c "select 'contactos gravados na última volta', count(*) from estudantes where dados->>'contacto' like '95%' and length(dados->>'contacto')<5"
echo "== 20 ecrãs na mesma turma, cada um junta um estudante diferente; ao mesmo tempo, o curso muda"
psql $Q -c "insert into estudantes(id,dados) select 'par'||n, jsonb_build_object('nome','TESTE P','unidade','Viana','curso','Curso TESTE Volume') from generate_series(1,20) n on conflict do nothing"
ANTES=$(psql $Q -c "select coalesce(array_agg(id),'{}') from estudantes where dados->>'turmaId'='tv'")
for i in $(seq 20); do psql $Q -c "$S select gravar_turma('{\"id\":\"tv\"}', '$ANTES'::text[] || 'par$i'::text, '$ANTES'::text[])" 2>&1 >/dev/null | grep ERROR & done
psql $Q -c "$S select renomear('curso','crs_vol','Curso Par')" 2>&1 >/dev/null | grep ERROR & wait
psql $Q -c "select 'juntos', count(*) from estudantes where id like 'par%' and dados->>'turmaId'='tv'" -c "select 'lista igual às fichas', (select count(*) from estudantes where dados->>'turmaId'='tv') = jsonb_array_length(dados->'estudantes') from registos where id='tv'"
echo "== a mesma parte enviada por dois computadores ao mesmo tempo, 10 vezes"
for r in $(seq 10); do for k in 1 2; do psql $Q -c "$S select gravar_lote((select jsonb_agg(jsonb_build_object('tabela','pagamentos','id','rep${r}_'||n,'dados',jsonb_build_object('estudanteId','est_v_'||n,'unidade','Cazenga','valorPago',500,'categoria','Orientação','data',(now() at time zone 'Africa/Luanda')::date,'confirmado',true))) from generate_series(1,50) n))" 2>&1 >/dev/null | grep ERROR & done; wait; done
psql $Q -c "select 'pagamentos', count(*), 'recibos diferentes', count(distinct dados->>'recibo') from pagamentos where id like 'rep%'"
