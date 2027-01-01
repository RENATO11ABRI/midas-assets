/* Testes do que o Portal do Estudante mostra. Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const C = require("../js/cobranca.js");
const R = require("../js/regras.js");
const M = require("../js/portal-modelo.js");

const eu = { id: "e1", nome: "Ana Teste", matricula: "MIDAS-2026-000001", curso: "Enfermagem", unidade: "Zango 2", turma: "T1" };
const registos = [
  { tipo: "hospital", id: "h1", nome: "Hospital A" }, { tipo: "hospital", id: "h2", nome: "Hospital B" },
  { tipo: "colocacao", id: "c1", estudanteId: "e1", tipoEstagio: "Observação", hospitalId: "h1", estado: "Em curso", nota: 15, notaPublicada: false },
  { tipo: "colocacao", id: "c2", estudanteId: "e2", tipoEstagio: "Observação", hospitalId: "h2", estado: "Em curso" },
  { tipo: "escala", id: "s1", hospitalId: "h1", dias: "Seg–Sex", turno: "07h–11h", estudantes: ["e1"] },
  { tipo: "nota", estudanteId: "e1", disciplina: "Anatomia", modulo: "1", p1: 12, p2: 12, exame: 12, publicada: true },
  { tipo: "nota", estudanteId: "e1", disciplina: "Ética", modulo: "1", p1: 5, p2: 5, exame: 5, publicada: false },
  { tipo: "nota", estudanteId: "e2", disciplina: "Anatomia", modulo: "1", p1: 20, p2: 20, exame: 20, publicada: true },
  { tipo: "documento", estudanteId: "e2", tipoDocumento: "Certificado", estado: "Entregue" },
  { tipo: "aviso", id: "a1", alvoTipo: "todos", titulo: "Geral", texto: "x", data: "2027-01-02" },
  { tipo: "aviso", id: "a2", alvoTipo: "turma", alvo: "T2", titulo: "Outra turma", texto: "x", data: "2027-01-03" },
  { tipo: "aviso", id: "a3", alvoTipo: "hospital", alvo: "h1", titulo: "Meu hospital", texto: "x", data: "2027-01-04" },
  { tipo: "aviso", id: "a4", alvoTipo: "hospital", alvo: "h2", titulo: "Outro hospital", texto: "x", data: "2027-01-05" }
];
function modelo(plano, extra) {
  return M.construir(Object.assign({ est: eu, plano: plano, bloqueios: R.bloqueios(plano.emAtraso, true), registos: registos, regras: R, cfg: {} }, extra || {}));
}
const emDia = C.plano({ inicioAulas: "2026-10-05", hoje: "2026-11-20", pagamentos: [{ data: "2026-11-05", meses: 1, confirmado: true }] });
const atrasado = C.plano({ inicioAulas: "2026-10-05", hoje: "2026-11-20" });

test("o estudante só vê os seus registos", function () {
  const m = modelo(emDia);
  assert.strictEqual(m.estagios.length, 1);
  assert.strictEqual(m.estagios[0].hospital, "Hospital A");
  assert.strictEqual(m.documentos.length, 0);
  assert.strictEqual(JSON.stringify(m).indexOf("Hospital B"), -1);
  assert.strictEqual(m.notas.disciplinas.every(function (n) { return n.p1 !== 20; }), true);
});

test("só aparecem as notas publicadas; a nota de estágio por publicar fica escondida", function () {
  const m = modelo(emDia);
  assert.deepStrictEqual(m.notas.disciplinas.map(function (n) { return n.disciplina; }), ["Anatomia"]);
  assert.strictEqual(m.estagios[0].nota, null);
});

test("com mensalidade em atraso as notas ficam ocultas", function () {
  const m = modelo(atrasado);
  assert.strictEqual(m.bloqueado, true);
  assert.strictEqual(m.notas.ocultas, true);
  assert.strictEqual(m.notas.disciplinas.length, 0);
  assert.strictEqual(m.pagamentos.estado, "Em atraso");
  assert.strictEqual(m.pagamentos.total, 14500);
});

test("avisos: só os gerais, os da sua turma e os do seu hospital", function () {
  const m = modelo(emDia, { lidos: ["a1"] });
  assert.deepStrictEqual(m.avisos.map(function (a) { return a.titulo; }), ["Meu hospital", "Geral"]);
  assert.strictEqual(m.avisos.filter(function (a) { return a.lido; }).length, 1);
});

test("a escala e as faltas do estágio aparecem; 3 faltas suspendem", function () {
  const tres = registos.concat([1, 2, 3].map(function (d) { return { tipo: "presenca", contexto: "estagio", refId: "c1", estudanteId: "e1", data: String(d), estado: "falta" }; }));
  const m = M.construir({ est: eu, plano: emDia, registos: tres, regras: R, cfg: {} });
  assert.strictEqual(m.estagios[0].escala.turno, "07h–11h");
  assert.strictEqual(m.estagios[0].estado, "Suspenso");
  assert.strictEqual(m.pagamentos.dividaFaltas, 750);
  assert.strictEqual(m.pagamentos.estado, "Valores por pagar");
});

test("o estudante vê todos os seus recibos, com o estado, e nenhum de outro estudante", function () {
  const r = modelo(emDia, { pagamentos: [
    { estudanteId: "e1", recibo: "REC-1", data: "2026-10-01", emolumento: "Inscrição", valorPago: 17500, confirmado: true },
    { estudanteId: "e1", recibo: "REC-2", data: "2026-11-05", emolumento: "Propina", valorPago: 12500, confirmado: false },
    { estudanteId: "e1", recibo: "REC-3", data: "2026-10-02", emolumento: "Propina", valorPago: 0, valorOriginal: 5000, anulado: true },
    { estudanteId: "e2", recibo: "REC-9", data: "2026-11-06", emolumento: "Propina", valorPago: 999, confirmado: true }
  ] }).pagamentos.recibos;
  assert.deepStrictEqual(r.map((x) => [x.recibo, x.valor, x.estado]), [
    ["REC-2", 12500, "A aguardar confirmação"], ["REC-3", 5000, "Anulado"], ["REC-1", 17500, "Confirmado"]]);
});

test("dívida de práticas ou da conta nunca aparece como «Em dia»", function () {
  assert.strictEqual(modelo(emDia).pagamentos.estado, "Em dia");
  const pr = modelo(emDia, { praticas: [{ modulo: "1", divida: 10000, itens: [{ competencia: "2026-11", estado: "Em dívida", valor: 10000 }] }] });
  assert.strictEqual(pr.pagamentos.estado, "Valores por pagar");
  assert.strictEqual(modelo(emDia, { conta: { vencida: 5000 } }).pagamentos.estado, "Valores por pagar");
});
