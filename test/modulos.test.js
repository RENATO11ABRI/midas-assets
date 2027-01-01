/* Regras das práticas por mês, passagem de módulo, indicação e resultado. node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert");
const M = require("../js/modulos.js"), F = require("../js/financas.js");
const cfg = { praticas: { "enfermagem|1": { meses: 2, inicio: 2 } } };
const base = { curso: "Enfermagem", modulo: "1", inicioModulo: "2026-10-05", hoje: "2026-12-15", cfg: cfg, valor: 10000 };

test("práticas: só os meses definidos contam, e a partir do mês definido", function () {
  const p = M.planoPraticas(base);
  assert.deepStrictEqual(p.itens.map(i => i.competencia + " " + i.estado), ["2026-11 Em dívida", "2026-12 Em dívida"]); assert.strictEqual(p.divida, 20000);
  assert.strictEqual(M.planoPraticas(Object.assign({}, base, { pagas: [{ competencia: "2026-11", confirmado: true }, { competencia: "2026-12", confirmado: false }] })).divida, 0);
});
test("práticas sem definição do Director: por configurar, sem dívida inventada", function () {
  const p = M.planoPraticas(Object.assign({}, base, { cfg: {} })); assert.strictEqual(p.porConfigurar, true); assert.strictEqual(p.divida, 0);
});
test("práticas: mês repetido, meio mês, mês fora do módulo e mês a mais são recusados", function () {
  const pagas = [{ competencia: "2026-11", confirmado: true, recibo: "R1" }], c = x => M.competenciasPratica(Object.assign({}, base, { pagas: pagas }, x));
  assert.match(c({ total: 10000, mes: "2026-11" }).erro, /R1/); assert.match(c({ total: 5000 }).erro, /inteiro/); assert.match(c({ total: 10000, mes: "2027-03" }).erro, /não faz parte/); assert.match(c({ total: 20000 }).erro, /2 mês/);
  assert.deepStrictEqual(c({ total: 10000 }).competencias, ["2026-12"]);
});
test("passagem: cada requisito em falta é dito pelo nome; o 3.º módulo leva à conclusão sem actualização", function () {
  const o = { modulo: "1", notas: [{ disciplina: "Anatomia", estado: "Aprovado" }], disciplinasPrevistas: ["Anatomia", "Ética"], estagioConcluido: false, actualizacaoPaga: false, mensalidadesEmAtraso: 1, praticasEmDivida: 1 };
  const r = M.avaliarPassagem(o); assert.strictEqual(r.pode, false); assert.strictEqual(r.motivos.length, 5); assert.match(r.motivos.join("|"), /Sem nota: Ética/);
  const f = M.avaliarPassagem({ modulo: "3", notas: [{ disciplina: "Defesa", estado: "Aprovado" }], estagioConcluido: true }); assert.strictEqual(f.pode, true); assert.strictEqual(f.para, "Concluído");
});
test("5.800.000 de receita menos 20 bónus de 10.000 dá 5.600.000; transferência interna não conta; anulado não conta", function () {
  const pagamentos = [{ data: "2027-01-01", valorPago: 5800000, confirmado: true, recibo: "R1", unidade: "Zango 2" }, { data: "2027-01-01", valorPago: 0, valorOriginal: 9000, anulado: true, recibo: "R2" }];
  const registos = Array.from({ length: 20 }, (_, i) => ({ tipo: "indicacao", estado: "Pago", dataPagamento: "2027-01-01", valorBonus: 10000, unidade: "Zango 2", id: "i" + i }))
    .concat([{ tipo: "indicacao", estado: "Aprovada", valorBonus: 10000 }, { tipo: "transferencia", data: "2027-01-01", valor: 400000 }, { tipo: "despesa", data: "2027-01-01", valor: 7000, anulado: true }]);
  const c = F.caixa(F.movimentos({ pagamentos, registos })); assert.strictEqual(c.entradas, 5800000); assert.strictEqual(c.bonus, 200000); assert.strictEqual(c.saldo, 5600000); assert.strictEqual(c.transferencias, 400000);
});
test("indicação: um só bónus por inscrição, e só depois de confirmada", function () {
  const a = { tipo: "indicacao", id: "1", quemIndicou: "A", indicadoId: "e1", valorBonus: 10000 };
  assert.match(F.validarIndicacao({ quemIndicou: "B", indicadoId: "e1", valorBonus: 10000 }, [a]), /já tem/); assert.strictEqual(F.validarIndicacao({ quemIndicou: "B", indicadoId: "e2", valorBonus: 10000 }, [a]), "");
  assert.match(F.podeAprovarIndicacao(a, false), /confirmada/); assert.strictEqual(F.podeAprovarIndicacao(a, true), "");
});
