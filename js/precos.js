/* ==========================================================================
   precos.js — Tabela de preços da mensalidade (cálculo puro, sem ecrã nem base)
   - A Direcção define regras por curso e, se quiser, por módulo, geração e unidade;
     e excepções autorizadas para um estudante. Nada disto exige mexer no código.
   - Uma regra nasce «Por confirmar» e só conta depois de «Confirmada».
   - O preço de um mês é o que está em vigor no dia em que esse mês vence.
   - Um pagamento vale pelo preço conhecido no momento em que foi feito: mudar o
     preço nunca reabre meses já pagos.
   - Uma regra confirmada não se altera nem se apaga: revoga-se e cria-se outra.
   - Sem regra e sem mensalidade no curso: «Preço por configurar» (não se cobra).
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MidasPrecos = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function txt(v) { return String(v == null ? "" : v).trim(); }
  function dia(v) { return txt(v).slice(0, 10); }
  function dataOk(v) { return /^\d{4}-\d{2}-\d{2}$/.test(txt(v)) && !isNaN(Date.parse(v)); }
  // Momento em milissegundos; uma data sem hora vale até ao fim desse dia. Vazio = agora (sem limite).
  function momento(v) {
    var s = txt(v); if (!s) return Infinity;
    var t = Date.parse(s.length <= 10 ? s + "T23:59:59" : s);
    return isNaN(t) ? Infinity : t;
  }

  // Módulo a que pertence a n.ª mensalidade. Sem «meses por módulo» definido, não se adivinha.
  function moduloDoMes(n, mesesPorModulo) {
    var m = num(mesesPorModulo);
    return m > 0 ? String(Math.ceil(n / m)) : "";
  }

  // Quanto mais específica a regra, maior o peso. Excepção do estudante ganha a tudo;
  // depois módulo, geração e unidade, por esta ordem.
  function peso(r) { return (txt(r.estudanteId) ? 8 : 0) + (txt(r.modulo) ? 4 : 0) + (txt(r.geracao) ? 2 : 0) + (txt(r.unidade) ? 1 : 0); }

  function aplica(r, c) {
    if (r.estado !== "Confirmado" || txt(r.cursoId) !== txt(c.cursoId)) return false;
    if (txt(r.estudanteId) && txt(r.estudanteId) !== txt(c.estudanteId)) return false;
    if (txt(r.modulo) && txt(r.modulo) !== txt(c.modulo)) return false;
    if (txt(r.geracao) && txt(r.geracao).toLowerCase() !== txt(c.geracao).toLowerCase()) return false;
    if (txt(r.unidade) && txt(r.unidade) !== txt(c.unidade)) return false;
    var venc = dia(c.vencimento), quando = momento(c.quando);
    if (r.confirmadoEm && quando !== Infinity && momento(r.confirmadoEm) > quando) return false; // ainda não se conhecia
    if (dia(r.vigenteDe) > venc || (dia(r.vigenteAte) && dia(r.vigenteAte) < venc)) return false;
    if (r.revogadoEm && momento(r.revogadoEm) <= quando && venc >= dia(r.revogadoDesde || r.revogadoEm)) return false;
    return true;
  }
  function regraPara(regras, c) {
    return (regras || []).filter(function (r) { return aplica(r, c); }).sort(function (a, b) {
      return peso(b) - peso(a) || (dia(a.vigenteDe) < dia(b.vigenteDe) ? 1 : dia(a.vigenteDe) > dia(b.vigenteDe) ? -1 : 0) ||
        (txt(a.confirmadoEm) < txt(b.confirmadoEm) ? 1 : -1);
    })[0] || null;
  }

  // Mensalidade do próprio curso, com o histórico que a Direcção foi deixando.
  function precoBase(curso, vencimento, quando) {
    if (!curso || !(num(curso.valorMensalidade) > 0)) return 0;
    var h = curso.historicoPrecos || [], t = momento(quando), v = [];
    h.forEach(function (x, i) { v.push({ valor: num((x.antes || {}).valorMensalidade), de: i ? dia((x.antes || {}).vigenteDesde) : "", em: i ? h[i - 1].em : "" }); });
    v.push({ valor: num(curso.valorMensalidade), de: h.length ? dia(curso.vigenteDesde) : "", em: h.length ? h[h.length - 1].em : "" });
    v = v.filter(function (x) { return x.valor > 0; });
    var ok = v.filter(function (x) { return (!x.em || momento(x.em) <= t) && (!x.de || x.de <= dia(vencimento)); });
    return (ok.length ? ok[ok.length - 1] : v[0]).valor;
  }

  /* c = { curso, estudante, regras, n, vencimento, quando, mesesPorModulo } */
  function precoDoMes(c) {
    var e = c.estudante || {}, curso = c.curso || null;
    var r = curso ? regraPara(c.regras, {
      cursoId: curso.id, estudanteId: e.id, geracao: e.geracao, unidade: e.unidade,
      modulo: moduloDoMes(c.n, c.mesesPorModulo), vencimento: c.vencimento, quando: c.quando
    }) : null;
    if (r) return { valor: num(r.valor), origem: txt(r.estudanteId) ? "excepcao" : "regra", regraId: r.id || "", porConfigurar: false };
    var b = precoBase(curso, c.vencimento, c.quando);
    return { valor: b, origem: b ? "curso" : "", regraId: "", porConfigurar: !b };
  }

  // Devolve a frase do erro, ou "" se a regra pode ser guardada.
  function validar(r, regras, mesesPorModulo) {
    if (!txt(r.cursoId)) return "Escolha o curso.";
    var exc = !!txt(r.estudanteId);
    if (txt(r.valor) === "" || !isFinite(Number(r.valor)) || Number(r.valor) < 0) return "Indique o valor em Kz.";
    if (!exc && !(Number(r.valor) > 0)) return "O valor tem de ser maior que zero. Um curso sem preço fica «Preço por configurar».";
    if (!dataOk(r.vigenteDe)) return "Indique a data de entrada em vigor.";
    if (txt(r.vigenteAte) && (!dataOk(r.vigenteAte) || r.vigenteAte < r.vigenteDe)) return "A data final não pode ser anterior à data de entrada em vigor.";
    if (txt(r.modulo) && !(num(mesesPorModulo) > 0)) return "Antes de definir preços por módulo, indique quantos meses tem cada módulo.";
    if (exc && txt(r.motivo).length < 5) return "Uma excepção exige o motivo (pelo menos 5 letras).";
    var igual = (regras || []).filter(function (x) {
      return x.id !== r.id && !x.revogadoEm && dia(x.vigenteDe) === dia(r.vigenteDe) &&
        ["cursoId", "estudanteId", "modulo", "geracao", "unidade"].every(function (k) { return txt(x[k]).toLowerCase() === txt(r[k]).toLowerCase(); });
    })[0];
    return igual ? "Já existe um preço para este caso com a mesma data. Revogue-o antes de criar outro." : "";
  }

  return { precoDoMes: precoDoMes, regraPara: regraPara, precoBase: precoBase, moduloDoMes: moduloDoMes, validar: validar };
});
