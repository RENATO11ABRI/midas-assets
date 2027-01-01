-- 005 — Perfis completos, portal do estudante no servidor e registos de finanças.
-- ESTADO: POR APLICAR. Duas tentativas a 1 Jan 2027: o pedido de confirmação do Supabase expirou sem resposta no cartão de aprovação.

-- 1) PERFIS -----------------------------------------------------------------
alter table public.perfis drop constraint if exists perfis_perfil_check;
alter table public.perfis add constraint perfis_perfil_check
  check (perfil in ('admin','directora','secretaria','financeiro','coordenador','coordenador_estagios','professor','delegado','estudante'));
alter table public.perfis add column if not exists estudante_id text;             -- só para o perfil estudante
alter table public.perfis add column if not exists trocar_senha boolean not null default false;
create unique index if not exists perfis_estudante_unico on public.perfis (estudante_id) where estudante_id is not null;

-- Conta da equipa (qualquer perfil activo que não seja estudante).
create or replace function public.e_equipa()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_perfil() <> 'estudante', false)
$$;
revoke all on function public.e_equipa() from public;
grant execute on function public.e_equipa() to anon, authenticated;

-- O estudante não lê tabelas: só recebe a sua ficha por portal_dados().
drop policy if exists p_cursos_read on public.cursos;
create policy p_cursos_read on public.cursos for select using (public.e_equipa());
drop policy if exists p_emol_read on public.emolumentos;
create policy p_emol_read on public.emolumentos for select using (public.e_equipa());
drop policy if exists p_cfg_read on public.configuracoes;
create policy p_cfg_read on public.configuracoes for select using (public.e_equipa());
drop policy if exists p_cont_sel on public.contadores;
create policy p_cont_sel on public.contadores for select using (public.e_equipa());

-- Coordenador de Estágios: lê estudantes (para colocar e marcar presenças), sem dinheiro.
drop policy if exists p_est_read on public.estudantes;
create policy p_est_read on public.estudantes for select
  using (public.meu_perfil() in ('coordenador','coordenador_estagios') or public.da_minha_unidade(dados->>'unidade'));
drop policy if exists p_estagios_read on public.estagios;
create policy p_estagios_read on public.estagios for select
  using (public.meu_perfil() in ('admin','directora','secretaria','financeiro','coordenador','coordenador_estagios'));

create or replace function public.lista_turma()
returns table (id text, matricula text, nome text, curso text, periodo text, unidade text, modulo text, turma text, estado text)
language sql stable security definer set search_path = public as $$
  select e.id, e.dados->>'matricula', e.dados->>'nome', e.dados->>'curso', e.dados->>'periodo',
         e.dados->>'unidade', e.dados->>'modulo', e.dados->>'turma', coalesce(e.dados->>'estado','ativo')
  from public.estudantes e
  where public.meu_perfil() in ('admin','directora','coordenador','coordenador_estagios','professor','delegado')
     or (public.meu_perfil() = 'secretaria' and e.dados->>'unidade' = public.minha_unidade())
$$;

-- 2) REGISTOS: tipos novos (finanças, turmas, acessos) ---------------------------
create or replace function public.pode_escrever_registo(p_tipo text, p_dados jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.meu_perfil() in ('admin','directora') then true
    when p_tipo = 'acesso' then public.e_equipa()
    when p_tipo = 'presenca' and p_dados->>'contexto' = 'estagio' then public.meu_perfil() in ('coordenador','coordenador_estagios')
    when p_tipo = 'presenca' then public.meu_perfil() = 'delegado'
    when p_tipo = 'pratica'   then public.meu_perfil() in ('coordenador','coordenador_estagios')
    when p_tipo = 'nota'      then public.meu_perfil() = 'professor' and coalesce((p_dados->>'publicada')::boolean, false) = false
    when p_tipo = 'documento' then public.meu_perfil() = 'secretaria'
    when p_tipo in ('turma','disciplina','horario') then public.meu_perfil() in ('secretaria','coordenador')
    when p_tipo = 'despesa'   then public.meu_perfil() = 'financeiro'
                                or (public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = public.minha_unidade())
    when p_tipo in ('indicacao','stock_item','stock_mov','lote')
                              then public.meu_perfil() = 'secretaria' and p_dados->>'unidade' = public.minha_unidade()
                                   and coalesce(p_dados->>'estado','') <> 'Pago'     -- só a Direcção paga bónus
    else false                                                                        -- devoluções, avisos, excepções, colocações: só a Direcção
  end;
$$;

-- Leitura: acessos só a Direcção; dinheiro e stock só quem lida com eles; o resto a equipa.
drop policy if exists p_registos_read on public.registos;
create policy p_registos_read on public.registos for select using (
  case
    when dados->>'tipo' = 'acesso' then public.meu_perfil() in ('admin','directora')
    when dados->>'tipo' in ('despesa','devolucao','indicacao','stock_item','stock_mov','lote')
      then public.meu_perfil() in ('admin','directora','financeiro')
           or (public.meu_perfil() = 'secretaria' and dados->>'unidade' = public.minha_unidade())
    else public.meu_perfil() in ('admin','directora','secretaria','financeiro','coordenador','coordenador_estagios','professor','delegado')
  end);
-- O histórico de acessos não se altera nem se apaga (só entra).
drop policy if exists p_registos_write on public.registos;
drop policy if exists p_registos_ins on public.registos;
drop policy if exists p_registos_upd on public.registos;
drop policy if exists p_registos_del on public.registos;
create policy p_registos_ins on public.registos for insert with check (public.pode_escrever_registo(dados->>'tipo', dados));
create policy p_registos_upd on public.registos for update
  using (dados->>'tipo' <> 'acesso' and public.pode_escrever_registo(dados->>'tipo', dados))
  with check (dados->>'tipo' <> 'acesso' and public.pode_escrever_registo(dados->>'tipo', dados));
create policy p_registos_del on public.registos for delete
  using (dados->>'tipo' <> 'acesso' and public.pode_escrever_registo(dados->>'tipo', dados));

-- 3) PORTAL DO ESTUDANTE ------------------------------------------------------
-- Devolve só a ficha de quem entrou: os seus pagamentos, as suas notas publicadas,
-- as suas presenças, o seu estágio e os avisos. Sem BI, sem dados de outros estudantes.
create or replace function public.portal_dados()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_id text; v_est jsonb; v_troca boolean;
begin
  select estudante_id, trocar_senha into v_id, v_troca from public.perfis where id = auth.uid() and ativo and perfil = 'estudante';
  if v_id is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  select dados - 'bi' - 'observacoes' - 'encarregadoContacto' || jsonb_build_object('id', id) into v_est from public.estudantes where id = v_id;
  if v_est is null then raise exception 'Ficha não encontrada.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'estudante', v_est,
    'trocarSenha', coalesce(v_troca, false),
    'curso', (select dados from public.cursos where dados->>'nome' = v_est->>'curso' limit 1),
    'pagamentos', coalesce((select jsonb_agg(dados - 'contacto' - 'observacoes' || jsonb_build_object('id', id)) from public.pagamentos where dados->>'estudanteId' = v_id), '[]'::jsonb),
    'registos', coalesce((
      select jsonb_agg(case when r.dados->>'tipo' = 'escala' then r.dados || jsonb_build_object('id', r.id, 'estudantes', jsonb_build_array(v_id)) else r.dados || jsonb_build_object('id', r.id) end)
      from public.registos r
      where (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' in ('colocacao','presenca','documento','indicacao'))
         or (r.dados->>'estudanteId' = v_id and r.dados->>'tipo' = 'nota' and coalesce((r.dados->>'publicada')::boolean, false))
         or (r.dados->>'tipo' in ('aviso','provas','hospital'))
         or (r.dados->>'tipo' = 'escala' and r.dados->'estudantes' ? v_id)
         or (r.dados->>'tipo' in ('pratica','turma','horario') and coalesce(r.dados->>'turma', r.dados->>'nome') = v_est->>'turma')
    ), '[]'::jsonb),
    'academico', (select dados->'settings'->'academico' from public.configuracoes where id = 1),
    'instituicao', (select dados->'settings'->>'instituicao' from public.configuracoes where id = 1)
  );
end $$;
revoke all on function public.portal_dados() from public, anon;
grant execute on function public.portal_dados() to authenticated;

-- Primeira activação: depois de escolher a sua senha, a marca de troca desaparece.
create or replace function public.portal_senha_trocada()
returns void language sql security definer set search_path = public as $$
  update public.perfis set trocar_senha = false where id = auth.uid() and perfil = 'estudante'
$$;
revoke all on function public.portal_senha_trocada() from public, anon;
grant execute on function public.portal_senha_trocada() to authenticated;

-- Uma conta nova nunca nasce com acesso à equipa por engano: o gatilho antigo criava
-- todos os utilizadores como "secretaria". Passa a respeitar o perfil pedido na criação
-- e, na falta dele, cria a conta DESACTIVADA até a Direcção a activar.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_perfil text := new.raw_app_meta_data->>'perfil';
begin
  insert into public.perfis (id, nome, perfil, ativo, unidade, estudante_id, trocar_senha)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email),
          coalesce(v_perfil, 'secretaria'), v_perfil is not null,
          new.raw_app_meta_data->>'unidade', new.raw_app_meta_data->>'estudante_id',
          coalesce((new.raw_app_meta_data->>'trocar_senha')::boolean, false))
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
