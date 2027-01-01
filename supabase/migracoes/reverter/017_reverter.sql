-- Volta às regras da 016. Os identificadores já gravados e os nomes já mudados ficam como estão.
-- Se já se mudou o nome de alguma unidade, não reverter: as permissões antigas deixavam de reconhecer os pagamentos anteriores.
begin;
do $$ declare t text; begin
  if exists (select 1 from public.unidades where nomes_anteriores <> '[]'::jsonb) then raise exception 'Já há unidades com nome mudado: não se pode voltar atrás.'; end if;
  foreach t in array array['estudantes', 'pagamentos', 'registos', 'fechos', 'estagios', 'emolumentos', 'leads'] loop execute format('drop trigger if exists a_liga_ids on public.%I', t); end loop;
end $$;
drop trigger if exists liga_unidade on public.perfis;
drop trigger if exists h_acerta_unidades on public.configuracoes;
drop trigger if exists guarda_nomes on public.registos;
drop trigger if exists guarda_nomes_apagar on public.registos;
create or replace function public.guarda_unidades() returns trigger language plpgsql security definer set search_path = public as $$
declare u text; uso text; novas jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'UPDATE' and jsonb_typeof(new.dados->'unidades') = 'array' then novas := new.dados->'unidades'; end if;
  for u in select jsonb_array_elements_text(case when jsonb_typeof(old.dados->'unidades') = 'array' then old.dados->'unidades' else '[]'::jsonb end) loop
    continue when novas ? u or u = '';
    select concat_ws(', ',
      (select count(*) || ' estudante(s)' from public.estudantes where dados->>'unidade' = u having count(*) > 0),
      (select count(*) || ' conta(s) de funcionários' from public.perfis where unidade = u having count(*) > 0),
      (select count(*) || ' pagamento(s)' from public.pagamentos where dados->>'unidade' = u having count(*) > 0),
      (select count(*) || ' fecho(s) de caixa' from public.fechos where dados->>'unidade' = u having count(*) > 0),
      (select count(*) || ' registo(s)' from public.registos where dados->>'unidade' = u or (dados->>'alvoTipo' = 'unidade' and dados->>'alvo' = u) having count(*) > 0),
      (select count(*) || ' estágio(s)' from public.estagios where dados->>'unidade' = u having count(*) > 0),
      (select count(*) || ' transferência(s)' from public.transferencias where u in (origem, destino) having count(*) > 0)) into uso;
    if uso <> '' then raise exception 'A unidade «%» não se pode eliminar nem mudar de nome: tem %.', u, uso using errcode = '23503'; end if;
  end loop;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create or replace function public.uso_do_curso(p_id text, p_nome text) returns text language sql stable security definer set search_path = public as $$
  select concat_ws(', ',
    (select count(*) || ' estudante(s)' from public.estudantes where dados->>'curso' = p_nome having count(*) > 0),
    (select count(*) || ' pagamento(s)' from public.pagamentos where dados->>'curso' = p_nome having count(*) > 0),
    (select count(*) || ' registo(s) académicos ou preços' from public.registos where dados->>'curso' = p_nome or dados->>'cursoId' = p_id having count(*) > 0),
    (select count(*) || ' estágio(s)' from public.estagios where dados->>'curso' = p_nome having count(*) > 0),
    (select count(*) || ' emolumento(s)' from public.emolumentos where dados->>'curso' = p_nome having count(*) > 0),
    (select count(*) || ' transferência(s)' from public.transferencias where curso = p_nome having count(*) > 0)) $$;
create or replace function public.da_minha_unidade(p_unidade text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.meu_perfil() in ('admin','directora','financeiro') then true
    when public.meu_perfil() = 'secretaria' then public.minha_unidade() is not null and p_unidade = public.minha_unidade()
    else false end
$$;
create or replace function public.pode_escrever_registo(p_tipo text, p_dados jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(case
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
    else false end, false)                                                           -- o resto: só a Direcção
$$;
create or replace function public.caixa_fechado(p_dia date, p_unidade text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.fechos
    where left(dados->>'data', 10) = p_dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos')
      and (coalesce(dados->>'unidade', 'Todas') in ('', 'Todas') or dados->>'unidade' = p_unidade))
$$;
create or replace function public.guarda_fecho()
returns trigger language plpgsql security definer set search_path = public as $$
declare dia date; un text; geral boolean; n int; soma numeric; nome_autor text;
begin
  if auth.uid() is null then return new; end if;                              -- manutenção no servidor
  if tg_op = 'UPDATE' then
    if (new.dados - 'observacoes' - 'fechadoPor') is distinct from (old.dados - 'observacoes' - 'fechadoPor') then
      raise exception 'Um fecho guardado não se altera: a Direcção elimina-o e fecha de novo.'; end if;
    new.dados := new.dados || jsonb_build_object('fechadoPor', old.dados->'fechadoPor');
    return new;
  end if;
  if exists (select 1 from public.fechos where id = new.id) then return new; end if;  -- reenvio do mesmo fecho
  begin dia := left(new.dados->>'data', 10)::date; exception when others then dia := null; end;
  if dia is null or dia > (now() at time zone 'Africa/Luanda')::date then raise exception 'Data do fecho inválida ou no futuro.'; end if;
  if coalesce(new.dados->>'funcionario', 'Todos') not in ('', 'Todos') then return new; end if;  -- resumo de um funcionário: não fecha o dia
  un := coalesce(nullif(new.dados->>'unidade', ''), 'Todas'); geral := un = 'Todas';
  perform pg_advisory_xact_lock(hashtext('midas-caixa'), hashtext(dia::text));
  if exists (select 1 from public.fechos where left(dados->>'data', 10) = dia::text and coalesce(dados->>'funcionario', 'Todos') in ('', 'Todos')
      and (geral or coalesce(dados->>'unidade', 'Todas') in ('', 'Todas') or dados->>'unidade' = un)) then
    raise exception 'O caixa do dia % já tem fecho (%).', dia, un; end if;
  -- Importação de histórico e reposição de cópias: entram como estavam.
  if coalesce(new.dados->>'importacao', '') = 'true' or left(coalesce(new.dados->>'fechadoEm', ''), 10) < (now() at time zone 'Africa/Luanda')::date::text then
    if coalesce(new.dados->>'importacao', '') = 'true' or coalesce(new.dados->>'fechadoEm', '') <> '' then return new; end if;
  end if;
  select count(*) filter (where not coalesce((dados->>'anulado')::boolean, false) and coalesce((dados->>'confirmado')::boolean, true) = false),
         coalesce(sum((dados->>'valorPago')::numeric), 0)
    into n, soma from public.pagamentos
    where left(dados->>'data', 10) = dia::text and (geral or dados->>'unidade' = un);
  if n > 0 then raise exception 'Há % pagamento(s) deste dia por confirmar. Confirme ou anule antes do fecho.', n; end if;
  if (new.dados->>'totalGeral')::numeric is distinct from soma then
    raise exception 'O fecho não bate certo: o documento diz % Kz e a base tem % Kz. Actualize a página e feche de novo.', new.dados->>'totalGeral', soma; end if;
  select nome into nome_autor from public.perfis where id = auth.uid();
  new.dados := new.dados || jsonb_build_object('unidade', un, 'fechadoPor', nome_autor);
  return new;
end $$;
create or replace function public.fn_guarda_preco() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  agora timestamp := now() at time zone 'Africa/Luanda';
  quem text;
  nucleo text[] := array['tipo','artigo','cursoId','modulo','geracao','unidade','estudanteId','valor','vigenteDe','vigenteAte','motivo','desconto','natureza'];
  mensal boolean; desconto numeric;
  k text;
begin
  if tg_op = 'DELETE' then
    if old.dados->>'tipo' = 'preco' and old.dados->>'estado' = 'Confirmado' then
      raise exception 'Um preço confirmado não se apaga: revoga-se.' using errcode = '42501'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and (old.dados->>'tipo' = 'preco') is distinct from (new.dados->>'tipo' = 'preco') then
    raise exception 'O tipo de um registo de preço não muda.' using errcode = '22023'; end if;
  if new.dados->>'tipo' is distinct from 'preco' then return new; end if;
  select nome into quem from public.perfis where id = auth.uid();

  mensal := coalesce(nullif(new.dados->>'artigo',''), 'Mensalidade') = 'Mensalidade';
  if mensal and coalesce(new.dados->>'cursoId','') = '' then raise exception 'Preço sem curso.' using errcode = '22023'; end if;
  if new.dados ? 'desconto' then
    if jsonb_typeof(new.dados->'desconto') is distinct from 'number' then raise exception 'Desconto inválido.' using errcode = '22023'; end if;
    desconto := (new.dados->>'desconto')::numeric;
    if desconto <= 0 or desconto > 100 or coalesce(new.dados->>'estudanteId','') = '' or new.dados ? 'valor' then
      raise exception 'Desconto inválido: entre 1 e 100%%, só para um estudante e sem valor ao lado.' using errcode = '22023'; end if;
  elsif jsonb_typeof(new.dados->'valor') is distinct from 'number' or (new.dados->>'valor')::numeric < 0
     or ((new.dados->>'valor')::numeric = 0 and coalesce(new.dados->>'estudanteId','') = '') then
    raise exception 'Valor de preço inválido.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'vigenteDe','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Preço sem data de entrada em vigor.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'estudanteId','') <> '' and length(trim(coalesce(new.dados->>'motivo',''))) < 5 then
    raise exception 'Uma excepção exige motivo.' using errcode = '22023'; end if;
  if coalesce(new.dados->>'estado','') not in ('Por confirmar','Confirmado') then raise exception 'Estado de preço desconhecido.' using errcode = '22023'; end if;

  if tg_op = 'INSERT' and exists (select 1 from public.registos where id = new.id) then return new; end if; -- é uma actualização (upsert)

  if tg_op = 'UPDATE' and old.dados->>'estado' = 'Confirmado' then
    foreach k in array nucleo loop
      if new.dados->k is distinct from old.dados->k then
        raise exception 'Um preço confirmado não se altera: revoga-se e cria-se outro.' using errcode = '42501'; end if;
    end loop;
    if new.dados->>'estado' <> 'Confirmado' then raise exception 'Um preço confirmado não volta atrás: revoga-se.' using errcode = '42501'; end if;
    new.dados := new.dados || jsonb_build_object('confirmadoPor', old.dados->'confirmadoPor', 'confirmadoEm', old.dados->'confirmadoEm');
    if old.dados ? 'revogadoEm' then
      new.dados := new.dados || jsonb_build_object('revogadoEm', old.dados->'revogadoEm', 'revogadoDesde', old.dados->'revogadoDesde', 'revogadoPor', old.dados->'revogadoPor', 'motivoRevogacao', old.dados->'motivoRevogacao');
    elsif new.dados ? 'revogadoEm' then
      if coalesce(new.dados->>'revogadoDesde','') !~ '^\d{4}-\d{2}-\d{2}$' or (new.dados->>'revogadoDesde')::date < agora::date then
        raise exception 'A revogação só vale de hoje em diante.' using errcode = '22023'; end if;
      if length(trim(coalesce(new.dados->>'motivoRevogacao',''))) < 5 then raise exception 'A revogação exige motivo.' using errcode = '22023'; end if;
      new.dados := new.dados || jsonb_build_object('revogadoEm', to_char(agora,'YYYY-MM-DD"T"HH24:MI:SS'), 'revogadoPor', coalesce(quem, new.dados->>'revogadoPor'));
    end if;
  else
    new.dados := new.dados - 'revogadoEm' - 'revogadoDesde' - 'revogadoPor' - 'motivoRevogacao' - 'confirmadoEm' - 'confirmadoPor';
    if new.dados->>'estado' = 'Confirmado' then
      new.dados := new.dados || jsonb_build_object('confirmadoEm', to_char(agora,'YYYY-MM-DD"T"HH24:MI:SS'), 'confirmadoPor', coalesce(quem, 'Manutenção'));
    end if;
  end if;
  return new;
end $$;
create or replace function public.decidir_transferencia(p_id bigint, p_aceitar boolean, p_nota text default '')
returns void language plpgsql security definer set search_path = public as $$
declare t public.transferencias; v_nome text;
begin
  select * into t from public.transferencias where id = p_id for update;
  if t.id is null or not (coalesce(public.meu_perfil(), '') in ('admin','directora')
      or (public.meu_perfil() = 'secretaria' and public.minha_unidade() = t.destino)) then
    raise exception 'Só a unidade de destino ou a Direcção decidem esta transferência.' using errcode = '42501';
  end if;
  if t.estado <> 'Pedida' then raise exception 'Esta transferência já foi decidida.' using errcode = '22023'; end if;
  if not p_aceitar and length(trim(coalesce(p_nota, ''))) < 5 then raise exception 'Escreva o motivo da recusa.' using errcode = '22023'; end if;
  select nome into v_nome from public.perfis where id = auth.uid();
  if p_aceitar then
    update public.estudantes set atualizado_em = now(),
      dados = dados || jsonb_build_object('unidade', t.destino, 'turma', '', 'delegado', false, 'transferidoDe', t.origem, 'transferidoEm', to_char(now() at time zone 'Africa/Luanda', 'YYYY-MM-DD'))
      where id = t.estudante_id and dados->>'unidade' = t.origem;
    if not found then raise exception 'O estudante já não está na unidade de origem.' using errcode = '22023'; end if;
  end if;
  update public.transferencias set estado = case when p_aceitar then 'Aceite' else 'Recusada' end,
    decidida_por = coalesce(v_nome, ''), decidida_em = now(), nota = trim(coalesce(p_nota, '')) where id = p_id;
end $$;
create or replace function public.renomear_curso(p_id text, p_novo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare velho text; novo text := trim(regexp_replace(coalesce(p_novo, ''), '\s+', ' ', 'g')); n_est int; n_reg int; n_out int; n int; de text; para text;
begin
  if not coalesce(public.e_direccao(), false) then raise exception 'Só a Direcção muda o nome de um curso.' using errcode = '42501'; end if;
  if length(novo) < 3 then raise exception 'Escreva o nome novo do curso.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('midas-cursos'));
  select dados->>'nome' into velho from public.cursos where id = p_id for update;
  if velho is null then raise exception 'Curso não encontrado.' using errcode = 'P0002'; end if;
  if velho = novo then return jsonb_build_object('nome', novo, 'estudantes', 0, 'registos', 0); end if;
  -- As turmas sem nome próprio chamam-se «Curso · Período»: mudam com o curso, para as presenças e horários não ficarem soltos.
  de := velho || ' · '; para := novo || ' · ';
  if exists (select 1 from public.registos where coalesce(dados->>'tipo', '') not in ('documento', 'acesso')
      and (starts_with(dados->>'turma', para) or (dados->>'tipo' = 'turma' and starts_with(dados->>'nome', para))))
     or exists (select 1 from public.estudantes where starts_with(dados->>'turma', para)) then
    raise exception 'Já há turmas chamadas «%…». Escolha outro nome, para não as misturar.', para using errcode = '23505'; end if;

  perform set_config('midas.renomear', p_id, true);
  update public.cursos set atualizado_em = now(), dados = dados || jsonb_build_object('nome', novo, 'nomesAnteriores',
      (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from (select jsonb_array_elements_text(coalesce(dados->'nomesAnteriores', '[]'::jsonb)) union select velho) y(x) where x <> novo)) where id = p_id;
  perform set_config('midas.renomear', '', true);

  update public.estudantes set atualizado_em = now(), dados = dados
      || case when dados->>'curso' = velho then jsonb_build_object('curso', novo) else '{}'::jsonb end
      || case when starts_with(dados->>'turma', de) then jsonb_build_object('turma', para || substr(dados->>'turma', length(de) + 1)) else '{}'::jsonb end
    where dados->>'curso' = velho or starts_with(dados->>'turma', de);
  get diagnostics n_est = row_count;
  -- Documentos emitidos e acessos são história: não mudam.
  update public.registos set atualizado_em = now(), dados = dados
      || case when dados->>'curso' = velho then jsonb_build_object('curso', novo) else '{}'::jsonb end
      || case when starts_with(dados->>'turma', de) then jsonb_build_object('turma', para || substr(dados->>'turma', length(de) + 1)) else '{}'::jsonb end
      || case when dados->>'tipo' = 'turma' and starts_with(dados->>'nome', de) then jsonb_build_object('nome', para || substr(dados->>'nome', length(de) + 1)) else '{}'::jsonb end
      || case when dados->>'alvoTipo' = 'curso' and dados->>'alvo' = velho then jsonb_build_object('alvo', novo)
              when dados->>'alvoTipo' = 'turma' and starts_with(dados->>'alvo', de) then jsonb_build_object('alvo', para || substr(dados->>'alvo', length(de) + 1)) else '{}'::jsonb end
    where coalesce(dados->>'tipo', '') not in ('documento', 'acesso')
      and (dados->>'curso' = velho or starts_with(dados->>'turma', de) or (dados->>'tipo' = 'turma' and starts_with(dados->>'nome', de))
        or (dados->>'alvoTipo' = 'curso' and dados->>'alvo' = velho) or (dados->>'alvoTipo' = 'turma' and starts_with(dados->>'alvo', de)));
  get diagnostics n_reg = row_count;
  update public.emolumentos set atualizado_em = now(), dados = dados || jsonb_build_object('curso', novo) where dados->>'curso' = velho;
  get diagnostics n_out = row_count;
  update public.estagios set atualizado_em = now(), dados = dados || jsonb_build_object('curso', novo) where dados->>'curso' = velho;
  get diagnostics n = row_count; n_out := n_out + n;
  update public.leads set atualizado_em = now(), dados = dados || jsonb_build_object('curso', novo) where dados->>'curso' = velho;
  get diagnostics n = row_count; n_out := n_out + n;
  return jsonb_build_object('nome', novo, 'anterior', velho, 'estudantes', n_est, 'registos', n_reg, 'outros', n_out);
end $$;
alter policy p_pag_read on public.pagamentos using ((select public.meu_perfil()) in ('admin','directora','financeiro') or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
alter policy p_pag_ins on public.pagamentos with check ((select public.meu_perfil()) in ('admin','directora','financeiro') or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
alter policy p_pag_upd on public.pagamentos using ((select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())))
  with check ((select public.e_direccao()) or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade())));
alter policy p_fechos_read on public.fechos using ((select public.meu_perfil()) in ('admin','directora','financeiro')
  or ((select public.meu_perfil()) = 'secretaria' and coalesce(nullif(dados->>'unidade', ''), 'Todas') in ('Todas', (select public.minha_unidade()))));
alter policy p_registos_read on public.registos using (
  case
    when dados->>'tipo' = 'acesso' then (select public.e_direccao())
    when dados->>'tipo' in ('despesa','devolucao','indicacao','stock_item','stock_mov','lote','saldo_inicial')
      then (select public.meu_perfil()) in ('admin','directora','financeiro')
           or ((select public.meu_perfil()) = 'secretaria' and dados->>'unidade' = (select public.minha_unidade()))
    else (select public.e_equipa())
  end);
alter policy p_transf_ler on public.transferencias using (public.meu_perfil() in ('admin','directora') or (public.meu_perfil() = 'secretaria' and public.minha_unidade() in (origem, destino)));
drop function if exists public.renomear(text, text, text), public.gravar_turma(jsonb, text[], text[]), public.gravar_lote(jsonb), public.nomes_com(jsonb, text, text), public.guarda_nomes(), public.acerta_unidades(),
  public.lista_unidades(), public.liga_unidade_perfil(), public.liga_ids(), public.liga_ref(jsonb, jsonb, text, boolean), public.ref_disciplina(text, text, text), public.ref_id(text, text), public.ref_nome(text, text), public.nomes_unidade(text);
drop index if exists public.registos_nomes_idx;
drop table if exists public.unidades;
update public.configuracoes set dados = dados - 'unidadesRegisto' where id = 1;
commit;
