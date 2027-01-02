/* ==========================================================================
   precos-app.js — Tabela de preços no ecrã Finanças › Preços: mensalidade e todos os artigos.
   Cálculo em precos.js; aqui guarda-se, confirma-se, revoga-se e simula-se.
   Só a Direcção altera (a base confirma-o: supabase/migracoes/008_tabela_de_precos.sql).
   ========================================================================== */
(function (window) {
  "use strict";
  var D = window.MidasData, M = window.MidasPrecos, P = window.MidasPerfil, U = window.U, C = window.C, V = window.V || {}, X = V._fin;
  if (!D || !M || !P) return;

  function hoje() { return String(D.now()).slice(0, 10); }
  function exige() { if (!P.direccao()) throw new Error("Só a Direcção define preços."); }
  function regras() { return D.registos("preco"); }
  function existente(id) { var r = D.registoById(id); if (!r || r.tipo !== "preco") throw new Error("Preço não encontrado."); return r; }

  /* ---- Dados ---- */
  D.guardarPreco = function (o) {
    exige();
    if (o.id && existente(o.id).estado === "Confirmado") throw new Error("Um preço confirmado não se altera: revogue-o e crie outro.");
    var r = { tipo: "preco", artigo: String(o.artigo || M.MENSALIDADE), estado: "Por confirmar" };
    if (r.artigo !== M.MENSALIDADE && D.ARTIGOS_PRECO().indexOf(r.artigo) < 0) throw new Error("Artigo desconhecido.");
    ["id", "cursoId", "modulo", "geracao", "unidade", "estudanteId", "vigenteDe", "vigenteAte", "motivo", "natureza"].forEach(function (k) { if (o[k]) r[k] = String(o[k]).trim(); });
    r.valor = o.valor === "" || o.valor == null ? "" : Number(o.valor);
    if (Number(o.desconto)) { r.desconto = Number(o.desconto); if (r.valor === "") delete r.valor; }
    if (r.estudanteId) {
      var e = D.estudanteById(r.estudanteId), c = e && D.cursoByNome(e.curso);
      if (!c) throw new Error("O estudante não tem um curso do catálogo.");
      if (r.artigo === M.MENSALIDADE) r.cursoId = c.id; else delete r.cursoId;
      if (!r.natureza) r.natureza = r.valor === 0 || r.desconto === 100 ? "Isenção" : "Condição excepcional";
      delete r.modulo; delete r.geracao; delete r.unidade;
    }
    var erro = M.validar(r, regras(), D.cfgAcademico().mesesPorModulo);
    if (erro) throw new Error(erro);
    return D.saveRegisto(r);
  };
  D.confirmarPreco = function (id) {
    exige();
    var r = existente(id); if (r.estado === "Confirmado") return r;
    var erro = M.validar(r, regras(), D.cfgAcademico().mesesPorModulo); if (erro) throw new Error(erro);
    return D.saveRegisto(Object.assign({}, r, { estado: "Confirmado", confirmadoPor: P.nome(), confirmadoEm: D.now() }));
  };
  D.revogarPreco = function (id, desde, motivo) {
    exige();
    var r = existente(id);
    if (r.estado !== "Confirmado" || r.revogadoEm) throw new Error("Só se revoga um preço confirmado e ainda em vigor.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(desde || "") || desde < hoje()) throw new Error("A revogação só pode valer de hoje em diante.");
    if (String(motivo || "").trim().length < 5) throw new Error("Escreva o motivo (pelo menos 5 letras).");
    return D.saveRegisto(Object.assign({}, r, { revogadoEm: D.now(), revogadoDesde: desde, revogadoPor: P.nome(), motivoRevogacao: String(motivo).trim() }));
  };
  D.apagarPreco = function (id) {
    exige();
    if (existente(id).estado === "Confirmado") throw new Error("Um preço confirmado não se apaga: revogue-o.");
    D.deleteRegisto(id);
  };
  D.definirPrecoBase = function (artigo, valor) {
    exige();
    if (D.ARTIGOS_PRECO().indexOf(artigo) < 0) throw new Error("Artigo desconhecido.");
    if (!(Number(valor) > 0)) throw new Error("O valor tem de ser maior que zero. Para não cobrar a um estudante, crie uma isenção.");
    var o = {}; o[artigo] = Number(valor); return D.saveCfgAcademico({ precos: o });
  };
  D.definirMesesPorModulo = function (n) {
    exige();
    if (!(n > 0) || n % 1) throw new Error("Indique um número inteiro de meses.");
    var conf = regras().some(function (r) { return r.estado === "Confirmado" && r.modulo && M.artigoDe(r) === M.MENSALIDADE; });
    if (conf && Number(D.cfgAcademico().mesesPorModulo) !== n) throw new Error("Há preços por módulo confirmados. Mudar os meses alteraria meses passados: revogue-os primeiro.");
    return D.saveCfgAcademico({ mesesPorModulo: n });
  };
  // 18 meses de um caso: preço em vigor e preço se as regras por confirmar fossem confirmadas.
  D.simularPrecos = function (o) {
    var cfg = D.cfgAcademico(), curso = D.cursoById(o.cursoId);
    var ini = o.inicioAulas || hoje(), rs = regras(), todas = rs.map(function (r) { return r.estado === "Confirmado" ? r : Object.assign({}, r, { estado: "Confirmado" }); });
    function valores(lista) {
      return window.MidasCobranca.plano({ inicioAulas: ini, hoje: ini, nMeses: cfg.nMensalidades, precoDe: function (n, v, q) {
        return M.precoDoMes({ curso: curso, estudante: { unidade: o.unidade, geracao: o.geracao }, regras: lista, n: n, vencimento: v, quando: q, mesesPorModulo: cfg.mesesPorModulo });
      } }).itens;
    }
    var a = valores(rs), b = valores(todas), soma = function (l) { return l.reduce(function (s, i) { return s + i.valor; }, 0); };
    return { meses: a.map(function (i, k) { return { n: i.n, vencimento: i.vencimento, modulo: M.moduloDoMes(i.n, cfg.mesesPorModulo), actual: i.valor, proposto: b[k].valor }; }), totalActual: soma(a), totalProposto: soma(b) };
  };
  if (!X || !U || !C) return;

  /* ---- Ecrã ---- */
  function dt(s) { return s ? U.dataPT(s) : "—"; }
  function cursos() { return D.cursosParaEscolher().map(function (c) { return [c.id, c.nome]; }); }
  function nomeCurso(id) { var c = D.cursoById(id); return c ? c.nome : id ? "—" : "Todos os cursos"; }
  function artigos() { return [M.MENSALIDADE].concat(D.ARTIGOS_PRECO()); }
  function quanto(r) { return Number(r.desconto) ? (Number(r.desconto) === 100 ? "Isento" : "−" + r.desconto + "%") : Number(r.valor) ? X.kz(r.valor) : "Isento"; }
  function estado(r) {
    if (r.estado !== "Confirmado") return X.badge("Por confirmar", "warn");
    if (r.revogadoEm) return X.badge("Revogado desde " + dt(r.revogadoDesde), "err");
    if (r.vigenteAte && r.vigenteAte < hoje()) return X.badge("Terminado", "off");
    return r.vigenteDe > hoje() ? X.badge("Confirmado, ainda não em vigor", "off") : X.badge("Em vigor", "ok");
  }
  function accoes(r) {
    if (!P.direccao()) return "";
    if (r.estado !== "Confirmado") return X.btn("Confirmar", "tp-confirmar", r.id, "btn-primary") + " " + X.btn("Apagar", "tp-apagar", r.id);
    return r.revogadoEm ? "" : X.btn("Revogar", "tp-revogar", r.id);
  }
  function quem(r) { return U.esc(r.confirmadoPor ? "Confirmou " + r.confirmadoPor + ", " + dt(r.confirmadoEm) : "Criou " + (r.criadoPor || "—")) + (r.motivoRevogacao ? "<br>" + U.esc("Revogou " + r.revogadoPor + ": " + r.motivoRevogacao) : ""); }
  function ambito(r) { return [r.modulo ? r.modulo + ".º módulo" : "", r.geracao ? "geração " + r.geracao : "", r.unidade || ""].filter(Boolean).join(" · ") || "Todos os módulos, gerações e unidades"; }
  function baseHTML(dir) {
    var c = D.cfgAcademico(), desc = window.MidasRegras.COM_DESCONTO_DELEGADO;
    return X.cartao("Preço base de cada artigo", X.tabela(["Artigo", "Valor", "Delegado de turma", ""], D.ARTIGOS_PRECO().map(function (a) {
      return [U.esc(a), '<strong class="num">' + X.kz(c.precos[a]) + "</strong>", desc.indexOf(a) >= 0 ? '<span class="num">' + X.kz(Math.round(c.precos[a] * (1 - c.descontoDelegado))) + "</span>" : "Sem desconto", dir ? X.btn("Mudar", "tp-base", a) : ""];
    }), ""), X.btn("Histórico", "tp-historico")) + '<p class="help">A inscrição de cada curso, quando definida no curso, vale sobre este valor. Multa e falta mudam-se em Estágios e Académico › Regras.</p>';
  }
  V.tabelaPrecosHTML = function () {
    var dir = P.direccao(), mpm = Number(D.cfgAcademico().mesesPorModulo) || 0;
    var todas = regras().filter(function (r) { return !r.estudanteId; }).sort(function (a, b) { return nomeCurso(a.cursoId).localeCompare(nomeCurso(b.cursoId)) || M.artigoDe(a).localeCompare(M.artigoDe(b)) || (a.vigenteDe < b.vigenteDe ? 1 : -1); });
    var exc = regras().filter(function (r) { return r.estudanteId; }).filter(function (r) { var e = D.estudanteById(r.estudanteId); return e && P.daMinhaUnidade(e.unidade); });
    var l = todas.map(function (r) { return ["<strong>" + U.esc(M.artigoDe(r)) + "</strong><br>" + U.esc(nomeCurso(r.cursoId)) + '<div class="help">' + U.esc(ambito(r)) + "</div>", '<strong class="num">' + X.kz(r.valor) + "</strong>", dt(r.vigenteDe), estado(r), quem(r), accoes(r)]; });
    var x = exc.map(function (r) { var e = D.estudanteById(r.estudanteId); return [U.esc(e.nome), U.esc(M.artigoDe(r)), '<strong class="num">' + quanto(r) + "</strong>", dt(r.vigenteDe) + "<br>" + (r.vigenteAte ? "até " + dt(r.vigenteAte) : "sem fim"), U.esc(r.natureza || "Condição excepcional") + '<div class="help">' + U.esc(r.motivo) + "</div>", estado(r), quem(r), accoes(r)]; });
    var semGer = regras().some(function (r) { return r.geracao && !r.revogadoEm; }) ? D.estudantes().filter(function (e) { return !D.geracaoDe(e); }).length : 0;
    return (semGer ? '<p class="fin-alerta">' + semGer + " estudante(s) sem geração na ficha: os preços por geração não se aplicam a eles. Indique a geração na turma.</p>" : "") +
      baseHTML(dir) +
      X.cartao("Preços por curso, módulo, geração e unidade", X.tabela(["Aplica-se a", "Valor", "Em vigor desde", "Estado", "Responsável", ""], l, "Sem regras. Vale o preço base."),
        X.btn("Simular", "tp-simular") + (dir ? " " + X.btn("Meses por módulo: " + (mpm || "por definir"), "tp-meses") + " " + X.btn("Novo preço", "tp-novo", "", "btn-primary") : "")) +
      '<p class="help">Um preço novo só conta depois de confirmado. Vale a regra mais específica: módulo, depois geração, depois unidade, depois curso. Os meses já pagos nunca mudam.</p>' +
      X.cartao("Bolsas, descontos e isenções", X.tabela(["Estudante", "Artigo", "Paga", "Vigência", "Tipo e motivo", "Estado", "Responsável", ""], x, "Sem bolsas, descontos nem isenções."), dir ? X.btn("Nova bolsa, desconto ou isenção", "tp-excepcao", "", "btn-primary") : "");
  };
  function feito(msg) { C.closeModal(); C.toast(msg, "ok"); V.finRefresh(); }
  var ACC = {
    novo: function () {
      X.abrir({ titulo: "Novo preço", campos: [
        { k: "artigo", label: "Artigo", type: "select", req: true, options: artigos }, { k: "valor", label: "Valor (Kz)", type: "number", req: true },
        { k: "cursoId", label: "Curso (vazio = todos)", type: "select", options: cursos, help: "Obrigatório na mensalidade." },
        { k: "modulo", label: "Módulo (vazio = todos)", type: "select", options: ["1", "2", "3"] }, { k: "geracao", label: "Geração (vazio = todas)", help: "Ex.: Midas26" },
        { k: "unidade", label: "Unidade (vazio = todas)", type: "select", options: X.unidades }, { k: "vigenteDe", label: "Em vigor desde", type: "date", req: true, help: "Na mensalidade, conta para as que vencem a partir desta data." }] },
        { artigo: M.MENSALIDADE, vigenteDe: hoje() }, function (o) { D.guardarPreco(o); });
    },
    excepcao: function () {
      X.abrir({ titulo: "Nova bolsa, desconto ou isenção", campos: [
        { k: "estudanteId", label: "Estudante", type: "select", req: true, options: X.estOps }, { k: "artigo", label: "Artigo", type: "select", req: true, options: artigos },
        { k: "natureza", label: "Tipo", type: "select", req: true, options: ["Bolsa", "Desconto autorizado", "Isenção", "Condição excepcional"] },
        { k: "desconto", label: "Desconto (%)", type: "number", help: "100 = isento. Preencha o desconto ou o valor, não os dois." }, { k: "valor", label: "Ou valor a pagar (Kz)", type: "number", help: "0 = isento." },
        { k: "vigenteDe", label: "Desde", type: "date", req: true }, { k: "vigenteAte", label: "Até (vazio = sem fim)", type: "date" },
        { k: "motivo", label: "Motivo", type: "textarea", req: true, full: true }] }, { artigo: M.MENSALIDADE, vigenteDe: hoje() }, function (o) { D.guardarPreco(o); });
    },
    base: function (artigo) {
      X.abrir({ titulo: "Preço base: " + artigo, campos: [{ k: "v", label: "Valor (Kz)", type: "number", req: true, help: "Vale para todos os cursos, a partir de agora. O que já foi pago não muda." }] }, { v: D.cfgAcademico().precos[artigo] }, function (o) { D.definirPrecoBase(artigo, o.v); });
    },
    historico: function () {
      var h = (D.cfgAcademico().historicoBase || []).slice().reverse();
      C.modal({ title: "Histórico dos preços base", body: X.tabela(["Quando", "Artigo", "Antes", "Depois", "Quem"], h.map(function (x) { return [U.dataHoraPT ? U.dataHoraPT(x.em) : U.esc(x.em), U.esc(x.artigo), X.kz(x.antes), X.kz(x.depois), U.esc(x.por)]; }), "Sem alterações."), footer: '<button class="btn btn-light" onclick="App.closeModal()">Fechar</button>' });
    },
    meses: function () {
      X.abrir({ titulo: "Meses por módulo", campos: [{ k: "n", label: "Quantos meses tem cada módulo", type: "number", req: true, help: "Define a que módulo pertence cada mensalidade." }] },
        { n: D.cfgAcademico().mesesPorModulo || "" }, function (o) { D.definirMesesPorModulo(o.n); });
    },
    confirmar: function (id) {
      var r = D.registoById(id);
      var est = r.estudanteId ? D.estudanteById(r.estudanteId) : null, mensal = M.artigoDe(r) === M.MENSALIDADE;
      C.confirm("Confirmar " + M.artigoDe(r) + ": " + quanto(r) + ", " + (est ? "para " + est.nome : "em «" + nomeCurso(r.cursoId) + "»") + ", a partir de " + dt(r.vigenteDe) + "?" +
        (mensal && r.vigenteDe < hoje() ? " Atenção: a data é passada, por isso muda a dívida dos meses em atraso ainda por pagar." : "") + " Depois de confirmado, não se altera.",
        function () { try { D.confirmarPreco(id); feito("Preço confirmado."); } catch (e) { C.toast(e.message, "err"); } });
    },
    revogar: function (id) {
      X.abrir({ titulo: "Revogar preço", campos: [{ k: "desde", label: "Deixa de valer a partir de", type: "date", req: true }, { k: "motivo", label: "Motivo", type: "textarea", req: true, full: true }] },
        { desde: hoje() }, function (o) { D.revogarPreco(id, o.desde, o.motivo); });
    },
    apagar: function (id) { C.confirm("Apagar este preço por confirmar?", function () { try { D.apagarPreco(id); feito("Apagado."); } catch (e) { C.toast(e.message, "err"); } }); },
    simular: function () {
      var op = function (l, v) { return l.map(function (o) { o = Array.isArray(o) ? o : [o, o]; return '<option value="' + U.esc(o[0]) + '"' + (o[0] === v ? " selected" : "") + ">" + U.esc(o[1]) + "</option>"; }).join(""); };
      C.modal({ title: "Simular mensalidades", body: '<form id="tpSim" class="form-grid"><div class="field"><label>Curso</label><select name="cursoId">' + op(cursos(), (regras()[0] || {}).cursoId) + '</select></div><div class="field"><label>Início das aulas</label><input type="date" name="inicioAulas" value="' + hoje() + '"></div>' +
        '<div class="field"><label>Unidade</label><select name="unidade"><option value="">—</option>' + op(X.unidades()) + '</select></div><div class="field"><label>Geração</label><input name="geracao"></div></form><div id="tpRes"></div>',
        footer: '<button class="btn btn-light" id="tpFechar">Fechar</button>',
        onOpen: function () {
          var f = document.getElementById("tpSim");
          function ver() {
            var s = D.simularPrecos({ cursoId: f.cursoId.value, inicioAulas: f.inicioAulas.value, unidade: f.unidade.value, geracao: f.geracao.value });
            var v = function (x) { return '<span class="num">' + (x ? X.kz(x) : "Por configurar") + "</span>"; };
            document.getElementById("tpRes").innerHTML = X.tabela(["Mês", "Vence", "Módulo", "Em vigor", "Se confirmar o que está pendente"],
              [["<strong>Total dos " + s.meses.length + " meses</strong>", "", "", "<strong>" + v(s.totalActual) + "</strong>", "<strong>" + v(s.totalProposto) + "</strong>"]].concat(s.meses.map(function (m) { return [m.n + ".ª", dt(m.vencimento), U.esc(m.modulo || "—"), v(m.actual), v(m.proposto)]; })));
          }
          f.onsubmit = function (e) { e.preventDefault(); }; f.addEventListener("input", ver); document.getElementById("tpFechar").onclick = C.closeModal; ver();
        } });
    }
  };
  V.tabelaPrecosAccao = function (a, id) { if (ACC[a]) ACC[a](id); };
})(window);
