-- ============================================================================
-- academico.sql — Módulos novos do Centro de Formação
-- (hospitais, colocações, escalas, presenças, aulas práticas, notas,
--  documentos, avisos, excepções, calendário de provas)
--
-- ESTADO: POR APLICAR. Ainda não foi corrido nem testado na base de dados.
-- Enquanto não for aplicado, a aplicação guarda estes registos só no navegador.
--
-- Uma só tabela, `registos`; o tipo de cada registo está em dados->>'tipo'.
-- Quem pode escrever depende do tipo e do perfil
-- (ver docs/decisoes-estagios-portal.md).
-- ============================================================================

create table if not exists public.registos (
  id text primary key,
  dados jsonb not null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists registos_tipo_idx on public.registos ((dados->>'tipo'));
create index if not exists registos_estudante_idx on public.registos ((dados->>'estudanteId'));

alter table public.registos enable row level security;

-- Que perfis podem escrever cada tipo de registo.
create or replace function public.pode_escrever_registo(p_tipo text, p_dados jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.meu_perfil() in ('admin','directora') then true
    when p_tipo = 'presenca' and p_dados->>'contexto' = 'estagio' then public.meu_perfil() = 'coordenador'
    when p_tipo = 'presenca' then public.meu_perfil() = 'delegado'
    when p_tipo = 'pratica'   then public.meu_perfil() = 'coordenador'
    when p_tipo = 'nota'      then public.meu_perfil() = 'professor' and coalesce((p_dados->>'publicada')::boolean, false) = false
    when p_tipo = 'documento' then public.meu_perfil() = 'secretaria'
    else false  -- hospital, colocacao, escala, aviso, excepcao, provas: só a Direcção
  end;
$$;

drop policy if exists p_registos_read on public.registos;
drop policy if exists p_registos_write on public.registos;
-- Leitura: só contas da equipa com sessão. Os estudantes NÃO têm conta aqui:
-- o Portal do Estudante lê através de uma função própria, que devolve só os
-- dados do próprio estudante.
create policy p_registos_read on public.registos for select
  using (public.meu_perfil() in ('admin','directora','secretaria','financeiro','coordenador','professor','delegado'));
create policy p_registos_write on public.registos for all
  using (public.pode_escrever_registo(dados->>'tipo', dados))
  with check (public.pode_escrever_registo(dados->>'tipo', dados));

drop trigger if exists aud_registos on public.registos;
create trigger aud_registos after insert or update or delete on public.registos
  for each row execute function public.fn_auditoria();

-- ----------------------------------------------------------------------------
-- A FAZER antes de dar contas a professores, delegados e estudantes
-- (hoje qualquer conta com sessão lê todos os estudantes e pagamentos):
--   1. Restringir a leitura de `pagamentos` a admin, directora, secretaria e
--      financeiro; professores e delegados não vêem valores nem telefones.
--   2. Restringir a Secretaria à sua unidade.
--   3. Confirmação de pagamentos só por admin e directora.
--   4. Função `portal` (entrada do estudante com número + senha).
-- ----------------------------------------------------------------------------
