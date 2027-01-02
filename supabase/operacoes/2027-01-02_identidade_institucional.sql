-- Identidade institucional e ano lectivo (ordem da Direcção de 2 Jan 2027, 11h59, pontos 1 e 2).
-- ESTADO: POR APLICAR na base oficial; exige autorização expressa. Ensaiada na réplica.
-- Muda só estas seis chaves da configuração. O e-mail fica como está, à espera de confirmação. Não toca em documentos nem em registos.
begin;
do $$
declare novo jsonb := '{"instituicao":"Grupo Midas Angola","telefone":"930 863 482","whatsapp":"927 507 021","directorGeral":"Manuel Pedro de Almeida","diretora":"Gaudência Soma","anoLectivo":"2026/2027"}';
  antes jsonb; depois jsonb; k text[] := array['instituicao','telefone','whatsapp','directorGeral','diretora','anoLectivo'];
begin
  select dados into antes from public.configuracoes where id = 1 for update;
  if jsonb_typeof(antes->'settings') is distinct from 'object' then raise exception 'Configuração inesperada: nada foi alterado.'; end if;
  update public.configuracoes set dados = jsonb_set(dados, '{settings}', (dados->'settings') || novo) where id = 1 returning dados into depois;
  if (depois->'settings') - k is distinct from (antes->'settings') - k or depois - 'settings' is distinct from antes - 'settings' or not (depois->'settings') @> novo then raise exception 'Mudou mais do que devia: nada foi alterado.'; end if;
end $$;
commit;
select dados->'settings'->>'instituicao' as instituicao, dados->'settings'->>'telefone' as telefone, dados->'settings'->>'whatsapp' as whatsapp, dados->'settings'->>'directorGeral' as director_geral, dados->'settings'->>'diretora' as directora, dados->'settings'->>'anoLectivo' as ano_lectivo, dados->'settings'->>'email' as email from public.configuracoes where id = 1;
