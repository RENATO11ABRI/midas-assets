-- 004 — Lista de turma sem dados pessoais nem financeiros, e função antiga de recibos.
-- ESTADO: APLICADO a 1 Jan 2027.

-- 1) Professores e delegados não lêem a tabela de estudantes (tem BI, telefone e
-- valores). Para lançar notas e presenças recebem só isto: número, nome, curso,
-- período, unidade, módulo, turma e estado. Sem telefone, sem BI, sem dinheiro.
create or replace function public.lista_turma()
returns table (id text, matricula text, nome text, curso text, periodo text, unidade text, modulo text, turma text, estado text)
language sql stable security definer set search_path = public as $$
  select e.id, e.dados->>'matricula', e.dados->>'nome', e.dados->>'curso', e.dados->>'periodo',
         e.dados->>'unidade', e.dados->>'modulo', e.dados->>'turma', coalesce(e.dados->>'estado','ativo')
  from public.estudantes e
  where public.meu_perfil() in ('admin','directora','coordenador','professor','delegado')
     or (public.meu_perfil() = 'secretaria' and e.dados->>'unidade' = public.minha_unidade())
$$;
revoke all on function public.lista_turma() from public, anon;
grant execute on function public.lista_turma() to authenticated;

-- 2) Função antiga de recibos: lia colunas que já não existem e dava erro.
-- Passa a usar o mesmo contador único do sistema (uma só numeração de recibos),
-- com as mesmas regras de quem pode gerar números.
create or replace function public.get_proximo_numero_recibo()
returns text language sql security invoker set search_path = public as $$
  select public.proximo_contador('recibo')::text
$$;
revoke all on function public.get_proximo_numero_recibo() from public, anon;
grant execute on function public.get_proximo_numero_recibo() to authenticated;
