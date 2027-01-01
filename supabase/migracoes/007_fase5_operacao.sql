-- 007 — Operação (Fase 5): comprovativos em ficheiro, reimpressão numerada,
-- transferências entre unidades, resumo semanal e activação do estudante.
-- ESTADO: POR APLICAR na base oficial. Aplicada e testada só na base de testes local.
-- Cria objectos novos e refaz portal_senha_trocada (passa a exigir o BI confirmado). Não altera políticas existentes. Aplica-se depois da
-- alteração de perfis e portal (usa perfis.estudante_id e perfis.trocar_senha).

-- 1) COMPROVATIVOS -----------------------------------------------------------
-- Pasta privada. Caminho: <id do pagamento>/<ficheiro>. Quem vê o pagamento vê o comprovativo:
-- a consulta a pagamentos corre com as permissões de quem pede.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovativos', 'comprovativos', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists comprovativos_ler on storage.objects;
create policy comprovativos_ler on storage.objects for select to authenticated
  using (bucket_id = 'comprovativos' and exists (select 1 from public.pagamentos p where p.id = (storage.foldername(name))[1]));
drop policy if exists comprovativos_juntar on storage.objects;
create policy comprovativos_juntar on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovativos' and public.meu_perfil() in ('admin','directora','secretaria','financeiro')
    and exists (select 1 from public.pagamentos p where p.id = (storage.foldername(name))[1]));
-- Sem políticas de alteração nem de eliminação: um comprovativo junto não se troca nem se apaga.

-- 2) IMPRESSÕES ----------------------------------------------------------------
create table if not exists public.impressoes (
  id bigint generated always as identity primary key,
  pagamento_id text not null,
  documento text not null check (documento in ('talao','recibo','anulado')),
  numero int not null,
  quem uuid default auth.uid(),
  quem_nome text not null default '',
  quando timestamptz not null default now(),
  unique (pagamento_id, documento, numero)
);
alter table public.impressoes enable row level security;
revoke all on public.impressoes from anon, authenticated;
grant select on public.impressoes to authenticated;
drop policy if exists p_imp_ler on public.impressoes;
create policy p_imp_ler on public.impressoes for select to authenticated
  using (exists (select 1 from public.pagamentos p where p.id = pagamento_id));

-- Conta a impressão e devolve o número: 1 = original, 2 = reimpressão n.º 1, e assim por diante.
create or replace function public.registar_impressao(p_pagamento text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb; v_doc text; v_n int; v_nome text;
begin
  if coalesce(public.meu_perfil(), '') not in ('admin','directora','secretaria','financeiro') then
    raise exception 'Sem permissão para imprimir recibos.' using errcode = '42501';
  end if;
  select dados into v from public.pagamentos where id = p_pagamento for update; -- uma impressão de cada vez
  if v is null or not public.da_minha_unidade(v->>'unidade') then
    raise exception 'Pagamento não encontrado.' using errcode = '42501';
  end if;
  v_doc := case when coalesce((v->>'anulado')::boolean, false) then 'anulado'
                when coalesce((v->>'confirmado')::boolean, true) then 'recibo' else 'talao' end;
  select nome into v_nome from public.perfis where id = auth.uid();
  select coalesce(max(numero), 0) + 1 into v_n from public.impressoes where pagamento_id = p_pagamento and documento = v_doc;
  insert into public.impressoes (pagamento_id, documento, numero, quem_nome) values (p_pagamento, v_doc, v_n, coalesce(v_nome, ''));
  return jsonb_build_object('documento', v_doc, 'numero', v_n, 'quem', coalesce(v_nome, ''), 'quando', now());
end $$;
revoke all on function public.registar_impressao(text) from public, anon;
grant execute on function public.registar_impressao(text) to authenticated;

-- 3) TRANSFERÊNCIAS ENTRE UNIDADES ---------------------------------------------
-- A Secretaria de origem pede; a de destino aceita ou recusa. A Direcção pode fazer as duas coisas.
-- Os pagamentos antigos ficam na unidade onde o dinheiro entrou.
create table if not exists public.transferencias (
  id bigint generated always as identity primary key,
  estudante_id text not null references public.estudantes(id) on delete cascade,
  matricula text, nome text, curso text, turma_origem text,
  origem text not null, destino text not null check (destino <> origem),
  motivo text not null check (length(trim(motivo)) >= 5),
  estado text not null default 'Pedida' check (estado in ('Pedida','Aceite','Recusada')),
  pedida_por text not null default '', pedida_em timestamptz not null default now(),
  decidida_por text, decidida_em timestamptz, nota text
);
create unique index if not exists transferencias_uma_pedida on public.transferencias (estudante_id) where estado = 'Pedida';
alter table public.transferencias enable row level security;
revoke all on public.transferencias from anon, authenticated;
grant select on public.transferencias to authenticated;
drop policy if exists p_transf_ler on public.transferencias;
create policy p_transf_ler on public.transferencias for select to authenticated
  using (public.meu_perfil() in ('admin','directora') or (public.meu_perfil() = 'secretaria' and public.minha_unidade() in (origem, destino)));

create or replace function public.pedir_transferencia(p_estudante text, p_destino text, p_motivo text)
returns bigint language plpgsql security definer set search_path = public as $$
declare e jsonb; v_id bigint; v_nome text;
begin
  select dados into e from public.estudantes where id = p_estudante;
  if e is null or coalesce(public.meu_perfil(), '') not in ('admin','directora','secretaria') or not public.da_minha_unidade(e->>'unidade') then
    raise exception 'Estudante não encontrado na sua unidade.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.configuracoes where id = 1 and dados->'unidades' ? p_destino) then
    raise exception 'Unidade de destino desconhecida.' using errcode = '22023';
  end if;
  if p_destino = e->>'unidade' then raise exception 'O estudante já está nessa unidade.' using errcode = '22023'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escreva o motivo da transferência.' using errcode = '22023'; end if;
  select nome into v_nome from public.perfis where id = auth.uid();
  insert into public.transferencias (estudante_id, matricula, nome, curso, turma_origem, origem, destino, motivo, pedida_por)
  values (p_estudante, e->>'matricula', e->>'nome', e->>'curso', e->>'turma', e->>'unidade', p_destino, trim(p_motivo), coalesce(v_nome, ''))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Este estudante já tem uma transferência por decidir.' using errcode = '23505';
end $$;

create or replace function public.decidir_transferencia(p_id bigint, p_aceitar boolean, p_nota text default '')
returns void language plpgsql security definer set search_path = public as $$
declare t public.transferencias; v_nome text;
begin
  select * into t from public.transferencias where id = p_id for update;
  if t.id is null or not (coalesce(public.meu_perfil(), '') in ('admin','directora')
      or (public.meu_perfil() = 'secretaria' and public.minha_unidade() = t.destino)) then
    raise exception 'Só a unidade de destino ou a Direcção decidem esta transferência.' using errcode = '42501';
  end if;
  if t.estado <> 'Pedida' then raise exception 'Esta transferência já foi decidida.' using errcode = '22023'; end if;
  if not p_aceitar and length(trim(coalesce(p_nota, ''))) < 5 then raise exception 'Escreva o motivo da recusa.' using errcode = '22023'; end if;
  select nome into v_nome from public.perfis where id = auth.uid();
  if p_aceitar then
    update public.estudantes set atualizado_em = now(),
      dados = dados || jsonb_build_object('unidade', t.destino, 'turma', '', 'delegado', false, 'transferidoDe', t.origem, 'transferidoEm', to_char(now() at time zone 'Africa/Luanda', 'YYYY-MM-DD'))
      where id = t.estudante_id and dados->>'unidade' = t.origem;
    if not found then raise exception 'O estudante já não está na unidade de origem.' using errcode = '22023'; end if;
  end if;
  update public.transferencias set estado = case when p_aceitar then 'Aceite' else 'Recusada' end,
    decidida_por = coalesce(v_nome, ''), decidida_em = now(), nota = trim(coalesce(p_nota, '')) where id = p_id;
end $$;
revoke all on function public.pedir_transferencia(text, text, text) from public, anon;
revoke all on function public.decidir_transferencia(bigint, boolean, text) from public, anon;
grant execute on function public.pedir_transferencia(text, text, text), public.decidir_transferencia(bigint, boolean, text) to authenticated;

-- Um estudante transferido traz a conta atrás: a Secretaria de destino lê (não altera) os pagamentos
-- feitos na unidade antiga. Sem isto, o sistema mostrava-lhe uma dívida que não existe.
-- A lista de estudantes da unidade calcula-se uma vez por consulta (e não por linha), e passa pelas
-- permissões da própria tabela de estudantes.
drop policy if exists p_pag_read_transferido on public.pagamentos;
create policy p_pag_read_transferido on public.pagamentos for select to authenticated
  using ((select public.meu_perfil()) = 'secretaria' and dados->>'estudanteId' in (
    select e.id from public.estudantes e where e.dados->>'unidade' = (select public.minha_unidade())));

-- 4) RESUMO SEMANAL ---------------------------------------------------------------
-- Um por semana, guardado como ficou. Só a Direcção cria e lê; ninguém altera.
create table if not exists public.resumos_semanais (
  semana date primary key check (extract(isodow from semana) = 1),
  dados jsonb not null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
alter table public.resumos_semanais enable row level security;
revoke all on public.resumos_semanais from anon, authenticated;
grant select, insert on public.resumos_semanais to authenticated;
drop policy if exists p_res_ler on public.resumos_semanais;
create policy p_res_ler on public.resumos_semanais for select to authenticated using (public.meu_perfil() in ('admin','directora'));
drop policy if exists p_res_criar on public.resumos_semanais;
create policy p_res_criar on public.resumos_semanais for insert to authenticated with check (public.meu_perfil() in ('admin','directora'));

-- 5) PRIMEIRA ENTRADA DO ESTUDANTE: confirma o BI ------------------------------------
alter table public.perfis add column if not exists bi_confirmado_em timestamptz;
create or replace function public.portal_activar(p_bi text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_bi text; v_dado text := upper(regexp_replace(coalesce(p_bi, ''), '[^0-9A-Za-z]', '', 'g'));
begin
  select upper(regexp_replace(coalesce(e.dados->>'bi', ''), '[^0-9A-Za-z]', '', 'g')) into v_bi
    from public.perfis p join public.estudantes e on e.id = p.estudante_id
    where p.id = auth.uid() and p.ativo and p.perfil = 'estudante';
  if v_bi is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  if v_bi = '' or v_bi <> v_dado then return false; end if;
  update public.perfis set bi_confirmado_em = now() where id = auth.uid();
  return true;
end $$;
-- Sem o BI confirmado há menos de 30 minutos, a conta não fica activada, mesmo por chamada directa.
create or replace function public.portal_senha_trocada()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.perfis set trocar_senha = false, bi_confirmado_em = null
    where id = auth.uid() and perfil = 'estudante' and ativo and bi_confirmado_em > now() - interval '30 minutes';
  if not found then raise exception 'Confirme primeiro o número do BI.' using errcode = '42501'; end if;
end $$;
revoke all on function public.portal_activar(text) from public, anon;
grant execute on function public.portal_activar(text) to authenticated;
