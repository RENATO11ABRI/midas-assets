/* ==========================================================================
   financas.js — Regras puras do dinheiro (sem ecrã, sem base de dados)
   Pagamento → Registo → Verificação → Confirmação → Recibo → Fecho → Relatório.
   - Nenhum pagamento conta duas vezes (chave de operação + detecção de repetidos).
   - Nenhum recibo definitivo antes da confirmação (antes disso é talão provisório).
   - Nenhuma alteração perde o histórico (a anulação guarda o valor original).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MidasFinancas = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function dia(s) { return String(s || "").slice(0, 10); }
  function confirmado(p) { return !!p && p.confirmado !== false; }

  /* ---- Documento: talão provisório, recibo definitivo ou anulado ---------- */
  function estadoPagamento(p) {
    if (!p) return "";
    if (p.anulado) return "anulado";
    return confirmado(p) ? "confirmado" : "provisorio";
  }
  function tituloDocumento(p) {
    var e = estadoPagamento(p);
    if (e === "anulado") return "Recibo Anulado";
    if (e === "provisorio") return "Talão Provisório";
    return "Recibo de Pagamento";
  }

  /* ---- Anulação: exige motivo e guarda o valor original ------------------- */
  function anular(p, motivo, autor, agora) {
    if (!p) throw new Error("Pagamento não encontrado.");
    if (p.anulado) throw new Error("Este pagamento já está anulado.");
    motivo = String(motivo || "").trim();
    if (motivo.length < 5) throw new Error("Escreva o motivo da anulação (pelo menos 5 letras).");
    if (!autor) throw new Error("Falta indicar quem anula.");
    var o = JSON.parse(JSON.stringify(p));
    o.anulado = true;
    o.motivoAnulacao = motivo;
    o.anuladoPor = autor;
    o.anuladoEm = agora || new Date().toISOString();
    o.valorOriginal = num(p.valorPago);
    o.valorPago = 0;
    if (o.itens && o.itens.length) o.itens = o.itens.map(function (it) {
      var c = Object.assign({}, it); c.valorOriginal = num(it.valorPago); c.valorPago = 0; return c;
    });
    return o;
  }

  /* ---- Repetidos: o mesmo pagamento não entra duas vezes ------------------ */
  function segundos(a, b) {
    var x = Date.parse(a), y = Date.parse(b);
    if (isNaN(x) || isNaN(y)) return Infinity;
    return Math.abs(x - y) / 1000;
  }
  function repetido(pagamentos, novo, janelaSeg) {
    janelaSeg = janelaSeg == null ? 120 : janelaSeg;
    for (var i = 0; i < (pagamentos || []).length; i++) {
      var p = pagamentos[i];
      if (p.anulado || (novo.id && p.id === novo.id)) continue;
      if (novo.chaveOperacao && p.chaveOperacao === novo.chaveOperacao) return p;
      if (novo.referencia && p.referencia && String(novo.referencia).trim() === String(p.referencia).trim() &&
          num(p.valorPago) === num(novo.valorPago) && p.formaPagamento === novo.formaPagamento) return p;
      if (p.estudanteId === novo.estudanteId && num(p.valorPago) === num(novo.valorPago) &&
          (p.emolumento || "") === (novo.emolumento || "") && (p.mesReferencia || "") === (novo.mesReferencia || "") &&
          (p.formaPagamento || "") === (novo.formaPagamento || "") && segundos(p.data, novo.data) <= janelaSeg) return p;
    }
    return null;
  }

  /* ---- Movimentos de caixa ------------------------------------------------ */
  // Entradas: pagamentos confirmados. Saídas: despesas, devoluções e bónus de indicação pagos.
  function movimentos(o) {
    o = o || {};
    var de = o.de || "", ate = o.ate || "", un = o.unidade || "";
    var m = [];
    function cabe(d, u) { d = dia(d); return (!de || d >= de) && (!ate || d <= ate) && (!un || u === un); }
    (o.pagamentos || []).forEach(function (p) {
      if (!cabe(p.data, p.unidade)) return;
      var base = { data: p.data, unidade: p.unidade || "", forma: p.formaPagamento || "", ref: p.recibo || p.talao || p.id, quem: p.funcionario || "", estudanteId: p.estudanteId || "", descricao: (p.estudanteNome || "") + " · " + (p.emolumento || "") };
      if (p.anulado) m.push(Object.assign(base, { tipo: "anulado", valor: 0, valorOriginal: num(p.valorOriginal) || num(p.valorPago) }));
      else m.push(Object.assign(base, { tipo: confirmado(p) ? "entrada" : "por_confirmar", valor: num(p.valorPago) }));
    });
    (o.registos || []).forEach(function (r) {
      if (r.anulado) return; // um movimento anulado fica no histórico e não conta
      // Dinheiro já recebido que muda de sítio (caixa → banco): não é receita nem despesa.
      if (r.tipo === "transferencia" && cabe(r.data, r.unidade)) m.push({ data: r.data, tipo: "transferencia", valor: num(r.valor), unidade: r.unidade || "", forma: (r.origem || "") + " → " + (r.destino || ""), ref: r.comprovativo || "Transferência interna", quem: r.criadoPor || "", descricao: "Transferência interna" });
      if (r.tipo === "despesa" && cabe(r.data, r.unidade)) m.push({ data: r.data, tipo: "despesa", valor: num(r.valor), unidade: r.unidade || "", forma: r.forma || "", ref: r.comprovativo || "Despesa", quem: r.criadoPor || "", descricao: (r.categoria || "") + " · " + (r.descricao || "") });
      if (r.tipo === "devolucao" && cabe(r.data, r.unidade)) m.push({ data: r.data, tipo: "devolucao", valor: num(r.valor), unidade: r.unidade || "", forma: r.forma || "", ref: r.reciboOrigem || "Devolução", quem: r.autorizadoPor || "", estudanteId: r.estudanteId || "", descricao: "Devolução · " + (r.motivo || "") });
      if (r.tipo === "indicacao" && r.estado === "Pago" && cabe(r.dataPagamento, r.unidade)) m.push({ data: r.dataPagamento, tipo: "bonus", valor: num(r.valorBonus), unidade: r.unidade || "", forma: r.forma || "", ref: "Indicação", quem: r.pagoPor || r.criadoPor || "", descricao: "Bónus de indicação · " + (r.quemIndicou || "") + " → " + (r.indicado || ""), comprovativo: r.comprovativo || "" });
    });
    m.sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; });
    return m;
  }
  function caixa(movs) {
    var t = { entradas: 0, porConfirmar: 0, despesas: 0, devolucoes: 0, bonus: 0, transferencias: 0, anuladosOriginal: 0, saldo: 0, porUnidade: {}, porForma: {}, porDia: {} };
    (movs || []).forEach(function (x) {
      var u = x.unidade || "—";
      var pu = t.porUnidade[u] = t.porUnidade[u] || { entradas: 0, saidas: 0, porConfirmar: 0 };
      var pd = t.porDia[dia(x.data)] = t.porDia[dia(x.data)] || { entradas: 0, saidas: 0 };
      if (x.tipo === "entrada") { t.entradas += x.valor; pu.entradas += x.valor; pd.entradas += x.valor; t.porForma[x.forma || "—"] = (t.porForma[x.forma || "—"] || 0) + x.valor; }
      else if (x.tipo === "por_confirmar") { t.porConfirmar += x.valor; pu.porConfirmar += x.valor; }
      else if (x.tipo === "transferencia") t.transferencias += x.valor;
      else if (x.tipo === "anulado") t.anuladosOriginal += num(x.valorOriginal);
      else {
        if (x.tipo === "despesa") t.despesas += x.valor; else if (x.tipo === "devolucao") t.devolucoes += x.valor; else t.bonus += x.valor;
        pu.saidas += x.valor; pd.saidas += x.valor;
      }
    });
    t.saidas = t.despesas + t.devolucoes + t.bonus;
    t.saldo = t.entradas - t.saidas;
    return t;
  }

  /* ---- Programa de indicação ------------------------------------------------ */
  // Pendente → Aprovada (Direcção, com a inscrição do indicado confirmada) → Paga (sai do caixa).
  function validarIndicacao(r, todas) {
    if (!String(r.quemIndicou || "").trim()) return "Indique quem indicou.";
    if (!r.indicadoId && !String(r.indicado || "").trim()) return "Indique o estudante indicado.";
    if (!(num(r.valorBonus) > 0)) return "O bónus tem de ser maior que zero.";
    if (r.quemIndicouId && r.quemIndicouId === r.indicadoId) return "Ninguém se pode indicar a si próprio.";
    var rep = (todas || []).filter(function (x) { return x.tipo === "indicacao" && !x.anulado && x.id !== r.id && r.indicadoId && x.indicadoId === r.indicadoId; })[0];
    return rep ? "Este estudante já tem uma indicação registada (" + rep.quemIndicou + "). Só há um bónus por inscrição." : "";
  }
  function podeAprovarIndicacao(r, inscricaoConfirmada) {
    if (r.estado && r.estado !== "Pendente") return "Esta indicação já está " + String(r.estado).toLowerCase() + ".";
    return inscricaoConfirmada ? "" : "A inscrição do estudante indicado ainda não está confirmada.";
  }

  /* ---- Reconciliação: somas por caminhos diferentes têm de dar o mesmo ---- */
  function reconciliar(o) {
    var movs = movimentos({ pagamentos: o.pagamentos, registos: o.registos });
    var c = caixa(movs);
    var porEst = 0, porItens = 0, semNumero = 0, numeros = {}, repetidos = [];
    var ests = {};
    (o.pagamentos || []).forEach(function (p) {
      if (!p.recibo) { if (!p.talao) semNumero++; }
      else { if (numeros[p.recibo]) repetidos.push(p.recibo); numeros[p.recibo] = 1; }
      if (p.anulado || !confirmado(p)) return;
      ests[p.estudanteId || "—"] = (ests[p.estudanteId || "—"] || 0) + num(p.valorPago);
      porItens += (p.itens && p.itens.length) ? p.itens.reduce(function (s, it) { return s + num(it.valorPago); }, 0) : num(p.valorPago);
    });
    Object.keys(ests).forEach(function (k) { porEst += ests[k]; });
    var porUn = 0, porForma = 0, porDia = 0;
    Object.keys(c.porUnidade).forEach(function (k) { porUn += c.porUnidade[k].entradas; });
    Object.keys(c.porForma).forEach(function (k) { porForma += c.porForma[k]; });
    Object.keys(c.porDia).forEach(function (k) { porDia += c.porDia[k].entradas; });
    var difs = {
      porEstudante: porEst - c.entradas, porUnidade: porUn - c.entradas, porForma: porForma - c.entradas,
      porDia: porDia - c.entradas, porLinhasDoRecibo: porItens - c.entradas
    };
    var ok = Object.keys(difs).every(function (k) { return difs[k] === 0; }) && !repetidos.length && !semNumero;
    return { ok: ok, total: c.entradas, diferencas: difs, recibosRepetidos: repetidos, semNumero: semNumero, caixa: c };
  }

  /* ---- Preço por configurar ----------------------------------------------- */
  // Um curso do catálogo sem mensalidade definida não gera cobranças nem aceita mensalidades.
  function precoDoCurso(curso, valorPadrao) {
    if (!curso) return { valor: num(valorPadrao), porConfigurar: !(num(valorPadrao) > 0) };
    var v = num(curso.valorMensalidade);
    return v > 0 ? { valor: v, porConfigurar: false } : { valor: 0, porConfigurar: true };
  }

  /* ---- Stock --------------------------------------------------------------- */
  function saldoStock(itemId, movs) {
    return (movs || []).filter(function (m) { return m.tipo === "stock_mov" && m.itemId === itemId; })
      .reduce(function (s, m) { return s + (m.sentido === "Saída" ? -1 : 1) * num(m.quantidade); }, 0);
  }

  return {
    estadoPagamento: estadoPagamento, tituloDocumento: tituloDocumento, anular: anular, repetido: repetido,
    movimentos: movimentos, caixa: caixa, reconciliar: reconciliar, precoDoCurso: precoDoCurso, saldoStock: saldoStock,
    validarIndicacao: validarIndicacao, podeAprovarIndicacao: podeAprovarIndicacao
  };
});
