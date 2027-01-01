"use strict";
const test = require("node:test"), assert = require("node:assert");
const O = require("../js/operacao.js");
const P = (x) => Object.assign({ id: "p" + Math.random(), data: "2027-01-05T10:00:00", valorPago: 12500, unidade: "Zango 2", recibo: "R1", estudanteNome: "Ana", formaPagamento: "Depósito", confirmado: true }, x);

test("semana anterior vai de segunda a domingo, em qualquer dia", () => {
  assert.deepEqual(O.semanaAnterior("2027-01-11"), { de: "2027-01-04", ate: "2027-01-10" });
  assert.deepEqual(O.semanaAnterior("2027-01-17"), { de: "2027-01-04", ate: "2027-01-10" });
  assert.deepEqual(O.semanaAnterior("2027-01-01"), { de: "2026-12-21", ate: "2026-12-27" });
});
test("alertas: confirmação com mais de um dia, fecho em falta, anulado, devolução e transferência", () => {
  const l = O.alertas({ hoje: "2027-01-07", agora: "2027-01-07T12:00:00", cursos: [],
    pagamentos: [P({ confirmado: false }), P({ data: "2027-01-07T09:00:00", confirmado: false }), P({ anulado: true, valorPago: 0, valorOriginal: 5000, anuladoEm: "2027-01-06T10:00:00", anuladoPor: "Dir", motivoAnulacao: "engano" })],
    registos: [{ tipo: "devolucao", valor: 1000, data: "2027-01-06", motivo: "x" }], fechos: [], transferencias: [{ estado: "Pedida", nome: "Ana", origem: "Viana", destino: "Zango 2" }] });
  assert.deepEqual(l.map((a) => a.tipo), ["confirmar", "fecho", "anulado", "devolucao", "transferencia"]);
  assert.match(l[0].titulo, /^1 pagamento /);
});
test("sem nada por tratar não há alertas", () => assert.deepEqual(O.alertas({ hoje: "2027-01-07", pagamentos: [], registos: [], fechos: [], cursos: [] }), []));
test("resumo: cada kwanza conta uma vez, também sem unidade, e o total é a soma", () => {
  const r = O.resumoSemanal({ de: "2027-01-04", ate: "2027-01-10", unidades: ["Zango 2", "Viana"],
    pagamentos: [P(), P({ valorPago: 5000, confirmado: false }), P({ unidade: "Viana", valorPago: 7000 }), P({ unidade: "", valorPago: 300 }), P({ data: "2027-01-11T08:00:00" }), P({ anulado: true, valorPago: 0, valorOriginal: 900, anuladoEm: "2027-01-05" })],
    registos: [{ tipo: "despesa", data: "2027-01-06", unidade: "Zango 2", valor: 2500 }, { tipo: "indicacao", estado: "Pago", data: "2026-11-02", dataPagamento: "2027-01-06", unidade: "Cazenga", valorBonus: 1000 },
      { tipo: "colocacao", estudanteId: "e1", estado: "Colocado" }, { tipo: "presenca", contexto: "estagio", estudanteId: "e1", data: "2027-01-06", estado: "Falta" }],
    estudantes: [{ id: "e1", unidade: "Zango 2", estado: "ativo", dataMatricula: "2027-01-05" }, { id: "e2", unidade: "Zango 2", estado: "desistente" }],
    situacao: () => ({ divida: 14500, multas: 2000 }) });
  const z = r.unidades[0];
  assert.deepEqual([z.recebido, z.porConfirmar, z.saidas, z.saldo, z.activos, z.devedores, z.divida, z.multas, z.estagios, z.faltasEstagio, z.matriculas], [12500, 5000, 2500, 10000, 1, 1, 14500, 2000, 1, 1, 1]);
  assert.equal(r.total.recebido, 12500 + 7000 + 300);
  assert.equal(r.total.saidas, 3500);
  assert.equal(r.anulados.length, 1);
});
test("horário: turma, professor e sala não se sobrepõem; encostado pode", () => {
  const t = [{ nome: "A", unidade: "Viana" }, { nome: "B", unidade: "Viana" }, { nome: "C", unidade: "Zango 2" }];
  const o = [{ turma: "A", dia: "Segunda", inicio: "08:00", fim: "10:00", disciplina: "Ética", professor: "Rui", sala: "1" }];
  const n = (x) => O.conflitoHorario(Object.assign({ turma: "B", dia: "Segunda", inicio: "09:00", fim: "11:00", professor: "", sala: "" }, x), o, t);
  assert.equal(n({}), ""); assert.match(n({ turma: "A" }), /já tem Ética/); assert.match(n({ professor: "rui" }), /já dá aula/);
  assert.match(n({ sala: "1" }), /ocupada/); assert.equal(n({ turma: "C", sala: "1" }), ""); assert.equal(n({ turma: "A", inicio: "10:00" }), ""); assert.match(n({ fim: "09:00" }), /fim/);
});

test("fecho em falta conta por unidade", () => {
  const pag = (u) => ({ data: "2027-01-06T10:00:00", unidade: u, confirmado: true });
  const l = O.alertas({ hoje: "2027-01-07", pagamentos: [pag("Zango 2"), pag("Viana")], registos: [], cursos: [], fechos: [{ data: "2027-01-06", funcionario: "Todos", unidade: "Zango 2" }] });
  assert.equal(l.length, 1);
  assert.match(JSON.stringify(l[0]), /Viana/);
  assert.doesNotMatch(JSON.stringify(l[0]), /Zango/);
});
