-- 008 — Tabela de preços: mensalidade e restantes artigos, bolsas, descontos e isenções (registos do tipo 'preco').
-- ESTADO: APLICADA na base oficial a 1 Jan 2027, 16h18. Corre depois da 006 (usa perfis.estudante_id e pode_escrever_registo).
-- Não apaga nem altera dados. Não redefine funções de outras migrações.
-- Escrita: pode_escrever_registo já reserva à Direcção os tipos que não nomeia; 'preco' é um deles.
-- Reverter: ver o fim do ficheiro.
begin;

-- Valores só para quem lida com dinheiro: restringe a leitura, seja qual for a política geral de registos.
drop policy if exists p_registos_preco on public.registos;
create policy p_registos_preco on public.registos as restrictive for select
  using (dados->>'tipo' is distinct from 'preco' or (select public.meu_perfil()) in ('admin','directora','financeiro','secretaria'));
drop policy if exists p_registos_preco_escrita on public.registos;
create policy p_registos_preco_escrita on public.registos as restrictive for insert
  with check (dados->>'tipo' is distinct from 'preco' or (select public.meu_perfil()) in ('admin','directora'));

-- A base garante: valores válidos, autor e hora verdadeiros, e que um preço confirmado não muda nem desaparece.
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
revoke all on function public.fn_guarda_preco() from public, anon, authenticated;
drop trigger if exists guarda_preco on public.registos;
create trigger guarda_preco before insert or update or delete on public.registos for each row execute function public.fn_guarda_preco();

-- Dois preços para o mesmo caso e a mesma data não podem coexistir.
create unique index if not exists registos_preco_unico on public.registos (
  coalesce(nullif(dados->>'artigo',''),'Mensalidade'), coalesce(dados->>'cursoId',''), coalesce(dados->>'estudanteId',''), coalesce(dados->>'modulo',''), lower(coalesce(dados->>'geracao','')), coalesce(dados->>'unidade',''), (dados->>'vigenteDe'))
  where dados->>'tipo' = 'preco' and not (dados ? 'revogadoEm');

-- Portal: o estudante recebe só os preços confirmados do seu curso e as suas próprias excepções, sem motivos nem nomes.
create or replace function public.portal_precos() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_id text; v_curso text;
begin
  select estudante_id into v_id from public.perfis where id = auth.uid() and ativo and perfil = 'estudante';
  if v_id is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  select c.id into v_curso from public.estudantes e join public.cursos c on c.dados->>'nome' = e.dados->>'curso' where e.id = v_id limit 1;
  return coalesce((select jsonb_agg(r.dados - 'motivo' - 'motivoRevogacao' - 'criadoPor' - 'alteradoPor' - 'confirmadoPor' - 'revogadoPor' || jsonb_build_object('id', r.id))
    from public.registos r where r.dados->>'tipo' = 'preco' and r.dados->>'estado' = 'Confirmado' and (r.dados->>'cursoId' = v_curso or coalesce(r.dados->>'cursoId','') = '')
      and coalesce(r.dados->>'estudanteId','') in ('', v_id)), '[]'::jsonb);
end $$;
revoke all on function public.portal_precos() from public, anon;
grant execute on function public.portal_precos() to authenticated;
commit;

-- Reversão: reverter/008_reverter.sql (não apaga os preços guardados).
