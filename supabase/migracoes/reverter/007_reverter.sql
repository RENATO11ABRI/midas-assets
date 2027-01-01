-- Reverte a 007. Os dados ficam: as tabelas impressoes, transferencias e resumos_semanais e os comprovativos
-- já guardados não se apagam, mas deixam de ter acesso. Reaplicar a 007 devolve-os.
begin;
drop policy if exists p_pag_read_transferido on public.pagamentos;
drop function if exists public.estudante_da_minha_unidade(text);
drop function if exists public.registar_impressao(text);
drop function if exists public.pedir_transferencia(text, text, text);
drop function if exists public.decidir_transferencia(bigint, boolean, text);
drop function if exists public.portal_activar(text);
-- Volta à versão da 006.
create or replace function public.portal_senha_trocada()
returns void language sql security definer set search_path = public as $$
  update public.perfis set trocar_senha = false where id = auth.uid() and perfil = 'estudante'
$$;
drop policy if exists p_imp_ler on public.impressoes;
drop policy if exists p_transf_ler on public.transferencias;
drop policy if exists p_res_ler on public.resumos_semanais;
drop policy if exists p_res_criar on public.resumos_semanais;
revoke all on public.impressoes, public.transferencias, public.resumos_semanais from anon, authenticated;
drop policy if exists comprovativos_ler on storage.objects;
drop policy if exists comprovativos_juntar on storage.objects;
commit;
