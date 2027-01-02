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

  D.anularPagamento = function (id, motivo) {
    var p = D.pagamentoById(id);
    if (!p) throw new Error("Pagamento não encontrado.");
    if (!P.e("admin", "directora", "secretaria")) throw new Error("Este perfil não anula pagamentos.");
    if (!P.daMinhaUnidade(p.unidade)) throw new Error("Este pagamento é de outra unidade.");
    if (D.diaFechadoPara && D.diaFechadoPara(p.data, p.unidade || "") && !P.direccao()) throw new Error("O caixa desse dia já está fechado. Só a Direcção pode anular.");
    var o = F.anular(p, motivo, autor(), D.now());
    return D.savePagamento(o);
  };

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
    if (valor > 0 && !String(novo.formaPagamento).trim()) return Promise.reject(new Error("Indique a forma de pagamento."));
    var erroV = D.erroValorArtigo && est && est.id ? D.erroValorArtigo(est, itens || [{ emolumentoId: extra.emolumentoId, emolumento: extra.emolumento, categoria: extra.categoria, valorPago: extra.valorPago }]) : "";
    if (erroV) return Promise.reject(new Error(erroV));
    if (est && est.id && D.autorizarPartes) {
      var ap = D.autorizarPartes(est, itens || [{ emolumentoId: extra.emolumentoId, emolumento: extra.emolumento, categoria: extra.categoria, valorPago: extra.valorPago }], extra.motivoParcial);
      if (ap.erro) return Promise.reject(new Error(ap.erro));
      extra = Object.assign({}, extra, { parcial: ap.parcial, parcialMotivo: ap.parcialMotivo, autorizacaoParcialId: ap.autorizacaoParcialId });
    }
    var rep = extra.permitirRepetido ? null : F.repetido(D.pagamentos(), novo);
    if (rep) return Promise.reject(new Error("Este pagamento já foi registado (n.º " + D.numeroDoc(rep) + "). Não foi lançado de novo."));
    return _criar.call(D, est, extra);
  };

  // Caixa de um intervalo (a Secretaria só vê a sua unidade).
  D.caixaPeriodo = function (de, ate, unidade) {
    if (P.atual() === "secretaria" && P.unidade()) unidade = P.unidade();
    var movs = F.movimentos({ pagamentos: D.pagamentos(), registos: D.registos(), de: de, ate: ate, unidade: unidade });
    return { movimentos: movs, totais: F.caixa(movs) };
  };
  D.reconciliacao = function () { return F.reconciliar({ pagamentos: D.pagamentos(), registos: D.registos() }); };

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

  function bonusOficial() { return Number(D.cfgAcademico().bonusIndicacao) || 10000; } // decisão de 31 Dez 2026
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
      { k: "reciboOrigem", label: "N.º do recibo de origem", req: true, help: "Ex.: REC-2026-000123. Diz ao sistema que pagamento se devolve." }, { k: "motivo", label: "Motivo", type: "textarea", req: true, full: true }],
      validar: function (o) {
        if (!P.direccao()) return "Só a Direcção autoriza devoluções.";
        if (!(o.valor > 0)) return "O valor tem de ser maior que zero.";
        o.reciboOrigem = String(o.reciboOrigem || "").trim().toUpperCase();
        var recs = D.pagamentosDeEstudante(o.estudanteId).filter(function (p) { return !p.anulado && p.confirmado !== false && p.recibo; });
        var org = recs.filter(function (p) { return String(p.recibo).toUpperCase() === o.reciboOrigem; })[0];
        if (!org) return recs.length ? "Esse recibo não é deste estudante ou não está confirmado. Recibos: " + recs.slice(-6).map(function (p) { return p.recibo + " (" + p.emolumento + ", " + kz(p.valorPago) + ")"; }).join("; ") + "." : "Este estudante não tem recibos confirmados.";
        var restam = (Number(org.valorPago) || 0) - D.registos("devolucao").filter(function (r) { return r.estudanteId === o.estudanteId && String(r.reciboOrigem || "").trim().toUpperCase() === o.reciboOrigem; }).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0);
        if (o.valor > restam) return "Desse recibo só se pode devolver até " + kz(restam) + ".";
        var pago = D.pagamentosDeEstudante(o.estudanteId).reduce(function (s, p) { return s + (p.anulado || p.confirmado === false ? 0 : Number(p.valorPago) || 0); }, 0);
        var jaDev = D.registos("devolucao").filter(function (r) { return r.estudanteId === o.estudanteId; }).reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0);
        return o.valor > pago - jaDev ? "Não se pode devolver mais do que o estudante pagou e ainda não foi devolvido (" + kz(pago - jaDev) + ")." : "";
      } },
    indicacao: { titulo: "Registar indicação", defaults: function () { return { data: hoje(), estado: "Pendente", valorBonus: bonusOficial(), unidade: P.unidade() || "" }; }, campos: [
      { k: "estudanteId", label: "Quem indicou", type: "select", req: true, options: estOps }, { k: "indicado", label: "Nome de quem foi indicado", req: true },
      { k: "data", label: "Data da inscrição indicada", type: "date", req: true }, { k: "unidade", label: "Unidade", type: "select", req: true, options: selUnidade },
      { k: "valorBonus", label: "Bónus (Kz)", type: "number", req: true, help: "Valor definido pela Direcção. Só a Direcção o pode mudar." }],
      validar: function (o) {
        if (!P.direccao() && o.valorBonus !== bonusOficial()) return "O bónus é de " + kz(bonusOficial()) + ". Só a Direcção o pode mudar.";
        var ja = D.registos("indicacao").filter(function (r) { return r.id !== o.id && norm(r.indicado).trim() === norm(o.indicado).trim(); })[0], q = ja && D.estudanteById(ja.estudanteId);
        return ja && !P.direccao() ? "Já existe uma indicação de «" + ja.indicado + "»" + (q ? ", por " + q.nome : "") + ". Se for outra pessoa com o mesmo nome, peça à Direcção." : "";
      } },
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
      if (tipo === "devolucao") { var e = D.estudanteById(o.estudanteId); o.unidade = e ? e.unidade : ""; o.autorizadoPor = autor(); }
      if (tipo === "stock_mov") { var it = D.registoById(o.itemId); o.unidade = it ? it.unidade : ""; }
      D.saveRegisto(o);
    });
  }

  V._fin = { abrir: abrir, tabela: tabela, cartao: cartao, btn: btn, badge: badge, kz: kz, estOps: estOps, unidades: unidades, hoje: hoje, autor: autor };

  /* ---- Abas ---- */
  var ABA = {
    caixa: function () {
      if (!st.de) { st.de = hoje().slice(0, 8) + "01"; st.ate = hoje(); }
      var sec = P.atual() === "secretaria";
      var r = D.caixaPeriodo(sec ? hoje() : st.de, sec ? hoje() : st.ate, st.unidade), t = r.totais;
      var filtros = sec ? '<p class="help">Totais de hoje da unidade ' + U.esc(P.unidade() || "") + ".</p>" :
        '<div class="fin-filtros"><label>De <input type="date" id="finDe" value="' + st.de + '"></label><label>Até <input type="date" id="finAte" value="' + st.ate + '"></label>' +
        '<label>Unidade <select id="finUn"><option value="">Todas</option>' + unidades().map(function (u) { return '<option' + (u === st.unidade ? " selected" : "") + ">" + U.esc(u) + "</option>"; }).join("") + "</select></label></div>";
      var kpis = '<div class="fin-kpis">' + kpi("Entradas confirmadas", kz(t.entradas), "", "ok") + kpi("Por confirmar", kz(t.porConfirmar), "ainda não contam", "warn") +
        kpi("Saídas", kz(t.saidas), "despesas " + kz(t.despesas) + " · devoluções " + kz(t.devolucoes) + " · bónus " + kz(t.bonus)) + kpi("Saldo do período", kz(t.saldo), "", "navy") + "</div>";
      if (sec) return filtros + kpis;
      var rec = D.reconciliacao(), difs = rec.diferencas;
      var conf = rec.ok ? badge("Conferência geral: 0 Kz de diferença", "ok") :
        badge(Object.keys(difs).some(function (k) { return difs[k]; }) ? "Conferência geral: há diferenças" : "Conferência geral: 0 Kz de diferença, com recibos por rever", "err") + ' <span class="help">' + U.esc(Object.keys(difs).filter(function (k) { return difs[k]; }).map(function (k) { return k + ": " + difs[k]; }).concat(rec.recibosRepetidos.length ? ["recibos repetidos: " + rec.recibosRepetidos.join(", ")] : []).concat(rec.semNumero ? [rec.semNumero + (rec.semNumero === 1 ? " pagamento sem número" : " pagamentos sem número")] : []).join(" · ")) + "</span>";
      var porUn = Object.keys(t.porUnidade).sort().map(function (u) { var x = t.porUnidade[u]; return [U.esc(u), '<span class="num">' + kz(x.entradas) + "</span>", '<span class="num">' + kz(x.porConfirmar) + "</span>", '<span class="num">' + kz(x.saidas) + "</span>", '<strong class="num">' + kz(x.entradas - x.saidas) + "</strong>"]; });
      var NOME = { entrada: ["Entrada", "ok"], por_confirmar: ["Por confirmar", "warn"], despesa: ["Despesa", "off"], devolucao: ["Devolução", "off"], bonus: ["Bónus", "off"], anulado: ["Anulado", "err"] };
      var movs = r.movimentos.slice(0, 200).map(function (m) {
        return [U.esc(U.dataPT ? U.dataPT(m.data) : m.data), badge(NOME[m.tipo][0], NOME[m.tipo][1]), U.esc(m.ref || ""), U.esc(m.descricao || ""), U.esc(m.unidade || ""), U.esc(m.forma || ""), U.esc(m.quem || ""),
          '<span class="num">' + (m.tipo === "anulado" ? "<s>" + kz(m.valorOriginal) + "</s>" : (m.tipo === "entrada" || m.tipo === "por_confirmar" ? "" : "− ") + kz(m.valor)) + "</span>"];
      });
      return filtros + kpis + '<p style="margin:0 0 14px">' + conf + "</p>" +
        cartao("Por unidade", tabela(["Unidade", "Entradas", "Por confirmar", "Saídas", "Saldo"], porUn, "Sem movimentos neste período.")) +
        cartao("Movimentos (de onde vem cada valor)", tabela(["Data", "Tipo", "Documento", "Descrição", "Unidade", "Forma", "Responsável", "Valor"], movs, "Sem movimentos neste período.") + U.avisoCorte(200, r.movimentos.length, "Os totais e o ficheiro exportado contam todos."), btn("Exportar", "exportar"));
    },
    pagamentos: function () {
      var todos = D.pagamentos().filter(function (p) { return P.daMinhaUnidade(p.unidade); }), l = todos.slice().sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).slice(0, 150).map(function (p) {
        var e = F.estadoPagamento(p), b = e === "anulado" ? badge("Anulado", "err") : e === "provisorio" ? badge("Talão provisório", "warn") : badge("Recibo", "ok");
        var ac = btn("Ver", "ver", p.id) + (e !== "anulado" && P.e("admin", "directora", "secretaria") ? " " + btn("Anular", "anular", p.id) : "");
        return [U.esc(U.dataPT ? U.dataPT(p.data) : p.data), U.esc(D.numeroDoc(p)), U.esc(p.estudanteNome || ""), U.esc(p.emolumento || ""), U.esc(p.unidade || ""), b,
          '<span class="num">' + (e === "anulado" ? "<s>" + kz(p.valorOriginal) + "</s>" : kz(p.valorPago)) + "</span>", e === "anulado" ? U.esc(p.motivoAnulacao + " (" + p.anuladoPor + ")") : ac];
      });
      return cartao("Últimos pagamentos", tabela(["Data", "N.º", "Estudante", "Emolumento", "Unidade", "Estado", "Valor", ""], l, "Sem pagamentos.") + U.avisoCorte(150, todos.length, "Os restantes estão em Pagamentos.")) +
        '<p class="help">Um pagamento nunca se apaga: anula-se com motivo. O número mantém-se e o valor original fica guardado.</p>';
    },
    despesas: function () {
      var l = meus("despesa").sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).map(function (r) {
        return [U.esc(U.dataPT ? U.dataPT(r.data) : r.data), U.esc(r.unidade), U.esc(r.categoria), U.esc(r.descricao), U.esc(r.forma), U.esc(r.comprovativo || "—"), U.esc(r.criadoPor || ""), '<span class="num">' + kz(r.valor) + "</span>"];
      });
      return cartao("Despesas", tabela(["Data", "Unidade", "Categoria", "Descrição", "Forma", "Comprovativo", "Registou", "Valor"], l, "Sem despesas registadas."), btn("Registar despesa", "novo-despesa", "", "btn-primary"));
    },
    devolucoes: function () {
      var l = D.registos("devolucao").sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).map(function (r) {
        return [U.esc(U.dataPT ? U.dataPT(r.data) : r.data), U.esc(nomeEst(r.estudanteId)), U.esc(r.unidade || ""), U.esc(r.motivo), U.esc(r.reciboOrigem || "—"), U.esc(r.autorizadoPor || ""), '<span class="num">' + kz(r.valor) + "</span>"];
      });
      return cartao("Devoluções autorizadas", tabela(["Data", "Estudante", "Unidade", "Motivo", "Recibo de origem", "Autorizou", "Valor"], l, "Sem devoluções."), P.direccao() ? btn("Autorizar devolução", "novo-devolucao", "", "btn-primary") : "");
    },
    indicacoes: function () {
      var l = meus("indicacao").sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).map(function (r) {
        return [U.esc(U.dataPT ? U.dataPT(r.data) : r.data), U.esc(nomeEst(r.estudanteId)), U.esc(r.indicado), U.esc(r.unidade || ""), '<span class="num">' + kz(r.valorBonus) + "</span>",
          r.estado === "Pago" ? badge("Pago em " + (U.dataPT ? U.dataPT(r.dataPagamento) : r.dataPagamento), "ok") : badge("Por pagar", "warn"), r.estado !== "Pago" && P.direccao() ? btn("Marcar como pago", "pagar-bonus", r.id) : ""];
      });
      return cartao("Programa de indicação", tabela(["Data", "Quem indicou", "Indicado", "Unidade", "Bónus", "Estado", ""], l, "Sem indicações."), btn("Registar indicação", "novo-indicacao", "", "btn-primary")) +
        '<p class="help">O bónus só sai do caixa quando a Direcção o marca como pago. Conta como saída.</p>';
    },
    stock: function () {
      var movs = D.registos("stock_mov");
      var l = meus("stock_item").sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); }).map(function (i) {
        var s = F.saldoStock(i.id, movs), baixo = Number(i.minimo) > 0 && s <= Number(i.minimo);
        return [U.esc(i.nome), U.esc(i.unidade), '<strong class="num">' + s + "</strong>", '<span class="num">' + (i.minimo || 0) + "</span>", baixo ? badge("Repor", "err") : badge("Suficiente", "ok")];
      });
      var meusMovs = movs.filter(function (m) { return P.daMinhaUnidade(m.unidade); }), ult = meusMovs.slice().sort(function (a, b) { return String(a.criadoEm) < String(b.criadoEm) ? 1 : -1; }).slice(0, 40).map(function (m) {
        var it = D.registoById(m.itemId); return [U.esc(U.dataPT ? U.dataPT(m.data) : m.data), U.esc(it ? it.nome : "—"), U.esc(m.unidade || ""), badge(m.sentido, m.sentido === "Saída" ? "off" : "ok"), '<span class="num">' + m.quantidade + "</span>", U.esc(m.motivo), U.esc(m.criadoPor || "")];
      });
      return cartao("Artigos", tabela(["Artigo", "Unidade", "Em stock", "Mínimo", "Situação"], l, "Sem artigos."), btn("Novo artigo", "novo-stock_item") + " " + btn("Entrada ou saída", "novo-stock_mov", "", "btn-primary")) +
        cartao("Últimos movimentos", tabela(["Data", "Artigo", "Unidade", "Movimento", "Qtd.", "Motivo", "Registou"], ult, "Sem movimentos.") + U.avisoCorte(40, meusMovs.length, "O stock conta todos."));
    },
    precos: function () {
      var l = D.cursosParaEscolher().map(function (c) {
        var pc = F.precoDoCurso(c).porConfigurar;
        return [U.esc(c.nome) + '<div class="help">' + U.esc(c.duracao || "") + "</div>", '<span class="num">' + (Number(c.valorInscricao) > 0 ? kz(c.valorInscricao) : "—") + "</span>",
          pc ? badge("Preço por configurar", "err") : '<span class="num">' + kz(c.valorMensalidade) + "</span>",
          '<span class="num">' + (Number(c.precoPraticas) > 0 ? kz(c.precoPraticas) : "—") + "</span>", '<span class="num">' + (Number(c.precoEstagio) > 0 ? kz(c.precoEstagio) : "—") + "</span>",
          U.esc(c.vigenteDesde ? (U.dataPT ? U.dataPT(c.vigenteDesde) : c.vigenteDesde) : "—") + '<div class="help">' + (c.historicoPrecos || []).length + " alterações</div>", P.direccao() ? btn("Definir", "preco", c.id) : ""];
      });
      var n = D.cursosParaEscolher().filter(function (c) { return F.precoDoCurso(c).porConfigurar; }).length;
      return (n ? '<p class="fin-alerta">' + n + " cursos estão com «Preço por configurar». Enquanto assim estiverem, o sistema não gera mensalidades nem aceita o seu pagamento.</p>" : "") +
        cartao("Preços por curso (configuração central)", tabela(["Curso", "Inscrição", "Mensalidade base", "Práticas", "Estágio", "Em vigor desde", ""], l, "Sem cursos.")) +
        (V.tabelaPrecosHTML ? V.tabelaPrecosHTML() : "");
    },
    acessos: function () {
      var todos = D.registos("acesso"), l = todos.slice().sort(function (a, b) { return String(a.quando) < String(b.quando) ? 1 : -1; }).slice(0, 200).map(function (r) {
        return [U.esc(U.dataHoraPT ? U.dataHoraPT(r.quando) : r.quando), U.esc(r.quem || ""), U.esc(P.rotulo(r.perfil)), U.esc(r.unidade || "—"), U.esc(r.evento || "")];
      });
      return cartao("Histórico de acessos", tabela(["Quando", "Quem", "Perfil", "Unidade", "Evento"], l, "Sem acessos registados.") + U.avisoCorte(200, todos.length));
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
          try { D.anularPagamento(id, document.getElementById("finMotivo").value); }
          catch (e) { document.getElementById("finErro").textContent = e.message; return; }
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
      r.movimentos.map(function (m) { return [m.data, m.tipo, m.ref || "", m.descricao || "", m.unidade || "", m.forma || "", m.quem || "", m.tipo === "anulado" ? 0 : (m.tipo === "entrada" || m.tipo === "por_confirmar" ? m.valor : -m.valor)]; }));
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
    else if (a === "pagar-bonus") C.confirm("Marcar este bónus como pago hoje? Passa a contar como saída do caixa.", function () {
      var r = D.registoById(id); r.estado = "Pago"; r.dataPagamento = hoje(); r.pagoPor = autor(); r.forma = r.forma || "Numerário do caixa"; D.saveRegisto(r); V.finRefresh();
    });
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
