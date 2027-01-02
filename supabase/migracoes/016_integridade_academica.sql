-- ============================================================================
-- 016 — Integridade académica: cursos, unidades, BI e datas (N-48 a N-52, N-54 a N-57)
-- ESTADO: APLICADA na base oficial a 2 Jan 2027 (015 e 016 cerca das 10h25; 017 a 019 às 10h51 e 10h52), com autorização do Director às 10h20.
-- a v57 e a v58 mudam o nome do curso gravando a linha, o que esta migração recusa quando há estudantes.
--
-- 1) Mudar o nome de um curso é uma só operação (renomear_curso): estudantes, turmas, disciplinas e o resto acompanham.
--    Os pagamentos, os documentos emitidos e as transferências ficam como foram passados: nenhum cálculo os lê pelo curso.
-- 2) Um curso ou uma unidade com estudantes ou histórico não se elimina; a unidade também não muda de nome.
-- 3) BI válido e único em todas as unidades. O passaporte e outros documentos têm de ser declarados em documentoTipo.
-- 4) Sem matrículas com data futura. Pagamento com data antiga: até 7 dias; a Direcção até 1 ano; importados sem limite.
--    (O pagamento com data futura já era recusado pela 006.)
-- 5) Só a Direcção dá ou muda o desconto da ficha, e os valores de inscrição e matrícula diferentes dos do curso.
-- 6) Estágios: uma só lista, a das colocações. A tabela estagios fica só para consulta do que já tinha.
-- Não altera nem apaga dados. Fichas antigas com BI inválido continuam a poder ser editadas; só se valida o que muda.
-- Se já houver BI repetido, pára e diz quantos são. Reverter: reverter/016_reverter.sql
-- ============================================================================
begin;

create or replace function public.bi_limpo(p text) returns text language sql immutable parallel safe as $$
  select upper(regexp_replace(coalesce(p, ''), '[^0-9A-Za-z]', '', 'g')) $$;
revoke all on function public.bi_limpo(text) from public, anon;
grant execute on function public.bi_limpo(text) to authenticated;   -- o índice corre com a conta de quem grava

do $$ declare n int; begin
  select count(*) into n from (select 1 from public.estudantes where public.bi_limpo(dados->>'bi') <> '' group by public.bi_limpo(dados->>'bi') having count(*) > 1) x;
  if n > 0 then raise exception 'Há % BI repetidos. A Direcção tem de os resolver antes desta migração.', n; end if;
end $$;
create unique index if not exists estudante_bi_unico on public.estudantes (public.bi_limpo(dados->>'bi')) where public.bi_limpo(dados->>'bi') <> '';

-- 1) CURSOS ------------------------------------------------------------------
-- Nome actual de um curso a partir do nome que um ecrã desactualizado ainda usa. Nulo quando não existe.
create or replace function public.curso_actual(p_nome text) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select dados->>'nome' from public.cursos where dados->>'nome' = p_nome limit 1),
                  (select dados->>'nome' from public.cursos where dados->'nomesAnteriores' ? p_nome limit 1)) $$;
revoke all on function public.curso_actual(text) from public, anon, authenticated;

-- O que impede eliminar um curso, em palavras. Vazio quando nada o usa.
create or replace function public.uso_do_curso(p_id text, p_nome text) returns text language sql stable security definer set search_path = public as $$
  select concat_ws(', ',
    (select count(*) || ' estudante(s)' from public.estudantes where dados->>'curso' = p_nome having count(*) > 0),
    (select count(*) || ' pagamento(s)' from public.pagamentos where dados->>'curso' = p_nome having count(*) > 0),
    (select count(*) || ' registo(s) académicos ou preços' from public.registos where dados->>'curso' = p_nome or dados->>'cursoId' = p_id having count(*) > 0),
    (select count(*) || ' estágio(s)' from public.estagios where dados->>'curso' = p_nome having count(*) > 0),
    (select count(*) || ' emolumento(s)' from public.emolumentos where dados->>'curso' = p_nome having count(*) > 0),
    (select count(*) || ' transferência(s)' from public.transferencias where curso = p_nome having count(*) > 0)) $$;
revoke all on function public.uso_do_curso(text, text) from public, anon, authenticated;

create or replace function public.guarda_curso() returns trigger language plpgsql security definer set search_path = public as $$
declare uso text; nome text; velho text;
begin
  if auth.uid() is null then return case when tg_op = 'DELETE' then old else new end; end if;    -- manutenção no servidor
  -- Nenhum estudante entra num curso enquanto ele muda de nome ou é eliminado.
  perform pg_advisory_xact_lock(hashtext('midas-cursos'));
  if tg_op = 'DELETE' then
    uso := public.uso_do_curso(old.id, old.dados->>'nome');
    if uso <> '' then raise exception 'O curso «%» não se pode eliminar: tem %. Desactive-o, para não receber matrículas novas.', old.dados->>'nome', uso using errcode = '23503'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' and exists (select 1 from public.cursos where id = new.id) then return new; end if;   -- é uma actualização (upsert)
  nome := new.dados->>'nome';
  if tg_op = 'UPDATE' then
    velho := old.dados->>'nome';
    if coalesce(current_setting('midas.renomear', true), '') <> new.id then
      new.dados := (new.dados - 'nomesAnteriores') || case when old.dados ? 'nomesAnteriores' then jsonb_build_object('nomesAnteriores', old.dados->'nomesAnteriores') else '{}'::jsonb end;
      if nome is distinct from velho then
        uso := public.uso_do_curso(old.id, velho);
        if uso <> '' then raise exception 'O nome do curso «%» não se muda por aqui: tem %. Use «Mudar nome», que actualiza tudo de uma vez.', velho, uso using errcode = '23503'; end if;
      end if;
    end if;
    if nome is not distinct from velho then return new; end if;
  end if;
  if trim(coalesce(nome, '')) = '' then raise exception 'Escreva o nome do curso.' using errcode = '22023'; end if;
  if exists (select 1 from public.cursos c where c.id <> new.id and (public.aa_norm(c.dados->>'nome') = public.aa_norm(nome)
      or exists (select 1 from jsonb_array_elements_text(coalesce(c.dados->'nomesAnteriores', '[]'::jsonb)) a where public.aa_norm(a) = public.aa_norm(nome)))) then
    raise exception 'Já existe, ou já existiu, outro curso com o nome «%».', nome using errcode = '23505'; end if;
  return new;
end $$;
revoke all on function public.guarda_curso() from public, anon, authenticated;
drop trigger if exists guarda_curso on public.cursos;
create trigger guarda_curso before insert or update or delete on public.cursos for each row execute function public.guarda_curso();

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
revoke all on function public.renomear_curso(text, text) from public, anon;
grant execute on function public.renomear_curso(text, text) to authenticated;

-- Um ecrã que ainda não sabe do nome novo grava uma turma, disciplina ou presença com o nome antigo: a base corrige.
create or replace function public.acerta_curso() returns trigger language plpgsql security definer set search_path = public as $$
declare c text; r record;
begin
  perform pg_advisory_xact_lock_shared(hashtext('midas-cursos'));
  if coalesce(new.dados->>'curso', '') <> '' then
    c := public.curso_actual(new.dados->>'curso');
    if c is not null and c <> new.dados->>'curso' then new.dados := new.dados || jsonb_build_object('curso', c); end if;
  end if;
  if strpos(coalesce(new.dados->>'turma', ''), ' · ') > 0 then
    select k.dados->>'nome' as actual, a as velho into r from public.cursos k cross join lateral jsonb_array_elements_text(coalesce(k.dados->'nomesAnteriores', '[]'::jsonb)) a
      where starts_with(new.dados->>'turma', a || ' · ') order by length(a) desc limit 1;
    if r.actual is not null then new.dados := new.dados || jsonb_build_object('turma', r.actual || substr(new.dados->>'turma', length(r.velho) + 1)); end if;
  end if;
  return new;
end $$;
revoke all on function public.acerta_curso() from public, anon, authenticated;
drop trigger if exists acerta_curso on public.registos;
create trigger acerta_curso before insert or update on public.registos for each row
  when (coalesce(new.dados->>'tipo', '') not in ('documento', 'acesso', 'preco') and (coalesce(new.dados->>'curso', '') <> '' or new.dados->>'turma' like '% · %')) execute function public.acerta_curso();

-- 2) UNIDADES ------------------------------------------------------------------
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
revoke all on function public.guarda_unidades() from public, anon, authenticated;
drop trigger if exists guarda_unidades on public.configuracoes;
create trigger guarda_unidades before update or delete on public.configuracoes for each row execute function public.guarda_unidades();

-- 3) ESTUDANTE: CURSO, BI E DATA DA MATRÍCULA ------------------------------------
create or replace function public.guarda_estudante() returns trigger language plpgsql security definer set search_path = public as $$
declare novo boolean := tg_op = 'INSERT'; c text; b text; t text; d date; k text;
begin
  if auth.uid() is null then return new; end if;                                                       -- manutenção no servidor
  if novo and exists (select 1 from public.estudantes where id = new.id) then return new; end if;      -- é uma actualização (upsert)

  if coalesce(new.dados->>'curso', '') <> '' and (novo or new.dados->>'curso' is distinct from old.dados->>'curso') then
    perform pg_advisory_xact_lock_shared(hashtext('midas-cursos'));
    c := public.curso_actual(new.dados->>'curso');
    if c is null then raise exception 'O curso «%» não existe. Actualize a página e escolha o curso da lista.', new.dados->>'curso' using errcode = '23503'; end if;
    if c <> new.dados->>'curso' then new.dados := new.dados || jsonb_build_object('curso', c); end if;
  end if;

  t := coalesce(nullif(new.dados->>'documentoTipo', ''), 'BI');
  if novo or new.dados->>'bi' is distinct from old.dados->>'bi' or t is distinct from coalesce(nullif(old.dados->>'documentoTipo', ''), 'BI') then
    b := public.bi_limpo(new.dados->>'bi');
    if t not in ('BI', 'Passaporte', 'Outro') then raise exception 'Tipo de documento desconhecido: «%».', t using errcode = '22023'; end if;
    if b <> '' or trim(coalesce(new.dados->>'bi', '')) <> '' then
      if t = 'BI' and b !~ '^[0-9]{9}[A-Z]{2}[0-9]{3}$' then
        raise exception 'Número do BI inválido: tem de ter 9 números, 2 letras e 3 números (por exemplo 001234567LA041). Se for outro documento, indique o tipo.' using errcode = '22023'; end if;
      if t <> 'BI' and length(b) not between 5 and 20 then
        raise exception 'Número do documento inválido: tem de ter entre 5 e 20 letras e números.' using errcode = '22023'; end if;
      perform pg_advisory_xact_lock(hashtext('midas-bi'), hashtext(b));    -- dois pedidos ao mesmo tempo: o segundo espera e é recusado
      if exists (select 1 from public.estudantes where public.bi_limpo(dados->>'bi') = b and public.bi_limpo(dados->>'bi') <> '' and id <> new.id) then
        -- Não diz de quem é nem em que unidade está.
        raise exception 'Já existe um estudante com este número de documento. Confirme o número; se estiver certo, fale com a Direcção.' using errcode = '23505'; end if;
      new.dados := new.dados || jsonb_build_object('bi', b);
    end if;
  end if;

  if not coalesce(public.e_direccao(), false) then
    if public.aa_num(new.dados->>'desconto') is distinct from (case when novo then 0 else public.aa_num(old.dados->>'desconto') end) then
      raise exception 'Só a Direcção dá ou muda o desconto de um estudante.' using errcode = '42501'; end if;
    foreach k in array array['valorInscricao', 'valorMatricula'] loop
      continue when not novo and public.aa_num(new.dados->>k) is not distinct from public.aa_num(old.dados->>k);
      continue when public.aa_num(new.dados->>k) = 0 and novo;
      if not exists (select 1 from public.cursos where dados->>'nome' = new.dados->>'curso' and public.aa_num(dados->>k) = public.aa_num(new.dados->>k)) then
        raise exception 'O valor da inscrição ou da matrícula tem de ser o do curso. Só a Direcção o muda.' using errcode = '42501'; end if;
    end loop;
  end if;

  if coalesce(new.dados->>'dataMatricula', '') <> '' and (novo or new.dados->>'dataMatricula' is distinct from old.dados->>'dataMatricula') then
    begin d := left(new.dados->>'dataMatricula', 10)::date; exception when others then d := null; end;
    if d is null or left(new.dados->>'dataMatricula', 10) !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Data da matrícula inválida.' using errcode = '22023'; end if;
    if d > (now() at time zone 'Africa/Luanda')::date then raise exception 'A data da matrícula não pode ser futura.' using errcode = '22023'; end if;
  end if;
  return new;
end $$;
revoke all on function public.guarda_estudante() from public, anon, authenticated;
drop trigger if exists guarda_estudante on public.estudantes;
create trigger guarda_estudante before insert or update on public.estudantes for each row execute function public.guarda_estudante();

-- 4) PAGAMENTO COM DATA ANTIGA POR ENGANO ------------------------------------------
-- Um pagamento escrito com uma data de há meses abria um dia antigo por fechar e bloqueava o caixa da unidade.
create or replace function public.guarda_data_pagamento() returns trigger language plpgsql security definer set search_path = public as $$
declare d date; dir boolean := coalesce(public.e_direccao(), false); hoje date := (now() at time zone 'Africa/Luanda')::date;
begin
  if auth.uid() is null or (dir and new.dados->>'importado' = 'true') or exists (select 1 from public.pagamentos where id = new.id) then return new; end if;
  begin d := left(new.dados->>'data', 10)::date; exception when others then return new; end;    -- a valida_pagamento explica
  if not dir and d < hoje - 7 then
    raise exception 'A data do pagamento (%) tem mais de 7 dias. Confirme a data; se estiver certa, só a Direcção o pode registar.', to_char(d, 'DD/MM/YYYY') using errcode = '22023'; end if;
  if d < (hoje - interval '1 year')::date then
    raise exception 'A data do pagamento (%) tem mais de 1 ano. Confirme a data; o histórico antigo entra pela importação.', to_char(d, 'DD/MM/YYYY') using errcode = '22023'; end if;
  return new;
end $$;
revoke all on function public.guarda_data_pagamento() from public, anon, authenticated;
drop trigger if exists guarda_data_pagamento on public.pagamentos;
create trigger guarda_data_pagamento before insert on public.pagamentos for each row execute function public.guarda_data_pagamento();

-- 5) ESTÁGIOS: UMA SÓ LISTA ------------------------------------------------------------
create or replace function public.fecha_estagios() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or exists (select 1 from public.estagios where id = new.id) then return new; end if;
  raise exception 'Os estágios registam-se nas colocações. Actualize a página.' using errcode = '42501';
end $$;
revoke all on function public.fecha_estagios() from public, anon, authenticated;
drop trigger if exists fecha_estagios on public.estagios;
create trigger fecha_estagios before insert on public.estagios for each row execute function public.fecha_estagios();
commit;
