-- ============================================================================
-- 014 — O portal recebe o recibo de origem de cada devolução do próprio estudante (MIDAS-FIN-010, N-34)
-- ESTADO: APLICADA na base oficial a 1 Jan 2027, 17h27, já com a v57 publicada. Corre depois da 006.
--
-- Sem ele, uma devolução de uniforme ou de inscrição deixava o portal em «conta a conferir». É o número de um recibo que
-- o estudante já vê nos seus pagamentos. Continua sem motivo, autor nem notas internas.
-- Só muda a função portal_dados (igual à da 006, mais este campo). Não altera dados. Reverter: reverter/014_reverter.sql
-- ============================================================================
begin;
create or replace function public.portal_dados()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_id text; v_est jsonb; v_troca boolean;
begin
  select estudante_id, trocar_senha into v_id, v_troca from public.perfis where id = auth.uid() and ativo and perfil = 'estudante';
  if v_id is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  -- Enquanto não confirmar o BI e escolher a sua senha, o estudante não recebe nenhum dado.
  if coalesce(v_troca, false) then return jsonb_build_object('trocarSenha', true); end if;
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
    ), '[]'::jsonb)
    -- Dívida anterior e devoluções do próprio: sem elas, a conta do portal não batia com a da Secretaria. Só o que a conta usa.
    || coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'tipo', r.dados->'tipo', 'estudanteId', v_id, 'valor', r.dados->'valor', 'data', r.dados->'data')
        || case when r.dados->>'tipo' = 'devolucao' and coalesce(r.dados->>'reciboOrigem', '') <> '' then jsonb_build_object('reciboOrigem', r.dados->'reciboOrigem') else '{}'::jsonb end)
      from public.registos r where r.dados->>'estudanteId' = v_id and r.dados->>'tipo' in ('saldo_inicial','devolucao')), '[]'::jsonb),
    'academico', (select dados->'settings'->'academico' from public.configuracoes where id = 1),
    'instituicao', (select dados->'settings'->>'instituicao' from public.configuracoes where id = 1)
  );
end $$;
revoke all on function public.portal_dados() from public, anon;
grant execute on function public.portal_dados() to authenticated;
commit;
