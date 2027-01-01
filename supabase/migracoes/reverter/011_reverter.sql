-- Reverte a 011. Não apaga dados. O ecrã de Presenças do delegado deixa de saber quem está impedido,
-- e a Secretaria volta a ler documentos, colocações, excepções e notas de todas as unidades.
begin;
drop policy if exists p_registos_unidade on public.registos;
drop function if exists public.acesso_aulas(date, text);
drop function if exists public.aa_em_atraso(jsonb, jsonb, jsonb, jsonb, jsonb, text[], date);
drop function if exists public.aa_preco(jsonb, jsonb, jsonb, int, text, timestamptz, double precision, boolean);
drop function if exists public.aa_limite(date, text[]);
drop function if exists public.aa_momento(text);
drop function if exists public.aa_sim(jsonb);
drop function if exists public.aa_norm(text);
drop function if exists public.aa_num(text);
commit;
