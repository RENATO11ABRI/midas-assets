-- Volta à lista_turma da 006.
create or replace function public.lista_turma()
returns table (id text, matricula text, nome text, curso text, periodo text, unidade text, modulo text, turma text, estado text)
language sql stable security definer set search_path = public as $$
  select e.id, e.dados->>'matricula', e.dados->>'nome', e.dados->>'curso', e.dados->>'periodo',
         e.dados->>'unidade', e.dados->>'modulo', e.dados->>'turma', coalesce(e.dados->>'estado','ativo')
  from public.estudantes e
  where public.meu_perfil() in ('admin','directora','coordenador','coordenador_estagios','professor','delegado')
     or (public.meu_perfil() = 'secretaria' and e.dados->>'unidade' = public.minha_unidade())
$$;
