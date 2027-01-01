-- Dados inventados.
insert into public.estudantes(id, dados) select 'est_' || i, jsonb_build_object('id', 'est_' || i, 'nome', 'TESTE Estudante ' || i, 'matricula', 'MIDAS-2026-' || lpad(i::text, 6, '0'),
  'unidade', case i % 3 when 0 then 'Zango 2' when 1 then 'Cazenga' else 'Viana' end, 'curso', 'Enfermagem') from generate_series(1, 15) i;
insert into public.pagamentos(id, dados) select 'pag_' || i, jsonb_build_object('id', 'pag_' || i, 'estudanteId', 'est_' || (i % 15 + 1), 'recibo', 'REC-2026-' || lpad(i::text, 6, '0'),
  'valorPago', 12500, 'emolumento', 'Propina', 'categoria', 'Outro', 'unidade', 'Zango 2', 'data', '2026-12-20') from generate_series(1, 40) i;
insert into storage.buckets(id, name, public) values ('fotografias', 'fotografias', false), ('documentos', 'documentos', false);
