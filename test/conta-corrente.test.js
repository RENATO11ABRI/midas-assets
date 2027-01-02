/* Conta do estudante: os oito valores da Direcção, com soma certa ao kwanza. Corre com: node --test */
"use strict";
const test = require("node:test"), assert = require("node:assert");
const w = (global.window = {}), s = {};
w.localStorage = { getItem: (k) => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); }, removeItem: (k) => { delete s[k]; }, clear() {} };
w.sessionStorage = w.localStorage; w.addEventListener = function () {};
["data", "utils"].forEach((f) => require("../js/" + f + ".js"));
w.MidasCobranca = require("../js/cobranca.js"); w.MidasPrecos = require("../js/precos.js"); w.MidasFinancas = require("../js/financas.js");
w.MidasRegras = w.MidasRegras || require("../js/regras.js");
["academico-data", "perfis", "precos-app"].forEach((f) => require("../js/" + f + ".js"));
const D = w.MidasData; w.MidasPerfil._forcado = { perfil: "admin", nome: "TESTE", unidade: "" };
const dia = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const nome = (re) => D.cursos().find((c) => re.test(c.nome)).nome, enf = nome(/Médio de Enfermagem/);
const novo = (o) => D.saveEstudante(Object.assign({ nome: "TESTE " + Math.random(), curso: enf, unidade: "Viana", estado: "ativo", dataMatricula: dia(-100), inicioAulas: dia(-100) }, o));
const paga = (e, emolumento, valorPago, o) => D.savePagamento(Object.assign({ estudanteId: e.id, estudanteNome: e.nome, categoria: emolumento, emolumento, valorPago, data: D.now(), confirmado: true }, o));
const conta = (e) => {
  const c = D.contaCorrente(e), r = D.resumoCobranca(e);
  assert.strictEqual(c.diferenca, 0, JSON.stringify(c)); assert.ok(c.certo, JSON.stringify(c));
  assert.deepStrictEqual([c.vencida, c.futuras], [r.vencido, r.futuro]);              // igual à lista de devedores
  return c;
};
const atraso = (e) => D.situacao(e).plano.itens.filter((i) => i.estado === "Em atraso").length;

test("valor base 242.500: prestações futuras não são dívida vencida", () => {
  const e = novo({ inicioAulas: dia(5), dataMatricula: dia(0) });
  let c = conta(e);
  assert.deepStrictEqual([c.base, c.vencida, c.futuras, c.saldo], [242500, 17500, 225000, 242500]);
  paga(e, "Inscrição", 17500); paga(e, "Mensalidade", 25000); paga(e, "Uniforme", 20000);
  c = conta(e);
  assert.deepStrictEqual([c.base, c.emolumentosAdicionais, c.pagos, c.vencida, c.futuras, c.saldo], [242500, 20000, 62500, 0, 200000, 200000]);
});

test("os quatro cursos de 18 meses têm o mesmo valor base; Fisioterapia confirmada pelo Director a 1 Jan 2027", () => {
  const l = D.cursos().filter((c) => c.duracao === "18 meses");
  assert.strictEqual(l.length, 4); assert.ok(l.some((c) => /Fisioterapia/.test(c.nome)));
  l.forEach((c) => assert.strictEqual(conta(novo({ curso: c.nome, inicioAulas: dia(5), dataMatricula: dia(0) })).base, 242500, c.nome));
});

test("atraso, multas, faltas no estágio e dívida anterior", () => {
  const e = novo(), n = atraso(e); assert.ok(n > 0);
  paga(e, "Inscrição", 17500);
  const c0 = conta(e);
  assert.strictEqual(c0.vencida, n * 12500 + c0.multas); assert.ok(c0.multas > 0); assert.strictEqual(c0.futuras, (18 - n) * 12500);
  const col = D.saveRegisto({ tipo: "colocacao", estudanteId: e.id, tipoEstagio: "Observação", estado: "Colocado" });
  ["falta", "falta justificada", "presente"].forEach((x) => D.saveRegisto({ tipo: "presenca", contexto: "estagio", refId: col.id, estudanteId: e.id, estado: x }));
  D.saveRegisto({ tipo: "saldo_inicial", estudanteId: e.id, valor: 5000 });
  let c = conta(e);
  assert.deepStrictEqual([c.faltas, c.saldoAnterior, c.vencida], [500, 5000, c0.vencida + 5500]);
  assert.strictEqual(D.mapaPropinas(e).itens.reduce((a, i) => a + i.saldo, 0), c.saldo);
  paga(e, "Faltas no estágio", 500); paga(e, "Dívida anterior", 2000);
  c = conta(e);
  assert.strictEqual(c.vencida, c0.vencida + 3000);
});

test("bolsa, desconto autorizado e desconto da ficha aparecem em separado", () => {
  const e = novo({ inicioAulas: dia(5), dataMatricula: dia(0), desconto: 1000 });
  const regra = (o) => D.confirmarPreco(D.guardarPreco(Object.assign({ estudanteId: e.id, motivo: "autorizado pela Direcção", vigenteDe: dia(-1) }, o)).id);
  regra({ desconto: 50, natureza: "Bolsa" }); regra({ artigo: "Inscrição", valor: 10000, natureza: "Desconto autorizado" });
  const c = conta(e);
  assert.deepStrictEqual([c.base, c.bolsas, c.descontos, c.saldo], [242500, 112500, 8500, 121500]);
});

test("por confirmar, pago a mais, devolução e anulado", () => {
  const e = novo({ inicioAulas: dia(5), dataMatricula: dia(0) });
  paga(e, "Inscrição", 17500, { confirmado: false });
  let c = conta(e);
  assert.deepStrictEqual([c.pagos, c.porConfirmar, c.aConfirmar, c.vencida, c.saldo], [0, 17500, 17500, 0, 242500]);
  const f = novo({ inicioAulas: dia(5), dataMatricula: dia(0) });
  paga(f, "Inscrição", 20000); paga(f, "Inscrição", 0, { anulado: true, valorOriginal: 17500 });
  c = conta(f);
  assert.deepStrictEqual([c.pagos, c.porImputar, c.saldo], [20000, 2500, 225000]);
  D.saveRegisto({ tipo: "devolucao", estudanteId: f.id, valor: 2500 });
  c = conta(f); assert.deepStrictEqual([c.devolucoes, c.porImputar, c.saldo], [2500, 0, 225000]);
  D.saveRegisto({ tipo: "devolucao", estudanteId: f.id, valor: 12500 });
  assert.strictEqual(D.contaCorrente(f).certo, false);                                // devolvido, mas ainda conta como pago: a conferir
});

test("matrícula trancada mantém o valor base e deixa de gerar prestações", () => {
  const e = novo({ trancadoEm: dia(0) }); paga(e, "Inscrição", 17500);
  const c = conta(e);
  assert.strictEqual(c.base, 242500); assert.ok(c.naoGerado > 0); assert.strictEqual(c.futuras + c.vencida - c.multas + c.naoGerado, 225000);
});

test("curso curto e curso sem mensalidade configurada", () => {
  const curto = D.cursos().find((x) => Number(x.valorTotal) > 0 && !/Médio/.test(x.nome) && !(Number(x.valorMensalidade) > 0));
  const e = novo({ curso: curto.nome });
  paga(e, "Inscrição", 5000); paga(e, "Fascículo", 18000);
  const c = conta(e);
  assert.deepStrictEqual([c.base, c.emolumentosAdicionais, c.saldo], [curto.valorTotal, 18000, curto.valorTotal - 5000]);
  const f = D.contaCorrente(novo({ curso: D.saveCurso({ nome: "TESTE curso sem preço", tipo: "Médio", duracao: "18 meses", valorInscricao: 17500, valorMensalidade: 0, valorTotal: 0, estado: "ativo" }).nome }));
  assert.ok(f.porConfigurar); assert.strictEqual(f.diferenca, 0);
});

test("200 contas ao acaso batem certo ao kwanza", () => {
  let x = 7; const r = (n) => (x = (x * 16807) % 2147483647) % n;
  for (let i = 0; i < 200; i++) {
    const e = novo({ dataMatricula: dia(-r(700)), inicioAulas: dia(-r(700)), desconto: r(4) ? 0 : r(30000), trancadoEm: r(6) ? "" : dia(-r(300)), delegado: !r(5) });
    for (let k = r(9); k--;) paga(e, ["Inscrição", "Mensalidade", "Multa", "Uniforme", "Mensalidade"][r(5)], [12500, 17500, 2000, 20000, 37500, 9999][r(6)], { confirmado: !!r(4), data: dia(-r(600)) + "T10:00:00" });
    const c = D.contaCorrente(e), q = D.resumoCobranca(e);
    assert.strictEqual(c.diferenca, 0, JSON.stringify([e, c])); assert.deepStrictEqual([c.vencida, c.futuras], [q.vencido, q.futuro], JSON.stringify(c));
    assert.strictEqual(c.pagos + c.porConfirmar, D.totalPagoEstudante(e.id));
  }
});

test("as linhas da conta mostram sempre os oito valores e somam ao saldo contratual", function () {
  const C = require("../js/cobranca.js");
  const plano = C.plano({ inicioAulas: "2026-10-05", hoje: "2026-11-20" });
  const c = C.contaCorrente({ plano: plano, inscricao: { valor: 17500 }, linhas: [{ tipo: "inscricao", valor: 17500, confirmado: true }] });
  const l = C.linhasConta(c), v = (k) => l.find((x) => x.k === k).v;
  ["Valor base da formação", "Emolumentos adicionais", "Descontos autorizados", "Bolsas atribuídas", "Valores pagos", "Dívida vencida", "Prestações futuras", "Saldo contratual"]
    .forEach((k) => assert.ok(l.some((x) => x.k === k), k));
  assert.strictEqual(v("Valor base da formação"), 242500);
  assert.strictEqual(v("Dívida vencida") + v("Prestações futuras") + (c.aConfirmar || 0), v("Saldo contratual"));
});

test("desenhar em lote dá os mesmos valores que a conta normal, e não guarda nada depois", function () {
  const D = w.MidasData, db = D.db();
  db.estudantes = [{ id: "L1", nome: "A", curso: db.cursos.find((c) => Number(c.valorMensalidade) === 12500).nome, dataMatricula: "2026-02-02", estado: "ativo" }];
  db.pagamentos = []; db.registos = [
    { id: "c", tipo: "colocacao", estudanteId: "L1" }, { id: "o", tipo: "colocacao", estudanteId: "L2" },
    { id: "s", tipo: "saldo_inicial", estudanteId: "L1", valor: 3000 }].concat([1, 2, 3].map((n) => ({ id: "p" + n, tipo: "presenca", contexto: "estagio", refId: n < 3 ? "c" : "o", estudanteId: "L1", estado: "falta", data: "2026-03-0" + n })));
  const e = db.estudantes[0], ler = () => JSON.stringify([D.faltasCobradas("L1"), D.saldoInicial("L1"), D.dividaVencida(e), D.situacao(e), D.resumoCobranca(e)]);
  const normal = ler();
  assert.strictEqual(D.emLote(() => { ler(); return ler(); }), normal);
  db.registos.push({ id: "s2", tipo: "saldo_inicial", estudanteId: "L1", valor: 1000 });
  assert.strictEqual(D.saldoInicial("L1"), 4000);
});

test("cursos fora dos 18 meses: conta, Devedores e Situação dizem o mesmo", () => {
  const criar = (o) => D.saveCurso(Object.assign({ nome: "TESTE " + Math.random(), tipo: "Curto", estado: "ativo" }, o)).nome;
  const igual = (e) => { const c = conta(e), v = D.dividaVencida(e), s = D.situacao(e); assert.deepStrictEqual([v, s.divida], [c.vencida, c.vencida]); assert.ok(!s.bloqueado && !s.plano.multasGeradas); return c; };
  const unico = novo({ curso: criar({ duracao: "4 semanas ou 8 sábados", valorTotal: 60000 }) }); // pagamento único: deve-se desde a matrícula
  let c = igual(unico); assert.deepStrictEqual([c.vencida, c.futuras, c.saldo], [60000, 0, 60000]);
  paga(unico, "Inscrição", 25000); c = igual(unico); assert.deepStrictEqual([c.vencida, c.saldo], [35000, 35000]);
  const seis = novo({ curso: criar({ duracao: "6 meses", valorMensalidade: 10000 }) });
  c = igual(seis); assert.ok(c.vencida > 0 && c.vencida % 10000 === 0); assert.strictEqual(c.saldo, 60000); assert.strictEqual(c.multas, 0);
  D.saveRegisto({ tipo: "saldo_inicial", estudanteId: seis.id, valor: 3000 }); igual(seis);
});

test("excepção com «Válida até»: vale até ao próprio dia e deixa de valer depois", () => {
  const e = novo({}), x = D.saveRegisto({ tipo: "excepcao", estudanteId: e.id, regra: "TESTE", nota: "TESTE", autorizadoPor: "TESTE", activa: true });
  const suspenso = (ate) => { x.ate = ate; D.saveRegisto(x); return D.situacao(D.estudanteById(e.id)).suspenso; }, hoje = D.now().slice(0, 10);
  assert.deepStrictEqual([suspenso(""), suspenso(hoje), suspenso(dia(-2)), suspenso(dia(3))], [false, false, true, false]);
});

test("N-34: devolver parte do uniforme abate no uniforme; devolver um mês pago continua a pedir conferência", () => {
  const e = novo({}); paga(e, "Inscrição", 17500);
  const u = paga(e, "Uniforme", 20000, { recibo: "REC-2026-800001" }), a = conta(e);
  assert.equal(u.recibo, "REC-2026-800001");
  D.saveRegisto({ tipo: "devolucao", estudanteId: e.id, valor: 5000, reciboOrigem: "rec-2026-800001" });
  const b = conta(e);
  assert.deepStrictEqual([b.porImputar, b.emolumentosAdicionais, b.devolucoes, b.vencida, b.saldo], [0, 15000, 5000, a.vencida, a.saldo]);
  D.saveRegisto({ tipo: "devolucao", estudanteId: e.id, valor: 1000 });
  assert.equal(D.contaCorrente(e).certo, false);
});
test("Sessão guardada: só abre sem senha com actividade há menos de 15 minutos", () => {
  global.localStorage = w.localStorage;
  const P = w.MidasPerfil, k = "midas_ultima_actividade";
  delete s[k]; assert.equal(P.sessaoCaducou(), true);
  s[k] = String(Date.now() - 14 * 60000); assert.equal(P.sessaoCaducou(), false);
  s[k] = String(Date.now() - 15 * 60000); assert.equal(P.sessaoCaducou(), true);
});

test("N-84: devolução de um recibo importado com letras minúsculas abate no emolumento certo", () => {
  const e = novo(); paga(e, "Uniforme / Túnica", 20000, { recibo: "rec-2026-84a" });
  D.saveRegisto({ tipo: "devolucao", estudanteId: e.id, valor: 5000, reciboOrigem: "REC-2026-84A" });
  conta(e);
});
