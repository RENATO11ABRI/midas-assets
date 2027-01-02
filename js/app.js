/* ==========================================================================
   app.js — Router, eventos e ligação de tudo
   Grupo Midas Angola · Turmas Midas 2026
   ========================================================================== */
(function (window) {
  "use strict";
  var U = window.U, C = window.C, D = window.MidasData, V = window.V;

  /* ---- Backups automáticos (snapshots locais em IndexedDB) --------------
     Guarda cópias completas (D.export) num armazém separado do localStorage
     (quota grande). Mantém as últimas 7. NÃO substitui a exportação manual
     nem o servidor — é uma rede de segurança local extra. */
  window.MidasBackup = (function () {
    var DBN = "midas_backups", STORE = "snaps", MAX = 7, LAST_KEY = "midas_ultimo_backup";
    var temIDB = (typeof indexedDB !== "undefined");
    function abrir() {
      return new Promise(function (res, rej) {
        var r = indexedDB.open(DBN, 1);
        r.onupgradeneeded = function () {
          if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: "id" });
        };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
    }
    // Resolve quando a transação faz COMMIT (t.oncomplete), não no momento em
    // que o pedido é enfileirado — senão um abort/quota passava por "sucesso".
    function comStore(modo, fn) {
      return abrir().then(function (db) {
        return new Promise(function (res, rej) {
          var t = db.transaction(STORE, modo);
          var saida;
          fn(t.objectStore(STORE), function (v) { saida = v; });
          t.oncomplete = function () { res(saida); };
          t.onerror = function () { rej(t.error); };
          t.onabort = function () { rej(t.error || new Error("transação IndexedDB abortada")); };
        });
      });
    }
    function listar() {
      if (!temIDB) return Promise.resolve([]);
      return comStore("readonly", function (st, ok) {
        var out = [], cur = st.openCursor();
        cur.onsuccess = function (e) {
          var c = e.target.result;
          if (c) { out.push({ id: c.value.id, motivo: c.value.motivo, tamanho: c.value.tamanho }); c.continue(); }
          else { out.sort(function (a, b) { return a.id < b.id ? 1 : -1; }); ok(out); }
        };
      });
    }
    function obter(id) {
      if (!temIDB) return Promise.resolve(null);
      return comStore("readonly", function (st, ok) {
        var g = st.get(id); g.onsuccess = function () { ok(g.result); };
      });
    }
    function apagar(id) { if (!temIDB) return Promise.resolve(false); return comStore("readwrite", function (st, ok) { st.delete(id); ok(true); }); }
    function podar() {
      return listar().then(function (arr) {
        // Nunca apagar o snapshot mais recente NÃO-vazio (rede de segurança).
        var ultimoBom = null;
        for (var i = 0; i < arr.length; i++) { if ((arr[i].tamanho || 0) > 600) { ultimoBom = arr[i].id; break; } }
        var excesso = arr.slice(MAX).filter(function (s) { return s.id !== ultimoBom; });
        if (!excesso.length) return true;
        return comStore("readwrite", function (st, ok) { excesso.forEach(function (s) { st.delete(s.id); }); ok(true); });
      });
    }
    function criar(motivo) {
      if (!temIDB) return Promise.resolve(false);
      var d = D.db();
      var vazio = !(d.estudantes && d.estudantes.length) && !(d.pagamentos && d.pagamentos.length);
      // Não gravar snapshots AUTOMÁTICOS vazios (ex.: cache esvaziada por sessão
      // expirada) — evitaria o "backup vazio" e a poda dos bons.
      if (vazio && (motivo || "auto") === "auto") return Promise.resolve(false);
      var id = new Date().toISOString();
      var json = D.export();
      var snap = { id: id, motivo: motivo || "auto", tamanho: json.length, json: json };
      return comStore("readwrite", function (st, ok) { st.put(snap); ok(true); })
        .then(function () { try { localStorage.setItem(LAST_KEY, id); } catch (e) {} return podar(); }) // só marca depois do commit
        .then(function () { return true; });
    }
    function ultimo() { try { return localStorage.getItem(LAST_KEY) || ""; } catch (e) { return ""; } }
    function autoSeNecessario() {
      if (!temIDB) return Promise.resolve(false);
      var last = ultimo();
      if (last && (Date.now() - new Date(last).getTime()) < 20 * 3600 * 1000) return Promise.resolve(false);
      return criar("auto").catch(function () { return false; });
    }
    return { suportado: temIDB, listar: listar, obter: obter, criar: criar, apagar: apagar, ultimo: ultimo, autoSeNecessario: autoSeNecessario };
  })();

  /* ---- Aparência (temas, cores, modo dia/noite) ------------------------- */
  // Aparência: as cores são as da marca e não se trocam; só o modo dia/noite, a barra lateral e a densidade, via
  // atributos em <html>, guardados só neste computador.
  var APARENCIA_DEF = { theme: "light", sidebar: "executive", density: "comfortable" };
  function lerAparencia() {
    return {
      theme: localStorage.getItem("midas_theme") || APARENCIA_DEF.theme,
      sidebar: localStorage.getItem("midas_sidebar") || APARENCIA_DEF.sidebar,
      density: localStorage.getItem("midas_density") || APARENCIA_DEF.density
    };
  }
  function marcarAparencia(a) {
    // O CSS do design system usa .on nos segmentos, não .active.
    var mark = function (sel, attr, val, cls) {
      var els = document.querySelectorAll(sel);
      for (var i = 0; i < els.length; i++) els[i].classList.toggle(cls, els[i].getAttribute(attr) === val);
    };
    mark("#themeSeg [data-theme-set]", "data-theme-set", a.theme, "on");
    mark("#sideSeg [data-side-set]", "data-side-set", a.sidebar, "on");
    mark("#densSeg [data-dens-set]", "data-dens-set", a.density, "on");
  }
  function applyAparencia() {
    var a = lerAparencia();
    var r = document.documentElement;
    r.setAttribute("data-theme", a.theme);
    r.setAttribute("data-sidebar", a.sidebar);
    r.setAttribute("data-density", a.density);
    document.body.classList.toggle("dark", a.theme === "dark"); // compat. styles.css antigo
    var url = U.logoURL(false);
    var imgs = document.querySelectorAll("#app .logo");
    for (var i = 0; i < imgs.length; i++) imgs[i].src = url;
    marcarAparencia(a);
  }
  // Define uma preferência de aparência e persiste (localStorage + settings).
  function setAparencia(chave, valor) {
    var mapL = { theme: "midas_theme", sidebar: "midas_sidebar", density: "midas_density" };
    try { localStorage.setItem(mapL[chave], valor); } catch (e) {}
    // É uma preferência deste computador: não muda o ecrã dos outros utilizadores.
    applyAparencia();
  }
  window.applyAparencia = applyAparencia;

  var ROUTES = {
    dashboard: { title: "Dashboard", render: V.dashboard },
    matricula: { title: "Nova Matrícula", render: V.matricula },
    estudantes: { title: "Estudantes", render: V.estudantes, after: afterEstudantes },
    turmas: { title: "Turmas", render: V.turmas, after: afterTurmas },
    cursos: { title: "Cursos", render: V.cursos, after: afterCursos },
    pagamentos: { title: "Pagamentos", render: V.pagamentos, after: afterPagamentos },
    devedores: { title: "Devedores", render: V.devedores, after: afterDevedores },
    fecho: { title: "Fecho de Caixa", render: V.fecho, after: afterFecho },
    recibos: { title: "Recibos", render: V.recibos, after: afterRecibos },
    midas: { title: "MIDAS 2026", render: V.midas, after: afterMidas },
    crm: { title: "CRM WhatsApp", render: V.crm, after: afterCrm },
    importar: { title: "Importar do Excel", render: function () { return V.importar(); }, after: function () { V.afterImportar(); } },
    financas: { title: "Finanças e Stock", render: function () { return V.financas(); }, after: function () { V.afterFinancas(); } },
    academico: { title: "Académico e Estágios", render: function () { return V.academico(); }, after: function () { V.afterAcademico(); } },
    operacao: { title: "Operação", render: function () { return V.operacao(); }, after: function () { V.afterOperacao(); } },
    relatorios: { title: "Relatórios", render: V.relatorios, after: afterRelatorios },
    config: { title: "Configurações", render: V.config, after: afterConfig }
  };

  var App = {
    current: "dashboard",
    params: {},

    navigate: function (route, params, livre) {
      // Marcas e notas por guardar: pergunta antes de sair, venha a ordem de onde vier.
      if (!livre && V.acadPorGuardar && V.acadPorGuardar()) { var eu = this; C.antesDeSair(function () { eu.navigate(route, params, true); }); return; }
      if (location.hash !== "#" + route) this._pedida = "#" + route;
      this.params = params || {};
      if (location.hash !== "#" + route) {
        // Com parâmetros, renderiza já com eles; o hashchange seguinte renderia
        // 2ª vez SEM params (apagava o detalhe). Marca para o hashchange ignorar.
        if (params) this._skipHash = "#" + route;
        location.hash = "#" + route; // triggers hashchange -> render
        if (params) this.render(route);
      } else {
        this.render(route);
      }
    },

    refresh: function () { this.render(this.current); },

    render: function (route) {
      route = route || "dashboard";
      if (!ROUTES[route]) route = "dashboard";
      var perm = window.MidasPerfil && window.MidasPerfil.rotas(); if (perm && perm.indexOf(route) < 0) route = perm[0];
      this.current = route;
      var view = document.getElementById("view");
      view.innerHTML = '<div class="page view-enter">' + ROUTES[route].render(this.params) + "</div>";
      view.scrollTop = 0; window.scrollTo(0, 0);
      var cb = document.getElementById("crumbHere"); if (cb) cb.textContent = ROUTES[route].title || "";
      // active nav
      var links = document.querySelectorAll(".nav-link");
      for (var i = 0; i < links.length; i++) {
        links[i].classList.toggle("active", links[i].getAttribute("data-route") === route);
      }
      if (ROUTES[route].after) ROUTES[route].after();
      closeNav();
      // reset params after render so they don't leak
      if (route !== "matricula") { this.params = {}; this._convertLeadId = null; }
    },

    closeModal: function () { C.closeModal(); }
  };

  /* ---- After-render wiring per route ------------------------------------ */
  function afterCrm() {
    var tab = V._crmState.tab || "leads";
    if (tab === "leads") {
      V.renderCrmLeads();
      ["crmBusca", "crmFEstado", "crmFCurso", "crmFPeriodo", "crmFResp", "crmFOrigem"].forEach(function (idf) {
        var el = document.getElementById(idf);
        if (!el) return;
        var fn = function () { V.renderCrmLeads(); };
        el.addEventListener(el.tagName === "SELECT" ? "change" : "input", idf === "crmBusca" ? U.debounce(fn, 200) : fn);
      });
      var imp = document.getElementById("crmImpBtn"); if (imp) imp.onclick = V.crmImportar;
      var prev = document.getElementById("crmImpPreview"); if (prev) prev.onclick = V.crmPreviewImport;
      var exp = document.getElementById("crmExpCsv"); if (exp) exp.onclick = V.exportarLeadsCSV;
    } else if (tab === "mensagens") {
      V.renderCrmMensagens();
    }
  }
  function afterEstudantes() {
    var reset = function () { V._estState.pagina = 1; V.renderEstudantesTable(); };
    reset();
    document.getElementById("estSearch").addEventListener("input", U.debounce(reset, 200));
    document.getElementById("estFiltroCurso").addEventListener("change", reset);
    document.getElementById("estFiltroEstado").addEventListener("change", reset);
    document.getElementById("expEstCsv").onclick = exportEstudantesCSV;
    document.getElementById("expEstPdf").onclick = function () {
      var r = V.buildReport("matriculas", "", "");
      openReportPrint(r);
    };
  }

  function afterTurmas() {
    if (App.params && App.params.turma) {
      V.renderTurmaEstudantes();
      ["tuEstSearch", "tuEstEstado", "tuEstFin"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.addEventListener(el.tagName === "INPUT" ? "input" : "change", U.debounce(V.renderTurmaEstudantes, 150));
      });
      var cf = document.getElementById("tuConferir"); if (cf) cf.onclick = function () { V.conferirListaTurma(); };
      var cs = document.getElementById("tuCsv"); if (cs) cs.onclick = exportTurmaCSV;
      var pd = document.getElementById("tuPdf"); if (pd) pd.onclick = printTurma;
    } else {
      V.renderTurmasLista();
      V.wireBuscaInteligente("tuBusca", function (e) { V.fichaEstudante(e.id); });
      ["tuSearch", "tuCurso", "tuPeriodo"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.addEventListener(el.tagName === "INPUT" ? "input" : "change", U.debounce(V.renderTurmasLista, 150));
      });
    }
  }
  function exportTurmaCSV() {
    var t = D.turmaById(V._turmaAtual); if (!t) return;
    var vp = !window.MidasPerfil || window.MidasPerfil.vePagamentos();
    var rows = V._turmaEstudantesFiltrados().map(function (e) {
      var up = D.ultimoPagamentoDe(e.id);
      return [e.nome, e.matricula || "", e.contacto || "", e.curso || "", e.periodo || "", e.estado || ""]
        .concat(vp ? [U.num(D.totalPagoEstudante(e.id)), U.num(D.saldoDevedor(e)), up ? U.ymd(up.data) : ""] : []);
    });
    U.exportCSV("turma_" + (t.curso + "_" + t.periodo).replace(/\s+/g, "-") + ".csv",
      ["Nome", "Matrícula", "Contacto", "Curso", "Período", "Estado"].concat(vp ? ["Total pago", "Em dívida", "Último pagamento"] : []), rows);
  }
  function printTurma() {
    var t = D.turmaById(V._turmaAtual); if (!t) return;
    C.imprimirHTML(C.turmaHTML(t, V._turmaEstudantesFiltrados()), "turmaDoc", "Turma " + t.curso);
  }

  function afterCursos() {
    V.renderCursosTable();
    if (document.getElementById("novoCurso")) document.getElementById("novoCurso").onclick = function () { V.editarCurso(null); };
    document.getElementById("cursoSearch").addEventListener("input", U.debounce(V.renderCursosTable, 150));
    document.getElementById("cursoFiltroTipo").addEventListener("change", V.renderCursosTable);
    document.getElementById("cursoFiltroEstado").addEventListener("change", V.renderCursosTable);
    document.getElementById("expCursoCsv").onclick = exportCursosCSV;
  }

  function afterPagamentos() {
    V._pagState.pagina = 1;
    V.renderPagamentos();
    document.getElementById("novoPag").onclick = function () { V.novoPagamento(null); };
    var resetPag = function () { V._pagState.pagina = 1; V.renderPagamentos(); };
    ["pagSearch", "pagFiltroCurso", "pagFiltroEmol", "pagFiltroUnidade", "pagDe", "pagAte"].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener(el.tagName === "INPUT" && el.type !== "date" ? "input" : "change",
        U.debounce(resetPag, 150));
    });
    document.getElementById("expPagCsv").onclick = exportPagamentosCSV;
    document.getElementById("expPagPdf").onclick = function () {
      var r = V.buildReport("pagamentos", document.getElementById("pagDe").value, document.getElementById("pagAte").value);
      openReportPrint(r);
    };
  }

  function afterFecho() {
    var hoje = U.hoje();
    var unidadeFecho = function () { return document.getElementById("fcUnidade").value || "Todas"; };
    var falta = D.caixaPorFechar(window.MidasPerfil ? window.MidasPerfil.unidade() : "");
    if (falta && falta.unidade) document.getElementById("fcUnidade").value = falta.unidade;
    var calc = function () {
      var data = document.getElementById("fcData").value || hoje;
      var func = document.getElementById("fcFunc").value || "";
      V.renderFechoResumo(data, func, unidadeFecho());
    };
    document.getElementById("fcData").value = falta ? falta.dia : hoje;
    document.getElementById("fcData").addEventListener("change", calc);
    document.getElementById("fcFunc").addEventListener("change", calc);
    document.getElementById("fcUnidade").addEventListener("change", calc);
    calc();
    V.renderFechosGuardados();

    if (document.getElementById("fcGuardar")) document.getElementById("fcGuardar").onclick = function () {
      var perfil = D.auth().perfil;
      if (window.MidasUsers && perfil !== "admin" && perfil !== "directora") {
        C.toast("Apenas o Administrador/Diretora pode fechar o caixa.", "err"); return;
      }
      // O pedido fica com o que está no ecrã no momento do clique: a espera pela base pode levar segundos.
      var pedido = { data: document.getElementById("fcData").value || hoje, func: document.getElementById("fcFunc").value || "", un: unidadeFecho(), obs: document.getElementById("fcObs").value || "" };
      if (App._aFechar) { C.toast("Ainda está a fechar " + App._aFechar + ". Espere pela resposta.", "err"); return; }
      App._aFechar = "o caixa de " + U.dataPT(pedido.data) + " (" + pedido.un + ")";
      var btn = this, texto = btn.textContent, campos = [btn].concat(["fcData", "fcFunc", "fcUnidade", "fcObs"].map(function (i) { return document.getElementById(i); }));
      var parar = function (sim) { campos.forEach(function (c) { c.disabled = sim; }); btn.textContent = sim ? "A fechar…" : texto; };
      parar(true);
      // Traz os pagamentos mais recentes do servidor ANTES de fechar, para o
      // fecho não omitir recibos registados por outra secretária.
      var pronto = (window.MidasSync && window.MidasSync.rehidratar) ? window.MidasSync.rehidratar(false, true) : Promise.resolve();
      pronto.then(function () { return gravarFecho(pedido); })
        .catch(function (e) { C.toast("O fecho não foi gravado: " + (e && e.message ? e.message : e), "err"); })
        .then(function () { App._aFechar = ""; parar(false); });
    };
    // Mudar de página durante a espera não muda nem perde o pedido: fecha-se o que foi pedido, e o aviso diz o dia e a unidade.
    function gravarFecho(pedido) {
      var data = pedido.data, func = pedido.func, un = pedido.un;
      var resumo = V._resumoCaixa(data, func, un);
      if (!resumo.recibos.length) { C.toast("Não há recibos para esta data, unidade e funcionário.", "err"); return; }
      var repetido = func ? "" : D.erroFecho(data, un);
      if (repetido) { C.toast(repetido, "err"); return; }
      // Sequência: confirmação → recibo → fecho. Não se fecha um dia com talões por confirmar.
      var porConf = resumo.recibos.filter(function (p) { return p.confirmado === false && !p.anulado; });
      if (porConf.length) { C.toast("Há " + porConf.length + " pagamento(s) deste dia por confirmar. A Direcção tem de confirmar ou anular antes do fecho.", "err"); return; }
      var a = D.auth();
      var fecho = {
        data: data, unidade: un, funcionario: func || "Todos",
        totais: resumo.totais, porEmol: resumo.porEmol, porFunc: resumo.porFunc,
        totalGeral: resumo.totalGeral, numRecibos: resumo.recibos.length,
        recibos: resumo.recibos.map(function (p) { return { recibo: D.numeroDoc(p), estudante: p.estudanteNome, valor: p.valorPago, forma: p.formaPagamento, funcionario: p.funcionario }; }),
        observacoes: pedido.obs,
        estado: "fechado", fechadoPor: a.nome || a.user, fechadoEm: U.agoraISO()
      };
      return (func ? Promise.resolve("") : D.alocarNumero("caixa")).then(function (n) {
        if (n) fecho.numero = n;
        return D.gravarFecho ? D.gravarFecho(fecho) : D.saveFecho(fecho);
      }).then(function () {
        C.toast("Fecho de caixa " + (fecho.numero ? fecho.numero + " " : "") + "guardado: " + U.dataPT(data) + " (" + un + ").", "ok"); V.renderFechosGuardados();
      }).catch(function (e) { C.toast(e.message, "err"); V.renderFechosGuardados(); });
    };
    // Constrói o documento de fecho a partir dos campos atuais.
    var construirFecho = function () {
      var data = document.getElementById("fcData").value || hoje;
      var func = document.getElementById("fcFunc").value || "", un = unidadeFecho();
      var resumo = V._resumoCaixa(data, func, un);
      return { data: data, html: C.fechoHTML({
        data: data, unidade: un, funcionario: func || "Todos", totais: resumo.totais,
        porEmol: resumo.porEmol, porFunc: resumo.porFunc,
        totalGeral: resumo.totalGeral, numRecibos: resumo.recibos.length,
        recibos: resumo.recibos.map(function (p) { return { recibo: D.numeroDoc(p), estudante: p.estudanteNome, valor: p.valorPago, forma: p.formaPagamento, funcionario: p.funcionario }; }),
        observacoes: document.getElementById("fcObs").value || ""
      }) };
    };
    document.getElementById("fcImprimir").onclick = function () {
      var f = construirFecho();
      C.imprimirHTML(f.html, "fechoDoc", "Fecho de Caixa " + f.data);
    };
    document.getElementById("fcPdf").onclick = function () {
      var b = this; b.disabled = true; var t = b.textContent; b.textContent = "A gerar…";
      var f = construirFecho();
      C.toast("A gerar o PDF do fecho…", "ok");
      C.baixarPDFHTML(f.html, "fechoDoc", "Fecho de Caixa " + f.data).then(function () { b.disabled = false; b.textContent = t; });
    };
  }

  function afterDevedores() {
    V.renderDevedores();
    document.getElementById("devSearch").addEventListener("input", U.debounce(V.renderDevedores, 200));
    document.getElementById("devCurso").addEventListener("change", V.renderDevedores);
    document.getElementById("devVencidas").addEventListener("change", V.renderDevedores);
    document.getElementById("devCsv").onclick = function () {
      var list = V._devedoresFiltrados();
      if (!list.length) { C.toast("Sem devedores para exportar.", "err"); return; }
      U.exportCSV("devedores-" + U.hoje() + ".csv",
        ["Matrícula", "Nome", "Curso", "Contacto", "Dívida vencida (Kz)", "Prestações futuras (Kz)", "Saldo contratual (Kz)", "Último lembrete"],
        list.map(function (x) {
          return [x.e.matricula || "", x.e.nome || "", x.e.curso || "", x.e.contacto || "",
            U.num(x.cob.vencido), U.num(x.cob.futuro), U.num(x.divida), x.e.ultimoLembrete ? U.ymd(x.e.ultimoLembrete) : ""];
        }));
    };
  }

  function afterRecibos() {
    V._recState.pagina = 1;
    V.renderRecibos();
    // Emitir recibo = mesmo fluxo do Registar Pagamento (modal único)
    document.getElementById("recNovo").onclick = function () { V.novoPagamento(null); };
    // Pesquisa / reimpressão
    var resetRec = function () { V._recState.pagina = 1; V.renderRecibos(); };
    ["recSearch", "recDe", "recAte"].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener(el.type === "date" ? "change" : "input", U.debounce(resetRec, 150));
    });
  }

  function afterRelatorios() {
    App._lastReport = null;
    document.getElementById("relGerar").onclick = gerarRelatorio;
    document.getElementById("relPrint").onclick = function () {
      if (!document.getElementById("reportDoc")) { C.toast("Gere um relatório primeiro.", "err"); return; }
      U.printElement("reportDoc", document.getElementById("relTitulo").textContent);
    };
    // Ficheiros verdadeiros, com as mesmas linhas e o mesmo total do relatório no ecrã.
    [["relPdf", "pdf"], ["relDocx", "docx"], ["relXlsx", "xlsx"]].forEach(function (x) {
      document.getElementById(x[0]).onclick = function () {
        if (!App._lastReport) { C.toast("Gere um relatório primeiro.", "err"); return; }
        try { window.MidasDescarregar.ficheiro(x[1], window.MidasDescarregar.docDe(App._lastReport)); }
        catch (e) { C.toast("Não foi possível criar o ficheiro: " + e.message, "err"); }
      };
    });
    document.getElementById("relCsv").onclick = function () {
      if (!App._lastReport) { C.toast("Gere um relatório primeiro.", "err"); return; }
      var r = App._lastReport;
      U.exportCSV(slug(r.titulo) + ".csv", r.headers, r.rows.map(stripHtmlRow));
    };
  }
  function gerarRelatorio() {
    var tipo = document.getElementById("relTipo").value;
    var de = document.getElementById("relDe").value, ate = document.getElementById("relAte").value;
    var r = V.buildReport(tipo, de, ate);
    App._lastReport = r;
    document.getElementById("relTitulo").textContent = r.titulo;
    document.getElementById("relOut").innerHTML = C.reportSheet(r.titulo, r.sub, r.headers, r.rows, r.totals);
  }

  function afterMidas() {
    var tabs = document.getElementById("midasTabs");
    var content = document.getElementById("midasContent");
    function show(tab) {
      var t = tabs.querySelectorAll(".tab");
      for (var i = 0; i < t.length; i++) t[i].classList.toggle("active", t[i].getAttribute("data-tab") === tab);
      if (tab === "aptidao") { content.innerHTML = V.aptidaoTab(); wireAptidao(); }
      else { content.innerHTML = V.estagiosTab(); wireEstagios(); }
    }
    tabs.addEventListener("click", function (e) { var tab = e.target.getAttribute("data-tab"); if (tab) show(tab); });
    show("estagios");
  }
  function wireEstagios() {
    V.renderEstagios();
    document.getElementById("estagioNovo").onclick = function () { if (V.acadAbrirTab) V.acadAbrirTab("estagios"); App.navigate("academico"); };
    ["estagioSearch", "estagioFiltroCurso", "estagioFiltroTipo", "estagioFiltroEstado"].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener(el.tagName === "INPUT" ? "input" : "change", U.debounce(V.renderEstagios, 150));
    });
    document.getElementById("estagioCsv").onclick = function () {
      var rows = V._estagiosFiltrados().map(function (e) {
        return [e.estudanteNome, e.matricula || "", e.curso || "", e.tipo || "", e.estado || "",
          e.local || "", e.supervisor || "", U.ymd(e.dataInicio), U.ymd(e.dataFim), V._duracaoEstagio(e), e.cargaHoraria || ""];
      });
      U.exportCSV("estagios.csv",
        ["Estudante", "Matrícula", "Curso", "Tipo", "Estado", "Local", "Supervisor", "Início", "Término", "Duração", "Carga horária"], rows);
    };
    document.getElementById("estagioPdf").onclick = function () {
      C.imprimirHTML(V._mapaEstagiosHTML(V._estagiosFiltrados()), "mapaEstagiosDoc", "Mapa de Estágios");
    };
  }

  function wireAptidao() {
    V.renderAptidao();
    var cfg = document.getElementById("aptConfig");
    if (cfg) cfg.onclick = function () { V.configurarAptidao(); };
    ["aptSearch", "aptCurso", "aptEstado"].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener(el.tagName === "INPUT" ? "input" : "change", U.debounce(V.renderAptidao, 150));
    });
  }

  function afterConfig() {
    var tabs = document.getElementById("cfgTabs");
    var content = document.getElementById("cfgContent");
    function show(tab) {
      var t = tabs.querySelectorAll(".tab");
      for (var i = 0; i < t.length; i++) t[i].classList.toggle("active", t[i].getAttribute("data-tab") === tab);
      if (tab === "inst") { content.innerHTML = V.cfgInst(); wireInst(); }
      else if (tab === "aparencia") { content.innerHTML = V.cfgAparencia(); wireAparencia(); }
      else if (tab === "emolumentos") { content.innerHTML = V.cfgEmolumentos(); wireEmolumentos(); }
      else if (tab === "listas") { content.innerHTML = V.cfgListas(); }
      else if (tab === "conta") { content.innerHTML = V.cfgConta(); wireConta(); }
      else if (tab === "utilizadores") { content.innerHTML = V.cfgUtilizadores(); wireUtilizadores(); }
      else if (tab === "auditoria") { content.innerHTML = V.cfgAuditoria(); wireAuditoria(); }
      else { content.innerHTML = V.cfgDados(); wireDados(); }
    }
    tabs.addEventListener("click", function (e) {
      var tab = e.target.getAttribute("data-tab");
      if (tab) C.antesDeSair(function () { show(tab); });
    });
    show(App.params && App.params.tab ? App.params.tab : "inst");
  }
  function wireInst() {
    var pendingLogo = null;
    var fileEl = document.getElementById("logoFile");
    if (fileEl) fileEl.onchange = function (e) {
      var file = e.target.files[0]; if (!file) return;
      if (file.size > 600000) { C.toast("Imagem muito grande (máx. ~600 KB).", "err"); return; }
      var reader = new FileReader();
      reader.onload = function () { pendingLogo = reader.result; document.getElementById("logoPrev").src = reader.result; };
      reader.readAsDataURL(file);
    };
    document.getElementById("logoRemover").onclick = function () {
      pendingLogo = ""; document.getElementById("logoPrev").src = U.assetURL("assets/logo.png");
      C.toast("Logótipo será removido ao guardar.", "ok");
    };
    document.getElementById("formInst").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var fd = new FormData(ev.target);
      var s = D.db().settings;
      ["instituicao", "razaoSocial", "sistema", "slogan", "anoLetivo", "anoLectivo", "nif", "telefone", "whatsapp",
        "email", "website", "endereco", "secretaria", "diretora", "directorGeral", "moeda"].forEach(function (k) { s[k] = fd.get(k); });
      s.casasDecimais = parseInt(fd.get("casasDecimais"), 10);
      if (pendingLogo !== null) s.logoPrincipal = pendingLogo;
      D.save();
      applyAparencia();
      C.toast("Configurações guardadas.", "ok");
    });
  }
  function wireAparencia() {
    document.getElementById("apModo").onclick = function () {
      setAparencia("theme", lerAparencia().theme === "dark" ? "light" : "dark");
      this.textContent = "Modo: " + (lerAparencia().theme === "dark" ? "Noite" : "Dia");
    };
  }
  function wireEmolumentos() {
    V.renderEmolumentos();
    document.getElementById("emNovo").onclick = function () { V.editarEmolumento(null); };
    ["emSearch", "emFiltroCat", "emFiltroEstado"].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener(el.tagName === "INPUT" ? "input" : "change", U.debounce(V.renderEmolumentos, 120));
    });
  }
  function wireConta() {
    var sair = document.getElementById("contaSair");
    if (sair) sair.onclick = function () {
      C.confirm("Terminar a sessão?" + (C.porGuardar() ? " " + C.porGuardar().texto + " Se terminar agora, perde-se." : "") +
        (D.reposicao && D.reposicao() && D.reposicao().estado === "corre" ? " A reposição da cópia ainda não acabou: fica a meio e continua-se na próxima entrada da Direcção, neste computador." : ""), function () {
        window.MidasPerfil.sair();
      }, { yes: "Terminar sessão" });
    };
    document.getElementById("formConta").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var fd = new FormData(ev.target);
      var nome = (fd.get("nome") || "").trim();
      D.definirCredenciais(null, nome, null);
      D.save();
      var chip = document.getElementById("userChip");
      var a = D.auth();
      if (chip) chip.textContent = "" + (a.nome || a.user);
      C.toast("Conta actualizada.", "ok");
    });
  }
  function wireUtilizadores() {
    if (!window.MidasUsers) return;
    var MU = window.MidasUsers;
    function load() {
      var host = document.getElementById("usersTable");
      if (host) host.innerHTML = '<p class="help">A carregar…</p>';
      MU.list().then(function (r) { V.renderUtilizadores((r && r.users) || []); })
        .catch(function (e) {
          C.toast(e.message, "err");
          var h = document.getElementById("usersTable");
          if (h) h.innerHTML = C.empty("", "Erro ao carregar: " + U.esc(e.message));
        });
    }
    load();
    document.getElementById("userReload").onclick = load;

    document.getElementById("formNovoUser").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var fd = new FormData(ev.target);
      var erroS = U.erroSenha(fd.get("password"));
      if (erroS) { C.toast(erroS, "err"); return; }
      var btn = ev.target.querySelector("button[type=submit]");
      btn.disabled = true; btn.textContent = "A criar…";
      MU.create((fd.get("nome") || "").trim(), (fd.get("login") || "").trim(), fd.get("password"), fd.get("perfil"))
        .then(function () { C.toast("Utilizador criado.", "ok"); ev.target.reset(); load(); })
        .catch(function (e) { C.toast(e.message, "err"); })
        .then(function () { btn.disabled = false; btn.textContent = "Criar utilizador"; });
    });

    var host = document.getElementById("usersTable");
    host.addEventListener("change", function (e) {
      if (e.target.classList && e.target.classList.contains("userUnidade") && window.MidasUsers.setUnidade) {
        window.MidasUsers.setUnidade(e.target.getAttribute("data-id"), e.target.value)
          .then(function () { C.toast("Unidade atualizada.", "ok"); }).catch(function (x) { C.toast(x.message, "err"); });
        return;
      }
      if (e.target.classList && e.target.classList.contains("userRole")) {
        var id = e.target.getAttribute("data-id");
        MU.setRole(id, e.target.value)
          .then(function () { C.toast("Perfil atualizado.", "ok"); })
          .catch(function (err) { C.toast(err.message, "err"); load(); });
      }
    });
    host.addEventListener("click", function (e) {
      var t = e.target;
      var idPass = t.getAttribute && t.getAttribute("data-user-pass");
      if (idPass) {
        var np = window.prompt("Nova senha para este utilizador (8 ou mais caracteres, com letras e números):");
        if (np === null) return;
        if (U.erroSenha(np)) { C.toast(U.erroSenha(np), "err"); return; }
        MU.setPassword(idPass, np).then(function () { C.toast("Senha redefinida.", "ok"); })
          .catch(function (err) { C.toast(err.message, "err"); });
        return;
      }
      var idTog = t.getAttribute && t.getAttribute("data-user-toggle");
      if (idTog) {
        var ativo = t.getAttribute("data-ativo") === "1";
        MU.setActive(idTog, !ativo).then(function () { C.toast("Acesso atualizado.", "ok"); load(); })
          .catch(function (err) { C.toast(err.message, "err"); });
        return;
      }
      var idDel = t.getAttribute && t.getAttribute("data-user-del");
      if (idDel) {
        C.confirm("Eliminar este utilizador? Esta ação não pode ser anulada.", function () {
          MU.remove(idDel).then(function () { C.toast("Utilizador eliminado.", "ok"); load(); })
            .catch(function (err) { C.toast(err.message, "err"); });
        }, { danger: true, yes: "Eliminar" });
      }
    });
  }

  function wireAuditoria() {
    if (!window.MidasAudit) return;
    function load() {
      var host = document.getElementById("audTable");
      if (host) host.innerHTML = '<p class="help">A carregar…</p>';
      window.MidasAudit.list({
        tabela: document.getElementById("audTabela").value,
        accao: document.getElementById("audAccao").value
      }).then(function (rows) { V.renderAuditoria(rows); })
        .catch(function (e) { var h = document.getElementById("audTable"); if (h) h.innerHTML = C.empty("", "Erro: " + U.esc(e.message)); });
    }
    load();
    document.getElementById("audReload").onclick = load;
    document.getElementById("audTabela").addEventListener("change", load);
    document.getElementById("audAccao").addEventListener("change", load);
  }

  function wireDados() {
    document.getElementById("bkExport").onclick = function () {
      U.downloadText("backup-midas-" + U.hoje() + ".json", D.export());
      C.toast("Backup exportado.", "ok");
    };
    document.getElementById("bkImportBtn").onclick = function () { document.getElementById("bkImportFile").click(); };
    document.getElementById("bkImportFile").onchange = function (e) {
      var file = e.target.files[0]; if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        C.confirm("Importar este backup? Os dados do ficheiro são MESCLADOS com o servidor (adiciona/atualiza; não apaga).", function () {
          V.reporCopia(reader.result, file.name);
        }, { danger: true, yes: "Importar e mesclar", requireText: "IMPORTAR" });
      };
      reader.readAsText(file);
    };
    document.getElementById("bkCatalogo").onclick = function () {
      C.confirm("Repor o catálogo de cursos oficial? Acrescenta os cursos oficiais que faltam. Os cursos que já existem ficam como estão.", function () {
        D.reporCatalogo(); C.toast("Catálogo de cursos atualizado.", "ok"); App.refresh();
      }, { yes: "Repor catálogo" });
    };
    document.getElementById("bkReset").onclick = function () {
      var nota = window.MidasSync
        ? "Limpa apenas a cópia LOCAL deste dispositivo. Os dados no servidor NÃO são apagados (voltam a aparecer)."
        : "Apaga todos os estudantes, pagamentos e cursos deste dispositivo.";
      C.confirm("Repor dados de fábrica? " + nota, function () {
        D.reset(); C.toast("Cache local reposta.", "ok");
        // Em modo Supabase, recarrega do servidor para os dados reaparecerem.
        if (window.MidasSync && window.MidasSync.rehidratar) window.MidasSync.rehidratar(true, true).then(function () { App.navigate("dashboard"); });
        else App.navigate("dashboard");
      }, { danger: true, yes: "Repor cache local" });
    };
    // Backups automáticos (IndexedDB)
    if (window.MidasBackup && window.MidasBackup.suportado) {
      V.renderBackups();
      var ba = document.getElementById("bkAuto");
      if (ba) ba.onclick = function () {
        ba.disabled = true;
        window.MidasBackup.criar("manual").then(function () { ba.disabled = false; C.toast("Backup criado neste dispositivo.", "ok"); V.renderBackups(); })
          .catch(function () { ba.disabled = false; C.toast("Não foi possível criar o backup.", "err"); });
      };
    }
    // Falhas de sincronização (só aparecem quando existem)
    if (window.MidasSync && window.MidasSync.nFalhas && window.MidasSync.nFalhas()) {
      V.renderFalhasSync();
      var fr = document.getElementById("falhasRetry");
      if (fr) fr.onclick = function () {
        C.toast("A reenviar para o servidor…", "ok");
        window.MidasSync.reprocessarFalhas().then(function () { App.refresh(); });
      };
      var fc = document.getElementById("falhasClear");
      if (fc) fc.onclick = function () {
        C.confirm("Descartar a lista de falhas? As alterações rejeitadas saem desta lista. Os dados já guardados não são afetados.", function () {
          window.MidasSync.descartarFalhas(); C.toast("Falhas descartadas.", "ok"); App.refresh();
        }, { danger: true, yes: "Descartar" });
      };
    }
    V.renderLixo();
    document.getElementById("lixoEsvaziar").onclick = function () {
      C.confirm("Esvaziar a reciclagem? Os registos eliminados não poderão ser recuperados.", function () {
        D.esvaziarLixo(); C.toast("Reciclagem esvaziada.", "ok"); V.renderLixo();
      }, { danger: true, yes: "Esvaziar", requireText: "APAGAR" });
    };
  }

  /* ---- Matrícula form ---------------------------------------------------- */
  function wireMatriculaForm() {
    var form = document.getElementById("formMatricula");
    if (!form) return;
    if (form.dataset.wired) return;   // evita ligar 2x (provocava matrícula duplicada)
    form.dataset.wired = "1";

    function setVal(name, v) { var el = form.elements[name]; if (el && !el.value) el.value = v == null ? "" : v; }
    function setIfEmpty(name, v) { var el = form.elements[name]; if (el && (!el.value || el.value === "0")) el.value = v == null ? "" : v; }

    // auto-fill on course select
    var selCurso = document.getElementById("selCurso");
    selCurso.addEventListener("change", function () {
      var c = D.cursoByNome(selCurso.value);
      if (!c) return;
      setIfEmpty("tipoCurso", c.tipo);
      setIfEmpty("duracao", c.duracao);
      setVal("periodo", c.periodo);
      setVal("regime", c.regime);
      setVal("unidade", c.unidade);
      setIfEmpty("valorInscricao", c.valorInscricao);
      setIfEmpty("valorMatricula", c.valorMatricula);
    });

    // auto-fill value when selecting the emolumento (if configured)
    var matEmol = document.getElementById("matEmol");
    if (matEmol) matEmol.addEventListener("change", function () {
      var v = D.emolumentoValor(this.value);
      if (v > 0 && form.elements["valorPago"]) form.elements["valorPago"].value = v;
    });

    // Rascunho: uma actualização da página não deita fora o que já foi escrito.
    var RASC = "midas_rascunho_matricula";
    if (!form.elements["id"]) {
      try {
        var r0 = JSON.parse(sessionStorage.getItem(RASC) || "null");
        if (r0) { Object.keys(r0).forEach(function (k) { var el = form.elements[k]; if (el && k !== "matricula" && el.type !== "checkbox") el.value = r0[k]; }); }
      } catch (e) {}
      form.addEventListener("input", function () {
        var o = {}; new FormData(form).forEach(function (v, k) { o[k] = v; });
        try { sessionStorage.setItem(RASC, JSON.stringify(o)); } catch (e) {}
      });
    }
    function limparRascunho() { try { sessionStorage.removeItem(RASC); } catch (e) {} }

    // Dados obrigatórios (5.ª ronda de decisões) e valores plausíveis.
    function validarFicha(fd, editing) {
      var v = function (k) { return String(fd.get(k) || "").trim(); };
      if (v("nome").length > 120 || v("nome").split(/\s+/).length < 2) return "Escreva o nome completo (até 120 letras).";
      if (!/^(\+?244)?9\d{8}$/.test(v("contacto").replace(/[\s-]/g, ""))) return "O contacto tem de ter 9 dígitos e começar por 9.";
      if (v("desconto") && U.numInput(v("desconto")) < 0) return "O desconto não pode ser negativo.";
      if (!v("dataMatricula") || v("dataMatricula") > U.hoje()) return "A data da matrícula não pode ficar vazia nem estar no futuro.";
      var ficha = editing ? D.estudanteById(v("id")) || {} : {};
      // Uma ficha antiga só volta a ser validada quando o documento muda.
      if (!editing || D.normDocumento(v("bi")) !== D.normDocumento(ficha.bi) || (v("documentoTipo") || "BI") !== (ficha.documentoTipo || "BI")) {
        var erroD = editing && !v("bi") && !ficha.bi ? "" : D.erroDocumento(v("bi"), v("documentoTipo"), editing ? ficha.id : "");
        if (erroD) return erroD;
      }
      if (editing) return "";
      if (!v("unidade")) return "Escolha a unidade.";
      var n = v("dataNascimento"); if (!n) return "Indique a data de nascimento.";
      var idade = (Date.now() - new Date(n + "T00:00:00").getTime()) / 31557600000;
      if (!(idade >= 12 && idade <= 90)) return "Confirme a data de nascimento.";
      return "";
    }

    function gerarMatricula() {
      var fd = new FormData(form);
      var nome = (fd.get("nome") || "").trim();
      var contacto = (fd.get("contacto") || "").trim();
      var curso = (fd.get("curso") || "").trim();
      if (!nome || !contacto || !curso) {
        C.toast("Nome, contacto e curso são obrigatórios.", "err"); return;
      }
      var editing = !!fd.get("id");
      var erroF = validarFicha(fd, editing);
      if (erroF) { C.toast(erroF, "err"); return; }
      var cursoE = D.cursoByNome(curso), anterior = editing ? D.estudanteById(fd.get("id")) || {} : {};
      if (!cursoE && curso !== anterior.curso) { C.toast("Escolha um curso do catálogo.", "err"); return; }
      // Desconto e valores da ficha: só a Direcção os muda. Os outros perfis ficam com os do curso.
      var dir = !window.MidasPerfil || window.MidasPerfil.direccao();
      var valores = dir ? { desconto: U.numInput(fd.get("desconto")), valorInscricao: U.numInput(fd.get("valorInscricao")), valorMatricula: U.numInput(fd.get("valorMatricula")) }
        : editing ? { desconto: anterior.desconto, valorInscricao: anterior.valorInscricao, valorMatricula: anterior.valorMatricula }
        : { desconto: 0, valorInscricao: Number((cursoE || {}).valorInscricao) || 0, valorMatricula: Number((cursoE || {}).valorMatricula) || 0 };
      if (cursoE && D.totalCurso && D.totalCurso(cursoE) > 0 && valores.desconto > D.totalCurso(cursoE)) { C.toast("O desconto passa do valor do curso (" + U.moeda(D.totalCurso(cursoE)) + ").", "err"); return; }
      // O pagamento confere-se antes de gravar a ficha: se o valor estiver errado, nada fica a meio.
      if (!editing && U.numInput(fd.get("valorPago")) > 0 && !fd.get("formaPagamento")) { C.toast("Indique a forma de pagamento. Nada foi gravado.", "err"); return; }
      if (!editing && U.numInput(fd.get("valorPago")) > 0 && D.erroValorArtigo) {
        var emoP = D.emolumentoById(fd.get("emolumentoId")) || { nome: "Inscrição", categoria: "Inscrição" };
        var erroV = D.erroValorArtigo({ curso: curso, unidade: fd.get("unidade"), dataMatricula: fd.get("dataMatricula") }, [{ emolumentoId: emoP.id, emolumento: emoP.nome, categoria: emoP.categoria, valorPago: U.numInput(fd.get("valorPago")) }]);
        if (erroV) { C.toast(erroV + " Nada foi gravado.", "err"); return; }
        // Inscrição abaixo do preço: quem recebe confirma o que fica a faltar.
        var parteM = D.faltaNoArtigo({ curso: curso, unidade: fd.get("unidade"), dataMatricula: fd.get("dataMatricula") }, [{ emolumento: emoP.nome, categoria: emoP.categoria, valorPago: U.numInput(fd.get("valorPago")) }]);
        var btnP = document.getElementById("matGerar");
        if (parteM && btnP && btnP.dataset.parteOk !== parteM) {
          btnP.dataset.parteOk = parteM; btnP.textContent = "Confirmar pagamento em partes";
          C.toast(parteM + " Se for um pagamento em partes, carregue outra vez. Nada foi gravado.", "err"); return;
        }
      }
      if (!editing && U.numInput(fd.get("valorPago")) > 0 && D.diaFechadoPara(U.agoraISO(), fd.get("unidade") || "")) {
        C.toast("O caixa de hoje já está fechado: não é possível receber esta inscrição. Nada foi gravado.", "err"); return;
      }
      if (!editing && V.caixaBloqueadoModal(fd.get("unidade"))) return;   // exige fecho do caixa do dia anterior
      var btn = document.getElementById("matGerar");
      var restoreBtn = function () {
        if (btn) { btn.disabled = false; btn.textContent = editing ? "Guardar alterações" : "Gerar matrícula"; }
      };
      // Antes de criar uma nova matrícula, avisa se houver estudante parecido.
      if (!editing) {
        var semelhantes = D.estudantesSemelhantes(nome, contacto, fd.get("bi"));
        if (semelhantes.length) {
          V.confirmaDuplicado(semelhantes,
            function (esc) { App.navigate("matricula", { id: esc.id }); }, // editar o existente
            prosseguir);                                                    // criar novo
          return;
        }
      }
      prosseguir();

      function prosseguir() {
      if (btn) { btn.disabled = true; btn.textContent = editing ? "A guardar…" : "A gerar…"; }
      // Nº de matrícula: edição mantém; nova matrícula aloca de forma atómica.
      var numeroP = editing ? Promise.resolve({ matricula: fd.get("matricula"), numMatricula: (D.estudanteById(fd.get("id")) || {}).numMatricula }) : D.alocarInscricao();
      numeroP.then(function (numeroMat) {
        var est = {
          id: fd.get("id") || undefined,
          matricula: numeroMat.matricula, numMatricula: numeroMat.numMatricula || undefined,
          nome: nome, bi: D.normDocumento(fd.get("bi")), documentoTipo: fd.get("documentoTipo") || "BI", dataNascimento: fd.get("dataNascimento"),
          contacto: contacto, whatsapp: fd.get("whatsapp"), morada: fd.get("morada"),
          encarregado: fd.get("encarregado"), encarregadoContacto: fd.get("encarregadoContacto"),
          curso: curso, unidade: fd.get("unidade"), periodo: fd.get("periodo"),
          tipoCurso: fd.get("tipoCurso"), duracao: fd.get("duracao"), regime: fd.get("regime"),
          dataMatricula: fd.get("dataMatricula") || U.hoje(),
          valorInscricao: valores.valorInscricao, valorMatricula: valores.valorMatricula,
          valorPago: U.numInput(fd.get("valorPago")),
          formaPagamento: fd.get("formaPagamento"),
          emolumentoId: fd.get("emolumentoId"),
          funcionario: fd.get("funcionario"),
          estado: fd.get("estado") || "ativo",
          desconto: valores.desconto,
          observacoes: fd.get("observacoes")
        };
        if (editing) est = Object.assign({}, anterior, est); // turma, módulo e o resto da ficha não passam por este formulário
        return Promise.resolve(editing ? D.saveEstudante(est) : D.gravarNovoEstudante(est)).then(function (g) { est = g || est; seguir(est); });
      }).catch(function (e) {
        C.toast("Erro ao gravar a matrícula: " + (e && e.message ? e.message : e), "err");
        restoreBtn();
      });
      function seguir(est) {

        // Conversão de lead → matrícula: liga e marca o lead como Matriculado.
        if (!editing && App._convertLeadId) {
          var lid = App._convertLeadId; App._convertLeadId = null;
          var lead = D.leadById(lid);
          if (lead) {
            lead.matriculaId = est.id;
            D.mudarEstadoLead(lid, "Matriculado", {
              funcionario: est.funcionario || "",
              observacao: "Convertido em matrícula " + est.matricula
            });
          }
        }

        var valorPago = est.valorPago;
        var gerar = true; // dinheiro recebido tem sempre recibo
        if (!editing) limparRascunho();
        var msg = editing ? "Alterações guardadas." : (est.numMatricula ? "Matrícula " + est.numMatricula + " gerada. Estudante n.º " : "Estudante n.º ") + est.matricula + ".";
        var finish = function () {
          App._lastFicha = est;
          document.getElementById("matPreview").innerHTML = C.fichaMatriculaHTML(est);
          document.getElementById("matPreviewCard").hidden = false;
          document.getElementById("matNum").textContent = D.peekMatricula();
          C.toast(msg, "ok");
          V.renderMatriculaSearch();
          document.getElementById("matPreviewCard").scrollIntoView({ behavior: "smooth", block: "start" });
          restoreBtn();
        };
        if (!editing && gerar && valorPago > 0) {
          var emo = D.emolumentoById(fd.get("emolumentoId"));
          return V._criarPagamento(est, {
            emolumentoId: emo ? emo.id : "", emolumento: emo ? emo.nome : "Inscrição",
            categoria: emo ? emo.categoria : "Inscrição",
            valorPago: valorPago, formaPagamento: fd.get("formaPagamento"), emPartes: true,
            funcionario: fd.get("funcionario"), data: U.agoraISO(), observacoes: fd.get("observacoes")
          }).then(function (pag) { msg += (pag.confirmado === false ? " Talão provisório " : " Recibo ") + D.numeroDoc(pag) + " gerado."; finish(); },
            function (err) { finish(); C.toast("A ficha ficou gravada, mas o pagamento NÃO foi registado: " + err.message, "err"); });
        } else { finish(); }
      }
      }
    }

    form.addEventListener("submit", function (ev) { ev.preventDefault(); gerarMatricula(); });

    document.getElementById("matLimpar").onclick = function () {
      var idEl = form.elements["id"];
      if (idEl) { App.navigate("matricula"); return; } // sai do modo edição
      form.reset();
      if (form.elements["dataMatricula"]) form.elements["dataMatricula"].value = U.hoje();
      var pc = document.getElementById("matPreviewCard"); pc.hidden = true;
      document.getElementById("matPreview").innerHTML = "";
    };

    var printFicha = function () {
      if (!App._lastFicha) { C.toast("Gere a matrícula primeiro.", "err"); return; }
      U.printElement("fichaMatDoc", "Ficha de Matrícula " + App._lastFicha.matricula);
    };
    document.getElementById("matImprimir").onclick = printFicha;
    document.getElementById("matPdf").onclick = function () {
      C.toast("Na janela de impressão escolha “Guardar como PDF”.", "ok"); printFicha();
    };

    // pesquisa de matrículas
    V.renderMatriculaSearch();
    document.getElementById("matSearch").addEventListener("input", U.debounce(V.renderMatriculaSearch, 150));
  }

  /* ---- Exports ---------------------------------------------------------- */
  function exportEstudantesCSV() {
    var headers = ["Matrícula", "Nome", "BI", "Contacto", "WhatsApp", "Curso", "Unidade", "Período", "Tipo", "Duração", "Regime", "Data matrícula", "Total pago", "Estado"];
    var rows = D.estudantes().sort(U.by("dataMatricula")).map(function (e) {
      return [e.matricula, e.nome, e.bi, e.contacto, e.whatsapp, e.curso, e.unidade, e.periodo, e.tipoCurso, e.duracao, e.regime, U.dataPT(e.dataMatricula), U.num(D.totalPagoEstudante(e.id)), e.estado];
    });
    U.exportCSV("estudantes-midas.csv", headers, rows);
    C.toast("CSV de estudantes exportado.", "ok");
  }
  function exportCursosCSV() {
    var headers = ["Nome", "Tipo", "Duração", "Período", "Regime", "Inscrição", "Matrícula", "Mensalidade", "Total", "Unidade", "Estado"];
    var rows = D.cursos().map(function (c) {
      return [c.nome, c.tipo, c.duracao, c.periodo, c.regime, U.num(c.valorInscricao), U.num(c.valorMatricula), U.num(c.valorMensalidade), U.num(D.totalCurso(c)), c.unidade, c.estado];
    });
    U.exportCSV("cursos-midas.csv", headers, rows);
    C.toast("CSV de cursos exportado.", "ok");
  }
  function exportPagamentosCSV() {
    var headers = ["Data", "Recibo", "Estudante", "Matrícula", "Curso", "Emolumento", "Forma", "Funcionário", "Valor"];
    var rows = D.pagamentos().sort(U.by("data")).map(function (p) {
      return [U.dataPT(p.data), D.numeroDoc(p), p.estudanteNome, p.matricula, p.curso, p.emolumento, p.formaPagamento, p.funcionario, U.num(p.valorPago)];
    });
    U.exportCSV("pagamentos-midas.csv", headers, rows);
    C.toast("CSV de pagamentos exportado.", "ok");
  }

  function openReportPrint(r) {
    C.imprimirHTML(C.reportSheet(r.titulo, r.sub, r.headers, r.rows, r.totals), "reportDoc", r.titulo);
  }
  function stripHtmlRow(row) {
    return row.map(function (c) {
      return String(c == null ? "" : c).replace(/<[^>]*>/g, "")
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'").replace(/&amp;/g, "&");
    });
  }
  function slug(s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

  /* ---- Global delegated click handler ----------------------------------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-go],[data-est-view],[data-est-ficha],[data-est-edit],[data-est-pay],[data-est-del]," +
      "[data-curso-edit],[data-curso-del],[data-pag-view],[data-pag-del],[data-unidade-nome],[data-lista-add],[data-lista-del]," +
      "[data-em-edit],[data-em-toggle],[data-em-del],[data-lixo-restore]," +
      "[data-fecho-print],[data-fecho-pdf],[data-fecho-del],[data-estagio-edit],[data-estagio-del]," +
      "[data-apt-view],[data-est-pag],[data-pag-pag],[data-rec-pag],[data-turma],[data-est-extrato]," +
      "[data-bk-dl],[data-bk-restore],[data-bk-del],[data-est-wa]," +
      "[data-crm-tab],[data-crm-funil],[data-lead-wa],[data-lead-ficha]," +
      "[data-lead-convert],[data-lead-del],[data-msg-new],[data-msg-edit],[data-msg-del],[data-wa-marca]");
    if (!t) return;

    var go = t.getAttribute("data-go");
    if (go) { App.navigate(go); return; }

    var id;
    // ---- CRM WhatsApp ----
    var crmTab = t.getAttribute("data-crm-tab");
    if (crmTab) { V._crmState.tab = crmTab; App.refresh(); return; }
    var crmFunil = t.getAttribute("data-crm-funil");
    if (crmFunil) {
      V._crmState.tab = "leads"; App.refresh();
      var fe = document.getElementById("crmFEstado");
      if (fe) { fe.value = crmFunil; V.renderCrmLeads(); }
      return;
    }
    if ((id = t.getAttribute("data-lead-wa"))) { V.enviarWhatsappLead(id); return; }
    if ((id = t.getAttribute("data-lead-ficha"))) { V.fichaLead(id); return; }
    if ((id = t.getAttribute("data-lead-convert"))) { V.converterLead(id); return; }
    if ((id = t.getAttribute("data-lead-del"))) {
      var ld = D.leadById(id);
      C.confirm("Eliminar o lead " + (ld ? ld.nome : "") + "?", function () {
        D.deleteLead(id); C.toast("Lead eliminado.", "ok");
        if (App.current === "crm") V.renderCrmLeads();
      }, { danger: true, yes: "Eliminar" });
      return;
    }
    if (t.hasAttribute("data-msg-new")) { V.editarMensagem(); return; }
    if ((id = t.getAttribute("data-msg-edit"))) { V.editarMensagem(id); return; }
    if ((id = t.getAttribute("data-msg-del"))) {
      var mm = D.mensagemById(id);
      C.confirm("Eliminar a mensagem " + (mm ? '"' + mm.titulo + '"' : "") + "?", function () {
        D.deleteMensagem(id); C.toast("Mensagem eliminada.", "ok"); V.renderCrmMensagens();
      }, { danger: true, yes: "Eliminar" });
      return;
    }
    var waMarca = t.getAttribute("data-wa-marca");
    if (waMarca) { V._crmMarcar(waMarca); return; }
    if ((id = t.getAttribute("data-est-pag"))) {
      if (id === "ant" && V._estState.pagina > 1) V._estState.pagina--;
      else if (id === "seg") V._estState.pagina++;
      V.renderEstudantesTable();
      return;
    }
    if ((id = t.getAttribute("data-pag-pag"))) {
      if (id === "ant" && V._pagState.pagina > 1) V._pagState.pagina--;
      else if (id === "seg") V._pagState.pagina++;
      V.renderPagamentos();
      return;
    }
    if ((id = t.getAttribute("data-rec-pag"))) {
      if (id === "ant" && V._recState.pagina > 1) V._recState.pagina--;
      else if (id === "seg") V._recState.pagina++;
      V.renderRecibos();
      return;
    }
    if ((id = t.getAttribute("data-bk-dl"))) {
      window.MidasBackup.obter(id).then(function (s) { if (s) U.downloadText("backup-midas-" + id.slice(0, 10) + ".json", s.json); });
      return;
    }
    if ((id = t.getAttribute("data-bk-restore"))) {
      C.confirm("Restaurar este backup? Os dados do backup são MESCLADOS com o servidor (adiciona/atualiza; não apaga).", function () {
        window.MidasBackup.obter(id).then(function (s) {
          if (!s) { C.toast("Backup não encontrado.", "err"); return; }
          V.reporCopia(s.json, "cópia de " + U.dataHoraPT(s.id));
        });
      }, { danger: true, yes: "Restaurar e mesclar", requireText: "RESTAURAR" });
      return;
    }
    if ((id = t.getAttribute("data-bk-del"))) {
      C.confirm("Apagar este backup local?", function () {
        window.MidasBackup.apagar(id).then(function () { C.toast("Backup apagado.", "ok"); V.renderBackups(); });
      }, { danger: true, yes: "Apagar" });
      return;
    }
    if ((id = t.getAttribute("data-turma"))) { App.navigate("turmas", { turma: id }); return; }
    if ((id = t.getAttribute("data-est-extrato"))) { var ex = D.estudanteById(id); if (ex) C.verExtrato(ex); return; }
    if ((id = t.getAttribute("data-est-view"))) { V.fichaEstudante(id); return; }
    if ((id = t.getAttribute("data-est-ficha"))) { var ef = D.estudanteById(id); if (ef) C.viewFichaMatricula(ef); return; }
    if ((id = t.getAttribute("data-est-edit"))) { App.navigate("matricula", { id: id }); return; }
    if ((id = t.getAttribute("data-est-pay"))) { V.novoPagamento(id); return; }
    if ((id = t.getAttribute("data-est-wa"))) { V.lembrarWhatsApp(id); return; }
    if ((id = t.getAttribute("data-est-del"))) {
      var est = D.estudanteById(id);
      C.confirm("Eliminar o estudante " + (est ? est.nome : "") + "? Os pagamentos associados serão mantidos.", function () {
        if (window.MidasPerfil && !window.MidasPerfil.direccao()) { C.toast("Só a Direcção elimina estudantes.", "err"); return; }
        // «Eliminado» só se diz depois de a base o confirmar.
        Promise.resolve(D.deleteEstudante(id)).then(function (r) {
          if (!(r && r.recusada)) C.toast(r && r.fila ? "Eliminação por enviar: segue quando houver ligação." : "Estudante eliminado.", "ok");
          V.renderEstudantesTable();
        });
      }, { danger: true, yes: "Eliminar" });
      return;
    }
    if ((id = t.getAttribute("data-curso-edit"))) { V.editarCurso(id); return; }
    if ((id = t.getAttribute("data-curso-del"))) {
      var crs = D.cursoById(id), refC = D.referenciasCurso(id);
      if (refC.total) {
        C.modal({ title: "Este curso não pode ser eliminado",
          body: "<p>" + U.esc(crs.nome) + " tem " + refC.estudantes + " estudante(s), " + refC.pagamentos + " pagamento(s) e " + refC.registos + " registo(s) académico(s). Eliminá-lo apagava a ligação às dívidas.</p><p>Passe-o a inactivo: deixa de aceitar matrículas e guarda o histórico.</p>",
          footer: '<button class="btn btn-light" onclick="App.closeModal()">Fechar</button>' + (crs.estado === "inativo" ? "" : '<button class="btn btn-primary" id="cursoInactivo">Passar a inactivo</button>'),
          onOpen: function () { var b = document.getElementById("cursoInactivo"); if (b) b.onclick = function () { D.saveCurso(Object.assign({}, crs, { estado: "inativo" })); C.closeModal(); C.toast("Curso inactivo.", "ok"); V.renderCursosTable(); }; } });
        return;
      }
      C.confirm("Eliminar o curso " + (crs ? crs.nome : "") + "?", function () {
        try { D.deleteCurso(id); C.toast("Curso eliminado.", "ok"); } catch (e) { C.toast(e.message, "err"); }
        V.renderCursosTable();
      }, { danger: true, yes: "Eliminar" });
      return;
    }
    if ((id = t.getAttribute("data-pag-view"))) { var p = D.pagamentoById(id); if (p) C.viewReceipt(p); return; }
    if ((id = t.getAttribute("data-pag-del"))) {
      // Pagamentos são append-only para a secretaria (espelha a RLS): só
      // admin/direção podem eliminar — evita falhas silenciosas no servidor.
      if (window.MidasUsers && ["admin", "directora"].indexOf(D.auth().perfil) < 0) {
        C.toast("Apenas o administrador ou a direção podem eliminar um pagamento.", "err"); return;
      }
      C.modal({
        title: "Anular pagamento",
        body: '<p>O recibo continua visível como anulado e o número não se repete.</p><div class="field"><label>Motivo <span class="req">*</span></label><textarea id="motivoAnul" rows="3"></textarea></div>',
        footer: '<button class="btn btn-light" onclick="App.closeModal()">Cancelar</button><button class="btn btn-danger" id="confAnul">Anular pagamento</button>',
        onOpen: function () { document.getElementById("confAnul").onclick = function () {
          try { D.anularPagamento(id, document.getElementById("motivoAnul").value); }
          catch (e) { C.toast(e.message, "err"); return; }
          C.closeModal(); C.toast("Pagamento anulado.", "ok"); App.refresh();
        }; }
      });
      return;
    }
    // emolumentos (config)
    if ((id = t.getAttribute("data-em-edit"))) { V.editarEmolumento(id); return; }
    if ((id = t.getAttribute("data-em-toggle"))) { D.toggleEmolumento(id); V.renderEmolumentos(); return; }
    if ((id = t.getAttribute("data-em-del"))) {
      var emo = D.emolumentoById(id);
      if (D.pagamentos().some(function (p) { return p.emolumentoId === id || (p.itens || []).some(function (i) { return i.emolumentoId === id; }); })) {
        C.toast("Este emolumento já tem pagamentos e não pode ser eliminado. Use «Desativar».", "err"); return;
      }
      C.confirm("Eliminar o emolumento " + (emo ? emo.nome : "") + "?", function () {
        D.deleteEmolumento(id); C.toast("Emolumento eliminado.", "ok"); V.renderEmolumentos();
      }, { danger: true, yes: "Eliminar" });
      return;
    }
    if ((id = t.getAttribute("data-fecho-print"))) {
      var fc = D.fechoById(id);
      if (fc) C.imprimirHTML(C.fechoHTML(fc), "fechoDoc", "Fecho de Caixa " + fc.data);
      return;
    }
    if ((id = t.getAttribute("data-fecho-pdf"))) {
      var fcp = D.fechoById(id);
      if (fcp) { C.toast("A gerar o PDF do fecho…", "ok"); C.baixarPDFHTML(C.fechoHTML(fcp), "fechoDoc", "Fecho de Caixa " + fcp.data); }
      return;
    }
    if ((id = t.getAttribute("data-fecho-del"))) {
      if (window.MidasUsers && D.auth().perfil !== "admin") { C.toast("Apenas o administrador pode eliminar um fecho.", "err"); return; }
      C.confirm("Eliminar este fecho de caixa?", function () {
        D.deleteFecho(id); C.toast("Fecho eliminado.", "ok"); V.renderFechosGuardados();
      }, { danger: true, yes: "Eliminar" });
      return;
    }
    if ((id = t.getAttribute("data-apt-view"))) { V.aptidaoDetalhe(id); return; }
    if ((id = t.getAttribute("data-lixo-restore"))) {
      D.restaurarLixo(id); C.toast("Registo restaurado.", "ok");
      V.renderLixo();
      return;
    }
    // listas (config)
    var addKey = t.getAttribute("data-lista-add");
    if (addKey) {
      var input = document.getElementById("add_" + addKey);
      var val = (input.value || "").trim();
      if (!val) { C.toast("Escreva um valor.", "err"); return; }
      var db = D.db(); db[addKey] = db[addKey] || [];
      if (db[addKey].some(function (x) { return D._normNome(x) === D._normNome(val); })) { C.toast("«" + val + "» já está na lista.", "err"); return; }
      db[addKey].push(val); D.save();
      C.toast("Adicionado.", "ok"); reloadCfgListas();
      return;
    }
    var un = t.getAttribute("data-unidade-nome");
    if (un != null && un !== "") { mudarNomeUnidade(D.db().unidades[Number(un)]); return; }
    var delKey = t.getAttribute("data-lista-del");
    if (delKey) {
      var idx = parseInt(t.getAttribute("data-idx"), 10);
      var db2 = D.db(), valor = db2[delKey][idx];
      if (delKey === "unidades") {
        var refU = D.referenciasUnidade(valor);
        if (refU.total) { C.toast("A unidade «" + valor + "» tem " + refU.estudantes + " estudante(s), " + refU.pagamentos + " pagamento(s) e " + refU.registos + " registo(s). Não pode ser removida.", "err"); return; }
      }
      C.confirm("Remover «" + U.esc(valor) + "» da lista?", function () {
        var l = D.db()[delKey], i = l.indexOf(valor); if (i >= 0) l.splice(i, 1);
        D.save(); C.toast("Removido.", "ok"); reloadCfgListas();
      }, { danger: true, yes: "Remover" });
      return;
    }
  });
  function mudarNomeUnidade(u) {
    C.modal({
      title: "Mudar o nome da unidade",
      body: '<div class="field"><label for="unNome">Nome novo de «' + U.esc(u) + '»</label><input id="unNome" maxlength="60" value="' + U.esc(u) + '"></div>' +
        '<p class="help">Estudantes, turmas e contas passam para o nome novo de uma só vez. Os recibos e fechos já emitidos guardam o nome da época e continuam a contar para esta unidade.</p>' +
        '<p id="unErro" class="help" role="alert" style="color:var(--danger)"></p>',
      footer: '<button class="btn btn-light" id="unNao">Cancelar</button><button class="btn btn-primary" id="unSim">Mudar nome</button>',
      onOpen: function () {
        document.getElementById("unNao").onclick = C.closeModal;
        document.getElementById("unSim").onclick = function () {
          var b = this; b.disabled = true;
          D.renomearUnidade(u, document.getElementById("unNome").value).then(function (r) {
            C.closeModal(); C.toast("Unidade guardada. " + (r.estudantes || 0) + " estudante(s) passaram para o nome novo.", "ok"); reloadCfgListas();
          }).catch(function (e) { b.disabled = false; var el = document.getElementById("unErro"); if (el) el.textContent = e.message; });
        };
      }
    });
  }
  function reloadCfgListas() {
    var content = document.getElementById("cfgContent");
    if (content) content.innerHTML = V.cfgListas();
  }

  /* ---- Mobile nav ------------------------------------------------------- */
  function openNav() { document.getElementById("sidebar").classList.add("open"); document.body.classList.add("nav-open"); }
  function closeNav() { document.getElementById("sidebar").classList.remove("open"); document.body.classList.remove("nav-open"); }

  /* ---- Boot ------------------------------------------------------------- */
  function boot() {
    applyAparencia();
    // Gate behind login first; only start the app once authenticated.
    window.Auth.gate(startApp);
  }

  function setupAppearance() {
    var btn = document.getElementById("appeBtn");
    var pop = document.getElementById("appePop");
    if (btn && pop) {
      // O popover mostra-se com a classe .open (CSS: .appe-pop.open{display:block}).
      btn.onclick = function (e) {
        e.stopPropagation();
        pop.classList.toggle("open");
        if (pop.classList.contains("open")) marcarAparencia(lerAparencia());
      };
      document.addEventListener("click", function (e) {
        if (!pop.classList.contains("open")) return;
        if (!pop.contains(e.target) && e.target !== btn && !btn.contains(e.target)) pop.classList.remove("open");
      });
      pop.addEventListener("click", function (e) {
        var el = e.target.closest && e.target.closest("[data-theme-set],[data-side-set],[data-dens-set]");
        if (!el) return;
        if (el.hasAttribute("data-theme-set")) setAparencia("theme", el.getAttribute("data-theme-set"));
        else if (el.hasAttribute("data-side-set")) setAparencia("sidebar", el.getAttribute("data-side-set"));
        else if (el.hasAttribute("data-dens-set")) setAparencia("density", el.getAttribute("data-dens-set"));
      });
    }
    marcarAparencia(lerAparencia());
  }

  function setupSyncPill() {
    var pill = document.getElementById("syncPill");
    if (!pill || !window.MidasSync) return; // só em modo Supabase
    function render() {
      var online = window.MidasSync.online();
      var n = window.MidasSync.pendentes();
      var nf = window.MidasSync.nFalhas ? window.MidasSync.nFalhas() : 0;
      var rep = D.reposicao && D.reposicao();
      pill.hidden = false; pill.title = "";
      if (rep) {
        pill.className = "sync-pill " + (rep.estado === "corre" ? "pend" : rep.estado === "fim" ? "ok" : "off");
        pill.textContent = rep.estado === "corre" ? "↻ A repor a cópia: " + V.percReposicao(rep) + "%" : rep.estado === "fim" ? "✓ Cópia reposta — ver" : "⚠ Reposição incompleta — ver";
        V.pintarReposicao();
      }
      else if (nf) { pill.className = "sync-pill off"; pill.textContent = "⚠ Recusas: " + nf + " — ver"; pill.title = "A base recusou estas alterações. Carregue para ver quais e porquê."; }
      else if (!online) { pill.className = "sync-pill off"; pill.textContent = "● Offline" + (n ? " · " + n + " por enviar" : ""); }
      else if (n) { pill.className = "sync-pill pend"; pill.textContent = "↻ A sincronizar " + n + "…"; }
      else { pill.className = "sync-pill ok"; pill.textContent = "● Online"; }
    }
    window.MidasSync.aoMudar(render);
    window.addEventListener("online", render);
    window.addEventListener("offline", render);
    pill.onclick = function () {
      if (D.reposicao && D.reposicao()) { closeNav(); V.verReposicao(); return; }
      if (window.MidasSync.nFalhas && window.MidasSync.nFalhas()) { closeNav(); V.verRecusas(); return; }
      window.MidasSync.sincronizar().then(render);
    };
    render();
  }

  function startApp() {
    applyAparencia();
    // Menus por perfil, fim de sessão aos 15 minutos e histórico de acessos.
    if (window.MidasPerfil && !window.MidasDemo) {
      window.MidasPerfil.aplicarMenu(); window.MidasPerfil.vigiar(); window.MidasPerfil.registarAcesso("entrada");
    }
    if (window.V.opArranque) window.V.opArranque();
    // user chip + logout
    var a = D.auth();
    var chip = document.getElementById("userChip");
    if (chip) {
      var nm = a.nome || a.user || "Utilizador";
      var ini = nm.trim().split(/\s+/).map(function (w) { return w[0] || ""; }).slice(0, 2).join("").toUpperCase();
      chip.innerHTML = '<span class="av">' + U.esc(ini || "U") + "</span>" +
        '<div class="uc-t"><strong>' + U.esc(nm) + "</strong><small>" + U.esc((window.MidasPerfil && window.MidasPerfil.rotulo(a.perfil)) || a.perfil || "Conta") + "</small></div>";
    }
    var modo = document.getElementById("modoToggle");
    if (modo) modo.onclick = function () {
      setAparencia("theme", document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
    };
    setupAppearance();
    var senha = document.getElementById("senhaBtn");
    if (senha && D.mudarMinhaSenha) { senha.hidden = false; senha.onclick = function () { closeNav(); V.mudarMinhaSenha(); }; }
    var logout = document.getElementById("logoutBtn");
    if (logout) logout.onclick = function () {
      C.confirm("Terminar a sessão?" + (C.porGuardar() ? " " + C.porGuardar().texto + " Se terminar agora, perde-se." : "") +
        (D.reposicao && D.reposicao() && D.reposicao().estado === "corre" ? " A reposição da cópia ainda não acabou: fica a meio e continua-se na próxima entrada da Direcção, neste computador." : ""), function () {
        window.MidasPerfil.sair();
      }, { yes: "Terminar sessão" });
    };

    document.getElementById("menuToggle").addEventListener("click", openNav);
    document.getElementById("overlay").addEventListener("click", closeNav);
    setupSyncPill();
    if (D.procurarReposicao) D.procurarReposicao().then(function (x) { if (x) V.verReposicao(); });
    // Backup automático local (uma vez por dia), em segundo plano.
    // Só no computador da Direcção: a cópia contém dados pessoais.
    if (window.MidasBackup && (!window.MidasUsers || a.perfil === "admin")) window.MidasBackup.autoSeNecessario();

    window.addEventListener("hashchange", function () {
      // Ignora o hashchange provocado por uma navigate() com parâmetros (já
      // renderizada), para não re-renderizar sem os params.
      if (App._skipHash && App._skipHash === location.hash) { App._skipHash = null; App._pedida = null; return; }
      // Menu ou botão de recuar com dados por guardar: fica-se na página até haver resposta.
      var pedida = App._pedida === location.hash; App._pedida = null;
      // Perfil sem esse menu: o endereço já voltou ao da página aberta. Não se sai, por isso não se redesenha.
      if (!pedida && location.hash === "#" + App.current && C.porGuardar()) return;
      if (!pedida && C.porGuardar()) {
        var destino = (location.hash || "#dashboard").slice(1);
        App._skipHash = "#" + App.current; location.hash = App._skipHash;
        C.antesDeSair(function () { App.navigate(destino, null, true); });
        return;
      }
      App.render((location.hash || "#dashboard").slice(1));
      if (App.current === "matricula") wireMatriculaForm();
    });

    // initial route
    var initial = (location.hash || "#dashboard").slice(1);
    App.render(initial);
    if (App.current === "matricula") wireMatriculaForm();

    // wire matricula form whenever rendered via navigate (hook into render)
    var origRender = App.render.bind(App);
    App.render = function (route) {
      origRender(route);
      if (App.current === "matricula") wireMatriculaForm();
    };
  }

  window.App = App;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
