begin;
drop policy if exists p_registos_turma_ins on public.registos;
drop policy if exists p_registos_turma_upd on public.registos;
drop policy if exists p_registos_turma_del on public.registos;
drop function if exists public.registo_da_minha_unidade(jsonb);
drop function if exists public.horario_sem_turma(jsonb);
commit;
