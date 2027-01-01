/* ==========================================================================
   demo.js — Demonstração privada com dados fictícios e entrada por perfil.
   Só funciona quando o sistema NÃO está ligado à base de dados
   (MIDAS_CONFIG.supabaseUrl vazio) e MIDAS_CONFIG.demo = true.
   Nada do que aqui se faz toca em dados reais.
   ========================================================================== */
(function (window) {
  "use strict";
  var cfg = window.MIDAS_CONFIG || {};
  var D = window.MidasData, P = window.MidasPerfil;
  if (!cfg.demo || cfg.supabaseUrl || !D || !P) return;

  var CHAVE = "midas_demo_conta", SEMEADO = "midas_demo_semeado_v3";
  var CONTAS = [
    { id: "dg", perfil: "admin", nome: "Director-Geral (demonstração)", unidade: "", nota: "Vê e faz tudo: confirma pagamentos, define preços, autoriza devoluções." },
    { id: "da", perfil: "directora", nome: "Directora Administrativa (demonstração)", unidade: "", nota: "Confirma pagamentos, fecha o caixa, coordena as Secretarias." },
    { id: "sz", perfil: "secretaria", nome: "Secretária de Zango 2 (demonstração)", unidade: "Zango 2", nota: "Inscreve e regista pagamentos só de Zango 2. Não confirma." },
    { id: "sv", perfil: "secretaria", nome: "Secretário de Viana (demonstração)", unidade: "Viana", nota: "O mesmo, só para Viana." },
    { id: "cp", perfil: "coordenador", nome: "Coordenador Pedagógico (demonstração)", unidade: "", nota: "Turmas, cursos e acompanhamento académico. Não vê dinheiro." },
    { id: "ce", perfil: "coordenador_estagios", nome: "Coordenador de Estágios (demonstração)", unidade: "", nota: "Estágios, escalas, presenças de estágio e aulas práticas." },
    { id: "pr", perfil: "professor", nome: "Professor (demonstração)", unidade: "", nota: "Lança notas. Não publica, não vê dinheiro nem contactos." },
    { id: "de", perfil: "delegado", nome: "Delegado de turma (demonstração)", unidade: "", nota: "Marca as presenças das aulas." },
    { id: "es", perfil: "estudante", nome: "Estudante (demonstração)", unidade: "", nota: "Abre o portal do estudante, só com a sua ficha." }
  ];
  function ler() { try { var id = sessionStorage.getItem(CHAVE); return CONTAS.filter(function (c) { return c.id === id; })[0] || null; } catch (e) { return null; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---- Dados fictícios ---------------------------------------------------- */
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function semear() {
    var db = D.load();
    try { if (localStorage.getItem(SEMEADO) && db.estudantes.length) return; } catch (e) {}
    if (db.estudantes.length) return;
    db.unidades = ["Zango 2", "Viana", "Cazenga"];
    db.formasPagamento = ["Transferência", "Depósito", "TPA do Midas"];
    db.periodos = ["Manhã I (08h–10h)", "Manhã II (10h–12h)", "Tarde (13h–15h)", "Sábado (09h–12h)"];
    db.settings.instituicao = "Grupo Midas Angola"; db.settings.razaoSocial = "DEMONSTRAÇÃO — dados fictícios";
    var porConf = ["Flebotomia Avançado", "Tratamento de Feridas", "Primeiros Socorros", "Urgência e Emergência", "Recepcionista Hospitalar", "Enfermagem do Trabalho", "Logística"];
    var norm = function (s) { return D._normNome ? D._normNome(s) : String(s).toLowerCase(); };
    db.cursos.forEach(function (c) { c.unidade = ""; if (porConf.some(function (n) { return norm(c.nome).indexOf(norm(n)) >= 0; })) c.valorMensalidade = 0; });
    var comPreco = db.cursos.filter(function (c) { return Number(c.valorMensalidade) === 12500; }).slice(0, 3);
    if (comPreco.length < 3) comPreco = db.cursos.filter(function (c) { return Number(c.valorMensalidade) > 0; }).slice(0, 3);
    var semPreco = db.cursos.filter(function (c) { return !(Number(c.valorMensalidade) > 0); })[0];
    D.save();
    D.saveCfgAcademico({ confirmacaoObrigatoria: true });

    var hoje = new Date(), inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 4, 6); // aulas começaram há 4 meses
    var nomes = ["Ana", "Bento", "Carla", "Daniel", "Edna", "Fábio", "Graça", "Hélder", "Inês", "Jorge", "Kátia", "Lucas", "Marta", "Nelson", "Olga", "Paulo", "Quitéria", "Rui", "Sara", "Tomás", "Úrsula", "Valter", "Xana", "Zeca"];
    var un = db.unidades, per = db.periodos;
    var ests = [], turmas = {};
    nomes.forEach(function (n, i) {
      var curso = i === 23 && semPreco ? semPreco : comPreco[i % 3];
      var e = { nome: n + " Fictício " + String(i + 1).padStart(2, "0"), matricula: D.nextMatricula(ymd(inicio)), numMatricula: D.proximoNumero("matricula", ymd(inicio)), contacto: "900 000 " + String(100 + i), bi: "000000" + String(100 + i) + "LA000",
        dataNascimento: "2004-0" + (1 + i % 9) + "-15", curso: curso.nome, tipoCurso: curso.tipo, duracao: curso.duracao, regime: curso.regime, periodo: per[i % 2],
        unidade: un[i % 3], dataMatricula: ymd(inicio), inicioAulas: ymd(inicio), estado: "ativo", modulo: "1", observacoes: "Registo fictício de demonstração" };
      e.turma = curso.nome + " · " + e.periodo.split(" (")[0] + " · " + e.unidade;
      D.saveEstudante(e); ests.push(e);
      (turmas[e.turma] = turmas[e.turma] || { nome: e.turma, curso: e.curso, unidade: e.unidade, periodo: e.periodo, estudantes: [] }).estudantes.push(e.id);
    });
    Object.keys(turmas).forEach(function (k, j) {
      var t = turmas[k]; t.tipo = "turma"; t.modulo = "1"; t.inicioAulas = ymd(inicio); t.professor = "Professor Fictício " + (1 + j % 4); t.delegadoId = t.estudantes[0];
      var d = D.estudanteById(t.delegadoId); d.delegado = true; D.saveEstudante(d);
      D.saveRegisto(t);
    });
    function pagar(e, dias, itens, forma, conf) {
      var quando = new Date(inicio.getTime() + dias * 86400000);
      if (quando >= new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) quando = dias < 9000 ? new Date(hoje.getTime() - 86400000) : hoje;
      var total = itens.reduce(function (s, it) { return s + it.valorPago; }, 0);
      D.savePagamento({ recibo: conf ? D.nextRecibo(ymd(quando)) : "", talao: conf ? undefined : D.proximoNumero("talao", ymd(quando)), estudanteId: e.id, estudanteNome: e.nome, matricula: e.matricula, contacto: e.contacto, curso: e.curso, periodo: e.periodo, unidade: e.unidade,
        data: ymd(quando) + "T10:" + String(10 + (dias % 40)) + ":00", emolumento: itens.map(function (i) { return i.emolumento; }).join(" + "), categoria: itens[0].categoria, itens: itens.length > 1 ? itens : undefined,
        mesReferencia: itens[0].mes || "", valorPago: total, formaPagamento: forma, funcionario: e.unidade === "Viana" ? "Secretário de Viana (demonstração)" : "Secretária de " + e.unidade + " (demonstração)",
        confirmado: conf, confirmadoPor: conf ? "Directora Administrativa (demonstração)" : "", confirmadoEm: conf ? ymd(quando) : "" });
    }
    var formas = db.formasPagamento;
    ests.forEach(function (e, i) {
      pagar(e, 0, [{ categoria: "Inscrição", emolumento: "Inscrição", valorPago: 10000 }, { categoria: "Matrícula", emolumento: "Matrícula", valorPago: 7500 }], formas[i % 3], true);
      if (i === 23) return; // curso com preço por configurar: sem mensalidades
      var pagos = [4, 2, 3, 0][i % 4];
      for (var m = 0; m < pagos; m++) pagar(e, 32 + m * 30, [{ categoria: "Propina", emolumento: "Mensalidade", valorPago: 12500, mes: "" }], formas[(i + m) % 3], true);
      if (i % 4 === 2) pagar(e, 9999, [{ categoria: "Propina", emolumento: "Mensalidade", valorPago: 12500 }], "Transferência", false); // hoje, por confirmar
      if (i % 4 === 0) pagar(e, 60, [{ categoria: "Estágio", emolumento: "Estágio de Observação", valorPago: 22000 }], "Depósito", true);
    });
    // Os dias anteriores ficam com o caixa fechado (o sistema não deixa trabalhar com dias por fechar).
    var dias = {}, hj = ymd(hoje);
    D.pagamentos().forEach(function (p) { var d = String(p.data).slice(0, 10); if (d < hj) dias[d] = 1; });
    Object.keys(dias).sort().forEach(function (d) {
      var r = D.resumoCaixa(d, "");
      D.saveFecho({ numero: D.proximoNumero("caixa", d), data: d, funcionario: "Todos", totais: r.totais, porEmol: r.porEmol, porFunc: r.porFunc, totalGeral: r.totalGeral, numRecibos: r.recibos.length,
        recibos: r.recibos.map(function (p) { return { recibo: p.recibo, estudante: p.estudanteNome, valor: p.valorPago, forma: p.formaPagamento, funcionario: p.funcionario }; }),
        fechadoPor: "Directora Administrativa (demonstração)", criadoEm: d + "T17:30:00" });
    });
    var h1 = D.saveRegisto({ tipo: "hospital", nome: "Hospital Fictício do Zango", local: "Zango", activo: true });
    D.saveRegisto({ tipo: "hospital", nome: "Centro de Saúde Fictício de Viana", local: "Viana", activo: true });
    D.saveRegisto({ tipo: "colocacao", numero: D.proximoNumero("estagio"), estudanteId: ests[0].id, tipoEstagio: "Observação", hospitalId: h1.id, estado: "Em curso", dataInicio: ymd(hoje) });
    D.saveRegisto({ tipo: "escala", hospitalId: h1.id, dias: "Segunda a sexta", turno: "07h–11h", horaApresentacao: "06:45", pontoEncontro: "Portão principal", estudantes: [ests[0].id] });
    D.saveRegisto({ tipo: "aviso", titulo: "Início do 2.º trimestre", texto: "As aulas retomam na segunda-feira. Tragam o cartão de estudante.", alvoTipo: "todos", data: ymd(hoje), publicado: true });
    D.saveRegisto({ tipo: "aviso", titulo: "Prova de Anatomia", texto: "A primeira prova de Anatomia é na próxima sexta-feira.", alvoTipo: "turma", alvo: ests[0].turma, data: ymd(hoje), publicado: true });
    [ests[0], ests[3], ests[6]].forEach(function (e, k) {
      D.saveRegisto({ tipo: "nota", estudanteId: e.id, turma: e.turma, disciplina: "Anatomia", modulo: "1", p1: 12 + k, p2: 11 + k, exame: 13, publicada: true });
      D.saveRegisto({ tipo: "presenca", contexto: "aula", estudanteId: e.id, turma: e.turma, data: ymd(hoje), estado: k === 2 ? "Falta" : "Presente" });
    });
    D.saveRegisto({ tipo: "despesa", data: ymd(hoje), unidade: "Zango 2", categoria: "Material", descricao: "Resmas de papel e tinteiro", valor: 18500, forma: "Numerário do caixa", comprovativo: "FT-DEMO-01" });
    D.saveRegisto({ tipo: "despesa", data: ymd(hoje), unidade: "Viana", categoria: "Água e luz", descricao: "Recarga de energia", valor: 10000, forma: "Transferência" });
    D.saveRegisto({ tipo: "indicacao", estudanteId: ests[3].id, indicado: "Candidato Fictício", data: ymd(hoje), unidade: ests[3].unidade, valorBonus: 10000, estado: "Pendente" });
    var art = D.saveRegisto({ tipo: "stock_item", nome: "Bata (uniforme)", unidade: "Zango 2", minimo: 5 });
    D.saveRegisto({ tipo: "stock_mov", itemId: art.id, unidade: "Zango 2", sentido: "Entrada", quantidade: 30, data: ymd(hoje), motivo: "Entrega do fornecedor" });
    D.saveRegisto({ tipo: "stock_mov", itemId: art.id, unidade: "Zango 2", sentido: "Saída", quantidade: 8, data: ymd(hoje), motivo: "Entregues a estudantes" });
    try { localStorage.setItem(SEMEADO, "1"); } catch (e) {}
  }

  /* ---- Ecrã de escolha do perfil ------------------------------------------ */
  function escolher() {
    var motivo = ""; try { motivo = sessionStorage.getItem("midas_saida_motivo") || ""; sessionStorage.removeItem("midas_saida_motivo"); } catch (e) {}
    var el = document.createElement("div");
    el.id = "demoEntrada";
    el.innerHTML = '<div class="demo-caixa"><div class="demo-topo"><img src="assets/logo.png" alt="" class="demo-logo"><div><h1>Grupo Midas Angola</h1><p>Demonstração privada · dados fictícios</p></div></div>' +
      (motivo ? '<p class="demo-aviso">' + esc(motivo.charAt(0).toUpperCase() + motivo.slice(1)) + ".</p>" : "") +
      "<h2>Entrar como</h2><div class=\"demo-lista\">" + CONTAS.map(function (c) {
        return '<button class="demo-conta" data-conta="' + c.id + '"><strong>' + esc(P.rotulo(c.perfil)) + (c.unidade ? " · " + esc(c.unidade) : "") + "</strong><span>" + esc(c.nota) + "</span></button>";
      }).join("") + '</div><p class="demo-rodape">Nada do que fizer aqui altera dados reais. <a href="#" id="demoRepor">Repor os dados de demonstração</a></p></div>';
    document.body.appendChild(el);
    el.addEventListener("click", function (ev) {
      if (ev.target.id === "demoRepor") { ev.preventDefault(); try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} location.reload(); return; }
      var b = ev.target.closest("[data-conta]"); if (!b) return;
      var c = CONTAS.filter(function (x) { return x.id === b.getAttribute("data-conta"); })[0];
      if (c.perfil === "estudante") {
        var e = D.estudantes()[0];
        try { sessionStorage.setItem("midas_demo_portal", e.id); } catch (e3) {}
        location.href = "portal.html";
        return;
      }
      try { sessionStorage.setItem(CHAVE, c.id); } catch (e2) {}
      location.hash = "#" + (P.rotasDe(c.perfil) || ["dashboard"])[0];
      location.reload();
    });
  }

  /* ---- Arranque ------------------------------------------------------------ */
  semear();
  var conta = ler();
  var base = D.auth.bind(D);
  try { sessionStorage.setItem("midas2026_session", base().user); } catch (e) {} // a demonstração dispensa a palavra-passe local
  window.MidasDemo = {
    contas: CONTAS, conta: conta,
    sair: function () { try { sessionStorage.removeItem(CHAVE); } catch (e) {} location.hash = ""; location.reload(); }
  };
  if (!conta) { document.documentElement.classList.add("demo-sem-conta"); window.addEventListener("DOMContentLoaded", escolher); if (document.readyState !== "loading") escolher(); return; }

  P._forcado = { perfil: conta.perfil, nome: conta.nome, unidade: conta.unidade, user: conta.nome };
  D.auth = function () { var a = base(); a.perfil = conta.perfil; a.nome = conta.nome; a.unidade = conta.unidade; a.precisaTrocar = false; return a; };
  // O resto do sistema reconhece perfis quando existe gestão de contas.
  var nao = function () { return Promise.reject(new Error("Na demonstração as contas não se alteram.")); };
  window.MidasUsers = {
    isAdmin: function () { return conta.perfil === "admin"; },
    list: function () { return Promise.resolve({ users: CONTAS.map(function (c) { return { id: c.id, nome: c.nome, login: "9" + ("00000000" + c.id.charCodeAt(0) + c.id.charCodeAt(1)).slice(-8), perfil: c.perfil, ativo: true, unidade: c.unidade }; }) }); },
    create: nao, setRole: nao, setActive: nao, setPassword: nao, remove: nao
  };
  // A Secretaria só vê a sua unidade (na base real é a base de dados que o impõe).
  if (conta.perfil === "secretaria" && conta.unidade) {
    ["estudantes", "pagamentos"].forEach(function (k) {
      var orig = D[k].bind(D);
      D[k] = function () { return orig().filter(function (x) { return x.unidade === conta.unidade; }); };
    });
    var q = D.queryEstudantes && D.queryEstudantes.bind(D);
    if (q) D.queryEstudantes = function (o) { var r = q(o); if (Array.isArray(r)) return r.filter(function (x) { return x.unidade === conta.unidade; }); if (r && Array.isArray(r.items)) { r.items = r.items.filter(function (x) { return x.unidade === conta.unidade; }); } return r; };
  }
  window.addEventListener("DOMContentLoaded", function () {
    setTimeout(function () {
      P.aplicarMenu(); P.vigiar(); P.registarAcesso("entrada");
      var faixa = document.createElement("div");
      faixa.id = "demoFaixa";
      faixa.innerHTML = "Demonstração · dados fictícios · <strong>" + esc(P.rotulo()) + (conta.unidade ? " · " + esc(conta.unidade) : "") + '</strong> <button id="demoTrocar">Trocar de perfil</button>';
      document.body.appendChild(faixa);
      document.getElementById("demoTrocar").onclick = function () { P.sair("saída"); };
    }, 50);
  });
})(window);
