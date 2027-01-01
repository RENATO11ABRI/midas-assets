/* modulos.js — Regras puras das aulas práticas e da passagem de módulo.
   - Práticas: 10.000 Kz por mês; o número de meses é definido pelo Director por curso e
     módulo. Sem essa definição fica "por configurar": aceita pagamentos, não gera dívida.
   - Passagem: actualização paga, sem mensalidades em atraso, estágio do módulo concluído e
     positiva às disciplinas (2.ª ronda de decisões, 31 Dez 2026). */
(function (root) {
  "use strict";
  var ESTAGIO_DO_MODULO = { "1": "Observação", "2": "Preliminar", "3": "Curricular" };
  function norm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function mesIdx(s) { var m = String(s || "").match(/^(\d{4})-(\d{2})/); return m ? +m[1] * 12 + (+m[2] - 1) : null; }
  function mesYM(i) { var a = Math.floor(i / 12), m = i % 12 + 1; return a + "-" + (m < 10 ? "0" : "") + m; }
  function chavePratica(curso, modulo) { return norm(curso) + "|" + String(modulo || "1"); }

  function cfgPratica(cfg, curso, modulo) {
    var c = ((cfg || {}).praticas || {})[chavePratica(curso, modulo)];
    return c && c.meses !== "" && c.meses != null ? { meses: Math.max(0, Number(c.meses) || 0), inicio: Math.max(1, Number(c.inicio) || 1) } : null;
  }

  /* o: { curso, modulo, inicioModulo, hoje, cfg, valor, pagas:[{competencia, confirmado, recibo}] }
     Cada competência (mês) é devida a partir do dia 1 desse mês. */
  function planoPraticas(o) {
    var c = cfgPratica(o.cfg, o.curso, o.modulo), ini = mesIdx(o.inicioModulo), pagas = {};
    (o.pagas || []).forEach(function (p) { pagas[p.competencia] = p; });
    var r = { modulo: String(o.modulo || "1"), porConfigurar: !c, previstos: c ? c.meses : null, itens: [], divida: 0, emAtraso: 0, aguardar: 0, pagos: 0 };
    var comps = [];
    if (c && ini != null) for (var i = 0; i < c.meses; i++) comps.push(mesYM(ini + c.inicio - 1 + i));
    Object.keys(pagas).sort().forEach(function (k) { if (comps.indexOf(k) < 0) comps.push(k); });
    var actual = mesIdx(o.hoje);
    comps.sort().forEach(function (k) {
      var p = pagas[k], est = p ? (p.confirmado ? "Paga" : "A aguardar confirmação") : (mesIdx(k) <= actual ? "Em dívida" : "A vencer");
      if (est === "Em dívida") { r.divida += Number(o.valor) || 0; r.emAtraso++; }
      if (est === "Paga") r.pagos++; if (est === "A aguardar confirmação") r.aguardar++;
      r.itens.push({ competencia: k, estado: est, valor: Number(o.valor) || 0, recibo: p ? p.recibo : "" });
    });
    return r;
  }

  /* Que meses paga este lançamento? Devolve { competencias } ou { erro }.
     Sem mês indicado, paga os primeiros meses em falta. */
  function competenciasPratica(o) {
    var unit = Number(o.valor) || 0, n = unit ? o.total / unit : 0;
    if (!unit || Math.abs(n - Math.round(n)) > 1e-9 || n < 1) return { erro: "A aula prática paga-se por mês inteiro: " + unit + " Kz por mês (ou múltiplos)." };
    n = Math.round(n);
    var pl = planoPraticas(o), ja = {}, pag = 0;
    pl.itens.forEach(function (i) { if (i.estado === "Paga" || i.estado === "A aguardar confirmação") { ja[i.competencia] = i.recibo; pag++; } });
    if (!pl.porConfigurar && pag + n > pl.previstos) return { erro: "O módulo " + pl.modulo + " tem " + pl.previstos + " mês(es) de práticas; já estão pagos " + pag + "." };
    var lista = [], k;
    if (o.mes) {
      for (k = 0; k < n; k++) lista.push(mesYM(mesIdx(o.mes) + k));
      var rep = lista.filter(function (x) { return ja.hasOwnProperty(x); })[0];
      if (rep) return { erro: "A prática de " + rep + " já está paga (recibo " + ja[rep] + ")." };
      if (!pl.porConfigurar) {
        var fora = lista.filter(function (x) { return !pl.itens.some(function (i) { return i.competencia === x; }); })[0];
        if (fora) return { erro: "O mês " + fora + " não faz parte das práticas deste módulo (" + pl.itens.map(function (i) { return i.competencia; }).join(", ") + ")." };
      }
    } else {
      pl.itens.forEach(function (i) { if (lista.length < n && !ja.hasOwnProperty(i.competencia)) lista.push(i.competencia); });
      for (k = mesIdx(o.hoje); lista.length < n; k++) { var c = mesYM(k); if (!ja.hasOwnProperty(c) && lista.indexOf(c) < 0) lista.push(c); }
    }
    return { competencias: lista };
  }

  /* o: { modulo, notas:[{disciplina, estado}], disciplinasPrevistas:[nomes], estagioConcluido, actualizacaoPaga,
          actualizacaoPorConfirmar, mensalidadesEmAtraso, praticasEmDivida, estado, documentosEmFalta:[...] } */
  function avaliarPassagem(o) {
    var mod = String(o.modulo || "1"), fim = mod === "3", m = [], avisos = [];
    if (o.estado && ["ativo", "activo"].indexOf(o.estado) < 0) m.push("Estudante " + o.estado);
    if (!fim && !o.actualizacaoPaga) m.push(o.actualizacaoPorConfirmar ? "Actualização de módulo por confirmar" : "Actualização de módulo por pagar");
    if (o.mensalidadesEmAtraso > 0) m.push(o.mensalidadesEmAtraso + " mensalidade(s) em atraso");
    if (o.praticasEmDivida > 0) m.push(o.praticasEmDivida + " mês(es) de práticas em dívida");
    if (!o.estagioConcluido) m.push("Estágio de " + ESTAGIO_DO_MODULO[mod] + " por concluir");
    var notas = o.notas || [], neg = notas.filter(function (n) { return n.estado !== "Aprovado"; });
    if (!notas.length) m.push("Sem notas lançadas");
    else if (neg.length) m.push("Sem positiva: " + neg.map(function (n) { return n.disciplina; }).join(", "));
    var falta = (o.disciplinasPrevistas || []).filter(function (d) { return !notas.some(function (n) { return norm(n.disciplina) === norm(d); }); });
    if (falta.length) m.push("Sem nota: " + falta.join(", "));
    if (!(o.disciplinasPrevistas || []).length) avisos.push("Disciplinas do módulo por configurar: só se conferem as notas lançadas");
    if ((o.documentosEmFalta || []).length) avisos.push("Documentos em falta: " + o.documentosEmFalta.join(", "));
    return { pode: !m.length, motivos: m, avisos: avisos, de: mod, para: fim ? "Concluído" : String(+mod + 1), conclusao: fim };
  }

  var api = { ESTAGIO_DO_MODULO: ESTAGIO_DO_MODULO, chavePratica: chavePratica, cfgPratica: cfgPratica, planoPraticas: planoPraticas,
    competenciasPratica: competenciasPratica, avaliarPassagem: avaliarPassagem, mesIdx: mesIdx, mesYM: mesYM };
  root.MidasModulos = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
