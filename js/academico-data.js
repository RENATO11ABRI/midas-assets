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
    "despesa", "devolucao", "indicacao", "stock_item", "stock_mov", "acesso", "lote", "turma", "disciplina", "horario", "pessoal", "transferencia", "passagem", "saldo_inicial"];

  function lista() { var db = D.load(); if (!Array.isArray(db.registos)) db.registos = []; return db.registos; }

  D.TIPOS_REGISTO = TIPOS.slice();
  D.registos = function (tipo) {
    return lista().filter(function (r) { return !tipo || r.tipo === tipo; });
  };
  // Índice por tipo e estudante: a lista completa só se percorre uma vez por alteração.
  var _ri = null, _riRef = null, _riN = -1;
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
    praticas: {},          // "curso|módulo" → { meses, inicio }: definido pelo Director
    bonusIndicacao: 10000,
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
  D.praticasDe = function (est, hoje) { return D.modulosDe(est).map(function (m) { return D.planoPraticas(est, m.modulo, hoje); }); };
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
    var excepcao = D.registosDe("excepcao", est.id).filter(function (x) {
      return x.activa !== false && x.autorizadoPor && x.nota;
    })[0] || null;
    // Práticas: com meses definidos, está em dia quem não deve nenhum mês; sem definição, quem pagou o mês corrente.
    var prs = Object.keys(cfg.praticas || {}).length ? D.praticasDe(est, hoje) : [], dividaPr = 0, mesesPr = 0;
    prs.forEach(function (p) { dividaPr += p.divida; mesesPr += p.emAtraso; });
    var act = prs[prs.length - 1], mesHoje = String(hoje || hojeYMD()).slice(0, 7);
    var pagoPr = act && !act.porConfigurar ? act.emAtraso === 0 && act.aguardar === 0
      : pagasPratica(est, String(est.modulo || "1")).some(function (x) { return x.competencia === mesHoje && x.confirmado; });
    var bloq = R.bloqueios(excepcao ? 0 : plano.emAtraso, pagoPr);
    return {
      plano: plano, bloqueios: bloq, excepcao: excepcao,
      bloqueado: !excepcao && plano.bloqueado,
      suspenso: !excepcao && plano.suspenso,
      divida: plano.total + dividaPr, dividaPraticas: dividaPr, praticasEmAtraso: mesesPr, precoPorConfigurar: false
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
    (D.praticasDe(est) || []).forEach(function (pr) { if (!pr.porConfigurar) pr.itens.forEach(function (i) { var pg = i.estado !== "Em dívida" && i.estado !== "A vencer"; if (i.estado === "A vencer") return;
      itens.push({ categoria: "Aula prática", descricao: "Prática " + i.competencia + " (módulo " + pr.modulo + ")", valorPrevisto: i.valor, vencimento: i.competencia + "-01", valorPago: pg ? i.valor : 0, saldo: pg ? 0 : i.valor, estado: pg ? "Pago" : "Atrasado" }); }); });
    if (k.s.plano.multasGeradas) itens.push({ categoria: "Multa", descricao: "Multas por atraso", valorPrevisto: k.s.plano.multasGeradas, vencimento: "", valorPago: k.s.plano.multasPagas, saldo: k.s.plano.dividaMultas, estado: k.s.plano.dividaMultas ? "Atrasado" : "Pago" });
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
