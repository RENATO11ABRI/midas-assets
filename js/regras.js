/* Regras académicas e de estágio do Centro de Formação — cálculo puro (sem
   navegador nem base de dados). Decisões do Director de 31 Dez 2026
   (ver docs/decisoes-estagios-portal.md). Os valores vêm das configurações;
   os que aqui estão são só os de omissão. */
(function (root) {
  "use strict";

  var PADRAO = {
    limiteFaltas: 3,          // faltas no estágio que suspendem o estágio
    valorFalta: 250,          // cobrança automática por falta
    descontoDelegado: 0.15,   // bata/uniforme, aula prática e estágios
    notaPositiva: 10,
    precos: {
      "Inscrição": 17500, "Observação": 22000, "Preliminar": 35000, "Curricular": 70000,
      "Uniforme": 20000, "Aula prática": 10000, "Fascículo": 18000,
      "Actualização de módulo": 10000, "Exame de recurso": 5500,
      "Segunda chamada": 5500, "Segunda via do cartão": 2500
    }
  };
  var COM_DESCONTO_DELEGADO = ["Observação", "Preliminar", "Curricular", "Uniforme", "Aula prática"];

  function cfg(c) {
    c = c || {};
    var o = {};
    Object.keys(PADRAO).forEach(function (k) { o[k] = c[k] == null ? PADRAO[k] : c[k]; });
    o.precos = Object.assign({}, PADRAO.precos, c.precos || {});
    return o;
  }

  // Preço de um artigo para um estudante; o delegado paga menos 15% nos artigos abrangidos.
  function preco(artigo, estudante, config) {
    var c = cfg(config);
    var base = Number(c.precos[artigo]) || 0;
    var delegado = !!(estudante && estudante.delegado);
    if (delegado && COM_DESCONTO_DELEGADO.indexOf(artigo) >= 0) return Math.round(base * (1 - c.descontoDelegado));
    return base;
  }

  /* Pode ser colocado num hospital?
     - estágio pago na totalidade e CONFIRMADO;
     - sem mensalidades em atraso (bloqueio);
     - estudante activo.
     `excepcao` (autorizada pela Direcção, com nome e nota) ultrapassa os bloqueios de pagamento. */
  function podeColocar(o) {
    o = o || {};
    var motivos = [];
    var est = o.estudante || {};
    if (est.estado && est.estado !== "activo" && est.estado !== "ativo") motivos.push("Estudante " + est.estado);
    var devido = o.preco == null ? preco(o.tipo, est, o.config) : Number(o.preco); // a tabela de preços, se existir, manda
    var pago = Number(o.pagoConfirmado) || 0;
    var exc = o.excepcao && o.excepcao.autorizadoPor && o.excepcao.nota;
    if (!exc) {
      if (pago < devido) motivos.push("Estágio por pagar (" + pago + " de " + devido + " Kz confirmados)");
      if (o.mensalidadesEmAtraso > 0) motivos.push("Mensalidade em atraso");
    }
    return { pode: motivos.length === 0, motivos: motivos, valorDevido: devido, porExcepcao: !!exc && (pago < devido || o.mensalidadesEmAtraso > 0) };
  }

  /* Faltas no estágio. `presencas`: [{ estado: "presente" | "falta" | "falta justificada" }].
     A falta justificada conta como as outras. Às 3 faltas o estágio fica suspenso. */
  function faltasEstagio(presencas, config) {
    var c = cfg(config);
    var faltas = (presencas || []).filter(function (p) {
      return p && (p.estado === "falta" || p.estado === "falta justificada");
    }).length;
    return {
      faltas: faltas,
      aCobrar: faltas * c.valorFalta,
      alerta: faltas >= c.limiteFaltas,
      suspenso: faltas >= c.limiteFaltas,
      restam: Math.max(0, c.limiteFaltas - faltas)
    };
  }

  /* Nota de uma disciplina: média de P1, P2 e exame (todos fazem exame).
     Abaixo de 10 vai a recurso; a nota do recurso substitui a final. */
  function notaDisciplina(n, config) {
    var c = cfg(config);
    n = n || {};
    var tem = function (v) { return v !== null && v !== undefined && v !== "" && !isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 20; };
    if (!tem(n.p1) || !tem(n.p2) || !tem(n.exame)) {
      return { media: null, final: null, estado: "Em curso", recurso: false };
    }
    var media = Math.round(((Number(n.p1) + Number(n.p2) + Number(n.exame)) / 3) * 10) / 10;
    if (media >= c.notaPositiva) return { media: media, final: media, estado: "Aprovado", recurso: false };
    if (!tem(n.recurso)) return { media: media, final: media, estado: "Recurso", recurso: true };
    var rec = Number(n.recurso);
    return { media: media, final: rec, estado: rec >= c.notaPositiva ? "Aprovado" : "Reprovado", recurso: true };
  }

  /* Passagem ao módulo seguinte: actualização paga, sem mensalidades em atraso,
     estágio do módulo concluído e positiva a todas as disciplinas. */
  function podePassarModulo(o) {
    o = o || {};
    var motivos = [];
    if (!o.actualizacaoPaga) motivos.push("Actualização de módulo por pagar");
    if (o.mensalidadesEmAtraso > 0) motivos.push("Mensalidade em atraso");
    if (!o.estagioConcluido) motivos.push("Estágio do módulo por concluir");
    var notas = o.notas || [];
    var negativas = notas.filter(function (r) { return r.estado !== "Aprovado"; }).length;
    if (!notas.length) motivos.push("Sem notas lançadas");
    else if (negativas) motivos.push(negativas + " disciplina(s) sem positiva");
    return { pode: motivos.length === 0, motivos: motivos };
  }

  // O que o estudante bloqueado não pode fazer, e se o portal mostra as notas.
  function bloqueios(mensalidadesEmAtraso, praticaPaga) {
    var b = mensalidadesEmAtraso > 0;
    return {
      aulas: b, provas: b, colocacaoEstagio: b,
      aulaPratica: b || !praticaPaga,
      notasOcultas: b
    };
  }

  // O certificado só passa a "pronto para levantar" a quem não tem dívidas.
  function podeLevantarCertificado(dividaTotal) { return !(Number(dividaTotal) > 0); }

  var api = {
    PADRAO: PADRAO, COM_DESCONTO_DELEGADO: COM_DESCONTO_DELEGADO, preco: preco, podeColocar: podeColocar, faltasEstagio: faltasEstagio,
    notaDisciplina: notaDisciplina, podePassarModulo: podePassarModulo, bloqueios: bloqueios,
    podeLevantarCertificado: podeLevantarCertificado
  };
  root.MidasRegras = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
