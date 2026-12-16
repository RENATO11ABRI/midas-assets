-- ============================================================================
-- Tabela da Reciclagem (lixo) — migração segura e isolada.
-- Pode ser corrida numa base de dados com dados reais: NÃO apaga nada.
-- Depois de existir, a app detecta-a automaticamente (ver supabase-data.js) e
-- a Reciclagem passa a ser partilhada entre dispositivos, em vez de viajar
-- dentro da configuração de cada navegador.
-- ============================================================================
create table if not exists public.lixo (
  id            text primary key,
  dados         jsonb not null,
  criado_por    uuid default auth.uid(),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.lixo enable row level security;
drop policy if exists p_lixo_read on public.lixo;
drop policy if exists p_lixo_write on public.lixo;
create policy p_lixo_read  on public.lixo for select using (auth.uid() is not null);
create policy p_lixo_write on public.lixo for all
  using (public.meu_perfil() in ('admin','directora','secretaria','coordenador'))
  with check (public.meu_perfil() in ('admin','directora','secretaria','coordenador'));
drop trigger if exists aud_lixo on public.lixo;
create trigger aud_lixo after insert or update or delete on public.lixo
  for each row execute function public.fn_auditoria();
