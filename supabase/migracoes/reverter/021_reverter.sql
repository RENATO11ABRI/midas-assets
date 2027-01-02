-- Reverte a 021. Os campos «parcial» e as autorizações já gravados ficam como estão.
begin;
drop trigger if exists x_integral on public.pagamentos;
drop trigger if exists guarda_autorizacao_parcial on public.registos;
drop trigger if exists guarda_autorizacao_parcial_mudar on public.registos;
drop trigger if exists guarda_autorizacao_parcial_apagar on public.registos;
drop function if exists public.confere_integral();
drop function if exists public.guarda_autorizacao_parcial();
drop function if exists public.falta_no_pagamento(jsonb, jsonb);
drop function if exists public.erro_mensalidade(jsonb, jsonb);
drop function if exists public.erro_forma_pagamento(jsonb);
drop index if exists public.pagamentos_autorizacao_idx;
commit;
