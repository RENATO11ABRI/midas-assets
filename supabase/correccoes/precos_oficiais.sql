-- Correcção de valores na base oficial, para ficarem iguais a docs/financeiro/PRECOS_OFICIAIS.md (MIDAS-FIN-002).
-- ESTADO: POR APLICAR. Exige autorização própria do Director: a das migrações 006 a 009 não a cobre.
-- Só muda os 11 registos abaixo, e só se tiverem o valor lido a 1 Jan 2027; se algum for outro, pára sem mudar nada.
-- Recusa-se a correr se já houver pagamentos: nesse caso o preço muda-se no sistema, com data de entrada em vigor.
-- Antes: select copias.criar('manual');   Reverter: trocar «de» com «para» na lista e voltar a correr.
-- Fica de fora, por decidir: certificado (59.998), termo de frequência, júri, sala, defesa, exame prático e os sete cursos curtos.
begin;
do $$
declare x record; n int; feitos int := 0;
begin
  if exists (select 1 from public.pagamentos) then raise exception 'Já há pagamentos: mude o preço em Finanças › Preços.'; end if;
  for x in select * from (values
    ('cursos', 'Curso Médio de Enfermagem',         'valorTotal',       235000, 242500),
    ('cursos', 'Curso Médio de Farmácia',           'valorTotal',       235000, 242500),
    ('cursos', 'Curso Médio de Análises Clínicas',  'valorTotal',       235000, 242500),
    ('cursos', 'Técnico de Fisioterapia',           'valorMensalidade',      0,  12500),
    ('cursos', 'Técnico de Fisioterapia',           'valorTotal',            0, 242500),
    ('emolumentos', 'Inscrição',                    'valor',                 0,  17500),
    ('emolumentos', 'Estágio Preliminar',           'valor',                 0,  35000),
    ('emolumentos', 'Estágio Curricular',           'valor',             60000,  70000),
    ('emolumentos', 'Túnica',                       'valor',                 0,  20000),
    ('emolumentos', 'Aula Prática',                 'valor',                 0,  10000),
    ('emolumentos', 'Fascículo',                    'valor',                 0,  18000),
    ('emolumentos', 'Cartão de Estudante',          'valor',                 0,   2500)  -- segunda via; a primeira está na inscrição
  ) v(tabela, nome, campo, de, para) loop
    execute format('update public.%I set dados = jsonb_set(dados, array[$1], to_jsonb($2)) where dados->>''nome'' = $3 and (dados->>$1)::numeric = $4', x.tabela)
      using x.campo, x.para, x.nome, x.de;
    get diagnostics n = row_count;
    if n <> 1 then raise exception '%, %: esperava 1 registo com %, encontrei %. Nada foi alterado.', x.nome, x.campo, x.de, n; end if;
    feitos := feitos + 1;
  end loop;
  raise notice '% valores corrigidos', feitos;
end $$;
commit;
