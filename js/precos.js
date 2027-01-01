/* ==========================================================================
   precos.js — Tabela de preços: mensalidade e restantes artigos (cálculo puro, sem ecrã nem base)
   - A Direcção define regras por curso e, se quiser, por módulo, geração e unidade;
     e excepções autorizadas para um estudante (valor próprio ou desconto em %).
     Nos outros artigos (inscrição, estágios, uniforme…) o curso é facultativo.
     Nada disto exige mexer no código.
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

  var MENSALIDADE = "Mensalidade";
  function artigoDe(r) { return txt(r && r.artigo) || MENSALIDADE; }
  // Quanto mais específica a regra, maior o peso. Excepção do estudante ganha a tudo;
  // depois módulo, geração e unidade, por esta ordem.
  function peso(r) { return (txt(r.estudanteId) ? 16 : 0) + (txt(r.modulo) ? 8 : 0) + (txt(r.geracao) ? 4 : 0) + (txt(r.unidade) ? 2 : 0) + (txt(r.cursoId) ? 1 : 0); }

  function aplica(r, c) {
    if (r.estado !== "Confirmado" || artigoDe(r) !== artigoDe(c)) return false;
    if (txt(r.cursoId) ? txt(r.cursoId) !== txt(c.cursoId) : artigoDe(r) === MENSALIDADE) return false;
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

  // Excepção do estudante em percentagem: desconta ao preço que ele pagaria sem ela.
  function comDesconto(valor, r) { return Math.max(0, Math.round(num(valor) * (1 - num(r.desconto) / 100))); }
  function semEstudante(regras) { return (regras || []).filter(function (r) { return !txt(r.estudanteId); }); }

  /* Preço de um artigo que não é mensal.
     c = { artigo, curso, estudante: {id, unidade, geracao, modulo}, regras, base, hoje, data, quando }
     data = dia a que o preço se refere (o do primeiro pagamento, ou hoje); quando = momento em que se pagou.
     Uma excepção do estudante vale desde que esteja em vigor hoje, mesmo dada depois. */
  function precoArtigo(c) {
    var e = c.estudante || {}, q = { artigo: c.artigo, cursoId: (c.curso || {}).id, geracao: e.geracao, unidade: e.unidade, modulo: e.modulo, vencimento: c.data || c.hoje, quando: c.quando };
    var g = regraPara(semEstudante(c.regras), q), valor = g ? num(g.valor) : num(c.base);
    var x = txt(e.id) ? regraPara((c.regras || []).filter(function (r) { return txt(r.estudanteId); }), Object.assign({}, q, { estudanteId: e.id, vencimento: c.hoje, quando: "" })) : null;
    if (x) return { valor: num(x.desconto) > 0 ? comDesconto(valor, x) : num(x.valor), semExcepcao: valor, natureza: txt(x.natureza), origem: "excepcao", regraId: x.id || "" };
    return { valor: valor, semExcepcao: valor, origem: g ? "regra" : valor ? "base" : "", regraId: g ? g.id || "" : "" };
  }

  /* c = { curso, estudante, regras, n, vencimento, quando, mesesPorModulo } */
  function precoDoMes(c) {
    var e = c.estudante || {}, curso = c.curso || null;
    var r = curso ? regraPara(c.regras, {
      cursoId: curso.id, estudanteId: e.id, geracao: e.geracao, unidade: e.unidade,
      modulo: moduloDoMes(c.n, c.mesesPorModulo), vencimento: c.vencimento, quando: c.quando
    }) : null;
    if (r && num(r.desconto) > 0) {
      var b0 = precoDoMes(Object.assign({}, c, { regras: semEstudante(c.regras) }));
      return { valor: comDesconto(b0.valor, r), semExcepcao: b0.valor, natureza: txt(r.natureza), origem: "excepcao", regraId: r.id || "", porConfigurar: b0.porConfigurar };
    }
    if (r) {
      var exc = !!txt(r.estudanteId), b1 = exc ? precoDoMes(Object.assign({}, c, { regras: semEstudante(c.regras) })) : null;
      return { valor: num(r.valor), semExcepcao: b1 && !b1.porConfigurar ? b1.valor : num(r.valor), natureza: txt(r.natureza), origem: exc ? "excepcao" : "regra", regraId: r.id || "", porConfigurar: false };
    }
    var b = precoBase(curso, c.vencimento, c.quando);
    return { valor: b, semExcepcao: b, natureza: "", origem: b ? "curso" : "", regraId: "", porConfigurar: !b };
  }

  // Devolve a frase do erro, ou "" se a regra pode ser guardada.
  function validar(r, regras, mesesPorModulo) {
    var mensal = artigoDe(r) === MENSALIDADE, exc = !!txt(r.estudanteId), d = txt(r.desconto);
    if (mensal && !txt(r.cursoId)) return "Escolha o curso.";
    if (d && !exc) return "O desconto em percentagem é só para um estudante.";
    if (d && !(Number(d) > 0 && Number(d) <= 100)) return "O desconto tem de ser entre 1 e 100%.";
    if (d && txt(r.valor) !== "") return "Indique o valor ou o desconto, não os dois.";
    if (!d && (txt(r.valor) === "" || !isFinite(Number(r.valor)) || Number(r.valor) < 0)) return "Indique o valor em Kz.";
    if (!d && !exc && !(Number(r.valor) > 0)) return "O valor tem de ser maior que zero. Um curso sem preço fica «Preço por configurar».";
    if (!dataOk(r.vigenteDe)) return "Indique a data de entrada em vigor.";
    if (txt(r.vigenteAte) && (!dataOk(r.vigenteAte) || r.vigenteAte < r.vigenteDe)) return "A data final não pode ser anterior à data de entrada em vigor.";
    if (mensal && txt(r.modulo) && !(num(mesesPorModulo) > 0)) return "Antes de definir preços por módulo, indique quantos meses tem cada módulo.";
    if (exc && txt(r.motivo).length < 5) return "Uma excepção exige o motivo (pelo menos 5 letras).";
    var igual = (regras || []).filter(function (x) {
      return x.id !== r.id && artigoDe(x) === artigoDe(r) && !x.revogadoEm && dia(x.vigenteDe) === dia(r.vigenteDe) &&
        ["cursoId", "estudanteId", "modulo", "geracao", "unidade"].every(function (k) { return txt(x[k]).toLowerCase() === txt(r[k]).toLowerCase(); });
    })[0];
    return igual ? "Já existe um preço para este caso com a mesma data. Revogue-o antes de criar outro." : "";
  }

  return { MENSALIDADE: MENSALIDADE, artigoDe: artigoDe, precoArtigo: precoArtigo, precoDoMes: precoDoMes, regraPara: regraPara, precoBase: precoBase, moduloDoMes: moduloDoMes, validar: validar };
});
