/* Portal do Estudante — monta o que UM estudante pode ver (cálculo puro).
   Recebe os dados em bruto desse estudante e devolve só o que o portal mostra.
   Regras: docs/decisoes-estagios-portal.md
   - só consulta; nunca dados de outros estudantes;
   - notas só publicadas, e ocultas enquanto houver mensalidade em atraso;
   - avisos só os que lhe dizem respeito. */
(function (root) {
  "use strict";

  function avisoParaMim(a, est, hospitais) {
    var tipo = a.alvoTipo || "todos";
    if (tipo === "todos") return true;
    if (tipo === "turma") return a.alvo === est.turma;
    if (tipo === "curso") return a.alvo === est.curso;
    if (tipo === "unidade") return a.alvo === est.unidade;
    if (tipo === "hospital") return hospitais.indexOf(a.alvo) >= 0;
    return false;
  }

  /* o = { est, plano, bloqueios, registos, regras (MidasRegras), cfg,
           contactoUnidade, dadosBancarios, lidos: [ids de avisos lidos] } */
  function construir(o) {
    var est = o.est || {};
    var plano = o.plano || { itens: [], emAtraso: 0, aguardarConfirmacao: 0, total: 0, dividaMultas: 0, dividaMensalidades: 0 };
    var regs = (o.registos || []);
    var R = o.regras;
    var cfg = o.cfg || {};
    var bloq = o.bloqueios || { notasOcultas: plano.emAtraso > 0 };
    var meus = function (tipo) { return regs.filter(function (r) { return r.tipo === tipo && r.estudanteId === est.id; }); };
    var nomeHospital = function (id) {
      var h = regs.filter(function (r) { return r.tipo === "hospital" && r.id === id; })[0];
      return h ? h.nome : "";
    };

    // ---- Estágio ----
    var colocacoes = meus("colocacao").map(function (c) {
      var pres = regs.filter(function (p) { return p.tipo === "presenca" && p.contexto === "estagio" && p.refId === c.id; });
      var f = R ? R.faltasEstagio(pres, cfg) : { faltas: 0, aCobrar: 0, suspenso: false, restam: 0 };
      var escala = regs.filter(function (e) {
        return e.tipo === "escala" && e.hospitalId === c.hospitalId && (e.estudantes || []).indexOf(est.id) >= 0;
      })[0];
      return {
        tipo: c.tipoEstagio, hospital: nomeHospital(c.hospitalId), hospitalId: c.hospitalId,
        inicio: c.inicio || "", fim: c.fim || "",
        estado: f.suspenso && c.estado !== "Concluído" ? "Suspenso" : (c.estado || "Colocado"),
        nota: c.notaPublicada ? c.nota : null,
        presentes: pres.filter(function (p) { return p.estado === "presente"; }).length,
        faltas: f.faltas, faltasACobrar: f.aCobrar, faltasRestantes: f.restam,
        escala: escala ? {
          dias: escala.dias || "", turno: escala.turno || "",
          pontoEncontro: escala.pontoEncontro || "", horaApresentacao: escala.horaApresentacao || ""
        } : null
      };
    });
    var meusHospitais = colocacoes.map(function (c) { return c.hospitalId; });

    // ---- Pagamentos ----
    var faltasValor = colocacoes.reduce(function (s, c) { return s + c.faltasACobrar; }, 0);
    var dividaPraticas = (o.praticas || []).reduce(function (s, p) { return s + p.divida; }, 0);
    var estadoPag = plano.emAtraso > 0 ? "Em atraso" : plano.aguardarConfirmacao > 0 ? "A aguardar confirmação"
      : (plano.dividaMultas + faltasValor + dividaPraticas) > 0 || (o.conta && o.conta.vencida > 0) ? "Valores por pagar" : "Em dia";
    var pagamentos = {
      estado: estadoPag,
      // O mesmo valor da conta: junta a dívida anterior e o que se deve além das mensalidades.
      total: o.conta ? o.conta.vencida : plano.total + faltasValor + dividaPraticas,
      praticas: (o.praticas || []).reduce(function (l, p) { return l.concat(p.itens.map(function (i) { return { modulo: p.modulo, competencia: i.competencia, estado: i.estado, valor: i.valor }; })); }, []),
      dividaMensalidades: plano.dividaMensalidades,
      dividaMultas: plano.dividaMultas,
      dividaFaltas: faltasValor,
      proximoVencimento: plano.proximoVencimento || "",
      mensalidades: plano.itens.map(function (it) {
        return { n: it.n, vencimento: it.vencimento, estado: it.estado, valor: it.valor, multa: it.valorMulta };
      }),
      // Tudo o que pagou: inscrição, estágios, documentos e mensalidades, do mais recente para o mais antigo.
      recibos: (o.pagamentos || []).filter(function (p) { return p.estudanteId === est.id; }).map(function (p) {
        return {
          recibo: p.recibo || p.talao || "", data: String(p.data || "").slice(0, 10), descricao: p.emolumento || p.tipoPagamento || "Pagamento",
          valor: Number(p.anulado ? p.valorOriginal : p.valorPago) || 0,
          estado: p.anulado ? "Anulado" : p.confirmado === false ? "A aguardar confirmação" : "Confirmado"
        };
      }).sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : a.recibo < b.recibo ? 1 : -1; }),
      conta: o.conta || null,
      dadosBancarios: o.dadosBancarios || null
    };

    // ---- Aulas práticas ----
    var praticas = regs.filter(function (r) { return r.tipo === "pratica" && r.turma === est.turma; }).map(function (p) {
      var pr = regs.filter(function (x) {
        return x.tipo === "presenca" && x.contexto === "pratica" && x.refId === p.id && x.estudanteId === est.id;
      })[0];
      return { data: p.data || "", modulo: p.modulo || "", conteudo: p.conteudo || "", presenca: pr ? pr.estado : "por fazer" };
    }).sort(function (a, b) { return a.data < b.data ? 1 : -1; });

    // ---- Notas (só publicadas; ocultas com mensalidade em atraso) ----
    var disciplinas = [];
    if (!bloq.notasOcultas) {
      disciplinas = meus("nota").filter(function (n) { return n.publicada; }).map(function (n) {
        var r = R ? R.notaDisciplina(n, cfg) : { final: null, estado: "" };
        return {
          modulo: n.modulo || "", disciplina: n.disciplina || "", p1: n.p1, p2: n.p2, exame: n.exame,
          recurso: n.recurso == null ? "" : n.recurso, final: r.final, estado: r.estado, publicadaEm: n.publicadaEm || ""
        };
      });
    }

    // ---- Calendário de provas, documentos e avisos ----
    var provas = regs.filter(function (r) { return r.tipo === "provas" && r.publicada && (!r.turma || r.turma === est.turma); })
      .map(function (p) { return { data: p.data || "", hora: p.hora || "", disciplina: p.disciplina || "", avaliacao: p.avaliacao || "" }; })
      .sort(function (a, b) { return a.data < b.data ? -1 : 1; });
    var documentos = meus("documento").map(function (d) { return { tipo: d.tipoDocumento, estado: d.estado }; });
    var lidos = o.lidos || [];
    var avisos = regs.filter(function (r) { return r.tipo === "aviso" && avisoParaMim(r, est, meusHospitais); })
      .map(function (a) { return { id: a.id, titulo: a.titulo || "", texto: a.texto || "", data: a.data || a.criadoEm || "", lido: lidos.indexOf(a.id) >= 0 }; })
      .sort(function (a, b) { return a.data < b.data ? 1 : -1; });

    var DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
    var horario = regs.filter(function (r) { return r.tipo === "horario" && r.turma === est.turma; }).map(function (h) { return { dia: h.dia, inicio: h.inicio, fim: h.fim, disciplina: h.disciplina || "", professor: h.professor || "", sala: h.sala || "" }; })
      .sort(function (a, b) { return (DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia)) || (a.inicio < b.inicio ? -1 : 1); });
    var indicacoes = regs.filter(function (r) { return r.tipo === "indicacao" && r.quemIndicouId === est.id && !r.anulado; }).map(function (r) { return { indicado: String(r.indicado || "").split(" ")[0], estado: r.estado || "Pendente", valor: Number(r.valorBonus) || 0 }; });
    return {
      horario: horario, indicacoes: indicacoes, modulosFeitos: (est.historicoModulos || []).map(function (h) { return { de: h.de, para: h.para, em: h.em }; }),
      estudante: {
        nome: est.nome || "", numero: est.matricula || "", curso: est.curso || "", unidade: est.unidade || "",
        horario: est.periodo || "", turma: est.turma || "", modulo: est.modulo || "", geracao: est.geracao || "",
        estado: est.estado || ""
      },
      bloqueado: plano.emAtraso > 0,
      pagamentos: pagamentos,
      estagios: colocacoes,
      praticas: praticas,
      notas: { ocultas: !!bloq.notasOcultas, disciplinas: disciplinas },
      provas: provas,
      documentos: documentos,
      avisos: avisos,
      contactoUnidade: o.contactoUnidade || ""
    };
  }

  var api = { construir: construir };
  root.MidasPortalModelo = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
