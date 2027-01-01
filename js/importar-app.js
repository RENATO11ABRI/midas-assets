/* ==========================================================================
   importar-app.js — Ecrã "Importar do Excel": modelo oficial, pré-visualização,
   erros e repetidos, importação por lote e reversão do lote.
   Regras em importar.js (testadas em test/importar.test.js).
   ========================================================================== */
(function (window) {
  "use strict";
  var D = window.MidasData, U = window.U, C = window.C, V = window.V, I = window.MidasImportar, P = window.MidasPerfil;
  if (!D || !I || !V || !P) return;
  var st = V._impState = { cat: "estudantes", texto: "", tabela: null, res: null, ficheiro: "" };
  var XLSX_URL = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
  function hoje() { return U.hoje ? U.hoje() : new Date().toISOString().slice(0, 10); }
  function podeCat(cat) { return cat !== "pagamentos" || P.direccao(); }
  function existentes() { var db = D.load(); return { estudantes: db.estudantes, pagamentos: db.pagamentos, cursos: db.cursos, unidades: db.unidades || [], formas: db.formasPagamento || [] }; }
  function analisar() { st.res = st.tabela ? I.preparar(st.cat, st.tabela, existentes()) : null; }

  /* ---- Importar um lote ---- */
  D.importarLote = function (res, ficheiro) {
    if (!podeCat(res.categoria)) throw new Error("Só a Direcção importa pagamentos.");
    var lote = D.saveRegisto({ tipo: "lote", categoria: res.categoria, ficheiro: ficheiro || "", linhas: res.validas.length, valor: res.totais.valor || 0, unidade: P.unidade(), estado: "Importado", recusadas: res.erros.length + res.duplicados.length });
    var dias = {};
    res.validas.forEach(function (v) {
      var o = v.obj, e = o._est;
      if (res.categoria === "estudantes") {
        D.saveEstudante({ matricula: o.matricula || D.nextMatricula(), nome: o.nome, bi: o.bi || "", contacto: o.contacto, dataNascimento: o.dataNascimento || "", curso: o.curso, unidade: o.unidade,
          periodo: o.periodo || "", turma: o.turma || "", modulo: o.modulo || "1", dataMatricula: o.dataMatricula || hoje(), inicioAulas: o.inicioAulas || "", estado: "ativo", lote: lote.id });
      } else if (res.categoria === "pagamentos") {
        D.savePagamento({ recibo: o.recibo || D.nextRecibo(), estudanteId: e.id, estudanteNome: e.nome, matricula: e.matricula, curso: e.curso, periodo: e.periodo, unidade: e.unidade, data: o.data + "T12:00:00",
          emolumento: o.emolumento, categoria: o.emolumento, mesReferencia: o.mesReferencia || "", valorPago: o.valor, formaPagamento: o.forma, referencia: o.referencia || "", funcionario: "Importação",
          confirmado: true, confirmadoPor: P.nome(), confirmadoEm: D.now(), importado: true, lote: lote.id });
        if (o.data < hoje()) dias[o.data + "|" + (e.unidade || "")] = 1;
      } else if (res.categoria === "notas") {
        D.saveRegisto({ tipo: "nota", estudanteId: e.id, turma: e.turma || "", disciplina: o.disciplina, modulo: String(o.modulo), p1: o.p1, p2: o.p2, exame: o.exame, recurso: o.recurso, publicada: false, lote: lote.id });
      } else if (res.categoria === "faltas") {
        D.saveRegisto({ tipo: "presenca", contexto: o.contexto, estudanteId: e.id, turma: e.turma || "", data: o.data, estado: o.estado === "presente" ? "Presente" : (o.estado === "falta" ? "Falta" : "Falta justificada"), lote: lote.id });
      } else if (res.categoria === "pessoal") {
        D.saveRegisto({ tipo: "pessoal", nome: o.nome, funcao: o.funcao, unidade: o.unidade || "", contacto: o.contacto || "", disciplinas: o.disciplinas || "", lote: lote.id });
      }
    });
    // Pagamentos antigos: os dias importados ficam com o caixa fechado, senão o sistema bloqueia o trabalho de hoje.
    Object.keys(dias).forEach(function (k) {
      var d = k.slice(0, 10), un = k.slice(11);
      if (D.caixaDiaFechado(d, un)) return;
      var r = D.resumoCaixa(d, "", un);
      D.saveFecho({ data: d, unidade: un, estado: "fechado", fechadoPor: P.nome(), fechadoEm: D.now(), funcionario: "Todos", totais: r.totais, porEmol: r.porEmol, porFunc: r.porFunc, totalGeral: r.totalGeral, numRecibos: r.recibos.length,
        recibos: r.recibos.map(function (p) { return { recibo: p.recibo, estudante: p.estudanteNome, valor: p.valorPago, forma: p.formaPagamento, funcionario: p.funcionario }; }),
        observacoes: "Fecho criado pela importação de pagamentos antigos.", importacao: true, lote: lote.id });
    });
    return lote;
  };
  D.reverterLote = function (id) {
    var lote = D.registoById(id); if (!lote || lote.estado !== "Importado") throw new Error("Este lote não pode ser revertido.");
    if (!P.direccao() && lote.criadoPor !== P.nome()) throw new Error("Só quem importou ou a Direcção reverte o lote.");
    var db = D.load(), presos = 0;
    if (lote.categoria === "estudantes") {
      db.estudantes = db.estudantes.filter(function (e) {
        if (e.lote !== id) return true;
        var usa = db.pagamentos.some(function (p) { return p.estudanteId === e.id; }) || (db.registos || []).some(function (r) { return r.estudanteId === e.id; });
        if (usa) { presos++; return true; } return false;
      });
    }
    db.pagamentos = db.pagamentos.filter(function (p) { return p.lote !== id; });
    db.fechos = (db.fechos || []).filter(function (f) { return f.lote !== id; });
    db.registos = (db.registos || []).filter(function (r) { return r.lote !== id || r.id === id; });
    D.save();
    lote.estado = "Revertido"; lote.revertidoPor = P.nome(); lote.revertidoEm = D.now(); lote.naoRemovidos = presos;
    D.saveRegisto(lote);
    return lote;
  };

  /* ---- Ecrã ---- */
  function cab() {
    var cats = Object.keys(I.CATEGORIAS).filter(podeCat);
    if (cats.indexOf(st.cat) < 0) st.cat = cats[0];
    return '<div class="card mb"><div class="card-head"><h3>1. O que vai importar</h3></div><div class="fin-filtros" style="padding:0 18px 6px">' +
      '<label>Categoria <select id="impCat">' + cats.map(function (k) { return '<option value="' + k + '"' + (k === st.cat ? " selected" : "") + ">" + U.esc(I.CATEGORIAS[k].rotulo) + "</option>"; }).join("") + "</select></label>" +
      '<label>&nbsp;<button class="btn btn-light" id="impModelo" type="button">Descarregar o modelo oficial</button></label>' +
      '<label>Ficheiro (.xlsx, .csv) <input type="file" id="impFicheiro" accept=".xlsx,.xls,.csv,.txt"></label></div>' +
      '<div style="padding:0 18px 16px"><label class="help" for="impTexto">Ou cole aqui as linhas copiadas do Excel, com a linha dos títulos:</label>' +
      '<textarea id="impTexto" rows="5" style="width:100%;font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px" placeholder="' + U.esc(I.CATEGORIAS[st.cat].campos.map(function (c) { return c.rot; }).join("    ")) + '">' + U.esc(st.texto) + "</textarea>" +
      '<div style="margin-top:10px"><button class="btn btn-primary" id="impVer" type="button">Pré-visualizar</button></div>' +
      '<p class="help" style="margin-top:8px">Colunas deste modelo: ' + I.CATEGORIAS[st.cat].campos.map(function (c) { return U.esc(c.rot) + (c.req ? " *" : ""); }).join(" · ") + ". As marcadas com * são obrigatórias. As dívidas não se importam: o sistema calcula-as a partir dos pagamentos e da data de início das aulas.</p></div></div>";
  }
  function previa() {
    var r = st.res; if (!r) return "";
    var t = r.totais, cols = I.CATEGORIAS[st.cat].campos.filter(function (c) { return r.colunas.mapa[c.k] != null; });
    var linha = function (v) { return "<tr><td>" + v.n + "</td>" + cols.map(function (c) { var x = v.obj[c.k]; return "<td>" + U.esc(c.tipo === "numero" ? U.moeda(x) : (x == null ? "" : x)) + "</td>"; }).join("") + "</tr>"; };
    var probs = r.erros.map(function (e) { return [e.n, '<span class="badge err">Erro</span>', U.esc(e.motivo)]; }).concat(r.duplicados.map(function (e) { return [e.n, '<span class="badge warn">Repetido</span>', U.esc(e.motivo)]; }))
      .sort(function (a, b) { return a[0] - b[0]; });
    return '<div class="card mb"><div class="card-head"><h3>2. Pré-visualização</h3></div><div style="padding:0 18px 16px">' +
      '<div class="fin-kpis"><div class="fin-kpi"><div class="fin-kpi-k">Linhas lidas</div><div class="fin-kpi-v">' + t.linhas + '</div></div><div class="fin-kpi ok"><div class="fin-kpi-k">Prontas a importar</div><div class="fin-kpi-v">' + t.validas + "</div></div>" +
      '<div class="fin-kpi warn"><div class="fin-kpi-k">Repetidas</div><div class="fin-kpi-v">' + t.duplicados + '</div></div><div class="fin-kpi"><div class="fin-kpi-k">Com erro</div><div class="fin-kpi-v">' + t.erros + "</div></div>" +
      (st.cat === "pagamentos" ? '<div class="fin-kpi navy"><div class="fin-kpi-k">Valor a importar</div><div class="fin-kpi-v num">' + U.moeda(t.valor) + '</div><div class="fin-kpi-n">' + (t.confere ? "soma conferida ao kwanza" : "A SOMA NÃO CONFERE") + "</div></div>" : "") + "</div>" +
      (r.colunas.ignoradas.length ? '<p class="help">Colunas do ficheiro que não foram usadas: ' + U.esc(r.colunas.ignoradas.join(", ")) + ".</p>" : "") +
      (probs.length ? '<h4 style="margin:12px 0 6px">Linhas que não entram</h4><div class="table-wrap"><table class="data"><thead><tr><th>Linha</th><th>Situação</th><th>Motivo</th></tr></thead><tbody>' +
        probs.slice(0, 50).map(function (p) { return "<tr><td>" + p[0] + "</td><td>" + p[1] + "</td><td>" + p[2] + "</td></tr>"; }).join("") + "</tbody></table></div>" +
        '<p style="margin:8px 0"><button class="btn btn-light btn-sm" id="impErros" type="button">Descarregar o relatório de erros (' + probs.length + ")</button></p>" : "") +
      (t.validas ? '<h4 style="margin:12px 0 6px">Primeiras linhas prontas</h4><div class="table-wrap"><table class="data"><thead><tr><th>Linha</th>' + cols.map(function (c) { return "<th>" + U.esc(c.rot) + "</th>"; }).join("") + "</tr></thead><tbody>" + r.validas.slice(0, 15).map(linha).join("") + "</tbody></table></div>" +
        '<p style="margin:12px 0 0"><button class="btn btn-primary" id="impImportar" type="button">Importar ' + t.validas + " linhas</button></p>" : "") + "</div></div>";
  }
  function lotes() {
    var l = D.registos("lote").filter(function (x) { return P.daMinhaUnidade(x.unidade) || P.direccao(); }).sort(function (a, b) { return String(a.criadoEm) < String(b.criadoEm) ? 1 : -1; }).map(function (x) {
      return "<tr><td>" + U.esc(U.dataHoraPT ? U.dataHoraPT(x.criadoEm) : x.criadoEm) + "</td><td>" + U.esc((I.CATEGORIAS[x.categoria] || {}).rotulo || x.categoria) + "</td><td>" + U.esc(x.ficheiro || "colado") + "</td><td>" + x.linhas + "</td><td class='num'>" + (x.valor ? U.moeda(x.valor) : "—") + "</td><td>" + U.esc(x.criadoPor || "") + "</td><td>" +
        (x.estado === "Importado" ? '<span class="badge ok">Importado</span>' : '<span class="badge off">Revertido por ' + U.esc(x.revertidoPor || "") + "</span>") + "</td><td>" +
        (x.estado === "Importado" ? '<button class="btn btn-light btn-sm" data-imp-reverter="' + x.id + '" type="button">Reverter</button>' : "") + "</td></tr>";
    });
    return '<div class="card mb"><div class="card-head"><h3>Lotes importados</h3></div>' + (l.length ? '<div class="table-wrap"><table class="data"><thead><tr><th>Quando</th><th>Categoria</th><th>Ficheiro</th><th>Linhas</th><th>Valor</th><th>Quem</th><th>Estado</th><th></th></tr></thead><tbody>' + l.join("") + "</tbody></table></div>" : C.empty("", "Ainda não houve importações.")) + "</div>";
  }
  V.importar = function () {
    return C.pageHead("Importar do Excel", "Modelos oficiais, pré-visualização, erros, repetidos e reversão por lote") + '<div id="impRoot">' + cab() + previa() + lotes() + "</div>";
  };
  function refresh() { var r = document.getElementById("impRoot"); if (r) r.innerHTML = cab() + previa() + lotes(); }
  function lerFicheiro(f) {
    st.ficheiro = f.name;
    if (/\.(xlsx|xls)$/i.test(f.name)) {
      var pronto = window.XLSX ? Promise.resolve() : new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = XLSX_URL; s.onload = ok; s.onerror = function () { erro(new Error("Não foi possível abrir ficheiros .xlsx sem internet. Copie as linhas do Excel e cole-as na caixa.")); }; document.head.appendChild(s); });
      pronto.then(function () { return f.arrayBuffer(); }).then(function (buf) {
        var wb = window.XLSX.read(buf, { type: "array", cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
        var linhas = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", dateNF: "dd/mm/yyyy" }).filter(function (l) { return l.some(function (c) { return String(c).trim() !== ""; }); });
        st.tabela = { cabecalho: (linhas[0] || []).map(function (c) { return String(c).trim(); }), linhas: linhas.slice(1) }; st.texto = ""; analisar(); refresh();
      }).catch(function (e) { C.toast(e.message, "err"); });
    } else f.text().then(function (t) { st.texto = t; st.tabela = I.lerTexto(t); analisar(); refresh(); });
  }
  V.afterImportar = function () {
    var root = document.getElementById("impRoot"); if (!root || root._ligado) return; root._ligado = true;
    root.addEventListener("change", function (ev) {
      if (ev.target.id === "impCat") { st.cat = ev.target.value; analisar(); refresh(); }
      if (ev.target.id === "impFicheiro" && ev.target.files[0]) lerFicheiro(ev.target.files[0]);
    });
    root.addEventListener("click", function (ev) {
      var id = ev.target.id;
      if (id === "impModelo") U.downloadText("modelo-" + st.cat + ".csv", I.modelo(st.cat), "text/csv;charset=utf-8");
      else if (id === "impVer") { st.texto = document.getElementById("impTexto").value; st.ficheiro = ""; st.tabela = st.texto.trim() ? I.lerTexto(st.texto) : null; analisar(); if (!st.tabela) C.toast("Cole as linhas ou escolha um ficheiro.", "err"); refresh(); }
      else if (id === "impErros") U.downloadText("erros-" + st.cat + ".csv", I.relatorioErros(st.res), "text/csv;charset=utf-8");
      else if (id === "impImportar") C.confirm("Importar " + st.res.totais.validas + " linhas de " + I.CATEGORIAS[st.cat].rotulo.toLowerCase() + "? Pode reverter o lote depois.", function () {
        try { D.importarLote(st.res, st.ficheiro); C.toast("Lote importado.", "ok"); st.texto = ""; st.tabela = null; st.res = null; } catch (e) { C.toast(e.message, "err"); }
        refresh();
      });
      var rv = ev.target.getAttribute && ev.target.getAttribute("data-imp-reverter");
      if (rv) C.confirm("Reverter este lote? Tudo o que entrou nesta importação é retirado.", function () {
        try { var l = D.reverterLote(rv); C.toast("Lote revertido." + (l.naoRemovidos ? " " + l.naoRemovidos + " estudantes ficaram porque já têm pagamentos ou registos." : ""), "ok"); } catch (e) { C.toast(e.message, "err"); }
        refresh();
      }, { danger: true, yes: "Reverter" });
    });
  };
})(window);
