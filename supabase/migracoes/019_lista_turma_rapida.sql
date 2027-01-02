-- 019 — lista_turma lê o perfil uma vez por pedido, e não uma vez por estudante. Devolve exactamente o mesmo.
-- ESTADO: APLICADA na base oficial a 2 Jan 2027 (015 e 016 cerca das 10h25; 017 a 019 às 10h51 e 10h52), com autorização do Director às 10h20.
-- Com 9.500 estudantes: de 274 ms para 17 ms em cada página (10.929 blocos lidos para 1.337). Reverter: reverter/019_reverter.sql.
create or replace function public.lista_turma()
returns table (id text, matricula text, nome text, curso text, periodo text, unidade text, modulo text, turma text, estado text)
language sql stable security definer set search_path = public as $$
  select e.id, e.dados->>'matricula', e.dados->>'nome', e.dados->>'curso', e.dados->>'periodo',
         e.dados->>'unidade', e.dados->>'modulo', e.dados->>'turma', coalesce(e.dados->>'estado','ativo')
  from public.estudantes e
  where (select public.meu_perfil()) in ('admin','directora','coordenador','coordenador_estagios','professor','delegado')
     or ((select public.meu_perfil()) = 'secretaria' and e.dados->>'unidade' = (select public.minha_unidade()))
$$;
