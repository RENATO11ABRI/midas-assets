-- 002 — Segurança (P0): funções internas, contas desactivadas, perfis novos,
-- isolamento por perfil e por unidade, confirmação de pagamentos, auditoria.
-- ESTADO: APLICADO a 1 Jan 2027.
-- Na data em que foi escrito só existe uma conta (admin), por isso apertar as
-- permissões não corta o acesso a ninguém.

-- 1) FUNÇÕES INTERNAS -------------------------------------------------------
-- Funções de gatilho: ninguém as chama directamente.
revoke all on function public.fn_auditoria() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_atualizado_em() from public, anon, authenticated;
alter function public.set_atualizado_em() set search_path = public;
-- Função antiga e partida (lê colunas que já não existem): fica sem acesso.
revoke all on function public.get_proximo_numero_recibo() from public, anon, authenticated;
alter function public.get_proximo_numero_recibo() set search_path = public;

-- 2) PERFIS: unidade, perfis novos, contas desactivadas -----------------------
alter table public.perfis add column if not exists unidade text;
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid = 'public.perfis'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%perfil%' loop
    execute format('alter table public.perfis drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.perfis add constraint perfis_perfil_check
  check (perfil in ('admin','directora','secretaria','financeiro','coordenador','professor','delegado'));

-- Uma conta desactivada (ativo = false) deixa de ter perfil: perde todo o acesso.
create or replace function public.meu_perfil()
returns text language sql stable security definer set search_path = public as $$
  select perfil from public.perfis where id = auth.uid() and ativo
$$;
create or replace function public.e_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select perfil = 'admin' from public.perfis where id = auth.uid() and ativo), false)
$$;
create or replace function public.minha_unidade()
returns text language sql stable security definer set search_path = public as $$
  select unidade from public.perfis where id = auth.uid() and ativo
$$;
-- A Secretaria só toca nos registos da sua unidade; a Direcção e o Financeiro em todos.
create or replace function public.da_minha_unidade(p_unidade text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.meu_perfil() in ('admin','directora','financeiro') then true
    when public.meu_perfil() = 'secretaria' then public.minha_unidade() is not null and p_unidade = public.minha_unidade()
    else false end
$$;
revoke all on function public.minha_unidade() from public;
revoke all on function public.da_minha_unidade(text) from public;
grant execute on function public.meu_perfil(), public.e_admin(), public.minha_unidade(), public.da_minha_unidade(text) to anon, authenticated;
-- Nota: meu_perfil/e_admin/minha_unidade ficam executáveis sem sessão porque as
-- políticas de acesso as chamam; só devolvem dados da própria sessão (vazio sem sessão).

-- Números de matrícula e de recibo: só com sessão e só quem regista.
create or replace function public.proximo_contador(p_tipo text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  if public.meu_perfil() is null or public.meu_perfil() not in ('admin','directora','secretaria','financeiro') then
    raise exception 'Sem permissão para gerar números.' using errcode = '42501';
  end if;
  if p_tipo not in ('matricula','recibo') then
    raise exception 'Contador desconhecido.' using errcode = '22023';
  end if;
  insert into public.contadores(tipo, valor) values (p_tipo, 1)
  on conflict (tipo) do update set valor = public.contadores.valor + 1
  returning valor into v;
  return v;
end $$;
revoke all on function public.proximo_contador(text) from public, anon;
grant execute on function public.proximo_contador(text) to authenticated;

-- 3) POLÍTICAS DE ACESSO -----------------------------------------------------
-- Estudantes: Direcção, Financeiro e Coordenador lêem todos; Secretaria só a sua unidade.
drop policy if exists p_est_read on public.estudantes;
drop policy if exists p_est_write on public.estudantes;
drop policy if exists p_est_ins on public.estudantes;
drop policy if exists p_est_upd on public.estudantes;
drop policy if exists p_est_del on public.estudantes;
create policy p_est_read on public.estudantes for select
  using (public.meu_perfil() = 'coordenador' or public.da_minha_unidade(dados->>'unidade'));
create policy p_est_ins on public.estudantes for insert
  with check (public.meu_perfil() in ('admin','directora','secretaria') and public.da_minha_unidade(dados->>'unidade'));
create policy p_est_upd on public.estudantes for update
  using (public.meu_perfil() in ('admin','directora','secretaria') and public.da_minha_unidade(dados->>'unidade'))
  with check (public.meu_perfil() in ('admin','directora','secretaria') and public.da_minha_unidade(dados->>'unidade'));
-- A Secretaria não apaga: anula com motivo. Só a Direcção apaga.
create policy p_est_del on public.estudantes for delete using (public.meu_perfil() in ('admin','directora'));

-- Pagamentos: professores, delegados e coordenadores não vêem dinheiro.
drop policy if exists p_pag_read on public.pagamentos;
drop policy if exists p_pag_write on public.pagamentos;
drop policy if exists p_pag_ins on public.pagamentos;
drop policy if exists p_pag_upd on public.pagamentos;
drop policy if exists p_pag_del on public.pagamentos;
create policy p_pag_read on public.pagamentos for select using (public.da_minha_unidade(dados->>'unidade'));
create policy p_pag_ins on public.pagamentos for insert with check (public.da_minha_unidade(dados->>'unidade'));
create policy p_pag_upd on public.pagamentos for update
  using (public.da_minha_unidade(dados->>'unidade')) with check (public.da_minha_unidade(dados->>'unidade'));
create policy p_pag_del on public.pagamentos for delete using (public.meu_perfil() in ('admin','directora'));

-- Fechos de caixa e reciclagem: só quem mexe em dinheiro.
drop policy if exists p_fechos_read on public.fechos;
create policy p_fechos_read on public.fechos for select
  using (public.meu_perfil() in ('admin','directora','secretaria','financeiro'));
drop policy if exists p_lixo_read on public.lixo;
drop policy if exists p_lixo_write on public.lixo;
create policy p_lixo_read on public.lixo for select using (public.meu_perfil() in ('admin','directora','secretaria'));
create policy p_lixo_write on public.lixo for all
  using (public.meu_perfil() in ('admin','directora','secretaria'))
  with check (public.meu_perfil() in ('admin','directora','secretaria'));

-- Leads, mensagens e estágios antigos: equipa administrativa.
drop policy if exists p_leads_read on public.leads;
create policy p_leads_read on public.leads for select
  using (public.meu_perfil() in ('admin','directora','secretaria','financeiro','coordenador'));
drop policy if exists p_msg_read on public.mensagens;
create policy p_msg_read on public.mensagens for select
  using (public.meu_perfil() in ('admin','directora','secretaria','financeiro','coordenador'));
drop policy if exists p_estagios_read on public.estagios;
create policy p_estagios_read on public.estagios for select
  using (public.meu_perfil() in ('admin','directora','secretaria','financeiro','coordenador'));

-- Cursos, emolumentos, configurações e contadores: qualquer conta ACTIVA da equipa.
drop policy if exists p_cursos_read on public.cursos;
create policy p_cursos_read on public.cursos for select using (public.meu_perfil() is not null);
drop policy if exists p_emol_read on public.emolumentos;
create policy p_emol_read on public.emolumentos for select using (public.meu_perfil() is not null);
drop policy if exists p_cfg_read on public.configuracoes;
create policy p_cfg_read on public.configuracoes for select using (public.meu_perfil() is not null);
drop policy if exists p_cont_sel on public.contadores;
create policy p_cont_sel on public.contadores for select using (public.meu_perfil() is not null);

-- 4) CONFIRMAÇÃO DE PAGAMENTOS: só o Director e a Directora Administrativa ------
-- Com a confirmação obrigatória ligada (Regras e preços), quem não é da Direcção
-- não consegue gravar um pagamento como confirmado.
create or replace function public.fn_guarda_confirmacao()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_obrig boolean;
begin
  select coalesce((dados->'settings'->'academico'->>'confirmacaoObrigatoria')::boolean, false)
    into v_obrig from public.configuracoes where id = 1;
  if coalesce(v_obrig, false) and coalesce(public.meu_perfil(), '') not in ('admin','directora') then
    if tg_op = 'INSERT' then
      new.dados := jsonb_set(new.dados, '{confirmado}', 'false'::jsonb);
    elsif coalesce(new.dados->>'confirmado', 'x') is distinct from coalesce(old.dados->>'confirmado', 'x') then
      raise exception 'Só o Director ou a Directora Administrativa confirmam pagamentos.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.fn_guarda_confirmacao() from public, anon, authenticated;
drop trigger if exists guarda_confirmacao on public.pagamentos;
create trigger guarda_confirmacao before insert or update on public.pagamentos
  for each row execute function public.fn_guarda_confirmacao();

-- 5) AUDITORIA: valor anterior, e registo também das configurações e dos perfis ---
alter table public.auditoria add column if not exists antes jsonb;
create or replace function public.fn_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text; v_depois jsonb; v_antes jsonb;
begin
  select nome into v_nome from public.perfis where id = auth.uid();
  v_depois := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  v_antes := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  -- As configurações guardam os logótipos em texto muito grande: não se copiam para o histórico.
  if tg_table_name = 'configuracoes' then
    v_depois := v_depois #- '{dados,settings,logoPrincipal}' #- '{dados,settings,logoImpressao}';
    v_antes := v_antes #- '{dados,settings,logoPrincipal}' #- '{dados,settings,logoImpressao}';
  end if;
  insert into public.auditoria(tabela, registo_id, accao, utilizador, utilizador_nome, dados, antes)
  values (tg_table_name, (case when tg_op = 'DELETE' then old.id else new.id end)::text,
          tg_op, auth.uid(), v_nome, v_depois, v_antes);
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function public.fn_auditoria() from public, anon, authenticated;
drop trigger if exists aud_configuracoes on public.configuracoes;
create trigger aud_configuracoes after insert or update or delete on public.configuracoes
  for each row execute function public.fn_auditoria();
drop trigger if exists aud_perfis on public.perfis;
create trigger aud_perfis after insert or update or delete on public.perfis
  for each row execute function public.fn_auditoria();
