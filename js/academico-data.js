/* ==========================================================================
   academico-data.js — Dados dos módulos novos do Centro de Formação
   (hospitais, colocações, escalas, presenças, aulas práticas, notas,
   documentos, avisos, excepções) e a situação de cada estudante.

   Todos os registos novos vivem numa só colecção, `registos`, distinguidos
   pelo campo `tipo`. Regras: docs/decisoes-estagios-portal.md.
   ========================================================================== */
(function (window) {
  "use strict";
  var D = window.MidasData;
  var Cob = window.MidasCobranca, R = window.MidasRegras;
  if (!D) return;

  var TIPOS = ["hospital", "colocacao", "escala", "presenca", "pratica", "nota",
    "documento", "aviso", "excepcao", "autorizacao_parcial", "provas",
    "despesa", "devolucao", "indicacao", "stock_item", "stock_mov", "acesso", "lote", "turma", "disciplina", "horario", "pessoal", "saldo_inicial", "preco", "calendario"];

  function lista() { var db = D.load(); if (!Array.isArray(db.registos)) db.registos = []; return db.registos; }

  D.TIPOS_REGISTO = TIPOS.slice();
  // Dentro de D.emLote(f) as leituras repetidas guardam-se até f terminar: uma lista com milhares
  // de estudantes não volta a percorrer todos os registos por cada um. Só para desenhar; não grava.
  var lote = null;
  D.emLote = function (f) {
    if (lote) return f();
    lote = { tipo: {}, est: {}, situacao: {} };
    try { return f(); } finally { lote = null; }
  };
  D.registos = function (tipo) {
    if (lote && tipo) return (lote.tipo[tipo] = lote.tipo[tipo] || lista().filter(function (r) { return r.tipo === tipo; })).slice();
    return lista().filter(function (r) { return !tipo || r.tipo === tipo; });
  };
  function registosDe(tipo, estId) {
    if (!lote) return lista().filter(function (r) { return r.tipo === tipo && r.estudanteId === estId; });
    var m = lote.est[tipo];
    if (!m) { m = lote.est[tipo] = {}; D.registos(tipo).forEach(function (r) { (m[r.estudanteId] = m[r.estudanteId] || []).push(r); }); }
    return (m[estId] || []).slice();
  }
  D.registoById = function (id) { return lista().filter(function (r) { return r.id === id; })[0]; };
  D.saveRegisto = function (obj) {
    if (!obj || TIPOS.indexOf(obj.tipo) < 0) throw new Error("Tipo de registo desconhecido");
    var arr = lista();
    var autor = (D.auth && D.auth() && (D.auth().nome || D.auth().user)) || "";
    if (obj.id) {
      var i = arr.map(function (r) { return r.id; }).indexOf(obj.id);
      obj.alteradoEm = D.now(); obj.alteradoPor = autor;
      if (i >= 0) arr[i] = obj; else arr.push(obj);
    } else {
      obj.id = D.uid("reg");
      obj.criadoEm = D.now(); obj.criadoPor = autor;
      arr.push(obj);
    }
    D.save();
    return obj;
  };
  // Apagar uma turma leva as suas aulas do horário; se outra turma tiver o mesmo nome, as aulas ficam.
  D.aulasDaTurma = function (id) {
    var t = D.registoById(id);
    if (!t || t.tipo !== "turma" || D.registos("turma").some(function (x) { return x.id !== id && x.nome === t.nome; })) return [];
    return D.registos("horario").filter(function (h) { return h.turma === t.nome; }).map(function (h) { return h.id; });
  };
  D.deleteRegisto = function (id) {
    var db = D.load(), fora = D.aulasDaTurma(id).concat(id);
    db.registos = lista().filter(function (r) { return fora.indexOf(r.id) < 0; });
    D.save();
  };

  /* ---- Nomes que mudam, ligações que ficam ------------------------------
     O identificador da turma e da disciplina é permanente; o nome é só um rótulo. Mudar o nome leva consigo
     tudo o que o usa. Os documentos emitidos e os acessos são história e ficam como foram. */
  function historia(r) { return r.tipo === "documento" || r.tipo === "acesso"; }
  // Notas, provas e aulas de uma disciplina: o mesmo nome pode existir noutro curso ou módulo.
  function daDisciplina(d) {
    var nome = D._normNome(d.nome), turmas = {}, cursoDe = {};
    D.registos("turma").forEach(function (t) { turmas[t.nome] = t; });
    D.estudantes().forEach(function (e) { cursoDe[e.id] = e.curso; });
    var unica = !D.registos("disciplina").some(function (x) { return x.id !== d.id && D._normNome(x.nome) === nome; });
    return lista().filter(function (r) {
      if (["nota", "provas", "horario"].indexOf(r.tipo) < 0) return false;
      if (r.disciplinaId) return r.disciplinaId === d.id;
      if (D._normNome(r.disciplina) !== nome) return false;
      if (unica) return true;
      if (r.tipo === "nota") return cursoDe[r.estudanteId] === d.curso && String(r.modulo) === String(d.modulo);
      var t = turmas[r.turma];
      return !!t && t.curso === d.curso && String(t.modulo || "1") === String(d.modulo);
    });
  }
  function daTurma(t) {
    return lista().filter(function (r) { return r.id !== t.id && !historia(r) && (r.turmaId ? r.turmaId === t.id : r.turma === t.nome || (r.contexto === "aula" && r.refId === t.nome) || (r.alvoTipo === "turma" && r.alvo === t.nome)); });
  }
  // O que está ligado a uma turma ou disciplina: com isto, não se elimina.
  D.referenciasRegisto = function (id) {
    var r = D.registoById(id), o = { estudantes: 0, registos: 0 };
    if (r && r.tipo === "turma") {
      o.estudantes = D.estudantes().filter(function (e) { return e.turma === r.nome; }).length;
      o.registos = daTurma(r).filter(function (x) { return ["nota", "presenca", "provas"].indexOf(x.tipo) >= 0; }).length;
    } else if (r && r.tipo === "disciplina") o.registos = daDisciplina(r).length;
    o.total = o.estudantes + o.registos;
    return o;
  };
  D.renomearRegisto = function (id, novo) {
    var r = D.registoById(id), nome = String(novo || "").trim().replace(/\s+/g, " "), n = { estudantes: 0, registos: 0 };
    if (!r || ["turma", "disciplina"].indexOf(r.tipo) < 0) return Promise.reject(new Error("Registo não encontrado."));
    if (!nome) return Promise.reject(new Error("Escreva o nome novo."));
    if (r.nome === nome) return Promise.resolve(n);
    if (D.registos(r.tipo).some(function (x) { return x.id !== id && D._normNome(x.nome) === D._normNome(nome) && (r.tipo === "turma" || (x.curso === r.curso && String(x.modulo) === String(r.modulo))); }))
      return Promise.reject(new Error("Já existe " + (r.tipo === "turma" ? "uma turma" : "uma disciplina") + " com este nome."));
    var velho = r.nome;
    if (r.tipo === "turma") {
      daTurma(r).forEach(function (x) { if (x.turma === velho) x.turma = nome; if (x.contexto === "aula" && x.refId === velho) x.refId = nome; if (x.alvoTipo === "turma" && x.alvo === velho) x.alvo = nome; n.registos++; });
      D.estudantes().forEach(function (e) { if (e.turma === velho) { e.turma = nome; n.estudantes++; } });
    } else daDisciplina(r).forEach(function (x) { x.disciplina = nome; n.registos++; });
    r.nomesAnteriores = (r.nomesAnteriores || []).filter(function (x) { return x !== nome && x !== velho; }).concat(velho);
    r.nome = nome;
    D.save();
    return Promise.resolve(n);
  };
  /* A turma e as fichas dos seus estudantes gravam-se juntas: ou tudo, ou nada. */
  // Quem está na turma é o que dizem as fichas.
  D.membrosDaTurma = function (t) { return t && t.nome ? D.estudantes().filter(function (e) { return e.turma === t.nome; }).map(function (e) { return e.id; }) : []; };
  // Presenças e notas: duas pessoas a lançar ao mesmo tempo a mesma linha dão o mesmo identificador, e não duas linhas.
  D.gravarLinhaUnica = function (obj, partes) {
    obj.id = (obj.tipo === "nota" ? "not_" : "pre_") + partes.map(function (p) { return D._normNome(p).replace(/[^a-z0-9]+/g, "-"); }).join("_");
    obj.criadoEm = D.now(); obj.criadoPor = (D.auth && D.auth() && (D.auth().nome || D.auth().user)) || "";
    return D.saveRegisto(obj);
  };
  D.fichasDaTurma = function (t) {
    var ids = t.estudantes || [], antes = t.id && D.registoById(t.id), velho = antes ? antes.nome : t.nome, l = [];
    D.estudantes().forEach(function (e) {
      var dentro = ids.indexOf(e.id) >= 0, m = null;
      if (dentro) { m = { turma: t.nome, inicioAulas: t.inicioAulas, modulo: t.modulo, delegado: e.id === t.delegadoId }; if (t.geracao) m.geracao = t.geracao; }
      else if (e.turma && (e.turma === velho || e.turma === t.nome)) m = { turma: "", delegado: false };
      if (m) l.push({ id: e.id, muda: m });
    });
    return l;
  };
  D.gravarTurma = function (t) {
    var fichas = D.fichasDaTurma(t), antes = t.id && D.registoById(t.id);
    return (antes && antes.nome !== t.nome ? D.renomearRegisto(t.id, t.nome) : Promise.resolve()).then(function () {
      if (antes && antes.nomesAnteriores) t.nomesAnteriores = antes.nomesAnteriores;
      fichas.forEach(function (f) { Object.assign(D.estudanteById(f.id), f.muda); });
      return D.saveRegisto(t);
    });
  };

  /* ---- Configuração académica (editável nas Configurações) -------------- */
  var CFG_PADRAO = {
    valorMensalidade: 12500, valorMulta: 2000, nMensalidades: 18, limiteSuspensao: 2,
    limiteFaltas: 3, valorFalta: 250, descontoDelegado: 0.15, feriados: [],
    tiposEstagio: ["Observação", "Preliminar", "Curricular"],
    horarios: ["Manhã I (08h–10h)", "Manhã II (10h–12h)", "Tarde (13h–15h)", "Sábado (09h–12h)"],
    tiposDocumento: ["Certificado", "Declaração", "Carteira profissional", "Cartão"],
    estadosDocumento: ["Pedido", "Em preparação", "Pronto para levantar", "Entregue"],
    confirmacaoObrigatoria: true,
    mesesPorModulo: 0, // 0 = por definir pela Direcção; só é preciso para preços por módulo
    precos: {}, historicoBase: []
  };
  var ROTULO_CFG = { valorMulta: "Multa por mês em atraso", valorFalta: "Falta no estágio", valorMensalidade: "Mensalidade geral (curso fora do catálogo)" };
  D.cfgAcademico = function () {
    var s = D.load().settings;
    var c = s.academico || {};
    var o = {};
    Object.keys(CFG_PADRAO).forEach(function (k) { o[k] = c[k] == null ? CFG_PADRAO[k] : c[k]; });
    o.precos = Object.assign({}, R ? R.PADRAO.precos : {}, c.precos || {});
    return o;
  };
  D.saveCfgAcademico = function (parcial) {
    var s = D.load().settings;
    // Histórico de tudo o que é dinheiro: quem mudou, quando, de quanto para quanto.
    var antes = D.cfgAcademico(), mud = [], novo = parcial || {};
    ["valorMulta", "valorFalta", "valorMensalidade"].forEach(function (k) { if (novo[k] != null && Number(novo[k]) !== Number(antes[k])) mud.push([ROTULO_CFG[k], antes[k], novo[k]]); });
    Object.keys(novo.precos || {}).forEach(function (k) { if (Number(novo.precos[k]) !== Number(antes.precos[k] || 0)) mud.push([k, antes.precos[k] || 0, novo.precos[k]]); });
    s.academico = Object.assign({}, s.academico || {}, novo, novo.precos ? { precos: Object.assign({}, (s.academico || {}).precos || {}, novo.precos) } : {});
    if (mud.length) s.academico.historicoBase = (antes.historicoBase || []).concat(mud.map(function (m) { return { em: D.now(), por: (D.auth && D.auth() && (D.auth().nome || D.auth().user)) || "", artigo: m[0], antes: Number(m[1]) || 0, depois: Number(m[2]) || 0 }; }));
    D.save();
    return D.cfgAcademico();
  };

  /* ---- Pagamentos: confirmação ------------------------------------------ */
  // Os pagamentos antigos (sem o campo) contam como confirmados.
  D.pagamentoConfirmado = function (p) { return !p || p.confirmado !== false; };
  D.pagamentosPorConfirmar = function () {
    return D.pagamentos().filter(function (p) { return p.confirmado === false && !p.anulado; });
  };
  D.confirmarPagamento = function (id) {
    var p = D.pagamentoById(id);
    if (!p) return null;
    var quem = { confirmado: true, confirmadoPor: (D.auth() && (D.auth().nome || D.auth().user)) || "", confirmadoEm: D.now() };
    // O recibo definitivo nasce aqui. Com a base ligada, é ela que lhe dá o número: devolve uma promessa.
    if (!p.recibo) {
      if (D.confirmarNaBase) return D.confirmarNaBase(Object.assign({}, p, quem));
      quem.recibo = D.nextRecibo();
    }
    return D.savePagamento(Object.assign({}, p, quem));
  };

  D.gravarNovoRegisto = function (o) { return Promise.resolve(D.saveRegisto(o)); };
  // Com a confirmação obrigatória ligada, um pagamento novo nasce "por confirmar".
  var _savePagBase = D.savePagamento;
  D.savePagamento = function (pag) {
    if (pag && pag.confirmado === undefined && D.cfgAcademico().confirmacaoObrigatoria &&
        !(pag.id && D.pagamentoById(pag.id))) pag.confirmado = false;
    return _savePagBase.call(D, pag);
  };

  // Índice por estudante: sem ele, Devedores com milhares de estudantes demorava 11 s.
  var _idx = null, _idxRef = null, _idxN = -1;
  D.pagamentosDeEstudante = function (estId) {
    var arr = D.load().pagamentos;
    if (_idxRef !== arr || _idxN !== arr.length) {
      _idx = {}; arr.forEach(function (p) { (_idx[p.estudanteId] = _idx[p.estudanteId] || []).push(p); });
      _idxRef = arr; _idxN = arr.length;
    }
    return (_idx[estId] || []).slice();
  };
  var _savePagIdx = D.savePagamento;
  D.savePagamento = function (p) { _idxN = -1; return _savePagIdx.call(D, p); };

  // Linhas de um pagamento (um recibo pode ter vários emolumentos).
  function linhas(p) {
    if (p.itens && p.itens.length) return p.itens.map(function (it) {
      return { texto: (it.categoria || "") + " " + (it.emolumento || ""), valor: Number(it.valorPago) || 0 };
    });
    return [{ texto: (p.categoria || "") + " " + (p.emolumento || ""), valor: Number(p.valorPago) || 0 }];
  }
  function tem(texto, chaves) {
    var t = D._normNome(texto);
    return chaves.some(function (c) { return t.indexOf(c) >= 0; });
  }
  // Soma, por estudante, o que foi pago de um tipo de emolumento (confirmado e por confirmar).
  D.pagoPor = function (estId, chaves) {
    var conf = 0, pend = 0;
    D.pagamentosDeEstudante(estId).forEach(function (p) {
      if (p.anulado) return;
      linhas(p).forEach(function (l) {
        if (!tem(l.texto, chaves)) return;
        if (D.pagamentoConfirmado(p)) conf += l.valor; else pend += l.valor;
      });
    });
    return { confirmado: conf, porConfirmar: pend };
  };

  /* ---- Situação do estudante (cobrança + bloqueios) ---------------------- */
  // Dívida anterior (importada como saldo inicial) menos o que já foi pago como "dívida anterior".
  D.saldoInicial = function (estId) {
    var total = registosDe("saldo_inicial", estId).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0);
    return total ? Math.max(0, total - D.pagoPor(estId, ["divida anterior", "saldo anterior"]).confirmado) : 0;
  };
  // Faltas no estágio: cada uma é cobrada (decisão de 31 Dez 2026). Entram na dívida até serem pagas.
  D.faltasCobradas = function (estId) {
    if (lote) {
      if (!lote.ref) { lote.ref = {}; D.registos("presenca").forEach(function (x) { if (x.contexto === "estagio") (lote.ref[x.refId] = lote.ref[x.refId] || []).push(x); }); }
      return registosDe("colocacao", estId).reduce(function (s, c) { return s + (lote.ref[c.id] ? R.faltasEstagio(lote.ref[c.id], D.cfgAcademico()).aCobrar : 0); }, 0);
    }
    // Ciclos simples: esta conta corre para cada estudante da lista de devedores.
    var l = lista(), ids = null, pres = {}, i, r, t = 0;
    for (i = 0; i < l.length; i++) { r = l[i]; if (r.estudanteId === estId && r.tipo === "colocacao") { ids = ids || {}; ids[r.id] = 1; } }
    if (!ids) return 0;
    for (i = 0; i < l.length; i++) { r = l[i]; if (ids[r.refId] && r.tipo === "presenca" && r.contexto === "estagio") (pres[r.refId] = pres[r.refId] || []).push(r); }
    Object.keys(pres).forEach(function (id) { t += R.faltasEstagio(pres[id], D.cfgAcademico()).aCobrar; });
    return t;
  };
  D.dividaFaltas = function (estId) { var v = D.faltasCobradas(estId); return v ? Math.max(0, v - D.pagoPor(estId, ["falta"]).confirmado) : 0; };
  D.situacao = function (est, hoje) {
    var guardar = lote && !hoje && est.id;
    if (guardar && lote.situacao[est.id]) return lote.situacao[est.id];
    var s = D._situacaoBase(est, hoje);
    if (guardar) lote.situacao[est.id] = s;
    s.saldoInicial = D.saldoInicial(est.id); s.dividaFaltas = D.dividaFaltas(est.id);
    s.divida += s.saldoInicial + s.dividaFaltas;
    // Fora dos 18 meses não há plano com multas: a dívida é a da conta.
    if (est.curso && !comMensalidade(est)) { var x = D.contaCorrente(est); s.divida = x.vencida; if (!x.porConfigurar && x.base) { s.precoPorConfigurar = false; s.pagamentoUnico = true; } }
    return s;
  };
  /* ---- Preço de cada mês (tabela de preços em js/precos.js) ------------- */
  // Geração escrita na ficha; nas entradas até Setembro de 2026 vale o ano de entrada (decisão de 31 Dez 2026).
  D.geracaoDe = function (est) {
    if (!est) return "";
    if (est.geracao) return String(est.geracao);
    var d = String(est.inicioAulas || est.dataMatricula || "").slice(0, 10);
    return d && d < "2026-10-01" ? "Midas" + d.slice(2, 4) : "";
  };
  // Função (n, vencimento, quando) → preço desse mês para este estudante.
  D.precosDe = function (est, regras) {
    var cfg = D.cfgAcademico(), curso = est && est.curso ? D.cursoByNome(est.curso) : null;
    var c = curso || { id: "", valorMensalidade: cfg.valorMensalidade }; // curso fora do catálogo: valor geral
    var rs = (regras || D.registos("preco")).filter(function (r) { return r.cursoId === c.id; });
    var e = { id: est.id, unidade: est.unidade, geracao: D.geracaoDe(est) };
    return function (n, vencimento, quando) {
      return window.MidasPrecos.precoDoMes({ curso: c, estudante: e, regras: rs, n: n, vencimento: vencimento, quando: quando, mesesPorModulo: cfg.mesesPorModulo });
    };
  };
  /* ---- Preço dos outros artigos: inscrição, estágios, uniforme, fascículo… ---- */
  D.ARTIGOS_PRECO = function () { return Object.keys(D.cfgAcademico().precos); };
  // Valor base do artigo num momento: a Direcção mudar o valor não altera o que já foi pago.
  D.precoBaseArtigo = function (artigo, quando, curso) {
    var c = D.cfgAcademico(), v = Number(c.precos[artigo]) || 0;
    if (artigo === "Inscrição" && curso && Number(curso.valorInscricao) > 0) return Number(curso.valorInscricao);
    if (quando) (c.historicoBase || []).slice().reverse().forEach(function (h) { if (h.artigo === artigo && Date.parse(h.em) > Date.parse(quando)) v = Number(h.antes) || 0; });
    return v;
  };
  // Nome do emolumento → artigo da tabela ("" se não for nenhum).
  D.artigoDoEmolumento = function (texto) {
    var t = D._normNome(texto), m = [["Observação", /observacao/], ["Preliminar", /preliminar/], ["Curricular", /curricular/], ["Uniforme", /uniforme|tunica|\bbata\b/],
      ["Aula prática", /aulas? pratica/], ["Fascículo", /fasciculo/], ["Actualização de módulo", /actualizacao|atualizacao/], ["Exame de recurso", /recurso/],
      ["Segunda chamada", /segunda chamada/], ["Segunda via do cartão", /cartao de estudante|via do cartao/], ["Inscrição", /inscricao/]];
    for (var i = 0; i < m.length; i++) if (m[i][1].test(t)) return m[i][0];
    return "";
  };
  // o.desde: pagamento (data e hora) que fixou o preço; sem ele, vale o preço de hoje.
  D.precoArtigo = function (artigo, est, o) {
    o = o || {}; est = est || {};
    var curso = est.curso ? D.cursoByNome(est.curso) : null, hoje = D.now().slice(0, 10), desde = o.desde || "";
    var r = window.MidasPrecos.precoArtigo({ artigo: artigo, curso: curso, regras: D.registos("preco"), base: D.precoBaseArtigo(artigo, desde, curso), hoje: hoje, data: desde ? desde.slice(0, 10) : hoje, quando: desde,
      estudante: { id: est.id, unidade: est.unidade, geracao: D.geracaoDe(est), modulo: String(est.modulo || "") } });
    // O desconto do delegado não se soma a uma excepção: fica o mais favorável ao estudante.
    if (est.delegado && R.COM_DESCONTO_DELEGADO.indexOf(artigo) >= 0) {
      var d = Math.round(r.semExcepcao * (1 - D.cfgAcademico().descontoDelegado));
      if (r.origem !== "excepcao" || d < r.valor) { r.valor = d; r.origem = "delegado"; }
    }
    return r;
  };
  var _emolBase = D.emolumentoValor;
  D.emolumentoValor = function (id, est) {
    var e = D.emolumentoById(id), a = e ? D.artigoDoEmolumento(e.nome + " " + (e.categoria || "")) : "";
    return a ? D.precoArtigo(a, est || null).valor : _emolBase.call(D, id);
  };
  // Primeiro pagamento que conta para um artigo: é ele que fixa o preço.
  function primeiroPagamento(est, chaves) {
    return D.pagamentosDeEstudante(est.id).filter(function (p) { return !p.anulado && linhas(p).some(function (l) { return tem(l.texto, chaves); }); }).map(function (p) { return String(p.data || ""); }).sort()[0] || "";
  }
  /* O valor recebido confere-se com o preço oficial, para todos os perfis. Inscrição e estágios pagam-se uma vez e podem
     pagar-se em partes; os outros artigos, em partes ou em quantidades certas; a aula prática, só meses inteiros.
     Para cobrar outro preço, a Direcção cria a excepção em Finanças, Preços. Devolve a frase do erro, ou "". */
  var UMA_VEZ = ["Observação", "Preliminar", "Curricular"];
  function jaPago(est, chaves) {
    var p = D.pagoPor(est.id, chaves), rec = {};
    D.pagamentosDeEstudante(est.id).forEach(function (x) { if (!x.anulado && x.recibo && linhas(x).every(function (l) { return tem(l.texto, chaves); })) rec[String(x.recibo).toUpperCase()] = 1; });
    return p.confirmado + p.porConfirmar - registosDe("devolucao", est.id).reduce(function (s, r) { return s + (rec[String(r.reciboOrigem || "").trim().toUpperCase()] ? Number(r.valor) || 0 : 0); }, 0);
  }
  D.erroValorArtigo = function (est, itens) {
    var cfg = D.cfgAcademico(), curso = est.curso ? D.cursoByNome(est.curso) : null, soma = {}, erro = "", kz = function (v) { return Number(v).toLocaleString("pt-PT") + " Kz"; };
    itens.forEach(function (it) {
      var t = (it.categoria || "") + " " + (it.emolumento || ""), v = Number(it.valorPago) || 0, tipo = tipoDaLinha(t), nome = it.emolumento || it.categoria, preco, artigo;
      if (erro || tipo === "mensalidade" || tipo === "anterior") return;
      artigo = tipo === "inscricao" ? "Inscrição" : tipo === "extra" ? D.artigoDoEmolumento(t) : "";
      if (artigo === "Inscrição" || UMA_VEZ.indexOf(artigo) >= 0) {
        var ch = artigo === "Inscrição" ? ["inscri", "matricula"] : [D._normNome(artigo)], pago = est.id ? jaPago(est, ch) : 0;
        preco = D.precoArtigo(artigo, est, { desde: primeiroPagamento(est, ch) || (artigo === "Inscrição" && est.dataMatricula ? String(est.dataMatricula).slice(0, 10) + "T23:59:59" : "") }).valor;
        if (artigo === "Inscrição" && curso) { preco += Number(curso.valorMatricula) || 0; if (!comMensalidade(est)) preco = Math.max(preco, Number(curso.valorTotal) || 0); }
        soma[artigo] = (soma[artigo] || 0) + v;
        if (soma[artigo] + pago > preco + 0.005) erro = "O preço oficial de «" + nome + "» é " + kz(preco) + (pago > 0 ? ", dos quais já estão pagos " + kz(pago) : "") + ". Corrija o valor.";
        return;
      }
      var emo = D.emolumentoById(it.emolumentoId) || (D.load().emolumentos || []).filter(function (x) { return x.nome === it.emolumento; })[0];
      preco = tipo === "multa" ? Number(cfg.valorMulta) : tipo === "falta" ? Number(cfg.valorFalta) : artigo ? D.precoArtigo(artigo, est).valor : Number(emo && emo.valor) || 0;
      if (!(preco > 0)) return;
      var inteiro = Math.abs(v / preco - Math.round(v / preco)) < 1e-9;
      if (!inteiro && (v > preco || artigo === "Aula prática")) erro = "O preço oficial de «" + nome + "» é " + kz(preco) + (artigo === "Aula prática" ? " por mês; só se paga por meses inteiros." : ". Corrija o valor.");
    });
    return erro;
  };
  // Saldo em aberto de um artigo que se pode comprar mais do que uma vez (uniforme, multa…): o do último pagamento em partes.
  function saldoAberto(estId, artigo) {
    var s = 0;
    D.pagamentosDeEstudante(estId).filter(function (p) { return !p.anulado && p.parcial; }).sort(function (a, b) { return String(a.registadoEm || a.data) < String(b.registadoEm || b.data) ? -1 : 1; }).forEach(function (p) {
      (p.parcial.linhas || [p.parcial]).forEach(function (x) { if (x.artigo === artigo) s = Number(x.saldoPendente) || 0; });
    });
    return s;
  }
  // O que fica por pagar em cada artigo destas linhas: [{ artigo, nome, recebido, saldo, aberto }]. Mensalidade não entra: só se paga inteira.
  // Mesmas contas da base (021, falta_no_pagamento).
  function partes(est, itens) {
    var cfg = D.cfgAcademico(), por = {}, l = [], aberto;
    itens.forEach(function (it) {
      var t = (it.categoria || "") + " " + (it.emolumento || ""), tipo = tipoDaLinha(t), v = Number(it.valorPago) || 0, nome = it.emolumento || it.categoria, artigo, preco, pago = 0, ch;
      if (tipo === "mensalidade" || tipo === "anterior") return;
      artigo = tipo === "inscricao" ? "Inscrição" : tipo === "multa" ? "Multa" : tipo === "falta" ? "Falta" : D.artigoDoEmolumento(t);
      if (artigo === "Inscrição" || UMA_VEZ.indexOf(artigo) >= 0) {
        ch = artigo === "Inscrição" ? ["inscri", "matricula"] : [D._normNome(artigo)];
        preco = D.precoArtigo(artigo, est, { desde: primeiroPagamento(est, ch) || (artigo === "Inscrição" && est.dataMatricula ? String(est.dataMatricula).slice(0, 10) + "T23:59:59" : "") }).valor;
        if (artigo === "Inscrição") { var cu = est.curso ? D.cursoByNome(est.curso) : null; preco += Number(cu && cu.valorMatricula) || 0; if (cu && !comMensalidade(est)) preco = Math.max(preco, Number(cu.valorTotal) || 0); }
        if (por[artigo]) { por[artigo].recebido += v; por[artigo].saldo -= v; return; }
        pago = est.id ? jaPago(est, ch) : 0;
      } else {
        var emo = D.emolumentoById(it.emolumentoId) || (D.load().emolumentos || []).filter(function (x) { return x.nome === it.emolumento; })[0];
        preco = tipo === "multa" ? Number(cfg.valorMulta) : tipo === "falta" ? Number(cfg.valorFalta) : artigo ? D.precoArtigo(artigo, est).valor : Number(emo && emo.valor) || 0;
        if (!artigo) artigo = nome;
        if (!(preco > 0) || v >= preco) return;
        aberto = est.id ? saldoAberto(est.id, artigo) : 0;
        if (aberto > 0) { l.push({ artigo: artigo, nome: nome, recebido: v, saldo: aberto - v, aberto: aberto }); return; }
      }
      var x = { artigo: artigo, nome: nome, recebido: v, saldo: (Number(preco) || 0) - pago - v };
      if (ch) por[artigo] = x;
      l.push(x);
    });
    return l;
  }
  D.partesEmFalta = function (est, itens) { return partes(est, itens).filter(function (x) { return x.saldo > 0.005; }); };
  // Frase do que fica por pagar quando o valor é menor do que o preço; "" se fica completo.
  D.faltaNoArtigo = function (est, itens) {
    return D.partesEmFalta(est, itens).map(function (x) {
      return "Faltam " + x.saldo.toLocaleString("pt-PT") + " Kz para pagar " + (x.artigo === "Inscrição" ? "a inscrição" : "«" + x.nome + "»") + " por completo.";
    }).join(" ");
  };
  // Autorização da Direcção para receber um artigo em partes (docs/financeiro/PAGAMENTOS_EM_PARTES.md): serve para um pagamento.
  D.autorizacaoUsada = function (a) {
    return D.pagamentosDeEstudante(a.estudanteId).some(function (p) { return !p.anulado && p.autorizacaoParcialId === a.id; });
  };
  D.autorizacaoActiva = function (a) { return !a.revogada && D.excepcaoActiva(a); };
  D.autorizacaoParcial = function (estId, parte) {
    return registosDe("autorizacao_parcial", estId).filter(function (a) {
      return a.artigo === parte.artigo && a.motivo && D.autorizacaoActiva(a) && Number(a.valor) <= parte.recebido + 0.005 && !D.autorizacaoUsada(a);
    })[0] || null;
  };
  // Confere quem pode receber em partes. Devolve { erro } ou os campos a gravar no pagamento. A base confere outra vez e escreve ela «parcial».
  D.autorizarPartes = function (est, itens, motivo) {
    var l = D.partesEmFalta(est, itens), x = l[0], P = window.MidasPerfil, dir = !P || P.direccao(), eu = (D.auth() && (D.auth().nome || D.auth().user)) || "", falta, a;
    var passa = partes(est, itens).filter(function (y) { return y.aberto && y.saldo < -0.005; })[0], fecha = partes(est, itens).filter(function (y) { return y.aberto; })[0];
    if (passa) return { erro: "De «" + passa.nome + "» faltam só " + passa.aberto.toLocaleString("pt-PT") + " Kz. Corrija o valor." };
    if (!x) return fecha ? { parcial: { artigo: fecha.artigo, completa: true, saldoPendente: 0, valorRecebido: fecha.recebido, registadoPor: eu } } : {};
    falta = D.faltaNoArtigo(est, itens); motivo = String(motivo || "").trim();
    if (l.length > 1) return { erro: falta + " Receba um artigo em partes de cada vez, em pagamentos separados." };
    a = dir ? null : D.autorizacaoParcial(est.id, x);
    if (dir && motivo.length < 5) return { erro: falta + " Para receber em partes, escreva o motivo.", direccao: true };
    if (!dir && !a) return { erro: falta + " Só a Direcção autoriza pagamentos em partes" + (est.id ? ": peça a autorização em Académico, Excepções." : ". Grave a matrícula com valor pago 0; depois de autorizada, receba em Pagamentos.") };
    return { parcialMotivo: a ? undefined : motivo, autorizacaoParcialId: a ? a.id : undefined,
      parcial: { artigo: x.artigo, motivo: a ? a.motivo : motivo, autorizadoPor: a ? a.autorizadoPor || "Direcção" : eu, autorizadoEm: a ? a.autorizadoEm || a.data : D.now(), registadoPor: eu, valorRecebido: x.recebido, saldoPendente: x.saldo } };
  };
  // Para quem confirma: o que este pagamento já gravado tem de diferente da tabela. "" quando bate certo.
  D.avisoValor = function (p) {
    var est = p && D.estudanteById(p.estudanteId); if (!est || p.importado) return "";
    var itens = (p.itens && p.itens.length ? p.itens : [{ emolumento: p.emolumento, categoria: p.categoria, valorPago: p.valorPago }]).map(function (it) {
      var t = (it.categoria || "") + " " + (it.emolumento || ""), a = tipoDaLinha(t) === "inscricao" ? "Inscrição" : D.artigoDoEmolumento(t);
      // Nestes artigos conta a soma, e este pagamento já lá está.
      return a === "Inscrição" || UMA_VEZ.indexOf(a) >= 0 ? Object.assign({}, it, { valorPago: 0 }) : it;
    });
    var por = p.parcial, uma = por && (por.artigo === "Inscrição" || UMA_VEZ.indexOf(por.artigo) >= 0);
    var falta = !por || uma ? D.faltaNoArtigo(est, itens) : por.completa ? "" : "Ficaram por pagar " + Number(por.saldoPendente).toLocaleString("pt-PT") + " Kz.";
    if (por && por.completa) por = null;
    // Artigo com preço 0 («Outros») aceita qualquer valor: quem confirma tem de saber a que se refere.
    var semPreco = itens.filter(function (it) {
      var t = (it.categoria || "") + " " + (it.emolumento || ""), emo = D.emolumentoById(it.emolumentoId) || (D.load().emolumentos || []).filter(function (x) { return x.nome === it.emolumento; })[0];
      return tipoDaLinha(t) === "extra" && !D.artigoDoEmolumento(t) && !(Number(emo && emo.valor) > 0);
    })[0];
    if (semPreco) return "«" + (semPreco.emolumento || semPreco.categoria) + "» não tem preço na tabela. Confirme a que se refere este valor.";
    return D.erroValorArtigo(est, itens).replace(" Corrija o valor.", "") || (falta && por ? "Em partes, autorizado por " + por.autorizadoPor + " (" + por.motivo + "). " + falta : falta);
  };
  // Total do curso: inscrição e matrícula mais as mensalidades. O campo escrito à mão só serve os cursos sem plano.
  D.totalCurso = function (c) {
    if (!c) return 0;
    var n = Number(D.cfgAcademico().nMensalidades), m = Number(c.valorMensalidade) || 0;
    return m > 0 && D._mesesDuracao(c.duracao) === n ? (Number(c.valorInscricao) || 0) + (Number(c.valorMatricula) || 0) + n * m : Number(c.valorTotal) || 0;
  };
  function planoDe(est, hoje, precoDe, pags, multasPagas) {
    var cfg = D.cfgAcademico();
    return Cob.plano({
      inicioAulas: est.inicioAulas || est.dataMatricula, hoje: hoje, nMeses: cfg.nMensalidades, precoDe: precoDe,
      multa: cfg.valorMulta, feriados: cfg.feriados, trancadoEm: est.trancadoEm, pagamentos: pags,
      multasPagas: multasPagas, limiteSuspensao: cfg.limiteSuspensao
    });
  }
  function recebido(est) {
    var r = { pags: [], multas: 0 };
    D.pagamentosDeEstudante(est.id).forEach(function (p) {
      if (p.anulado) return;
      var conf = D.pagamentoConfirmado(p), v = 0;
      linhas(p).forEach(function (l) {
        if (tem(l.texto, ["multa"])) { if (conf) r.multas += l.valor; }
        else if (tem(l.texto, ["propina", "mensalidade"])) v += l.valor;
      });
      if (v > 0) r.pags.push({ data: String(p.data || "").slice(0, 10), quando: p.data || "", valor: v, confirmado: conf });
    });
    return r;
  }
  // Meses ainda por pagar, pela ordem em que se pagam, ao preço conhecido em `quando`.
  // Devolve null quando o curso não segue o plano de mensalidades (cursos curtos).
  D.mensalidadesAPagar = function (est, quando) {
    var curso = est && est.curso ? D.cursoByNome(est.curso) : null;
    if (!curso || D._mesesDuracao(curso.duracao) !== Number(D.cfgAcademico().nMensalidades)) return null;
    var precoDe = D.precosDe(est), r = recebido(est);
    var itens = planoDe(est, null, precoDe, r.pags, r.multas).itens;
    if (!itens.length) return null;
    return itens.filter(function (i) { return i.estado === "Em atraso" || i.estado === "A vencer"; }).map(function (i) {
      return { n: i.n, vencimento: i.vencimento, valor: precoDe(i.n, i.vencimento, quando).valor || i.valor };
    });
  };
  // Frase do erro se `valor` não paga meses inteiros (ou passa do que falta); "" se está certo.
  D.erroMensalidade = function (est, valor, quando) {
    var l = D.mensalidadesAPagar(est, quando);
    if (!l || !(valor > 0)) return "";
    if (!l.length) return "Este estudante não tem mensalidades por pagar.";
    var soma = 0;
    for (var i = 0; i < l.length; i++) { soma += l[i].valor; if (soma === valor) return ""; if (soma > valor) break; }
    if (soma < valor) return "O valor ultrapassa as mensalidades que faltam ao estudante (" + soma + " Kz).";
    return "A mensalidade só se paga inteira. A próxima (" + l[0].n + ".ª) é de " + l[0].valor + " Kz" + (l[1] ? "; duas são " + (l[0].valor + l[1].valor) + " Kz." : ".");
  };
  // O formulário do curso não traz o histórico nem a vigência: conserva-os e regista a mudança de preço.
  var _saveCursoBase = D.saveCurso;
  D.saveCurso = function (c) {
    var a = c && c.id ? D.cursoById(c.id) : null;
    if (a && a !== c) {
      Object.keys(a).forEach(function (k) { if (c[k] === undefined) c[k] = a[k]; });
      if ((Number(a.valorMensalidade) || 0) !== (Number(c.valorMensalidade) || 0) && (c.historicoPrecos || []).length === (a.historicoPrecos || []).length) {
        c.historicoPrecos = (a.historicoPrecos || []).concat([{ em: D.now(), por: (D.auth && D.auth() && (D.auth().nome || D.auth().user)) || "", antes: { valorMensalidade: a.valorMensalidade, vigenteDesde: a.vigenteDesde || "" } }]);
        c.vigenteDesde = D.now().slice(0, 10);
      }
    }
    return _saveCursoBase.call(D, c);
  };

  // Aulas práticas: cada mês com práticas gasta um mês pago (decisões de 31 Dez 2026).
  // Meses gastos = meses com aula registada para a turma desde que o estudante está no módulo,
  // ou com presença ou falta dele. Devolve { pagos, gastos, livre } para o mês de `data`.
  D.praticasDe = function (est, data) {
    var mes = String(data || D.now()).slice(0, 7), desde = String(est.moduloDesde || est.inicioAulas || est.dataMatricula || "").slice(0, 10);
    var emol = (D.load().emolumentos || []).filter(function (x) { return D._normNome(x.nome) === "aula pratica" && x.estado !== "inativo" && (!x.curso || x.curso === est.curso); })
      .sort(function (a, b) { return (b.curso ? 1 : 0) - (a.curso ? 1 : 0); })[0];
    var preco = Number(emol && emol.valor) || 0, pagos = 0;
    D.pagamentosDeEstudante(est.id).forEach(function (p) {
      if (p.anulado || !D.pagamentoConfirmado(p)) return;
      linhas(p).forEach(function (l) {
        if (!tem(l.texto, ["pratica"]) || !(l.valor > 0)) return;
        pagos += preco ? Math.round(l.valor / preco) : 1; // o arredondamento absorve o desconto do delegado (15%)
      });
    });
    var minhas = {}, usados = {};
    registosDe("presenca", est.id).forEach(function (x) { if (x.contexto === "pratica") minhas[x.refId] = 1; });
    D.registos("pratica").forEach(function (x) {
      var d = String(x.data || "").slice(0, 10);
      if (d && d.slice(0, 7) < mes && (minhas[x.id] || (est.turma && x.turma === est.turma && d >= desde))) usados[d.slice(0, 7)] = 1;
    });
    var gastos = Object.keys(usados).length;
    return { pagos: pagos, gastos: gastos, livre: pagos > gastos };
  };

  // «Válida até» inclui o próprio dia; sem data, vale até a Direcção a terminar.
  D.excepcaoActiva = function (x, hoje) { return x.activa !== false && (!x.ate || String(x.ate).slice(0, 10) >= String(hoje || D.now()).slice(0, 10)); };
  D._situacaoBase = function (est, hoje) {
    // Decisão do Director (1 Jan 2027): sem multas nem bloqueios fora dos cursos de 18 meses. A dívida é a mesma da conta e dos Devedores.
    var cur = est && est.curso ? D.cursoByNome(est.curso) : null;
    if (cur && D._mesesDuracao(cur.duracao) !== Number(D.cfgAcademico().nMensalidades)) {
      return { plano: Cob.plano({}), bloqueios: R.bloqueios(0, D.praticasDe(est, hoje).livre), excepcao: null, bloqueado: false, suspenso: false,
        divida: _resumoAntigo(est).vencido, precoPorConfigurar: !(Number(cur.valorMensalidade) > 0) };
    }
    var precoDe = D.precosDe(est), r = recebido(est);
    var plano = planoDe(est, hoje, precoDe, r.pags, r.multas);
    // Nenhum mês com preço: «Preço por configurar» — não se cobra nem se inventa valor.
    if (plano.itens.length ? plano.itens.every(function (i) { return i.estado === "Preço por configurar"; }) : precoDe(1, "9999-12-31", "").porConfigurar) {
      var vazio = Cob.plano({ inicioAulas: est.inicioAulas || est.dataMatricula, hoje: hoje, nMeses: 0, valor: 1 });
      return { plano: vazio, bloqueios: R.bloqueios(0, true), excepcao: null, bloqueado: false, suspenso: false, divida: 0, precoPorConfigurar: true };
    }
    var excepcao = registosDe("excepcao", est.id).filter(function (x) {
      return D.excepcaoActiva(x, hoje) && x.autorizadoPor && x.nota;
    })[0] || null;
    var bloq = R.bloqueios(excepcao ? 0 : plano.emAtraso, D.praticasDe(est, hoje).livre);
    return {
      plano: plano, bloqueios: bloq, excepcao: excepcao,
      bloqueado: !excepcao && plano.bloqueado,
      suspenso: !excepcao && plano.suspenso,
      divida: plano.total, precoPorConfigurar: false
    };
  };

  /* ---- Uma só conta da dívida ------------------------------------------
     Devedores, ficha, extracto, carnê e Situação usam o mesmo cálculo. Só os cursos de 18 meses
     seguem o plano de mensalidades com multas; nos outros a dívida é a da conta. */
  var _mapaAntigo = D.mapaPropinas.bind(D), _resumoAntigo = D.resumoCobranca.bind(D);
  function comMensalidade(est) { var c = est && est.curso ? D.cursoByNome(est.curso) : null; return c && D._mesesDuracao(c.duracao) === D.cfgAcademico().nMensalidades && temPreco(est, c) ? c : null; }
  // Mensalidade base no curso ou, sem ela, algum preço confirmado que se aplique a este estudante.
  function temPreco(est, c) { return Number(c.valorMensalidade) > 0 || (D.registos("preco").some(function (r) { return r.cursoId === c.id && r.estado === "Confirmado" && window.MidasPrecos.artigoDe(r) === "Mensalidade"; }) && !D._situacaoBase(est).precoPorConfigurar); }
  function contas(est) {
    var c = comMensalidade(est); if (!c) return null;
    var s = D.situacao(est), pr = D.precoArtigo("Inscrição", est, { desde: primeiroPagamento(est, ["inscri"]) || (est.dataMatricula ? String(est.dataMatricula).slice(0, 10) + "T23:59:59" : "") }), dev = pr.valor + (Number(c.valorMatricula) || 0);
    var pi = D.pagoPor(est.id, ["inscri", "matricula"]), pago = pi.confirmado + pi.porConfirmar;
    var insc = Math.max(0, dev - pago), fut = 0;
    s.plano.itens.forEach(function (i) { if (i.estado === "A vencer") fut += i.valor; });
    return { s: s, dev: dev, precoInsc: pr, pagoInsc: Math.min(pago, dev), insc: insc, vencido: insc + s.divida, futuro: fut };
  }
  D.resumoCobranca = function (est) {
    var k = contas(est);
    if (!k) { var x = D.contaCorrente(est); return { vencido: x.vencida, futuro: x.futuras, total: x.vencida + x.futuras, desconto: Number(est.desconto) || 0 }; }
    var desc = Number(est.desconto) || 0, v = k.vencido, f = k.futuro, a = Math.min(desc, v); v -= a; f -= Math.min(desc - a, f);
    return { vencido: v, futuro: f, total: v + f, desconto: desc };
  };
  D.saldoDevedor = function (est) { return est && est.id ? D.resumoCobranca(est).total : 0; };
  // Dívida vencida: o mesmo valor na ficha, no extracto, em Devedores e na Situação.
  D.dividaVencida = function (est) { return D.resumoCobranca(est).vencido; };
  // Os oito valores da Direcção, mais os que os explicam. Conta e regra: MidasCobranca.contaCorrente.
  // `porConfigurar`: o curso ainda não tem mensalidade; a base mostrada não é o valor da formação.
  function tipoDaLinha(t) {
    return tem(t, ["multa"]) ? "multa" : tem(t, ["propina", "mensalidade"]) ? "mensalidade" : tem(t, ["inscri", "matricula"]) ? "inscricao"
      : tem(t, ["divida anterior", "saldo anterior"]) ? "anterior" : tem(t, ["falta"]) ? "falta" : "extra";
  }
  D.contaCorrente = function (est) {
    var c = comMensalidade(est), curso = est && est.curso ? D.cursoByNome(est.curso) : null, ls = [];
    D.pagamentosDeEstudante(est.id).forEach(function (p) {
      if (p.anulado) return;
      var conf = D.pagamentoConfirmado(p);
      linhas(p).forEach(function (l) {
        var t = tipoDaLinha(l.texto);
        // Cursos sem plano mensal: tudo o que é do curso abate ao valor do curso.
        if (!c && t !== "anterior" && t !== "falta") t = D._valorCurso({ emolumento: l.texto, valorPago: l.valor }) ? "inscricao" : "extra";
        ls.push({ tipo: t, valor: l.valor, confirmado: conf });
      });
    });
    // Devolução de um recibo só com emolumentos adicionais (uniforme, fascículo): abate nesse emolumento.
    var devs = registosDe("devolucao", est.id), extraDe = {}, devEx = 0;
    D.pagamentosDeEstudante(est.id).forEach(function (p) {
      if (p.anulado || !D.pagamentoConfirmado(p) || !p.recibo) return;
      var l = linhas(p); if (l.length && l.every(function (x) { return (!c && D._valorCurso({ emolumento: x.texto, valorPago: x.valor }) ? "inscricao" : tipoDaLinha(x.texto)) === "extra"; })) extraDe[String(p.recibo || "").trim().toUpperCase()] = Number(p.valorPago) || 0;
    });
    devs.forEach(function (r) { var k = String(r.reciboOrigem || "").trim().toUpperCase(), v = Math.min(Number(r.valor) || 0, extraDe[k] || 0); if (v) { extraDe[k] -= v; devEx += v; } });
    var o = { linhas: ls, devolvidoExtra: devEx, descontoFicha: est.desconto, faltas: D.faltasCobradas(est.id),
      saldoAnterior: registosDe("saldo_inicial", est.id).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0),
      devolucoes: registosDe("devolucao", est.id).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0) };
    if (c) {
      var k = contas(est), i = k.precoInsc, m = Number(c.valorMatricula) || 0;
      o.plano = k.s.plano;
      o.inscricao = { valor: i.valor + m, semExcepcao: i.semExcepcao + m, natureza: i.natureza };
      if (est.trancadoEm) o.itensNaoGerados = planoDe(Object.assign({}, est, { trancadoEm: "" }), null, D.precosDe(est), [], 0).itens.slice(k.s.plano.itens.length);
      return Cob.contaCorrente(o);
    }
    o.plano = Cob.plano({});
    var previsto = curso ? _mapaAntigo(est).totalPrevisto : 0, r = _resumoAntigo(est), x;
    o.inscricao = { valor: previsto }; o.descontoFicha = Math.min(Number(est.desconto) || 0, previsto);
    x = Cob.contaCorrente(o);
    // Aqui quase nada tem prazo: só é vencido o que o plano antigo dá como vencido.
    var fut = Math.min(x.vencida, r.futuro); x.vencida -= fut; x.futuras += fut;
    x.porConfigurar = !!curso && D._mesesDuracao(curso.duracao) === Number(D.cfgAcademico().nMensalidades) && !(Number(curso.valorTotal) > 0);
    return x;
  };
  D.mapaPropinas = function (est) {
    var k = contas(est); if (!k) return _mapaAntigo(est);
    var nome = { "Paga": "Pago", "Em atraso": "Atrasado", "A vencer": "Em Falta" }, itens = [];
    if (k.dev) itens.push({ categoria: "Inscrição", descricao: "Inscrição", valorPrevisto: k.dev, vencimento: "", valorPago: k.pagoInsc, saldo: k.insc, estado: k.insc ? (k.pagoInsc ? "Parcial" : "Em Falta") : "Pago" });
    k.s.plano.itens.forEach(function (i) { var pg = i.estado === "Paga" || i.estado === "A aguardar confirmação";
      itens.push({ categoria: "Propina", descricao: "Mensalidade " + i.n, valorPrevisto: i.valor, vencimento: i.vencimento, valorPago: pg ? i.valor : 0, saldo: pg ? 0 : i.valor, estado: nome[i.estado] || i.estado }); });
    if (k.s.plano.multasGeradas) itens.push({ categoria: "Multa", descricao: "Multas por atraso", valorPrevisto: k.s.plano.multasGeradas, vencimento: "", valorPago: k.s.plano.multasPagas, saldo: k.s.plano.dividaMultas, estado: k.s.plano.dividaMultas ? "Atrasado" : "Pago" });
    [["Dívida anterior", k.s.saldoInicial], ["Faltas no estágio", k.s.dividaFaltas]].forEach(function (x) {
      if (x[1]) itens.push({ categoria: x[0], descricao: x[0], valorPrevisto: x[1], vencimento: "", valorPago: 0, saldo: x[1], estado: "Atrasado" }); });
    var prev = itens.reduce(function (s, i) { return s + i.valorPrevisto; }, 0);
    return { itens: itens, totalPrevisto: prev, totalPago: itens.reduce(function (s, i) { return s + i.valorPago; }, 0), totalDivida: k.vencido + k.futuro };
  };

  // Estágio: pode ser colocado?
  D.avaliarColocacao = function (est, tipo, hoje) {
    var cfg = D.cfgAcademico();
    var sit = D.situacao(est, hoje);
    var chave = D._normNome(tipo);
    var pago = D.pagoPor(est.id, [chave]).confirmado;
    // Um estágio pago só serve para esse estágio. Lançamentos antigos sem o tipo
    // ("Estágio") contam apenas se não indicarem outro.
    if (!pago) D.pagamentosDeEstudante(est.id).forEach(function (p) {
      if (D.pagamentoConfirmado(p)) linhas(p).forEach(function (l) { if (/^(estagio ?)+$/.test(D._normNome(l.texto))) pago += l.valor; });
    });
    return R.podeColocar({
      tipo: tipo, estudante: { estado: est.estado, delegado: !!est.delegado },
      pagoConfirmado: pago, mensalidadesEmAtraso: sit.plano.emAtraso,
      excepcao: sit.excepcao, config: cfg,
      preco: D.precoArtigo(tipo, est, { desde: primeiroPagamento(est, [D._normNome(tipo)]) }).valor
    });
  };

  D.faltasDe = function (colocacaoId) {
    var pres = D.registos("presenca").filter(function (p) { return p.contexto === "estagio" && p.refId === colocacaoId; });
    return R.faltasEstagio(pres, D.cfgAcademico());
  };

  // Nome da turma de um estudante: o que a Secretaria lhe deu ou, na falta, curso + horário.
  D.turmaDe = function (est) {
    return (est && (est.turma || [est.curso, est.periodo].filter(Boolean).join(" · "))) || "";
  };
  D.turmasAcademicas = function () {
    var m = {};
    D.estudantes().forEach(function (e) { var t = D.turmaDe(e); if (t) (m[t] = m[t] || []).push(e); });
    return Object.keys(m).sort().map(function (t) { return { nome: t, estudantes: m[t] }; });
  };
  // Listas que passam por todos os estudantes.
  D.desenharEmLote = function (o, nomes) {
    nomes.forEach(function (n) { var f = o[n]; if (typeof f === "function") o[n] = function () { var a = arguments, t = this; return D.emLote(function () { return f.apply(t, a); }); }; });
  };
  D.desenharEmLote(D, ["turmas"]);
})(window);
