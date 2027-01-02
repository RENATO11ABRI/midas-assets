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
const fis = D.saveCurso({ nome: "TESTE curso sem preço", tipo: "Médio", duracao: "18 meses", valorInscricao: 17500, valorMensalidade: 0, valorTotal: 0, estado: "ativo" });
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

test("curso sem mensalidade fica por configurar até haver um preço confirmado", () => {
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

test("artigos: base, curso, unidade, bolsa em percentagem, delegado e histórico", () => {
  papel("admin");
  const e = novoEst({ unidade: "Cazenga" }), h = D.now().slice(0, 10), v = (a, x, o) => D.precoArtigo(a, x || e, o).valor;
  const conf = (o) => D.confirmarPreco(D.guardarPreco(Object.assign({ vigenteDe: dia(-10) }, o)).id);
  assert.deepStrictEqual(["Inscrição", "Observação", "Preliminar", "Curricular", "Uniforme", "Fascículo"].map((a) => v(a)), [17500, 22000, 35000, 70000, 20000, 18000]);
  const cur = D.saveEmolumento({ nome: "Estágio Curricular T", categoria: "Estágio Curricular", valor: 60000 }).emolumento;
  assert.strictEqual(D.emolumentoValor(cur.id, e), 70000);                       // a tabela manda sobre o valor antigo do emolumento
  conf({ artigo: "Uniforme", valor: 21000 }); assert.strictEqual(v("Uniforme"), 21000);
  conf({ artigo: "Uniforme", cursoId: enf.id, unidade: "Cazenga", valor: 19000 }); assert.strictEqual(v("Uniforme"), 19000);
  assert.strictEqual(v("Uniforme", novoEst({ delegado: true })), 17850);           // 21.000 menos 15%
  conf({ artigo: "Curricular", estudanteId: e.id, desconto: 50, natureza: "Bolsa", motivo: "bolsa interna" });
  assert.strictEqual(v("Curricular"), 35000);
  assert.strictEqual(v("Curricular", Object.assign({}, e, { delegado: true })), 35000); // não acumula
  assert.throws(() => D.guardarPreco({ artigo: "Uniforme", desconto: 10, vigenteDe: h }), /só para um estudante/);
  assert.throws(() => D.guardarPreco({ artigo: "Uniforme", estudanteId: e.id, desconto: 10, valor: 5, motivo: "bolsa interna", vigenteDe: h }), /não os dois/);
  assert.throws(() => D.guardarPreco({ artigo: "Mensalidade", valor: 5, vigenteDe: h }), /curso/);
  D.definirPrecoBase("Fascículo", 19000);
  assert.strictEqual(v("Fascículo"), 19000);
  assert.strictEqual(v("Fascículo", e, { desde: dia(-3) + "T10:00:00" }), 18000);  // quem já pagou fica com o preço antigo
  assert.strictEqual(D.cfgAcademico().historicoBase.slice(-1)[0].antes, 18000);
  assert.strictEqual(D.cfgAcademico().precos["Curricular"], 70000);
  papel("secretaria", "Cazenga");
  assert.throws(() => D.definirPrecoBase("Fascículo", 1), /Direcção/);
  papel("admin");
});

test("bolsa de 50% na mensalidade: dívida, pagamento e total do curso", () => {
  const e = novoEst({ unidade: "Cazenga" });
  const antes = D.situacao(e).plano.itens[0].valor;
  const r = D.guardarPreco({ estudanteId: e.id, desconto: 50, natureza: "Bolsa", motivo: "bolsa interna", vigenteDe: dia(-300) });
  assert.strictEqual(D.situacao(e).plano.itens[0].valor, antes);                  // por confirmar não conta
  D.confirmarPreco(r.id);
  assert.strictEqual(D.mensalidadesAPagar(e, "")[0].valor, antes / 2);
  assert.strictEqual(D.erroMensalidade(e, antes / 2, ""), "");
  assert.strictEqual(D.totalCurso({ duracao: "18 meses", valorInscricao: 17500, valorMensalidade: 12500, valorTotal: 235000 }), 242500);
  assert.strictEqual(D.totalCurso({ duracao: "6 meses", valorTotal: 35000 }), 35000);
});

test("isenção da inscrição tira-a da dívida; subir a inscrição não cobra a quem já entrou", () => {
  const e = novoEst({ unidade: "Cazenga" }), d0 = D.resumoCobranca(e).total;
  D.confirmarPreco(D.guardarPreco({ artigo: "Inscrição", valor: 20000, vigenteDe: dia(-200) }).id);
  assert.strictEqual(D.resumoCobranca(e).total, d0);
  assert.strictEqual(D.precoArtigo("Inscrição", novoEst()).valor, 20000);
  D.confirmarPreco(D.guardarPreco({ artigo: "Inscrição", estudanteId: e.id, desconto: 100, natureza: "Isenção", motivo: "isento pela Direcção", vigenteDe: dia(-1) }).id);
  assert.strictEqual(D.resumoCobranca(e).total, d0 - 17500);
});

test("valor de cada artigo: nunca acima do preço oficial, em partes só onde se permite (N-52)", () => {
  papel("admin");
  const e = novoEst({ unidade: "Benguela" }), it = (nome, v) => [{ emolumento: nome, categoria: nome, valorPago: v }], erro = (n, v, x) => D.erroValorArtigo(x || e, it(n, v));
  const uni = D.precoArtigo("Uniforme", e).valor;
  assert.strictEqual(erro("Estágio Preliminar", 35000), "");
  assert.match(erro("Estágio Preliminar", 35001), /preço oficial/);
  assert.strictEqual(erro("Estágio Preliminar", 20000), "");
  assert.match(D.faltaNoArtigo(e, it("Estágio Preliminar", 1)), /Faltam 34/);
  assert.strictEqual(erro("Inscrição", 17500), "");
  assert.match(erro("Inscrição", 20000), /preço oficial/);
  assert.strictEqual(erro("Túnica", 2 * uni), "");
  assert.match(erro("Túnica", uni + 5000), /preço oficial/);
  assert.match(erro("Aula Prática", 5000), /meses inteiros/);
  assert.strictEqual(erro("Aula Prática", 30000), "");
  assert.match(erro("Multa", 2500), /preço oficial/);
  assert.strictEqual(erro("Multa", 4000), "");
  assert.strictEqual(erro("Falta ao Estágio", 750), "");
  const del = novoEst({ unidade: "Benguela", delegado: true });
  assert.strictEqual(erro("Estágio Curricular", 59500, del), "");
  assert.match(erro("Estágio Curricular", 70000, del), /preço oficial/);
  D.savePagamento({ estudanteId: e.id, categoria: "Estágio Preliminar", emolumento: "Estágio Preliminar", valorPago: 20000, data: D.now(), confirmado: false });
  assert.match(erro("Estágio Preliminar", 15001), /já estão pagos 20/);
  assert.strictEqual(erro("Estágio Preliminar", 15000), "");
  assert.strictEqual(erro("Inscrição", 17500, { curso: enf.nome, unidade: "Viana" }), "");
});

test("quem confirma vê o pagamento que não bate com a tabela", () => {
  const e = novoEst({ nome: "TESTE aviso" }), g = (o) => D.savePagamento(Object.assign({ estudanteId: e.id, estudanteNome: e.nome, data: D.now(), confirmado: false }, o));
  const preco = D.precoArtigo("Preliminar", e).valor;
  assert.match(D.avisoValor(g({ emolumento: "Estágio Preliminar", categoria: "Estágio Preliminar", valorPago: 1 })), /Faltam/);
  const p = g({ emolumento: "Estágio Preliminar", categoria: "Estágio Preliminar", valorPago: preco - 1 });
  assert.strictEqual(D.avisoValor(p), "");
  assert.match(D.avisoValor(g({ emolumento: "Estágio Preliminar", categoria: "Estágio Preliminar", valorPago: 500 })), /preço oficial/);
});

test("inscrição abaixo do preço fica assinalada a quem recebe e a quem confirma", () => {
  papel("admin");
  const nova = { curso: enf.nome, unidade: "Cazenga", dataMatricula: dia(0) }, it = (v) => [{ emolumento: "Inscrição", categoria: "Inscrição", valorPago: v }];
  const preco = D.precoArtigo("Inscrição", nova).valor;
  assert.match(D.faltaNoArtigo(nova, it(preco - 5000)), /Faltam 5.?000 Kz para pagar a inscrição/);
  assert.strictEqual(D.faltaNoArtigo(nova, it(preco)), "");
  const e = novoEst({ nome: "TESTE inscrição", unidade: "Cazenga", dataMatricula: dia(0) });
  const p = D.savePagamento({ estudanteId: e.id, estudanteNome: e.nome, data: D.now(), confirmado: false, emolumento: "Inscrição", categoria: "Inscrição", valorPago: 1000 });
  assert.match(D.avisoValor(p), /Faltam/);
  assert.strictEqual(D.faltaNoArtigo(e, it(preco - 1000)), "");
});

test("curso inactivo sai das listas de escolha, salvo se ainda tiver estudantes", () => {
  papel("admin");
  const c = D.saveCurso({ nome: "TESTE inactivo", tipo: "Premium", duracao: "4 meses", estado: "inativo" }), tem = (m) => D.cursosParaEscolher(m).some((x) => x.nome === c.nome);
  assert.strictEqual(tem(), false);
  assert.strictEqual(tem(c.nome), true);
  novoEst({ curso: c.nome });
  assert.strictEqual(tem(), true);
});

test("pagamento em partes: a Secretaria precisa de autorização da Direcção, que serve uma vez", async () => {
  w.V = w.V || {}; w.C = w.C || {}; require("../js/financas-app.js");
  papel("admin");
  const e = novoEst({ nome: "TESTE partes", dataMatricula: dia(0) }), preco = D.precoArtigo("Estágio Preliminar", e).valor || D.precoArtigo("Preliminar", e).valor;
  const it = (v) => [{ emolumento: "Estágio Preliminar", categoria: "Estágio Preliminar", valorPago: v }];
  const paga = (v, o) => D.criarPagamento(e, Object.assign({ itens: it(v), formaPagamento: "TPA do Midas" }, o));
  await assert.rejects(paga(10000), /escreva o motivo/);
  papel("secretaria", e.unidade);
  await assert.rejects(paga(10000, { motivoParcial: "a mãe paga depois" }), /Só a Direcção autoriza/);
  papel("admin");
  const a = D.saveRegisto({ tipo: "autorizacao_parcial", estudanteId: e.id, artigo: "Preliminar", valor: 10000, motivo: "Acordo com a Direcção", autorizadoPor: "Direcção", data: D.now(), activa: true });
  papel("secretaria", e.unidade);
  await assert.rejects(paga(9000), /Só a Direcção autoriza/);
  const p = await paga(10000);
  assert.strictEqual(p.autorizacaoParcialId, a.id);
  assert.strictEqual(p.parcial.valorRecebido, 10000);
  assert.strictEqual(p.parcial.saldoPendente, preco - 10000);
  assert.strictEqual(p.parcial.motivo, "Acordo com a Direcção");
  await assert.rejects(paga(10000, { permitirRepetido: true }), /Só a Direcção autoriza/);
  const fim = await paga(preco - 10000, { permitirRepetido: true });
  assert.strictEqual(fim.parcial, undefined);
  // Artigo que se repete: o saldo certo ou um novo inteiro.
  const un = (v) => [{ emolumento: "Uniforme", categoria: "Uniforme", valorPago: v }], uni = D.precoArtigo("Uniforme", e).valor, op = { permitirRepetido: true, formaPagamento: "TPA do Midas" };
  papel("admin");
  await D.criarPagamento(e, Object.assign({ itens: un(uni - 5000), motivoParcial: "acordo" }, op));
  papel("secretaria", e.unidade);
  await assert.rejects(D.criarPagamento(e, Object.assign({ itens: un(7000) }, op)), /faltam só 5/);
  await assert.rejects(D.criarPagamento(e, Object.assign({ itens: un(2000) }, op)), /Só a Direcção autoriza/);
  assert.strictEqual((await D.criarPagamento(e, Object.assign({ itens: un(5000) }, op))).parcial.completa, true);
  assert.strictEqual((await D.criarPagamento(e, Object.assign({ itens: un(uni) }, op))).parcial, undefined);
});

test("pré-matrícula do site antigo lê-se com telefone, curso e estado do CRM", () => {
  D.load().leads = [{ id: "l1", nome: "TESTE", contacto: "923 000 777", cursoInteresse: "Farmácia", estado: "Novo", origem: "site" }];
  const l = D.leadById("l1");
  assert.deepStrictEqual([l.telefone, l.curso, l.estado, l.origem], ["+244923000777", "Farmácia", "Novo Lead", "Site"]);
});

test("quem confirma é avisado de um artigo sem preço na tabela", () => {
  papel("admin");
  const e = novoEst({ nome: "TESTE outros" }), p = D.savePagamento({ estudanteId: e.id, estudanteNome: e.nome, data: D.now(), confirmado: false, emolumento: "Outros", categoria: "Outros", valorPago: 5000 });
  assert.match(D.avisoValor(p), /não tem preço na tabela/);
});
