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
  function podeCat(cat) { return ["pagamentos", "dividas", "funcionarios", "professores", "notas", "faltas", "estagios"].indexOf(cat) < 0 || P.direccao(); }
  function existentes() { var db = D.load(); return { estudantes: db.estudantes, pagamentos: db.pagamentos, cursos: db.cursos, unidades: db.unidades || [], minhaUnidade: P.e("secretaria") ? P.unidade() : "", formas: db.formasPagamento || [],
    turmas: D.registos("turma"), pessoal: D.registos("pessoal"), colocacoes: D.registos("colocacao"), hoje: hoje(),
    avaliarEstagio: function (o) { var a = D.avaliarColocacao(o._est, { observacao: "Observação", preliminar: "Preliminar", curricular: "Curricular" }[o.tipoEstagio] || o.tipoEstagio); return a.pode ? "" : "não pode estar em estágio: " + a.motivos.join("; "); } }; }
  function analisar() { st.res = st.tabela ? I.preparar(st.cat, st.tabela, existentes()) : null; }

  /* ---- Importar um lote ---- */
  var CAMPOS_MAT = ["curso", "unidade", "periodo", "turma", "modulo", "inicioAulas", "estado"];
  D.importarLote = function (res, ficheiro) {
    if (!podeCat(res.categoria)) throw new Error("Só a Direcção importa esta categoria.");
    // Matrículas: o que estava antes fica guardado no lote logo à primeira gravação, para a reversão o encontrar sempre.
    var antes = res.categoria === "matriculas" ? res.validas.map(function (v) {
      var o = v.obj, est = D.estudanteById(o._est.id), ant = { id: est.id };
      CAMPOS_MAT.forEach(function (k) { if (o[k] != null && o[k] !== "") ant[k] = est[k] == null ? "" : est[k]; });
      if (o.estado === "trancado" && !est.trancadoEm) ant.trancadoEm = "";
      return ant;
    }) : null;
    var lote = D.saveRegisto({ tipo: "lote", antes: antes || undefined, categoria: res.categoria, ficheiro: ficheiro || "", linhas: res.validas.length, valor: res.totais.valor || 0, unidade: P.unidade(), estado: "A importar", recusadas: res.erros.length + res.duplicados.length });
    var dias = {};
    res.validas.forEach(function (v) {
      var o = v.obj, e = o._est;
      if (res.categoria === "estudantes") {
        D.saveEstudante({ matricula: o.matricula || (D.numerosDaBase ? "" : D.nextMatricula()), nome: o.nome, bi: o.bi || "", contacto: o.contacto, dataNascimento: o.dataNascimento || "", curso: o.curso, unidade: o.unidade,
          periodo: o.periodo || "", turma: o.turma || "", modulo: o.modulo || "1", dataMatricula: o.dataMatricula || hoje(), inicioAulas: o.inicioAulas || "", estado: "ativo", lote: lote.id });
      } else if (res.categoria === "pagamentos") {
        D.savePagamento({ recibo: o.recibo || (D.numerosDaBase ? "" : D.nextRecibo()), estudanteId: e.id, estudanteNome: e.nome, matricula: e.matricula, curso: e.curso, periodo: e.periodo, unidade: e.unidade, data: o.data + "T12:00:00",
          emolumento: o.emolumento, categoria: o.emolumento, mesReferencia: o.mesReferencia || "", valorPago: o.valor, formaPagamento: o.forma, referencia: o.referencia || "", funcionario: "Importação",
          confirmado: true, confirmadoPor: P.nome(), confirmadoEm: D.now(), importado: true, lote: lote.id });
        if (o.data < hoje()) dias[o.data] = 1;
      } else if (res.categoria === "notas") {
        D.saveRegisto({ tipo: "nota", estudanteId: e.id, turma: e.turma || "", disciplina: o.disciplina, modulo: String(o.modulo), p1: o.p1, p2: o.p2, exame: o.exame, recurso: o.recurso, publicada: false, lote: lote.id });
      } else if (res.categoria === "faltas") {
        D.saveRegisto({ tipo: "presenca", contexto: o.contexto, estudanteId: e.id, turma: e.turma || "", data: o.data, estado: o.estado === "presente" || o.estado === "falta" ? o.estado : "falta justificada", lote: lote.id });
      } else if (res.categoria === "professores" || res.categoria === "funcionarios") {
        D.saveRegisto({ tipo: "pessoal", categoria: res.categoria === "professores" ? "Professor" : "Funcionário", nome: o.nome, funcao: o.funcao || "Professor", unidade: o.unidade || "", contacto: o.contacto || "", disciplinas: o.disciplinas || "", lote: lote.id });
      } else if (res.categoria === "matriculas") {
        // Actualiza a matrícula de um estudante que já existe.
        var est = D.estudanteById(e.id);
        CAMPOS_MAT.forEach(function (k) { if (o[k] != null && o[k] !== "") { est[k] = k === "estado" ? (o[k] === "concluido" ? "concluído" : o[k]) : String(o[k]); } });
        if (o.estado === "trancado" && !est.trancadoEm) est.trancadoEm = hoje();
        D.saveEstudante(est);
      } else if (res.categoria === "turmas") {
        var membros = D.estudantes().filter(function (x) { return x.turma === o.nome; });
        membros.forEach(function (x) { if (!x.inicioAulas) { x.inicioAulas = o.inicioAulas; D.saveEstudante(x); } });
        D.saveRegisto({ tipo: "turma", nome: o.nome, curso: o.curso, unidade: o.unidade, periodo: o.periodo || "", modulo: String(o.modulo || "1"), inicioAulas: o.inicioAulas, professor: o.professor || "", estudantes: membros.map(function (x) { return x.id; }), lote: lote.id });
      } else if (res.categoria === "dividas") {
        D.saveRegisto({ tipo: "saldo_inicial", estudanteId: e.id, unidade: e.unidade, descricao: o.descricao, valor: o.valor, data: o.data, lote: lote.id });
      } else if (res.categoria === "estagios") {
        var nomeH = String(o.hospital).trim(), h = D.registos("hospital").filter(function (x) { return String(x.nome).toLowerCase() === nomeH.toLowerCase(); })[0] || D.saveRegisto({ tipo: "hospital", nome: nomeH, activo: true, lote: lote.id });
        D.saveRegisto({ tipo: "colocacao", estudanteId: e.id, tipoEstagio: { observacao: "Observação", preliminar: "Preliminar", curricular: "Curricular" }[o.tipoEstagio], hospitalId: h.id,
          estado: { "em curso": "Em curso", concluido: "Concluído", suspenso: "Suspenso" }[o.estadoEstagio || "em curso"], inicio: o.dataInicio, importado: true, lote: lote.id });
      }
    });
    // Pagamentos antigos: os dias importados ficam com o caixa fechado, senão o sistema bloqueia o trabalho de hoje.
    Object.keys(dias).forEach(function (d) {
      var us = {}; D.pagamentosDoDia(d).forEach(function (p) { us[p.unidade || ""] = 1; });
      Object.keys(us).forEach(function (u) {
      if (D.caixaDiaFechado(d, u)) return;
      var r = D.resumoCaixa(d, "", u);
      D.saveFecho({ data: d, unidade: u || "Todas", funcionario: "Todos", totais: r.totais, porEmol: r.porEmol, porFunc: r.porFunc, totalGeral: r.totalGeral, numRecibos: r.recibos.length,
        recibos: r.recibos.map(function (p) { return { recibo: p.recibo, estudante: p.estudanteNome, valor: p.valorPago, forma: p.formaPagamento, funcionario: p.funcionario }; }),
        observacoes: "Fecho criado pela importação de pagamentos antigos.", importacao: true, lote: lote.id });
      });
    });
    return lote;
  };
  /* A importação só fica «Importado» depois de a última linha estar gravada. Interrompida, o lote fica à vista para retirar. */
  D.importarTudo = function (res, ficheiro, progresso) {
    var bloco = D.emBloco || function (fn) { return Promise.resolve().then(fn); };
    return bloco(function () { return D.importarLote(res, ficheiro); }, progresso).then(function (lote) {
      var l = D.registoById(lote.id) || lote;
      l.estado = "Importado"; D.saveRegisto(l);
      return l;
    }, function (e) {
      throw new Error(e.gravadas ? "A importação parou a meio: " + e.message + " O lote está na lista como incompleto. Retire-o e importe de novo." : "Nada foi importado: " + e.message);
    });
  };
  D.reverterLote = function (id) {
    var lote = D.registoById(id); if (!lote || ["Importado", "A importar", "Retirado em parte"].indexOf(lote.estado) < 0) throw new Error("Este lote não pode ser revertido.");
    if (!P.direccao() && lote.criadoPor !== P.nome()) throw new Error("Só quem importou ou a Direcção reverte o lote.");
    if (D.apagarLote && !P.direccao()) throw new Error("Com a base ligada, só a Direcção reverte um lote.");
    if (lote.categoria === "matriculas" && !(lote.antes || []).length) throw new Error("Este lote não guardou os dados anteriores. Nada foi alterado: corrija as matrículas uma a uma.");
    var db = D.load(), presos = 0, fora = { estudantes: [], pagamentos: [], fechos: [], registos: [] };
    function tirar(tabela, sai) { db[tabela] = (db[tabela] || []).filter(function (x) { if (!sai(x)) return true; fora[tabela].push(x.id); return false; }); }
    if (lote.categoria === "estudantes") {
      tirar("estudantes", function (e) {
        if (e.lote !== id) return false;
        var usa = db.pagamentos.some(function (p) { return p.estudanteId === e.id; }) || (db.registos || []).some(function (r) { return r.estudanteId === e.id; });
        if (usa) { presos++; return false; } return true;
      });
    }
    (lote.antes || []).forEach(function (a) {   // matrículas: repõe o que estava antes
      var e = db.estudantes.filter(function (x) { return x.id === a.id; })[0]; if (!e) return;
      Object.keys(a).forEach(function (k) { if (k !== "id") e[k] = a[k]; });
      D.saveEstudante(e);
    });
    // Só saem linhas importadas; a base guarda a cópia de cada uma no histórico (auditoria).
    tirar("pagamentos", function (p) { return p.lote === id; });
    tirar("fechos", function (f) { return f.lote === id; });
    tirar("registos", function (r) { return r.lote === id && r.id !== id; });
    D.save();
    // Só fica «Revertido» quando a base confirmou que tudo saiu. O que ficar preso pode voltar a retirar-se.
    function fechar(r) {
      var l = D.registoById(id) || lote, ficam = presos + r.recusadas;
      if (!r.porEnviar) {
        l.estado = ficam ? "Retirado em parte" : "Revertido"; l.revertidoPor = P.nome(); l.revertidoEm = D.now(); l.naoRemovidos = ficam;
        D.saveRegisto(l);
      }
      return { lote: l, ficam: ficam, motivo: r.motivo, porEnviar: r.porEnviar, semResposta: r.semResposta };
    }
    var nada = { recusadas: 0, porEnviar: 0, motivo: "" };
    Object.defineProperty(lote, "fim", { configurable: true, value: D.apagarLote ? D.apagarLote(fora, id, presos).then(fechar) : Promise.resolve(fechar(nada)) });
    return lote;
  };

  /* ---- Ecrã ---- */
  function cab() {
    var cats = Object.keys(I.CATEGORIAS).filter(podeCat);
    if (cats.indexOf(st.cat) < 0) st.cat = cats[0];
    return '<div class="card mb"><div class="card-head"><h3>1. O que vai importar</h3></div>' + (st.ocupado ? '<p class="fin-alerta" id="impOcupado" role="status">' + U.esc(st.ocupado) + " Os botões voltam quando acabar.</p>" : "") +
      '<fieldset' + (st.ocupado ? " disabled" : "") + ' style="border:0;margin:0;padding:0;min-width:0"><div class="fin-filtros" style="padding:0 0 6px">' +
      '<label>Categoria <select id="impCat">' + cats.map(function (k) { return '<option value="' + k + '"' + (k === st.cat ? " selected" : "") + ">" + U.esc(I.CATEGORIAS[k].rotulo) + "</option>"; }).join("") + "</select></label>" +
      '<label>&nbsp;<button class="btn btn-light" id="impModelo" type="button">Descarregar o modelo oficial</button></label>' +
      '<label>Ficheiro (.xlsx, .csv) <input type="file" id="impFicheiro" accept=".xlsx,.xls,.csv,.txt"></label></div>' +
      '<div style="padding:0 0 16px"><label class="help" for="impTexto">Ou cole aqui as linhas copiadas do Excel, com a linha dos títulos:</label>' +
      '<textarea id="impTexto" rows="5" style="width:100%;font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px" placeholder="' + U.esc(I.CATEGORIAS[st.cat].campos.map(function (c) { return c.rot; }).join("    ")) + '">' + U.esc(st.texto) + "</textarea>" +
      '<div style="margin-top:10px"><button class="btn btn-primary" id="impVer" type="button">Pré-visualizar</button></div>' +
      '<p class="help" style="margin-top:8px">Colunas deste modelo: ' + I.CATEGORIAS[st.cat].campos.map(function (c) { return U.esc(c.rot) + (c.req ? " *" : ""); }).join(" · ") + ". As marcadas com * são obrigatórias. As dívidas não se importam: o sistema calcula-as a partir dos pagamentos e da data de início das aulas.</p></div></fieldset></div>";
  }
  function previa() {
    var r = st.res; if (!r) return "";
    var t = r.totais, cols = I.CATEGORIAS[st.cat].campos.filter(function (c) { return r.colunas.mapa[c.k] != null; });
    var linha = function (v) { return "<tr><td>" + v.n + "</td>" + cols.map(function (c) { var x = v.obj[c.k]; return "<td>" + U.esc(c.tipo === "numero" ? U.moeda(x) : (x == null ? "" : x)) + "</td>"; }).join("") + "</tr>"; };
    var probs = r.erros.map(function (e) { return [e.n, '<span class="badge err">Erro</span>', U.esc(e.motivo)]; }).concat(r.duplicados.map(function (e) { return [e.n, '<span class="badge warn">Repetido</span>', U.esc(e.motivo)]; }))
      .sort(function (a, b) { return a[0] - b[0]; });
    return '<div class="card mb"><div class="card-head"><h3>2. Pré-visualização</h3></div><div style="padding:0 0 16px">' +
      '<div class="fin-kpis"><div class="fin-kpi"><div class="fin-kpi-k">Linhas lidas</div><div class="fin-kpi-v">' + t.linhas + '</div></div><div class="fin-kpi ok"><div class="fin-kpi-k">Prontas a importar</div><div class="fin-kpi-v">' + t.validas + "</div></div>" +
      '<div class="fin-kpi warn"><div class="fin-kpi-k">Repetidas</div><div class="fin-kpi-v">' + t.duplicados + '</div></div><div class="fin-kpi"><div class="fin-kpi-k">Com erro</div><div class="fin-kpi-v">' + t.erros + "</div></div>" +
      (st.cat === "pagamentos" || st.cat === "dividas" ? '<div class="fin-kpi navy"><div class="fin-kpi-k">Valor a importar</div><div class="fin-kpi-v num">' + U.moeda(t.valor) + '</div><div class="fin-kpi-n">' + (t.confere ? "soma conferida ao kwanza" : "A SOMA NÃO CONFERE") + "</div></div>" : "") + "</div>" +
      (r.colunas.ignoradas.length ? '<p class="help">Colunas do ficheiro que não foram usadas: ' + U.esc(r.colunas.ignoradas.join(", ")) + ".</p>" : "") +
      (probs.length ? '<h4 style="margin:12px 0 6px">Linhas que não entram</h4><div class="table-wrap"><table class="data"><thead><tr><th>Linha</th><th>Situação</th><th>Motivo</th></tr></thead><tbody>' +
        probs.slice(0, 50).map(function (p) { return "<tr><td>" + p[0] + "</td><td>" + p[1] + "</td><td>" + p[2] + "</td></tr>"; }).join("") + "</tbody></table></div>" + U.avisoCorte(50, probs.length, "O relatório de erros leva todas.") +
        '<p style="margin:8px 0"><button class="btn btn-light btn-sm" id="impErros" type="button">Descarregar o relatório de erros (' + probs.length + ")</button></p>" : "") +
      (t.validas ? '<h4 style="margin:12px 0 6px">Primeiras linhas prontas</h4><div class="table-wrap"><table class="data"><thead><tr><th>Linha</th>' + cols.map(function (c) { return "<th>" + U.esc(c.rot) + "</th>"; }).join("") + "</tr></thead><tbody>" + r.validas.slice(0, 15).map(linha).join("") + "</tbody></table></div>" +
        '<p style="margin:12px 0 0"><button class="btn btn-primary" id="impImportar" type="button"' + (st.ocupado ? " disabled" : "") + '>Importar ' + t.validas + " linhas</button></p>" : "") + "</div></div>";
  }
  function lotes() {
    var l = D.registos("lote").filter(function (x) { return P.daMinhaUnidade(x.unidade) || P.direccao(); }).sort(function (a, b) { return String(a.criadoEm) < String(b.criadoEm) ? 1 : -1; }).map(function (x) {
      return "<tr><td>" + U.esc(U.dataHoraPT ? U.dataHoraPT(x.criadoEm) : x.criadoEm) + "</td><td>" + U.esc((I.CATEGORIAS[x.categoria] || {}).rotulo || x.categoria) + "</td><td>" + U.esc(x.ficheiro || "colado") + "</td><td>" + x.linhas + "</td><td class='num'>" + (x.valor ? U.moeda(x.valor) : "—") + "</td><td>" + U.esc(x.criadoPor || "") + "</td><td>" +
        (x.estado === "Importado" ? '<span class="badge ok">Importado</span>' : x.estado === "Retirado em parte" ? '<span class="badge warn">Retirado em parte: ' + (x.naoRemovidos || 0) + " por retirar</span>" : x.estado === "A importar" ? '<span class="badge warn">' + (st.ocupado ? "A importar" : "Incompleto") + "</span>" : '<span class="badge off">Revertido por ' + U.esc(x.revertidoPor || "") + "</span>") + "</td><td>" +
        (!st.ocupado && ["Importado", "A importar", "Retirado em parte"].indexOf(x.estado) >= 0 ? '<button class="btn btn-light btn-sm" data-imp-reverter="' + x.id + '" type="button">Reverter</button>' : "") + "</td></tr>";
    });
    return '<div class="card mb"><div class="card-head"><h3>Lotes importados</h3></div>' + (l.length ? '<div class="table-wrap"><table class="data"><thead><tr><th>Quando</th><th>Categoria</th><th>Ficheiro</th><th>Linhas</th><th>Valor</th><th>Quem</th><th>Estado</th><th></th></tr></thead><tbody>' + l.join("") + "</tbody></table></div>" : C.empty("", "Ainda não houve importações.")) + "</div>";
  }
  V.importar = function () {
    return C.pageHead("Importar do Excel", "Modelos oficiais, pré-visualização, erros, repetidos e reversão por lote") + '<div id="impRoot">' + cab() + previa() + lotes() + "</div>";
  };
  function refresh() { var r = document.getElementById("impRoot"); if (r) r.innerHTML = cab() + previa() + lotes(); }
  // Uma importação ou reversão de cada vez; quem tenta outra é avisado (N-79).
  function aEspera() { if (st.ocupado) C.toast(st.ocupado + " Espere que acabe e volte a escolher.", "err", 6000); return !!st.ocupado; }
  function lerFicheiro(f) {
    var vez = st.leitura = (st.leitura || 0) + 1, serve = function () { return vez === st.leitura && !aEspera(); };
    if (/\.(xlsx|xls)$/i.test(f.name)) {
      var pronto = window.XLSX ? Promise.resolve() : new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = XLSX_URL; s.onload = ok; s.onerror = function () { erro(new Error("Não foi possível abrir ficheiros .xlsx sem internet. Copie as linhas do Excel e cole-as na caixa.")); }; document.head.appendChild(s); });
      pronto.then(function () { return f.arrayBuffer(); }).then(function (buf) {
        var wb = window.XLSX.read(buf, { type: "array", cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
        var linhas = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", dateNF: "dd/mm/yyyy" }).filter(function (l) { return l.some(function (c) { return String(c).trim() !== ""; }); });
        if (!serve()) return; st.ficheiro = f.name; st.brutas = linhas; st.tabela = I.tabelaDe(st.cat, linhas); st.texto = ""; analisar(); refresh();
      }).catch(function (e) { C.toast(e.message, "err"); });
    } else f.text().then(function (t) { if (!serve()) return; st.ficheiro = f.name; st.texto = t; st.brutas = I.lerTexto(t).todas; st.tabela = I.tabelaDe(st.cat, st.brutas); analisar(); refresh(); });
  }
  V.afterImportar = function () {
    var root = document.getElementById("impRoot"); if (!root || root._ligado) return; root._ligado = true;
    root.addEventListener("change", function (ev) {
      if (/^imp(Cat|Ficheiro)$/.test(ev.target.id) && aEspera()) { refresh(); return; }
      if (ev.target.id === "impCat") { st.cat = ev.target.value; if (st.brutas) st.tabela = I.tabelaDe(st.cat, st.brutas); analisar(); refresh(); }
      if (ev.target.id === "impFicheiro" && ev.target.files[0]) lerFicheiro(ev.target.files[0]);
    });
    root.addEventListener("click", function (ev) {
      var id = ev.target.id, res = st.res, ficheiro = st.ficheiro;
      if (/^imp(Ver|Importar)$/.test(id) && aEspera()) return;
      if (id === "impModelo") { var a = document.createElement("a"); a.href = "modelos/modelo-" + st.cat + ".xlsx"; a.download = "modelo-" + st.cat + ".xlsx"; document.body.appendChild(a); a.click(); a.remove(); }
      else if (id === "impVer") { st.texto = document.getElementById("impTexto").value; st.ficheiro = ""; st.brutas = st.texto.trim() ? I.lerTexto(st.texto).todas : null; st.tabela = st.brutas ? I.tabelaDe(st.cat, st.brutas) : null; analisar(); if (!st.tabela) C.toast("Cole as linhas ou escolha um ficheiro.", "err"); refresh(); }
      else if (id === "impErros") U.downloadText("erros-" + st.cat + ".csv", I.relatorioErros(st.res), "text/csv;charset=utf-8");
      else if (id === "impImportar") C.confirm("Importar " + st.res.totais.validas + " linhas de " + I.CATEGORIAS[st.cat].rotulo.toLowerCase() + "? Pode reverter o lote depois.", function () {
        if (aEspera()) return;
        st.ocupado = "A importar" + (ficheiro ? " «" + ficheiro + "»" : " as linhas coladas") + "."; refresh();
        D.importarTudo(res, ficheiro, function (n, t) { if (t > 500) C.toast("A importar: " + n + " de " + t + " linhas. Não feche esta página.", "ok"); }).then(function () {
          if (st.res === res) { st.texto = ""; st.tabela = null; st.brutas = null; st.res = null; } // só sai do ecrã o que entrou
          else analisar(); // o ficheiro à espera pode repetir linhas que acabaram de entrar
          return ["Lote importado" + (ficheiro ? ": " + ficheiro : "") + ".", "ok"];
        }, function (e) { analisar(); return [e.message, "err"]; }).then(function (m) { st.ocupado = ""; C.toast(m[0], m[1]); refresh(); });
      });
      var rv = ev.target.getAttribute && ev.target.getAttribute("data-imp-reverter");
      if (rv) C.confirm("Reverter este lote? Tudo o que entrou nesta importação é retirado.", function () {
        if (aEspera()) return;
        try { var l = D.reverterLote(rv); } catch (e) { C.toast(e.message, "err"); return; }
        st.ocupado = "A retirar um lote."; refresh();
        l.fim.then(function (r) {
          if (r.semResposta) return ["Sem resposta da base: não se sabe se o lote saiu todo. Quando a ligação voltar, carregue outra vez em Reverter para confirmar.", "err", 10000];
          if (r.porEnviar) return ["Sem resposta da base para " + r.porEnviar + " linha(s). Ficam na fila; quando a ligação voltar, carregue outra vez em Reverter para confirmar.", "err", 10000];
          if (r.ficam) return [r.ficam + " linha(s) deste lote não saíram porque já estão em uso" + (r.motivo ? ": " + r.motivo : " (pagamentos ou registos).") + " Retire primeiro o que as usa e volte a reverter.", "err", 10000];
          return ["Lote revertido.", "ok"];
        }, function (e) { return [e.message, "err"]; }).then(function (m) { st.ocupado = ""; C.toast(m[0], m[1], m[2]); refresh(); });
      }, { danger: true, yes: "Reverter" });
    });
  };
})(window);
