-- Reverte a 010: volta à contagem única da 002. Não apaga documentos nem números já emitidos.
-- Recusa enquanto houver talões por confirmar sem recibo: confirme-os ou anule-os primeiro.
-- A tabela numeracao fica guardada, para que voltar a aplicar a 010 não repita números.
begin;
do $$ declare n int; begin
  select count(*) into n from public.pagamentos where coalesce(dados->>'recibo', '') = '' and coalesce((dados->>'confirmado')::boolean, true) = false
    and not coalesce((dados->>'anulado')::boolean, false);
  if n > 0 then raise exception 'Há % talão(ões) por confirmar. Confirme ou anule antes de reverter.', n; end if;
end $$;
drop trigger if exists a_conserva_numero on public.estudantes;
drop trigger if exists a_conserva_numero on public.pagamentos;
drop trigger if exists a_conserva_numero on public.fechos;
drop trigger if exists a_conserva_numero on public.estagios;
drop trigger if exists a_conserva_numero on public.registos;
drop trigger if exists z_atribui_numero on public.estudantes;
drop trigger if exists z_atribui_numero on public.pagamentos;
drop trigger if exists z_atribui_numero on public.fechos;
drop trigger if exists z_atribui_numero on public.estagios;
drop trigger if exists z_atribui_numero on public.registos;
drop trigger if exists z_atribui_numero_alterado on public.registos;
drop function if exists public.atribui_numero(), public.conserva_numero(), public.numero_seguinte(text), public.numero_gasto(text, text), public.ano_emissao();
drop index if exists public.numero_talao_unico, public.numero_matricula_unico, public.numero_fecho_unico, public.numero_estagio_unico, public.numero_registo_unico;
-- A contagem antiga continua acima de tudo o que saiu entretanto.
insert into public.contadores as c (tipo, valor)
  select case serie when 'REC' then 'recibo' else 'matricula' end, max(valor) from public.numeracao where serie in ('REC','MIDAS') group by serie
  on conflict (tipo) do update set valor = greatest(c.valor, excluded.valor);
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
commit;
