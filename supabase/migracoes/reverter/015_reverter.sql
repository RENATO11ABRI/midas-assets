-- Volta à confirmação do BI da 007, sem limite de tentativas.
begin;
drop trigger if exists solta_bi on public.perfis;
drop function if exists public.solta_bi();
create or replace function public.portal_activar(p_bi text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_bi text; v_dado text := upper(regexp_replace(coalesce(p_bi, ''), '[^0-9A-Za-z]', '', 'g'));
begin
  select upper(regexp_replace(coalesce(e.dados->>'bi', ''), '[^0-9A-Za-z]', '', 'g')) into v_bi
    from public.perfis p join public.estudantes e on e.id = p.estudante_id
    where p.id = auth.uid() and p.ativo and p.perfil = 'estudante';
  if v_bi is null then raise exception 'Sem acesso ao portal.' using errcode = '42501'; end if;
  if v_bi = '' or v_bi <> v_dado then return false; end if;
  update public.perfis set bi_confirmado_em = now() where id = auth.uid();
  return true;
end $$;
alter table public.perfis drop column if exists bi_tentativas;
commit;
