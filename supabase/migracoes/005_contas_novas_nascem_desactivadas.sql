-- 005 — Contas criadas por registo livre nascem DESACTIVADAS. As criadas pela Direcção
-- (função admin-users) continuam activas: essa função grava ativo = true a seguir.
-- ESTADO: APLICADO a 1 Jan 2027 (20270101115322, contas_novas_nascem_desactivadas).
-- Reverter: repor a mesma função sem a coluna "ativo" (o valor por omissão é true).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, perfil, ativo)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email), 'secretaria', false)
  on conflict (id) do nothing;
  return new;
end $$;
