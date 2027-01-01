/* Testes das regras do dinheiro e simulação em escala. Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const F = require("../js/financas.js");
const C = require("../js/cobranca.js");

const pag = (o) => Object.assign({ id: "p1", recibo: "R-1", estudanteId: "e1", estudanteNome: "Ana", unidade: "Zango 2", data: "2027-01-05T10:00:00", emolumento: "Mensalidade", mesReferencia: "2027-01", valorPago: 12500, formaPagamento: "Depósito", confirmado: true }, o || {});

test("antes da confirmação é talão provisório; depois é recibo; anulado diz anulado", function () {
  assert.strictEqual(F.tituloDocumento(pag({ confirmado: false })), "Talão Provisório");
  assert.strictEqual(F.tituloDocumento(pag()), "Recibo de Pagamento");
  assert.strictEqual(F.tituloDocumento(pag({ anulado: true })), "Recibo Anulado");
  assert.strictEqual(F.tituloDocumento({ valorPago: 1 }), "Recibo de Pagamento"); // antigos, sem o campo
});

test("anular exige motivo e autor, guarda o valor original e não se repete", function () {
  assert.throws(() => F.anular(pag(), "", "Sec"), /motivo/);
  assert.throws(() => F.anular(pag(), "erro de valor", ""), /quem anula/);
  const a = F.anular(pag({ itens: [{ emolumento: "Inscrição", valorPago: 10000 }, { emolumento: "Matrícula", valorPago: 2500 }] }), "valor lançado em duplicado", "Secretaria", "2027-01-05T11:00:00");
  assert.strictEqual(a.valorPago, 0);
  assert.strictEqual(a.valorOriginal, 12500);
  assert.deepStrictEqual(a.itens.map((i) => [i.valorPago, i.valorOriginal]), [[0, 10000], [0, 2500]]);
  assert.strictEqual(a.recibo, "R-1"); // o número mantém-se
  assert.strictEqual(a.motivoAnulacao, "valor lançado em duplicado");
  assert.throws(() => F.anular(a, "outra vez", "Sec"), /já está anulado/);
});

test("o mesmo pagamento não entra duas vezes", function () {
  const ja = [pag({ chaveOperacao: "k1" })];
  assert.ok(F.repetido(ja, pag({ id: "", chaveOperacao: "k1", valorPago: 999 })), "mesma chave de operação (duplo clique)");
  assert.ok(F.repetido(ja, pag({ id: "", data: "2027-01-05T10:01:00" })), "igual em tudo, 1 minuto depois");
  assert.strictEqual(F.repetido(ja, pag({ id: "", data: "2027-01-05T12:00:00" })), null, "igual, mas 2 horas depois: pode ser outro mês");
  assert.strictEqual(F.repetido(ja, pag({ id: "", estudanteId: "e2", data: "2027-01-05T10:00:30" })), null, "outro estudante");
  assert.ok(F.repetido([pag({ referencia: "TRF-778" })], pag({ id: "", estudanteId: "e9", referencia: "TRF-778", data: "2027-02-01T09:00:00" })), "mesmo comprovativo usado duas vezes");
  assert.strictEqual(F.repetido([F.anular(pag(), "lançado por engano", "Sec")], pag({ id: "", data: "2027-01-05T10:00:10" })), null, "um anulado não bloqueia o lançamento certo");
});

test("caixa: só o confirmado entra; despesas, devoluções e bónus saem", function () {
  const pagamentos = [pag(), pag({ id: "p2", recibo: "R-2", confirmado: false, valorPago: 5000 }), F.anular(pag({ id: "p3", recibo: "R-3", valorPago: 7000 }), "engano no valor", "Sec"), pag({ id: "p4", recibo: "R-4", unidade: "Viana", valorPago: 20000, formaPagamento: "TPA do Midas" })];
  const registos = [
    { tipo: "despesa", id: "d1", data: "2027-01-05", unidade: "Zango 2", valor: 3000, categoria: "Material", descricao: "Resma" },
    { tipo: "devolucao", id: "v1", data: "2027-01-06", unidade: "Viana", valor: 2000, motivo: "pagou a mais", autorizadoPor: "Director" },
    { tipo: "indicacao", id: "i1", estado: "Pago", dataPagamento: "2027-01-06", unidade: "Zango 2", valorBonus: 1000 },
    { tipo: "indicacao", id: "i2", estado: "Pendente", unidade: "Zango 2", valorBonus: 1000 }
  ];
  const c = F.caixa(F.movimentos({ pagamentos, registos }));
  assert.strictEqual(c.entradas, 32500);
  assert.strictEqual(c.porConfirmar, 5000);
  assert.strictEqual(c.anuladosOriginal, 7000);
  assert.strictEqual(c.saidas, 6000);
  assert.strictEqual(c.saldo, 26500);
  assert.strictEqual(c.porUnidade["Zango 2"].entradas, 12500);
  assert.strictEqual(F.caixa(F.movimentos({ pagamentos, registos, unidade: "Viana" })).saldo, 18000);
  assert.strictEqual(F.caixa(F.movimentos({ pagamentos, registos, de: "2027-01-06", ate: "2027-01-06" })).entradas, 0);
  assert.ok(F.reconciliar({ pagamentos, registos }).ok);
});

test("reconciliação apanha recibo repetido e linhas que não somam", function () {
  assert.strictEqual(F.reconciliar({ pagamentos: [pag(), pag({ id: "p2" })] }).ok, false, "dois pagamentos com o mesmo número");
  const r = F.reconciliar({ pagamentos: [pag({ itens: [{ emolumento: "A", valorPago: 10000 }, { emolumento: "B", valorPago: 2000 }] })] });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.diferencas.porLinhasDoRecibo, -500);
});

test("curso sem mensalidade definida fica por configurar e não inventa preço", function () {
  assert.deepStrictEqual(F.precoDoCurso({ nome: "Logística", valorMensalidade: 0 }, 12500), { valor: 0, porConfigurar: true });
  assert.deepStrictEqual(F.precoDoCurso({ nome: "Enfermagem", valorMensalidade: 12500 }, 999), { valor: 12500, porConfigurar: false });
  assert.deepStrictEqual(F.precoDoCurso(null, 12500), { valor: 12500, porConfigurar: false });
});

test("stock: entradas menos saídas", function () {
  const m = [{ tipo: "stock_mov", itemId: "s1", sentido: "Entrada", quantidade: 50 }, { tipo: "stock_mov", itemId: "s1", sentido: "Saída", quantidade: 12 }, { tipo: "stock_mov", itemId: "s2", sentido: "Entrada", quantidade: 9 }];
  assert.strictEqual(F.saldoStock("s1", m), 38);
});

/* ---- Simulação: 1.000 estudantes, 5.000 pagamentos, 40 turmas, 4 unidades ---- */
function gerador(semente) { let s = semente >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

test("simulação em escala: 1.000 estudantes e 5.000 pagamentos fecham a zero kwanzas", function () {
  const rnd = gerador(20270101);
  const unidades = ["Zango 2", "Viana", "Cazenga", "Unidade 4 (teste)"];
  const formas = ["Transferência", "Depósito", "TPA do Midas"];
  const secretarios = Array.from({ length: 8 }, (_, i) => "Secretário " + (i + 1));
  const estudantes = Array.from({ length: 1000 }, (_, i) => ({ id: "e" + i, unidade: unidades[i % 4], turma: "T" + (i % 40), inicio: "2025-0" + (1 + (i % 6)) + "-06" }));
  const pagamentos = [];
  let esperado = 0, esperadoPorUn = {}, tentDuplas = 0, recusadas = 0, anulados = 0, provisorios = 0, n = 0;
  const porEstudante = {};
  function lancar(e, mes, valor, quando) {
    const novo = { id: "", estudanteId: e.id, estudanteNome: e.id, unidade: e.unidade, data: quando, emolumento: "Mensalidade", mesReferencia: mes, valorPago: valor, formaPagamento: formas[Math.floor(rnd() * 3)], funcionario: secretarios[Math.floor(rnd() * 8)], chaveOperacao: "op" + (n++) };
    const ja = porEstudante[e.id] || [];
    if (F.repetido(ja, novo)) { recusadas++; return null; }
    novo.id = "p" + pagamentos.length; novo.recibo = "MIDAS-R-" + String(pagamentos.length + 1).padStart(6, "0"); novo.confirmado = false;
    pagamentos.push(novo); (porEstudante[e.id] = ja).push(novo);
    return novo;
  }
  while (pagamentos.length < 5000) {
    const e = estudantes[Math.floor(rnd() * 1000)];
    const mes = "2026-" + String(1 + Math.floor(rnd() * 12)).padStart(2, "0");
    const quando = mes + "-" + String(1 + Math.floor(rnd() * 27)).padStart(2, "0") + "T" + String(8 + Math.floor(rnd() * 9)).padStart(2, "0") + ":" + String(Math.floor(rnd() * 60)).padStart(2, "0") + ":00";
    const p = lancar(e, mes, 12500 * (1 + Math.floor(rnd() * 2)), quando);
    if (!p) continue;
    // erro humano: duplo clique / falha de internet repete o envio com a mesma chave
    if (rnd() < 0.08) { tentDuplas++; const rep = Object.assign({}, p, { id: "" }); if (F.repetido(porEstudante[e.id], rep)) recusadas++; else pagamentos.push(rep); }
    // erro humano: a mesma pessoa volta a lançar igual 30 segundos depois
    if (rnd() < 0.04) { tentDuplas++; const again = Object.assign({}, p, { id: "", chaveOperacao: "op" + (n++), data: p.data.slice(0, 17) + "30" }); if (F.repetido(porEstudante[e.id], again)) recusadas++; else pagamentos.push(again); }
  }
  // Direcção: confirma 92 %, deixa 5 % por confirmar e a Secretaria anula 3 % com motivo
  for (let i = 0; i < pagamentos.length; i++) {
    const r = rnd();
    if (r < 0.03) { pagamentos[i] = F.anular(pagamentos[i], "lançado no estudante errado", "Secretário 1", pagamentos[i].data); anulados++; }
    else if (r < 0.08) provisorios++;
    else { pagamentos[i].confirmado = true; esperado += pagamentos[i].valorPago; esperadoPorUn[pagamentos[i].unidade] = (esperadoPorUn[pagamentos[i].unidade] || 0) + pagamentos[i].valorPago; }
  }
  const registos = [];
  let saidas = 0;
  for (let i = 0; i < 300; i++) { const v = 500 * (1 + Math.floor(rnd() * 40)); saidas += v; registos.push({ tipo: i % 3 === 0 ? "devolucao" : "despesa", id: "x" + i, data: "2026-06-1" + (i % 9), unidade: unidades[i % 4], valor: v, motivo: "teste", autorizadoPor: "Director" }); }

  assert.strictEqual(pagamentos.length, 5000);
  assert.strictEqual(recusadas, tentDuplas, "todas as repetições foram recusadas");
  const rec = F.reconciliar({ pagamentos, registos });
  assert.deepStrictEqual(rec.diferencas, { porEstudante: 0, porUnidade: 0, porForma: 0, porDia: 0, porLinhasDoRecibo: 0 });
  assert.strictEqual(rec.recibosRepetidos.length, 0);
  assert.strictEqual(rec.total - esperado, 0, "diferença entre o painel e a soma directa");
  unidades.forEach((u) => assert.strictEqual(rec.caixa.porUnidade[u].entradas - esperadoPorUn[u], 0));
  assert.strictEqual(rec.caixa.saidas - saidas, 0);
  assert.strictEqual(rec.caixa.saldo, esperado - saidas);
  // fecho por unidade e por dia soma o mesmo que o total
  let somaFechos = 0;
  unidades.forEach((u) => { const c = F.caixa(F.movimentos({ pagamentos, registos, unidade: u })); somaFechos += c.entradas; });
  assert.strictEqual(somaFechos - rec.total, 0);
  test.simulacao = { estudantes: 1000, pagamentos: 5000, turmas: 40, unidades: 4, secretarios: 8, repeticoesTentadas: tentDuplas, repeticoesRecusadas: recusadas, anulados, provisorios, confirmadoKz: rec.total, saidasKz: saidas };
  console.log("SIMULACAO " + JSON.stringify(test.simulacao));
});

test("percurso de 18 meses: paga, atrasa, é suspenso, regulariza, tranca e conclui", function () {
  const inicio = "2025-07-07";
  const pagos = [];
  const em = (hoje, extra) => C.plano(Object.assign({ inicioAulas: inicio, hoje: hoje, pagamentos: pagos.slice() }, extra || {}));
  for (let m = 0; m < 3; m++) pagos.push({ data: "2025-" + String(8 + m).padStart(2, "0") + "-05", meses: 1, confirmado: true });
  assert.strictEqual(em("2025-10-20").emAtraso, 0, "3 meses pagos a tempo");
  const atraso = em("2025-12-20");
  assert.strictEqual(atraso.emAtraso, 2); assert.ok(atraso.suspenso, "2 meses em atraso suspende");
  assert.strictEqual(atraso.dividaMultas > 0, true);
  // pagamento lançado mas ainda não confirmado não levanta a suspensão nem gera multa nova
  pagos.push({ data: "2025-12-21", meses: 2, confirmado: false });
  const aguardar = em("2025-12-22");
  assert.strictEqual(aguardar.aguardarConfirmacao > 0, true);
  pagos[pagos.length - 1].confirmado = true;
  const regular = em("2025-12-22");
  assert.strictEqual(regular.emAtraso, 0); assert.strictEqual(regular.suspenso, false);
  assert.strictEqual(regular.dividaMultas, atraso.dividaMultas, "as multas já geradas continuam em dívida até serem pagas");
  // tranca a matrícula: deixam de nascer mensalidades
  const trancado = em("2026-08-20", { trancadoEm: "2026-01-15" });
  assert.strictEqual(trancado.emAtraso <= 1, true);
  // paga o resto adiantado e conclui os 18 meses sem dívida de mensalidades
  pagos.push({ data: "2026-01-05", meses: 13, confirmado: true });
  const fim = em("2027-02-20", { multasPagas: atraso.dividaMultas });
  assert.strictEqual(fim.itens.length, 18);
  assert.strictEqual(fim.dividaMensalidades, 0);
  assert.strictEqual(fim.total, 0);
});
