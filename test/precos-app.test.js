/* Tabela de preços ligada aos dados (sem navegador). Corre com: node --test */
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
["academico-data", "perfis", "precos-app"].forEach((f) => require("../js/" + f + ".js"));
const D = w.MidasData, P = w.MidasPerfil;
const papel = (perfil, unidade) => { P._forcado = { perfil, nome: "TESTE " + perfil, unidade: unidade || "" }; };
const dia = (n) => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
const enf = D.cursos().find((c) => /Enfermagem/.test(c.nome) && Number(c.valorMensalidade) === 12500);
const fis = D.cursos().find((c) => /Fisioterapia/.test(c.nome));
const novoEst = (o) => D.saveEstudante(Object.assign({ nome: "TESTE " + Math.random(), curso: enf.nome, unidade: "Zango 2", estado: "ativo", dataMatricula: dia(-100), inicioAulas: dia(-100) }, o));
const paga = (e, valor, quando) => D.savePagamento({ estudanteId: e.id, estudanteNome: e.nome, categoria: "Propina", emolumento: "Mensalidade", valorPago: valor, data: quando || D.now(), confirmado: true });

test("só a Direcção mexe; por confirmar não conta; confirmado não se altera nem se apaga", () => {
  const e = novoEst();
  papel("secretaria", "Zango 2");
  assert.throws(() => D.guardarPreco({ cursoId: enf.id, valor: 1, vigenteDe: dia(-200) }), /Direcção/);
  papel("admin");
  const r = D.guardarPreco({ cursoId: enf.id, unidade: "Zango 2", valor: 13500, vigenteDe: dia(-200) });
  assert.strictEqual(D.situacao(e).plano.itens[0].valor, 12500);
  D.confirmarPreco(r.id);
  assert.strictEqual(D.situacao(e).plano.itens[0].valor, 13500);
  assert.throws(() => D.guardarPreco({ id: r.id, cursoId: enf.id, valor: 1, vigenteDe: dia(0) }), /não se altera/);
  assert.throws(() => D.apagarPreco(r.id), /não se apaga/);
  assert.throws(() => D.revogarPreco(r.id, dia(-5), "engano meu"), /hoje em diante/);
  D.revogarPreco(r.id, D.now().slice(0, 10), "fim do teste");
  assert.strictEqual(D.simularPrecos({ cursoId: enf.id, unidade: "Zango 2" }).totalActual, 225000);
});

test("subir a mensalidade do curso não cria dívida em meses já pagos", () => {
  const e = novoEst({ unidade: "Viana" });
  const devidos = D.situacao(e).plano.itens.filter((i) => i.estado === "Em atraso").length;
  paga(e, 12500 * (devidos + 2), dia(-95) + "T10:00:00"); // em dia e com 2 meses adiantados
  assert.strictEqual(D.situacao(e).divida, 0);
  const c = Object.assign({}, D.cursoById(enf.id), { valorMensalidade: 13500 });
  delete c.historicoPrecos; // como faz o formulário do curso
  D.saveCurso(c);
  assert.strictEqual(D.cursoById(enf.id).historicoPrecos.length, 1);
  const s2 = D.situacao(e);
  assert.strictEqual(s2.divida, 0);
  assert.strictEqual(s2.plano.itens.filter((i) => i.estado === "Paga").length, devidos + 2);
  assert.strictEqual(D.mensalidadesAPagar(e, "")[0].valor, 13500);
  D.saveCurso(Object.assign({}, D.cursoById(enf.id), { valorMensalidade: 12500 }));
});

test("só meses inteiros, e nunca mais do que falta", () => {
  const e = novoEst({ unidade: "Cazenga" });
  const l = D.mensalidadesAPagar(e, "");
  assert.strictEqual(D.erroMensalidade(e, l[0].valor, ""), "");
  assert.match(D.erroMensalidade(e, l[0].valor - 500, ""), /só se paga inteira/);
  const total = l.reduce((t, i) => t + i.valor, 0);
  assert.strictEqual(D.erroMensalidade(e, total, ""), "");
  assert.match(D.erroMensalidade(e, total + 1, ""), /ultrapassa/);
  paga(e, total);
  assert.match(D.erroMensalidade(e, 12500, ""), /não tem mensalidades/);
});

test("Fisioterapia fica por configurar até haver um preço confirmado", () => {
  const e = novoEst({ curso: fis.nome });
  assert.strictEqual(D.situacao(e).precoPorConfigurar, true);
  const r = D.guardarPreco({ cursoId: fis.id, valor: 9000, vigenteDe: dia(-300) });
  assert.strictEqual(D.situacao(e).precoPorConfigurar, true);
  D.confirmarPreco(r.id);
  assert.strictEqual(D.situacao(e).precoPorConfigurar, false);
  assert.ok(D.situacao(e).divida > 0);
});

test("excepção só muda o estudante indicado; geração pela data até Setembro de 2026", () => {
  const a = novoEst({ unidade: "Viana" }), b = novoEst({ unidade: "Viana" });
  const r = D.guardarPreco({ estudanteId: a.id, valor: 0, vigenteDe: dia(-300), motivo: "bolsa de teste" });
  D.confirmarPreco(r.id);
  assert.strictEqual(D.situacao(a).plano.itens[0].estado, "Isento");
  assert.notStrictEqual(D.situacao(b).plano.itens[0].estado, "Isento");
  assert.strictEqual(D.geracaoDe({ inicioAulas: "2025-03-01" }), "Midas25");
  assert.strictEqual(D.geracaoDe({ inicioAulas: "2026-10-05" }), "");
  assert.strictEqual(D.geracaoDe({ inicioAulas: "2026-10-05", geracao: "Midas27" }), "Midas27");
});

test("preço por módulo exige os meses por módulo, e estes não mudam depois de confirmado", () => {
  const o = { cursoId: enf.id, modulo: "2", valor: 13500, vigenteDe: dia(-300) };
  assert.throws(() => D.guardarPreco(o), /quantos meses/);
  D.definirMesesPorModulo(6);
  const r = D.guardarPreco(o), sim = D.simularPrecos({ cursoId: enf.id });
  assert.strictEqual(sim.totalProposto - sim.totalActual, 6000);
  D.confirmarPreco(r.id);
  assert.throws(() => D.definirMesesPorModulo(5), /meses passados/);
});

test("registo de pagamento: preço por mês, mês repetido e valor acima do devido são recusados", async () => {
  const e = novoEst({ unidade: "Zango 2" });
  const r = D.guardarPreco({ estudanteId: e.id, valor: 9000, vigenteDe: dia(-300), motivo: "acordo de teste" });
  D.confirmarPreco(r.id);
  const reg = (valorPago, mes) => D.criarPagamento(e, { itens: [{ categoria: "Propina", emolumento: "Mensalidade", valorPago }], mesReferencia: mes, formaPagamento: "Depósito" });
  await assert.rejects(reg(12500, "2026-11"), /só se paga inteira/);
  const p = await reg(18000, "2026-11");
  assert.strictEqual(p.mesesPagos, 2);
  await assert.rejects(reg(9000, "2026-12"), /já está pago/);
  await assert.rejects(reg(9000 * 17, "2027-01"), /ultrapassa/);
  assert.strictEqual(D.saldoDevedor(e), D.resumoCobranca(e).total);
  assert.strictEqual(D.mapaPropinas(e).itens.filter((i) => i.categoria === "Propina" && i.valorPago === 9000).length, 2);
});
