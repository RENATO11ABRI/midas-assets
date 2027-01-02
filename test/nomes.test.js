/* Mudar o nome de uma turma ou de uma disciplina não solta nada (N-63) e a turma grava-se inteira (N-64). Corre com: node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert");
const w = (global.window = {}), s = {};
w.localStorage = { getItem: (k) => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); }, removeItem: (k) => { delete s[k]; }, clear() {} };
w.sessionStorage = w.localStorage; w.addEventListener = function () {};
["data", "utils"].forEach((f) => require("../js/" + f + ".js"));
w.MidasCobranca = require("../js/cobranca.js"); w.MidasPrecos = require("../js/precos.js"); w.MidasFinancas = require("../js/financas.js"); w.MidasRegras = w.MidasRegras || require("../js/regras.js");
require("../js/academico-data.js");
const D = w.MidasData, [c1, c2] = D.cursos().filter((c) => c.nome).slice(0, 2);
const est = (curso) => D.saveEstudante({ nome: "TESTE " + Math.random(), curso: curso.nome, unidade: "Viana", estado: "ativo", dataMatricula: "2026-10-01" });
const turma = (nome, curso, ids, x) => D.gravarTurma(Object.assign({ tipo: "turma", nome, curso: curso.nome, unidade: "Viana", modulo: "1", inicioAulas: "2026-10-01", estudantes: ids, delegadoId: ids[0] }, x));

test("N-63: a turma muda de nome e leva estudantes, notas, presenças, provas, horário e avisos; os documentos ficam", async () => {
  const a = est(c1), b = est(c1), t = await turma("TESTE T1", c1, [a.id, b.id]);
  const l = [{ tipo: "nota", estudanteId: a.id, disciplina: "X", modulo: "1", p1: 15 }, { tipo: "presenca", contexto: "aula", estudanteId: a.id, data: "2026-10-05", estado: "Falta" }, { tipo: "provas", disciplina: "X", data: "2026-11-01" }, { tipo: "horario", disciplina: "X", dia: "Segunda", inicio: "08:00", fim: "10:00" }].map((r) => D.saveRegisto(Object.assign(r, { turma: "TESTE T1" })));
  const av = D.saveRegisto({ tipo: "aviso", titulo: "A", alvoTipo: "turma", alvo: "TESTE T1" }), doc = D.saveRegisto({ tipo: "documento", turma: "TESTE T1", estudanteId: a.id });
  const r = await D.renomearRegisto(t.id, "TESTE T1 nova");
  assert.deepStrictEqual(r, { estudantes: 2, registos: 5 });
  l.forEach((x) => assert.strictEqual(D.registoById(x.id).turma, "TESTE T1 nova"));
  assert.strictEqual(D.registoById(l[0].id).p1, 15);
  assert.strictEqual(D.registoById(av.id).alvo, "TESTE T1 nova");
  assert.strictEqual(D.registoById(doc.id).turma, "TESTE T1");
  assert.ok(D.referenciasRegisto(t.id).total >= 5);
  await turma("TESTE T2", c1, [est(c1).id]);
  await assert.rejects(D.renomearRegisto(t.id, "teste t2"), /Já existe/);
});
test("N-64: mudar nome e tirar um estudante no mesmo formulário não deixa ninguém na turma antiga", async () => {
  const a = est(c1), b = est(c1), t = await turma("TESTE T3", c1, [a.id, b.id]);
  await D.gravarTurma(Object.assign({}, t, { nome: "TESTE T3b", estudantes: [b.id], delegadoId: b.id }));
  assert.strictEqual(D.estudanteById(a.id).turma, ""); assert.strictEqual(D.estudanteById(a.id).delegado, false);
  assert.strictEqual(D.estudanteById(b.id).turma, "TESTE T3b"); assert.strictEqual(D.estudanteById(b.id).delegado, true);
  assert.deepStrictEqual(D.registoById(t.id).nomesAnteriores, ["TESTE T3"]);
});
test("N-63: a disciplina muda só no seu curso", async () => {
  const d1 = D.saveRegisto({ tipo: "disciplina", nome: "TESTE Anatomia", curso: c1.nome, modulo: "1" }); D.saveRegisto({ tipo: "disciplina", nome: "TESTE Anatomia", curso: c2.nome, modulo: "1" });
  const n = [c1, c2].map((c) => D.saveRegisto({ tipo: "nota", estudanteId: est(c).id, disciplina: "teste anatomia", modulo: "1", p1: 12 }));
  await D.renomearRegisto(d1.id, "TESTE Anatomia I");
  assert.deepStrictEqual(n.map((x) => D.registoById(x.id).disciplina), ["TESTE Anatomia I", "teste anatomia"]);
});
test("N-63: a unidade muda de nome; estudantes e filtros seguem, o pagamento guarda o nome da época", async () => {
  if (D.db().unidades.indexOf("Viana") < 0) D.db().unidades.push("Viana");
  const e = est(c1), p = D.savePagamento({ estudanteId: e.id, estudanteNome: e.nome, categoria: "Propina", emolumento: "Mensalidade", valorPago: 12500, data: "2026-12-10T10:00:00", unidade: "Viana", confirmado: true });
  const antes = D.pagamentosDoDia("2026-12-10", "", "Viana").length, r = await D.renomearUnidade("Viana", "Viana Nova");
  assert.ok(r.estudantes >= 1); assert.strictEqual(D.estudanteById(e.id).unidade, "Viana Nova");
  assert.strictEqual(D.pagamentosDoDia("2026-12-10", "", "Viana Nova").length, antes);
  const q = D.pagamentoById(p.id);
  assert.strictEqual(JSON.parse(JSON.stringify(q)).unidade, "Viana"); assert.strictEqual(D.unidadeDaEpoca(q), "Viana"); assert.strictEqual(q.valorPago, 12500);
  assert.ok(D.referenciasUnidade("Viana Nova").total >= 2);
  D.db().unidades.push("Outra"); await assert.rejects(D.renomearUnidade("Outra", "viana"), /já existiu/);
});

test("presenças de aula seguem o nome da turma e a mesma linha não se repete", async () => {
  const t = D.saveRegisto({ tipo: "turma", nome: "Turma Presenças", curso: "X", modulo: "1", estudantes: [] });
  const g = (e) => D.gravarLinhaUnica({ tipo: "presenca", contexto: "aula", refId: "Turma Presenças", estudanteId: "eP", data: "2027-01-01", estado: e }, ["aula", "Turma Presenças", "eP", "2027-01-01"]);
  g("falta"); g("presente");
  assert.strictEqual(D.referenciasRegisto(t.id).registos, 1);
  await D.renomearRegisto(t.id, "Turma Nova P");
  const l = D.registos("presenca").filter((x) => x.estudanteId === "eP");
  assert.strictEqual(l.length, 1); assert.strictEqual(l[0].refId, "Turma Nova P"); assert.strictEqual(l[0].estado, "presente");
});
