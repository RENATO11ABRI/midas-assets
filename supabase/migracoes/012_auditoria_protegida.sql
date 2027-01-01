-- ============================================================================
-- 012 — Auditoria protegida também nas permissões de base (MIDAS-SEG-010)
-- ESTADO: POR APLICAR na base oficial. Ensaiada em réplica. Compatível com o site antigo e com a v55.
--
-- As políticas já impedem qualquer pessoa de escrever ou apagar na auditoria. Mas o Supabase dá, de origem, a todas as
-- tabelas a permissão TRUNCATE (esvaziar), que não passa pelas políticas. A aplicação não tem forma de a usar; retira-se
-- para que a protecção não dependa disso. A auditoria passa a ser só de leitura, e só o automatismo a escreve.
-- Não altera dados, políticas nem funções. Reverter: reverter/012_reverter.sql
-- ============================================================================
begin;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke insert, update, delete on public.auditoria from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
commit;
