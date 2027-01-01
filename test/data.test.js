/* Testes da camada de dados (sem navegador).
   Corre com: node --test  */
"use strict";
const test = require("node:test");
const assert = require("node:assert");

// ---- Stubs do ambiente de navegador ----
global.window = global.window || {};
global.window.localStorage = (function () {
  var s = {};
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(s, k) ? s[k] : null; },
    setItem: function (k, v) { s[k] = String(v); },
    removeItem: function (k) { delete s[k]; },
    clear: function () { s = {}; }
  };
})();

require("../js/data.js");
require("../js/utils.js");
const D = global.window.MidasData;
const U = global.window.U;

test("uid gera identificadores únicos com prefixo", function () {
  const a = D.uid("est"), b = D.uid("est");
  assert.match(a, /^est_/);
  assert.notStrictEqual(a, b);
});

test("_fmtNum formata com prefixo, ano letivo e dígitos", function () {
  const s = D.db().settings;
  s.anoLetivo = "2026";
  const agora = D.now; D.now = () => "2026-05-04T10:00:00";
  assert.strictEqual(D._fmtNum("MIDAS", 7, 6), "MIDAS-2026-000007");
  assert.strictEqual(D._fmtNum("REC", 42, 4), "REC-2026-0042");
  // O ano vem da data, mesmo que a configuração tenha ficado no ano anterior.
  D.now = () => "2027-01-02T08:00:00";
  assert.strictEqual(D._fmtNum("REC", 43, 4), "REC-2027-0043");
  D.now = agora;
});

test("cada documento tem a sua sequência anual, que recomeça em Janeiro e não repete números", async function () {
  const db = D.db(), agora = D.now, antes = [db.estudantes, db.pagamentos, db.settings.seqAnual];
  db.estudantes = []; db.pagamentos = []; db.settings.seqAnual = undefined;
  D.now = () => "2026-12-31T20:00:00";
  assert.strictEqual(D.nextMatricula(), "MIDAS-2026-000001");
  assert.strictEqual(D.nextRecibo(), "REC-2026-000001");
  assert.strictEqual(D.nextRecibo(), "REC-2026-000002");
  D.now = () => "2027-01-02T08:00:00";
  assert.strictEqual(D.peekRecibo(), "REC-2027-000001");
  assert.strictEqual(D.nextRecibo(), "REC-2027-000001");
  assert.strictEqual(D.nextMatricula(), "MIDAS-2027-000001");
  const nums = await Promise.all(["matricula", "talao", "declaracao", "caixa", "estagio"].map((t) => D.alocarNumero(t)));
  assert.deepStrictEqual(Array.from(nums), ["MAT-2027-000001", "TAL-2027-000001", "DEC-2027-000001", "CX-2027-000001", "EST-2027-000001"]);
  // Um número já usado num documento (mesmo anulado) não volta, ainda que o contador se perca.
  db.pagamentos = [{ id: "x", recibo: "REC-2027-000007", anulado: true }]; db.settings.seqAnual = {};
  assert.strictEqual(D.nextRecibo(), "REC-2027-000008");
  db.pagamentos.push({ id: "y", recibo: "REC-2027-000009" });
  assert.deepStrictEqual(Array.from(D.lacunasRecibos()).slice(-2), ["REC-2027-000006", "REC-2027-000008"]);
  D.now = agora; db.estudantes = antes[0]; db.pagamentos = antes[1]; db.settings.seqAnual = antes[2];
});

test("à meia-noite o ano é o de Luanda, seja qual for o fuso do aparelho", function () {
  assert.strictEqual(D._serie("recibo", "2026-12-31T22:59:00Z"), "REC-2026-");
  assert.strictEqual(D._serie("recibo", "2026-12-31T23:30:00Z"), "REC-2027-");
});

test("totalPagoEstudante soma só os pagamentos do estudante", function () {
  const db = D.db();
  db.estudantes = [{ id: "e1", nome: "A" }, { id: "e2", nome: "B" }];
  db.pagamentos = [
    { id: "p1", estudanteId: "e1", valorPago: 30000 },
    { id: "p2", estudanteId: "e1", valorPago: 20000 },
    { id: "p3", estudanteId: "e2", valorPago: 5000 }
  ];
  assert.strictEqual(D.totalPagoEstudante("e1"), 50000);
  assert.strictEqual(D.totalPagoEstudante("e2"), 5000);
});

test("saldoDevedor = total do curso menos o pago (0 se sem total)", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Curso X", valorTotal: 100000 }, { id: "c2", nome: "Sem Total", valorTotal: 0 }];
  db.estudantes = [{ id: "e1", nome: "A", curso: "Curso X" }, { id: "e2", nome: "B", curso: "Sem Total" }];
  db.pagamentos = [{ id: "p1", estudanteId: "e1", valorPago: 30000 }];
  assert.strictEqual(D.saldoDevedor(db.estudantes[0]), 70000);
  assert.strictEqual(D.saldoDevedor(db.estudantes[1]), 0); // curso sem valor total
});

test("estudantesSemelhantes deteta duplicados (acentos, maiúsculas, contido)", function () {
  const db = D.db();
  db.estudantes = [
    { id: "1", nome: "João Silva", matricula: "M1", contacto: "923000000", bi: "123BI" },
    { id: "2", nome: "Ana Sousa", matricula: "M2", contacto: "924111111" }
  ];
  assert.strictEqual(D.estudantesSemelhantes("joao silva").length, 1);   // acentos/maiúsculas
  assert.strictEqual(D.estudantesSemelhantes("Silva").length, 1);        // nome contido
  assert.strictEqual(D.estudantesSemelhantes("João Pedro Silva").length, 1); // >=2 tokens comuns
  assert.strictEqual(D.estudantesSemelhantes("Carlos Mendes").length, 0); // diferente
  assert.strictEqual(D.estudantesSemelhantes("Outro", "923000000").length, 1); // mesmo contacto
  assert.strictEqual(D.estudantesSemelhantes("Outro", "", "123bi").length, 1);  // mesmo BI
});

test("mapaPropinas gera itens (inscrição + mensalidades) e estados", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Curso Z", valorInscricao: 10000, valorMatricula: 0, valorMensalidade: 12500, valorTotal: 235000, duracao: "18 meses", valorEstagio: 0, valorDefesa: 0, valorCertificado: 0 }];
  db.estudantes = [{ id: "e1", nome: "X", curso: "Curso Z", dataMatricula: "2026-01-10" }];
  db.pagamentos = [
    { id: "p1", estudanteId: "e1", categoria: "Inscrição", emolumento: "Inscrição", valorPago: 10000 },
    { id: "p2", estudanteId: "e1", categoria: "Propina", emolumento: "Propina", valorPago: 25000 }
  ];
  const m = D.mapaPropinas(db.estudantes[0]);
  assert.strictEqual(m.itens.length, 19); // 1 inscrição + 18 mensalidades
  assert.strictEqual(m.itens[0].estado, "Pago"); // inscrição
  const pagas = m.itens.filter(function (i) { return i.categoria === "Propina" && i.estado === "Pago"; }).length;
  assert.strictEqual(pagas, 2); // 25000 / 12500
});

test("mapaPropinas não conta em dobro recibos com vários emolumentos (itens)", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Curso M", valorInscricao: 10000, valorMatricula: 0, valorMensalidade: 12500, valorTotal: 235000, duracao: "18 meses", valorEstagio: 0, valorDefesa: 0, valorCertificado: 0 }];
  db.estudantes = [{ id: "e1", nome: "X", curso: "Curso M", dataMatricula: "2026-01-10" }];
  db.pagamentos = [{
    id: "p1", estudanteId: "e1", valorPago: 22500, categoria: "Inscrição", emolumento: "Inscrição + Propina",
    itens: [
      { categoria: "Inscrição", emolumento: "Inscrição", valorPago: 10000 },
      { categoria: "Propina", emolumento: "Propina", valorPago: 12500 }
    ]
  }];
  const m = D.mapaPropinas(db.estudantes[0]);
  assert.strictEqual(m.totalPago, 22500); // antes contava 32.500 (10.000 + 22.500)
  const insc = m.itens.filter(function (i) { return i.categoria === "Inscrição"; })[0];
  assert.strictEqual(insc.valorPago, 10000);
  const propPagas = m.itens.filter(function (i) { return i.categoria === "Propina" && i.estado === "Pago"; }).length;
  assert.strictEqual(propPagas, 1); // 12.500 = 1 mensalidade, não 2
});

test("mapaPropinas: vencimento não transborda o mês (31/01 -> 28/02)", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Curso V", valorInscricao: 0, valorMatricula: 0, valorMensalidade: 1000, valorTotal: 18000, duracao: "18 meses", valorEstagio: 0, valorDefesa: 0, valorCertificado: 0 }];
  db.estudantes = [{ id: "e1", nome: "Z", curso: "Curso V", dataMatricula: "2026-01-31" }];
  db.pagamentos = [];
  const m = D.mapaPropinas(db.estudantes[0]);
  const m2 = m.itens.filter(function (i) { return i.descricao === "Mensalidade 2"; })[0];
  assert.strictEqual(m2.vencimento, "2026-02-28"); // não "2026-03-03"
});

test("dívida conta o pagamento da matrícula e usa o valorTotal do curso", function () {
  const db = D.db();
  // Cenário de produção: Enfermagem — inscrição 17.500 + 18×12.500 = 242.500,
  // mas o valorTotal contratado é 235.000.
  db.cursos = [{ id: "c1", nome: "Curso Médio de Enfermagem", valorInscricao: 17500, valorMatricula: 0, valorMensalidade: 12500, valorTotal: 235000, duracao: "18 meses", valorEstagio: 0, valorDefesa: 0, valorCertificado: 0 }];
  db.estudantes = [{ id: "e1", nome: "Teste", curso: "Curso Médio de Enfermagem", dataMatricula: "2026-12-01" }];
  db.pagamentos = [
    { id: "p1", estudanteId: "e1", categoria: "Matrícula", emolumento: "Matrícula", valorPago: 1000 },
    { id: "p2", estudanteId: "e1", categoria: "Propina", emolumento: "Propina", valorPago: 2000 }
  ];
  const m = D.mapaPropinas(db.estudantes[0]);
  // Total do carnê = valorTotal (235.000), não a soma inflacionada (242.500).
  assert.strictEqual(m.totalPrevisto, 235000);
  // O pagamento lançado como "Matrícula" (0 no curso) NÃO se perde: abate à dívida.
  assert.strictEqual(m.totalPago, 3000);
  assert.strictEqual(m.totalDivida, 232000);
  assert.strictEqual(D.saldoDevedor(db.estudantes[0]), 232000);
});

test("dívida do curso não abate compras à parte (túnica, fascículo, multa)", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Curso Médio de Farmácia", valorInscricao: 17500, valorMatricula: 0, valorMensalidade: 12500, valorTotal: 235000, duracao: "18 meses", valorEstagio: 0, valorDefesa: 0, valorCertificado: 0 }];
  db.estudantes = [{ id: "e1", nome: "Teste", curso: "Curso Médio de Farmácia", dataMatricula: "2026-12-01" }];
  db.pagamentos = [
    { id: "p1", estudanteId: "e1", categoria: "Inscrição", emolumento: "Inscrição", valorPago: 17500 },
    { id: "p2", estudanteId: "e1", categoria: "Túnica", emolumento: "Túnica", valorPago: 20000 },
    { id: "p3", estudanteId: "e1", categoria: "Fascículo", emolumento: "Fascículo", valorPago: 18000 },
    // recibo com vários emolumentos: só a propina conta para o curso
    { id: "p4", estudanteId: "e1", valorPago: 14500, itens: [
      { categoria: "Propina", emolumento: "Propina", valorPago: 12500 },
      { categoria: "Outros", emolumento: "Multa", valorPago: 2000 }
    ] }
  ];
  const m = D.mapaPropinas(db.estudantes[0]);
  assert.strictEqual(m.totalPago, 30000);
  assert.strictEqual(m.totalDivida, 205000);
  assert.strictEqual(D.saldoDevedor(db.estudantes[0]), 205000);
  assert.strictEqual(D.saldoDevedor(db.estudantes[0], D._totalPagoIndex()), 205000);
});

test("queryEstudantes ignora acentos na busca (joao encontra João)", async function () {
  const db = D.db();
  db.cursos = [];
  db.estudantes = [{ id: "e1", nome: "João Manuel", matricula: "M1", estado: "ativo", dataMatricula: "2026-01-01" }];
  db.pagamentos = [];
  const r = await D.queryEstudantes({ busca: "joao", porPagina: 10 });
  assert.strictEqual(r.total, 1);
});

test("U.hoje/agoraISO usam data LOCAL sem 'Z'", function () {
  const h = U.hoje();
  assert.match(h, /^\d{4}-\d{2}-\d{2}$/);
  const a = U.agoraISO();
  assert.ok(a.indexOf("Z") < 0);         // hora local, sem sufixo UTC
  assert.strictEqual(a.slice(0, 10), h); // começa na data de hoje
});

test("aptidaoDefesa fica Não apto com dívida", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "C", valorTotal: 100000 }];
  db.estudantes = [{ id: "e1", nome: "Y", curso: "C" }];
  db.pagamentos = [];
  db.estagios = [];
  const r = D.aptidaoDefesa(db.estudantes[0]);
  assert.strictEqual(r.apto, false);
  assert.ok(r.motivos.indexOf("Propinas regularizadas") >= 0);
});

test("_csvCell neutraliza injeção de fórmulas (CSV injection)", function () {
  assert.strictEqual(U._csvCell("=1+1"), "'=1+1");
  assert.strictEqual(U._csvCell("+chamada"), "'+chamada");
  assert.strictEqual(U._csvCell("@x"), "'@x");
  assert.strictEqual(U._csvCell("João"), "João"); // texto normal intacto
});

test("parseCSV remove BOM e deteta delimitador", function () {
  const rows = U.parseCSV("﻿nome;contacto\nMaria;923");
  assert.strictEqual(rows[0][0], "nome"); // sem BOM colado ao 1º cabeçalho
  assert.strictEqual(rows[1][1], "923");
});

test("_mesesDuracao aceita singular/plural e acento", function () {
  assert.strictEqual(D._mesesDuracao("18 meses"), 18);
  assert.strictEqual(D._mesesDuracao("1 mês"), 1);
  assert.strictEqual(D._mesesDuracao("4 semanas"), 0);
});

test("parseMoeda interpreta pt, inglês e simples sem corromper", function () {
  assert.strictEqual(U.parseMoeda("1.000,50"), 1000.5); // pt
  assert.strictEqual(U.parseMoeda("1,000.50"), 1000.5); // inglês
  assert.strictEqual(U.parseMoeda("1500.50"), 1500.5);  // só ponto decimal
  assert.strictEqual(U.parseMoeda("1500,5"), 1500.5);   // só vírgula decimal
  assert.strictEqual(U.parseMoeda("1.000"), 1000);      // ponto = milhares
  assert.strictEqual(U.parseMoeda("1.000.000"), 1000000);
  assert.strictEqual(U.parseMoeda("Kz 2 500"), 2500);
  assert.strictEqual(U.parseMoeda(""), 0);
  assert.strictEqual(U.parseMoeda(null), 0);
});

test("numInput lê campos type=number com ponto decimal (sem milhares)", function () {
  assert.strictEqual(U.numInput("1500.5"), 1500.5);  // antes parseMoeda dava 15005
  assert.strictEqual(U.numInput("12500"), 12500);
  assert.strictEqual(U.numInput(""), 0);
  assert.strictEqual(U.numInput("abc"), 0);
});

test("renomearCurso: estudantes e registos mudam, pagamentos ficam intactos, a dívida mantém-se (N-48)", async function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Flebotomia", valorTotal: 35000 }, { id: "c2", nome: "Logística", valorTotal: 25000 }];
  db.estudantes = Array.from({ length: 500 }, (_, i) => ({ id: "e" + i, nome: "Ana " + i, curso: "Flebotomia" }));
  db.pagamentos = db.estudantes.map((e, i) => ({ id: "p" + i, estudanteId: e.id, curso: "Flebotomia", valorPago: i % 2 ? 10000 : 35000 }));
  db.registos = [{ id: "r1", tipo: "turma", curso: "Flebotomia", nome: "T1" }, { id: "r2", tipo: "nota", turma: "Flebotomia · Manhã" }, { id: "r3", tipo: "turma", curso: "Logística" }];
  const antes = db.estudantes.map((e) => D.saldoDevedor(e)), recibos = JSON.stringify(db.pagamentos);
  const r = await D.renomearCurso("c1", "Flebotomia Avançada");
  assert.deepStrictEqual(r, { estudantes: 500, registos: 2 });
  assert.deepStrictEqual(db.estudantes.map((e) => D.saldoDevedor(e)), antes);
  assert.strictEqual(antes.reduce((s, v) => s + v, 0), 250 * 25000);
  assert.strictEqual(JSON.stringify(db.pagamentos), recibos);
  assert.strictEqual(D.nomeCursoActual("Flebotomia"), "Flebotomia Avançada");
  assert.deepStrictEqual(db.registos.map((x) => x.curso || x.turma), ["Flebotomia Avançada", "Flebotomia Avançada · Manhã", "Logística"]);
  await assert.rejects(D.renomearCurso("c2", "flebotomia"), /já foi do curso/);
  await assert.rejects(D.renomearCurso("c2", "Flebotomia avançada"), /Já existe/);
  db.registos = [];
});

test("curso e unidade com histórico não se eliminam (N-49, N-50)", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Novo", nomesAnteriores: ["Velho"] }, { id: "c2", nome: "Vazio" }];
  db.estudantes = []; db.pagamentos = [{ id: "p", curso: "Velho", unidade: "Viana" }];
  assert.throws(() => D.deleteCurso("c1"), /não pode ser eliminado/);
  D.deleteCurso("c2");
  assert.deepStrictEqual(db.cursos.map((c) => c.id), ["c1"]);
  assert.strictEqual(D.referenciasUnidade("Viana").total, 1);
  assert.strictEqual(D.referenciasUnidade("Benguela").total, 0);
});

test("repor o catálogo não muda os cursos que existem", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Enfermagem Geral", nomesAnteriores: ["Curso Médio de Enfermagem"], valorMensalidade: 13000 }];
  D.reporCatalogo();
  assert.strictEqual(db.cursos[0].valorMensalidade, 13000);
  assert.ok(!db.cursos.some((c) => c.nome === "Curso Médio de Enfermagem"));
  assert.ok(db.cursos.length > 10);
});

test("documento: formato do BI, outro documento declarado e repetido em qualquer unidade (N-53, N-54)", function () {
  const db = D.db();
  db.estudantes = [{ id: "a", matricula: "M1", bi: "001234567la041", unidade: "Viana" }];
  assert.match(D.erroDocumento("00TESTE7"), /9 algarismos/);
  assert.match(D.erroDocumento(""), /Indique/);
  assert.match(D.erroDocumento("001234567 LA-041"), /Já existe.*M1/);
  assert.strictEqual(D.erroDocumento("001234567LA041", "BI", "a"), "");
  assert.strictEqual(D.erroDocumento("001234568LA041"), "");
  assert.match(D.erroDocumento("N12"), /9 algarismos/);
  assert.strictEqual(D.erroDocumento("N1234567", "Passaporte"), "");
  assert.match(D.erroDocumento("N1", "Outro"), /entre 5 e 20/);
});

test("pagamento com data antiga não bloqueia a Secretaria (N-51)", async function () {
  const db = D.db(), dias = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); };
  db.cursos = []; db.fechos = []; db.pagamentos = [];
  db.estudantes = [{ id: "e1", nome: "Ana", unidade: "Viana" }];
  const p = await D.criarPagamento(db.estudantes[0], { data: dias(3) + "T10:00:00", emolumento: "Outros", valorPago: 100 });
  assert.ok(p.registadoEm);
  assert.strictEqual(D.caixaPorFechar("Viana"), null);
  delete p.registadoEm;
  assert.ok(D.caixaPorFechar("Viana"));
  p.anulado = true;
  assert.strictEqual(D.caixaPorFechar("Viana"), null);
  window.MidasPerfil = { direccao: () => false };
  await assert.rejects(D.criarPagamento(db.estudantes[0], { data: dias(30), valorPago: 200 }), /mais de 7 dias/);
  window.MidasPerfil = { direccao: () => true };
  await assert.rejects(D.criarPagamento(db.estudantes[0], { data: dias(3650), valorPago: 200 }), /mais de um ano/);
  await D.criarPagamento(db.estudantes[0], { data: dias(30), valorPago: 200 });
  delete window.MidasPerfil;
});

test("senha: 8 caracteres com letras e números (N-59)", function () {
  ["123456", "12345678", "abcdefgh", "abc1234", ""].forEach((s) => assert.ok(U.erroSenha(s), s));
  assert.strictEqual(U.erroSenha("Luanda26"), "");
});

test("criarPagamento: total = soma dos itens; rejeita data inválida e dia fechado", async function () {
  const db = D.db();
  db.estudantes = [{ id: "e1", nome: "Ana", matricula: "M1", curso: "C" }];
  db.pagamentos = []; db.fechos = [];
  const pag = await D.criarPagamento(db.estudantes[0], {
    data: "2026-06-10T10:00:00", formaPagamento: "Dinheiro", funcionario: "Maria",
    itens: [{ categoria: "Inscrição", emolumento: "Inscrição", valorPago: 10000 }, { categoria: "Propina", emolumento: "Propina", valorPago: 12500 }]
  });
  assert.strictEqual(pag.valorPago, 22500);
  assert.strictEqual(pag.emolumento, "Inscrição + Propina");
  assert.ok(pag.recibo);
  await assert.rejects(D.criarPagamento(db.estudantes[0], { data: "31/05/2026", valorPago: 1000 }));
  db.fechos = [{ id: "f1", data: "2026-06-11", funcionario: "Todos" }];
  await assert.rejects(D.criarPagamento(db.estudantes[0], { data: "2026-06-11T09:00:00", valorPago: 1000 }));
});

test("resumoCaixa agrega por forma/emolumento e rateia itens", function () {
  const db = D.db();
  db.fechos = [];
  db.pagamentos = [
    { id: "p1", data: "2026-06-10T10:00:00", valorPago: 22500, formaPagamento: "Dinheiro", funcionario: "Maria",
      itens: [{ emolumento: "Inscrição", valorPago: 10000 }, { emolumento: "Propina", valorPago: 12500 }] },
    { id: "p2", data: "2026-06-10T11:00:00", valorPago: 5000, formaPagamento: "TPA", funcionario: "Maria", emolumento: "Túnica" }
  ];
  const r = D.resumoCaixa("2026-06-10", "");
  assert.strictEqual(r.totalGeral, 27500);
  assert.strictEqual(r.totais["Dinheiro"], 22500);
  assert.strictEqual(r.totais["TPA"], 5000);
  assert.strictEqual(r.porEmol["Inscrição"], 10000);
  assert.strictEqual(r.porEmol["Propina"], 12500);
  assert.strictEqual(r.porEmol["Túnica"], 5000);
  assert.strictEqual(r.recibos.length, 2);
});

test("import valida a forma do backup (não aceita vazio/malformado)", function () {
  const guardado = D.export();
  assert.throws(function () { D.import("{}"); });               // sem arrays
  assert.throws(function () { D.import('{"estudantes":[]}'); }); // falta pagamentos
  const r = D.import(JSON.stringify({ estudantes: [], pagamentos: [], settings: { anoLetivo: "2026" } }));
  assert.ok(Array.isArray(r.estudantes));                       // bem-formado passa
  D.import(guardado);                                           // restaura estado p/ outros testes
});

test("saldoDevedor aplica desconto/bolsa do estudante", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "C", valorTotal: 100000 }];
  db.estudantes = [{ id: "e1", nome: "A", curso: "C", desconto: 20000 }];
  db.pagamentos = [{ id: "p1", estudanteId: "e1", valorPago: 30000 }];
  assert.strictEqual(D.saldoDevedor(db.estudantes[0]), 50000); // 100000 - 20000 - 30000
});

test("aptidaoDefesa: emolumento da defesa exige o valor configurado (C8)", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "C", valorTotal: 0 }];
  db.emolumentos = [{ id: "em1", nome: "Emolumentos da Defesa", categoria: "Emolumentos da Defesa", valor: 150000, estado: "ativo" }];
  db.estudantes = [{ id: "e1", nome: "Y", curso: "C", desconto: 0 }];
  db.estagios = [];
  db.pagamentos = [{ id: "p1", estudanteId: "e1", categoria: "Emolumentos da Defesa", emolumento: "Emolumentos da Defesa", valorPago: 5000 }];
  const cParcial = D.aptidaoDefesa(db.estudantes[0]).criterios.filter(function (c) { return c.id === "defesa"; })[0];
  assert.strictEqual(cParcial.ok, false); // 5000 < 150000
  db.pagamentos = [{ id: "p2", estudanteId: "e1", categoria: "Emolumentos da Defesa", emolumento: "Emolumentos da Defesa", valorPago: 150000 }];
  const cTotal = D.aptidaoDefesa(db.estudantes[0]).criterios.filter(function (c) { return c.id === "defesa"; })[0];
  assert.strictEqual(cTotal.ok, true); // pago o valor completo
});

test("resumoCobranca separa vencido (passado) de futuro", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "C", valorInscricao: 0, valorMatricula: 0, valorMensalidade: 1000, valorTotal: 18000, duracao: "18 meses", valorEstagio: 0, valorDefesa: 0, valorCertificado: 0 }];
  db.estudantes = [{ id: "e1", nome: "Ana", curso: "C", dataMatricula: "2020-01-10" }];
  db.pagamentos = [];
  const r = D.resumoCobranca(db.estudantes[0]);
  assert.strictEqual(r.total, 18000);
  assert.strictEqual(r.vencido, 18000); // matrícula em 2020 → tudo vencido
  assert.strictEqual(r.futuro, 0);
});

test("lixo: eliminar devolve o item, e restaurar repõe o registo", function () {
  const db = D.db();
  db.estudantes = [{ id: "e1", nome: "Ana" }];
  db.pagamentos = []; db.lixo = [];
  const lx = D.deleteEstudante("e1");
  assert.ok(lx && lx.tipo === "estudante" && lx.id);  // devolve o item de lixo (p/ espelhar)
  assert.strictEqual(db.estudantes.length, 0);
  assert.strictEqual(D.lixo().length, 1);
  assert.strictEqual(D.restaurarLixo(lx.id), true);
  assert.strictEqual(db.estudantes.length, 1);
  assert.strictEqual(D.lixo().length, 0);
});

test("diaFechadoPara: dia com fecho 'Todos' fica fechado (dia local)", function () {
  const db = D.db();
  db.fechos = [{ id: "f1", data: "2026-06-10", funcionario: "Todos" }];
  assert.strictEqual(D.diaFechadoPara("2026-06-10T15:00:00"), true);
  assert.strictEqual(D.diaFechadoPara("2026-06-11T09:00:00"), false);
});

test("esc escapa HTML", function () {
  assert.strictEqual(U.esc('<a>&"\''), "&lt;a&gt;&amp;&quot;&#39;");
});

test("moeda usa sempre Kwanza (Kz), ignorando qualquer símbolo configurado", function () {
  const db = D.db();
  db.settings.moeda = '"><img src=x onerror=alert(1)>'; // símbolo malicioso é ignorado
  db.settings.casasDecimais = 2;
  const s = U.moeda(1500);
  assert.ok(/ Kz$/.test(s), "termina em Kz: " + s);              // sempre Kz
  assert.ok(s.indexOf("<img") < 0 && s.indexOf("onerror") < 0);  // sem injeção
  assert.ok(/^0,00 Kz$|^0\.00 Kz$/.test(U.moeda(0)), U.moeda(0)); // 2 casas decimais
});

test("queryEstudantes filtra, ordena e pagina (versão local)", async function () {
  const db = D.db();
  db.cursos = [];
  db.estudantes = [];
  for (let i = 1; i <= 120; i++) {
    db.estudantes.push({
      id: "e" + i, nome: "Estudante " + i, matricula: "M" + i,
      curso: i % 2 ? "A" : "B", estado: "ativo",
      dataMatricula: "2026-01-" + String((i % 28) + 1).padStart(2, "0")
    });
  }
  db.pagamentos = [];
  const p1 = await D.queryEstudantes({ porPagina: 50, pagina: 1 });
  assert.strictEqual(p1.total, 120);
  assert.strictEqual(p1.rows.length, 50);
  assert.strictEqual(p1.nPaginas, 3);
  const p3 = await D.queryEstudantes({ porPagina: 50, pagina: 3 });
  assert.strictEqual(p3.rows.length, 20);          // última página: 120 - 100
  const fa = await D.queryEstudantes({ curso: "A", porPagina: 1000 });
  assert.strictEqual(fa.total, 60);
  const bus = await D.queryEstudantes({ busca: "M7", porPagina: 1000 });
  assert.ok(bus.total >= 1);
});

test("caixaBloqueado deteta dia anterior com movimentos por fechar", function () {
  const db = D.db();
  db.fechos = [];
  const hoje = new Date().toISOString().slice(0, 10);
  const ontem = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  db.pagamentos = [{ id: "p1", valorPago: 1000, data: ontem + "T10:00:00" }];
  assert.strictEqual(D.caixaBloqueado(), ontem);           // ontem por fechar -> bloqueado
  db.fechos = [{ id: "f1", data: ontem, funcionario: "Todos" }];
  assert.strictEqual(D.caixaBloqueado(), null);            // ontem fechado -> ok
  // movimentos só de hoje nunca bloqueiam
  db.fechos = []; db.pagamentos = [{ id: "p2", valorPago: 500, data: hoje + "T09:00:00" }];
  assert.strictEqual(D.caixaBloqueado(), null);
});

test("aptidaoDefesa respeita os critérios configurados", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "C", valorTotal: 0 }]; // sem total -> saldo 0
  db.estudantes = [{ id: "e1", nome: "Z", curso: "C" }];
  db.pagamentos = []; db.estagios = [];
  db.settings.criteriosAptidao = ["propinas"];          // só propinas
  let r = D.aptidaoDefesa(db.estudantes[0]);
  assert.strictEqual(r.criterios.length, 1);
  assert.strictEqual(r.apto, true);                     // saldo 0 -> apto
  db.settings.criteriosAptidao = ["exame"];             // exige exame (não pago)
  r = D.aptidaoDefesa(db.estudantes[0]);
  assert.strictEqual(r.apto, false);
  delete db.settings.criteriosAptidao;                  // sem config -> todos
  r = D.aptidaoDefesa(db.estudantes[0]);
  assert.strictEqual(r.criterios.length, 10);
  assert.ok(!r.motivos.some(function (m) { return /ertificado|eclara/.test(m); }));  // sem emolumento no sistema
});

test("aptidão: critérios reconhecem variações (júri/jurado, sala da defesa)", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "C", valorTotal: 0 }];
  db.estudantes = [{ id: "e1", nome: "W", curso: "C" }];
  db.estagios = [];
  db.pagamentos = [
    { id: "p1", estudanteId: "e1", emolumento: "Mesa de Jurados", categoria: "Mesa de Jurados", valorPago: 19999 },
    { id: "p2", estudanteId: "e1", emolumento: "Sala de Defesa", categoria: "Sala de Defesa", valorPago: 10998 }
  ];
  db.settings.criteriosAptidao = ["juri"];
  assert.strictEqual(D.aptidaoDefesa(db.estudantes[0]).apto, true);   // "Mesa de Jurados" conta para júri
  db.settings.criteriosAptidao = ["sala"];
  assert.strictEqual(D.aptidaoDefesa(db.estudantes[0]).apto, true);   // "Sala de Defesa" conta para sala
  db.settings.criteriosAptidao = ["exame"];
  assert.strictEqual(D.aptidaoDefesa(db.estudantes[0]).apto, false);  // exame não pago
});

test("turmas agrupa por curso+período+ano e conta dívidas", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Enfermagem", valorTotal: 100000 }];
  db.estudantes = [
    { id: "e1", nome: "Ana", curso: "Enfermagem", periodo: "Manhã", dataMatricula: "2026-02-01" },
    { id: "e2", nome: "Bruno", curso: "Enfermagem", periodo: "Manhã", dataMatricula: "2026-03-01" },
    { id: "e3", nome: "Carlos", curso: "Enfermagem", periodo: "Tarde", dataMatricula: "2026-01-01" }
  ];
  db.pagamentos = [{ id: "p1", estudanteId: "e1", valorPago: 100000 }]; // Ana regularizada
  const ts = D.turmas();
  assert.strictEqual(ts.length, 2);                       // Manhã-2026 e Tarde-2026
  const manha = ts.filter(function (t) { return t.periodo === "Manhã"; })[0];
  assert.strictEqual(manha.total, 2);
  assert.strictEqual(manha.regularizados, 1);
  assert.strictEqual(manha.comDivida, 1);
});

test("pesquisarEstudantes encontra por 1º nome e matrícula", function () {
  const db = D.db();
  db.estudantes = [{ id: "e1", nome: "João Manuel", matricula: "M1", curso: "Enf" }, { id: "e2", nome: "Maria", matricula: "M2" }];
  db.pagamentos = [];
  assert.strictEqual(D.pesquisarEstudantes("joão").length, 1);
  assert.strictEqual(D.pesquisarEstudantes("M2").length, 1);
  assert.strictEqual(D.pesquisarEstudantes("xyz").length, 0);
});

test("resolverEstudante: único resolve; homónimos devolvem null (não adivinha)", function () {
  const db = D.db();
  db.estudantes = [
    { id: "e1", nome: "Ana Maria", matricula: "M1" },
    { id: "e2", nome: "João Silva", matricula: "M2" },
    { id: "e3", nome: "João Silva", matricula: "M3" }
  ];
  db.pagamentos = [];
  assert.strictEqual(D.resolverEstudante("Ana Maria").id, "e1");        // único exato
  assert.strictEqual(D.resolverEstudante("ana maria").id, "e1");        // acentos/maiúsculas
  assert.strictEqual(D.resolverEstudante("João Silva"), null);          // homónimos → null
  assert.strictEqual(D.resolverEstudante("João Silva · M2").id, "e2");  // desambiguado por matrícula
  assert.strictEqual(D.resolverEstudante("inexistente"), null);
});

test("_totalPagoIndex soma por estudante e saldoDevedor usa o índice", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "Curso X", valorTotal: 100000 }];
  db.estudantes = [{ id: "e1", nome: "Ana", curso: "Curso X" }, { id: "e2", nome: "Bia", curso: "Curso X" }];
  db.pagamentos = [
    { id: "p1", estudanteId: "e1", valorPago: 30000 },
    { id: "p2", estudanteId: "e1", valorPago: 20000 },
    { id: "p3", estudanteId: "e2", valorPago: 100000 },
    { id: "p4", estudanteId: null, valorPago: 999 } // sem estudante: ignorado
  ];
  const idx = D._totalPagoIndex();
  assert.strictEqual(idx.e1, 50000);
  assert.strictEqual(idx.e2, 100000);
  // saldoDevedor com índice == saldoDevedor sem índice (mesmo resultado)
  assert.strictEqual(D.saldoDevedor(db.estudantes[0], idx), D.saldoDevedor(db.estudantes[0]));
  assert.strictEqual(D.saldoDevedor(db.estudantes[0], idx), 50000);
  assert.strictEqual(D.saldoDevedor(db.estudantes[1], idx), 0);
});

/* ====================== CRM WhatsApp ====================== */
test("normalizarTelefone produz o formato canónico de Angola", function () {
  assert.strictEqual(D.normalizarTelefone("923456789"), "+244923456789");
  assert.strictEqual(D.normalizarTelefone("+244923456789"), "+244923456789");
  assert.strictEqual(D.normalizarTelefone("244923456789"), "+244923456789");
  assert.strictEqual(D.normalizarTelefone("00244 923 456 789"), "+244923456789");
  assert.strictEqual(D.normalizarTelefone("(+244) 923-456-789"), "+244923456789");
  assert.strictEqual(D.normalizarTelefone("12345"), ""); // incompleto
  assert.strictEqual(D.telefoneWhats("923456789"), "244923456789");
});

test("parsearLeads lê só número, nome + número e várias linhas", function () {
  var um = D.parsearLeads("923456789");
  assert.strictEqual(um.length, 1);
  assert.strictEqual(um[0].telefone, "+244923456789");
  assert.strictEqual(um[0].nome, "Sem nome");

  var nomeNum = D.parsearLeads("João Manuel — 923456789");
  assert.strictEqual(nomeNum[0].nome, "João Manuel");
  assert.strictEqual(nomeNum[0].telefone, "+244923456789");

  var varios = D.parsearLeads("João Manuel 923456789 Enfermagem Manhã\nMaria Pedro 926000111 Farmácia Tarde");
  assert.strictEqual(varios.length, 2);
  assert.strictEqual(varios[0].periodo, "Manhã");
  assert.strictEqual(varios[1].telefone, "+244926000111");
});

test("parsearLeads lê bloco com rótulos (Nome:/Contacto:/Curso:/Período:)", function () {
  var txt = "Nome: Maria Pedro\nContacto: 926000111\nCurso: Enfermagem\nPeríodo: Manhã";
  var r = D.parsearLeads(txt);
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].nome, "Maria Pedro");
  assert.strictEqual(r[0].telefone, "+244926000111");
  assert.strictEqual(r[0].periodo, "Manhã");
});

test("importarLeads cria e deduplica por telefone", function () {
  var db = D.db(); db.leads = [];
  var r1 = D.importarLeads("Carlos 931222333\nAna 931000222");
  assert.strictEqual(r1.criados, 2);
  assert.strictEqual(D.leads().length, 2);
  // mesmo número noutro formato -> atualiza, não duplica
  var r2 = D.importarLeads("Carlos Domingos +244931222333 Farmácia");
  assert.strictEqual(r2.criados, 0);
  assert.strictEqual(r2.atualizados, 1);
  assert.strictEqual(D.leads().length, 2);
  assert.strictEqual(D.leadByTelefone("931222333").curso, "Farmácia");
});

test("aplicarVariaveis substitui {nome} {curso} {periodo} {telefone}", function () {
  var lead = { nome: "Ana", curso: "Enfermagem", periodo: "Manhã", telefone: "+244923000000" };
  assert.strictEqual(
    D.aplicarVariaveis("Olá {nome}, sobre {curso} ({periodo})", lead),
    "Olá Ana, sobre Enfermagem (Manhã)");
  // variável em falta fica detetada
  var faltam = D.variaveisEmFalta("Olá {nome}, curso {curso}", { nome: "Ana" });
  assert.ok(faltam.indexOf("{curso}") >= 0);
});

test("mudarEstadoLead regista a transição no histórico", function () {
  var db = D.db(); db.leads = [];
  D.importarLeads("Teste 924000000");
  var lead = D.leadByTelefone("924000000");
  D.mudarEstadoLead(lead.id, "Interessado", { funcionario: "Secretaria" });
  var depois = D.leadById(lead.id);
  assert.strictEqual(depois.estado, "Interessado");
  assert.strictEqual(depois.historico[0].estadoNovo, "Interessado");
  assert.strictEqual(depois.historico[0].estadoAnterior, "Novo Lead");
});

test("parsearLeads lê texto do WhatsApp com emojis, título e Modalidade", function () {
  var txt =
    "🎓 *Pré-inscrição — Grupo Midas Angola*\n\n" +
    "👤 Nome: Candidata Ficticia Exemplo \n" +
    "📱 Contacto: +244 900000001\n" +
    "🎯 Curso: Recepcionista Hospitalar\n" +
    "⏰ Período: Manhã\n" +
    "📅 Modalidade: Fins de semana (Sáb, Dom)";
  var r = D.parsearLeads(txt);
  assert.strictEqual(r.length, 1);
  var l = r[0];
  assert.strictEqual(l.nome, "Candidata Ficticia Exemplo");
  assert.strictEqual(l.telefone, "+244900000001");
  assert.strictEqual(l.curso, "Recepcionista Hospitalar");
  assert.strictEqual(l.periodo, "Manhã");
  // o título institucional não polui o nome nem as observações
  assert.ok(l.nome.indexOf("Pré-inscrição") < 0);
  assert.ok((l.observacoes || "").indexOf("Grupo Midas") < 0);
  // a modalidade fica registada nas observações
  assert.ok((l.observacoes || "").indexOf("Modalidade") >= 0);
});

test("fecho por unidade: fechar uma não fecha nem bloqueia as outras", function () {
  const db = D.db(), antes = { p: db.pagamentos, f: db.fechos };
  const ontem = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  db.pagamentos = [
    { id: "z", unidade: "Zango 2", valorPago: 1000, data: ontem + "T10:00:00", formaPagamento: "Depósito" },
    { id: "v", unidade: "Viana", valorPago: 700, data: ontem + "T11:00:00", formaPagamento: "Depósito" }];
  db.fechos = [{ id: "f1", data: ontem, unidade: "Zango 2", funcionario: "Todos" }];
  assert.strictEqual(D.diaFechadoPara(ontem, "Zango 2"), true);
  assert.strictEqual(D.diaFechadoPara(ontem, "Viana"), false);
  assert.strictEqual(D.caixaBloqueado("Zango 2"), null);
  assert.deepStrictEqual(D.caixaPorFechar("Viana"), { dia: ontem, unidade: "Viana" });
  assert.strictEqual(D.caixaDiaFechado(ontem), false);          // falta Viana
  assert.match(D.erroFecho(ontem, "Zango 2"), /já tem fecho/);
  assert.match(D.erroFecho(ontem, "Todas"), /já tem fecho/);    // o dinheiro do Zango não entra duas vezes
  assert.strictEqual(D.erroFecho(ontem, "Viana"), "");
  assert.strictEqual(D.resumoCaixa(ontem, "", "Viana").totalGeral, 700);
  assert.strictEqual(D.resumoCaixa(ontem, "", "Todas").totalGeral, 1700);
  db.fechos.push({ id: "f2", data: ontem, unidade: "Viana", funcionario: "Todos" });
  assert.strictEqual(D.caixaBloqueado(), null);
  assert.strictEqual(D.caixaDiaFechado(ontem), true);
  db.pagamentos = antes.p; db.fechos = antes.f;
});

test("uma matrícula sem data aparece como «Sem data», não como um mês inventado", function () {
  assert.strictEqual(U.mesAno("-01"), "Sem data"); assert.match(U.mesAno("2026-11-01"), /novembro/);
});

test("WhatsApp: indicativo de Angola, e números incompletos recusados", function () {
  ["923 111 222", "+244 923111222", "00244923111222"].forEach(function (n) { assert.strictEqual(U.whatsappURL(n), "https://wa.me/244923111222"); });
  ["", "12", "92311122", "923111222 / 924111222"].forEach(function (n) { assert.strictEqual(U.whatsappURL(n), ""); });
});

test("aptidão: só conta pagamentos confirmados, exame prático não é recurso, e vale o estágio do Académico", function () {
  const db = D.db();
  db.cursos = [{ id: "c1", nome: "C", valorTotal: 0 }]; db.estudantes = [{ id: "e1", nome: "W", curso: "C" }]; db.estagios = [];
  db.emolumentos = [{ id: "x", nome: "Exame Prático", categoria: "Exame Prático", valor: 16000, estado: "ativo" }];
  const apto = function (id, pags, regs) { db.pagamentos = pags; db.registos = regs || []; db.settings.criteriosAptidao = [id]; return D.aptidaoDefesa(db.estudantes[0]).apto; };
  const p = function (o) { return Object.assign({ id: "p", estudanteId: "e1", emolumento: "Exame Prático", categoria: "Exame Prático", valorPago: 16000 }, o); };
  assert.ok(apto("exame", [p()]));
  assert.ok(!apto("exame", [p({ confirmado: false })]));
  assert.ok(!apto("exame", [p({ anulado: true })]));
  assert.ok(!apto("exame", [p({ emolumento: "Exame de Recurso", categoria: "Exame de Recurso" })]));
  const col = function (t, e) { return [{ id: "k", tipo: "colocacao", estudanteId: "e1", tipoEstagio: t, estado: e }]; };
  assert.ok(apto("estagio_concl", [], col("Curricular", "Concluído")));
  assert.ok(!apto("estagio_concl", [], col("Curricular", "Em curso")));
  assert.ok(!apto("estagio_concl", [], col("Observação", "Concluído")));
  delete db.settings.criteriosAptidao; db.registos = [];
});

test("o valor de um emolumento só muda com motivo, e fica no histórico (N-52)", function () {
  const db = D.db();
  db.emolumentos = [{ id: "x", nome: "Exame Prático", categoria: "Exame Prático", valor: 16000, estado: "ativo" }];
  assert.match(D.saveEmolumento({ id: "x", nome: "Exame Prático", categoria: "Exame Prático", valor: 1 }).error, /motivo/);
  assert.strictEqual(D.emolumentoById("x").valor, 16000);
  const r = D.saveEmolumento({ id: "x", nome: "Exame Prático", categoria: "Exame Prático", valor: 17000, motivo: "Novo preço" }).emolumento;
  assert.strictEqual(r.valor, 17000);
  assert.deepStrictEqual([r.historicoValor[0].antes, r.historicoValor[0].depois, r.historicoValor[0].motivo], [16000, 17000, "Novo preço"]);
});
