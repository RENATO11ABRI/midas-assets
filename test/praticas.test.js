// MIDAS-EST-001 — Aulas práticas: um mês pago só cobre um mês com aulas.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const w = (global.window = {});
const s = {};
w.localStorage = { getItem: (k) => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); }, removeItem: (k) => { delete s[k]; }, clear() {} };
w.sessionStorage = w.localStorage; w.addEventListener = function () {};
["data", "utils"].forEach((f) => require("../js/" + f + ".js"));
w.MidasCobranca = require("../js/cobranca.js"); w.MidasPrecos = require("../js/precos.js"); w.MidasFinancas = require("../js/financas.js");
w.MidasRegras = w.MidasRegras || require("../js/regras.js");
w.MidasModulos = w.MidasModulos || require("../js/modulos.js");
require("../js/academico-data.js");
const D = w.MidasData;

const est = (o) => D.saveEstudante(Object.assign({ nome: "TESTE P " + Math.random(), curso: "Curso Médio de Enfermagem", turma: "TP", estado: "ativo", dataMatricula: "2026-10-01", inicioAulas: "2026-10-01" }, o));
const paga = (e, v, conf) => D.savePagamento({ estudanteId: e.id, categoria: "Aula Prática", emolumento: "Aula Prática", valorPago: v, data: "2026-10-05T10:00:00", confirmado: conf !== false });
const aula = (data, turma) => D.saveRegisto({ tipo: "pratica", turma: turma || "TP", modulo: "1", data, conteudo: "x" });

test("cada mês com práticas gasta um mês pago", () => {
  D.load().emolumentos.forEach((x) => { if (x.nome === "Aula Prática") x.valor = 10000; });
  const e = est(), delegado = est({ delegado: true }), semPagar = est();
  paga(e, 10000); paga(delegado, 17000); // dois meses com 15% de desconto
  aula("2026-10-10"); aula("2026-10-17"); aula("2026-11-07"); aula("2026-11-08", "OUTRA");
  assert.strictEqual(D.praticasDe(semPagar, "2026-10-10").livre, false);
  assert.strictEqual(D.praticasDe(e, "2026-10-17").livre, true);   // a segunda aula do mesmo mês não gasta outro
  assert.strictEqual(D.praticasDe(e, "2026-11-07").livre, false);  // Novembro exige outro pagamento
  assert.strictEqual(D.praticasDe(delegado, "2026-11-07").livre, true);
  assert.strictEqual(D.praticasDe(delegado, "2026-12-05").livre, false);
});

test("pagamento por confirmar não conta; aulas antes de entrar na turma também não", () => {
  const e = est({ inicioAulas: "2026-11-01" });
  paga(e, 10000, false);
  assert.strictEqual(D.praticasDe(e, "2026-11-07").livre, false);
  paga(e, 10000);
  assert.deepStrictEqual(D.praticasDe(e, "2026-11-07"), { pagos: 1, gastos: 0, livre: true });
});
