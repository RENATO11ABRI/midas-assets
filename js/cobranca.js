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

  var api = { plano: plano, limite: limite, vencimento: vencimento, contarMultas: contarMultas };
  root.MidasCobranca = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
