/* Testes do importador de Excel. Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const I = require("../js/importar.js");

const ex = { cursos: [{ nome: "Curso Médio de Enfermagem" }], unidades: ["Zango 2", "Viana"], formas: ["Depósito", "Transferência"],
  estudantes: [{ id: "e1", matricula: "MIDAS-2026-000001", nome: "Ana", bi: "111111111LA011" }], pagamentos: [{ recibo: "REC-1", referencia: "DEP-9" }] };

test("lê valores, datas e telefones como vêm do Excel", function () {
  assert.strictEqual(I.numero("12.500,00 Kz"), 12500); assert.strictEqual(I.numero("12.500"), 12500); assert.strictEqual(I.numero("12500"), 12500); assert.strictEqual(I.numero(7500), 7500);
  assert.strictEqual(I.data("05/11/2026"), "2026-11-05"); assert.strictEqual(I.data("2026-11-05"), "2026-11-05"); assert.strictEqual(I.data("31/02/2026"), ""); assert.strictEqual(I.data("46331"), "2026-11-05");
  assert.strictEqual(I.telefone("+244 923 000 111"), "923000111");
});

test("reconhece as colunas mesmo com nomes e ordem diferentes", function () {
  const r = I.reconhecer("estudantes", ["Polo", "ALUNO", "Telemóvel", "Curso", "Coluna estranha", "Nº Estudante"]);
  assert.deepStrictEqual([r.mapa.unidade, r.mapa.nome, r.mapa.contacto, r.mapa.curso, r.mapa.matricula], [0, 1, 2, 3, 5]);
  assert.deepStrictEqual(r.ignoradas, ["Coluna estranha"]); assert.deepStrictEqual(r.emFalta, []);
  assert.deepStrictEqual(I.reconhecer("pagamentos", ["Nome", "Valor"]).emFalta, ["N.º de estudante", "Data", "Emolumento", "Forma de pagamento"]);
});

test("estudantes: valida, aponta repetidos e curso ou unidade que não existem", function () {
  const t = I.lerTexto("Nome\tTelefone\tCurso\tUnidade\tBI\tN.º de estudante\n" +
    "Bruno Teste\t923000111\tcurso medio de enfermagem\tzango 2\t\t\n" +          // válida (nomes normalizados)
    "Carla Teste\t92300\tCurso Médio de Enfermagem\tViana\t\t\n" +                 // telefone curto
    "Dário Teste\t923000222\tCurso Inventado\tViana\t\t\n" +                       // curso não existe
    "Ana Outra\t923000333\tCurso Médio de Enfermagem\tViana\t111111111LA011\t\n" +  // BI já existe
    "Bruno Teste\t923000111\tCurso Médio de Enfermagem\tZango 2\t\t\n" +            // repetido no ficheiro
    "Eva Teste\t923000444\tCurso Médio de Enfermagem\tCacuaco\t\t\n");             // unidade não existe
  const r = I.preparar("estudantes", t, ex);
  assert.deepStrictEqual([r.totais.linhas, r.totais.validas, r.totais.erros, r.totais.duplicados], [6, 1, 3, 2]);
  assert.strictEqual(r.validas[0].obj.curso, "Curso Médio de Enfermagem"); assert.strictEqual(r.validas[0].obj.unidade, "Zango 2");
  assert.match(r.erros[1].motivo, /não existe no catálogo/); assert.match(r.duplicados[0].motivo, /BI/);
  assert.ok(I.relatorioErros(r).split("\n").length >= 6);
});

test("pagamentos: liga ao estudante, recusa repetidos e confere o total ao kwanza", function () {
  const t = I.lerTexto('N.º de estudante;Data;Emolumento;Valor (Kz);Forma de pagamento;N.º do recibo;N.º do comprovativo\n' +
    'MIDAS-2026-000001;05/11/2026;Mensalidade;"12.500,00";Depósito;REC-2;\n' +
    'MIDAS-2026-000001;05/12/2026;Mensalidade;12500;deposito;REC-3;\n' +
    'MIDAS-2026-000001;05/12/2026;Mensalidade;12500;Depósito;REC-1;\n' +      // recibo já existe
    'MIDAS-2026-000001;06/12/2026;Mensalidade;12500;Depósito;REC-4;DEP-9\n' +  // comprovativo já usado
    'MIDAS-2026-000999;05/12/2026;Mensalidade;12500;Depósito;REC-5;\n' +      // estudante não existe
    'MIDAS-2026-000001;05/12/2026;Mensalidade;0;Depósito;REC-6;\n' +           // valor inválido
    'MIDAS-2026-000001;05/12/2026;Mensalidade;12500;Cheque;REC-7;\n' +         // forma desconhecida
    'MIDAS-2026-000001;05/11/2026;Mensalidade;12500;Depósito;REC-2;\n');      // repetido no ficheiro
  const r = I.preparar("pagamentos", t, ex);
  assert.deepStrictEqual([r.totais.validas, r.totais.erros, r.totais.duplicados], [2, 3, 3]);
  assert.strictEqual(r.totais.valor, 25000); assert.strictEqual(r.totais.confere, true);
  assert.strictEqual(r.validas[0].obj.estudanteId, "e1"); assert.strictEqual(r.validas[1].obj.forma, "Depósito");
});

test("notas e faltas: limites e opções", function () {
  const n = I.preparar("notas", I.lerTexto("N.º de estudante;Disciplina;Módulo;1.ª prova;Exame\nMIDAS-2026-000001;Anatomia;1;12,5;21\nMIDAS-2026-000001;Ética;1;12;14\n"), ex);
  assert.deepStrictEqual([n.totais.validas, n.totais.erros], [1, 1]);
  const f = I.preparar("faltas", I.lerTexto("N.º de estudante;Data;Aula ou estágio;Situação\nMIDAS-2026-000001;12/11/2026;Aula;Falta\nMIDAS-2026-000001;13/11/2026;Recreio;Falta\n"), ex);
  assert.deepStrictEqual([f.totais.validas, f.totais.erros], [1, 1]);
});

test("os modelos oficiais são reconhecidos pelo próprio importador", function () {
  Object.keys(I.CATEGORIAS).forEach(function (cat) {
    const t = I.lerTexto(I.modelo(cat));
    assert.deepStrictEqual(I.reconhecer(cat, t.cabecalho).emFalta, [], cat);
    assert.strictEqual(I.reconhecer(cat, t.cabecalho).ignoradas.length, 0, cat);
  });
});

test("há dez categorias e cada modelo traz uma linha de EXEMPLO que nunca é importada", function () {
  assert.strictEqual(Object.keys(I.CATEGORIAS).length, 10);
  Object.keys(I.CATEGORIAS).forEach(function (cat) {
    const c = I.CATEGORIAS[cat];
    const linhas = [["GRUPO MIDAS ANGOLA — MIDAS OS"], ["Modelo oficial de importação"], ["Instruções"], c.campos.map((f) => f.rot + (f.req ? " *" : "")), c.exemplo];
    const t = I.tabelaDe(cat, linhas);
    assert.deepStrictEqual(I.reconhecer(cat, t.cabecalho).emFalta, [], cat + ": encontra a linha dos títulos por baixo do cabeçalho institucional");
    assert.strictEqual(t.linhas.length, 0, cat + ": a linha de exemplo fica de fora");
  });
});

test("matrículas, dívidas, estágios, turmas e pessoal: validação e repetidos", function () {
  const ex2 = Object.assign({}, ex, { turmas: [{ nome: "T1" }], colocacoes: [{ estudanteId: "e1", tipoEstagio: "Observação" }], pessoal: [{ nome: "Prof A", contacto: "923000111" }] });
  const m = I.preparar("matriculas", I.lerTexto("N.º de estudante;Módulo;Estado da matrícula;Unidade\nMIDAS-2026-000001;2;Trancado;Viana\nMIDAS-2026-000001;3;Ativo;Viana\nNAO-HA;1;Ativo;Viana\nMIDAS-2026-000001;1;Fugiu;Lua\n"), ex2);
  assert.deepStrictEqual([m.totais.validas, m.totais.duplicados, m.totais.erros], [1, 1, 2]);
  const d = I.preparar("dividas", I.lerTexto("N.º de estudante;Descrição;Valor em dívida (Kz);Data de referência\nMIDAS-2026-000001;Mensalidades;25.000,00;31/12/2026\nMIDAS-2026-000001;Multas;-5;31/12/2026\n"), ex2);
  assert.deepStrictEqual([d.totais.validas, d.totais.erros, d.totais.valor], [1, 1, 25000]);
  const e = I.preparar("estagios", I.lerTexto("N.º de estudante;Tipo de estágio;Hospital;Data de início\nMIDAS-2026-000001;Observação;H1;12/01/2027\nMIDAS-2026-000001;Curricular;H1;12/01/2027\nMIDAS-2026-000001;Passeio;H1;12/01/2027\n"), ex2);
  assert.deepStrictEqual([e.totais.validas, e.totais.duplicados, e.totais.erros], [1, 1, 1]);
  const t = I.preparar("turmas", I.lerTexto("Nome da turma;Curso;Unidade;Início das aulas\nT1;Curso Médio de Enfermagem;Zango 2;04/01/2027\nT2;Curso Médio de Enfermagem;Zango 2;04/01/2027\nT3;Curso X;Zango 2;04/01/2027\n"), ex2);
  assert.deepStrictEqual([t.totais.validas, t.totais.duplicados, t.totais.erros], [1, 1, 1]);
  const p = I.preparar("professores", I.lerTexto("Nome completo;Telefone;Disciplinas\nProf A;923000111;Anatomia\nProf B;923000222;Ética\nProf C;;Ética\n"), ex2);
  assert.deepStrictEqual([p.totais.validas, p.totais.duplicados, p.totais.erros], [1, 1, 1]);
  const f = I.preparar("funcionarios", I.lerTexto("Nome completo;Função;Telefone\nAna B;Secretaria;923000333\nSem Função;;923000444\n"), ex2);
  assert.deepStrictEqual([f.totais.validas, f.totais.erros], [1, 1]);
});

test("turmas: a Secretaria só importa as da sua unidade (N-39)", function () {
  const t = I.lerTexto("Turma\tCurso\tUnidade\tInício das aulas\nT1\tCurso Médio de Enfermagem\tZango 2\t04/01/2027\nT2\tCurso Médio de Enfermagem\tViana\t04/01/2027\n");
  const r = I.preparar("turmas", t, Object.assign({}, ex, { minhaUnidade: "Zango 2" }));
  assert.deepStrictEqual([r.validas.length, r.erros.length], [1, 1]); assert.match(r.erros[0].motivo, /não é a sua/);
  assert.strictEqual(I.preparar("turmas", t, ex).validas.length, 2);
});
