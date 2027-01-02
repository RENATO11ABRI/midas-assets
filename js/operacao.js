/* ==========================================================================
   operacao.js — Regras puras da operação: alertas à Direcção e resumo semanal.
   Sem ecrã e sem base de dados (testado em test/operacao.test.js).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./financas.js"));
  else root.MidasOperacao = factory(root.MidasFinancas);
})(typeof self !== "undefined" ? self : this, function (F) {
  "use strict";
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function dia(s) { return String(s || "").slice(0, 10); }
  function somaDias(ymd, n) { var d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function segunda(ymd) { var d = new Date(ymd + "T12:00:00Z"); return somaDias(ymd, -((d.getUTCDay() + 6) % 7)); }
  // A semana que o resumo de segunda-feira relata: a anterior, de segunda a domingo.
  function semanaAnterior(hoje) { var s = somaDias(segunda(hoje), -7); return { de: s, ate: somaDias(s, 6) }; }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }

  /* o: { hoje, agora, pagamentos, registos, fechos, transferencias, cursos } */
  function alertas(o) {
    var l = [], hoje = o.hoje, agora = Date.parse(o.agora || hoje + "T23:59:00"), desde = somaDias(hoje, -7), regs = o.registos || [];
    function add(grau, tipo, titulo, det, rota) { l.push({ grau: grau, tipo: tipo, titulo: titulo, detalhe: det || "", rota: rota || "" }); }
    var esperam = (o.pagamentos || []).filter(function (p) { return !p.anulado && p.confirmado === false && agora - Date.parse(p.data) > 86400000; });
    if (esperam.length) add("alto", "confirmar", esperam.length + (esperam.length === 1 ? " pagamento espera" : " pagamentos esperam") + " confirmação há mais de 1 dia",
      "Total " + esperam.reduce(function (s, p) { return s + num(p.valorPago); }, 0).toLocaleString("pt-PT") + " Kz. O mais antigo é de " + esperam.map(function (p) { return dia(p.data); }).sort()[0] + ".", "academico");
    var fechados = {}, mov = {};
    (o.fechos || []).forEach(function (f) { if (!f.funcionario || f.funcionario === "Todos") fechados[dia(f.data) + "|" + (f.unidade && f.unidade !== "Todas" ? f.unidade : "")] = 1; });
    (o.pagamentos || []).forEach(function (p) { var d = dia(p.data); if (d && d < hoje && !p.anulado && !(p.registadoEm && dia(p.registadoEm) > d) && !fechados[d + "|"] && !fechados[d + "|" + (p.unidade || "")]) mov[d + (p.unidade ? " (" + p.unidade + ")" : "")] = 1; });
    var falta = Object.keys(mov).sort();
    if (falta.length) add("alto", "fecho", "Fecho de caixa em falta em " + falta.length + (falta.length === 1 ? " caso" : " casos"), falta.slice(0, 5).join(", ") + (falta.length > 5 ? "…" : ""), "fecho");
    var retro = (o.pagamentos || []).filter(function (p) { var d = dia(p.data); return !p.anulado && p.registadoEm && dia(p.registadoEm) > d && !fechados[d + "|"] && !fechados[d + "|" + (p.unidade || "")]; });
    if (retro.length) add("alto", "retroactivo", retro.length + (retro.length === 1 ? " pagamento registado" : " pagamentos registados") + " com data anterior, em dias por fechar",
      retro.slice(0, 5).map(function (p) { return (p.recibo || p.talao || "") + " de " + dia(p.data) + (p.unidade ? " (" + p.unidade + ")" : ""); }).join(", ") + (retro.length > 5 ? "…" : "") + ". Confirme a data e feche esse dia. A Secretaria continua a trabalhar.", "fecho");
    (o.pagamentos || []).filter(function (p) { return p.anulado && dia(p.anuladoEm) >= desde; }).forEach(function (p) {
      add("alto", "anulado", "Pagamento n.º " + (p.recibo || p.talao || "") + " anulado", (p.estudanteNome || "") + " · " + num(p.valorOriginal).toLocaleString("pt-PT") + " Kz · por " + (p.anuladoPor || "—") + ": " + (p.motivoAnulacao || ""), "financas"); });
    regs.filter(function (r) { return r.tipo === "devolucao" && dia(r.criadoEm || r.data) >= desde; }).forEach(function (r) {
      add("medio", "devolucao", "Devolução de " + num(r.valor).toLocaleString("pt-PT") + " Kz registada", (r.unidade || "") + " · autorizada por " + (r.autorizadoPor || "—") + ": " + (r.motivo || ""), "financas"); });
    (o.transferencias || []).filter(function (t) { return t.estado === "Pedida"; }).forEach(function (t) {
      add("medio", "transferencia", "Transferência por decidir: " + (t.nome || ""), t.origem + " para " + t.destino, "operacao"); });
    regs.filter(function (r) { return r.tipo === "stock_item" && num(r.minimo) > 0; }).forEach(function (i) {
      var s = F.saldoStock(i.id, regs); if (s < num(i.minimo)) add("medio", "stock", "Stock baixo: " + i.nome, (i.unidade || "") + " · restam " + s + ", o mínimo é " + i.minimo, "financas"); });
    var semPreco = (o.cursos || []).filter(function (c) { return F.precoDoCurso(c).porConfigurar; });
    if (semPreco.length) add("baixo", "preco", semPreco.length + (semPreco.length === 1 ? " curso com preço por configurar" : " cursos com preço por configurar"), "Até lá não se cobram mensalidades.", "financas");
    var peso = { alto: 0, medio: 1, baixo: 2 };
    return l.sort(function (a, b) { return peso[a.grau] - peso[b.grau]; });
  }

  // Uma só regra para «em formação»: painel, lista de devedores e resumo semanal dão o mesmo número.
  function emFormacao(e) { return !/desist|conclu|tranc/.test(norm(e.estado)); }

  /* o: { de, ate, unidades, pagamentos, registos, estudantes, transferencias, situacao(est) -> { emAtraso, divida, multas } } */
  function resumoSemanal(o) {
    var regs = o.registos || [], uns = (o.unidades || []).slice();
    function na(d) { d = dia(d); return d >= o.de && d <= o.ate; }
    var estPorId = {}; (o.estudantes || []).forEach(function (e) { estPorId[e.id] = e; });
    (o.pagamentos || []).concat(regs.filter(function (r) { return r.tipo === "despesa" || r.tipo === "devolucao" || r.tipo === "indicacao"; })).forEach(function (x) { var u = x.unidade || "Sem unidade"; if (uns.indexOf(u) < 0 && na(x.tipo === "indicacao" ? (x.dataPagamento || x.data) : x.data)) uns.push(u); });
    (o.estudantes || []).forEach(function (e) { var u = e.unidade || "Sem unidade"; if (uns.indexOf(u) < 0) uns.push(u); });
    var cx = F.caixa(F.movimentos({ pagamentos: o.pagamentos, registos: regs, de: o.de, ate: o.ate }));
    var porUn = uns.map(function (u) {
      var c = cx.porUnidade[u] || (u === "Sem unidade" && cx.porUnidade["—"]) || { entradas: 0, saidas: 0, porConfirmar: 0 };
      var l = { unidade: u, recebido: c.entradas, porConfirmar: c.porConfirmar, saidas: c.saidas, saldo: c.entradas - c.saidas, matriculas: 0, activos: 0, devedores: 0, divida: 0, multas: 0, estagios: 0, faltasEstagio: 0, faltasAula: 0 };
      (o.estudantes || []).filter(function (e) { return (e.unidade || "Sem unidade") === u; }).forEach(function (e) {
        if (na(e.dataMatricula)) l.matriculas++;
        if (!emFormacao(e)) return;
        l.activos++;
        var s = o.situacao ? o.situacao(e) : null;
        if (s && s.divida > 0) { l.devedores++; l.divida += s.divida; l.multas += num(s.multas); }
      });
      regs.forEach(function (r) {
        var e = estPorId[r.estudanteId]; if (!e || (e.unidade || "Sem unidade") !== u) return;
        if (r.tipo === "colocacao" && (r.estado === "Em curso" || r.estado === "Colocado")) l.estagios++;
        if (r.tipo === "presenca" && na(r.data) && /^falta/.test(norm(r.estado))) { if (r.contexto === "estagio") l.faltasEstagio++; else if (r.contexto === "aula") l.faltasAula++; }
      });
      return l;
    });
    var tot = { unidade: "Total" };
    Object.keys(porUn[0] || {}).forEach(function (k) { if (k !== "unidade") tot[k] = porUn.reduce(function (s, x) { return s + x[k]; }, 0); });
    return { de: o.de, ate: o.ate, unidades: porUn, total: tot, porForma: cx.porForma,
      anulados: (o.pagamentos || []).filter(function (p) { return p.anulado && na(p.anuladoEm); }).map(function (p) { return { recibo: p.recibo || p.talao, nome: p.estudanteNome, valor: num(p.valorOriginal), motivo: p.motivoAnulacao, por: p.anuladoPor }; }),
      devolucoes: regs.filter(function (r) { return r.tipo === "devolucao" && na(r.data); }).map(function (r) { return { nome: (estPorId[r.estudanteId] || {}).nome || "", valor: num(r.valor), motivo: r.motivo, por: r.autorizadoPor }; }),
      transferencias: (o.transferencias || []).filter(function (t) { return t.estado === "Aceite" && na(t.decidida_em); }).map(function (t) { return { nome: t.nome, origem: t.origem, destino: t.destino }; }) };
  }
  function docResumo(r, org, emitido) {
    function pt(d) { return d.slice(8) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4); }
    var t = r.total, com = r.unidades.concat([t]);
    var s = [
      { titulo: "Dinheiro por unidade (Kz)", cab: ["Unidade", "Recebido", "Por confirmar", "Saídas", "Saldo"], num: [1, 2, 3, 4], larg: [2, 2, 2, 2, 2], total: true, linhas: com.map(function (u) { return [u.unidade, u.recebido, u.porConfirmar, u.saidas, u.saldo]; }) },
      { titulo: "Devedores em formação e multas, no dia em que o resumo foi criado (Kz)", cab: ["Unidade", "Devedores", "Em dívida", "Das quais, multas"], num: [1, 2, 3], int: [1], total: true, linhas: com.map(function (u) { return [u.unidade, u.devedores, u.divida, u.multas]; }) },
      { titulo: "Estudantes, estágios e faltas", cab: ["Unidade", "Matrículas novas", "Activos", "Em estágio", "Faltas no estágio", "Faltas às aulas"], num: [1, 2, 3, 4, 5], simples: true, total: true, linhas: com.map(function (u) { return [u.unidade, u.matriculas, u.activos, u.estagios, u.faltasEstagio, u.faltasAula]; }) }];
    if (r.anulados.length) s.push({ titulo: "Pagamentos anulados", cab: ["N.º", "Estudante", "Valor (Kz)", "Motivo", "Anulou"], num: [2], larg: [2, 3, 2, 4, 2], linhas: r.anulados.map(function (a) { return [a.recibo, a.nome, a.valor, a.motivo, a.por]; }) });
    if (r.devolucoes.length) s.push({ titulo: "Devoluções", cab: ["Estudante", "Valor (Kz)", "Motivo", "Autorizou"], num: [1], linhas: r.devolucoes.map(function (a) { return [a.nome, a.valor, a.motivo, a.por]; }) });
    if (r.transferencias.length) s.push({ titulo: "Transferências entre unidades", cab: ["Estudante", "De", "Para"], linhas: r.transferencias.map(function (a) { return [a.nome, a.origem, a.destino]; }) });
    return { titulo: "Resumo semanal", subtitulo: "Semana de " + pt(r.de) + " a " + pt(r.ate), org: org, emitido: emitido, seccoes: s };
  }
  // Uma turma, um professor e uma sala (na mesma unidade) não podem ter duas aulas à mesma hora.
  function conflitoHorario(o, outros, turmas) {
    if (!(o.inicio < o.fim)) return "A hora do fim tem de ser depois da hora do início.";
    var un = {}; (turmas || []).forEach(function (t) { un[t.nome] = t.unidade; });
    var c = (outros || []).filter(function (h) { return h.dia === o.dia && h.inicio < o.fim && o.inicio < h.fim; });
    var t = c.filter(function (h) { return h.turma === o.turma; })[0]; if (t) return "Esta turma já tem " + t.disciplina + " das " + t.inicio + " às " + t.fim + ".";
    var p = o.professor && c.filter(function (h) { return norm(h.professor) === norm(o.professor); })[0]; if (p) return o.professor + " já dá aula à turma " + p.turma + " das " + p.inicio + " às " + p.fim + ".";
    var s = o.sala && c.filter(function (h) { return norm(h.sala) === norm(o.sala) && un[h.turma] === un[o.turma]; })[0]; if (s) return "A sala " + o.sala + " está ocupada pela turma " + s.turma + " a essa hora.";
    return "";
  }
  return { emFormacao: emFormacao, conflitoHorario: conflitoHorario, alertas: alertas, resumoSemanal: resumoSemanal, docResumo: docResumo, semanaAnterior: semanaAnterior, segunda: segunda, somaDias: somaDias };
});
