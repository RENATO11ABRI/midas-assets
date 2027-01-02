-- ============================================================================
-- 021 — Pagamento integral por defeito; em partes só com autorização da Direcção; forma de pagamento obrigatória.
-- ESTADO: POR APLICAR na base oficial e no midas-staging. Ensaiada só na réplica.
-- Ordem da Direcção de 2 Jan 2027, 11h59 (ponto 3). Corre depois da 018. Não depende da 020.
--
-- 1) Um pagamento novo sem «formaPagamento», ou com uma que não está na lista da configuração, é recusado, seja quem for.
-- 2) Um artigo paga-se por inteiro: o que falta do preço, ou nada. A mensalidade só por meses inteiros, sem excepção (31 Dez 2026).
-- 3) Em partes, só a Direcção autoriza:
--      registado pela Direcção: o pagamento leva «parcialMotivo»;
--      registado por outro perfil: leva «autorizacaoParcialId», de um registo «autorizacao_parcial» criado antes pela Direcção
--      (estudanteId, artigo, valor mínimo a receber, motivo, e «ate» se tiver prazo). Serve uma vez; anulado o pagamento, volta a servir.
--    Quem paga depois tudo o que ficou a faltar não precisa de autorização nova.
-- 4) A base escreve «parcial» no pagamento: motivo, autorizadoPor, autorizadoEm, registadoPor, valorRecebido, saldoPendente, artigo e linhas.
--    O que o ecrã mandar nesse campo não conta, e depois de gravado não muda.
-- 5) Fora da Direcção, o artigo tem de existir na tabela; e a data vem em AAAA-MM-DD.
-- Dívida anterior e artigos da tabela sem preço configurado entram como até aqui: não há um preço com que comparar.
-- Importação de histórico e reposição de cópias, só pela Direcção, entram como estavam (a mesma regra da 018).
-- Não altera dados. Reverter: reverter/021_reverter.sql.
-- ============================================================================
begin;

-- Frase do erro se a parte de mensalidades não paga meses inteiros; vazio se está certa. O mesmo que D.erroMensalidade no ecrã.
create or replace function public.erro_mensalidade(p_est jsonb, p_pagamento jsonb) returns text language plpgsql stable set search_path = public as $$
declare total double precision; ctx jsonb; c jsonb; cfg jsonb; regras jsonb; pags jsonb; inicio date; trancado text := left(coalesce(p_est->>'trancadoEm',''), 10); n int; mm double precision; unit double precision;
  k int := 0; np int; resto double precision := 0; quando timestamptz; agora timestamptz; venc text; v double precision; custo double precision; pago boolean; soma double precision := 0; itens int := 0; primeira double precision; num int;
begin
  select coalesce(sum(l.valor), 0) into total from public.aa_linhas(p_pagamento) l where public.aa_tipo_linha(l.texto) = 'mensalidade';
  if not total > 0 then return ''; end if;
  ctx := public.aa_contexto(p_est); c := nullif(ctx->'curso', 'null'::jsonb); cfg := ctx->'cfg'; regras := ctx->'regras';
  if c is null then return ''; end if;
  unit := public.aa_num(c->>'valorMensalidade'); p_est := ctx->'est';                      -- traz a geração, que os preços usam
  begin inicio := date_trunc('month', left(coalesce(nullif(p_est->>'inicioAulas',''), p_est->>'dataMatricula'), 10)::date)::date; exception when others then inicio := null; end;
  if (ctx->>'plano')::boolean and inicio is not null then
  select coalesce(jsonb_agg(jsonb_build_object('valor', x.v, 'quando', x.q) order by left(x.q, 10) collate "C", x.criado_em, x.id), '[]'::jsonb) into pags
    from (select p.id, p.criado_em, coalesce(p.dados->>'data','') as q, sum(l.valor) as v from public.pagamentos p cross join lateral public.aa_linhas(p.dados) l
      where p.dados->>'estudanteId' = p_est->>'id' and not public.aa_sim(p.dados->'anulado') and public.aa_tipo_linha(l.texto) = 'mensalidade' group by p.id, p.criado_em, p.dados->>'data') x where x.v > 0;
  np := jsonb_array_length(pags); n := public.aa_num(cfg->>'nMensalidades')::int; mm := public.aa_num(cfg->>'mesesPorModulo'); agora := public.aa_momento(p_pagamento->>'data');
  for i in 1..n loop
    venc := ((inicio + make_interval(months => i))::date + 9)::text;
    exit when trancado <> '' and venc > trancado collate "C";
    itens := itens + 1; v := public.aa_preco(c, regras, p_est, i, venc, 'infinity', mm);
    continue when v is null or v <= 0;                                                     -- por configurar ou isento
    pago := false;
    loop                                                                                   -- os pagamentos que já existem, o mês mais antigo primeiro
      if k > 0 then
        custo := public.aa_preco(c, regras, p_est, i, venc, quando, mm); if custo is null or custo <= 0 then custo := v; end if;
        if resto >= custo then resto := resto - custo; pago := true; exit; end if;
      end if;
      exit when k >= np;
      resto := public.aa_num(pags->k->>'valor'); quando := public.aa_momento(pags->k->>'quando'); k := k + 1;
    end loop;
    continue when pago;
    custo := public.aa_preco(c, regras, p_est, i, venc, agora, mm); if custo is null or custo <= 0 then custo := v; end if;
    if primeira is null then primeira := custo; num := i; end if;
    soma := soma + custo;
    if abs(soma - total) < 0.005 then return ''; end if;
    if soma > total then return format('A mensalidade só se paga inteira. A próxima (%s.ª) é de %s Kz.', num, public.aa_kz(primeira)); end if;
  end loop;
  if itens > 0 then
    if primeira is null then return 'Este estudante não tem mensalidades por pagar.'; end if;
    return format('O valor ultrapassa as mensalidades que faltam ao estudante (%s Kz).', public.aa_kz(soma));
  end if;
  end if;
  -- Cursos sem plano de mensalidades: meses inteiros do preço do curso, até à duração dele.
  if not unit > 0 then return ''; end if;
  if abs(total / unit - floor(total / unit + 0.5)) > 1e-9 then return format('A mensalidade só se paga inteira: %s Kz por mês (ou múltiplos).', public.aa_kz(unit)); end if;
  n := coalesce(nullif(substring(c->>'duracao' from '(?i)(\d+)\s*m[eêÊ]s')::int, 0), 18);
  select coalesce(sum(coalesce(nullif(public.aa_num(y.mp), 0), greatest(1, floor(y.v / coalesce(nullif(public.aa_num(y.vm), 0), unit) + 0.5)))), 0) into np
    from (select p.dados->>'mesesPagos' as mp, p.dados->>'valorMensalidade' as vm, sum(l.valor) as v from public.pagamentos p cross join lateral public.aa_linhas(p.dados) l
      where p.dados->>'estudanteId' = p_est->>'id' and not public.aa_sim(p.dados->'anulado') and public.aa_tipo_linha(l.texto) = 'mensalidade' group by p.id) y where y.v > 0;
  if np + floor(total / unit + 0.5) > n then return format('O valor ultrapassa as %s mensalidades do curso (já pagas: %s).', n, np); end if;
  return '';
end $$;

-- O que fica a faltar de cada artigo depois deste pagamento: [{artigo, nome, preco, valorRecebido, saldoPendente}], só os incompletos
-- e, com saldo 0, os que acabam de pagar uma parte anterior. Os preços são os da 018.
create or replace function public.falta_no_pagamento(p_est jsonb, p_pagamento jsonb) returns jsonb language plpgsql stable set search_path = public as $$
declare ctx jsonb := public.aa_contexto(p_est); c jsonb := nullif(ctx->'curso', 'null'::jsonb); g record; r jsonb := '[]'; chaves text; desde text; preco double precision; pago double precision; pend double precision; falta double precision;
  eid text := p_est->>'id'; v_hoje text := (now() at time zone 'Africa/Luanda')::date::text; uma boolean;
begin
  for g in select k.artigo, k.tipo, min(k.nome) as nome, sum(k.valor) as valor, min(k.emolumento_id) as emolumento_id, min(k.emolumento) as emolumento from (
      select l.*, t.tipo, case t.tipo when 'inscricao' then 'Inscrição' when 'multa' then 'Multa' when 'falta' then 'Falta' else coalesce(public.aa_artigo(l.texto), l.nome) end as artigo
      from public.aa_linhas(p_pagamento) l cross join lateral (select public.aa_tipo_linha(l.texto) as tipo) t) k
    where k.tipo not in ('mensalidade', 'anterior') group by 1, 2 order by 1 loop
    uma := g.artigo in ('Inscrição', 'Observação', 'Preliminar', 'Curricular');
    if uma then
      chaves := case g.artigo when 'Inscrição' then 'inscri|matricula' else public.aa_norm(g.artigo) end;
      desde := public.aa_primeiro_pagamento(eid, chaves);
      if desde = '' and g.artigo = 'Inscrição' and coalesce(p_est->>'dataMatricula','') <> '' then desde := left(p_est->>'dataMatricula', 10) || 'T23:59:59'; end if;
      preco := public.aa_preco_artigo(g.artigo, ctx, desde, v_hoje);
      if g.artigo = 'Inscrição' and c is not null then
        preco := preco + public.aa_num(c->>'valorMatricula');
        if not ((ctx->>'plano')::boolean and (ctx->>'comPreco')::boolean) then preco := greatest(preco, public.aa_num(c->>'valorTotal')); end if;
      end if;
      continue when preco is null or not preco > 0;
      select coalesce(sum(k.valor), 0) into pago from public.pagamentos p cross join lateral public.aa_linhas(p.dados) k where p.dados->>'estudanteId' = eid and not public.aa_sim(p.dados->'anulado') and k.texto ~ chaves;
      pago := pago - coalesce((select sum(public.aa_num(d.dados->>'valor')) from public.registos d where d.dados->>'tipo' = 'devolucao' and d.dados->>'estudanteId' = eid
        and exists (select 1 from public.pagamentos p where p.dados->>'estudanteId' = eid and not public.aa_sim(p.dados->'anulado') and coalesce(p.dados->>'recibo','') <> ''
          and upper(p.dados->>'recibo') = upper(trim(coalesce(d.dados->>'reciboOrigem',''))) and not exists (select 1 from public.aa_linhas(p.dados) k where k.texto !~ chaves))), 0);
      falta := preco - pago - g.valor; pend := 0;
    else
      preco := case when g.tipo in ('multa', 'falta') then coalesce(
          (select public.aa_num(y) from (select ctx->'cfg'->>case g.tipo when 'multa' then 'valorMulta' else 'valorFalta' end as y) z where y is not null),
          (select case when count(distinct k.valor) = 1 then min(k.valor) end from (select public.aa_num(m.dados->>'valor') as valor, public.aa_norm(coalesce(m.dados->>'nome','') || ' ' || coalesce(m.dados->>'categoria','')) as txt from public.emolumentos m) k where k.valor > 0 and public.aa_tipo_linha(k.txt) = g.tipo))
        when public.aa_artigo(public.aa_norm(g.nome)) is not null or g.artigo <> g.nome then public.aa_preco_artigo(g.artigo, ctx, '', v_hoje)
        else (select public.aa_num(m.dados->>'valor') from public.emolumentos m where m.id = g.emolumento_id or m.dados->>'nome' = g.emolumento order by (m.id = g.emolumento_id) desc nulls last, m.criado_em, m.id limit 1) end;
      continue when preco is null or not preco > 0;
      -- Artigos que se podem comprar mais de uma vez: o que ficou a faltar é o da última parte que ainda vale.
      select public.aa_num(x->>'saldoPendente') into pend from public.pagamentos p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.dados->'parcial'->'linhas') = 'array' then p.dados->'parcial'->'linhas' else '[]'::jsonb end) x
        where p.dados->>'estudanteId' = eid and not public.aa_sim(p.dados->'anulado') and x->>'artigo' = g.artigo order by p.criado_em desc, p.id desc limit 1;
      pend := coalesce(pend, 0);
      if g.valor >= preco then pend := 0; end if;                                          -- um artigo novo, inteiro: o saldo do outro continua
      if pend > 0 then falta := pend - g.valor; else falta := preco - g.valor; end if;
    end if;
    if falta > 0.005 or pend > 0 then
      if pend > 0 and falta < -0.005 then raise exception 'De «%» faltam só % Kz. Corrija o valor.', g.nome, public.aa_kz(pend) using errcode = '22023'; end if;
      r := r || jsonb_build_object('artigo', g.artigo, 'nome', g.nome, 'preco', preco, 'valorRecebido', g.valor, 'saldoPendente', greatest(falta, 0));
    end if;
  end loop;
  return r;
end $$;

-- Frase do erro da forma de pagamento; vazio se está na lista da configuração. Espaços, mudanças de linha e números não contam como forma.
create or replace function public.erro_forma_pagamento(p_forma jsonb) returns text language sql stable set search_path = public as $$
  select case when jsonb_typeof(p_forma) is distinct from 'string' or (p_forma #>> '{}') !~ '[[:alpha:]]' then 'Indique a forma de pagamento.'
    when jsonb_typeof(c.l) = 'array' and c.l <> '[]'::jsonb and not c.l @> jsonb_build_array(p_forma) then format('A forma de pagamento «%s» não está na lista do sistema.', left(p_forma #>> '{}', 40)) else '' end
  from (select (select dados->'formasPagamento' from public.configuracoes where id = 1) as l) c $$;

create or replace function public.confere_integral() returns trigger language plpgsql security definer set search_path = public as $$
declare e jsonb; l jsonb; f jsonb; erro text; motivo text; a jsonb; aid text; quem text; n int; dir boolean;
begin
  if auth.uid() is null or coalesce(public.meu_perfil(), '') not in ('admin','directora','financeiro','secretaria') then return new; end if;
  if tg_op = 'UPDATE' then
    -- O que ficou escrito sobre o pagamento em partes não muda, e a forma de pagamento não se apaga.
    new.dados := (new.dados - 'parcial' - 'parcialMotivo' - 'autorizacaoParcialId') || coalesce((select jsonb_object_agg(x.key, x.value) from jsonb_each(old.dados) x where x.key in ('parcial', 'parcialMotivo', 'autorizacaoParcialId')), '{}'::jsonb);
    if new.dados->'formaPagamento' is distinct from old.dados->'formaPagamento' and public.erro_forma_pagamento(new.dados->'formaPagamento') <> '' then
      new.dados := (new.dados - 'formaPagamento') || case when old.dados ? 'formaPagamento' then jsonb_build_object('formaPagamento', old.dados->'formaPagamento') else '{}'::jsonb end; end if;
    return new;
  end if;
  dir := public.e_direccao();
  if public.aa_sim(new.dados->'anulado') then return new; end if;
  if dir and (new.dados->>'importado' = 'true' or coalesce(trim(new.dados->>'recibo'),'') <> '' or coalesce(trim(new.dados->>'talao'),'') <> '') then return new; end if;
  if exists (select 1 from public.pagamentos where id = new.id) then return new; end if;               -- reenvio
  erro := public.erro_forma_pagamento(new.dados->'formaPagamento');
  if erro <> '' then raise exception '%', erro using errcode = '22023'; end if;
  if coalesce(new.dados->>'data', '') !~ '^\d{4}-\d{2}-\d{2}([T ]|$)' then raise exception 'Data do pagamento inválida: use AAAA-MM-DD.' using errcode = '22023'; end if;
  -- Um nome inventado («Insc.», «1.ª parte») fugia à conta do que falta: fora da Direcção, o artigo tem de existir na tabela.
  if not dir then
    select l.nome into quem from public.aa_linhas(new.dados) l where public.aa_tipo_linha(l.texto) = 'extra' and public.aa_artigo(l.texto) is null
      and not exists (select 1 from public.emolumentos m where public.aa_norm(m.dados->>'nome') = public.aa_norm(l.nome)) limit 1;
    if found then raise exception 'O artigo «%» não está na tabela de preços. Escolha um artigo da lista.', left(coalesce(quem, ''), 40) using errcode = '22023'; end if;
  end if;

  motivo := trim(coalesce(new.dados->>'parcialMotivo', '')); aid := nullif(trim(coalesce(new.dados->>'autorizacaoParcialId', '')), '');
  new.dados := new.dados - 'parcial' - 'parcialMotivo' - 'autorizacaoParcialId';
  select x.dados || jsonb_build_object('id', x.id) into e from public.estudantes x where x.id = new.dados->>'estudanteId';
  erro := public.erro_mensalidade(e, new.dados);
  if erro <> '' then raise exception '%', erro using errcode = '22023'; end if;
  l := public.falta_no_pagamento(e, new.dados);
  if l = '[]'::jsonb then return new; end if;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into f from jsonb_array_elements(l) x where public.aa_num(x->>'saldoPendente') > 0;
  select nome into quem from public.perfis where id = auth.uid();
  if f = '[]'::jsonb then                                                                   -- acaba de pagar: não precisa de autorização
    new.dados := new.dados || jsonb_build_object('parcial', jsonb_build_object('completa', true, 'saldoPendente', 0, 'registadoPor', quem, 'linhas', l)); return new; end if;
  n := jsonb_array_length(f);
  if n > 1 and (aid is not null or (dir and length(motivo) >= 5)) then raise exception 'Uma autorização vale para um só artigo. Registe cada parte no seu recibo.' using errcode = '22023'; end if;
  if dir and length(motivo) >= 5 then
    a := jsonb_build_object('motivo', motivo, 'autorizadoPor', quem, 'autorizadoEm', to_char(now() at time zone 'Africa/Luanda', 'YYYY-MM-DD"T"HH24:MI:SS'));
  elsif aid is not null then
    select r.dados into a from public.registos r where r.id = aid and r.dados->>'tipo' = 'autorizacao_parcial' for update;     -- duas ao mesmo tempo: a segunda espera
    if a is null or a->>'estudanteId' is distinct from new.dados->>'estudanteId' or a->>'artigo' is distinct from f->0->>'artigo' then raise exception 'Esta autorização não é deste estudante ou deste artigo.' using errcode = '42501'; end if;
    if public.aa_sim(a->'revogada') then raise exception 'Esta autorização foi retirada pela Direcção.' using errcode = '42501'; end if;
    if coalesce(a->>'ate','') <> '' and a->>'ate' < (now() at time zone 'Africa/Luanda')::date::text collate "C" then raise exception 'Esta autorização acabou a %.', a->>'ate' using errcode = '42501'; end if;
    if exists (select 1 from public.pagamentos p where p.dados->>'autorizacaoParcialId' = aid and not public.aa_sim(p.dados->'anulado')) then raise exception 'Esta autorização já foi usada.' using errcode = '42501'; end if;
    if public.aa_num(f->0->>'valorRecebido') < public.aa_num(a->>'valor') then raise exception 'A Direcção autorizou receber pelo menos % Kz.', public.aa_kz(public.aa_num(a->>'valor')) using errcode = '22023'; end if;
    new.dados := new.dados || jsonb_build_object('autorizacaoParcialId', aid);
  else
    raise exception 'Faltam % Kz para pagar «%» por completo. Em partes, só com autorização da Direcção%.', public.aa_kz(public.aa_num(f->0->>'saldoPendente')), f->0->>'nome', case when dir then ': escreva o motivo' else '' end using errcode = '22023';
  end if;
  new.dados := new.dados || jsonb_build_object('parcial', jsonb_build_object('motivo', a->'motivo', 'autorizadoPor', a->'autorizadoPor', 'autorizadoEm', a->'autorizadoEm', 'registadoPor', quem,
    'artigo', (select string_agg(x->>'artigo', ' + ') from jsonb_array_elements(f) x), 'valorRecebido', (select sum((x->>'valorRecebido')::numeric) from jsonb_array_elements(f) x),
    'saldoPendente', (select sum((x->>'saldoPendente')::numeric) from jsonb_array_elements(f) x), 'linhas', l));
  return new;
end $$;
drop trigger if exists x_integral on public.pagamentos;
create trigger x_integral before insert or update on public.pagamentos for each row execute function public.confere_integral();   -- depois da x_confere_preco, antes da numeração

-- A autorização: só a Direcção a cria (pode_escrever_registo), e a base escreve quem e quando. Depois só se retira.
create or replace function public.guarda_autorizacao_parcial() returns trigger language plpgsql security definer set search_path = public as $$
declare quem text; usada boolean;
begin
  if auth.uid() is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op <> 'INSERT' then
    if old.dados->>'tipo' is distinct from 'autorizacao_parcial' then raise exception 'O tipo de um registo não muda.' using errcode = '22023'; end if;
    usada := exists (select 1 from public.pagamentos p where p.dados->>'autorizacaoParcialId' = old.id);
    if tg_op = 'DELETE' then
      if usada then raise exception 'Uma autorização já usada não se elimina.' using errcode = '23503'; end if;
      return old; end if;
    new.dados := old.dados || case when public.aa_sim(new.dados->'revogada') then '{"revogada":true}'::jsonb else '{}'::jsonb end;
    return new;
  end if;
  if exists (select 1 from public.registos where id = new.id) then return new; end if;
  if not exists (select 1 from public.estudantes where id = new.dados->>'estudanteId') then raise exception 'Estudante inexistente.' using errcode = '22023'; end if;
  if coalesce(trim(new.dados->>'artigo'), '') = '' or public.aa_tipo_linha(public.aa_norm(new.dados->>'artigo')) in ('mensalidade', 'anterior') then raise exception 'Escolha o artigo. A mensalidade só se paga inteira.' using errcode = '22023'; end if;
  if jsonb_typeof(new.dados->'valor') is distinct from 'number' or not (new.dados->>'valor')::numeric > 0 then raise exception 'Escreva o valor mínimo a receber.' using errcode = '22023'; end if;
  if length(trim(coalesce(new.dados->>'motivo', ''))) < 5 then raise exception 'Escreva o motivo.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'ate', '') <> '' and new.dados->>'ate' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Prazo inválido.' using errcode = '22023'; end if;
  if public.e_direccao() and coalesce(new.dados->>'autorizadoPor','') <> '' and left(coalesce(new.dados->>'autorizadoEm',''), 10) < (now() at time zone 'Africa/Luanda')::date::text collate "C" and coalesce(new.dados->>'autorizadoEm','') <> '' then return new; end if;   -- reposição de uma cópia
  select nome into quem from public.perfis where id = auth.uid();
  new.dados := new.dados || jsonb_build_object('autorizadoPor', quem, 'autorizadoEm', to_char(now() at time zone 'Africa/Luanda', 'YYYY-MM-DD"T"HH24:MI:SS'));
  return new;
end $$;
drop trigger if exists guarda_autorizacao_parcial on public.registos;
drop trigger if exists guarda_autorizacao_parcial_apagar on public.registos;
drop trigger if exists guarda_autorizacao_parcial_mudar on public.registos;
create trigger guarda_autorizacao_parcial before insert on public.registos for each row when (new.dados->>'tipo' = 'autorizacao_parcial') execute function public.guarda_autorizacao_parcial();
create trigger guarda_autorizacao_parcial_mudar before update on public.registos for each row when (old.dados->>'tipo' = 'autorizacao_parcial' or new.dados->>'tipo' = 'autorizacao_parcial') execute function public.guarda_autorizacao_parcial();
create trigger guarda_autorizacao_parcial_apagar before delete on public.registos for each row when (old.dados->>'tipo' = 'autorizacao_parcial') execute function public.guarda_autorizacao_parcial();
create index if not exists pagamentos_autorizacao_idx on public.pagamentos ((dados->>'autorizacaoParcialId')) where dados ? 'autorizacaoParcialId';

revoke all on function public.erro_forma_pagamento(jsonb), public.erro_mensalidade(jsonb, jsonb), public.falta_no_pagamento(jsonb, jsonb), public.confere_integral(), public.guarda_autorizacao_parcial() from public, anon, authenticated;
commit;
