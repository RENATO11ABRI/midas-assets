-- 020 — O ecrã lê só o que mudou desde a última leitura (N-85).
-- ESTADO: ensaio na réplica. FORA da v59. NÃO APLICADA no midas-staging nem na base oficial. Sozinha não muda nada: só serve quando o js a usar.
-- Como funciona (o algoritmo do ecrã está em docs/LEITURA_INCREMENTAL.md):
--  * mudanca = número da transacção que gravou a linha, posto sempre pela base. Nenhum relógio entra na conta.
--  * A marca devolvida é a transacção mais antiga ainda por acabar: o que estava a meio durante a leitura vem na seguinte.
--  * O resumo (quantas linhas vê, soma de mudanca, soma de resumo) apanha o que nenhuma marca apanha: linhas eliminadas,
--    estudantes transferidos e mudança de permissões. Se não bater certo, o ecrã pede ids_visiveis e acerta.
-- Tudo corre com as permissões de quem pede: ninguém vê mais do que já via. Reverter: reverter/020_reverter.sql.

create table if not exists public.mudancas (
  mudanca bigint not null, tabela text not null, quando timestamptz not null default now(), primary key (mudanca, tabela));
create index if not exists mudancas_quando_idx on public.mudancas (quando);
alter table public.mudancas enable row level security;
revoke all on public.mudancas from public, anon, authenticated;

create or replace function public.marca_mudanca() returns trigger language plpgsql set search_path = public as $$
begin new.mudanca := pg_current_xact_id()::text::bigint; return new; end $$;

-- Uma linha por tabela e transacção, sem contador partilhado: duas Secretarias nunca esperam uma pela outra.
create or replace function public.regista_mudanca() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.mudancas (mudanca, tabela) values (pg_current_xact_id()::text::bigint, tg_table_name) on conflict do nothing;
  delete from public.mudancas where (mudanca, tabela) in (select mudanca, tabela from public.mudancas where quando < now() - interval '7 days' order by quando limit 5 for update skip locked);
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['estudantes','pagamentos','fechos','registos','cursos','emolumentos','estagios','leads','mensagens'] loop
    execute format('alter table public.%I add column if not exists mudanca bigint not null default 0', t);
    execute format('alter table public.%I add column if not exists resumo bigint generated always as ((''x'' || substr(md5(id), 1, 8))::bit(32)::bigint) stored', t);
    execute format('create index if not exists %I on public.%I (mudanca)', t || '_mudanca_idx', t);
    execute format('create or replace trigger zz_marca_mudanca before insert or update on public.%I for each row execute function public.marca_mudanca()', t);
  end loop;
  foreach t in array array['estudantes','pagamentos','fechos','registos','cursos','emolumentos','estagios','leads','mensagens','configuracoes','perfis','unidades'] loop
    execute format('create or replace trigger zz_regista_mudanca after insert or update or delete on public.%I for each statement execute function public.regista_mudanca()', t);
  end loop;
end $$;

-- Tabelas gravadas desde a marca. null = a marca é mais velha do que o registo guardado: conferir todas.
create or replace function public.tabelas_mudadas(p_marca bigint) returns text[]
language sql stable security definer set search_path = public as $$
  select case when p_marca < (select min(mudanca) from public.mudancas) then null
              else coalesce((select array_agg(distinct tabela) from public.mudancas where mudanca >= p_marca), '{}') end
  where (select public.meu_perfil()) is not null
$$;

create or replace function public.mudancas_desde(p_marca bigint default null)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  agora pg_snapshot := pg_current_snapshot();
  marca bigint := pg_snapshot_xmin(agora)::text::bigint;
  tecto bigint := pg_snapshot_xmax(agora)::text::bigint;
  mudou text[]; t text; r record; linhas jsonb; tabelas jsonb := '{}';
  -- O que cada pessoa vê nestas tabelas depende também do estudante, do perfil e da unidade.
  depende constant jsonb := '{"estudantes":["estudantes","perfis","unidades","configuracoes"],"pagamentos":["pagamentos","estudantes","perfis","unidades","configuracoes"],
    "fechos":["fechos","perfis","unidades","configuracoes"],"registos":["registos","estudantes","perfis","unidades","configuracoes"],"cursos":["cursos","perfis"],
    "emolumentos":["emolumentos","perfis"],"estagios":["estagios","perfis"],"leads":["leads","perfis"],"mensagens":["mensagens","perfis"]}';
begin
  if (select public.meu_perfil()) is null then raise exception 'Sessão sem perfil activo.' using errcode = '42501'; end if;
  -- Primeira leitura, ou marca de outra base (depois de repor uma cópia): o ecrã lê tudo e fica com esta marca.
  if p_marca is null or p_marca > tecto then return jsonb_build_object('marca', marca, 'hora', extract(epoch from now()), 'completo', true); end if;
  mudou := public.tabelas_mudadas(p_marca);
  for t in select jsonb_object_keys(depende) loop
    continue when mudou is not null and not (depende->t ?| mudou);
    execute format('select count(*) n, coalesce(sum(mudanca), 0) sm, coalesce(sum(resumo), 0) sr, count(*) filter (where mudanca >= $1 and mudanca < $2) novas from public.%I', t) into r using p_marca, tecto;
    linhas := '[]';
    if r.novas between 1 and 1000 then
      execute format('select jsonb_agg(jsonb_build_object(''id'', id, ''m'', mudanca, ''r'', resumo, ''c'', extract(epoch from criado_em), ''d'', dados) order by criado_em, id) from public.%I where mudanca >= $1 and mudanca < $2', t) into linhas using p_marca, tecto;
    end if;
    tabelas := tabelas || jsonb_build_object(t, jsonb_build_object('n', r.n, 'sm', r.sm, 'sr', r.sr, 'linhas', linhas, 'reler', r.novas > 1000));
  end loop;
  return jsonb_build_object('marca', marca, 'hora', extract(epoch from now()), 'completo', false, 'mudou', to_jsonb(mudou), 'tabelas', tabelas);
end $$;

-- Só quando o resumo não bate certo ou volta uma linha antiga: o que esta pessoa vê agora, sem os dados, pela ordem da leitura inteira. [id, mudanca]
create or replace function public.ids_visiveis(p_tabela text) returns jsonb language plpgsql stable set search_path = public as $$
declare r jsonb; begin
  if p_tabela <> all (array['estudantes','pagamentos','fechos','registos','cursos','emolumentos','estagios','leads','mensagens']) then raise exception 'Tabela desconhecida.' using errcode = '22023'; end if;
  execute format('select coalesce(jsonb_agg(jsonb_build_array(id, mudanca) order by criado_em, id), ''[]'') from public.%I', p_tabela) into r; return r;
end $$;

revoke all on function public.marca_mudanca(), public.regista_mudanca(), public.tabelas_mudadas(bigint), public.mudancas_desde(bigint), public.ids_visiveis(text) from public, anon, authenticated;
grant execute on function public.tabelas_mudadas(bigint), public.mudancas_desde(bigint), public.ids_visiveis(text) to authenticated;
