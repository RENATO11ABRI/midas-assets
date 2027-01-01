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
    "documento", "aviso", "excepcao", "provas",
    "despesa", "devolucao", "indicacao", "stock_item", "stock_mov", "acesso", "lote", "turma", "disciplina", "horario", "pessoal", "saldo_inicial"];

  function lista() { var db = D.load(); if (!Array.isArray(db.registos)) db.registos = []; return db.registos; }

  D.TIPOS_REGISTO = TIPOS.slice();
  D.registos = function (tipo) {
    return lista().filter(function (r) { return !tipo || r.tipo === tipo; });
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
    precos: {}
  };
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
    s.academico = Object.assign({}, s.academico || {}, parcial || {});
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
    p.confirmado = true;
    p.confirmadoPor = (D.auth() && (D.auth().nome || D.auth().user)) || "";
    p.confirmadoEm = D.now();
    return D.savePagamento(p);
  };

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
    var total = D.registos("saldo_inicial").filter(function (r) { return r.estudanteId === estId; }).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0);
    return total ? Math.max(0, total - D.pagoPor(estId, ["divida anterior", "saldo anterior"]).confirmado) : 0;
  };
  D.situacao = function (est, hoje) { var s = D._situacaoBase(est, hoje), ini = D.saldoInicial(est.id); s.saldoInicial = ini; s.divida += ini; return s; };
  D._situacaoBase = function (est, hoje) {
    var cfg = D.cfgAcademico();
    var curso = est && est.curso ? D.cursoByNome(est.curso) : null;
    // Curso do catálogo sem mensalidade definida: "Preço por configurar" — não se cobra nem se inventa valor.
    var preco = window.MidasFinancas ? window.MidasFinancas.precoDoCurso(curso, cfg.valorMensalidade)
      : { valor: (curso && Number(curso.valorMensalidade)) || cfg.valorMensalidade, porConfigurar: false };
    var valor = preco.valor;
    if (preco.porConfigurar) {
      var vazio = Cob.plano({ inicioAulas: est.inicioAulas || est.dataMatricula, hoje: hoje, nMeses: 0, valor: 1 });
      return { plano: vazio, bloqueios: R.bloqueios(0, true), excepcao: null, bloqueado: false, suspenso: false, divida: 0, precoPorConfigurar: true };
    }
    var pags = [];
    var multasPagas = 0;
    D.pagamentosDeEstudante(est.id).forEach(function (p) {
      if (p.anulado) return;
      linhas(p).forEach(function (l) {
        if (tem(l.texto, ["multa"])) { if (D.pagamentoConfirmado(p)) multasPagas += l.valor; return; }
        if (!tem(l.texto, ["propina", "mensalidade"])) return;
        // O mês conta pelo preço a que foi pago, não pelo preço de hoje.
        var unidades = [Number(p.valorMensalidade) || 0, valor].concat((curso && curso.mensalidadesAnteriores) || []).filter(function (u) { return u > 0; });
        var exacta = unidades.filter(function (u) { return Math.abs(l.valor / u - Math.round(l.valor / u)) < 1e-9; })[0];
        var meses = exacta ? Math.round(l.valor / exacta) : Math.floor(l.valor / valor);
        if (meses > 0) pags.push({ data: String(p.data || "").slice(0, 10), meses: meses, confirmado: D.pagamentoConfirmado(p) });
      });
    });
    var plano = Cob.plano({
      inicioAulas: est.inicioAulas || est.dataMatricula, hoje: hoje,
      nMeses: cfg.nMensalidades, valor: valor, multa: cfg.valorMulta, feriados: cfg.feriados,
      trancadoEm: est.trancadoEm, pagamentos: pags, multasPagas: multasPagas,
      limiteSuspensao: cfg.limiteSuspensao
    });
    var excepcao = D.registos("excepcao").filter(function (x) {
      return x.estudanteId === est.id && x.activa !== false && x.autorizadoPor && x.nota;
    })[0] || null;
    var pratica = D.pagoPor(est.id, ["pratica"]);
    var bloq = R.bloqueios(excepcao ? 0 : plano.emAtraso, pratica.confirmado > 0);
    return {
      plano: plano, bloqueios: bloq, excepcao: excepcao,
      bloqueado: !excepcao && plano.bloqueado,
      suspenso: !excepcao && plano.suspenso,
      divida: plano.total, precoPorConfigurar: false
    };
  };

  /* ---- Uma só conta da dívida ------------------------------------------
     Devedores, ficha, extracto, carnê e Situação usam o mesmo cálculo. Os cursos
     sem mensalidade mantêm o cálculo antigo. */
  var _mapaAntigo = D.mapaPropinas.bind(D), _saldoAntigo = D.saldoDevedor.bind(D), _resumoAntigo = D.resumoCobranca.bind(D);
  function comMensalidade(est) { var c = est && est.curso ? D.cursoByNome(est.curso) : null; return c && Number(c.valorMensalidade) > 0 && D._mesesDuracao(c.duracao) === D.cfgAcademico().nMensalidades ? c : null; }
  function contas(est) {
    var c = comMensalidade(est); if (!c) return null;
    var s = D.situacao(est), dev = (Number(c.valorInscricao) || 0) + (Number(c.valorMatricula) || 0);
    var pi = D.pagoPor(est.id, ["inscri", "matricula"]), pago = pi.confirmado + pi.porConfirmar;
    var insc = Math.max(0, dev - pago), fut = 0;
    s.plano.itens.forEach(function (i) { if (i.estado === "A vencer") fut += i.valor; });
    return { s: s, dev: dev, pagoInsc: Math.min(pago, dev), insc: insc, vencido: insc + s.divida, futuro: fut };
  }
  D.resumoCobranca = function (est) {
    var k = contas(est); if (!k) return _resumoAntigo(est);
    var desc = Number(est.desconto) || 0, v = k.vencido, f = k.futuro, a = Math.min(desc, v); v -= a; f -= Math.min(desc - a, f);
    return { vencido: v, futuro: f, total: v + f, desconto: desc };
  };
  D.saldoDevedor = function (est, idx) { return comMensalidade(est) ? D.resumoCobranca(est).total : _saldoAntigo(est, idx); };
  D.mapaPropinas = function (est) {
    var k = contas(est); if (!k) return _mapaAntigo(est);
    var nome = { "Paga": "Pago", "Em atraso": "Atrasado", "A vencer": "Em Falta" }, itens = [];
    if (k.dev) itens.push({ categoria: "Inscrição", descricao: "Inscrição", valorPrevisto: k.dev, vencimento: "", valorPago: k.pagoInsc, saldo: k.insc, estado: k.insc ? (k.pagoInsc ? "Parcial" : "Em Falta") : "Pago" });
    k.s.plano.itens.forEach(function (i) { var pg = i.estado === "Paga" || i.estado === "A aguardar confirmação";
      itens.push({ categoria: "Propina", descricao: "Mensalidade " + i.n, valorPrevisto: i.valor, vencimento: i.vencimento, valorPago: pg ? i.valor : 0, saldo: pg ? 0 : i.valor, estado: nome[i.estado] || i.estado }); });
    if (k.s.plano.multasGeradas) itens.push({ categoria: "Multa", descricao: "Multas por atraso", valorPrevisto: k.s.plano.multasGeradas, vencimento: "", valorPago: k.s.plano.multasPagas, saldo: k.s.plano.dividaMultas, estado: k.s.plano.dividaMultas ? "Atrasado" : "Pago" });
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
      excepcao: sit.excepcao, config: cfg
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
})(window);
