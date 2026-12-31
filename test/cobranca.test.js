/* Testes da cobrança mensal. Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const C = require("../js/cobranca.js");

test("a 1.ª mensalidade vence no dia 10 do mês seguinte ao início das aulas", function () {
  const r = C.plano({ inicioAulas: "2026-10-05", hoje: "2026-10-20" });
  assert.strictEqual(r.itens.length, 18);
  assert.strictEqual(r.itens[0].vencimento, "2026-11-10");
  assert.strictEqual(r.itens[17].vencimento, "2028-04-10");
  assert.strictEqual(r.total, 0);
  assert.strictEqual(r.bloqueado, false);
  assert.strictEqual(r.proximoVencimento, "2026-11-10");
});

test("dia 10 ao fim de semana passa o prazo para a segunda-feira", function () {
  assert.strictEqual(C.limite(2026, 9), "2026-10-12");  // 10 Out 2026 é sábado
  assert.strictEqual(C.limite(2027, 0), "2027-01-11");  // 10 Jan 2027 é domingo
  assert.strictEqual(C.limite(2026, 10), "2026-11-10"); // 10 Nov 2026 é terça
});

test("no próprio dia do prazo ainda não há multa nem bloqueio", function () {
  const r = C.plano({ inicioAulas: "2026-10-05", hoje: "2026-11-10" });
  assert.strictEqual(r.emAtraso, 0);
  assert.strictEqual(r.total, 0);
});

test("no dia seguinte ao prazo: uma multa e bloqueio", function () {
  const r = C.plano({ inicioAulas: "2026-10-05", hoje: "2026-11-11" });
  assert.strictEqual(r.emAtraso, 1);
  assert.strictEqual(r.itens[0].multas, 1);
  assert.strictEqual(r.dividaMensalidades, 12500);
  assert.strictEqual(r.dividaMultas, 2000);
  assert.strictEqual(r.total, 14500);
  assert.strictEqual(r.bloqueado, true);
  assert.strictEqual(r.suspenso, false);
});

test("a multa repete todos os meses e 2 mensalidades em atraso suspendem", function () {
  // Hoje 15 Jan 2027: Nov (3 multas: Nov, Dez, Jan), Dez (2), Jan (1; prazo 11 Jan).
  const r = C.plano({ inicioAulas: "2026-10-05", hoje: "2027-01-15" });
  assert.strictEqual(r.emAtraso, 3);
  assert.deepStrictEqual(r.itens.slice(0, 3).map(function (i) { return i.multas; }), [3, 2, 1]);
  assert.strictEqual(r.dividaMensalidades, 37500);
  assert.strictEqual(r.dividaMultas, 12000);
  assert.strictEqual(r.suspenso, true);
});

test("pagamento confirmado dentro do prazo não gera multa", function () {
  const r = C.plano({
    inicioAulas: "2026-10-05", hoje: "2026-11-20",
    pagamentos: [{ data: "2026-11-09", meses: 1, confirmado: true }]
  });
  assert.strictEqual(r.itens[0].estado, "Paga");
  assert.strictEqual(r.total, 0);
  assert.strictEqual(r.bloqueado, false);
});

test("pagar atrasado fixa a multa na data do pagamento", function () {
  const r = C.plano({
    inicioAulas: "2026-10-05", hoje: "2027-03-01",
    pagamentos: [{ data: "2026-11-25", meses: 1, confirmado: true }]
  });
  assert.strictEqual(r.itens[0].estado, "Paga");
  assert.strictEqual(r.itens[0].multas, 1);
  // Ficam em atraso Dez, Jan e Fev.
  assert.strictEqual(r.emAtraso, 3);
});

test("multas pagas abatem à dívida de multas", function () {
  const r = C.plano({
    inicioAulas: "2026-10-05", hoje: "2026-11-28", multasPagas: 2000,
    pagamentos: [{ data: "2026-11-25", meses: 1, confirmado: true }]
  });
  assert.strictEqual(r.multasGeradas, 2000);
  assert.strictEqual(r.dividaMultas, 0);
  assert.strictEqual(r.total, 0);
});

test("pagamento por confirmar não bloqueia, não suspende e não gera multa nova", function () {
  const r = C.plano({
    inicioAulas: "2026-10-05", hoje: "2027-01-15",
    pagamentos: [{ data: "2026-11-11", meses: 3, confirmado: false }]
  });
  assert.strictEqual(r.aguardarConfirmacao, 3);
  assert.strictEqual(r.emAtraso, 0);
  assert.strictEqual(r.bloqueado, false);
  assert.strictEqual(r.suspenso, false);
  assert.strictEqual(r.itens[0].multas, 1); // já estava 1 dia em atraso quando pagou
  assert.strictEqual(r.itens[1].multas, 0);
  assert.strictEqual(r.itens[0].estado, "A aguardar confirmação");
});

test("meses adiantados ficam pagos sem limite", function () {
  const r = C.plano({
    inicioAulas: "2026-10-05", hoje: "2027-06-30",
    pagamentos: [{ data: "2026-10-20", meses: 18, confirmado: true }]
  });
  assert.strictEqual(r.itens.every(function (i) { return i.estado === "Paga"; }), true);
  assert.strictEqual(r.total, 0);
});

test("matrícula trancada deixa de gerar mensalidades e mantém a dívida anterior", function () {
  const r = C.plano({ inicioAulas: "2026-10-05", hoje: "2027-06-01", trancadoEm: "2026-12-20" });
  assert.strictEqual(r.itens.length, 2); // Nov e Dez
  assert.strictEqual(r.dividaMensalidades, 25000);
});

test("sem data de início não há plano", function () {
  const r = C.plano({ inicioAulas: "" });
  assert.strictEqual(r.itens.length, 0);
  assert.strictEqual(r.total, 0);
});

test("feriado conta como fim de semana para o prazo", function () {
  // 10 Nov 2026 é terça; se for feriado, o prazo passa para quarta, dia 11.
  assert.strictEqual(C.limite(2026, 10, ["2026-11-10"]), "2026-11-11");
  // Feriado na sexta 10 Set 2027: salta sábado e domingo, prazo na segunda 13.
  assert.strictEqual(C.limite(2027, 8, ["2027-09-10"]), "2027-09-13");
  // Sábado 10 Out 2026 e feriado na segunda 12: prazo na terça 13.
  assert.strictEqual(C.limite(2026, 9, ["2026-10-12"]), "2026-10-13");
  const semFeriado = C.plano({ inicioAulas: "2026-10-05", hoje: "2026-11-11" });
  const comFeriado = C.plano({ inicioAulas: "2026-10-05", hoje: "2026-11-11", feriados: ["2026-11-10"] });
  assert.strictEqual(semFeriado.bloqueado, true);
  assert.strictEqual(comFeriado.bloqueado, false);
  assert.strictEqual(comFeriado.total, 0);
});
