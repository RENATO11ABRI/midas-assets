/* ==========================================================================
   financas-app.js — Ecrã "Finanças e Stock" e as regras de dinheiro ligadas
   aos dados: caixa, anulações com motivo, despesas, devoluções autorizadas,
   programa de indicação, stock e preços por curso.
   Regras puras em financas.js (testadas em test/financas.test.js).
   ========================================================================== */
(function (window) {
  "use strict";
  var D = window.MidasData, U = window.U, C = window.C, V = window.V, F = window.MidasFinancas, P = window.MidasPerfil;
  if (!D || !F || !V || !P) return;

  var CATEG_DESPESA = ["Renda", "Salários", "Material", "Água e luz", "Transporte", "Manutenção", "Comunicações", "Outras"];
  function autor() { return P.nome(); }
  function unidades() { return (D.load().unidades || []).slice(); }
  function formas() { return (D.load().formasPagamento || []).slice(); }
  function norm(s) { return D._normNome ? D._normNome(s) : String(s || "").toLowerCase(); }

  /* ======================= Regras ligadas aos dados ======================= */
  D.estadoPagamento = F.estadoPagamento;

  // Uma só regra de anulação (data.js); aqui só se confere quem a pode fazer.
  var _anularBase = D.anularPagamento;
  D.anularPagamento = function (id, motivo) {
    var p = D.pagamentoById(id);
    if (!P.e("admin", "directora", "secretaria")) return { error: "Este perfil não anula pagamentos." };
    if (p && !P.daMinhaUnidade(p.unidade)) return { error: "Este pagamento é de outra unidade." };
    return _anularBase.call(D, id, motivo);
  };
  function todosPagamentos() { return D.pagamentos(); }

  // Registo de pagamentos: recusa repetidos e mensalidades de cursos sem preço.
  var _criar = D.criarPagamento;
  D.criarPagamento = function (est, extra) {
    extra = extra || {};
    var itens = (extra.itens && extra.itens.length) ? extra.itens : null;
    var textos = itens ? itens.map(function (it) { return (it.categoria || "") + " " + (it.emolumento || ""); }).join(" ") : ((extra.categoria || "") + " " + (extra.emolumento || ""));
    var curso = est && est.curso ? D.cursoByNome(est.curso) : null;
    if (/propina|mensalidade/.test(norm(textos)) && curso && F.precoDoCurso(curso).porConfigurar && D.situacao(est).precoPorConfigurar) {
      return Promise.reject(new Error("O curso «" + est.curso + "» está com «Preço por configurar». A Direcção tem de definir a mensalidade antes de se cobrar."));
    }
    var valor = itens ? itens.reduce(function (s, it) { return s + (Number(it.valorPago) || 0); }, 0) : (Number(extra.valorPago) || 0);
    var resumo = itens ? (itens.length === 1 ? itens[0].emolumento : itens.map(function (it) { return it.emolumento; }).join(" + ")) : (extra.emolumento || "Outros");
    var novo = { estudanteId: est.id, valorPago: valor, emolumento: resumo, mesReferencia: extra.mesReferencia || "", formaPagamento: extra.formaPagamento || "",
      data: extra.data || D.now(), chaveOperacao: extra.chaveOperacao || "", referencia: extra.referencia || "" };
    var rep = extra.permitirRepetido ? null : F.repetido(D.pagamentos(), novo);
    if (rep) return Promise.reject(new Error("Este pagamento já foi registado (n.º " + D.numeroDoc(rep) + "). Não foi lançado de novo."));
    return _criar.call(D, est, extra);
  };

  // Caixa de um intervalo (a Secretaria só vê a sua unidade).
  D.caixaPeriodo = function (de, ate, unidade) {
    if (P.atual() === "secretaria" && P.unidade()) unidade = P.unidade();
    var movs = F.movimentos({ pagamentos: todosPagamentos(), registos: D.registos(), de: de, ate: ate, unidade: unidade });
    return { movimentos: movs, totais: F.caixa(movs) };
  };
  D.resultado = function (de, ate, unidade) {
    var movs = F.movimentos({ pagamentos: todosPagamentos(), registos: D.registos(), de: de, ate: ate, unidade: unidade });
    return { movimentos: movs, totais: F.caixa(movs) };
  };
  /* Fecho diário de UMA unidade: confere, guarda quem e quando, e não mexe nas outras. */
  D.prepararFecho = function (o) {
    if (!P.direccao()) return { error: "Só a Direcção fecha o caixa." };
    if (!o.unidade) return { error: "Escolha a unidade." };
    if (o.data > hoje()) return { error: "A data não pode ser no futuro." };
    var total = !o.funcionario;
    if (total && D.caixaDiaFechado(o.data, o.unidade)) return { error: "Este dia já está fechado." };
    var r = D.resumoCaixa(o.data, o.funcionario || "", o.unidade), res = D.resultado(o.data, o.data, o.unidade).totais;
    var porConf = r.recibos.filter(function (p) { return p.confirmado === false; });
    if (porConf.length) return { error: porConf.length + " pagamento(s) por confirmar. Confirme ou anule antes de fechar." };
    var temContado = o.contado !== "" && o.contado != null, contado = temContado ? Number(String(o.contado).replace(/\s/g, "").replace(",", ".")) : null;
    if (temContado && isNaN(contado)) return { error: "O valor contado não é um número." };
    var dif = temContado ? contado - r.totalGeral : null;
    if (dif && String(o.observacoes || "").trim().length < 5) return { error: "O valor contado difere " + kz(dif) + " do sistema. Explique a diferença nas observações." };
    var a = D.auth() || {}, antes = D.fechos().filter(function (f) { return f.data === o.data && f.unidade === o.unidade && f.estado === "reaberto"; }).length;
    return { dados: { data: o.data, unidade: o.unidade, funcionario: o.funcionario || "Todos", totais: r.totais, porEmol: r.porEmol, porFunc: r.porFunc, totalGeral: r.totalGeral, numRecibos: r.recibos.length,
      recibos: r.recibos.map(function (p) { return { recibo: p.recibo, estudante: p.estudanteNome, valor: p.valorPago, forma: p.formaPagamento, funcionario: p.funcionario }; }),
      resultado: { entradas: res.entradas, despesas: res.despesas, devolucoes: res.devolucoes, bonus: res.bonus, transferencias: res.transferencias, saldo: res.saldo },
      contado: contado, diferenca: dif, responsavel: o.responsavel || "", observacoes: o.observacoes || "", estado: "fechado", fechadoPor: a.nome || a.user || autor(), fechadoEm: U.agoraISO ? U.agoraISO() : D.now(), versao: antes + 1 } };
  };
  D.fecharCaixa = function (o) { var r = D.prepararFecho(o); return r.error ? r : { fecho: D.saveFecho(r.dados) }; };
  D.reabrirFechoDireccao = function (id, motivo) { return P.direccao() ? D.reabrirFecho(id, motivo) : { error: "Só a Direcção reabre um fecho." }; };
  // Situação de cada unidade num dia: fechada, aberta ou sem movimento.
  D.fechosPorUnidade = function (ymd) {
    return unidades().map(function (u) {
      var t = D.resultado(ymd, ymd, u), f = D.fechos().filter(function (x) { return x.data === ymd && x.estado !== "reaberto" && (!x.unidade || x.unidade === u) && (!x.funcionario || x.funcionario === "Todos"); })[0];
      return { unidade: u, totais: t.totais, n: t.movimentos.length, fecho: f || null, pendente: D.caixaBloqueado(u) };
    });
  };
  D.reconciliacao = function () { return F.reconciliar({ pagamentos: todosPagamentos(), registos: D.registos() }); };

  // Preços por curso: guarda o valor anterior, quem mudou e quando.
  D.definirPrecosCurso = function (cursoId, novos) {
    if (!P.direccao()) throw new Error("Só a Direcção define preços.");
    var c = D.cursoById(cursoId);
    if (!c) throw new Error("Curso não encontrado.");
    var campos = ["valorInscricao", "valorMatricula", "valorMensalidade", "duracao", "precoPraticas", "precoEstagio", "condicoes", "unidadePreco", "vigenteDesde"];
    var antes = {}; campos.forEach(function (k) { antes[k] = c[k] == null ? "" : c[k]; });
    var mudou = campos.some(function (k) { return String(antes[k]) !== String(novos[k] == null ? "" : novos[k]); });
    if (!mudou) return c;
    c.historicoPrecos = (c.historicoPrecos || []).concat([{ em: D.now(), por: autor(), antes: antes }]);
    campos.forEach(function (k) { if (novos[k] != null) c[k] = novos[k]; });
    return D.saveCurso(c);
  };

  /* ================================ Ecrã ================================= */
  var hoje = function () { return U.hoje ? U.hoje() : new Date().toISOString().slice(0, 10); };
  var st = V._finState = { tab: "", de: "", ate: "", unidade: "" };
  var TABS = [
    ["caixa", "Caixa", ["admin", "directora", "financeiro", "secretaria"]],
    ["pagamentos", "Pagamentos e anulações", ["admin", "directora", "financeiro", "secretaria"]],
    ["despesas", "Despesas", ["admin", "directora", "financeiro", "secretaria"]],
    ["devolucoes", "Devoluções", ["admin", "directora", "financeiro"]],
    ["indicacoes", "Indicações", ["admin", "directora", "secretaria"]],
    ["stock", "Stock", ["admin", "directora", "secretaria"]],
    ["precos", "Preços", ["admin", "directora", "financeiro", "secretaria"]],
    ["acessos", "Acessos", ["admin", "directora"]]
  ];
  function tabs() { var p = P.atual(); return TABS.filter(function (t) { return t[2].indexOf(p) >= 0; }); }
  function kz(v) { return U.moeda(v); }
  function badge(t, cls) { return '<span class="badge ' + (cls || "off") + '">' + U.esc(t) + "</span>"; }
  function tabela(heads, linhas, vazio) {
    if (!linhas.length) return C.empty("", vazio || "Sem registos.");
    return '<div class="table-wrap"><table class="data"><thead><tr>' + heads.map(function (h) { return "<th>" + U.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + linhas.map(function (l) { return "<tr>" + l.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function cartao(titulo, corpo, accoes) {
    return '<div class="card mb"><div class="card-head"><h3>' + U.esc(titulo) + "</h3><div>" + (accoes || "") + "</div></div>" + corpo + "</div>";
  }
  function btn(txt, accao, id, cls) {
    return '<button class="btn ' + (cls || "btn-light") + ' btn-sm" data-fin="' + accao + '"' + (id ? ' data-id="' + U.esc(id) + '"' : "") + ">" + U.esc(txt) + "</button>";
  }
  function kpi(rotulo, valor, nota, cls) {
    return '<div class="fin-kpi ' + (cls || "") + '"><div class="fin-kpi-k">' + U.esc(rotulo) + '</div><div class="fin-kpi-v num">' + valor + "</div>" + (nota ? '<div class="fin-kpi-n">' + U.esc(nota) + "</div>" : "") + "</div>";
  }
  function nomeEst(id) { var e = D.estudanteById(id); return e ? e.nome : "—"; }
  function meus(tipo) { return D.registos(tipo).filter(function (r) { return P.daMinhaUnidade(r.unidade); }); }

  /* ---- Formulário genérico ---- */
  function campo(c, v) {
    v = v == null ? "" : v;
    var req = c.req ? " required" : "", h = '<div class="field' + (c.full ? " full" : "") + '"><label>' + U.esc(c.label) + (c.req ? " *" : "") + "</label>";
    if (c.type === "select") {
      var ops = (typeof c.options === "function" ? c.options() : c.options).map(function (o) { return Array.isArray(o) ? o : [o, o]; });
      h += '<select name="' + c.k + '"' + req + '><option value="">—</option>' + ops.map(function (o) { return '<option value="' + U.esc(o[0]) + '"' + (String(o[0]) === String(v) ? " selected" : "") + ">" + U.esc(o[1]) + "</option>"; }).join("") + "</select>";
    } else if (c.type === "textarea") h += '<textarea name="' + c.k + '" rows="3"' + req + ">" + U.esc(v) + "</textarea>";
    else h += '<input name="' + c.k + '" type="' + (c.type || "text") + '" value="' + U.esc(v) + '"' + (c.type === "number" ? ' min="0" step="1"' : "") + req + ">";
    return h + (c.help ? '<div class="help">' + U.esc(c.help) + "</div>" : "") + "</div>";
  }
  function abrir(spec, atual, aoGuardar) {
    atual = atual || Object.assign({}, typeof spec.defaults === "function" ? spec.defaults() : (spec.defaults || {}));
    C.modal({
      title: spec.titulo,
      body: '<form id="finForm" class="form-grid">' + spec.campos.map(function (c) { return campo(c, atual[c.k]); }).join("") + '</form><p id="finErro" class="help" style="color:var(--danger);margin:10px 0 0"></p>',
      footer: '<button class="btn btn-light" id="finCancel">Cancelar</button><button class="btn btn-primary" id="finSave">Guardar</button>',
      onOpen: function () {
        document.getElementById("finCancel").onclick = C.closeModal;
        document.getElementById("finSave").onclick = function () {
          var fd = new FormData(document.getElementById("finForm")), o = {};
          spec.campos.forEach(function (c) { var x = fd.get(c.k); o[c.k] = c.type === "number" ? (x === "" || x == null ? "" : Number(x)) : String(x == null ? "" : x).trim(); });
          var falta = spec.campos.filter(function (c) { return c.req && (o[c.k] === "" || o[c.k] == null); })[0];
          var erro = falta ? ("Preencha: " + falta.label) : "";
          try { if (!erro) { erro = (spec.validar && spec.validar(o, atual)) || ""; if (!erro) aoGuardar(Object.assign({}, atual, o)); } }
          catch (e) { erro = e.message; }
          if (erro) { document.getElementById("finErro").textContent = erro; return; }
          C.closeModal(); C.toast("Guardado.", "ok"); V.finRefresh();
        };
      }
    });
  }
  function selUnidade() { return P.atual() === "secretaria" && P.unidade() ? [P.unidade()] : unidades(); }
  function defUn() { return { data: hoje(), unidade: P.unidade() || "" }; }
  function estOps() { return D.estudantes().filter(function (e) { return P.daMinhaUnidade(e.unidade); }).sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); }).map(function (e) { return [e.id, e.nome + " · " + (e.matricula || "")]; }); }

  var SPEC = {
    despesa: { titulo: "Registar despesa", defaults: defUn, campos: [
      { k: "data", label: "Data", type: "date", req: true }, { k: "unidade", label: "Unidade", type: "select", req: true, options: selUnidade },
      { k: "categoria", label: "Categoria", type: "select", req: true, options: CATEG_DESPESA }, { k: "valor", label: "Valor (Kz)", type: "number", req: true },
      { k: "forma", label: "Como foi pago", type: "select", req: true, options: function () { return formas().concat(["Numerário do caixa"]); } },
      { k: "comprovativo", label: "N.º da factura ou comprovativo" }, { k: "descricao", label: "Descrição", type: "textarea", req: true, full: true }],
      validar: function (o) { return o.valor > 0 ? "" : "O valor tem de ser maior que zero."; } },
    devolucao: { titulo: "Autorizar devolução", defaults: function () { return { data: hoje() }; }, campos: [
      { k: "estudanteId", label: "Estudante", type: "select", req: true, options: estOps }, { k: "data", label: "Data", type: "date", req: true },
      { k: "valor", label: "Valor devolvido (Kz)", type: "number", req: true }, { k: "forma", label: "Como foi devolvido", type: "select", req: true, options: formas },
      { k: "reciboOrigem", label: "N.º do recibo de origem" }, { k: "motivo", label: "Motivo", type: "textarea", req: true, full: true }],
      validar: function (o) {
        if (!P.direccao()) return "Só a Direcção autoriza devoluções.";
        if (!(o.valor > 0)) return "O valor tem de ser maior que zero.";
        var pago = D.pagamentosDeEstudante(o.estudanteId).reduce(function (s, p) { return s + (p.anulado || p.confirmado === false ? 0 : Number(p.valorPago) || 0); }, 0);
        var jaDev = D.registos("devolucao").filter(function (r) { return r.estudanteId === o.estudanteId; }).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0);
        return o.valor > pago - jaDev ? "Não se pode devolver mais do que o estudante pagou e ainda não foi devolvido (" + kz(pago - jaDev) + ")." : "";
      } },
    indicacao: { titulo: "Registar indicação", defaults: function () { return { data: hoje(), estado: "Pendente", valorBonus: D.cfgAcademico().bonusIndicacao || "" }; }, campos: [
      { k: "quemIndicou", label: "Quem indicou", req: true, help: "Nome, ou n.º de estudante se for nosso estudante." }, { k: "contactoIndicou", label: "Telefone de quem indicou" },
      { k: "indicadoId", label: "Estudante indicado", type: "select", req: true, options: estOps, help: "A unidade e o curso vêm da ficha do estudante." },
      { k: "data", label: "Data", type: "date", req: true }, { k: "evidencia", label: "Evidência", req: true, help: "Ex.: mensagem de WhatsApp, cupão, declaração na ficha." },
      { k: "valorBonus", label: "Bónus (Kz)", type: "number", req: true, help: "Valor definido pela Direcção para este período." }],
      validar: function (o) { completarIndicacao(o); return F.validarIndicacao(o, D.registos("indicacao")); } },
    transferencia: { titulo: "Transferência interna", defaults: defUn, campos: [
      { k: "data", label: "Data", type: "date", req: true }, { k: "unidade", label: "Unidade", type: "select", req: true, options: selUnidade },
      { k: "valor", label: "Valor (Kz)", type: "number", req: true }, { k: "origem", label: "De onde sai", req: true, help: "Ex.: caixa do Zango 2" }, { k: "destino", label: "Para onde vai", req: true, help: "Ex.: conta bancária" },
      { k: "comprovativo", label: "N.º do talão de depósito" }],
      validar: function (o) { return o.valor > 0 ? "" : "O valor tem de ser maior que zero."; } },
    stock_item: { titulo: "Artigo de stock", defaults: function () { return { unidade: P.unidade() || "", minimo: 0 }; }, campos: [
      { k: "nome", label: "Artigo", req: true }, { k: "unidade", label: "Unidade", type: "select", req: true, options: selUnidade },
      { k: "minimo", label: "Quantidade mínima (alerta)", type: "number" }] },
    stock_mov: { titulo: "Movimento de stock", defaults: function () { return { data: hoje(), sentido: "Entrada" }; }, campos: [
      { k: "itemId", label: "Artigo", type: "select", req: true, options: function () { return meus("stock_item").map(function (i) { return [i.id, i.nome + " · " + i.unidade]; }); } },
      { k: "sentido", label: "Movimento", type: "select", req: true, options: ["Entrada", "Saída"] }, { k: "quantidade", label: "Quantidade", type: "number", req: true },
      { k: "data", label: "Data", type: "date", req: true }, { k: "motivo", label: "Motivo ou destinatário", req: true, full: true }],
      validar: function (o) {
        if (!(o.quantidade > 0)) return "A quantidade tem de ser maior que zero.";
        if (o.sentido === "Saída" && o.quantidade > F.saldoStock(o.itemId, D.registos("stock_mov"))) return "Não há stock suficiente para esta saída.";
        return "";
      } }
  };
  function novo(tipo) {
    abrir(SPEC[tipo], null, function (o) {
      o.tipo = tipo;
      if (tipo === "indicacao") completarIndicacao(o);
      if (["despesa", "devolucao", "transferencia"].indexOf(tipo) >= 0) {
        var un = tipo === "devolucao" ? (D.estudanteById(o.estudanteId) || {}).unidade : o.unidade;
        if (D.diaFechadoPara(o.data, un)) throw new Error("O caixa desse dia em " + un + " já está fechado. A Direcção tem de o reabrir primeiro.");
      }
      if (tipo === "devolucao") { var e = D.estudanteById(o.estudanteId); o.unidade = e ? e.unidade : ""; o.autorizadoPor = autor(); }
      if (tipo === "stock_mov") { var it = D.registoById(o.itemId); o.unidade = it ? it.unidade : ""; }
      D.saveRegisto(o);
    });
  }

  V._fin = { abrir: abrir, tabela: tabela, cartao: cartao, btn: btn, badge: badge, kz: kz, estOps: estOps, unidades: unidades, hoje: hoje, autor: autor };
  /* ---- Indicações: aprovar e pagar ---- */
  function completarIndicacao(o) {
    var e = D.estudanteById(o.indicadoId); if (e) { o.indicado = e.nome; o.unidade = e.unidade || ""; o.curso = e.curso || ""; }
    var q = D.estudantes().filter(function (x) { return x.matricula && norm(x.matricula) === norm(o.quemIndicou); })[0]; if (q) { o.quemIndicouId = q.id; o.quemIndicou = q.nome + " (" + q.matricula + ")"; }
    return o;
  }
  D.registarIndicacao = function (o) { o = Object.assign({ tipo: "indicacao", data: hoje(), estado: "Pendente", valorBonus: D.cfgAcademico().bonusIndicacao }, o); completarIndicacao(o); var e = F.validarIndicacao(o, D.registos("indicacao")); return e ? { error: e } : { registo: D.saveRegisto(o) }; };
  D.aprovarIndicacao = function (id) {
    var r = D.registoById(id); if (!P.direccao()) return { error: "Só a Direcção aprova indicações." };
    var i = D.pagoPor(r.indicadoId, ["inscri"]), e = F.podeAprovarIndicacao(r, i.confirmado > 0); if (e) return { error: e };
    r.estado = "Aprovada"; r.aprovadoPor = autor(); r.aprovadoEm = D.now(); return { registo: D.saveRegisto(r) };
  };
  D.pagarIndicacao = function (id, o) {
    var r = D.registoById(id); if (!P.direccao()) return { error: "Só a Direcção paga bónus." };
    if (r.estado !== "Aprovada") return { error: "A indicação tem de estar aprovada antes de ser paga." };
    if (!o.forma || !String(o.comprovativo || "").trim()) return { error: "Indique como foi pago e o n.º do comprovativo." };
    var dt = o.data || hoje(); if (dt > hoje()) return { error: "A data não pode ser no futuro." };
    if (D.diaFechadoPara(dt, r.unidade)) return { error: "O caixa desse dia em " + r.unidade + " já está fechado." };
    r.estado = "Pago"; r.dataPagamento = dt; r.pagoPor = autor(); r.forma = o.forma; r.comprovativo = o.comprovativo; return { registo: D.saveRegisto(r) };
  };
  // Despesas, devoluções, transferências e bónus não se apagam: anulam-se com motivo.
  D.anularMovimento = function (id, motivo) {
    var r = D.registoById(id); motivo = String(motivo || "").trim();
    if (!r || r.anulado) return { error: "Movimento não encontrado ou já anulado." };
    if (!P.direccao()) return { error: "Só a Direcção anula movimentos." };
    if (motivo.length < 5) return { error: "Escreva o motivo da anulação." };
    if (D.diaFechadoPara(r.tipo === "indicacao" ? (r.dataPagamento || r.data) : r.data, r.unidade)) return { error: "O caixa desse dia já está fechado. Reabra o fecho antes de anular." };
    r.anulado = true; r.motivoAnulacao = motivo; r.anuladoPor = autor(); r.anuladoEm = D.now(); return { registo: D.saveRegisto(r) };
  };
  function valorMov(r) { return r.anulado ? '<span class="num"><s>' + kz(r.valor != null ? r.valor : r.valorBonus) + "</s></span><br><small>" + U.esc("Anulado: " + r.motivoAnulacao + " (" + r.anuladoPor + ")") + "</small>" : '<span class="num">' + kz(r.valor != null ? r.valor : r.valorBonus) + "</span>"; }
  function btnAnular(r) { return P.direccao() && !r.anulado ? btn("Anular", "anular-mov", r.id) : ""; }

  /* ---- Abas ---- */
  var ABA = {
    caixa: function () {
      if (!st.de) { st.de = hoje().slice(0, 8) + "01"; st.ate = hoje(); }
      var sec = P.atual() === "secretaria";
      var r = D.caixaPeriodo(sec ? hoje() : st.de, sec ? hoje() : st.ate, st.unidade), t = r.totais;
      var filtros = sec ? '<p class="help">Totais de hoje da unidade ' + U.esc(P.unidade() || "") + ".</p>" :
        '<div class="fin-filtros"><label>De <input type="date" id="finDe" value="' + st.de + '"></label><label>Até <input type="date" id="finAte" value="' + st.ate + '"></label>' +
        '<label>Unidade <select id="finUn"><option value="">Todas</option>' + unidades().map(function (u) { return '<option' + (u === st.unidade ? " selected" : "") + ">" + U.esc(u) + "</option>"; }).join("") + "</select></label></div>";
      var kpis = '<div class="fin-kpis">' + kpi("Receita bruta (confirmada)", kz(t.entradas), "", "ok") + kpi("Por confirmar", kz(t.porConfirmar), "ainda não contam", "warn") +
        kpi("Saídas", kz(t.saidas), "despesas " + kz(t.despesas) + " · devoluções " + kz(t.devolucoes) + " · bónus " + kz(t.bonus)) + kpi("Saldo líquido", kz(t.saldo), t.transferencias ? "transferências internas " + kz(t.transferencias) + ", não contam" : "", "navy") + "</div>";
      if (sec) return filtros + kpis;
      var rec = D.reconciliacao(), difs = rec.diferencas;
      var conf = rec.ok ? badge("Conferência geral: 0 Kz de diferença", "ok") :
        badge("Conferência geral: há diferenças", "err") + ' <span class="help">' + U.esc(Object.keys(difs).filter(function (k) { return difs[k]; }).map(function (k) { return k + ": " + difs[k]; }).concat(rec.recibosRepetidos.length ? ["recibos repetidos: " + rec.recibosRepetidos.join(", ")] : []).join(" · ")) + "</span>";
      var porUn = Object.keys(t.porUnidade).sort().map(function (u) { var x = t.porUnidade[u]; return [U.esc(u), '<span class="num">' + kz(x.entradas) + "</span>", '<span class="num">' + kz(x.porConfirmar) + "</span>", '<span class="num">' + kz(x.saidas) + "</span>", '<strong class="num">' + kz(x.entradas - x.saidas) + "</strong>"]; });
      var NOME = { entrada: ["Entrada", "ok"], por_confirmar: ["Por confirmar", "warn"], despesa: ["Despesa", "off"], devolucao: ["Devolução", "off"], bonus: ["Bónus", "off"], transferencia: ["Transferência interna", "info"], anulado: ["Anulado", "err"] };
      var movs = r.movimentos.slice(0, 200).map(function (m) {
        return [U.esc(U.dataPT ? U.dataPT(m.data) : m.data), badge(NOME[m.tipo][0], NOME[m.tipo][1]), U.esc(m.ref || ""), U.esc(m.descricao || ""), U.esc(m.unidade || ""), U.esc(m.forma || ""), U.esc(m.quem || ""),
          '<span class="num">' + (m.tipo === "anulado" ? "<s>" + kz(m.valorOriginal) + "</s>" : (m.tipo === "entrada" || m.tipo === "por_confirmar" || m.tipo === "transferencia" ? "" : "− ") + kz(m.valor)) + "</span>"];
      });
      return filtros + kpis + '<p style="margin:0 0 14px">' + conf + "</p>" +
        cartao("Por unidade", tabela(["Unidade", "Entradas", "Por confirmar", "Saídas", "Saldo"], porUn, "Sem movimentos neste período.")) +
        cartao("Movimentos (de onde vem cada valor)", tabela(["Data", "Tipo", "Documento", "Descrição", "Unidade", "Forma", "Responsável", "Valor"], movs, "Sem movimentos neste período."), btn("Exportar", "exportar"));
    },
    pagamentos: function () {
      var l = todosPagamentos().filter(function (p) { return P.daMinhaUnidade(p.unidade); }).sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).slice(0, 150).map(function (p) {
        var e = F.estadoPagamento(p), b = e === "anulado" ? badge("Anulado", "err") : e === "provisorio" ? badge("Talão provisório", "warn") : badge("Recibo", "ok");
        var ac = btn("Ver", "ver", p.id) + (e !== "anulado" && P.e("admin", "directora", "secretaria") ? " " + btn("Anular", "anular", p.id) : "");
        return [U.esc(U.dataPT ? U.dataPT(p.data) : p.data), U.esc(D.numeroDoc(p)), U.esc(p.estudanteNome || ""), U.esc(p.emolumento || ""), U.esc(p.unidade || ""), b,
          '<span class="num">' + (e === "anulado" ? "<s>" + kz(p.valorOriginal || p.valorPago) + "</s>" : kz(p.valorPago)) + "</span>", e === "anulado" ? U.esc(p.motivoAnulacao + " (" + p.anuladoPor + ")") : ac];
      });
      return cartao("Últimos pagamentos", tabela(["Data", "N.º", "Estudante", "Emolumento", "Unidade", "Estado", "Valor", ""], l, "Sem pagamentos.")) +
        '<p class="help">Um pagamento nunca se apaga: anula-se com motivo. O número mantém-se e o valor original fica guardado.</p>';
    },
    despesas: function () {
      var l = meus("despesa").sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).map(function (r) {
        return [U.esc(U.dataPT ? U.dataPT(r.data) : r.data), U.esc(r.unidade), U.esc(r.categoria), U.esc(r.descricao), U.esc(r.forma), U.esc(r.comprovativo || "—"), U.esc(r.criadoPor || ""), valorMov(r), btnAnular(r)];
      });
      return cartao("Despesas", tabela(["Data", "Unidade", "Categoria", "Descrição", "Forma", "Comprovativo", "Registou", "Valor", ""], l, "Sem despesas registadas."), btn("Registar despesa", "novo-despesa", "", "btn-primary")) +
        cartao("Transferências internas", tabela(["Data", "Unidade", "De", "Para", "Talão", "Registou", "Valor", ""], meus("transferencia").sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).map(function (r) {
          return [U.esc(U.dataPT(r.data)), U.esc(r.unidade), U.esc(r.origem), U.esc(r.destino), U.esc(r.comprovativo || "—"), U.esc(r.criadoPor || ""), valorMov(r), btnAnular(r)]; }), "Sem transferências."), btn("Registar transferência", "novo-transferencia")) +
        '<p class="help">O depósito de dinheiro já recebido é uma transferência interna: não é receita nem despesa.</p>';
    },
    devolucoes: function () {
      var l = D.registos("devolucao").sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).map(function (r) {
        return [U.esc(U.dataPT ? U.dataPT(r.data) : r.data), U.esc(nomeEst(r.estudanteId)), U.esc(r.unidade || ""), U.esc(r.motivo), U.esc(r.reciboOrigem || "—"), U.esc(r.autorizadoPor || ""), valorMov(r), btnAnular(r)];
      });
      return cartao("Devoluções autorizadas", tabela(["Data", "Estudante", "Unidade", "Motivo", "Recibo de origem", "Autorizou", "Valor", ""], l, "Sem devoluções."), P.direccao() ? btn("Autorizar devolução", "novo-devolucao", "", "btn-primary") : "");
    },
    indicacoes: function () {
      var l = meus("indicacao").sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).map(function (r) {
        var es = r.anulado ? badge("Anulada", "err") : r.estado === "Pago" ? badge("Pago em " + U.dataPT(r.dataPagamento), "ok") : r.estado === "Aprovada" ? badge("Aprovada, por pagar", "info") : badge("Por aprovar", "warn");
        return [U.esc(U.dataPT(r.data)), U.esc(r.quemIndicou || nomeEst(r.estudanteId)), U.esc(r.indicado), U.esc(r.curso || ""), U.esc(r.unidade || ""), U.esc(r.evidencia || "—"), valorMov(r), es,
          U.esc([r.aprovadoPor && "aprovou " + r.aprovadoPor, r.pagoPor && "pagou " + r.pagoPor, r.comprovativo].filter(Boolean).join(" · ") || "—"),
          P.direccao() && !r.anulado ? (r.estado === "Pago" ? "" : r.estado === "Aprovada" ? btn("Pagar", "pagar-bonus", r.id, "btn-primary") + " " : btn("Aprovar", "aprovar-ind", r.id, "btn-primary") + " ") + btnAnular(r) : ""];
      });
      return cartao("Programa de indicação", tabela(["Data", "Quem indicou", "Indicado", "Curso", "Unidade", "Evidência", "Bónus", "Estado", "Responsável e comprovativo", ""], l, "Sem indicações."), btn("Registar indicação", "novo-indicacao", "", "btn-primary")) +
        '<p class="help">O bónus só sai do caixa quando a Direcção o paga. Conta como saída, nunca como desconto na receita. Há um só bónus por inscrição, e só depois de a inscrição estar confirmada.</p>';
    },
    stock: function () {
      var movs = D.registos("stock_mov");
      var l = meus("stock_item").sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); }).map(function (i) {
        var s = F.saldoStock(i.id, movs), baixo = Number(i.minimo) > 0 && s <= Number(i.minimo);
        return [U.esc(i.nome), U.esc(i.unidade), '<strong class="num">' + s + "</strong>", '<span class="num">' + (i.minimo || 0) + "</span>", baixo ? badge("Repor", "err") : badge("Suficiente", "ok")];
      });
      var ult = movs.filter(function (m) { return P.daMinhaUnidade(m.unidade); }).sort(function (a, b) { return String(a.criadoEm) < String(b.criadoEm) ? 1 : -1; }).slice(0, 40).map(function (m) {
        var it = D.registoById(m.itemId); return [U.esc(U.dataPT ? U.dataPT(m.data) : m.data), U.esc(it ? it.nome : "—"), U.esc(m.unidade || ""), badge(m.sentido, m.sentido === "Saída" ? "off" : "ok"), '<span class="num">' + m.quantidade + "</span>", U.esc(m.motivo), U.esc(m.criadoPor || "")];
      });
      return cartao("Artigos", tabela(["Artigo", "Unidade", "Em stock", "Mínimo", "Situação"], l, "Sem artigos."), btn("Novo artigo", "novo-stock_item") + " " + btn("Entrada ou saída", "novo-stock_mov", "", "btn-primary")) +
        cartao("Últimos movimentos", tabela(["Data", "Artigo", "Unidade", "Movimento", "Qtd.", "Motivo", "Registou"], ult, "Sem movimentos."));
    },
    precos: function () {
      var l = D.cursosOrdenados().map(function (c) {
        var pc = F.precoDoCurso(c).porConfigurar;
        return [U.esc(c.nome) + '<div class="help">' + U.esc(c.duracao || "") + "</div>", '<span class="num">' + (Number(c.valorInscricao) > 0 ? kz(c.valorInscricao) : "—") + "</span>",
          pc ? badge("Preço por configurar", "err") : '<span class="num">' + kz(c.valorMensalidade) + "</span>",
          '<span class="num">' + (Number(c.precoPraticas) > 0 ? kz(c.precoPraticas) : "—") + "</span>", '<span class="num">' + (Number(c.precoEstagio) > 0 ? kz(c.precoEstagio) : "—") + "</span>",
          U.esc(c.vigenteDesde ? (U.dataPT ? U.dataPT(c.vigenteDesde) : c.vigenteDesde) : "—") + '<div class="help">' + (c.historicoPrecos || []).length + " alterações</div>", P.direccao() ? btn("Definir", "preco", c.id) : ""];
      });
      var n = D.cursos().filter(function (c) { return F.precoDoCurso(c).porConfigurar; }).length;
      return (n ? '<p class="fin-alerta">' + n + " cursos estão com «Preço por configurar». Enquanto assim estiverem, o sistema não gera mensalidades nem aceita o seu pagamento.</p>" : "") +
        cartao("Preços por curso (configuração central)", tabela(["Curso", "Inscrição", "Mensalidade base", "Práticas", "Estágio", "Em vigor desde", ""], l, "Sem cursos.")) +
        (V.tabelaPrecosHTML ? V.tabelaPrecosHTML() : "");
    },
    acessos: function () {
      var l = D.registos("acesso").sort(function (a, b) { return String(a.quando) < String(b.quando) ? 1 : -1; }).slice(0, 200).map(function (r) {
        return [U.esc(U.dataHoraPT ? U.dataHoraPT(r.quando) : r.quando), U.esc(r.quem || ""), U.esc(P.rotulo(r.perfil)), U.esc(r.unidade || "—"), U.esc(r.evento || "")];
      });
      return cartao("Histórico de acessos", tabela(["Quando", "Quem", "Perfil", "Unidade", "Evento"], l, "Sem acessos registados."));
    }
  };

  V.financas = function () {
    var ts = tabs();
    if (!ts.some(function (t) { return t[0] === st.tab; })) st.tab = ts.length ? ts[0][0] : "";
    var nav = '<div class="tabs">' + ts.map(function (t) { return '<div class="tab' + (t[0] === st.tab ? " active" : "") + '" data-fin-tab="' + t[0] + '">' + U.esc(t[1]) + "</div>"; }).join("") + "</div>";
    return C.pageHead("Finanças e Stock", "Caixa, anulações, despesas, devoluções, indicações, stock e preços") +
      '<div id="finRoot">' + nav + '<div id="finBody">' + (st.tab ? ABA[st.tab]() : C.empty("", "Sem acesso.")) + "</div></div>";
  };
  V.finRefresh = function () {
    var root = document.getElementById("finRoot"); if (!root) return;
    var d = document.createElement("div"); d.innerHTML = V.financas(); root.innerHTML = d.querySelector("#finRoot").innerHTML;
  };

  function anular(id) {
    var p = D.pagamentoById(id); if (!p) return;
    C.modal({
      title: "Anular o pagamento n.º " + D.numeroDoc(p),
      body: "<p>" + U.esc(p.estudanteNome || "") + " · " + U.esc(p.emolumento || "") + " · <strong>" + kz(p.valorPago) + '</strong></p><div class="field"><label>Motivo da anulação *</label><textarea id="finMotivo" rows="3"></textarea></div>' +
        '<p id="finErro" class="help" style="color:var(--danger)"></p><p class="help">O registo não é apagado. Fica marcado como anulado, com o seu nome, a data e o motivo.</p>',
      footer: '<button class="btn btn-light" id="finCancel">Cancelar</button><button class="btn btn-primary" id="finSave">Anular pagamento</button>',
      onOpen: function () {
        document.getElementById("finCancel").onclick = C.closeModal;
        document.getElementById("finSave").onclick = function () {
          var r = D.anularPagamento(id, document.getElementById("finMotivo").value);
          if (r.error) { document.getElementById("finErro").textContent = r.error; return; }
          C.closeModal(); C.toast("Pagamento anulado.", "ok"); V.finRefresh();
        };
      }
    });
  }
  function definirPreco(id) {
    var c = D.cursoById(id); if (!c) return;
    var spec = { titulo: "Preços de " + c.nome, campos: [
      { k: "valorInscricao", label: "Inscrição (Kz)", type: "number" }, { k: "valorMatricula", label: "Matrícula (Kz)", type: "number" },
      { k: "valorMensalidade", label: "Mensalidade (Kz)", type: "number", help: "Deixe 0 enquanto o preço não estiver confirmado." }, { k: "duracao", label: "Duração" },
      { k: "precoPraticas", label: "Práticas (Kz)", type: "number" }, { k: "precoEstagio", label: "Estágio (Kz)", type: "number" },
      { k: "unidadePreco", label: "Unidade a que se aplica", type: "select", options: function () { return ["Todas"].concat(unidades()); } },
      { k: "vigenteDesde", label: "Em vigor desde", type: "date", req: true }, { k: "condicoes", label: "Condições especiais", type: "textarea", full: true }] };
    // Mudar a mensalidade base vale a partir da data indicada; por omissão, de hoje em diante.
    var atual = Object.assign({ unidadePreco: "Todas" }, c, { vigenteDesde: hoje() });
    abrir(spec, atual, function (o) { D.definirPrecosCurso(id, o); });
  }
  function exportar() {
    var r = D.caixaPeriodo(st.de, st.ate, st.unidade);
    U.exportCSV("movimentos-" + st.de + "-a-" + st.ate + ".csv", ["Data", "Tipo", "Documento", "Descrição", "Unidade", "Forma", "Responsável", "Valor"],
      r.movimentos.map(function (m) { return [m.data, m.tipo, m.ref || "", m.descricao || "", m.unidade || "", m.forma || "", m.quem || "", m.tipo === "anulado" || m.tipo === "transferencia" ? 0 : (m.tipo === "entrada" || m.tipo === "por_confirmar" ? m.valor : -m.valor)]; }));
  }
  function onClick(ev) {
    var t = ev.target.closest("[data-fin-tab]"); if (t) { st.tab = t.getAttribute("data-fin-tab"); V.finRefresh(); return; }
    var b = ev.target.closest("[data-fin]"); if (!b) return;
    var a = b.getAttribute("data-fin"), id = b.getAttribute("data-id");
    if (a.indexOf("novo-") === 0) novo(a.slice(5));
    else if (a === "anular") anular(id);
    else if (a === "ver") { var p = D.pagamentoById(id); if (p && C.viewReceipt) C.viewReceipt(p); }
    else if (a === "preco") definirPreco(id);
    else if (a.indexOf("tp-") === 0) V.tabelaPrecosAccao(a.slice(3), id);
    else if (a === "exportar") exportar();
    else if (a === "aprovar-ind") { var ra = D.aprovarIndicacao(id); C.toast(ra.error || "Indicação aprovada.", ra.error ? "err" : "ok"); V.finRefresh(); }
    else if (a === "anular-mov") { var mv = D.registoById(id);
      abrir({ titulo: "Anular movimento de " + kz(mv.valor != null ? mv.valor : mv.valorBonus), campos: [{ k: "motivo", label: "Motivo", type: "textarea", req: true, full: true, help: "O movimento não se apaga: fica riscado, com o motivo e o seu nome." }] }, {}, function (o) { var x = D.anularMovimento(id, o.motivo); if (x.error) throw new Error(x.error); }); }
    else if (a === "pagar-bonus") {
      abrir({ titulo: "Pagar o bónus de indicação", campos: [{ k: "data", label: "Data do pagamento", type: "date", req: true },
        { k: "forma", label: "Como foi pago", type: "select", req: true, options: function () { return formas().concat(["Numerário do caixa"]); } }, { k: "comprovativo", label: "N.º do comprovativo", req: true }] }, { data: hoje() },
        function (o) { var x = D.pagarIndicacao(id, o); if (x.error) throw new Error(x.error); });
    }
  }
  function onChange(ev) {
    var id = ev.target.id;
    if (id === "finDe") st.de = ev.target.value; else if (id === "finAte") st.ate = ev.target.value; else if (id === "finUn") st.unidade = ev.target.value; else return;
    V.finRefresh();
  }
  V.afterFinancas = function () {
    var root = document.getElementById("finRoot"); if (!root || root._ligado) return;
    root._ligado = true; root.addEventListener("click", onClick); root.addEventListener("change", onChange);
  };
})(window);
