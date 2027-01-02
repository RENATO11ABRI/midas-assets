-- ============================================================================
-- 013 — A Secretaria só cria, altera e apaga turmas e horários da sua unidade (MIDAS-SEG-011)
-- ESTADO: APLICADA na base oficial a 1 Jan 2027, 17h27, já com a v57 publicada. Corre depois da 006; não depende da 010 à 012.
--
-- Até aqui a Secretaria podia gravar a turma de outra unidade. Como não vê os estudantes de lá, gravar apagava-os da lista.
-- Só restringe a escrita da Secretaria. Direcção e coordenação ficam como estavam, e todos continuam a ler.
-- As disciplinas não têm unidade (são do curso, iguais em todas), por isso continuam como estavam.
-- Não altera dados nem funções existentes. Reverter: reverter/013_reverter.sql
-- ============================================================================
begin;
-- O horário guarda o nome da turma. A função lê a turma sem passar outra vez pelas regras da mesma tabela.
create or replace function public.registo_da_minha_unidade(p_dados jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when coalesce(p_dados->>'tipo', '') not in ('turma', 'horario') or public.meu_perfil() is distinct from 'secretaria' then true
    when p_dados->>'tipo' = 'turma' then coalesce(p_dados->>'unidade' = public.minha_unidade(), false)
    else exists (select 1 from public.registos t where t.dados->>'tipo' = 'turma' and t.dados->>'nome' = p_dados->>'turma' and t.dados->>'unidade' = public.minha_unidade())
  end
$$;
revoke all on function public.registo_da_minha_unidade(jsonb) from public, anon;
grant execute on function public.registo_da_minha_unidade(jsonb) to authenticated;
-- Uma aula cuja turma já foi apagada não pertence a ninguém: a Secretaria pode limpá-la, mas não a pode alterar.
create or replace function public.horario_sem_turma(p_dados jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(p_dados->>'tipo', '') = 'horario' and not exists (select 1 from public.registos t where t.dados->>'tipo' = 'turma' and t.dados->>'nome' = p_dados->>'turma')
$$;
revoke all on function public.horario_sem_turma(jsonb) from public, anon;
grant execute on function public.horario_sem_turma(jsonb) to authenticated;
drop policy if exists p_registos_turma_ins on public.registos;
drop policy if exists p_registos_turma_upd on public.registos;
drop policy if exists p_registos_turma_del on public.registos;
create policy p_registos_turma_ins on public.registos as restrictive for insert to authenticated with check (public.registo_da_minha_unidade(dados));
create policy p_registos_turma_upd on public.registos as restrictive for update to authenticated using (public.registo_da_minha_unidade(dados)) with check (public.registo_da_minha_unidade(dados));
create policy p_registos_turma_del on public.registos as restrictive for delete to authenticated using (public.registo_da_minha_unidade(dados) or public.horario_sem_turma(dados));
commit;
