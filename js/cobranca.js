/* Cobrança mensal do Centro de Formação — cálculo puro (sem navegador nem base
   de dados). Regras decididas pelo Director a 31 Dez 2026
   (ver docs/decisoes-estagios-portal.md):
   - 18 mensalidades seguidas; a 1.ª vence no dia 10 do mês seguinte ao início das aulas.
   - Se o dia 10 cair ao fim de semana ou num feriado, o prazo passa para o primeiro dia útil seguinte.
   - Depois do prazo: multa fixa, que se repete todos os meses enquanto a mensalidade
     estiver por pagar, e bloqueio (aulas, provas, colocação em estágio).
   - Só se paga a mensalidade inteira; pode pagar-se vários meses adiantados.
   - Só conta o pagamento confirmado. O pagamento registado e por confirmar não
     gera multa nova nem bloqueia: aparece como "A aguardar confirmação".
   - 2 mensalidades em atraso: estudante suspenso.
   - Matrícula trancada: deixam de se gerar mensalidades; a dívida anterior mantém-se. */
(function (root) {
  "use strict";

  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
  function parse(s) {
    var m = String(s || "").slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  // Dia 10 do mês (ano, mês 0-11), em YYYY-MM-DD.
  function vencimento(ano, mes) { return ymd(new Date(ano, mes, 10)); }

  // Último dia para pagar sem multa: o dia 10 ou, se cair ao sábado, ao domingo ou
  // num feriado, o primeiro dia útil seguinte. `feriados` é uma lista de "YYYY-MM-DD".
  function limite(ano, mes, feriados) {
    var d = new Date(ano, mes, 10);
    var fer = feriados || [];
    for (var i = 0; i < 15; i++) {
      var dow = d.getDay(); // 0 = domingo, 6 = sábado
      if (dow === 6 || dow === 0 || fer.indexOf(ymd(d)) >= 0) d.setDate(d.getDate() + 1);
      else break;
    }
    return ymd(d);
  }

  // Número de multas de uma mensalidade (do mês ano/mes) contadas até à data `ate`:
  // 1 quando passa o prazo do próprio mês, mais 1 por cada prazo mensal seguinte ultrapassado.
  function contarMultas(ano, mes, ate, feriados) {
    if (!ate) return 0;
    var n = 0;
    for (var k = 0; k < 240; k++) {
      if (ate > limite(ano, mes + k, feriados)) n++; else break;
    }
    return n;
  }

  /* opts:
       inicioAulas  "YYYY-MM-DD" (obrigatório)
       hoje         "YYYY-MM-DD" (por omissão, a data de hoje)
       nMeses       18 por omissão
       valor        valor da mensalidade (12500 por omissão)
       multa        valor de cada multa (2000 por omissão)
       trancadoEm   "YYYY-MM-DD" ou vazio
       feriados     ["YYYY-MM-DD", ...] — contam como fim de semana para o prazo
       pagamentos   [{ data, meses, confirmado }] — cada um paga `meses` mensalidades inteiras
       multasPagas  valor de multas já pago e confirmado
       limiteSuspensao  mensalidades em atraso que suspendem (2 por omissão)
       precoDe      (opcional) função (n, vencimento, quando) → { valor, porConfigurar }: preço de
                    cada mês segundo a tabela de preços (js/precos.js). Com ela, cada pagamento traz
                    `valor` (Kz) e `quando` em vez de `meses`, e cobre meses inteiros ao preço
                    conhecido no momento em que foi feito. */
  function plano(opts) {
    opts = opts || {};
    var inicio = parse(opts.inicioAulas);
    var hoje = String(opts.hoje || ymd(new Date())).slice(0, 10);
    var nMeses = opts.nMeses == null ? 18 : Number(opts.nMeses);
    var valor = opts.valor == null ? 12500 : Number(opts.valor);
    var multa = opts.multa == null ? 2000 : Number(opts.multa);
    var trancado = opts.trancadoEm ? String(opts.trancadoEm).slice(0, 10) : "";
    var feriados = opts.feriados || [];
    var limSusp = opts.limiteSuspensao == null ? 2 : Number(opts.limiteSuspensao);
    var itens = [];
    var vazio = {
      itens: itens, emAtraso: 0, aguardarConfirmacao: 0, dividaMensalidades: 0, multasGeradas: 0,
      multasPagas: 0, dividaMultas: 0, total: 0, bloqueado: false, suspenso: false, proximoVencimento: ""
    };
    if (!inicio || !(nMeses > 0)) return vazio;

    for (var i = 0; i < nMeses; i++) {
      var d = new Date(inicio.getFullYear(), inicio.getMonth() + 1 + i, 1);
      var venc = vencimento(d.getFullYear(), d.getMonth());
      if (trancado && venc > trancado) break; // trancada: não se geram mais mensalidades
      var pr = opts.precoDe ? opts.precoDe(i + 1, venc, "") : null;
      itens.push({
        n: i + 1, ano: d.getFullYear(), mes: d.getMonth(), vencimento: venc,
        limite: limite(d.getFullYear(), d.getMonth(), feriados), valor: pr ? pr.valor : valor,
        semExcepcao: pr && pr.semExcepcao != null ? pr.semExcepcao : pr ? pr.valor : valor, natureza: (pr && pr.natureza) || "",
        estado: !pr ? "" : pr.porConfigurar ? "Preço por configurar" : pr.valor > 0 ? "" : "Isento", pagoEm: "", multas: 0, valorMulta: 0
      });
    }

    // Aplica os pagamentos às mensalidades mais antigas primeiro, por ordem de data.
    var pags = (opts.pagamentos || []).filter(function (p) { return p && (opts.precoDe ? Number(p.valor) > 0 : Number(p.meses) > 0); })
      .slice().sort(function (a, b) { return String(a.data || "") < String(b.data || "") ? -1 : 1; });
    var idx = 0;
    pags.forEach(function (p) {
      var dataP = String(p.data || hoje).slice(0, 10);
      if (opts.precoDe) {
        var resto = Number(p.valor);
        for (; idx < itens.length; idx++) {
          var m = itens[idx];
          if (m.estado) continue; // isento ou sem preço: não recebe pagamentos
          var c = opts.precoDe(m.n, m.vencimento, p.quando || p.data);
          var custo = c && c.valor > 0 ? c.valor : m.valor;
          if (resto < custo) break; // só mensalidades inteiras
          resto -= custo;
          m.valor = custo; // fica o preço a que foi paga
          if (c && c.valor > 0) { m.semExcepcao = c.semExcepcao == null ? c.valor : c.semExcepcao; m.natureza = c.natureza || ""; }
          m.pagoEm = dataP;
          m.estado = p.confirmado ? "Paga" : "A aguardar confirmação";
          m.multas = contarMultas(m.ano, m.mes, dataP, feriados);
        }
        return;
      }
      for (var k = 0; k < Number(p.meses) && idx < itens.length; k++, idx++) {
        var it = itens[idx];
        it.pagoEm = dataP;
        it.estado = p.confirmado ? "Paga" : "A aguardar confirmação";
        it.multas = contarMultas(it.ano, it.mes, dataP, feriados); // a multa pára na data do pagamento
      }
    });

    var emAtraso = 0, aguardar = 0, divMens = 0, multasGeradas = 0, proximo = "";
    itens.forEach(function (it) {
      if (!it.estado) {
        if (hoje > it.limite) { it.estado = "Em atraso"; it.multas = contarMultas(it.ano, it.mes, hoje, feriados); emAtraso++; }
        else { it.estado = "A vencer"; if (!proximo) proximo = it.vencimento; }
      }
      if (it.estado === "A aguardar confirmação") aguardar++;
      it.valorMulta = it.multas * multa;
      multasGeradas += it.valorMulta;
      // Entra na dívida o que já venceu e não está confirmado como pago.
      if (it.estado === "Em atraso" || (it.estado === "A aguardar confirmação" && hoje >= it.vencimento)) divMens += it.valor;
    });

    var multasPagas = Math.min(Number(opts.multasPagas) || 0, multasGeradas);
    var divMultas = multasGeradas - multasPagas;
    return {
      itens: itens,
      emAtraso: emAtraso,
      aguardarConfirmacao: aguardar,
      dividaMensalidades: divMens,
      multasGeradas: multasGeradas,
      multasPagas: multasPagas,
      dividaMultas: divMultas,
      total: divMens + divMultas,
      bloqueado: emAtraso > 0,
      suspenso: emAtraso >= limSusp,
      proximoVencimento: proximo
    };
  }

  /* Conta do estudante: uma só conta para a ficha, o extracto e o portal.
     o = { plano          resultado de plano()
           itensNaoGerados  mensalidades que a matrícula trancada deixou de gerar
           inscricao      { valor, semExcepcao, natureza }
           linhas         [{ tipo: "mensalidade"|"multa"|"inscricao"|"anterior"|"falta"|"extra", valor, confirmado }]
           saldoAnterior, faltas   valores cobrados (antes de pagamentos)
           descontoFicha  desconto fixo em Kz escrito na ficha
           devolucoes     dinheiro devolvido ao estudante
           devolvidoExtra parte devolvida de emolumentos adicionais: deixa de ser cobrada }
     Regra que tem de bater certo ao kwanza:
       saldo = base - naoGerado + emolumentosAdicionais + multas + faltas + saldoAnterior
               - descontos - bolsas - (pagos - devolucoes - porImputar)
       saldo = vencida + futuras + aConfirmar
     `vencida` é o que já se pode cobrar; `futuras` são mensalidades cujo prazo ainda não passou.
     Um mês já vencido e pago por confirmar continua em `vencida` até a Direcção confirmar. */
  function contaCorrente(o) {
    var p = o.plano, ins = o.inscricao || { valor: 0 }, rec = {}, pagos = 0, pendentes = 0;
    function n(v) { return Number(v) || 0; }
    (o.linhas || []).forEach(function (l) {
      var r = rec[l.tipo] = rec[l.tipo] || { conf: 0, pend: 0 };
      if (l.confirmado) { r.conf += n(l.valor); pagos += n(l.valor); } else { r.pend += n(l.valor); pendentes += n(l.valor); }
    });
    function de(t) { return rec[t] || { conf: 0, pend: 0 }; }
    var c = { base: 0, naoGerado: 0, emolumentosAdicionais: de("extra").conf + de("extra").pend, multas: p.multasGeradas, faltas: n(o.faltas), saldoAnterior: n(o.saldoAnterior),
      descontos: 0, bolsas: 0, pagos: pagos, devolucoes: n(o.devolucoes), porConfirmar: pendentes, porImputar: 0, vencida: 0, futuras: 0, aConfirmar: de("extra").pend, saldo: 0 };
    function preco(x) {
      var sem = x.semExcepcao == null ? n(x.valor) : n(x.semExcepcao), dif = sem - n(x.valor);
      c.base += sem;
      if (/bolsa/i.test(x.natureza || "")) c.bolsas += dif; else c.descontos += dif;
    }
    preco(ins);
    var pagas = 0;
    p.itens.forEach(function (i) {
      preco(i);
      if (i.estado === "Paga") pagas += i.valor;
      else if (i.estado === "A vencer") c.futuras += i.valor;
    });
    (o.itensNaoGerados || []).forEach(function (i) { var sem = i.semExcepcao == null ? n(i.valor) : n(i.semExcepcao); c.base += sem; c.naoGerado += sem; });
    c.vencida = p.total;
    // O que não está em atraso nem por vencer, mas foi entregue e falta confirmar.
    var aguardam = p.itens.reduce(function (s, i) { return s + (i.estado === "A aguardar confirmação" ? i.valor : 0); }, 0);
    c.aConfirmar += aguardam - (p.dividaMensalidades - p.itens.reduce(function (s, i) { return s + (i.estado === "Em atraso" ? i.valor : 0); }, 0));
    function parcela(valor, r, comPendente) { // dívida simples: abate o confirmado; o por confirmar só se for a inscrição
      var a = Math.min(valor, r.conf), b = comPendente ? Math.min(valor - a, r.pend) : 0;
      c.porImputar += r.conf - a; c.aConfirmar += b; c.vencida += valor - a - b;
    }
    var dx = Math.min(n(o.devolvidoExtra), de("extra").conf, c.devolucoes);
    c.emolumentosAdicionais -= dx;
    parcela(n(ins.valor), de("inscricao"), true);
    parcela(c.saldoAnterior, de("anterior"), false);
    parcela(c.faltas, de("falta"), false);
    c.porImputar += de("mensalidade").conf - pagas + de("multa").conf - p.multasPagas - (c.devolucoes - dx);
    // O desconto da ficha abate primeiro ao vencido e depois às prestações futuras.
    var d = n(o.descontoFicha), a = Math.min(d, c.vencida), b = Math.min(d - a, c.futuras);
    c.vencida -= a; c.futuras -= b; c.descontos += a + b;
    c.saldo = c.vencida + c.futuras + c.aConfirmar;
    c.diferenca = c.base - c.naoGerado + c.emolumentosAdicionais + c.multas + c.faltas + c.saldoAnterior - c.descontos - c.bolsas - (c.pagos - c.devolucoes - c.porImputar) - c.saldo;
    c.certo = c.diferenca === 0 && c.porImputar >= 0; // negativo: devolveu-se dinheiro que ainda conta como pago
    return c;
  }

  /* A conta em linhas para mostrar: os oito valores da Direcção aparecem sempre;
     os que os explicam só quando não são zero. Prestações futuras nunca são dívida. */
  function linhasConta(c) {
    function l(k, v, o) { return Object.assign({ k: k, v: v }, o || {}); }
    function se(k, v, o) { return v ? [l(k, v, o)] : []; }
    return [].concat(
      [l("Valor base da formação", c.base, { porConfigurar: !!c.porConfigurar })], se("Mensalidades não geradas (matrícula trancada)", -c.naoGerado),
      [l("Emolumentos adicionais", c.emolumentosAdicionais)], se("Multas", c.multas), se("Faltas no estágio", c.faltas), se("Dívida anterior", c.saldoAnterior),
      [l("Descontos autorizados", -c.descontos || 0), l("Bolsas atribuídas", -c.bolsas || 0), l("Valores pagos", c.pagos, { tom: "ok" })],
      se("Devoluções", c.devolucoes), se("Pago a mais, por imputar", c.porImputar),
      [l("Dívida vencida", c.vencida, { tom: c.vencida > 0 ? "mau" : "ok", forte: true }), l("Prestações futuras", c.futuras, { nota: "ainda dentro do prazo" })],
      se("À espera de confirmação", c.aConfirmar, { tom: "aviso" }),
      [l("Saldo contratual", c.saldo, { forte: true, nota: "dívida vencida + prestações futuras" + (c.aConfirmar ? " + por confirmar" : "") })]);
  }

  var api = { plano: plano, contaCorrente: contaCorrente, linhasConta: linhasConta, limite: limite, vencimento: vencimento, contarMultas: contarMultas };
  root.MidasCobranca = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
