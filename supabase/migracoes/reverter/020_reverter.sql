-- Retira a 020. Só depois de o site publicado deixar de usar mudancas_desde. Não toca nos dados das fichas.
do $$ declare t text; begin
  foreach t in array array['estudantes','pagamentos','fechos','registos','cursos','emolumentos','estagios','leads','mensagens','configuracoes','perfis','unidades'] loop
    execute format('drop trigger if exists zz_regista_mudanca on public.%I', t); execute format('drop trigger if exists zz_marca_mudanca on public.%I', t);
    execute format('alter table public.%I drop column if exists mudanca, drop column if exists resumo', t);
  end loop; end $$;
drop function if exists public.mudancas_desde(bigint), public.ids_visiveis(text), public.tabelas_mudadas(bigint), public.marca_mudanca(), public.regista_mudanca();
drop table if exists public.mudancas;
