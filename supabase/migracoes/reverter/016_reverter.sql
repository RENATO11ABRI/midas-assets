-- Retira as regras da 016. Os nomes de curso já mudados ficam como estão; nomesAnteriores fica na linha do curso, sem efeito.
begin;
drop trigger if exists fecha_estagios on public.estagios;
drop trigger if exists guarda_data_pagamento on public.pagamentos;
drop trigger if exists guarda_estudante on public.estudantes;
drop trigger if exists guarda_unidades on public.configuracoes;
drop trigger if exists acerta_curso on public.registos;
drop trigger if exists guarda_curso on public.cursos;
drop function if exists public.fecha_estagios(), public.guarda_data_pagamento(), public.guarda_estudante(), public.guarda_unidades(), public.acerta_curso(), public.guarda_curso(),
  public.renomear_curso(text, text), public.uso_do_curso(text, text), public.curso_actual(text);
drop index if exists public.estudante_bi_unico;
drop function if exists public.bi_limpo(text);
commit;
