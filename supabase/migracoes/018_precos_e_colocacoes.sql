-- ============================================================================
-- 018 — A base recusa preços acima da tabela (N-52d) e estágios por pagar (N-57b), também num pedido directo.
-- ESTADO: APLICADA na base oficial a 2 Jan 2027 (015 e 016 cerca das 10h25; 017 a 019 às 10h51 e 10h52), com autorização do Director às 10h20.
--
-- Precisa da 011 (contas aa_*) e da 017. As regras são as do ecrã, em js/academico-data.js (D.erroValorArtigo e
-- D.avaliarColocacao), js/precos.js e js/regras.js: quem mudar uma muda a outra. Paridade: supabase/testes/018_paridade.mjs.
--
-- Preços: não há aqui nenhuma lista. Vale o que a Direcção guardou em Finanças, Preços (configuracoes) e as suas regras
--   e excepções (registos «preco»); se um artigo nunca foi mudado lá, vale o valor da tabela de emolumentos.
--   Sem preço em nenhum dos dois, ou com valores diferentes para o mesmo artigo, o pagamento entra como até aqui.
-- Só se confere o que nasce: um pagamento novo; uma colocação nova, que muda de tipo ou de estudante, ou que volta de uma desistência.
--   Anulações, confirmações, devoluções, mudanças de estado e reenvios do mesmo registo não passam por aqui.
-- Importação de histórico e reposição de cópias, só pela Direcção, entram como estavam: reconhecem-se por «importado» ou
--   por já trazerem número, a mesma regra da 010. Um pagamento novo nunca traz número: é a base que lho dá.
-- Não altera dados. Reverter: reverter/018_reverter.sql.
-- ============================================================================
begin;

-- 1) LER COMO O ECRÃ LÊ -------------------------------------------------------------
-- Nome do emolumento (já sem acentos) → artigo da tabela; nulo se não for nenhum.
create or replace function public.aa_artigo(t text) returns text language sql immutable parallel safe as $$
  select case when t ~ 'observacao' then 'Observação' when t ~ 'preliminar' then 'Preliminar' when t ~ 'curricular' then 'Curricular'
    when t ~ 'uniforme|tunica|\ybata\y' then 'Uniforme' when t ~ 'aulas? pratica' then 'Aula prática' when t ~ 'fasciculo' then 'Fascículo'
    when t ~ 'actualizacao|atualizacao' then 'Actualização de módulo' when t ~ 'recurso' then 'Exame de recurso' when t ~ 'segunda chamada' then 'Segunda chamada'
    when t ~ 'cartao de estudante|via do cartao' then 'Segunda via do cartão' when t ~ 'inscricao' then 'Inscrição' end $$;
create or replace function public.aa_tipo_linha(t text) returns text language sql immutable parallel safe as $$
  select case when t ~ 'multa' then 'multa' when t ~ 'propina|mensalidade' then 'mensalidade' when t ~ 'inscri|matricula' then 'inscricao'
    when t ~ 'divida anterior|saldo anterior' then 'anterior' when t ~ 'falta' then 'falta' else 'extra' end $$;
-- Instante de uma data, como o navegador a lê: sem hora é a meia-noite universal. Nulo se não for data.
create or replace function public.aa_instante(t text) returns timestamptz language plpgsql stable set timezone = 'Africa/Luanda' as $$
begin
  if coalesce(t, '') !~ '^\d{4}-\d{2}-\d{2}' then return null; end if;
  return (case when length(t) = 10 then t || 'T00:00:00Z' else t end)::timestamptz;
exception when others then return null;
end $$;
create or replace function public.aa_kz(v double precision) returns text language sql immutable parallel safe as $$
  select rtrim(translate(to_char(v::numeric, 'FM999,999,999,990.##'), ',.', '.,'), ',') $$;

-- Linhas de um pagamento: um recibo pode ter vários emolumentos.
create or replace function public.aa_linhas(p jsonb) returns table (texto text, nome text, emolumento_id text, emolumento text, valor double precision)
language sql immutable parallel safe as $$
  select public.aa_norm(coalesce(x->>'categoria','') || ' ' || coalesce(x->>'emolumento','')), coalesce(nullif(x->>'emolumento',''), x->>'categoria', ''), x->>'emolumentoId', x->>'emolumento', public.aa_num(x->>'valorPago')
  from jsonb_array_elements(case when jsonb_typeof(p->'itens') = 'array' and p->'itens' <> '[]'::jsonb then p->'itens' else jsonb_build_array(p) end) with ordinality t(x, n) order by n $$;

-- O que as duas regras precisam de saber do estudante: ficha, curso, configuração e se segue o plano de mensalidades.
create or replace function public.aa_contexto(p_est jsonb) returns jsonb language plpgsql stable set search_path = public as $$
declare cfg jsonb; c jsonb; cid text; ini text; regras jsonb := '[]'; plano boolean; com_preco boolean := false; n int; d date; i int := 0; venc text; mm double precision; trancado text := left(coalesce(p_est->>'trancadoEm',''), 10);
begin
  cfg := '{"valorMensalidade":12500,"nMensalidades":18,"mesesPorModulo":0,"feriados":[],"descontoDelegado":0.15,"tiposEstagio":["Observação","Preliminar","Curricular"]}'::jsonb
    || jsonb_strip_nulls(coalesce((select x.dados->'settings'->'academico' from public.configuracoes x where x.id = 1), '{}'::jsonb));
  ini := coalesce(nullif(p_est->>'inicioAulas',''), p_est->>'dataMatricula', '');
  p_est := p_est || jsonb_build_object('geracao', coalesce(nullif(p_est->>'geracao',''), case when left(ini, 10) <> '' and left(ini, 10) < '2026-10-01' collate "C" then 'Midas' || substr(ini, 3, 2) else '' end));
  cid := case when coalesce(p_est->>'curso','') <> '' then public.ref_id('curso', p_est->>'curso') end;
  select x.dados || jsonb_build_object('id', coalesce(x.dados->>'id', x.id)) into c from public.cursos x where x.id = cid;
  n := public.aa_num(cfg->>'nMensalidades')::int; mm := public.aa_num(cfg->>'mesesPorModulo');
  plano := c is not null and coalesce(substring(c->>'duracao' from '(?i)(\d+)\s*m[eêÊ]s')::numeric, 0) = n;
  if plano then
    select coalesce(jsonb_agg(r.dados), '[]'::jsonb) into regras from public.registos r where r.dados->>'tipo' = 'preco' and r.dados->>'estado' = 'Confirmado' and r.dados->>'cursoId' = c->>'id'
      and coalesce(nullif(trim(r.dados->>'artigo'),''), 'Mensalidade') = 'Mensalidade' and trim(coalesce(r.dados->>'estudanteId','')) in ('', p_est->>'id');
    com_preco := public.aa_num(c->>'valorMensalidade') > 0;
    if not com_preco and regras <> '[]'::jsonb then                                         -- só por regras: basta um mês com preço para este estudante
      begin d := date_trunc('month', left(ini, 10)::date)::date; exception when others then d := null; end;
      while d is not null and i < n and not com_preco loop
        i := i + 1; venc := ((d + make_interval(months => i))::date + 9)::text;
        if trancado <> '' and venc > trancado collate "C" then i := i - 1; exit; end if;
        com_preco := public.aa_preco(c, regras, p_est, i, venc, 'infinity', mm) is not null;
      end loop;
      if i = 0 then com_preco := public.aa_preco(c, regras, p_est, 1, '9999-12-31', 'infinity', mm) is not null; end if;
    end if;
  end if;
  return jsonb_build_object('est', p_est, 'curso', c, 'cfg', cfg, 'regras', regras, 'plano', plano, 'comPreco', com_preco);
end $$;

-- 2) PREÇO DE UM ARTIGO PARA UM ESTUDANTE ------------------------------------------------
-- A regra confirmada mais específica em vigor; p_excepcao: só as do próprio estudante, ou só as gerais.
create or replace function public.aa_regra_artigo(p_artigo text, p_est jsonb, p_curso_id text, p_dia text, p_quando timestamptz, p_excepcao boolean) returns setof jsonb
language sql stable set search_path = public as $$
  select r.dados from public.registos r cross join lateral (select r.dados as x) a
    cross join lateral (select trim(coalesce(x->>'estudanteId','')) e, trim(coalesce(x->>'modulo','')) m, trim(coalesce(x->>'geracao','')) g, trim(coalesce(x->>'unidade','')) u, trim(coalesce(x->>'cursoId','')) cu,
      left(trim(coalesce(x->>'vigenteDe','')), 10) de, left(trim(coalesce(x->>'vigenteAte','')), 10) ate) k
  where x->>'tipo' = 'preco' and x->>'estado' = 'Confirmado' and trim(coalesce(x->>'artigo','')) = p_artigo
    and case when p_excepcao then k.e <> '' and k.e = trim(coalesce(p_est->>'id','')) else k.e = '' end
    and k.cu in ('', trim(coalesce(p_curso_id,''))) and k.m in ('', trim(coalesce(p_est->>'modulo',''))) and lower(k.g) in ('', lower(trim(coalesce(p_est->>'geracao','')))) and k.u in ('', trim(coalesce(p_est->>'unidade','')))
    and not (public.aa_sim(x->'confirmadoEm') and p_quando <> 'infinity' and public.aa_momento(x->>'confirmadoEm') > p_quando)
    and k.de <= p_dia collate "C" and (k.ate = '' or k.ate >= p_dia collate "C")
    and not (public.aa_sim(x->'revogadoEm') and public.aa_momento(x->>'revogadoEm') <= p_quando and p_dia >= left(coalesce(nullif(x->>'revogadoDesde',''), x->>'revogadoEm'), 10) collate "C")
  order by (case when k.m <> '' then 8 else 0 end + case when k.g <> '' then 4 else 0 end + case when k.u <> '' then 2 else 0 end + case when k.cu <> '' then 1 else 0 end) desc,
    k.de collate "C" desc, trim(coalesce(x->>'confirmadoEm','')) collate "C" desc limit 1 $$;
-- p_desde: pagamento que fixou o preço (vazio = o de hoje). Nulo = sem preço configurado.
create or replace function public.aa_preco_artigo(p_artigo text, p_ctx jsonb, p_desde text, p_hoje text) returns double precision
language plpgsql stable set search_path = public as $$
declare e jsonb := p_ctx->'est'; c jsonb := nullif(p_ctx->'curso', 'null'::jsonb); cfg jsonb := p_ctx->'cfg'; v double precision; g jsonb; x jsonb; h jsonb; t timestamptz; dia text; quando timestamptz; d double precision; fim double precision; exc boolean := false;
begin
  if p_artigo = 'Inscrição' and public.aa_num(c->>'valorInscricao') > 0 then v := public.aa_num(c->>'valorInscricao');
  else
    if cfg->'precos' ? p_artigo then v := public.aa_num(cfg->'precos'->>p_artigo);
    else select case when count(distinct k.valor) = 1 then min(k.valor) end into v from (select public.aa_num(m.dados->>'valor') as valor, public.aa_norm(coalesce(m.dados->>'nome','') || ' ' || coalesce(m.dados->>'categoria','')) as txt from public.emolumentos m) k
      where k.valor > 0 and public.aa_artigo(k.txt) = p_artigo and public.aa_tipo_linha(k.txt) in ('extra', 'inscricao');
    end if;
    t := public.aa_instante(p_desde);                                                        -- mudar o valor não altera o que já se começou a pagar
    if t is not null and jsonb_typeof(cfg->'historicoBase') = 'array' then
      select y into h from jsonb_array_elements(cfg->'historicoBase') with ordinality z(y, n) where y->>'artigo' = p_artigo and public.aa_instante(y->>'em') > t order by n limit 1;
      if h is not null then v := public.aa_num(h->>'antes'); end if;
    end if;
  end if;
  quando := public.aa_momento(p_desde); dia := case when coalesce(p_desde,'') <> '' then left(p_desde, 10) else p_hoje end;
  select r.y into g from public.aa_regra_artigo(p_artigo, e, c->>'id', dia, quando, false) r(y);
  if g is not null then v := public.aa_num(g->>'valor'); end if;
  fim := v;
  select r.y into x from public.aa_regra_artigo(p_artigo, e, c->>'id', p_hoje, 'infinity', true) r(y);
  if x is not null then
    exc := true;
    fim := case when public.aa_num(x->>'desconto') > 0 then greatest(0, floor(v * (1 - public.aa_num(x->>'desconto') / 100) + 0.5)) else public.aa_num(x->>'valor') end;
  end if;
  -- O desconto do delegado não se soma a uma excepção: fica o mais favorável ao estudante.
  if public.aa_sim(e->'delegado') and p_artigo in ('Observação', 'Preliminar', 'Curricular', 'Uniforme', 'Aula prática') then
    d := floor(v * (1 - public.aa_num(cfg->>'descontoDelegado')) + 0.5);
    if not exc or d < fim then fim := d; end if;
  end if;
  return fim;
end $$;
-- Primeiro pagamento que conta para um artigo: é ele que fixa o preço.
create or replace function public.aa_primeiro_pagamento(p_est text, p_chaves text) returns text language sql stable set search_path = public as $$
  select coalesce(min(coalesce(p.dados->>'data','') collate "C"), '') from public.pagamentos p
  where p.dados->>'estudanteId' = p_est and not public.aa_sim(p.dados->'anulado') and exists (select 1 from public.aa_linhas(p.dados) l where l.texto ~ p_chaves) $$;
create index if not exists pagamentos_estudante_idx on public.pagamentos ((dados->>'estudanteId'));

-- 3) AS DUAS REGRAS -------------------------------------------------------------------
-- Frase do erro, ou vazio. Inscrição e estágios pagam-se uma vez e podem pagar-se em partes; os outros artigos, em partes
-- ou em quantidades certas; a aula prática, só meses inteiros.
create or replace function public.erro_valor_artigo(p_est jsonb, p_pagamento jsonb) returns text language plpgsql stable set search_path = public as $$
declare ctx jsonb; c jsonb; l record; tipo text; artigo text; preco double precision; pago double precision; soma jsonb := '{}'; s double precision; chaves text; desde text; eid text := p_est->>'id'; v_hoje text := (now() at time zone 'Africa/Luanda')::date::text; r double precision;
begin
  for l in select * from public.aa_linhas(p_pagamento) loop
    tipo := public.aa_tipo_linha(l.texto);
    continue when tipo in ('mensalidade', 'anterior');
    if ctx is null then ctx := public.aa_contexto(p_est); c := nullif(ctx->'curso', 'null'::jsonb); end if;
    artigo := case tipo when 'inscricao' then 'Inscrição' when 'extra' then public.aa_artigo(l.texto) end;
    if artigo in ('Inscrição', 'Observação', 'Preliminar', 'Curricular') then
      chaves := case artigo when 'Inscrição' then 'inscri|matricula' else public.aa_norm(artigo) end;
      desde := public.aa_primeiro_pagamento(eid, chaves);
      if desde = '' and artigo = 'Inscrição' and coalesce(p_est->>'dataMatricula','') <> '' then desde := left(p_est->>'dataMatricula', 10) || 'T23:59:59'; end if;
      preco := public.aa_preco_artigo(artigo, ctx, desde, v_hoje);
      if artigo = 'Inscrição' and c is not null then
        preco := preco + public.aa_num(c->>'valorMatricula');
        if not ((ctx->>'plano')::boolean and (ctx->>'comPreco')::boolean) then preco := greatest(preco, public.aa_num(c->>'valorTotal')); end if;
      end if;
      continue when preco is null;
      -- Já pago: confirmado e por confirmar, menos as devoluções de recibos só deste artigo.
      select coalesce(sum(k.valor), 0) into pago from public.pagamentos p cross join lateral public.aa_linhas(p.dados) k where p.dados->>'estudanteId' = eid and not public.aa_sim(p.dados->'anulado') and k.texto ~ chaves;
      pago := pago - coalesce((select sum(public.aa_num(d.dados->>'valor')) from public.registos d where d.dados->>'tipo' = 'devolucao' and d.dados->>'estudanteId' = eid
        and exists (select 1 from public.pagamentos p where p.dados->>'estudanteId' = eid and not public.aa_sim(p.dados->'anulado') and coalesce(p.dados->>'recibo','') <> ''
          and upper(p.dados->>'recibo') = upper(trim(coalesce(d.dados->>'reciboOrigem',''))) and not exists (select 1 from public.aa_linhas(p.dados) k where k.texto !~ chaves))), 0);
      s := coalesce((soma->>artigo)::double precision, 0) + l.valor; soma := soma || jsonb_build_object(artigo, s);
      if s + pago > preco + 0.005 then
        return format('O preço oficial de «%s» é %s Kz%s. Corrija o valor.', l.nome, public.aa_kz(preco), case when pago > 0 then ', dos quais já estão pagos ' || public.aa_kz(pago) || ' Kz' else '' end); end if;
      continue;
    end if;
    preco := case when tipo in ('multa', 'falta') then coalesce(
        (select public.aa_num(y) from (select ctx->'cfg'->>case tipo when 'multa' then 'valorMulta' else 'valorFalta' end as y) z where y is not null),
        (select case when count(distinct k.valor) = 1 then min(k.valor) end from (select public.aa_num(m.dados->>'valor') as valor, public.aa_norm(coalesce(m.dados->>'nome','') || ' ' || coalesce(m.dados->>'categoria','')) as txt from public.emolumentos m) k where k.valor > 0 and public.aa_tipo_linha(k.txt) = tipo))
      when artigo is not null then public.aa_preco_artigo(artigo, ctx, '', v_hoje)
      else (select public.aa_num(m.dados->>'valor') from public.emolumentos m where m.id = l.emolumento_id or m.dados->>'nome' = l.emolumento order by (m.id = l.emolumento_id) desc nulls last, m.criado_em, m.id limit 1) end;
    continue when preco is null or not preco > 0;
    r := l.valor / preco;
    if abs(r - floor(r + 0.5)) >= 1e-9 and (l.valor > preco or artigo = 'Aula prática') then
      return format('O preço oficial de «%s» é %s Kz%s', l.nome, public.aa_kz(preco), case when artigo = 'Aula prática' then ' por mês; só se paga por meses inteiros.' else '. Corrija o valor.' end); end if;
  end loop;
  return '';
end $$;

-- Motivos por que o estudante não pode ser colocado; vazio = pode. A excepção da Direcção, dentro do prazo, levanta os de pagamento.
create or replace function public.motivos_colocacao(p_est jsonb, p_tipo text) returns text[] language plpgsql stable set search_path = public as $$
declare ctx jsonb := public.aa_contexto(p_est); c jsonb := nullif(ctx->'curso', 'null'::jsonb); m text[] := '{}'; eid text := p_est->>'id'; chave text := public.aa_norm(p_tipo); v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  pago double precision; preco double precision; mensal boolean; exc boolean; pags jsonb; feriados text[];
begin
  if coalesce(p_est->>'estado','') not in ('', 'activo', 'ativo') then m := m || ('Estudante ' || (p_est->>'estado')); end if;
  mensal := c is null or ((ctx->>'plano')::boolean and (ctx->>'comPreco')::boolean);          -- fora dos 18 meses não há mensalidades em atraso nem excepções
  exc := mensal and exists (select 1 from public.registos r where r.dados->>'tipo' = 'excepcao' and r.dados->>'estudanteId' = eid and coalesce(r.dados->'activa' <> 'false'::jsonb, true)
    and public.aa_sim(r.dados->'autorizadoPor') and public.aa_sim(r.dados->'nota') and (coalesce(r.dados->>'ate','') = '' or left(r.dados->>'ate', 10) >= v_hoje::text collate "C"));
  if exc then return m; end if;
  -- Um estágio pago só serve para esse estágio. «Estágio» sem tipo conta apenas se não houver nada do próprio.
  select coalesce(sum(l.valor) filter (where position(chave in l.texto) > 0), 0) into pago from public.pagamentos p cross join lateral public.aa_linhas(p.dados) l
    where p.dados->>'estudanteId' = eid and not public.aa_sim(p.dados->'anulado') and coalesce(p.dados->'confirmado' <> 'false'::jsonb, true);
  if pago = 0 then select coalesce(sum(l.valor), 0) into pago from public.pagamentos p cross join lateral public.aa_linhas(p.dados) l
    where p.dados->>'estudanteId' = eid and not public.aa_sim(p.dados->'anulado') and coalesce(p.dados->'confirmado' <> 'false'::jsonb, true) and l.texto ~ '^(estagio ?)+$'; end if;
  preco := public.aa_preco_artigo(p_tipo, ctx, public.aa_primeiro_pagamento(eid, chave), v_hoje::text);
  if pago < preco then m := m || format('Estágio por pagar (%s de %s Kz confirmados)', public.aa_kz(pago), public.aa_kz(preco)); end if;
  if mensal then
    select coalesce(jsonb_agg(jsonb_build_object('valor', k.v, 'quando', k.q) order by left(coalesce(nullif(k.q,''), v_hoje::text), 10) collate "C", k.criado_em, k.id), '[]'::jsonb) into pags
      from (select p.id, p.criado_em, coalesce(p.dados->>'data','') as q, sum(l.valor) as v from public.pagamentos p cross join lateral public.aa_linhas(p.dados) l
        where p.dados->>'estudanteId' = eid and not public.aa_sim(p.dados->'anulado') and public.aa_tipo_linha(l.texto) = 'mensalidade' group by p.id, p.criado_em, p.dados->>'data') k where k.v > 0;
    feriados := case when jsonb_typeof(ctx->'cfg'->'feriados') = 'array' then array(select jsonb_array_elements_text(ctx->'cfg'->'feriados')) else '{}' end;
    if public.aa_em_atraso(ctx->'est', coalesce(c, jsonb_build_object('valorMensalidade', ctx->'cfg'->'valorMensalidade')), ctx->'regras', pags, ctx->'cfg', feriados, v_hoje) then m := m || 'Mensalidade em atraso'::text; end if;
  end if;
  return m;
end $$;

-- 4) ONDE SE APLICAM ------------------------------------------------------------------
create or replace function public.confere_preco() returns trigger language plpgsql security definer set search_path = public as $$
declare e jsonb; erro text; total double precision;
begin
  if auth.uid() is null or coalesce(public.meu_perfil(), '') not in ('admin','directora','financeiro','secretaria') then return new; end if;   -- manutenção, ou quem a regra de acesso já recusa
  if public.aa_sim(new.dados->'anulado') then return new; end if;
  if public.e_direccao() and (new.dados->>'importado' = 'true' or coalesce(trim(new.dados->>'recibo'),'') <> '' or coalesce(trim(new.dados->>'talao'),'') <> '') then return new; end if;
  -- Dois pagamentos ao mesmo tempo não passam os dois. É o bloqueio que a numeração toma a seguir, só que mais cedo.
  perform pg_advisory_xact_lock(hashtext('numero:pagamentos'));
  if exists (select 1 from public.pagamentos where id = new.id) then return new; end if;
  if exists (select 1 from public.aa_linhas(new.dados) l where l.valor < 0) then raise exception 'O valor de cada linha do recibo não pode ser negativo.' using errcode = '22023'; end if;
  select sum(l.valor) into total from public.aa_linhas(new.dados) l;
  if abs(total - (new.dados->>'valorPago')::double precision) > 0.005 then raise exception 'O total do recibo não bate certo com a soma das suas linhas.' using errcode = '22023'; end if;
  select x.dados || jsonb_build_object('id', x.id) into e from public.estudantes x where x.id = new.dados->>'estudanteId';
  erro := public.erro_valor_artigo(e, new.dados);
  if erro <> '' then raise exception '%', erro using errcode = '22023'; end if;
  return new;
end $$;
drop trigger if exists x_confere_preco on public.pagamentos;
create trigger x_confere_preco before insert on public.pagamentos for each row execute function public.confere_preco();

-- Colocações. O registo antigo de estágios (tabela estagios) já não aceita linhas novas desde a 016.
create or replace function public.confere_colocacao() returns trigger language plpgsql security definer set search_path = public as $$
declare e jsonb; m text[]; t text := coalesce(new.dados->>'tipoEstagio', ''); tipos jsonb;
begin
  if auth.uid() is null or not public.e_direccao() then return new; end if;                    -- só a Direcção coloca; aos outros a regra de acesso já recusa
  if tg_op = 'INSERT' then
    -- Repor uma cópia grava por cima do que existe: a alteração que vem a seguir é dessa linha e passa.
    if exists (select 1 from public.registos where id = new.id) then
      if coalesce(trim(new.dados->>'numero'),'') <> '' then perform set_config('midas.repoe', new.id, true); end if;
      return new;
    end if;
    if new.dados->>'importado' = 'true' or coalesce(trim(new.dados->>'numero'),'') <> '' then return new; end if;
  else
    if t = coalesce(old.dados->>'tipoEstagio', '') and new.dados->>'estudanteId' is not distinct from old.dados->>'estudanteId' and old.dados->>'tipo' = 'colocacao'
      and not (old.dados->>'estado' = 'Desistiu' and new.dados->>'estado' is distinct from 'Desistiu') then return new; end if;   -- voltar de uma desistência é colocar de novo
    if current_setting('midas.repoe', true) = new.id then return new; end if;
  end if;
  select x.dados || jsonb_build_object('id', x.id) into e from public.estudantes x where x.id = new.dados->>'estudanteId';
  if e is null then raise exception 'Estudante inexistente.' using errcode = '22023'; end if;
  tipos := coalesce((select nullif(x.dados->'settings'->'academico'->'tiposEstagio', 'null'::jsonb) from public.configuracoes x where x.id = 1), '["Observação","Preliminar","Curricular"]'::jsonb);
  if not tipos ? t then raise exception 'Escolha o tipo de estágio: %.', (select string_agg(y, ', ') from jsonb_array_elements_text(tipos) y) using errcode = '22023'; end if;
  m := public.motivos_colocacao(e, t);
  if m <> '{}' then raise exception 'Não pode ser colocado: %.', array_to_string(m, '; ') using errcode = '22023'; end if;
  return new;
end $$;
drop trigger if exists x_confere_colocacao on public.registos;
create trigger x_confere_colocacao before insert or update on public.registos for each row when (new.dados->>'tipo' = 'colocacao') execute function public.confere_colocacao();

revoke all on function public.aa_artigo(text), public.aa_tipo_linha(text), public.aa_instante(text), public.aa_kz(double precision), public.aa_linhas(jsonb), public.aa_contexto(jsonb),
  public.aa_preco_artigo(text, jsonb, text, text), public.aa_regra_artigo(text, jsonb, text, text, timestamptz, boolean), public.aa_primeiro_pagamento(text, text),
  public.erro_valor_artigo(jsonb, jsonb), public.motivos_colocacao(jsonb, text), public.confere_preco(), public.confere_colocacao() from public, anon, authenticated;
commit;
