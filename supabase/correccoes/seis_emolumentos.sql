-- N-60: os seis tipos de pagamento com preço oficial (31/12/2026, docs/financeiro/PRECOS_OFICIAIS.md) que faltam na tabela de emolumentos.
-- ESTADO: APLICADA na base oficial a 1 Jan 2027, 18h21. Autorizada pelo Director às 18h18, com cópia externa antes (execução 53172135527, reposta igual: 20 tabelas, 230 linhas).
-- Conferido depois: 26 emolumentos; os 20 que já existiam ficaram iguais; 0 estudantes e 0 pagamentos.
-- Nomes, categorias e valores iguais aos de js/data.js. Só acrescenta: o que já existir, com qualquer valor, fica como está. Pode repetir-se.
-- Reverter (enquanto não houver pagamentos com eles): delete from public.emolumentos where id like 'emo_n60_%';
begin;
insert into public.emolumentos (id, dados)
select v.id, jsonb_build_object('id', v.id, 'nome', v.nome, 'categoria', v.nome, 'valor', v.valor, 'curso', '', 'tipoCurso', '', 'unidade', '', 'estado', 'ativo', 'observacoes', '')
from (values ('emo_n60_observacao', 'Estágio de Observação', 22000), ('emo_n60_modulo', 'Actualização de Módulo', 10000), ('emo_n60_recurso', 'Exame de Recurso', 5500),
  ('emo_n60_segunda', 'Segunda Chamada', 5500), ('emo_n60_multa', 'Multa', 2000), ('emo_n60_falta', 'Falta ao Estágio', 250)) v(id, nome, valor)
where not exists (select 1 from public.emolumentos e where public.aa_norm(e.dados->>'nome') = public.aa_norm(v.nome))
on conflict (id) do nothing;
commit;
