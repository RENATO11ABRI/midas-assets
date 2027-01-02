-- ============================================================================
-- 017 — Identificadores permanentes e operações completas (directiva de 1 Jan 2027, 18h22, prioridade 1; N-63 e N-64)
-- ESTADO: APLICADA na base oficial a 2 Jan 2027 (015 e 016 cerca das 10h25; 017 a 019 às 10h51 e 10h52), com autorização do Director às 10h20.
--
-- 1) Cada linha passa a guardar cursoId, unidadeId, turmaId e disciplinaId. A base preenche-os ao gravar. Nas fichas, turmas,
--    notas, presenças e horários o nome é um rótulo que a base mantém igual ao actual. Em pagamentos, fechos, despesas,
--    documentos e transferências fica o nome da época. Um nome antigo é sempre reconhecido e nunca se reutiliza.
-- 2) Unidades: tabela própria, com nomes anteriores. Permissões e caixa reconhecem a unidade por qualquer dos seus nomes.
-- 3) renomear(tipo, id, nome): curso, unidade, turma ou disciplina, numa só transacção.
-- 4) gravar_turma: a turma e as fichas dos seus estudantes, tudo ou nada.  gravar_lote: várias linhas, tudo ou nada.
-- 5) Turma com estudantes, notas, presenças ou provas, e disciplina com notas, provas ou horário, não se eliminam.
--
-- Concorrência: renomear e gravar_turma prendem as tabelas antes de começar; as outras gravações esperam décimos de segundo.
-- Não altera valores, datas nem nomes em nenhum pagamento. Reverter: reverter/017_reverter.sql (os identificadores ficam, sem efeito).
-- ============================================================================
begin;

-- 1) UNIDADES ------------------------------------------------------------------
create table if not exists public.unidades (
  id text primary key, nome text not null unique, nomes_anteriores jsonb not null default '[]'::jsonb, activa boolean not null default true,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
alter table public.unidades enable row level security;
revoke all on public.unidades from anon, authenticated;
grant select on public.unidades to authenticated;
drop policy if exists p_unidades_ler on public.unidades;
create policy p_unidades_ler on public.unidades for select to authenticated using ((select public.e_equipa()));
drop trigger if exists aud_unidades on public.unidades;
create trigger aud_unidades after insert or update or delete on public.unidades for each row execute function public.fn_auditoria();

-- Todos os nomes que uma unidade já teve, a partir de qualquer deles. Um nome desconhecido vale por si.
create or replace function public.nomes_unidade(p_nome text) returns text[] language sql stable security definer set search_path = public as $$
  select coalesce((select array_append(array(select jsonb_array_elements_text(u.nomes_anteriores)), u.nome) from public.unidades u
    where u.nome = p_nome or u.nomes_anteriores ? p_nome limit 1), case when p_nome is null then '{}'::text[] else array[p_nome] end) $$;
revoke all on function public.nomes_unidade(text) from public, anon;
grant execute on function public.nomes_unidade(text) to authenticated;   -- as regras de acesso correm com a conta de quem lê

-- 2) PROCURAR PELO IDENTIFICADOR OU PELO NOME ----------------------------------------
create or replace function public.ref_nome(p_tipo text, p_id text) returns text language sql stable security definer set search_path = public as $$
  select case p_tipo when 'curso' then (select dados->>'nome' from public.cursos where id = p_id)
    when 'unidade' then (select nome from public.unidades where id = p_id)
    else (select dados->>'nome' from public.registos where id = p_id and dados->>'tipo' = p_tipo) end $$;
create or replace function public.ref_id(p_tipo text, p_nome text) returns text language sql stable security definer set search_path = public as $$
  select case p_tipo when 'curso' then (select id from public.cursos where dados->>'nome' = p_nome or dados->'nomesAnteriores' ? p_nome order by (dados->>'nome' = p_nome) desc, criado_em, id limit 1)
    when 'unidade' then (select id from public.unidades where nome = p_nome or nomes_anteriores ? p_nome order by (nome = p_nome) desc limit 1)
    else (select id from public.registos where dados->>'tipo' = p_tipo and (dados->>'nome' = p_nome or dados->'nomesAnteriores' ? p_nome) order by (dados->>'nome' = p_nome) desc, criado_em, id limit 1) end $$;
-- Disciplina: o mesmo nome pode existir em vários cursos e módulos. Só devolve quando é uma e uma só.
create or replace function public.ref_disciplina(p_nome text, p_curso text, p_modulo text) returns text language sql stable security definer set search_path = public as $$
  select case when count(*) = 1 then min(id) end from public.registos where dados->>'tipo' = 'disciplina'
    and (public.aa_norm(dados->>'nome') = public.aa_norm(p_nome) or exists (select 1 from jsonb_array_elements_text(coalesce(dados->'nomesAnteriores', '[]'::jsonb)) a where public.aa_norm(a) = public.aa_norm(p_nome)))
    and (coalesce(p_curso, '') = '' or dados->>'cursoId' = p_curso) and (coalesce(p_modulo, '') = '' or dados->>'modulo' = p_modulo) $$;
create index if not exists registos_nomes_idx on public.registos ((dados->>'tipo'), (dados->>'nome')) where dados->>'tipo' in ('turma', 'disciplina');

-- Liga um nome ao seu identificador. Vale o que mudou: o id, se mudou; senão o nome. p_vivo: o nome acompanha o actual.
create or replace function public.liga_ref(p_novo jsonb, p_velho jsonb, p_tipo text, p_vivo boolean) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare cid text := p_tipo || 'Id'; n text := coalesce(p_novo->>p_tipo, ''); i text := nullif(p_novo->>cid, ''); nid text; r text;
begin
  nid := public.ref_nome(p_tipo, i);
  if nid is null then i := null; end if;
  if p_velho is null then
    if i is null then i := public.ref_id(p_tipo, n); nid := public.ref_nome(p_tipo, i); end if;
  elsif i is null or (i is not distinct from p_velho->>cid and n is distinct from coalesce(p_velho->>p_tipo, '')) then
    i := case when n <> '' then public.ref_id(p_tipo, n) end; nid := public.ref_nome(p_tipo, i);
  end if;
  if i is null then return p_novo - cid; end if;
  r := case when p_vivo or n = '' or (p_velho is null and auth.uid() is not null and public.ref_id(p_tipo, n) is distinct from i) then nid else n end;
  return p_novo || jsonb_build_object(cid, i, p_tipo, r);
end $$;
revoke all on function public.ref_nome(text, text), public.ref_id(text, text), public.ref_disciplina(text, text, text), public.liga_ref(jsonb, jsonb, text, boolean) from public, anon, authenticated;

create or replace function public.liga_ids() returns trigger language plpgsql security definer set search_path = public as $$
declare d jsonb := new.dados; v jsonb; t text; ids text[] := array['cursoId', 'unidadeId', 'turmaId', 'disciplinaId']; k text; historico boolean; existe boolean; cur text; md text; x text;
begin
  if tg_op = 'INSERT' then
    execute format('select exists (select 1 from public.%I where id = $1)', tg_table_name) into existe using new.id;
    if existe then return new; end if;                                       -- é uma actualização (upsert): trata-se no update
  else v := old.dados; end if;
  t := coalesce(d->>'tipo', '');
  historico := tg_table_name in ('pagamentos', 'fechos') or (tg_table_name = 'registos' and t in ('documento', 'despesa', 'devolucao', 'indicacao', 'lote', 'stock_mov', 'saldo_inicial'));
  if tg_table_name = 'registos' and t = 'acesso' then return new; end if;
  if historico and v is not null and (auth.uid() is not null or v ?| ids) then   -- o que nasceu ligado assim fica
    new.dados := (d - ids) || coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(v) e where e.key = any (ids)), '{}'::jsonb);
    -- Um ecrã que mande o nome actual no lugar do da época não altera nada; uma unidade ou curso diferente segue, para ser recusado.
    foreach k in array array['curso', 'unidade'] loop
      if d->>k is distinct from v->>k and v ? (k || 'Id') and public.ref_id(k, d->>k) = v->>(k || 'Id') then new.dados := new.dados || jsonb_build_object(k, v->k); end if;
    end loop;
    return new;
  end if;
  if t = 'preco' then                                                            -- o preço já nasce com cursoId, sem nome
    if coalesce(d->>'unidade', '') <> '' then d := public.liga_ref(d, v, 'unidade', true); end if;
    new.dados := d; return new;
  end if;
  -- Presença numa aula: o refId é o nome da turma. Anda sempre com ela, senão a presença fica solta quando o nome muda.
  if t = 'presenca' and d->>'contexto' = 'aula' and coalesce(d->>'turma', '') = '' then d := d || jsonb_build_object('turma', coalesce(d->>'refId', '')); end if;
  foreach k in array array['curso', 'unidade', 'turma'] loop
    if d ? k or d ? (k || 'Id') then d := public.liga_ref(d, v, k, not historico or (v is null and auth.uid() is not null));   -- ao nascer, o nome actual; depois, o da época
    end if;
  end loop;
  if t = 'presenca' and d->>'contexto' = 'aula' then d := d || jsonb_build_object('refId', d->'turma'); end if;
  if tg_table_name = 'registos' and t in ('nota', 'provas', 'horario') and (coalesce(d->>'disciplina', '') <> '' or d ? 'disciplinaId') then
    x := public.ref_nome('disciplina', nullif(d->>'disciplinaId', ''));
    if x is null or (v is not null and d->>'disciplinaId' is not distinct from v->>'disciplinaId' and d->>'disciplina' is distinct from v->>'disciplina') then
      d := d - 'disciplinaId';
      if t = 'nota' then select e.dados->>'cursoId' into cur from public.estudantes e where e.id = d->>'estudanteId'; md := d->>'modulo';
      else select r.dados->>'cursoId', r.dados->>'modulo' into cur, md from public.registos r where r.id = d->>'turmaId'; md := coalesce(nullif(d->>'modulo', ''), md); end if;
      x := public.ref_disciplina(d->>'disciplina', cur, md);
      if x is not null then d := d || jsonb_build_object('disciplinaId', x, 'disciplina', public.ref_nome('disciplina', x)); end if;
    else d := d || jsonb_build_object('disciplina', x); end if;
  end if;
  if tg_table_name = 'registos' and d->>'alvoTipo' in ('curso', 'turma', 'unidade') then   -- avisos
    k := d->>'alvoTipo'; x := public.ref_id(k, d->>'alvo');
    d := (d - 'alvoId') || case when x is not null then jsonb_build_object('alvoId', x, 'alvo', public.ref_nome(k, x)) else '{}'::jsonb end;
  end if;
  new.dados := d;
  return new;
end $$;
revoke all on function public.liga_ids() from public, anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['estudantes', 'pagamentos', 'registos', 'fechos', 'estagios', 'emolumentos', 'leads'] loop
    execute format('drop trigger if exists a_liga_ids on public.%I', t);
    execute format('create trigger a_liga_ids before insert or update on public.%I for each row execute function public.liga_ids()', t);
  end loop;
end $$;

-- A conta de um funcionário guarda sempre o nome actual da unidade.
create or replace function public.liga_unidade_perfil() returns trigger language plpgsql security definer set search_path = public as $$
begin new.unidade := coalesce(public.ref_nome('unidade', public.ref_id('unidade', new.unidade)), new.unidade); return new; end $$;
revoke all on function public.liga_unidade_perfil() from public, anon, authenticated;
drop trigger if exists liga_unidade on public.perfis;
create trigger liga_unidade before insert or update of unidade on public.perfis for each row when (new.unidade is not null) execute function public.liga_unidade_perfil();

-- 3) A LISTA DE UNIDADES DAS CONFIGURAÇÕES alimenta a tabela; unidadesRegisto é só de leitura para o ecrã. ---------
create or replace function public.lista_unidades() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'nomesAnteriores', nomes_anteriores, 'activa', activa) order by criado_em, id), '[]'::jsonb) from public.unidades $$;
revoke all on function public.lista_unidades() from public, anon, authenticated;
create or replace function public.acerta_unidades() returns trigger language plpgsql security definer set search_path = public as $$
declare u text; lista jsonb := '[]'::jsonb; n text;
begin
  if jsonb_typeof(new.dados->'unidades') = 'array' then
    for u in select trim(x) from jsonb_array_elements_text(new.dados->'unidades') x loop
      continue when u = '';
      n := coalesce(public.ref_nome('unidade', public.ref_id('unidade', u)), u);       -- um ecrã antigo ainda manda o nome antigo
      if not lista ? n then lista := lista || to_jsonb(n); end if;
      insert into public.unidades (id, nome) values ('uni_' || substr(md5(n), 1, 12), n) on conflict do nothing;
    end loop;
    new.dados := new.dados || jsonb_build_object('unidades', lista);
    update public.unidades set activa = lista ? nome, atualizado_em = now() where activa is distinct from (lista ? nome);
  end if;
  new.dados := new.dados || jsonb_build_object('unidadesRegisto', public.lista_unidades());
  return new;
end $$;
revoke all on function public.acerta_unidades() from public, anon, authenticated;
drop trigger if exists h_acerta_unidades on public.configuracoes;
create trigger h_acerta_unidades before insert or update on public.configuracoes for each row execute function public.acerta_unidades();

-- Tirar uma unidade: conta o que tiver qualquer dos seus nomes.
create or replace function public.guarda_unidades() returns trigger language plpgsql security definer set search_path = public as $$
declare ns text[]; u text; uso text; novas jsonb := '[]'::jsonb;
begin
  if auth.uid() is null or coalesce(current_setting('midas.mudar_nomes', true), '') = '1' then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'UPDATE' and jsonb_typeof(new.dados->'unidades') = 'array' then novas := new.dados->'unidades'; end if;
  for u in select jsonb_array_elements_text(case when jsonb_typeof(old.dados->'unidades') = 'array' then old.dados->'unidades' else '[]'::jsonb end) loop
    ns := public.nomes_unidade(u);
    continue when u = '' or novas ?| ns;
    select concat_ws(', ',
      (select count(*) || ' estudante(s)' from public.estudantes where dados->>'unidade' = any (ns) having count(*) > 0),
      (select count(*) || ' conta(s) de funcionários' from public.perfis where unidade = any (ns) having count(*) > 0),
      (select count(*) || ' pagamento(s)' from public.pagamentos where dados->>'unidade' = any (ns) having count(*) > 0),
      (select count(*) || ' fecho(s) de caixa' from public.fechos where dados->>'unidade' = any (ns) having count(*) > 0),
      (select count(*) || ' registo(s)' from public.registos where dados->>'unidade' = any (ns) or (dados->>'alvoTipo' = 'unidade' and dados->>'alvo' = any (ns)) having count(*) > 0),
      (select count(*) || ' estágio(s)' from public.estagios where dados->>'unidade' = any (ns) having count(*) > 0),
      (select count(*) || ' transferência(s)' from public.transferencias where (origem = any (ns) or destino = any (ns)) having count(*) > 0)) into uso;
    if uso <> '' then raise exception 'A unidade «%» não se pode eliminar nem mudar de nome: tem %.', u, uso using errcode = '23503'; end if;
  end loop;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create or replace function public.uso_do_curso(p_id text, p_nome text) returns text language sql stable security definer set search_path = public as $$
  with n as (select array(select p_nome union select jsonb_array_elements_text(coalesce(dados->'nomesAnteriores', '[]'::jsonb)) from public.cursos where id = p_id) as v)
  select concat_ws(', ',
    (select count(*) || ' estudante(s)' from public.estudantes where (dados->>'cursoId' = p_id or dados->>'curso' = any ((select v from n)::text[])) having count(*) > 0),
    (select count(*) || ' pagamento(s)' from public.pagamentos where (dados->>'cursoId' = p_id or dados->>'curso' = any ((select v from n)::text[])) having count(*) > 0),
    (select count(*) || ' registo(s) académicos ou preços' from public.registos where (dados->>'cursoId' = p_id or dados->>'curso' = any ((select v from n)::text[])) having count(*) > 0),
    (select count(*) || ' estágio(s)' from public.estagios where (dados->>'cursoId' = p_id or dados->>'curso' = any ((select v from n)::text[])) having count(*) > 0),
    (select count(*) || ' emolumento(s)' from public.emolumentos where (dados->>'cursoId' = p_id or dados->>'curso' = any ((select v from n)::text[])) having count(*) > 0),
    (select count(*) || ' transferência(s)' from public.transferencias where curso = any ((select v from n)::text[]) having count(*) > 0)) $$;

-- 4) PERMISSÕES E CAIXA: a unidade vale por qualquer dos seus nomes ------------------------
create or replace function public.da_minha_unidade(p_unidade text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.meu_perfil() in ('admin','directora','financeiro') then true
    when public.meu_perfil() = 'secretaria' then public.minha_unidade() is not null and p_unidade = any (public.nomes_unidade(public.minha_unidade()))
    else false end
$$;
create or replace function public.pode_escrever_registo(p_tipo text, p_dados jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(case
    when public.meu_perfil() in ('admin','directora') then true
    when p_tipo = 'acesso' then public.e_equipa()
    when p_tipo = 'presenca' and p_dados->>'contexto' = 'estagio' then public.meu_perfil() in ('coordenador','coordenador_estagios')
    when p_tipo = 'presenca' then public.meu_perfil() = 'delegado'
    when p_tipo = 'pratica'   then public.meu_perfil() in ('coordenador','coordenador_estagios')
    when p_tipo = 'nota'      then public.meu_perfil() = 'professor' and coalesce((p_dados->>'publicada')::boolean, false) = false
    when p_tipo = 'documento' then public.meu_perfil() = 'secretaria'
    when p_tipo in ('turma','disciplina','horario') then public.meu_perfil() in ('secretaria','coordenador')
    when p_tipo = 'despesa'   then public.meu_perfil() = 'financeiro'
                                or (public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = any (public.nomes_unidade(public.minha_unidade())))
    when p_tipo in ('indicacao','stock_item','stock_mov','lote')
                              then public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = any (public.nomes_unidade(public.minha_unidade()))
                                   and coalesce(p_dados->>'estado','') <> 'Pago'     -- só a Direcção paga bónus
    else false end, false)                                                           -- o resto: só a Direcção
$$;
create or replace function public.caixa_fechado(p_dia date, p_unidade text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.fechos
    where left(dados->>'data', 10) = p_dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos')
      and (coalesce(dados->>'unidade', 'Todas') in ('', 'Todas') or dados->>'unidade' = any (public.nomes_unidade(p_unidade))))
$$;
create or replace function public.guarda_fecho()
returns trigger language plpgsql security definer set search_path = public as $$
declare dia date; un text; geral boolean; n int; soma numeric; nome_autor text; uns text[];
begin
  if auth.uid() is null then return new; end if;                              -- manutenção no servidor
  if tg_op = 'UPDATE' then
    if (new.dados - 'observacoes' - 'fechadoPor') is distinct from (old.dados - 'observacoes' - 'fechadoPor') then
      raise exception 'Um fecho guardado não se altera: a Direcção elimina-o e fecha de novo.'; end if;
    new.dados := new.dados || jsonb_build_object('fechadoPor', old.dados->'fechadoPor');
    return new;
  end if;
  if exists (select 1 from public.fechos where id = new.id) then return new; end if;  -- reenvio do mesmo fecho
  begin dia := left(new.dados->>'data', 10)::date; exception when others then dia := null; end;
  if dia is null or dia > (now() at time zone 'Africa/Luanda')::date then raise exception 'Data do fecho inválida ou no futuro.'; end if;
  if coalesce(new.dados->>'funcionario', 'Todos') not in ('', 'Todos') then return new; end if;  -- resumo de um funcionário: não fecha o dia
  un := coalesce(nullif(new.dados->>'unidade', ''), 'Todas'); geral := un = 'Todas'; uns := public.nomes_unidade(un);
  perform pg_advisory_xact_lock(hashtext('midas-caixa'), hashtext(dia::text));
  if exists (select 1 from public.fechos where left(dados->>'data', 10) = dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos')
      and (geral or coalesce(dados->>'unidade', 'Todas') in ('', 'Todas') or dados->>'unidade' = any (uns))) then
    raise exception 'O caixa do dia % já tem fecho (%).', dia, un; end if;
  -- Importação de histórico e reposição de cópias: entram como estavam.
  if coalesce(new.dados->>'importacao', '') = 'true' or left(coalesce(new.dados->>'fechadoEm', ''), 10) < (now() at time zone 'Africa/Luanda')::date::text then
    if coalesce(new.dados->>'importacao', '') = 'true' or coalesce(new.dados->>'fechadoEm', '') <> '' then return new; end if;
  end if;
  select count(*) filter (where not coalesce((dados->>'anulado')::boolean, false) and coalesce((dados->>'confirmado')::boolean, true) = false),
         coalesce(sum((dados->>'valorPago')::numeric), 0)
    into n, soma from public.pagamentos
    where left(dados->>'data', 10) = dia::text and (geral or dados->>'unidade' = any (uns));
  if n > 0 then raise exception 'Há % pagamento(s) deste dia por confirmar. Confirme ou anule antes do fecho.', n; end if;
  if (new.dados->>'totalGeral')::numeric is distinct from soma then
    raise exception 'O fecho não bate certo: o documento diz % Kz e a base tem % Kz. Actualize a página e feche de novo.', new.dados->>'totalGeral', soma; end if;
  select nome into nome_autor from public.perfis where id = auth.uid();
  new.dados := new.dados || jsonb_build_object('unidade', un, 'fechadoPor', nome_autor);
  return new;
end $$;
create or replace function public.fn_guarda_preco() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  agora timestamp := now() at time zone 'Africa/Luanda';
  quem text;
  nucleo text[] := array['tipo','artigo','cursoId','modulo','geracao','unidade','estudanteId','valor','vigenteDe','vigenteAte','motivo','desconto','natureza'];
  mensal boolean; desconto numeric;
  k text;
begin
  if tg_op = 'UPDATE' and coalesce(current_setting('midas.mudar_nomes', true), '') = '1' then return new; end if;   -- só o rótulo, dentro de renomear()
  if tg_op = 'DELETE' then
    if old.dados->>'tipo' = 'preco' and old.dados->>'estado' = 'Confirmado' then
      raise exception 'Um preço confirmado não se apaga: revoga-se.' using errcode = '42501'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and (old.dados->>'tipo' = 'preco') is distinct from (new.dados->>'tipo' = 'preco') then
    raise exception 'O tipo de um registo de preço não muda.' using errcode = '22023'; end if;
  if new.dados->>'tipo' is distinct from 'preco' then return new; end if;
  select nome into quem from public.perfis where id = auth.uid();

  mensal := coalesce(nullif(new.dados->>'artigo',''), 'Mensalidade') = 'Mensalidade';
  if mensal and coalesce(new.dados->>'cursoId','') = '' then raise exception 'Preço sem curso.' using errcode = '22023'; end if;
  if new.dados ? 'desconto' then
    if jsonb_typeof(new.dados->'desconto') is distinct from 'number' then raise exception 'Desconto inválido.' using errcode = '22023'; end if;
    desconto := (new.dados->>'desconto')::numeric;
    if desconto <= 0 or desconto > 100 or coalesce(new.dados->>'estudanteId','') = '' or new.dados ? 'valor' then
      raise exception 'Desconto inválido: entre 1 e 100%%, só para um estudante e sem valor ao lado.' using errcode = '22023'; end if;
  elsif jsonb_typeof(new.dados->'valor') is distinct from 'number' or (new.dados->>'valor')::numeric < 0
     or ((new.dados->>'valor')::numeric = 0 and coalesce(new.dados->>'estudanteId','') = '') then
    raise exception 'Valor de preço inválido.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'vigenteDe','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Preço sem data de entrada em vigor.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'estudanteId','') <> '' and length(trim(coalesce(new.dados->>'motivo',''))) < 5 then
    raise exception 'Uma excepção exige motivo.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'estado','') not in ('Por confirmar','Confirmado') then raise exception 'Estado de preço desconhecido.' using errcode = '22023'; end if;

  if tg_op = 'INSERT' and exists (select 1 from public.registos where id = new.id) then return new; end if; -- é uma actualização (upsert)

  if tg_op = 'UPDATE' and old.dados->>'estado' = 'Confirmado' then
    foreach k in array nucleo loop
      if new.dados->k is distinct from old.dados->k then
        raise exception 'Um preço confirmado não se altera: revoga-se e cria-se outro.' using errcode = '42501'; end if;
    end loop;
    if new.dados->>'estado' <> 'Confirmado' then raise exception 'Um preço confirmado não volta atrás: revoga-se.' using errcode = '42501'; end if;
    new.dados := new.dados || jsonb_build_object('confirmadoPor', old.dados->'confirmadoPor', 'confirmadoEm', old.dados->'confirmadoEm');
    if old.dados ? 'revogadoEm' then
      new.dados := new.dados || jsonb_build_object('revogadoEm', old.dados->'revogadoEm', 'revogadoDesde', old.dados->'revogadoDesde', 'revogadoPor', old.dados->'revogadoPor', 'motivoRevogacao', old.dados->'motivoRevogacao');
    elsif new.dados ? 'revogadoEm' then
      if coalesce(new.dados->>'revogadoDesde','') !~ '^\d{4}-\d{2}-\d{2}$' or (new.dados->>'revogadoDesde')::date < agora::date then
        raise exception 'A revogação só vale de hoje em diante.' using errcode = '22023'; end if;
      if length(trim(coalesce(new.dados->>'motivoRevogacao',''))) < 5 then raise exception 'A revogação exige motivo.' using errcode = '22023'; end if;
      new.dados := new.dados || jsonb_build_object('revogadoEm', to_char(agora,'YYYY-MM-DD"T"HH24:MI:SS'), 'revogadoPor', coalesce(quem, new.dados->>'revogadoPor'));
    end if;
  else
    new.dados := new.dados - 'revogadoEm' - 'revogadoDesde' - 'revogadoPor' - 'motivoRevogacao' - 'confirmadoEm' - 'confirmadoPor';
    if new.dados->>'estado' = 'Confirmado' then
      new.dados := new.dados || jsonb_build_object('confirmadoEm', to_char(agora,'YYYY-MM-DD"T"HH24:MI:SS'), 'confirmadoPor', coalesce(quem, 'Manutenção'));
    end if;
  end if;
  return new;
end $$;
create or replace function public.decidir_transferencia(p_id bigint, p_aceitar boolean, p_nota text default '')
returns void language plpgsql security definer set search_path = public as $$
declare t public.transferencias; v_nome text;
begin
  select * into t from public.transferencias where id = p_id for update;
  if t.id is null or not (coalesce(public.meu_perfil(), '') in ('admin','directora')
      or (public.meu_perfil() = 'secretaria' and public.minha_unidade() = any (public.nomes_unidade(t.destino)))) then
    raise exception 'Só a unidade de destino ou a Direcção decidem esta transferência.' using errcode = '42501';
  end if;
  if t.estado <> 'Pedida' then raise exception 'Esta transferência já foi decidida.' using errcode = '22023'; end if;
  if not p_aceitar and length(trim(coalesce(p_nota, ''))) < 5 then raise exception 'Escreva o motivo da recusa.' using errcode = '22023'; end if;
  select nome into v_nome from public.perfis where id = auth.uid();
  if p_aceitar then
    update public.estudantes set atualizado_em = now(),
      dados = dados || jsonb_build_object('unidade', t.destino, 'turma', '', 'delegado', false, 'transferidoDe', t.origem, 'transferidoEm', to_char(now() at time zone 'Africa/Luanda', 'YYYY-MM-DD'))
      where id = t.estudante_id and dados->>'unidade' = any (public.nomes_unidade(t.origem));
    if not found then raise exception 'O estudante já não está na unidade de origem.' using errcode = '22023'; end if;
  end if;
  update public.transferencias set estado = case when p_aceitar then 'Aceite' else 'Recusada' end,
    decidida_por = coalesce(v_nome, ''), decidida_em = now(), nota = trim(coalesce(p_nota, '')) where id = p_id;
end $$;
alter policy p_pag_read on public.pagamentos using ((select public.meu_perfil()) in ('admin','directora','financeiro')
  or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = any ((select public.nomes_unidade(public.minha_unidade()))::text[])));
alter policy p_pag_ins on public.pagamentos with check ((select public.meu_perfil()) in ('admin','directora','financeiro')
  or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = any ((select public.nomes_unidade(public.minha_unidade()))::text[])));
alter policy p_pag_upd on public.pagamentos using ((select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = any ((select public.nomes_unidade(public.minha_unidade()))::text[])))
  with check ((select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = any ((select public.nomes_unidade(public.minha_unidade()))::text[])));
alter policy p_fechos_read on public.fechos using ((select public.meu_perfil()) in ('admin','directora','financeiro')
  or ((select public.meu_perfil()) = 'secretaria' and coalesce(nullif(dados->>'unidade', ''), 'Todas') = any (array_append((select public.nomes_unidade(public.minha_unidade()))::text[], 'Todas'))));
alter policy p_registos_read on public.registos using (
  case
    when dados->>'tipo' = 'acesso' then (select public.e_direccao())
    when dados->>'tipo' in ('despesa','devolucao','indicacao','stock_item','stock_mov','lote','saldo_inicial')
      then (select public.meu_perfil()) in ('admin','directora','financeiro')
           or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = any ((select public.nomes_unidade(public.minha_unidade()))::text[]))
    else (select public.e_equipa())
  end);
alter policy p_transf_ler on public.transferencias using (public.meu_perfil() in ('admin','directora')
  or (public.meu_perfil() = 'secretaria' and (origem = any (public.nomes_unidade(public.minha_unidade())) or destino = any (public.nomes_unidade(public.minha_unidade())))));

-- 5) TURMAS E DISCIPLINAS: nome único, sem eliminar o que tem história ------------------------
create or replace function public.guarda_nomes() returns trigger language plpgsql security definer set search_path = public as $$
declare t text := (case when tg_op = 'DELETE' then old.dados else new.dados end)->>'tipo'; uso text; livre boolean := coalesce(current_setting('midas.mudar_nomes', true), '') = '1';
begin
  if auth.uid() is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.registos where id = new.id) then return new; end if;
  if tg_op = 'UPDATE' and not livre then
    new.dados := (new.dados - 'nomesAnteriores') || case when old.dados ? 'nomesAnteriores' then jsonb_build_object('nomesAnteriores', old.dados->'nomesAnteriores') else '{}'::jsonb end;
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and not livre and new.dados->>'nome' is distinct from old.dados->>'nome') then
    if t = 'turma' then select concat_ws(', ',
      (select count(*) || ' estudante(s)' from public.estudantes where dados->>'turmaId' = old.id or dados->>'turma' = old.dados->>'nome' having count(*) > 0),
      (select count(*) || ' nota(s), presença(s) ou prova(s)' from public.registos where dados->>'tipo' in ('nota', 'presenca', 'provas', 'pratica') and (dados->>'turmaId' = old.id or dados->>'turma' = old.dados->>'nome') having count(*) > 0),
      case when tg_op = 'UPDATE' then (select count(*) || ' aula(s) no horário' from public.registos where dados->>'tipo' = 'horario' and (dados->>'turmaId' = old.id or dados->>'turma' = old.dados->>'nome') having count(*) > 0) end) into uso;
    else select concat_ws(', ', (select count(*) || ' nota(s), prova(s) ou aula(s)' from public.registos where dados->>'disciplinaId' = old.id having count(*) > 0)) into uso; end if;
    if uso <> '' then
      if tg_op = 'DELETE' then raise exception '«%» não se pode eliminar: tem %.', old.dados->>'nome', uso using errcode = '23503'; end if;
      raise exception 'O nome de «%» não se muda por aqui: tem %. Use «Mudar nome», que actualiza tudo de uma vez.', old.dados->>'nome', uso using errcode = '23503';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_op = 'INSERT' or new.dados->>'nome' is distinct from old.dados->>'nome' then
    if trim(coalesce(new.dados->>'nome', '')) = '' then raise exception 'Escreva o nome.' using errcode = '22023'; end if;
    perform pg_advisory_xact_lock(hashtext('midas-nomes'), hashtext(t || public.aa_norm(new.dados->>'nome')));
    if exists (select 1 from public.registos r where r.dados->>'tipo' = t and r.id <> new.id
        and (t = 'turma' or (r.dados->>'curso' is not distinct from new.dados->>'curso' and r.dados->>'modulo' is not distinct from new.dados->>'modulo'))
        and (public.aa_norm(r.dados->>'nome') = public.aa_norm(new.dados->>'nome') or exists (select 1 from jsonb_array_elements_text(coalesce(r.dados->'nomesAnteriores', '[]'::jsonb)) a where public.aa_norm(a) = public.aa_norm(new.dados->>'nome')))) then
      raise exception 'Já existe, ou já existiu, outra % com o nome «%».', t, new.dados->>'nome' using errcode = '23505'; end if;
  end if;
  return new;
end $$;
revoke all on function public.guarda_nomes() from public, anon, authenticated;
drop trigger if exists guarda_nomes on public.registos;
drop trigger if exists guarda_nomes_apagar on public.registos;
create trigger guarda_nomes before insert or update on public.registos for each row when (new.dados->>'tipo' in ('turma', 'disciplina')) execute function public.guarda_nomes();
create trigger guarda_nomes_apagar before delete on public.registos for each row when (old.dados->>'tipo' in ('turma', 'disciplina')) execute function public.guarda_nomes();

-- 6) MUDAR UM NOME: UMA SÓ OPERAÇÃO ---------------------------------------------------
create or replace function public.nomes_com(p_antigos jsonb, p_velho text, p_novo text) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from (select jsonb_array_elements_text(coalesce(p_antigos, '[]'::jsonb)) union select p_velho) y(x) where x <> p_novo $$;
revoke all on function public.nomes_com(jsonb, text, text) from public, anon, authenticated;

create or replace function public.renomear(p_tipo text, p_id text, p_novo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare velho text; novo text := trim(regexp_replace(coalesce(p_novo, ''), '\s+', ' ', 'g')); r jsonb; n_est int := 0; n_reg int := 0; n_out int := 0; n int; de text; para text; pid text := p_tipo || 'Id';
  hist text[] := array['documento', 'acesso', 'despesa', 'devolucao', 'indicacao', 'lote', 'stock_mov', 'saldo_inicial'];
begin
  if p_tipo is null or p_tipo not in ('curso', 'unidade', 'turma', 'disciplina') then raise exception 'Não se muda o nome de «%».', p_tipo using errcode = '22023'; end if;
  if p_tipo in ('curso', 'unidade') and not coalesce(public.e_direccao(), false) then raise exception 'Só a Direcção muda o nome de um curso ou de uma unidade.' using errcode = '42501'; end if;
  if length(novo) < 3 then raise exception 'Escreva o nome novo.' using errcode = '22023'; end if;
  -- Quem está a gravar acaba primeiro; quem chegar depois espera e já encontra o nome novo.
  lock table public.cursos, public.configuracoes, public.emolumentos, public.estudantes, public.estagios, public.leads, public.perfis, public.registos, public.unidades in share row exclusive mode;
  perform pg_advisory_xact_lock(hashtext('midas-cursos'));
  velho := public.ref_nome(p_tipo, p_id);
  if velho is null then raise exception 'Não encontrado. Actualize a página.' using errcode = 'P0002'; end if;
  if p_tipo in ('turma', 'disciplina') then
    select dados into r from public.registos where id = p_id;
    if not coalesce(public.pode_escrever_registo(p_tipo, r) and public.registo_da_minha_unidade(r), false) then raise exception 'Sem permissão para mudar este nome.' using errcode = '42501'; end if;
  end if;
  if velho = novo then return jsonb_build_object('nome', novo, 'anterior', velho, 'estudantes', 0, 'registos', 0, 'outros', 0); end if;
  perform set_config('midas.mudar_nomes', '1', true);

  if p_tipo = 'curso' then
    -- As turmas sem registo chamam-se «Curso · Período»: mudam com o curso, para as presenças e horários não ficarem soltos.
    de := velho || ' · '; para := novo || ' · ';
    if exists (select 1 from public.registos where coalesce(dados->>'tipo', '') <> all (hist) and (starts_with(dados->>'turma', para) or (dados->>'tipo' = 'turma' and starts_with(dados->>'nome', para))))
       or exists (select 1 from public.estudantes where starts_with(dados->>'turma', para)) then
      raise exception 'Já há turmas chamadas «%…». Escolha outro nome, para não as misturar.', para using errcode = '23505'; end if;
    perform set_config('midas.renomear', p_id, true);
    update public.cursos set atualizado_em = now(), dados = dados || jsonb_build_object('nome', novo, 'nomesAnteriores', public.nomes_com(dados->'nomesAnteriores', velho, novo)) where id = p_id;
    perform set_config('midas.renomear', '', true);
    update public.registos set atualizado_em = now(), dados = dados || jsonb_build_object('nome', para || substr(dados->>'nome', length(de) + 1), 'nomesAnteriores', public.nomes_com(dados->'nomesAnteriores', dados->>'nome', para || substr(dados->>'nome', length(de) + 1)))
      where dados->>'tipo' = 'turma' and starts_with(dados->>'nome', de);
    update public.estudantes set atualizado_em = now(), dados = dados
        || case when dados->>'cursoId' = p_id or dados->>'curso' = velho then jsonb_build_object('curso', novo) else '{}'::jsonb end
        || case when starts_with(dados->>'turma', de) then jsonb_build_object('turma', para || substr(dados->>'turma', length(de) + 1)) else '{}'::jsonb end
      where dados->>'cursoId' = p_id or dados->>'curso' = velho or starts_with(dados->>'turma', de);
    get diagnostics n_est = row_count;
    update public.registos set atualizado_em = now(), dados = dados
        || case when dados->>'curso' is not null and (dados->>'cursoId' = p_id or dados->>'curso' = velho) then jsonb_build_object('curso', novo) else '{}'::jsonb end
        || case when starts_with(dados->>'turma', de) then jsonb_build_object('turma', para || substr(dados->>'turma', length(de) + 1)) else '{}'::jsonb end
        || case when dados->>'alvoTipo' = 'curso' and dados->>'alvo' = velho then jsonb_build_object('alvo', novo)
                when dados->>'alvoTipo' = 'turma' and starts_with(dados->>'alvo', de) then jsonb_build_object('alvo', para || substr(dados->>'alvo', length(de) + 1)) else '{}'::jsonb end
      where coalesce(dados->>'tipo', '') <> all (hist) and (dados->>'curso' = velho or (dados->>'curso' is not null and dados->>'cursoId' = p_id) or starts_with(dados->>'turma', de)
        or (dados->>'alvoTipo' = 'curso' and dados->>'alvo' = velho) or (dados->>'alvoTipo' = 'turma' and starts_with(dados->>'alvo', de)));
    get diagnostics n_reg = row_count;
  elsif p_tipo = 'unidade' then
    if novo = 'Todas' or exists (select 1 from public.unidades u where u.id <> p_id and (public.aa_norm(u.nome) = public.aa_norm(novo)
        or exists (select 1 from jsonb_array_elements_text(u.nomes_anteriores) a where public.aa_norm(a) = public.aa_norm(novo)))) then
      raise exception 'Já existe, ou já existiu, outra unidade com o nome «%».', novo using errcode = '23505'; end if;
    update public.unidades set nome = novo, nomes_anteriores = public.nomes_com(nomes_anteriores, velho, novo), atualizado_em = now() where id = p_id;
    update public.configuracoes set atualizado_em = now(), dados = dados where id = 1;          -- a lista passa sozinha para o nome novo
    update public.perfis set unidade = novo where unidade = velho; get diagnostics n_out = row_count;
    update public.cursos set atualizado_em = now(), dados = dados || case when dados->>'unidade' = velho then jsonb_build_object('unidade', novo) else '{}'::jsonb end
      || case when dados->>'unidadePreco' = velho then jsonb_build_object('unidadePreco', novo) else '{}'::jsonb end where velho in (dados->>'unidade', dados->>'unidadePreco');
    get diagnostics n = row_count; n_out := n_out + n;
    update public.estudantes set atualizado_em = now(), dados = dados || jsonb_build_object('unidade', novo) where dados->>'unidadeId' = p_id or dados->>'unidade' = velho;
    get diagnostics n_est = row_count;
    update public.registos set atualizado_em = now(), dados = dados || case when dados->>'unidade' = velho then jsonb_build_object('unidade', novo) else '{}'::jsonb end
        || case when dados->>'alvoTipo' = 'unidade' and dados->>'alvo' = velho then jsonb_build_object('alvo', novo) else '{}'::jsonb end
      where coalesce(dados->>'tipo', '') <> all (hist) and (dados->>'unidade' = velho or (dados->>'alvoTipo' = 'unidade' and dados->>'alvo' = velho));
    get diagnostics n_reg = row_count;
  else
    update public.registos set atualizado_em = now(), dados = dados || jsonb_build_object('nome', novo, 'nomesAnteriores', public.nomes_com(dados->'nomesAnteriores', velho, novo)) where id = p_id;
    if p_tipo = 'turma' then
      update public.estudantes set atualizado_em = now(), dados = dados || jsonb_build_object('turma', novo) where dados->>'turmaId' = p_id or dados->>'turma' = velho;
      get diagnostics n_est = row_count;
      update public.registos set atualizado_em = now(), dados = dados || case when dados->>'alvoTipo' = 'turma' and dados->>'alvo' = velho then jsonb_build_object('alvo', novo) else jsonb_build_object('turma', novo) end
        where coalesce(dados->>'tipo', '') <> all (hist) and id <> p_id and (dados->>'turmaId' = p_id or dados->>'turma' = velho or (dados->>'alvoTipo' = 'turma' and dados->>'alvo' = velho));
    else
      update public.registos set atualizado_em = now(), dados = dados || jsonb_build_object('disciplina', novo) where dados->>'disciplinaId' = p_id;
    end if;
    get diagnostics n_reg = row_count;
  end if;
  if p_tipo in ('curso', 'unidade') then
    update public.emolumentos set atualizado_em = now(), dados = dados || jsonb_build_object(p_tipo, novo) where dados->>p_tipo = velho; get diagnostics n = row_count; n_out := n_out + n;
    update public.estagios set atualizado_em = now(), dados = dados || jsonb_build_object(p_tipo, novo) where dados->>p_tipo = velho; get diagnostics n = row_count; n_out := n_out + n;
    update public.leads set atualizado_em = now(), dados = dados || jsonb_build_object(p_tipo, novo) where dados->>p_tipo = velho; get diagnostics n = row_count; n_out := n_out + n;
  end if;
  perform set_config('midas.mudar_nomes', '', true);
  return jsonb_build_object('nome', novo, 'anterior', velho, 'estudantes', n_est, 'registos', n_reg, 'outros', n_out);
end $$;
revoke all on function public.renomear(text, text, text) from public, anon;
grant execute on function public.renomear(text, text, text) to authenticated;
create or replace function public.renomear_curso(p_id text, p_novo text) returns jsonb language sql security definer set search_path = public as $$ select public.renomear('curso', p_id, p_novo) $$;
revoke all on function public.renomear_curso(text, text) from public, anon;
grant execute on function public.renomear_curso(text, text) to authenticated;

-- 7) GRAVAR UMA TURMA E OS SEUS ESTUDANTES: TUDO OU NADA ------------------------------------
-- p_estudantes: a lista completa. Quem não vier na lista e estiver na turma, sai.
-- p_antes: quem o ecrã mostrava na turma ao abrir. Só entra e sai quem o ecrã mudou; o que outra pessoa fez entretanto fica.
-- Quem está na turma é o que dizem as fichas, não a lista guardada no registo da turma.
drop function if exists public.gravar_turma(jsonb, text[]);
create or replace function public.gravar_turma(p_dados jsonb, p_estudantes text[] default '{}', p_antes text[] default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id text := nullif(p_dados->>'id', ''); d jsonb; velha jsonb; n_in int; n_out int; falta text; ids text[] := coalesce(p_estudantes, '{}'); entram text[];
begin
  if v_id is null then raise exception 'A turma não tem identificador. Actualize a página.' using errcode = '22023'; end if;
  lock table public.cursos, public.configuracoes, public.emolumentos, public.estudantes, public.estagios, public.leads, public.perfis, public.registos, public.unidades in share row exclusive mode;   -- a mesma ordem de renomear(), para nunca se esperarem uma à outra
  select dados into velha from public.registos where id = v_id;
  if velha is not null and velha->>'tipo' is distinct from 'turma' then raise exception 'Este registo não é uma turma.' using errcode = '22023'; end if;
  entram := array(select x from unnest(ids) x where velha is null or p_antes is null or not x = any (p_antes));   -- numa turma nova entram todos, e todos se conferem
  if velha is not null and p_antes is not null then
    ids := array(select e.id from public.estudantes e where (e.dados->>'turmaId' = v_id or e.dados->>'turma' = velha->>'nome') and not (e.id = any (p_antes) and not e.id = any (ids)) order by e.criado_em, e.id)
      || array(select x from unnest(entram) x where not exists (select 1 from public.estudantes e where e.id = x and (e.dados->>'turmaId' = v_id or e.dados->>'turma' = velha->>'nome')));
  end if;
  d := coalesce(velha, '{}'::jsonb) || p_dados || jsonb_build_object('tipo', 'turma', 'estudantes', to_jsonb(ids));
  if not coalesce(public.pode_escrever_registo('turma', d) and public.registo_da_minha_unidade(d) and (velha is null or public.registo_da_minha_unidade(velha)), false) then
    raise exception 'Sem permissão para gravar esta turma.' using errcode = '42501'; end if;
  select x into falta from unnest(entram) x where not exists (select 1 from public.estudantes e where e.id = x
    and (public.meu_perfil() <> 'secretaria' or e.dados->>'unidade' = public.minha_unidade())) limit 1;
  if falta is not null then raise exception 'Há um estudante que não existe ou não é da sua unidade. Actualize a página.' using errcode = '42501'; end if;
  if not p_dados ? 'delegadoId' and coalesce(d->>'delegadoId', '') <> '' and not d->>'delegadoId' = any (ids) then d := d || '{"delegadoId":""}'::jsonb; end if;   -- o delegado saiu da turma
  if coalesce(d->>'delegadoId', '') <> '' and not d->>'delegadoId' = any (ids) then raise exception 'O delegado tem de ser um estudante desta turma.' using errcode = '22023'; end if;
  if velha is not null and trim(regexp_replace(coalesce(d->>'nome', ''), '\s+', ' ', 'g')) is distinct from velha->>'nome' then perform public.renomear('turma', v_id, d->>'nome'); end if;
  if velha is null then insert into public.registos (id, dados) values (v_id, d);
  else update public.registos set atualizado_em = now(), dados = (d - 'nome' - 'nomesAnteriores') || jsonb_build_object('nome', dados->'nome') where id = v_id; end if;
  select dados into d from public.registos where id = v_id;
  update public.estudantes e set atualizado_em = now(), dados = (e.dados - 'turmaId') || jsonb_build_object('turma', '', 'delegado', false)
    where (e.dados->>'turmaId' = v_id or e.dados->>'turma' = d->>'nome') and not e.id = any (ids);
  get diagnostics n_out = row_count;
  -- Quem entra nesta turma sai da lista da outra.
  update public.registos r set atualizado_em = now(), dados = r.dados || jsonb_build_object('estudantes', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements_text(r.dados->'estudantes') x where not x = any (ids)))
      || case when r.dados->>'delegadoId' = any (ids) then jsonb_build_object('delegadoId', '') else '{}'::jsonb end
    where r.dados->>'tipo' = 'turma' and r.id <> v_id and jsonb_typeof(r.dados->'estudantes') = 'array' and r.dados->'estudantes' ?| ids;
  update public.estudantes e set atualizado_em = now(), dados = e.dados || jsonb_build_object('turma', d->'nome', 'turmaId', v_id, 'delegado', e.id = coalesce(d->>'delegadoId', ''))
      || case when coalesce(d->>'inicioAulas', '') <> '' then jsonb_build_object('inicioAulas', d->'inicioAulas') else '{}'::jsonb end
      || case when coalesce(d->>'modulo', '') <> '' then jsonb_build_object('modulo', d->'modulo') else '{}'::jsonb end
      || case when coalesce(d->>'geracao', '') <> '' then jsonb_build_object('geracao', d->'geracao') else '{}'::jsonb end
    where e.id = any (ids);
  get diagnostics n_in = row_count;
  return jsonb_build_object('id', v_id, 'nome', d->'nome', 'estudantes', n_in, 'sairam', n_out);
end $$;
revoke all on function public.gravar_turma(jsonb, text[], text[]) from public, anon;
grant execute on function public.gravar_turma(jsonb, text[], text[]) to authenticated;

-- 8) VÁRIAS LINHAS, TUDO OU NADA, com as permissões de quem chama -----------------------------
-- p_ops: [{tabela, id, dados}] cria (se já existir, não repete) ou [{tabela, id, alteracoes}] junta campos. Devolve [{tabela, id, dados}] pela mesma ordem.
create or replace function public.gravar_lote(p_ops jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare o jsonb; i int := 0; r jsonb; res jsonb[] := '{}'; t text; m text; c text;
begin
  if jsonb_typeof(p_ops) is distinct from 'array' or jsonb_array_length(p_ops) not between 1 and 500 then raise exception 'O pedido tem de ter entre 1 e 500 linhas.' using errcode = '22023'; end if;
  lock table public.estudantes, public.pagamentos, public.registos, public.fechos in row exclusive mode;       -- a mesma ordem de renomear()
  for o in select x from jsonb_array_elements(p_ops) x loop
    i := i + 1; t := o->>'tabela';
    begin
      if t is null or t not in ('estudantes', 'pagamentos', 'registos', 'fechos') or coalesce(o->>'id', '') = '' then raise exception 'Linha mal formada.' using errcode = '22023'; end if;
      if jsonb_typeof(o->'alteracoes') = 'object' then
        execute format('update public.%I set dados = dados || $1, atualizado_em = now() where id = $2 returning dados', t) into r using o->'alteracoes', o->>'id';
        if r is null then raise exception 'Não existe, ou sem permissão para alterar.' using errcode = '42501'; end if;
      elsif jsonb_typeof(o->'dados') = 'object' then
        execute format('insert into public.%I (id, dados) values ($2, $1) on conflict (id) do nothing', t) using (o->'dados') || jsonb_build_object('id', o->>'id'), o->>'id';
        execute format('select dados from public.%I where id = $1', t) into r using o->>'id';
        if r is null then raise exception 'Este identificador já está a ser usado.' using errcode = '23505'; end if;
      else raise exception 'Linha mal formada.' using errcode = '22023'; end if;
    exception when others then
      get stacked diagnostics m = message_text, c = returned_sqlstate;
      raise exception 'Linha %: % Nada foi gravado.', i, m using errcode = c, detail = jsonb_build_object('posicao', i, 'tabela', t, 'id', o->>'id', 'motivo', m)::text;
    end;
    res := res || jsonb_build_object('tabela', t, 'id', o->>'id', 'dados', r);
  end loop;
  return to_jsonb(res);
end $$;
revoke all on function public.gravar_lote(jsonb) from public, anon;
grant execute on function public.gravar_lote(jsonb) to authenticated;

-- 9) LIGAR O QUE JÁ EXISTE: só se acrescentam identificadores ---------------------------------
update public.configuracoes set dados = dados where id = 1;
update public.registos set dados = dados where dados->>'tipo' = 'turma' or dados->>'tipo' = 'disciplina';
update public.estudantes set dados = dados;
update public.registos set dados = dados where coalesce(dados->>'tipo', '') not in ('turma', 'disciplina', 'acesso');
update public.pagamentos set dados = dados;
update public.fechos set dados = dados;
update public.estagios set dados = dados;
update public.emolumentos set dados = dados;
update public.leads set dados = dados;
commit;
