/* Testes das regras académicas e de estágio. Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const R = require("../js/regras.js");

test("preços de omissão e desconto de 15% do delegado", function () {
  assert.strictEqual(R.preco("Observação", {}), 22000);
  assert.strictEqual(R.preco("Preliminar", {}), 35000);
  assert.strictEqual(R.preco("Curricular", {}), 70000);
  assert.strictEqual(R.preco("Uniforme", { delegado: true }), 17000);
  assert.strictEqual(R.preco("Aula prática", { delegado: true }), 8500);
  assert.strictEqual(R.preco("Curricular", { delegado: true }), 59500);
  // Sem desconto fora dos artigos abrangidos.
  assert.strictEqual(R.preco("Fascículo", { delegado: true }), 18000);
  assert.strictEqual(R.preco("Exame de recurso", { delegado: true }), 5500);
});

test("os preços das configurações substituem os de omissão", function () {
  assert.strictEqual(R.preco("Observação", {}, { precos: { "Observação": 25000 } }), 25000);
});

test("só é colocado quem tem o estágio todo pago e confirmado", function () {
  const a = R.podeColocar({ tipo: "Preliminar", estudante: { estado: "activo" }, pagoConfirmado: 20000, mensalidadesEmAtraso: 0 });
  assert.strictEqual(a.pode, false);
  const b = R.podeColocar({ tipo: "Preliminar", estudante: { estado: "activo" }, pagoConfirmado: 35000, mensalidadesEmAtraso: 0 });
  assert.strictEqual(b.pode, true);
});

test("mensalidade em atraso impede a colocação", function () {
  const r = R.podeColocar({ tipo: "Observação", estudante: { estado: "activo" }, pagoConfirmado: 22000, mensalidadesEmAtraso: 1 });
  assert.strictEqual(r.pode, false);
  assert.deepStrictEqual(r.motivos, ["Mensalidade em atraso"]);
});

test("o delegado é colocado com o valor já com desconto", function () {
  const r = R.podeColocar({ tipo: "Observação", estudante: { estado: "activo", delegado: true }, pagoConfirmado: 18700, mensalidadesEmAtraso: 0 });
  assert.strictEqual(r.valorDevido, 18700);
  assert.strictEqual(r.pode, true);
});

test("a excepção autorizada precisa de nome e nota", function () {
  const sem = R.podeColocar({ tipo: "Curricular", estudante: {}, pagoConfirmado: 0, excepcao: { autorizadoPor: "Director" } });
  assert.strictEqual(sem.pode, false);
  const com = R.podeColocar({ tipo: "Curricular", estudante: {}, pagoConfirmado: 0, excepcao: { autorizadoPor: "Director", nota: "Paga até dia 20" } });
  assert.strictEqual(com.pode, true);
  assert.strictEqual(com.porExcepcao, true);
});

test("estudante suspenso não é colocado, nem com excepção de pagamento", function () {
  const r = R.podeColocar({ tipo: "Observação", estudante: { estado: "suspenso" }, pagoConfirmado: 22000, excepcao: { autorizadoPor: "Director", nota: "x" } });
  assert.strictEqual(r.pode, false);
});

test("faltas: a justificada conta, cada falta custa 250 Kz e à 3.ª o estágio fica suspenso", function () {
  const duas = R.faltasEstagio([{ estado: "presente" }, { estado: "falta" }, { estado: "falta justificada" }]);
  assert.strictEqual(duas.faltas, 2);
  assert.strictEqual(duas.aCobrar, 500);
  assert.strictEqual(duas.suspenso, false);
  assert.strictEqual(duas.restam, 1);
  const tres = R.faltasEstagio([{ estado: "falta" }, { estado: "falta" }, { estado: "falta justificada" }]);
  assert.strictEqual(tres.suspenso, true);
  assert.strictEqual(tres.aCobrar, 750);
});

test("nota final é a média de P1, P2 e exame", function () {
  assert.deepStrictEqual(R.notaDisciplina({ p1: 12, p2: 10, exame: 14 }), { media: 12, final: 12, estado: "Aprovado", recurso: false });
  assert.strictEqual(R.notaDisciplina({ p1: 12, p2: 10 }).estado, "Em curso");
  assert.strictEqual(R.notaDisciplina({ p1: 0, p2: 10, exame: 20 }).estado, "Aprovado");
});

test("média abaixo de 10 vai a recurso, e a nota do recurso decide", function () {
  const r = R.notaDisciplina({ p1: 8, p2: 9, exame: 10 });
  assert.strictEqual(r.media, 9);
  assert.strictEqual(r.estado, "Recurso");
  assert.strictEqual(R.notaDisciplina({ p1: 8, p2: 9, exame: 10, recurso: 11 }).estado, "Aprovado");
  assert.strictEqual(R.notaDisciplina({ p1: 8, p2: 9, exame: 10, recurso: 7 }).estado, "Reprovado");
});

test("passagem de módulo exige as quatro condições", function () {
  const ok = R.podePassarModulo({ actualizacaoPaga: true, mensalidadesEmAtraso: 0, estagioConcluido: true, notas: [{ estado: "Aprovado" }] });
  assert.strictEqual(ok.pode, true);
  const nao = R.podePassarModulo({ actualizacaoPaga: false, mensalidadesEmAtraso: 1, estagioConcluido: false, notas: [{ estado: "Recurso" }] });
  assert.strictEqual(nao.pode, false);
  assert.strictEqual(nao.motivos.length, 4);
});

test("bloqueios do estudante em atraso e da aula prática por pagar", function () {
  assert.deepStrictEqual(R.bloqueios(1, true), { aulas: true, provas: true, colocacaoEstagio: true, aulaPratica: true, notasOcultas: true });
  assert.deepStrictEqual(R.bloqueios(0, false), { aulas: false, provas: false, colocacaoEstagio: false, aulaPratica: true, notasOcultas: false });
  assert.deepStrictEqual(R.bloqueios(0, true), { aulas: false, provas: false, colocacaoEstagio: false, aulaPratica: false, notasOcultas: false });
});

test("certificado só se levanta sem dívidas", function () {
  assert.strictEqual(R.podeLevantarCertificado(0), true);
  assert.strictEqual(R.podeLevantarCertificado(2000), false);
});
