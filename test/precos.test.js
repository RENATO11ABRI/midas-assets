/* Tabela de preços da mensalidade. Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const P = require("../js/precos.js");
const C = require("../js/cobranca.js");

const curso = { id: "c1", nome: "Enfermagem", valorMensalidade: 12500 };
const ana = { id: "e1", unidade: "Zango 2", geracao: "Midas27" };
const regra = (o) => Object.assign({ id: "r" + Math.random(), cursoId: "c1", valor: 13500, vigenteDe: "2027-01-01", estado: "Confirmado", confirmadoEm: "2027-01-01T08:00:00" }, o);
const plano = (regras, pagamentos, o) => {
  o = o || {};
  return C.plano({
    inicioAulas: o.inicio || "2026-12-01", hoje: o.hoje || "2027-07-20", nMeses: 18, multa: 2000, pagamentos,
    precoDe: (n, vencimento, quando) => P.precoDoMes({ curso: o.curso || curso, estudante: o.est || ana, regras, n, vencimento, quando, mesesPorModulo: 6 })
  });
};
const pag = (data, valor) => ({ data, valor, quando: data + "T10:00:00", confirmado: true });

test("sem regras vale a mensalidade do curso; curso sem preço fica por configurar e não gera dívida", () => {
  assert.strictEqual(plano([], []).itens[0].valor, 12500);
  const p = plano([], [pag("2027-01-05", 12500)], { curso: { id: "c9", valorMensalidade: 0 } });
  assert.strictEqual(p.total, 0);
  assert.strictEqual(p.emAtraso, 0);
  assert.ok(p.itens.every((i) => i.estado === "Preço por configurar"));
});

test("uma regra por confirmar não muda nada", () => {
  assert.strictEqual(plano([regra({ estado: "Por confirmar" })], []).itens[0].valor, 12500);
});

test("preço por módulo: 6 meses a cada valor", () => {
  const p = plano([regra({ modulo: "2", valor: 13500 }), regra({ modulo: "3", valor: 15000 })], []);
  assert.deepStrictEqual([1, 6, 7, 12, 13, 18].map((n) => p.itens[n - 1].valor), [12500, 12500, 13500, 13500, 15000, 15000]);
});

test("a regra mais específica ganha: estudante, módulo, geração, unidade, curso", () => {
  const rs = [regra({ valor: 1 }), regra({ valor: 2, unidade: "Zango 2" }), regra({ valor: 3, geracao: "midas27" }), regra({ valor: 4, modulo: "1" }), regra({ valor: 5, estudanteId: "e1" })];
  for (let n = rs.length; n > 0; n--) assert.strictEqual(plano(rs.slice(0, n), []).itens[0].valor, n);
  assert.strictEqual(plano([rs[1], rs[2], rs[4]], [], { est: { id: "e2", unidade: "Viana", geracao: "Midas26" } }).itens[0].valor, 12500);
});

test("subir o preço não reabre meses pagos nem muda meses que venceram antes", () => {
  const rs = [regra({ vigenteDe: "2027-06-01", confirmadoEm: "2027-05-20T09:00:00" })];
  const pagos = ["2027-01-05", "2027-02-05", "2027-03-05", "2027-04-05", "2027-05-05"].map((d) => pag(d, 12500));
  const p = plano(rs, pagos, { hoje: "2027-06-08" });
  assert.strictEqual(p.total, 0);
  assert.strictEqual(p.itens[5].valor, 13500);
  assert.strictEqual(plano(rs, [], { hoje: "2027-05-12" }).itens[4].valor, 12500);
});

test("meses pagos adiantados mantêm o preço do dia do pagamento", () => {
  const rs = [regra({ vigenteDe: "2027-03-01", confirmadoEm: "2027-02-15T09:00:00" })];
  const p = plano(rs, [pag("2027-01-05", 75000)], { hoje: "2027-06-08" });
  assert.strictEqual(p.itens.filter((i) => i.estado === "Paga").length, 6);
  assert.strictEqual(p.total, 0);
});

test("pagar o preço antigo depois da subida não cobre o mês", () => {
  const rs = [regra({ vigenteDe: "2027-01-01" })];
  assert.strictEqual(plano(rs, [pag("2027-01-05", 12500)], { hoje: "2027-01-08" }).itens[0].estado, "A vencer");
  assert.strictEqual(plano(rs, [pag("2027-01-05", 13500)], { hoje: "2027-01-08" }).itens[0].estado, "Paga");
});

test("um pagamento que atravessa dois módulos soma os dois preços", () => {
  const rs = [regra({ modulo: "2", valor: 13500 })];
  const p = plano(rs, [pag("2027-01-05", 6 * 12500 + 13500)]);
  assert.strictEqual(p.itens.filter((i) => i.estado === "Paga").length, 7);
});

test("revogar vale daí em diante; os meses anteriores ficam como estavam", () => {
  const rs = [regra({ revogadoEm: "2027-03-20T10:00:00", revogadoDesde: "2027-04-01" })];
  const p = plano(rs, []);
  assert.deepStrictEqual(p.itens.slice(0, 5).map((i) => i.valor), [13500, 13500, 13500, 12500, 12500]);
});

test("excepção com data final e isenção a zero", () => {
  const p = plano([regra({ estudanteId: "e1", valor: 0, vigenteAte: "2027-02-28" })], [pag("2027-03-05", 12500)], { hoje: "2027-03-20" });
  assert.deepStrictEqual(p.itens.slice(0, 4).map((i) => i.estado), ["Isento", "Isento", "Paga", "A vencer"]);
  assert.strictEqual(p.total, 0);
});

test("histórico do próprio curso também conta", () => {
  const c = { id: "c1", valorMensalidade: 13500, vigenteDesde: "2027-06-01", historicoPrecos: [{ em: "2027-05-20T09:00:00", antes: { valorMensalidade: 12500, vigenteDesde: "" } }] };
  const p = plano([], [pag("2027-01-05", 12500)], { curso: c });
  assert.strictEqual(p.itens[0].estado, "Paga");
  assert.deepStrictEqual(p.itens.slice(1, 7).map((i) => i.valor), [12500, 12500, 12500, 12500, 13500, 13500]);
});

test("validação das regras", () => {
  const ok = { cursoId: "c1", valor: 13500, vigenteDe: "2027-02-01" };
  assert.strictEqual(P.validar(ok, [], 0), "");
  assert.match(P.validar({ ...ok, valor: 0 }, [], 0), /maior que zero/);
  assert.match(P.validar({ ...ok, vigenteDe: "" }, [], 0), /data/);
  assert.match(P.validar({ ...ok, modulo: "2" }, [], 0), /quantos meses/);
  assert.match(P.validar({ ...ok, estudanteId: "e1" }, [], 0), /motivo/);
  assert.match(P.validar(ok, [regra({ vigenteDe: "2027-02-01" })], 0), /Já existe/);
  assert.strictEqual(P.validar(ok, [regra({ vigenteDe: "2027-02-01", revogadoEm: "2027-01-02" })], 0), "");
});
