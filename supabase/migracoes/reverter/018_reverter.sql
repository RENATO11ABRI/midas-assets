-- Retira as regras da 018. Não há dados a desfazer.
begin;
drop trigger if exists x_confere_preco on public.pagamentos;
drop trigger if exists x_confere_colocacao on public.registos;
drop function if exists public.confere_preco(), public.confere_colocacao(), public.erro_valor_artigo(jsonb, jsonb), public.motivos_colocacao(jsonb, text), public.aa_primeiro_pagamento(text, text),
  public.aa_preco_artigo(text, jsonb, text, text), public.aa_regra_artigo(text, jsonb, text, text, timestamptz, boolean), public.aa_contexto(jsonb), public.aa_linhas(jsonb), public.aa_kz(double precision),
  public.aa_instante(text), public.aa_tipo_linha(text), public.aa_artigo(text);
drop index if exists public.pagamentos_estudante_idx;
commit;
