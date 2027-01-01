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
  var Cob = window.MidasCobranca, R = window.MidasRegras, Mod = window.MidasModulos;
  if (!D) return;

  var TIPOS = ["hospital", "colocacao", "escala", "presenca", "pratica", "nota",
    "documento", "aviso", "excepcao", "provas",
    "despesa", "devolucao", "indicacao", "stock_item", "stock_mov", "acesso", "lote", "turma", "disciplina", "horario", "pessoal", "transferencia", "passagem", "saldo_inicial", "preco", "calendario"];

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
  // Índice por tipo e estudante: a lista completa só se percorre uma vez por alteração.
  var _ri = null, _riRef = null, _riN = -1;
  function registosDe(tipo, estId) { return D.registosDe(tipo, estId); }
  D.registosDe = function (tipo, estId) {
    var arr = lista();
    if (_riRef !== arr || _riN !== arr.length) { _ri = {}; arr.forEach(function (r) { if (r.estudanteId) { var k = r.tipo + "|" + r.estudanteId; (_ri[k] = _ri[k] || []).push(r); } }); _riRef = arr; _riN = arr.length; }
    return (_ri[tipo + "|" + estId] || []).slice();
  };
  D.registoById = function (id) { return lista().filter(function (r) { return r.id === id; })[0]; };
  D.saveRegisto = function (obj) {
    if (!obj || TIPOS.indexOf(obj.tipo) < 0) throw new Error("Tipo de registo desconhecido");
    var arr = lista();
    var autor = (D.auth && D.auth() && (D.auth().nome || D.auth().user)) || "";
    if (obj.id) {
      var i = arr.map(function (r) { return r.id; }).indexOf(obj.id);
      obj.alteradoEm = D.now(); obj.alteradoPor = autor;
      if (i >= 0) arr[i] = obj; else arr.push(obj);
      _riN = -1; // o registo pode ser um objecto novo: o índice refaz-se
    } else {
      obj.id = D.uid("reg");
      obj.criadoEm = D.now(); obj.criadoPor = autor;
      arr.push(obj);
    }
    D.save();
    return obj;
  };
  D.deleteRegisto = function (id) {
    var db = D.load();
    db.registos = lista().filter(function (r) { return r.id !== id; });
    D.save();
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
    praticas: {},          // "curso|módulo" → { meses, inicio }: definido pelo Director
    bonusIndicacao: 10000,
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
      p.recibo = D.nextRecibo();
    }
    Object.assign(p, quem);
    return D.savePagamento(p);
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

  /* ---- Aulas práticas por mês, curso e módulo ------------------------------ */
  // Módulos já feitos e o actual, com a data em que cada um começou.
  D.modulosDe = function (est) {
    var h = (est.historicoModulos || []).map(function (x) { return { modulo: String(x.de), desde: x.desde || "" }; });
    if (est.estado !== "concluído") h.push({ modulo: String(est.modulo || "1"), desde: est.moduloDesde || (String(est.modulo || "1") === "1" ? (est.inicioAulas || est.dataMatricula || "") : "") });
    return h;
  };
  function ehPratica(l) { return tem(l.texto, ["pratica"]); }
  function pagasPratica(est, modulo) {
    var out = [], velhos = [];
    D.pagamentosDeEstudante(est.id).forEach(function (p) {
      if (p.anulado) return;
      var cs = (p.competencias || []).filter(function (c) { return c.indexOf("P:" + modulo + ":") === 0; });
      cs.forEach(function (c) { out.push({ competencia: c.slice(4 + String(modulo).length - 1), confirmado: D.pagamentoConfirmado(p), recibo: p.recibo }); });
      // Lançamentos anteriores a esta regra: sem mês, contam para os primeiros meses do módulo.
      if (!(p.competencias || []).some(function (c) { return c.charAt(0) === "P"; }) && String(p.modulo || "1") === String(modulo)) {
        var v = linhas(p).filter(ehPratica).reduce(function (s, l) { return s + l.valor; }, 0);
        if (v) velhos.push({ v: v, p: p });
      }
    });
    if (velhos.length) {
      var unit = R.preco("Aula prática", est, D.cfgAcademico()), m0 = D.modulosDe(est).filter(function (x) { return x.modulo === String(modulo); })[0];
      velhos.forEach(function (x) {
        var n = Math.max(1, Math.floor(x.v / unit)), k = Mod.mesIdx((m0 && m0.desde) || x.p.data);
        while (n) { var c = Mod.mesYM(k++); if (!out.some(function (o) { return o.competencia === c; })) { out.push({ competencia: c, confirmado: D.pagamentoConfirmado(x.p), recibo: x.p.recibo }); n--; } }
      });
    }
    return out;
  }
  function hojeYMD() { return String(D.now()).slice(0, 10); }
  D.planoPraticas = function (est, modulo, hoje) {
    var cfg = D.cfgAcademico(), ms = D.modulosDe(est), x = ms.filter(function (m) { return m.modulo === String(modulo); })[0] || { modulo: String(modulo || "1"), desde: "" };
    return Mod.planoPraticas({ curso: est.curso, modulo: x.modulo, inicioModulo: x.desde, hoje: hoje || hojeYMD(), cfg: cfg, valor: R.preco("Aula prática", est, cfg), pagas: pagasPratica(est, x.modulo) });
  };
  D.praticasMeses = function (est, hoje) { return D.modulosDe(est).map(function (m) { return D.planoPraticas(est, m.modulo, hoje); }); };
  D._competenciasPratica = function (est, ls, mes, dia) {
    var total = ls.filter(function (l) { return ehPratica({ texto: (l.categoria || "") + " " + (l.emolumento || "") }); }).reduce(function (s, l) { return s + (Number(l.valorPago) || 0); }, 0);
    if (!total) return null;
    var cfg = D.cfgAcademico(), mod = String(est.modulo || "1"), x = D.modulosDe(est).slice(-1)[0] || {};
    var r = Mod.competenciasPratica({ total: total, mes: /^\d{4}-\d{2}/.test(String(mes || "")) ? mes : "", curso: est.curso, modulo: mod, inicioModulo: x.desde, hoje: dia, cfg: cfg, valor: R.preco("Aula prática", est, cfg), pagas: pagasPratica(est, mod) });
    return r.erro ? r : { competencias: r.competencias.map(function (c) { return "P:" + mod + ":" + c; }) };
  };
  D.definirPraticas = function (curso, modulo, meses, inicio) {
    var s = D.cfgAcademico().praticas, k = Mod.chavePratica(curso, modulo), o = Object.assign({}, s);
    if (meses === "" || meses == null) delete o[k]; else o[k] = { meses: Number(meses), inicio: Number(inicio) || 1, definidoPor: (D.auth() || {}).nome || "", em: D.now() };
    return D.saveCfgAcademico({ praticas: o });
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

  // Pode ir à aula prática nesta data? Um mês pago vale para esse mês. Com os meses definidos pelo
  // Director: todos os meses do módulo até essa data pagos e confirmados. Sem definição: o próprio mês.
  // A base responde o mesmo ao delegado (pratica_livre, migração 012): quem mudar uma muda a outra.
  D.praticaLivre = function (est, data) {
    var dia = String(data || hojeYMD()).slice(0, 10), mes = dia.slice(0, 7), ps = D.praticasMeses(est, dia), act = ps[ps.length - 1];
    if (act && !act.porConfigurar) return act.itens.every(function (i) { return i.competencia > mes || i.estado === "Paga"; });
    return pagasPratica(est, String(est.modulo || "1")).some(function (x) { return x.competencia === mes && x.confirmado; });
  };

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
      return x.activa !== false && x.autorizadoPor && x.nota;
    })[0] || null;
    var bloq = R.bloqueios(excepcao ? 0 : plano.emAtraso, D.praticaLivre(est, hoje));
    var dividaPr = 0, mesesPr = 0;
    if (Object.keys(D.cfgAcademico().praticas || {}).length) D.praticasMeses(est, hoje).forEach(function (p) { dividaPr += p.divida; mesesPr += p.emAtraso; });
    return {
      plano: plano, bloqueios: bloq, excepcao: excepcao,
      bloqueado: !excepcao && plano.bloqueado,
      suspenso: !excepcao && plano.suspenso,
      divida: plano.total + dividaPr, dividaPraticas: dividaPr, praticasEmAtraso: mesesPr, precoPorConfigurar: false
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
    var o = { linhas: ls, descontoFicha: est.desconto, faltas: D.faltasCobradas(est.id),
      saldoAnterior: registosDe("saldo_inicial", est.id).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0),
      praticasEmDivida: Object.keys(D.cfgAcademico().praticas || {}).length ? D.praticasMeses(est).reduce(function (s, p) { return s + p.divida; }, 0) : 0,
      devolucoes: registosDe("devolucao", est.id).filter(function (r) { return !r.anulado; }).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0) };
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
    D.praticasMeses(est).forEach(function (pr) { if (!pr.porConfigurar) pr.itens.forEach(function (i) { var pg = i.estado !== "Em dívida" && i.estado !== "A vencer"; if (i.estado === "A vencer") return;
      itens.push({ categoria: "Aula prática", descricao: "Prática " + i.competencia + " (módulo " + pr.modulo + ")", valorPrevisto: i.valor, vencimento: i.competencia + "-01", valorPago: pg ? i.valor : 0, saldo: pg ? 0 : i.valor, estado: pg ? "Pago" : "Atrasado" }); }); });
    if (k.s.plano.multasGeradas) itens.push({ categoria: "Multa", descricao: "Multas por atraso", valorPrevisto: k.s.plano.multasGeradas, vencimento: "", valorPago: k.s.plano.multasPagas, saldo: k.s.plano.dividaMultas, estado: k.s.plano.dividaMultas ? "Atrasado" : "Pago" });
    [["Dívida anterior", k.s.saldoInicial], ["Faltas no estágio", k.s.dividaFaltas]].forEach(function (x) {
      if (x[1]) itens.push({ categoria: x[0], descricao: x[0], valorPrevisto: x[1], vencimento: "", valorPago: 0, saldo: x[1], estado: "Atrasado" }); });
    var prev = itens.reduce(function (s, i) { return s + i.valorPrevisto; }, 0);
    return { itens: itens, totalPrevisto: prev, totalPago: itens.reduce(function (s, i) { return s + i.valorPago; }, 0), totalDivida: k.vencido + k.futuro };
  };

  /* ---- Passagem de módulo ---------------------------------------------------- */
  D.disciplinasPrevistas = function (curso, modulo) { return D.registos("disciplina").filter(function (d) { return d.curso === curso && String(d.modulo) === String(modulo) && !d.anulado; }).map(function (d) { return d.nome; }); };
  D.avaliarPassagem = function (est, hoje) {
    var mod = String(est.modulo || "1"), s = D.situacao(est, hoje), cfg = D.cfgAcademico();
    var notas = D.registosDe("nota", est.id).filter(function (n) { return String(n.modulo) === mod; }).map(function (n) { return { disciplina: n.disciplina, estado: R.notaDisciplina(n, cfg).estado }; });
    var tipo = Mod.ESTAGIO_DO_MODULO[mod];
    var col = D.registosDe("colocacao", est.id).filter(function (c) { return D._normNome(c.tipoEstagio) === D._normNome(tipo) && c.estado !== "Desistiu"; })[0];
    // A actualização tem de ter sido paga enquanto estava neste módulo (uma por passagem).
    var conf = 0, pend = 0;
    D.pagamentosDeEstudante(est.id).forEach(function (p) {
      if (p.anulado || String(p.modulo || "1") !== mod) return;
      linhas(p).forEach(function (l) { if (tem(l.texto, ["actualizacao", "atualizacao"])) { if (D.pagamentoConfirmado(p)) conf += l.valor; else pend += l.valor; } });
    });
    var valor = R.preco("Actualização de módulo", est, cfg);
    var docs = (est.documentosEntregues ? ["bi", "fotografias", "capa", "certificado"].filter(function (k) { return !est.documentosEntregues[k]; }) : []);
    var a = Mod.avaliarPassagem({ modulo: mod, estado: est.estado, notas: notas, disciplinasPrevistas: D.disciplinasPrevistas(est.curso, mod), estagioConcluido: !!(col && col.estado === "Concluído"),
      actualizacaoPaga: conf >= valor, actualizacaoPorConfirmar: conf < valor && conf + pend >= valor, mensalidadesEmAtraso: s.plano.emAtraso, praticasEmDivida: s.praticasEmAtraso || 0, documentosEmFalta: docs });
    return Object.assign(a, { valor: a.conclusao ? 0 : valor, divida: s.divida, notas: notas, estagio: col ? col.estado || "Colocado" : "Sem colocação", tipoEstagio: tipo, excepcaoActiva: !!s.excepcao });
  };
  /* Passa um estudante. Com requisitos em falta exige autorização escrita da Direcção.
     Notas, pagamentos e módulos anteriores ficam como estavam. Devolve Promise. */
  D.passarModulo = function (estId, o) {
    o = o || {};
    var est = D.estudanteById(estId), a = D.auth() || {}, quem = a.nome || a.user || "", P = window.MidasPerfil;
    if (P && !P.direccao()) return Promise.reject(new Error("Só a Direcção passa estudantes de módulo."));
    if (!est) return Promise.reject(new Error("Estudante não encontrado."));
    if (est.estado === "concluído") return Promise.reject(new Error("Este estudante já concluiu."));
    var av = D.avaliarPassagem(est), motivo = String(o.autorizacao || "").trim(), data = o.data || hojeYMD();
    if (!av.pode && motivo.length < 5) return Promise.reject(new Error("Não pode passar: " + av.motivos.join("; ") + "."));
    if (data > hojeYMD()) return Promise.reject(new Error("A data não pode ser no futuro."));
    var actual = D.modulosDe(est).slice(-1)[0] || {};
    var linha = { de: av.de, para: av.para, desde: actual.desde || "", em: data, turmaAnterior: est.turma || "", por: quem, registadoEm: D.now(), cumpria: av.pode, faltava: av.motivos, autorizacao: av.pode ? "" : motivo, notas: av.notas, estagio: av.estagio, divida: av.divida };
    var alt = { historicoModulos: (est.historicoModulos || []).concat([linha]) };
    if (av.conclusao) { alt.estado = "concluído"; alt.concluidoEm = data; } else { alt.modulo = av.para; alt.moduloDesde = data; }
    if (o.turma) alt.turma = o.turma;
    var reg = Object.assign({ tipo: "passagem", estudanteId: est.id, estudante: est.nome, curso: est.curso || "", unidade: est.unidade || "" }, linha);
    return (D._passarNaBase ? D._passarNaBase(est, av.de, alt, reg) : Promise.resolve()).then(function () {
      if (D._passarNaBase) { Object.assign(est, alt); D.load().registos.push(reg); } else { D.saveEstudante(Object.assign(est, alt)); D.saveRegisto(reg); }
      return av;
    });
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
