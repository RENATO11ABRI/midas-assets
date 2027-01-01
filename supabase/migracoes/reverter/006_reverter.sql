-- Reverte a 006: repõe as funções, políticas e permissões que estavam na base oficial a 1 Jan 2027 (002 a 005).
-- ESTADO: testado numa réplica (aplicar, reverter, aplicar). Nunca corrido na base oficial.
-- Antes: reverter a 009, a 008 e a 007, por esta ordem. Se alguma ainda estiver aplicada, isto pára sem mudar nada.
-- Não apaga dados nem colunas (perfis.estudante_id e perfis.trocar_senha ficam, sem uso).
-- As contas de Estudante e de Coordenador de Estágios não existiam antes: ficam desactivadas, com o perfil «delegado».
-- O perfil de cada uma fica guardado em auditoria.
begin;
do $$ begin
  if to_regprocedure('public.guarda_fecho()') is not null or to_regprocedure('public.fn_guarda_preco()') is not null or to_regprocedure('public.registar_impressao(text)') is not null then
    raise exception 'Reverta primeiro a 009, a 008 e a 007.'; end if;
end $$;

-- 1) Políticas
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('perfis','configuracoes','contadores','cursos','emolumentos','estudantes','pagamentos','fechos','estagios','leads','mensagens','lixo','auditoria','registos')
  loop execute format('drop policy %I on public.%I', r.policyname, r.tablename); end loop;
end $$;
create policy p_aud_read on public.auditoria for select to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text])));
create policy p_cfg_read on public.configuracoes for select to public using ((meu_perfil() IS NOT NULL));
create policy p_cfg_write on public.configuracoes for all to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text]))) with check ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text])));
create policy p_cont_sel on public.contadores for select to public using ((meu_perfil() IS NOT NULL));
create policy p_cursos_read on public.cursos for select to public using ((meu_perfil() IS NOT NULL));
create policy p_cursos_write on public.cursos for all to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'coordenador'::text]))) with check ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'coordenador'::text])));
create policy p_emol_read on public.emolumentos for select to public using ((meu_perfil() IS NOT NULL));
create policy p_emol_write on public.emolumentos for all to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text]))) with check ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text])));
create policy p_estagios_read on public.estagios for select to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'financeiro'::text, 'coordenador'::text])));
create policy p_estagios_write on public.estagios for all to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'coordenador'::text]))) with check ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'coordenador'::text])));
create policy p_est_del on public.estudantes for delete to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text])));
create policy p_est_ins on public.estudantes for insert to public with check (((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text])) AND da_minha_unidade((dados ->> 'unidade'::text))));
create policy p_est_read on public.estudantes for select to public using (((meu_perfil() = 'coordenador'::text) OR da_minha_unidade((dados ->> 'unidade'::text))));
create policy p_est_upd on public.estudantes for update to public using (((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text])) AND da_minha_unidade((dados ->> 'unidade'::text)))) with check (((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text])) AND da_minha_unidade((dados ->> 'unidade'::text))));
create policy p_fechos_read on public.fechos for select to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'financeiro'::text])));
create policy p_fechos_write on public.fechos for all to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'financeiro'::text]))) with check ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'financeiro'::text])));
create policy p_leads_read on public.leads for select to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'financeiro'::text, 'coordenador'::text])));
create policy p_leads_write on public.leads for all to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'coordenador'::text]))) with check ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'coordenador'::text])));
create policy p_lixo_read on public.lixo for select to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text])));
create policy p_lixo_write on public.lixo for all to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text]))) with check ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text])));
create policy p_msg_read on public.mensagens for select to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'financeiro'::text, 'coordenador'::text])));
create policy p_msg_write on public.mensagens for all to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'coordenador'::text]))) with check ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'coordenador'::text])));
create policy p_pag_del on public.pagamentos for delete to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text])));
create policy p_pag_ins on public.pagamentos for insert to public with check (da_minha_unidade((dados ->> 'unidade'::text)));
create policy p_pag_read on public.pagamentos for select to public using (da_minha_unidade((dados ->> 'unidade'::text)));
create policy p_pag_upd on public.pagamentos for update to public using (da_minha_unidade((dados ->> 'unidade'::text))) with check (da_minha_unidade((dados ->> 'unidade'::text)));
create policy p_perfis_admin on public.perfis for all to public using (e_admin()) with check (e_admin());
create policy p_perfis_self on public.perfis for select to public using (((id = auth.uid()) OR e_admin()));
create policy p_registos_read on public.registos for select to public using ((meu_perfil() = ANY (ARRAY['admin'::text, 'directora'::text, 'secretaria'::text, 'financeiro'::text, 'coordenador'::text, 'professor'::text, 'delegado'::text])));
create policy p_registos_write on public.registos for all to public using (pode_escrever_registo((dados ->> 'tipo'::text), dados)) with check (pode_escrever_registo((dados ->> 'tipo'::text), dados));

-- 2) Dinheiro
drop trigger if exists valida_pagamento on public.pagamentos;
drop function if exists public.valida_pagamento();
drop index if exists public.idx_pag_mensalidade_unica;
drop index if exists public.idx_pag_operacao_unica;
drop function if exists public.fundir_estudante(text, jsonb);

-- 3) Portal
drop function if exists public.portal_dados();
drop function if exists public.portal_senha_trocada();

-- 4) Funções tal como estavam
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.perfis (id, nome, perfil, ativo)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email), 'secretaria', false)
  on conflict (id) do nothing;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.minha_unidade()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select unidade from public.perfis where id = auth.uid() and ativo
$function$
;
CREATE OR REPLACE FUNCTION public.lista_turma()
 RETURNS TABLE(id text, matricula text, nome text, curso text, periodo text, unidade text, modulo text, turma text, estado text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select e.id, e.dados->>'matricula', e.dados->>'nome', e.dados->>'curso', e.dados->>'periodo',
         e.dados->>'unidade', e.dados->>'modulo', e.dados->>'turma', coalesce(e.dados->>'estado','ativo')
  from public.estudantes e
  where public.meu_perfil() in ('admin','directora','coordenador','professor','delegado')
     or (public.meu_perfil() = 'secretaria' and e.dados->>'unidade' = public.minha_unidade())
$function$
;
CREATE OR REPLACE FUNCTION public.pode_escrever_registo(p_tipo text, p_dados jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when public.meu_perfil() in ('admin','directora') then true
    when p_tipo = 'presenca' and p_dados->>'contexto' = 'estagio' then public.meu_perfil() = 'coordenador'
    when p_tipo = 'presenca' then public.meu_perfil() = 'delegado'
    when p_tipo = 'pratica'   then public.meu_perfil() = 'coordenador'
    when p_tipo = 'nota'      then public.meu_perfil() = 'professor' and coalesce((p_dados->>'publicada')::boolean, false) = false
    when p_tipo = 'documento' then public.meu_perfil() = 'secretaria'
    else false
  end;
$function$
;
drop function if exists public.e_equipa();
drop function if exists public.e_direccao();

-- 5) Perfis
insert into public.auditoria (tabela, registo_id, accao, dados) select 'perfis', id::text, 'REVERSAO_006', to_jsonb(p) from public.perfis p where perfil in ('estudante','coordenador_estagios');
update public.perfis set ativo = false, perfil = 'delegado' where perfil in ('estudante','coordenador_estagios');
alter table public.perfis drop constraint if exists perfis_perfil_check;
alter table public.perfis add constraint perfis_perfil_check check (perfil in ('admin','directora','secretaria','financeiro','coordenador','professor','delegado'));
drop index if exists public.perfis_estudante_unico;

-- 6) Quem pode chamar funções
grant execute on function public.meu_perfil(), public.e_admin() to public, anon, authenticated;
grant execute on function public.da_minha_unidade(text), public.minha_unidade(), public.pode_escrever_registo(text, jsonb) to anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.lista_turma() from public, anon;
grant execute on function public.lista_turma(), public.proximo_contador(text), public.get_proximo_numero_recibo() to authenticated;
commit;
