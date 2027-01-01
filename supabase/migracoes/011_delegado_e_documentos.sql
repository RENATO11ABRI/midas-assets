-- 011 — Presenças sem valores para o delegado, e documentos da Secretaria só da sua unidade (DEL-01, DEL-02, DOC-03).
-- ESTADO: POR APLICAR. Testada numa réplica isolada. Corre depois da 006 à 010.
-- Não altera dados nem redefine funções ou políticas de outras migrações. Reversão: reverter/011_reverter.sql.
--
-- 1) acesso_aulas(data, turma): diz, por estudante, se está impedido de assistir às aulas e se tem as práticas pagas
--    no mês dessa data. Nunca devolve valores, meses nem motivos. É a mesma conta do ecrã da Direcção
--    (D.situacao e D.praticasDe em js/academico-data.js, js/cobranca.js e js/precos.js): quem mudar uma muda a outra.
--    A paridade prova-se com supabase/testes/011_paridade.mjs.
-- 2) Secretaria: documento, colocação, excepção e nota só dos estudantes da sua unidade.
begin;

-- 1) CONTAS DE APOIO (só para uso interno) -------------------------------------------
-- Números e textos lidos como a aplicação os lê.
create or replace function public.aa_num(t text) returns double precision language sql immutable parallel safe as $$
  select case when t ~ '^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d{1,2})?\s*$' then trim(t)::double precision else 0 end $$;
create or replace function public.aa_norm(t text) returns text language sql immutable parallel safe as $$
  select regexp_replace(regexp_replace(normalize(lower(trim(coalesce(t, ''))), NFD), '[\u0300-\u036f]', '', 'g'), '\s+', ' ', 'g') $$;
create or replace function public.aa_sim(j jsonb) returns boolean language sql immutable parallel safe as $$
  select j is not null and j not in ('null'::jsonb, 'false'::jsonb, '0'::jsonb, '""'::jsonb) $$;
-- Momento de uma data: sem hora vale até ao fim do dia; vazia ou inválida não limita.
create or replace function public.aa_momento(t text) returns timestamptz language plpgsql stable set timezone = 'Africa/Luanda' as $$
begin
  t := trim(coalesce(t, ''));
  if t !~ '^\d{4}-\d{2}-\d{2}' then return 'infinity'; end if;
  return (case when length(t) <= 10 then t || 'T23:59:59' else t end)::timestamptz;
exception when others then return 'infinity';
end $$;

-- Último dia para pagar: dia 10 ou, ao fim de semana e nos feriados, o primeiro dia útil seguinte.
create or replace function public.aa_limite(p_mes date, p_feriados text[]) returns date language plpgsql immutable as $$
declare d date := p_mes + 9;
begin
  for i in 1..15 loop
    exit when extract(isodow from d) < 6 and not (d::text = any (p_feriados));
    d := d + 1;
  end loop;
  return d;
end $$;

-- Mensalidade n de um estudante, pelo preço conhecido em p_quando. Nulo = preço por configurar.
create or replace function public.aa_preco(p_curso jsonb, p_regras jsonb, p_est jsonb, p_n int, p_venc text, p_quando timestamptz, p_meses_modulo double precision, p_com_excepcao boolean default true)
returns double precision language plpgsql stable as $$
declare r jsonb; v double precision; h jsonb := coalesce(p_curso->'historicoPrecos', '[]'::jsonb); nh int; modulo text;
begin
  if jsonb_array_length(p_regras) > 0 then
    modulo := case when p_meses_modulo > 0 then ceil(p_n / p_meses_modulo)::text else '' end;
    select x into r from jsonb_array_elements(p_regras) x
      cross join lateral (select trim(coalesce(x->>'estudanteId','')) e, trim(coalesce(x->>'modulo','')) m, trim(coalesce(x->>'geracao','')) g, trim(coalesce(x->>'unidade','')) u,
        left(trim(coalesce(x->>'vigenteDe','')), 10) de, left(trim(coalesce(x->>'vigenteAte','')), 10) ate) k
      where k.e in ('', case when p_com_excepcao then p_est->>'id' else '' end)
        and k.m in ('', modulo) and lower(k.g) in ('', lower(coalesce(p_est->>'geracao',''))) and k.u in ('', trim(coalesce(p_est->>'unidade','')))
        and not (public.aa_sim(x->'confirmadoEm') and p_quando <> 'infinity' and public.aa_momento(x->>'confirmadoEm') > p_quando)
        and k.de <= p_venc collate "C" and (k.ate = '' or k.ate >= p_venc collate "C")
        and not (public.aa_sim(x->'revogadoEm') and public.aa_momento(x->>'revogadoEm') <= p_quando
                 and p_venc >= left(coalesce(nullif(x->>'revogadoDesde',''), x->>'revogadoEm'), 10) collate "C")
      order by (case when k.e <> '' then 8 else 0 end + case when k.m <> '' then 4 else 0 end + case when k.g <> '' then 2 else 0 end + case when k.u <> '' then 1 else 0 end) desc,
        k.de collate "C" desc, coalesce(x->>'confirmadoEm','') collate "C" desc limit 1;
    if r is not null then
      if public.aa_num(r->>'desconto') > 0 then
        v := public.aa_preco(p_curso, p_regras, p_est, p_n, p_venc, p_quando, p_meses_modulo, false);
        return greatest(0, floor(v * (1 - public.aa_num(r->>'desconto') / 100) + 0.5));
      end if;
      return public.aa_num(r->>'valor');
    end if;
  end if;
  -- Mensalidade do próprio curso, com o histórico.
  v := public.aa_num(p_curso->>'valorMensalidade');
  if not v > 0 then return null; end if;
  nh := jsonb_array_length(h);
  if nh = 0 then return v; end if;
  select coalesce((array_agg(z.valor order by z.i desc) filter (where z.conhecido))[1], (array_agg(z.valor order by z.i))[1]) into v
  from (select y.i, y.valor, (y.em = '' or public.aa_momento(y.em) <= p_quando) and (y.de = '' or y.de <= p_venc collate "C") as conhecido
    from (select i, public.aa_num(h->i->'antes'->>'valorMensalidade') as valor,
            case when i > 0 then left(coalesce(h->i->'antes'->>'vigenteDesde',''), 10) else '' end as de, case when i > 0 then coalesce(h->(i-1)->>'em','') else '' end as em
          from generate_series(0, nh - 1) i
          union all select nh, v, left(coalesce(p_curso->>'vigenteDesde',''), 10), coalesce(h->(nh-1)->>'em','')) y
    where y.valor > 0) z;
  return v;
end $$;

-- Tem alguma mensalidade vencida sem pagamento? p_pags: [{valor, quando, data}] por ordem de data.
create or replace function public.aa_em_atraso(p_est jsonb, p_curso jsonb, p_regras jsonb, p_pags jsonb, p_cfg jsonb, p_feriados text[], p_hoje date)
returns boolean language plpgsql stable as $$
declare
  inicio date; trancado text := left(coalesce(p_est->>'trancadoEm',''), 10); n int := (p_cfg->>'nMensalidades')::numeric::int; mm double precision := public.aa_num(p_cfg->>'mesesPorModulo');
  fixo boolean;
  base double precision := public.aa_num(p_curso->>'valorMensalidade');
  k int := 0; np int := jsonb_array_length(p_pags); resto double precision := 0; mes date; venc text; v double precision; custo double precision; quando timestamptz;
begin
  begin inicio := date_trunc('month', left(coalesce(nullif(p_est->>'inicioAulas',''), p_est->>'dataMatricula'), 10)::date)::date; exception when others then return false; end;
  if jsonb_array_length(p_regras) > 0 then -- as excepções dos outros estudantes não interessam
    p_regras := coalesce((select jsonb_agg(x) from jsonb_array_elements(p_regras) x where trim(coalesce(x->>'estudanteId','')) in ('', p_est->>'id')), '[]'::jsonb); end if;
  fixo := jsonb_array_length(p_regras) = 0 and jsonb_array_length(coalesce(p_curso->'historicoPrecos', '[]'::jsonb)) = 0;
  if inicio is null or (fixo and not base > 0) then return false; end if;
  for i in 1..n loop
    mes := (inicio + make_interval(months => i))::date; venc := (mes + 9)::text;
    if (trancado <> '' and venc > trancado collate "C") or p_hoje <= public.aa_limite(mes, p_feriados) then return false; end if; -- o resto ainda não venceu
    v := case when fixo then base else public.aa_preco(p_curso, p_regras, p_est, i, venc, 'infinity', mm) end;
    continue when v is null or v <= 0;                         -- preço por configurar ou isento
    loop                                                       -- só mensalidades inteiras, a mais antiga primeiro
      if k > 0 then
        custo := case when fixo then base else public.aa_preco(p_curso, p_regras, p_est, i, venc, quando, mm) end;
        if custo is null or custo <= 0 then custo := v; end if;
        if resto >= custo then resto := resto - custo; exit; end if;
      end if;
      if k >= np then return true; end if;
      resto := public.aa_num(p_pags->k->>'valor'); quando := public.aa_momento(p_pags->k->>'quando'); k := k + 1;
    end loop;
  end loop;
  return false;
end $$;

revoke all on function public.aa_num(text), public.aa_norm(text), public.aa_sim(jsonb), public.aa_momento(text), public.aa_limite(date, text[]),
  public.aa_preco(jsonb, jsonb, jsonb, int, text, timestamptz, double precision, boolean),
  public.aa_em_atraso(jsonb, jsonb, jsonb, jsonb, jsonb, text[], date) from public, anon, authenticated;

-- 2) O QUE O ECRÃ DE PRESENÇAS RECEBE ---------------------------------------------------
-- p_data: dia da aula (só conta para as práticas; o atraso é sempre o de hoje). p_turma: facultativa.
-- O delegado cuja conta esteja ligada a um estudante recebe só a turma dele; sem essa ligação, o alcance é o da lista_turma.
create or replace function public.acesso_aulas(p_data date default null, p_turma text default null)
returns table (id text, aulas_bloqueadas boolean, praticas_livres boolean)
language plpgsql stable security definer set search_path = public set timezone = 'Africa/Luanda' as $$
#variable_conflict use_column
declare v_perfil text := public.meu_perfil(); v_est text; v_hoje date := (now() at time zone 'Africa/Luanda')::date; v_mes text; cfg jsonb; v_feriados text[];
begin
  if coalesce(v_perfil, '') not in ('admin','directora','coordenador','coordenador_estagios','professor','delegado') then
    raise exception 'Sem permissão para a lista de presenças.' using errcode = '42501'; end if;
  if v_perfil = 'delegado' then select p.estudante_id into v_est from public.perfis p where p.id = auth.uid(); end if;
  v_mes := to_char(coalesce(p_data, v_hoje), 'YYYY-MM');
  cfg := '{"valorMensalidade":12500,"nMensalidades":18,"mesesPorModulo":0,"feriados":[]}'::jsonb
    || jsonb_strip_nulls(coalesce((select c.dados->'settings'->'academico' from public.configuracoes c where c.id = 1), '{}'::jsonb));
  v_feriados := case when jsonb_typeof(cfg->'feriados') = 'array' then array(select jsonb_array_elements_text(cfg->'feriados')) else '{}' end;

  return query
  with est as materialized (
    select e.id as eid, e.dados || jsonb_build_object('id', e.id, 'geracao', coalesce(nullif(e.dados->>'geracao',''),
        case when e.ini <> '' and e.ini < '2026-10-01' collate "C" then 'Midas' || substr(e.ini, 3, 2) else '' end)) as d
    from (select x.id, x.dados, left(coalesce(nullif(x.dados->>'inicioAulas',''), x.dados->>'dataMatricula', ''), 10) as ini from public.estudantes x
      where (p_turma is null or coalesce(nullif(x.dados->>'turma',''), concat_ws(' · ', nullif(x.dados->>'curso',''), nullif(x.dados->>'periodo',''))) = p_turma)
        and (v_est is null or x.id = v_est or exists (select 1 from public.estudantes m where m.id = v_est and coalesce(m.dados->>'turma','') <> ''
              and m.dados->>'turma' = x.dados->>'turma' and m.dados->>'unidade' is not distinct from x.dados->>'unidade'))) e
  ), linha as materialized (
    select p.id as pid, p.dados->>'estudanteId' as eid, coalesce(p.dados->>'data','') as quando, p.criado_em as ce, coalesce(p.dados->'confirmado' <> 'false'::jsonb, true) as conf,
      public.aa_norm(coalesce(l.j->>'categoria','') || ' ' || coalesce(l.j->>'emolumento','')) as texto, public.aa_num(l.j->>'valorPago') as valor
    from public.pagamentos p cross join lateral (
      select t.j from jsonb_array_elements(case when jsonb_typeof(p.dados->'itens') = 'array' then p.dados->'itens' else '[]'::jsonb end) t(j)
      union all select p.dados where coalesce(jsonb_typeof(p.dados->'itens'), '') <> 'array' or p.dados->'itens' = '[]'::jsonb) l
    where not public.aa_sim(p.dados->'anulado') and p.dados->>'estudanteId' in (select eid from est)
  ), pags as (
    select m.eid, jsonb_agg(jsonb_build_object('valor', m.v, 'quando', m.quando) order by left(coalesce(nullif(m.quando,''), v_hoje::text), 10) collate "C", m.ce, m.pid) as j
    from (select eid, pid, quando, ce, sum(valor) as v from linha
      where (texto like '%propina%' or texto like '%mensalidade%') and texto not like '%multa%' group by 1, 2, 3, 4) m
    where m.v > 0 group by m.eid
  ), curso as materialized (
    select distinct on (c.dados->>'nome') c.dados->>'nome' as nome, c.dados as d,
      coalesce(substring(c.dados->>'duracao' from '(?i)(\d+)\s*m[eêÊ]s')::numeric, 0) = public.aa_num(cfg->>'nMensalidades')::numeric as mensal,
      coalesce((select jsonb_agg(r.dados) from public.registos r where r.dados->>'tipo' = 'preco' and r.dados->>'estado' = 'Confirmado' and r.dados->>'cursoId' = coalesce(c.dados->>'id', c.id)
        and coalesce(nullif(trim(r.dados->>'artigo'),''), 'Mensalidade') = 'Mensalidade'), '[]'::jsonb) as regras
    from public.cursos c order by c.dados->>'nome', c.criado_em, c.id
  ), exc as (
    select distinct r.dados->>'estudanteId' as eid from public.registos r
    where r.dados->>'tipo' = 'excepcao' and coalesce(r.dados->'activa' <> 'false'::jsonb, true) and public.aa_sim(r.dados->'autorizadoPor') and public.aa_sim(r.dados->'nota')
      and (coalesce(r.dados->>'ate','') = '' or left(r.dados->>'ate', 10) >= v_hoje::text collate "C")   -- «Válida até»: inclui o próprio dia
  ), emol as materialized (
    select coalesce(m.dados->>'curso','') as curso, public.aa_num(m.dados->>'valor') as valor, m.criado_em as ce, m.id as mid
    from public.emolumentos m where public.aa_norm(m.dados->>'nome') = 'aula pratica' and m.dados->>'estado' is distinct from 'inativo'
  ), preco_pratica as materialized (
    select k.curso, (select x.valor from emol x where x.curso in ('', k.curso) order by (x.curso <> '') desc, x.ce, x.mid limit 1) as valor
    from (select distinct coalesce(d->>'curso','') as curso from est) k
  ), pagos as (
    select l.eid, sum(case when pp.valor > 0 then floor(l.valor / pp.valor + 0.5) else 1 end) as n
    from linha l join est e on e.eid = l.eid join preco_pratica pp on pp.curso = coalesce(e.d->>'curso','')
    where l.conf and l.valor > 0 and l.texto like '%pratica%' group by l.eid
  ), pratica as materialized (
    select coalesce(r.dados->>'id', r.id) as rid, coalesce(r.dados->>'turma','') as turma, left(r.dados->>'data', 10) as dia
    from public.registos r where r.dados->>'tipo' = 'pratica' and coalesce(r.dados->>'data','') <> '' and left(r.dados->>'data', 7) < v_mes collate "C"
  ), gastos as (
    select u.eid, count(distinct u.mes) as n from (
      select e.eid, left(x.dia, 7) as mes from est e join pratica x on x.turma = e.d->>'turma' and x.turma <> ''
        and x.dia >= left(coalesce(nullif(e.d->>'moduloDesde',''), nullif(e.d->>'inicioAulas',''), e.d->>'dataMatricula', ''), 10) collate "C"
      union all
      select r.dados->>'estudanteId', left(x.dia, 7) from public.registos r join pratica x on x.rid = r.dados->>'refId' where r.dados->>'tipo' = 'presenca' and r.dados->>'contexto' = 'pratica') u
    group by u.eid
  )
  select e.eid,
    -- Fora dos cursos de 18 meses não há bloqueio; uma excepção da Direcção levanta-o.
    case when exc.eid is not null or not coalesce(c.mensal, true) then false
      else public.aa_em_atraso(e.d, coalesce(c.d, jsonb_build_object('valorMensalidade', cfg->'valorMensalidade')), coalesce(c.regras, '[]'::jsonb), coalesce(pags.j, '[]'::jsonb), cfg, v_feriados, v_hoje) end,
    coalesce(pagos.n, 0) > coalesce(gastos.n, 0)
  from est e left join curso c on c.nome = e.d->>'curso' left join pags on pags.eid = e.eid left join exc on exc.eid = e.eid
    left join pagos on pagos.eid = e.eid left join gastos on gastos.eid = e.eid;
end $$;
revoke all on function public.acesso_aulas(date, text) from public, anon;
grant execute on function public.acesso_aulas(date, text) to authenticated;

-- 3) SECRETARIA: PROCESSO ACADÉMICO SÓ DA SUA UNIDADE ------------------------------------
-- Restringe a leitura e a escrita, seja qual for a política geral; os outros perfis ficam como estavam.
-- Conta a unidade actual do estudante: depois de uma transferência, o processo segue com ele.
drop policy if exists p_registos_unidade on public.registos;
create policy p_registos_unidade on public.registos as restrictive for all to authenticated
  using (coalesce(dados->>'tipo','') not in ('documento','colocacao','excepcao','nota') or (select public.meu_perfil()) is distinct from 'secretaria'
    or dados->>'estudanteId' in (select e.id from public.estudantes e where e.dados->>'unidade' = (select public.minha_unidade())))
  with check (coalesce(dados->>'tipo','') not in ('documento','colocacao','excepcao','nota') or (select public.meu_perfil()) is distinct from 'secretaria'
    or dados->>'estudanteId' in (select e.id from public.estudantes e where e.dados->>'unidade' = (select public.minha_unidade())));
commit;
