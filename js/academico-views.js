/* ==========================================================================
   academico-views.js — Área da equipa: confirmação de pagamentos, situação
   dos estudantes, estágios, escalas, presenças, aulas práticas, notas,
   documentos, avisos e excepções.
   Regras e permissões: docs/decisoes-estagios-portal.md
   ========================================================================== */
(function (window) {
  "use strict";
  var U = window.U, C = window.C, D = window.MidasData, V = window.V, R = window.MidasRegras;
  if (!V || !D) return;

  var st = V._acadState = { tab: "", pres: { contexto: "aula", ref: "", data: "" }, notas: { turma: "", modulo: "1", disciplina: "" }, busca: "" };

  /* ---- Permissões -------------------------------------------------------- */
  // Em modo local (sem contas online) quem entra é a Direcção.
  function perfil() { return window.MidasPerfil ? window.MidasPerfil.atual() : (window.MidasUsers ? ((D.auth() || {}).perfil || "secretaria") : "admin"); }
  var DIRECCAO = ["admin", "directora"];
  var PODE = {
    confirmar: DIRECCAO, colocar: DIRECCAO, escalas: DIRECCAO, avisos: DIRECCAO, excepcoes: DIRECCAO,
    publicarNotas: DIRECCAO, config: DIRECCAO, hospitais: DIRECCAO,
    presencaEstagio: DIRECCAO.concat(["coordenador", "coordenador_estagios"]),
    presencaAula: DIRECCAO.concat(["delegado"]),
    praticas: DIRECCAO.concat(["coordenador", "coordenador_estagios"]),
    lancarNotas: DIRECCAO.concat(["professor"]),
    documentos: DIRECCAO.concat(["secretaria"]),
    verValores: DIRECCAO.concat(["secretaria", "financeiro"]),
    turmas: DIRECCAO.concat(["secretaria", "coordenador"])
  };
  function pode(a) { return (PODE[a] || []).indexOf(perfil()) >= 0; }
  var TABS = [
    ["confirmar", "Confirmar pagamentos", ["admin", "directora", "secretaria", "financeiro"]],
    ["turmas", "Turmas", ["admin", "directora", "secretaria", "coordenador", "professor"]],
    ["passagem", "Passagem de módulo", ["admin", "directora"]],
    ["situacao", "Situação", ["admin", "directora", "secretaria", "financeiro", "coordenador", "coordenador_estagios", "professor", "delegado"]],
    ["estagios", "Estágios", ["admin", "directora", "secretaria", "coordenador", "coordenador_estagios"]],
    ["escalas", "Escalas", ["admin", "directora", "secretaria", "coordenador", "coordenador_estagios"]],
    ["presencas", "Presenças", ["admin", "directora", "coordenador", "coordenador_estagios", "delegado"]],
    ["praticas", "Aulas práticas", ["admin", "directora", "coordenador", "coordenador_estagios"]],
    ["notas", "Notas e provas", ["admin", "directora", "professor"]],
    ["documentos", "Documentos", ["admin", "directora", "secretaria"]],
    ["avisos", "Avisos", ["admin", "directora"]],
    ["excepcoes", "Excepções", ["admin", "directora"]],
    ["config", "Regras e preços", ["admin", "directora"]]
  ];
  function tabsVisiveis() { var p = perfil(); return TABS.filter(function (t) { return t[2].indexOf(p) >= 0; }); }

  /* ---- Pequenos utilitários de ecrã -------------------------------------- */
  function kz(v) { return U.moeda(v); }
  function badge(txt, cls) { return '<span class="badge ' + (cls || "off") + '">' + U.esc(txt) + "</span>"; }
  function tabela(heads, linhas, vazio) {
    if (!linhas.length) return C.empty("", vazio || "Sem registos.");
    return '<div class="table-wrap"><table class="data"><thead><tr>' + heads.map(function (h) { return "<th>" + U.esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + linhas.map(function (l) { return "<tr>" + l.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") +
      "</tbody></table></div>";
  }
  function cartao(titulo, corpo, accoes) {
    return '<div class="card mb"><div class="card-head"><h3>' + U.esc(titulo) + "</h3><div>" + (accoes || "") + "</div></div>" + corpo + "</div>";
  }
  function btn(txt, accao, id, cls) {
    return '<button class="btn ' + (cls || "btn-light") + '" data-acad="' + accao + '"' + (id ? ' data-id="' + U.esc(id) + '"' : "") + ">" + U.esc(txt) + "</button>";
  }
  var COL = new Intl.Collator("pt");
  function estudantesOrdenados() {
    return D.estudantes().slice().sort(function (a, b) { return COL.compare(a.nome || "", b.nome || ""); });
  }
  function nomeEst(id) { var e = D.estudanteById(id); return e ? e.nome : "—"; }
  function nomeHosp(id) { var h = D.registoById(id); return h ? h.nome : "—"; }
  function hospitaisActivos() { return D.registos("hospital").filter(function (h) { return h.activo !== false; }); }

  /* ---- Formulário genérico em modal -------------------------------------- */
  function campoHTML(c, v) {
    var id = "af_" + c.k, req = c.req ? ' <span class="req">*</span>' : "";
    var lab = '<label for="' + id + '">' + U.esc(c.label) + req + "</label>";
    var val = v == null ? "" : v;
    var full = c.type === "textarea" || c.type === "checks" ? ' style="grid-column:1/-1"' : "";
    var inp;
    if (c.type === "select" || c.type === "estudante") {
      var ops = c.type === "estudante"
        ? estudantesOrdenados().map(function (e) { return [e.id, e.nome + " · " + (e.matricula || "")]; })
        : (c.options() || []).map(function (o) { return Array.isArray(o) ? o : [o, o]; });
      inp = '<select id="' + id + '" name="' + c.k + '"><option value="">—</option>' + ops.map(function (o) {
        return '<option value="' + U.esc(o[0]) + '"' + (String(o[0]) === String(val) ? " selected" : "") + ">" + U.esc(o[1]) + "</option>";
      }).join("") + "</select>";
    } else if (c.type === "textarea") {
      inp = '<textarea id="' + id + '" name="' + c.k + '" rows="3">' + U.esc(val) + "</textarea>";
    } else if (c.type === "checks") {
      var marcados = Array.isArray(val) ? val : [];
      var lista = c.options() || [];
      inp = '<div class="acad-checks">' + (lista.length ? lista.map(function (o) {
        return '<label class="acad-check"><input type="checkbox" name="' + c.k + '" value="' + U.esc(o[0]) + '"' +
          (marcados.indexOf(o[0]) >= 0 ? " checked" : "") + "> " + U.esc(o[1]) + "</label>";
      }).join("") : '<span class="help">Sem opções disponíveis.</span>') + "</div>";
    } else {
      inp = '<input id="' + id + '" name="' + c.k + '" type="' + (c.type || "text") + '" value="' + U.esc(val) + '"' +
        (c.type === "number" ? ' step="any" min="0"' : "") + ">";
    }
    return '<div class="field"' + full + ">" + lab + inp + (c.help ? '<span class="help">' + U.esc(c.help) + "</span>" : "") + "</div>";
  }
  function lerForm(campos, body) {
    var o = {};
    campos.forEach(function (c) {
      if (c.type === "checks") {
        o[c.k] = Array.prototype.slice.call(body.querySelectorAll('input[name="' + c.k + '"]:checked')).map(function (i) { return i.value; });
      } else {
        var el = body.querySelector('[name="' + c.k + '"]');
        var v = el ? el.value.trim() : "";
        o[c.k] = c.type === "number" && v !== "" ? Number(v) : v;
      }
    });
    return o;
  }
  // spec: { tipo, titulo, campos, validar(obj) -> erro | "", defaults }
  function abrirForm(spec, id) {
    var atual = id ? D.registoById(id) : Object.assign({}, spec.defaults || {});
    C.modal({
      title: (id ? "Editar " : "Novo ") + spec.titulo,
      body: '<form id="acadForm" class="form-grid">' + spec.campos.map(function (c) { return campoHTML(c, atual[c.k]); }).join("") +
        '</form><p id="acadErro" class="help" style="color:var(--danger);margin:10px 0 0"></p>',
      footer: '<button class="btn btn-light" id="acadCancel">Cancelar</button><button class="btn btn-primary" id="acadSave">Guardar</button>',
      onOpen: function (body) {
        document.getElementById("acadCancel").onclick = C.closeModal;
        document.getElementById("acadSave").onclick = function () {
          var o = lerForm(spec.campos, body);
          var falta = spec.campos.filter(function (c) { return c.req && (o[c.k] === "" || (Array.isArray(o[c.k]) && !o[c.k].length)); })[0];
          var erro = falta ? ("Preencha: " + falta.label) : (spec.validar ? spec.validar(o, atual) : "");
          if (erro) { document.getElementById("acadErro").textContent = erro; return; }
          var novo = Object.assign({}, atual, o, { tipo: spec.tipo });
          if (spec.antes) spec.antes(novo);
          var tipoNum = novo.numero ? "" : novo.tipo === "colocacao" ? "estagio" : novo.tipo === "documento" && novo.tipoDocumento === "Declaração" ? "declaracao" : "", bt = this;
          bt.disabled = true;
          (tipoNum ? D.alocarNumero(tipoNum) : Promise.resolve("")).then(function (n) {
            if (n) novo.numero = n;
            return tipoNum && !novo.id ? D.gravarNovoRegisto(novo) : D.saveRegisto(novo);
          }).then(function (r) {
            C.closeModal(); C.toast(tipoNum && r.numero ? "Guardado com o n.º " + r.numero + "." : "Guardado.", "ok"); V.acadRefresh();
          }).catch(function (e) { bt.disabled = false; var el = document.getElementById("acadErro"); if (el) el.textContent = e.message; });
        };
      }
    });
  }

  /* ---- Especificações dos registos simples -------------------------------- */
  var SPEC = {
    hospital: { tipo: "hospital", titulo: "hospital", pode: "hospitais", defaults: { activo: true },
      campos: [{ k: "nome", label: "Nome do hospital", req: true }, { k: "local", label: "Localização" }, { k: "contacto", label: "Pessoa de contacto" }] },
    escala: { tipo: "escala", titulo: "escala", pode: "escalas",
      campos: [
        { k: "hospitalId", label: "Hospital", type: "select", req: true, options: function () { return hospitaisActivos().map(function (h) { return [h.id, h.nome]; }); } },
        { k: "dias", label: "Dias", req: true, help: "Ex.: segunda a sexta; ou 1 dia de estágio e 3 de folga" },
        { k: "turno", label: "Turno", req: true, help: "Ex.: 07h–11h; turno de 24h" },
        { k: "horaApresentacao", label: "Hora de apresentação", type: "time" },
        { k: "pontoEncontro", label: "Ponto de encontro" },
        { k: "estudantes", label: "Estudantes desta escala (só os já colocados)", type: "checks",
          options: function () { return D.registos("colocacao").map(function (c) { return [c.estudanteId, nomeEst(c.estudanteId) + " · " + nomeHosp(c.hospitalId)]; }); } }
      ] },
    pratica: { tipo: "pratica", titulo: "aula prática", pode: "praticas",
      campos: [
        { k: "turma", label: "Turma", type: "select", req: true, options: function () { return D.turmasAcademicas().map(function (t) { return t.nome; }); } },
        { k: "modulo", label: "Módulo", type: "select", req: true, options: function () { return ["1", "2", "3"]; } },
        { k: "data", label: "Data", type: "date", req: true },
        { k: "professor", label: "Professor" },
        { k: "conteudo", label: "Conteúdo dado", type: "textarea", req: true }
      ] },
    documento: { tipo: "documento", titulo: "documento", pode: "documentos",
      campos: [
        { k: "estudanteId", label: "Estudante", type: "estudante", req: true },
        { k: "tipoDocumento", label: "Documento", type: "select", req: true, options: function () { return D.cfgAcademico().tiposDocumento; } },
        { k: "estado", label: "Estado", type: "select", req: true, options: function () { return D.cfgAcademico().estadosDocumento; } },
        { k: "nota", label: "Observação" }
      ],
      validar: function (o) {
        if (o.tipoDocumento === "Certificado" && (o.estado === "Pronto para levantar" || o.estado === "Entregue")) {
          var e = D.estudanteById(o.estudanteId);
          if (e && !R.podeLevantarCertificado(D.situacao(e).divida)) return "Este estudante tem dívidas. O certificado só fica pronto para levantar sem dívidas.";
        }
        return "";
      } },
    aviso: { tipo: "aviso", titulo: "aviso", pode: "avisos", defaults: { alvoTipo: "todos" },
      campos: [
        { k: "titulo", label: "Título", req: true },
        { k: "alvoTipo", label: "Para quem", type: "select", req: true, options: function () { return [["todos", "Todos"], ["turma", "Uma turma"], ["curso", "Um curso"], ["unidade", "Uma unidade"], ["hospital", "Um hospital"]]; } },
        { k: "alvo", label: "Turma, curso, unidade ou hospital", help: "Deixe vazio se for para todos. Para hospital, escolha em Estágios o nome exacto." },
        { k: "texto", label: "Texto do aviso", type: "textarea", req: true }
      ],
      validar: function (o) {
        if (o.alvoTipo !== "todos" && !o.alvo) return "Indique a turma, o curso, a unidade ou o hospital.";
        if (/homologad|reconhecid[oa] oficial|emprego garantido/i.test(o.titulo + " " + o.texto)) return "O aviso não pode falar em reconhecimento oficial, homologação ou emprego garantido.";
        return "";
      },
      antes: function (o) {
        if (!o.data) o.data = D.now();
        if (o.alvoTipo === "hospital") { var h = D.registos("hospital").filter(function (x) { return x.nome === o.alvo; })[0]; if (h) o.alvo = h.id; }
      } },
    excepcao: { tipo: "excepcao", titulo: "excepção", pode: "excepcoes", defaults: { activa: "sim" },
      campos: [
        { k: "estudanteId", label: "Estudante", type: "estudante", req: true },
        { k: "regra", label: "Regra de que fica dispensado", req: true, help: "Ex.: fazer a prova com mensalidade em atraso; troca de hospital" },
        { k: "nota", label: "Motivo", type: "textarea", req: true },
        { k: "ate", label: "Válida até", type: "date" }
      ],
      antes: function (o) { o.autorizadoPor = (D.auth() && (D.auth().nome || D.auth().user)) || "Direcção"; o.activa = true; if (!o.data) o.data = D.now(); } },
    turma: { tipo: "turma", titulo: "turma", pode: "turmas", defaults: { modulo: "1" },
      campos: [
        { k: "nome", label: "Nome da turma", req: true, help: "Ex.: Enfermagem · Manhã I · Zango 2 · Geração 2026" },
        { k: "curso", label: "Curso", type: "select", req: true, options: function () { return D.cursosOrdenados().map(function (c) { return c.nome; }); } },
        { k: "unidade", label: "Unidade", type: "select", req: true, options: function () { return (D.load().unidades || []).slice(); } },
        { k: "periodo", label: "Horário", type: "select", req: true, options: function () { return (D.load().periodos || []).slice(); } },
        { k: "modulo", label: "Módulo actual", type: "select", req: true, options: function () { return ["1", "2", "3"]; } },
        { k: "geracao", label: "Geração", help: "Ex.: Midas27. Serve para os preços por geração." },
        { k: "inicioAulas", label: "Início das aulas", type: "date", req: true, help: "A primeira mensalidade vence no dia 10 do mês seguinte." },
        { k: "professor", label: "Professor(es)" },
        { k: "estudantes", label: "Estudantes desta turma", type: "checks",
          options: function () { return estudantesOrdenados().filter(function (e) { return !window.MidasPerfil || window.MidasPerfil.daMinhaUnidade(e.unidade); }).map(function (e) { return [e.id, e.nome + " · " + (e.curso || "") + " · " + (e.unidade || "")]; }); } },
        { k: "delegadoId", label: "Delegado da turma", type: "estudante" }
      ],
      validar: function (o, atual) {
        var outra = D.registos("turma").filter(function (x) { return x.nome === o.nome && x.id !== (atual || {}).id; })[0];
        if (outra) return "Já existe uma turma com este nome.";
        if (o.delegadoId && (o.estudantes || []).indexOf(o.delegadoId) < 0) return "O delegado tem de ser um estudante desta turma.";
        return "";
      },
      // A turma passa para a ficha de cada estudante: nome, início das aulas, módulo e delegado.
      antes: function (o) {
        var ids = o.estudantes || [];
        D.estudantes().forEach(function (e) {
          var dentro = ids.indexOf(e.id) >= 0;
          // Quem já passou de módulo não volta atrás por se editar a turma: isso faz-se em Passagem de módulo.
          if (dentro) { var del = e.id === o.delegadoId, passou = (e.historicoModulos || []).length; var novo = { turma: o.nome, inicioAulas: passou ? e.inicioAulas : o.inicioAulas, modulo: passou ? e.modulo : o.modulo, delegado: del }; if (o.geracao) novo.geracao = o.geracao;
            if (Object.keys(novo).some(function (k) { return e[k] !== novo[k]; })) { Object.assign(e, novo); D.saveEstudante(e); } }
          else if (e.turma === o.nome) { e.turma = ""; e.delegado = false; D.saveEstudante(e); }
        });
      } },
    provas: { tipo: "provas", titulo: "prova no calendário", pode: "publicarNotas",
      campos: [
        { k: "turma", label: "Turma (vazio = todas)", type: "select", options: function () { return D.turmasAcademicas().map(function (t) { return t.nome; }); } },
        { k: "disciplina", label: "Disciplina", req: true },
        { k: "avaliacao", label: "Avaliação", type: "select", req: true, options: function () { return ["P1", "P2", "Exame", "Recurso", "Segunda chamada"]; } },
        { k: "data", label: "Data", type: "date", req: true },
        { k: "hora", label: "Hora", type: "time" }
      ],
      antes: function (o) { o.publicada = true; } }
  };

  function accoesLinha(tipo, r) {
    if (!pode(SPEC[tipo].pode)) return "";
    return btn("Editar", "editar:" + tipo, r.id) + " " + btn("Remover", "remover", r.id);
  }

  /* ======================= ABAS ======================= */
  var ABA = {};

  ABA.turmas = function () {
    var linhas = D.registos("turma").sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); }).map(function (r) {
      var del = r.delegadoId ? nomeEst(r.delegadoId) : "—";
      return [U.esc(r.nome), U.esc(r.curso || ""), U.esc(r.unidade || ""), U.esc(r.periodo || ""), "Módulo " + U.esc(r.modulo || "1"),
        U.esc(U.dataPT ? U.dataPT(r.inicioAulas) : r.inicioAulas), (r.estudantes || []).length + " estudantes", U.esc(r.professor || "—"), U.esc(del), accoesLinha("turma", r)];
    });
    return cartao("Turmas", tabela(["Turma", "Curso", "Unidade", "Horário", "Módulo", "Início", "Estudantes", "Professor", "Delegado", ""], linhas, "Ainda não há turmas criadas."),
      pode("turmas") ? btn("Criar turma", "novo:turma", "", "btn-primary") : "");
  };

  /* ---- Passagem de módulo: individual e por turma ---- */
  ABA.passagem = function () {
    var p = st.passagem = st.passagem || { turma: "", modulo: "" }, ts = D.turmasAcademicas();
    if (!ts.some(function (t) { return t.nome === p.turma; })) p.turma = ts.length ? ts[0].nome : "";
    var t = ts.filter(function (x) { return x.nome === p.turma; })[0], es = (t ? t.estudantes : []).filter(function (e) { return e.estado !== "concluído" && (!p.modulo || String(e.modulo || "1") === p.modulo); });
    var barra = '<div class="toolbar"><div class="field"><label>Turma</label><select id="acadPasTurma">' + ts.map(function (x) { return "<option" + (x.nome === p.turma ? " selected" : "") + ">" + U.esc(x.nome) + "</option>"; }).join("") + '</select></div>' +
      '<div class="field"><label>Módulo</label><select id="acadPasMod"><option value="">Todos</option>' + ["1", "2", "3"].map(function (m) { return "<option" + (m === p.modulo ? " selected" : "") + ">" + m + "</option>"; }).join("") + "</select></div></div>";
    var podem = 0, linhas = es.map(function (e) {
      var a = D.avaliarPassagem(e); if (a.pode) podem++;
      var ap = a.notas.filter(function (n) { return n.estado === "Aprovado"; }).length;
      return ['<input type="checkbox" class="acad-pas" value="' + U.esc(e.id) + '"' + (a.pode ? " checked" : " disabled") + ' aria-label="Escolher ' + U.esc(e.nome) + '">', U.esc(e.nome) + '<br><small class="help">' + U.esc(e.matricula || "") + "</small>",
        a.conclusao ? "3 → conclusão" : a.de + " → " + a.para, ap + " de " + Math.max(a.notas.length, D.disciplinasPrevistas(e.curso, a.de).length) + " com positiva", U.esc(a.tipoEstagio + ": " + a.estagio), kz(a.divida), a.valor ? kz(a.valor) : "—",
        a.pode ? badge("Pode passar", "ok") : badge("Não pode", "danger") + "<br><small>" + U.esc(a.motivos.join("; ")) + "</small>" + (a.avisos.length ? '<br><small class="help">' + U.esc(a.avisos.join("; ")) + "</small>" : ""),
        a.pode ? btn(a.conclusao ? "Concluir" : "Passar", "passar", e.id, "btn-primary") : btn("Autorizar excepção", "passarExc", e.id)];
    });
    var hist = D.registos("passagem").slice().sort(function (a, b) { return String(a.registadoEm) < String(b.registadoEm) ? 1 : -1; }).slice(0, 50).map(function (r) {
      return [U.dataPT(r.em), U.esc(r.estudante), U.esc(r.curso), U.esc(r.de + " → " + r.para), r.cumpria ? badge("Cumpria tudo", "ok") : badge("Por autorização", "warn") + "<br><small>" + U.esc(r.autorizacao + " — faltava: " + (r.faltava || []).join("; ")) + "</small>", U.esc(r.por)]; });
    return cartao("Passagem de módulo", barra + '<p class="help">Exige actualização paga e confirmada, mensalidades e práticas em dia, estágio do módulo concluído e positiva às disciplinas. Notas, pagamentos e módulos anteriores ficam guardados.</p>' +
      tabela(["", "Estudante", "Passagem", "Notas", "Estágio", "Dívida", "Actualização", "Situação", ""], linhas, "Sem estudantes nesta turma e módulo."), podem ? btn("Passar os escolhidos", "passarTurma", "", "btn-primary") : "") +
      cartao("Histórico de passagens", tabela(["Data", "Estudante", "Curso", "Módulo", "Requisitos", "Autorizou"], hist, "Ainda não houve passagens."));
  };
  function passarVarios(ids, autorizacao) {
    var ok = 0, falhas = [];
    return ids.reduce(function (p, id) { return p.then(function () { return D.passarModulo(id, { autorizacao: autorizacao }).then(function () { ok++; }, function (e) { falhas.push(nomeEst(id) + ": " + e.message); }); }); }, Promise.resolve()).then(function () {
      C.toast(ok + " estudante(s) passaram." + (falhas.length ? " " + falhas.length + " não: " + falhas.slice(0, 3).join(" · ") : ""), falhas.length ? "err" : "ok"); V.acadRefresh(); return { ok: ok, falhas: falhas };
    });
  }

  ABA.confirmar = function () {
    var cfg = D.cfgAcademico();
    var pend = D.pagamentosPorConfirmar();
    var linhas = pend.map(function (p) {
      return [U.esc(D.numeroDoc(p) || "—"), U.esc(p.estudanteNome || nomeEst(p.estudanteId)), U.esc(p.emolumento || p.categoria || ""),
        kz(p.valorPago), U.dataPT(p.data), U.esc(p.unidade || ""), U.esc(p.funcionario || ""),
        pode("confirmar") ? btn("Confirmar", "confirmarPag", p.id, "btn-primary") : badge("A aguardar a Direcção", "warn")];
    });
    var aviso = cfg.confirmacaoObrigatoria
      ? "Os pagamentos novos só contam depois de confirmados pelo Director ou pela Directora Administrativa."
      : "A confirmação ainda está desligada: os pagamentos contam logo que são registados.";
    var toggle = pode("config") ? btn(cfg.confirmacaoObrigatoria ? "Desligar confirmação obrigatória" : "Ligar confirmação obrigatória", "toggleConfirmacao") : "";
    return cartao("Pagamentos à espera de confirmação (" + pend.length + ")",
      '<p class="help" style="margin-top:0">' + U.esc(aviso) + "</p>" +
      tabela(["Recibo", "Estudante", "Emolumento", "Valor", "Data", "Unidade", "Registado por", ""], linhas, "Não há pagamentos por confirmar."), toggle);
  };

  ABA.situacao = function () {
    var q = D._normNome(st.busca), POR = 100;
    var mostraValores = pode("verValores");
    var linhas = [];
    // Mostra uma página de cada vez: com 10.000 estudantes, desenhar tudo demorava 3,6 s.
    var lista = estudantesOrdenados().filter(function (e) { return !q || D._normNome(e.nome + " " + (e.matricula || "") + " " + D.turmaDe(e)).indexOf(q) >= 0; });
    if (st.sitFiltro) lista = lista.filter(function (e) { var s = D.situacao(e), p = s.plano; return st.sitFiltro === "atraso" ? p.emAtraso > 0 : st.sitFiltro === "suspenso" ? s.suspenso : st.sitFiltro === "aguardar" ? p.aguardarConfirmacao > 0 : D.dividaVencida(e) === 0; });
    var total = lista.length, paginas = Math.max(1, Math.ceil(total / POR)); st.sitPag = Math.min(Math.max(1, st.sitPag || 1), paginas);
    lista.slice((st.sitPag - 1) * POR, st.sitPag * POR).forEach(function (e) {
      var s = D.situacao(e), p = s.plano, vencida = D.dividaVencida(e);
      var estado = s.suspenso ? badge("Suspenso", "danger") : s.bloqueado ? badge("Bloqueado", "danger")
        : p.aguardarConfirmacao ? badge("A aguardar confirmação", "warn") : s.excepcao ? badge("Com excepção", "info")
        : p.dividaMultas > 0 ? badge("Multas por pagar", "warn") : s.praticasEmAtraso ? badge("Práticas por pagar", "warn") : vencida > 0 ? badge("Com dívida", "warn") : badge("Em dia", "ok");
      var linha = [U.esc(e.nome) + '<br><small class="help">' + U.esc(e.matricula || "") + "</small>", U.esc(D.turmaDe(e)), estado, String(p.emAtraso)];
      if (mostraValores) {
        linha.push(kz(p.dividaMensalidades), kz(p.dividaMultas), kz(s.dividaPraticas || 0), kz(Math.max(0, vencida - p.total - (s.dividaPraticas || 0))), "<strong>" + kz(vencida) + "</strong>");
        var tel = e.whatsapp || e.contacto;
        var msg = "Olá, " + e.nome + ". Aqui é a Secretaria do Grupo Midas Angola. " + (p.emAtraso
          ? "Tem " + p.emAtraso + " mensalidade(s) em atraso, no total de " + kz(p.total) + " com multa. Regularize para voltar às aulas e às provas."
          : "Lembramos que a mensalidade vence no dia 10" + (p.proximoVencimento ? " (" + U.dataPT(p.proximoVencimento) + ")" : "") + ". Depois do prazo há multa de " + kz(D.cfgAcademico().valorMulta) + ".");
        linha.push(tel ? '<a class="btn btn-light" target="_blank" rel="noopener" href="' + U.esc(U.whatsappURL(tel, msg)) + '">' + (p.emAtraso ? "Avisar" : "Lembrar") + "</a>" : "");
      }
      linhas.push(linha);
    });
    var heads = ["Estudante", "Turma", "Situação", "Em atraso"].concat(mostraValores ? ["Mensalidades", "Multas", "Práticas", "Outros", "Vencido", "WhatsApp"] : []);
    return cartao("Situação dos estudantes",
      '<div class="toolbar"><div class="search-box"><input id="acadBusca" placeholder="Pesquisar por nome, número ou turma…" value="' + U.esc(st.busca) + '"></div><div class="field"><label>Mostrar</label><select id="acadSitFiltro">' +
      [["", "Todos"], ["atraso", "Com mensalidade em atraso"], ["suspenso", "Suspensos"], ["aguardar", "A aguardar confirmação"], ["dia", "Sem dívida"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === (st.sitFiltro || "") ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div></div>" +
      '<div id="acadSitTable">' + tabela(heads, linhas, "Sem estudantes.") + "</div>" +
      '<div class="toolbar"><span class="help">' + (total ? ((st.sitPag - 1) * POR + 1) + "–" + Math.min(total, st.sitPag * POR) + " de " + total + " estudantes" : "") + "</span>" + (paginas > 1 ? (st.sitPag > 1 ? btn("Anteriores", "sitPag", String(st.sitPag - 1)) : "") + " " + (st.sitPag < paginas ? btn("Seguintes", "sitPag", String(st.sitPag + 1)) : "") : "") + "</div>");
  };

  ABA.estagios = function () {
    var hosp = D.registos("hospital");
    var hospHTML = tabela(["Hospital", "Localização", "Contacto", perfil() === "secretaria" ? "Estagiários da sua unidade" : "Estagiários", ""], hosp.map(function (h) {
      var n = D.registos("colocacao").filter(function (c) { return c.hospitalId === h.id && c.estado !== "Concluído" && c.estado !== "Desistiu"; }).length;
      return [U.esc(h.nome), U.esc(h.local || ""), U.esc(h.contacto || ""), String(n), accoesLinha("hospital", h)];
    }), "Ainda não há hospitais. Acrescente o primeiro.");
    var cols = D.registos("colocacao").map(function (c) {
      var f = D.faltasDe(c.id);
      var estado = f.suspenso && c.estado !== "Concluído" ? badge("Suspenso (" + f.faltas + " faltas)", "danger") : badge(c.estado || "Colocado", c.estado === "Concluído" ? "ok" : "info");
      var nota = c.nota === "" || c.nota == null ? "—" : (U.esc(String(c.nota)) + (c.notaPublicada ? "" : " (por publicar)"));
      return [U.esc(c.numero || "—"), U.esc(nomeEst(c.estudanteId)), U.esc(c.tipoEstagio || ""), U.esc(nomeHosp(c.hospitalId)),
        U.dataPT(c.inicio) + " – " + U.dataPT(c.fim), estado, String(f.faltas), nota,
        pode("colocar") ? btn("Estado e nota", "colocacaoEstado", c.id) : ""];
    });
    return cartao("Hospitais", hospHTML, pode("hospitais") ? btn("Novo hospital", "novo:hospital", "", "btn-primary") : "") +
      cartao("Estudantes colocados", tabela(["N.º do processo", "Estudante", "Tipo", "Hospital", "Período", "Estado", "Faltas", "Nota", ""], cols, "Ainda não há estudantes colocados."),
        (pode("colocar") ? btn("Colocar estudante", "colocar", "", "btn-primary") + " " : "") + btn("Lista para o hospital (sem telefones)", "listaEstagio"));
  };

  ABA.escalas = function () {
    var linhas = D.registos("escala").map(function (e) {
      return [U.esc(nomeHosp(e.hospitalId)), U.esc(e.dias || ""), U.esc(e.turno || ""), U.esc(e.horaApresentacao || ""), U.esc(e.pontoEncontro || ""),
        String((e.estudantes || []).length), accoesLinha("escala", e)];
    });
    return cartao("Escalas por hospital", tabela(["Hospital", "Dias", "Turno", "Apresentação", "Ponto de encontro", "Estudantes", ""], linhas, "Ainda não há escalas."),
      pode("escalas") ? btn("Nova escala", "novo:escala", "", "btn-primary") : "");
  };

  ABA.presencas = function () {
    var p = st.pres;
    if (!p.data) p.data = U.hoje();
    var ctxs = [];
    if (pode("presencaAula")) ctxs.push(["aula", "Aula"], ["pratica", "Aula prática"]);
    if (pode("presencaEstagio")) ctxs.push(["estagio", "Estágio"]);
    if (!ctxs.length) return cartao("Presenças", C.empty("", "O seu perfil não marca presenças."));
    if (!ctxs.some(function (c) { return c[0] === p.contexto; })) p.contexto = ctxs[0][0];
    var refs = p.contexto === "aula" ? D.turmasAcademicas().map(function (t) { return [t.nome, t.nome]; })
      : p.contexto === "pratica" ? D.registos("pratica").map(function (x) { return [x.id, U.dataPT(x.data) + " · " + x.turma + " · módulo " + x.modulo]; })
      : hospitaisActivos().map(function (h) { return [h.id, h.nome]; });
    if (!refs.some(function (r) { return r[0] === p.ref; })) p.ref = refs.length ? refs[0][0] : "";
    var sel = function (id, ops, val) {
      return '<select id="' + id + '">' + ops.map(function (o) { return '<option value="' + U.esc(o[0]) + '"' + (o[0] === val ? " selected" : "") + ">" + U.esc(o[1]) + "</option>"; }).join("") + "</select>";
    };
    var barra = '<div class="toolbar">' +
      '<div class="field"><label>O quê</label>' + sel("acadPresCtx", ctxs, p.contexto) + "</div>" +
      '<div class="field"><label>' + (p.contexto === "aula" ? "Turma" : p.contexto === "pratica" ? "Aula prática" : "Hospital") + "</label>" + sel("acadPresRef", refs, p.ref) + "</div>" +
      '<div class="field"><label>Data</label><input type="date" id="acadPresData" value="' + U.esc(p.data) + '"></div></div>';
    var linhas = linhasPresenca();
    var corpo = !p.ref ? C.empty("", "Não há nada para marcar aqui ainda.") : !linhas.length ? C.empty("", "Sem estudantes nesta lista.") :
      tabela(["Estudante", "Situação", "Presença"], linhas.map(function (l) {
        var radios = ["presente", "falta", "falta justificada"].map(function (v) {
          return '<label class="acad-check"><input type="radio" name="pr_' + U.esc(l.chave) + '" value="' + v + '"' + (l.estado === v ? " checked" : "") +
            (l.bloqueado && v === "presente" ? " disabled" : "") + "> " + (v === "presente" ? "Presente" : v === "falta" ? "Falta" : "Justificada") + "</label>";
        }).join(" ");
        return [U.esc(l.nome), l.bloqueado ? badge(l.motivo, "danger") : badge("Pode assistir", "ok"), radios];
      })) + '<div style="margin-top:14px">' + btn("Guardar presenças", "guardarPresencas", "", "btn-primary") + "</div>";
    return cartao("Presenças", barra + corpo);
  };
  // Linhas da lista de presenças do contexto escolhido.
  function linhasPresenca() {
    var p = st.pres, out = [];
    var jaMarcado = function (refId, estId) {
      var r = D.registos("presenca").filter(function (x) { return x.contexto === p.contexto && x.refId === refId && x.estudanteId === estId && x.data === p.data; })[0];
      return r ? r.estado : "";
    };
    if (p.contexto === "estagio") {
      D.registos("colocacao").filter(function (c) { return c.hospitalId === p.ref && c.estado !== "Concluído" && c.estado !== "Desistiu"; }).forEach(function (c) {
        var f = D.faltasDe(c.id);
        out.push({ chave: c.id, refId: c.id, estId: c.estudanteId, nome: nomeEst(c.estudanteId), estado: jaMarcado(c.id, c.estudanteId), bloqueado: f.suspenso, motivo: "Estágio suspenso" });
      });
      return out;
    }
    var turma = p.contexto === "aula" ? p.ref : ((D.registoById(p.ref) || {}).turma || "");
    var t = D.turmasAcademicas().filter(function (x) { return x.nome === turma; })[0];
    var dia = p.contexto === "pratica" ? String((D.registoById(p.ref) || {}).data || p.data).slice(0, 10) : p.data;
    var acesso = D.acessoAulas ? D.acessoAulas(dia, turma, function () { if (document.getElementById("acadPresData")) V.acadRefresh(); }) : undefined;
    (t ? t.estudantes : []).forEach(function (e) {
      if (acesso !== undefined) {
        // Sem resposta da base não se marca ninguém como presente às cegas.
        var a = acesso && acesso[e.id];
        out.push({ chave: e.id, refId: p.ref, estId: e.id, nome: e.nome, estado: jaMarcado(p.ref, e.id), bloqueado: !a || a.aulas_bloqueadas || (p.contexto === "pratica" && !a.praticas_livres),
          motivo: acesso === null ? "A confirmar…" : !a ? "Por confirmar com a Secretaria" : a.aulas_bloqueadas ? "Não pode assistir: encaminhar à Secretaria" : "Práticas por libertar: encaminhar à Secretaria" });
        return;
      }
      var s = D.situacao(e);
      var bloq = s.bloqueios.aulas || (p.contexto === "pratica" && !D.praticaLivre(e, (D.registoById(p.ref) || {}).data));
      var motivo = s.bloqueios.aulas ? "Mensalidade em atraso" : "Práticas por pagar";
      out.push({ chave: e.id, refId: p.ref, estId: e.id, nome: e.nome, estado: jaMarcado(p.ref, e.id), bloqueado: bloq, motivo: motivo });
    });
    return out;
  }

  ABA.praticas = function () {
    var linhas = D.registos("pratica").slice().sort(function (a, b) { return a.data < b.data ? 1 : -1; }).map(function (x) {
      var pres = D.registos("presenca").filter(function (p) { return p.contexto === "pratica" && p.refId === x.id && p.estado === "presente"; }).length;
      return [U.dataPT(x.data), U.esc(x.turma || ""), U.esc(x.modulo || ""), U.esc(x.professor || ""), U.esc(x.conteudo || ""), String(pres), accoesLinha("pratica", x)];
    });
    return cartao("Aulas práticas", tabela(["Data", "Turma", "Módulo", "Professor", "Conteúdo", "Presentes", ""], linhas, "Ainda não há aulas práticas registadas."),
      pode("praticas") ? btn("Registar aula prática", "novo:pratica", "", "btn-primary") : "");
  };

  ABA.notas = function () {
    var n = st.notas;
    var turmas = D.turmasAcademicas();
    if (!turmas.some(function (t) { return t.nome === n.turma; })) n.turma = turmas.length ? turmas[0].nome : "";
    var barra = '<div class="toolbar">' +
      '<div class="field"><label>Turma</label><select id="acadNotaTurma">' + turmas.map(function (t) { return '<option' + (t.nome === n.turma ? " selected" : "") + ">" + U.esc(t.nome) + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label>Módulo</label><select id="acadNotaMod">' + ["1", "2", "3"].map(function (m) { return "<option" + (m === n.modulo ? " selected" : "") + ">" + m + "</option>"; }).join("") + "</select></div>" +
      '<div class="field"><label>Disciplina</label><input id="acadNotaDisc" placeholder="Ex.: Anatomia" value="' + U.esc(n.disciplina) + '"></div>' +
      "<div>" + btn("Abrir pauta", "abrirPauta", "", "btn-light") + "</div></div>";
    var corpo = "";
    var t = turmas.filter(function (x) { return x.nome === n.turma; })[0];
    if (!n.disciplina) corpo = C.empty("", "Escolha a turma e o módulo e escreva a disciplina para abrir a pauta.");
    else if (!t) corpo = C.empty("", "Sem estudantes nesta turma.");
    else {
      var podeLancar = pode("lancarNotas");
      var publicadas = 0;
      var linhas = t.estudantes.map(function (e) {
        var reg = notaDe(e.id) || {};
        if (reg.publicada) publicadas++;
        var r = R.notaDisciplina(reg);
        var inp = function (k) {
          return '<input class="acad-nota" type="number" min="0" max="20" step="0.1" data-est="' + U.esc(e.id) + '" data-k="' + k + '" value="' +
            (reg[k] == null ? "" : U.esc(String(reg[k]))) + '"' + (podeLancar && (!reg.publicada || pode("publicarNotas")) ? "" : " disabled") + ">";
        };
        return [U.esc(e.nome), inp("p1"), inp("p2"), inp("exame"), inp("recurso"), r.final == null ? "—" : String(r.final),
          badge(r.estado, r.estado === "Aprovado" ? "ok" : r.estado === "Reprovado" ? "danger" : r.estado === "Recurso" ? "warn" : "off"),
          reg.publicada ? badge("Publicada", "ok") : badge("Por publicar", "off")];
      });
      corpo = tabela(["Estudante", "P1", "P2", "Exame", "Recurso", "Final", "Resultado", "Portal"], linhas) +
        '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">' +
        (podeLancar ? btn("Guardar notas", "guardarNotas", "", "btn-primary") : "") +
        (pode("publicarNotas") ? btn("Publicar esta pauta no portal", "publicarPauta") : '<span class="help">Só a Direcção publica as notas.</span>') + "</div>";
    }
    var provas = D.registos("provas").slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; }).map(function (x) {
      return [U.dataPT(x.data), U.esc(x.hora || ""), U.esc(x.turma || "Todas"), U.esc(x.disciplina || ""), U.esc(x.avaliacao || ""), accoesLinha("provas", x)];
    });
    return cartao("Pauta", barra + corpo) +
      cartao("Calendário de provas", tabela(["Data", "Hora", "Turma", "Disciplina", "Avaliação", ""], provas, "Ainda não há provas marcadas."),
        pode("publicarNotas") ? btn("Marcar prova", "novo:provas", "", "btn-primary") : "");
  };
  function notaDe(estId) {
    var n = st.notas;
    return D.registos("nota").filter(function (x) { return x.estudanteId === estId && x.modulo === n.modulo && x.turma === n.turma && D._normNome(x.disciplina) === D._normNome(n.disciplina); })[0];
  }

  ABA.documentos = function () {
    var linhas = D.registos("documento").map(function (d) {
      return [U.esc(d.numero || "—"), U.esc(nomeEst(d.estudanteId)), U.esc(d.tipoDocumento || ""), badge(d.estado || "", d.estado === "Entregue" ? "ok" : d.estado === "Pronto para levantar" ? "info" : "warn"),
        U.esc(d.nota || ""), accoesLinha("documento", d)];
    });
    return cartao("Certificados, declarações, carteiras e cartões", tabela(["N.º", "Estudante", "Documento", "Estado", "Observação", ""], linhas, "Ainda não há documentos registados."),
      pode("documentos") ? btn("Novo documento", "novo:documento", "", "btn-primary") : "");
  };

  ABA.avisos = function () {
    var linhas = D.registos("aviso").slice().sort(function (a, b) { return String(a.data) < String(b.data) ? 1 : -1; }).map(function (a) {
      var alvo = a.alvoTipo === "todos" ? "Todos" : a.alvoTipo === "hospital" ? "Hospital: " + nomeHosp(a.alvo) : a.alvoTipo + ": " + a.alvo;
      return [U.dataPT(a.data), U.esc(a.titulo || ""), U.esc(alvo), String((a.lidoPor || []).length), accoesLinha("aviso", a)];
    });
    return cartao("Avisos aos estudantes", tabela(["Data", "Título", "Para quem", "Leram", ""], linhas, "Ainda não há avisos."),
      pode("avisos") ? btn("Novo aviso", "novo:aviso", "", "btn-primary") : "");
  };

  ABA.excepcoes = function () {
    var linhas = D.registos("excepcao").map(function (x) {
      return [U.esc(nomeEst(x.estudanteId)), U.esc(x.regra || ""), U.esc(x.nota || ""), U.esc(x.autorizadoPor || ""), U.dataPT(x.data),
        x.activa === false ? badge("Terminada", "off") : badge("Activa", "info"),
        pode("excepcoes") && x.activa !== false ? btn("Terminar", "terminarExcepcao", x.id) : ""];
    });
    return cartao("Excepções autorizadas",
      '<p class="help" style="margin-top:0">Uma excepção dispensa um estudante dos bloqueios por pagamento. Não altera as regras gerais e fica registada com o motivo e o nome de quem autorizou.</p>' +
      tabela(["Estudante", "Regra", "Motivo", "Autorizou", "Data", "Estado", ""], linhas, "Não há excepções."),
      pode("excepcoes") ? btn("Nova excepção", "novo:excepcao", "", "btn-primary") : "");
  };

  ABA.config = function () {
    var c = D.cfgAcademico();
    var num = function (k, l, v) { return '<div class="field"><label>' + U.esc(l) + '</label><input type="number" min="0" step="any" name="' + k + '" value="' + U.esc(String(v)) + '"></div>'; };
    var precos = Object.keys(c.precos).map(function (k) {
      return '<div class="field"><label>' + U.esc(k) + ' (Kz)</label><input type="number" min="0" step="any" data-preco="' + U.esc(k) + '" value="' + U.esc(String(c.precos[k])) + '"></div>';
    }).join("");
    return cartao("Regras de cobrança e de estágio",
      '<form id="acadCfg" class="form-grid">' +
      num("valorMensalidade", "Mensalidade (Kz)", c.valorMensalidade) + num("valorMulta", "Multa por mês de atraso (Kz)", c.valorMulta) +
      num("nMensalidades", "Número de mensalidades", c.nMensalidades) + num("limiteSuspensao", "Mensalidades em atraso que suspendem", c.limiteSuspensao) +
      num("limiteFaltas", "Faltas que suspendem o estágio", c.limiteFaltas) + num("valorFalta", "Valor de cada falta (Kz)", c.valorFalta) +
      '<div class="field" style="grid-column:1/-1"><label>Feriados (uma data por linha, AAAA-MM-DD)</label><textarea name="feriados" rows="4">' + U.esc((c.feriados || []).join("\n")) + "</textarea>" +
      '<span class="help">Se o dia 10 cair num feriado, o prazo passa para o primeiro dia útil seguinte.</span></div>' +
      num("bonusIndicacao", "Bónus por inscrição indicada (Kz)", c.bonusIndicacao) +
      '<div class="fieldset-title" style="grid-column:1/-1">Preços</div>' + precos +
      '<div class="fieldset-title" style="grid-column:1/-1">Meses de aulas práticas por curso e módulo</div><p class="help" style="grid-column:1/-1;margin:0">Vazio = por configurar: recebe-se o pagamento, mas não se gera dívida. «Começa no mês» conta a partir do início do módulo.</p>' +
      D.cursosOrdenados().filter(function (x) { return Number(x.valorMensalidade) > 0 || D._mesesDuracao(x.duracao) === c.nMensalidades; }).map(function (x) { return ["1", "2", "3"].map(function (m) { var k = window.MidasModulos.chavePratica(x.nome, m), v = c.praticas[k] || {};
        return '<div class="field"><label>' + U.esc(x.nome + " · módulo " + m) + '</label><div style="display:flex;gap:6px"><input type="number" min="0" max="18" data-prat="' + U.esc(k) + '" placeholder="meses" aria-label="Meses" value="' + (v.meses == null ? "" : v.meses) + '"><input type="number" min="1" max="18" data-prat-ini="' + U.esc(k) + '" placeholder="começa no mês" aria-label="Começa no mês" value="' + (v.inicio || "") + '"></div></div>'; }).join(""); }).join("") + "</form>" +
      '<div style="margin-top:14px">' + btn("Guardar regras e preços", "guardarCfg", "", "btn-primary") + "</div>");
  };

  /* ======================= PÁGINA ======================= */
  V.academico = function () {
    var tabs = tabsVisiveis();
    if (!tabs.some(function (t) { return t[0] === st.tab; })) st.tab = tabs.length ? tabs[0][0] : "";
    var nav = '<div class="tabs">' + tabs.map(function (t) {
      return '<div class="tab' + (t[0] === st.tab ? " active" : "") + '" data-acad-tab="' + t[0] + '">' + U.esc(t[1]) + "</div>";
    }).join("") + "</div>";
    return C.pageHead("Académico e Estágios", "Pagamentos por confirmar, estágios, presenças, notas e avisos") +
      '<div id="acadRoot">' + nav + '<div id="acadBody">' + (st.tab ? ABA[st.tab]() : C.empty("", "Sem acesso.")) + "</div></div>";
  };
  if (D.desenharEmLote) D.desenharEmLote(V, ["academico"]);
  V.acadRefresh = function () {
    var root = document.getElementById("acadRoot");
    if (!root) return;
    var foco = document.activeElement && document.activeElement.id;
    var novo = document.createElement("div");
    novo.innerHTML = V.academico();
    root.innerHTML = novo.querySelector("#acadRoot").innerHTML;
    if (foco === "acadBusca") { var b = document.getElementById(foco); if (b) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); } }
  };

  /* ---- Acções ------------------------------------------------------------- */
  function colocar() {
    var cfg = D.cfgAcademico();
    var campos = [
      { k: "estudanteId", label: "Estudante", type: "estudante", req: true },
      { k: "tipoEstagio", label: "Tipo de estágio", type: "select", req: true, options: function () { return cfg.tiposEstagio; } },
      { k: "hospitalId", label: "Hospital", type: "select", req: true, options: function () { return hospitaisActivos().map(function (h) { return [h.id, h.nome]; }); } },
      { k: "inicio", label: "Data de início", type: "date", req: true },
      { k: "fim", label: "Data de fim", type: "date" }
    ];
    abrirForm({ tipo: "colocacao", titulo: "colocação em estágio", campos: campos, defaults: { estado: "Colocado" },
      validar: function (o) {
        var e = D.estudanteById(o.estudanteId);
        var jaTem = D.registos("colocacao").filter(function (c) { return c.estudanteId === o.estudanteId && c.tipoEstagio === o.tipoEstagio && c.estado !== "Desistiu"; })[0];
        if (jaTem) return "Este estudante já está colocado neste tipo de estágio. Um estudante colocado não muda de hospital (só por excepção da Direcção).";
        var av = D.avaliarColocacao(e, o.tipoEstagio);
        return av.pode ? "" : "Não pode ser colocado: " + av.motivos.join("; ") + ".";
      } });
  }
  function colocacaoEstado(id) {
    var c = D.registoById(id);
    C.modal({
      title: "Estado e nota do estágio — " + nomeEst(c.estudanteId),
      body: '<form class="form-grid"><div class="field"><label>Estado</label><select id="ceEstado">' +
        ["Colocado", "Em curso", "Concluído", "Desistiu"].map(function (s) { return "<option" + (s === (c.estado || "Colocado") ? " selected" : "") + ">" + s + "</option>"; }).join("") +
        '</select></div><div class="field"><label>Nota do estágio (0–20)</label><input id="ceNota" type="number" min="0" max="20" step="0.1" value="' + (c.nota == null ? "" : U.esc(String(c.nota))) + '"></div>' +
        '<div class="field" style="grid-column:1/-1"><label class="acad-check"><input type="checkbox" id="cePub"' + (c.notaPublicada ? " checked" : "") + "> Publicar a nota no portal do estudante</label></div></form>",
      footer: '<button class="btn btn-light" id="ceNo">Cancelar</button><button class="btn btn-primary" id="ceOk">Guardar</button>',
      onOpen: function () {
        document.getElementById("ceNo").onclick = C.closeModal;
        document.getElementById("ceOk").onclick = function () {
          var nota = document.getElementById("ceNota").value;
          c.estado = document.getElementById("ceEstado").value;
          c.nota = nota === "" ? "" : Math.max(0, Math.min(20, Number(nota)));
          c.notaPublicada = document.getElementById("cePub").checked && c.nota !== "";
          D.saveRegisto(c); C.closeModal(); C.toast("Guardado.", "ok"); V.acadRefresh();
        };
      }
    });
  }
  function guardarPresencas() {
    var p = st.pres, n = 0;
    linhasPresenca().forEach(function (l) {
      var el = document.querySelector('input[name="pr_' + l.chave + '"]:checked');
      if (!el) return;
      var ex = D.registos("presenca").filter(function (x) { return x.contexto === p.contexto && x.refId === l.refId && x.estudanteId === l.estId && x.data === p.data; })[0];
      var reg = ex || { tipo: "presenca", contexto: p.contexto, refId: l.refId, estudanteId: l.estId, data: p.data };
      if (reg.estado === el.value) return;
      reg.estado = el.value;
      D.saveRegisto(reg); n++;
    });
    C.toast(n ? n + " presença(s) guardada(s)." : "Nada para guardar.", "ok");
    V.acadRefresh();
  }
  function guardarNotas(publicar) {
    var n = st.notas, porEst = {};
    var fora = [].slice.call(document.querySelectorAll(".acad-nota")).filter(function (i) { var v = i.value.trim(); return v !== "" && !(Number(v) >= 0 && Number(v) <= 20); })[0];
    if (fora) { C.toast("Nota inválida: " + fora.value + ". As notas vão de 0 a 20. Nada foi guardado.", "err"); fora.focus(); return; }
    Array.prototype.forEach.call(document.querySelectorAll(".acad-nota"), function (i) {
      var o = porEst[i.getAttribute("data-est")] = porEst[i.getAttribute("data-est")] || {};
      var v = i.value.trim();
      o[i.getAttribute("data-k")] = v === "" ? "" : Math.max(0, Math.min(20, Number(v)));
    });
    var cont = 0;
    Object.keys(porEst).forEach(function (estId) {
      var reg = notaDe(estId);
      var v = porEst[estId];
      var vazio = ["p1", "p2", "exame", "recurso"].every(function (k) { return v[k] === ""; });
      if (!reg && vazio) return;
      reg = reg || { tipo: "nota", estudanteId: estId, turma: n.turma, modulo: n.modulo, disciplina: n.disciplina };
      ["p1", "p2", "exame", "recurso"].forEach(function (k) { reg[k] = v[k]; });
      if (publicar && !vazio) { reg.publicada = true; reg.publicadaEm = D.now(); }
      D.saveRegisto(reg); cont++;
    });
    C.toast(publicar ? "Pauta publicada no portal (" + cont + " estudantes)." : "Notas guardadas.", "ok");
    V.acadRefresh();
  }
  function listaEstagio() {
    var cols = D.registos("colocacao").filter(function (c) { return c.estado !== "Desistiu"; });
    var linhas = cols.map(function (c, i) {
      var e = D.estudanteById(c.estudanteId) || {};
      return [i + 1, e.nome || "", e.curso || "", c.tipoEstagio || "", nomeHosp(c.hospitalId), U.dataPT(c.inicio), U.dataPT(c.fim)];
    });
    // Sem número de telefone, por decisão da Direcção.
    var html = C.reportSheet("Lista de Estágio", "Centro de Formação Técnica em Saúde", ["N.º", "Nome", "Curso", "Tipo de estágio", "Hospital", "Início", "Fim"], linhas);
    C.modal({ title: "Lista de estágio", body: '<div id="acadLista">' + html + "</div>",
      footer: '<button class="btn btn-light" id="alFechar">Fechar</button><button class="btn btn-primary" id="alImp">Imprimir / PDF</button>',
      onOpen: function () {
        document.getElementById("alFechar").onclick = C.closeModal;
        document.getElementById("alImp").onclick = function () { U.printElement("acadLista", "Lista de Estágio"); };
      } });
  }
  function guardarCfg() {
    var f = document.getElementById("acadCfg");
    var o = { precos: {} };
    ["valorMensalidade", "valorMulta", "nMensalidades", "limiteSuspensao", "limiteFaltas", "valorFalta", "bonusIndicacao"].forEach(function (k) { o[k] = Number(f.querySelector('[name="' + k + '"]').value) || 0; });
    var fer = f.querySelector('[name="feriados"]').value.split(/\s+/).filter(Boolean);
    var mau = fer.filter(function (d) { return !/^\d{4}-\d{2}-\d{2}$/.test(d); })[0];
    if (mau) { C.toast("Data de feriado inválida: " + mau + ". Use AAAA-MM-DD.", "err"); return; }
    o.feriados = fer;
    Array.prototype.forEach.call(f.querySelectorAll("[data-preco]"), function (i) { o.precos[i.getAttribute("data-preco")] = Number(i.value) || 0; });
    o.praticas = {};
    Array.prototype.forEach.call(f.querySelectorAll("[data-prat]"), function (i) { var k = i.getAttribute("data-prat"), v = i.value.trim(); if (v !== "") o.praticas[k] = { meses: Number(v), inicio: Number(f.querySelector('[data-prat-ini="' + k + '"]').value) || 1 }; });
    D.saveCfgAcademico(o);
    C.toast("Regras e preços guardados.", "ok"); V.acadRefresh();
  }

  function onClick(ev) {
    var tab = ev.target.closest && ev.target.closest("[data-acad-tab]");
    if (tab) { st.tab = tab.getAttribute("data-acad-tab"); V.acadRefresh(); return; }
    var b = ev.target.closest && ev.target.closest("[data-acad]");
    if (!b) return;
    var a = b.getAttribute("data-acad"), id = b.getAttribute("data-id");
    if (a.indexOf("novo:") === 0) { var t = a.slice(5); if (pode(SPEC[t].pode)) abrirForm(SPEC[t]); return; }
    if (a.indexOf("editar:") === 0) { var t2 = a.slice(7); if (pode(SPEC[t2].pode)) abrirForm(SPEC[t2], id); return; }
    if (a === "remover") {
      var r = D.registoById(id);
      if (!r || !pode(SPEC[r.tipo].pode)) return;
      C.confirm("Remover este registo?", function () { D.deleteRegisto(id); C.toast("Removido.", "ok"); V.acadRefresh(); }, { danger: true, yes: "Remover" });
      return;
    }
    if (a === "confirmarPag" && pode("confirmar")) {
      Promise.resolve(D.confirmarPagamento(id)).then(function (p) { C.toast("Pagamento confirmado. Recibo " + (p ? p.recibo : "") + ".", "ok"); V.acadRefresh(); })
        .catch(function (e) { C.toast("O pagamento não foi confirmado: " + e.message, "err"); });
      return;
    }
    if (a === "toggleConfirmacao" && pode("config")) { D.saveCfgAcademico({ confirmacaoObrigatoria: !D.cfgAcademico().confirmacaoObrigatoria }); V.acadRefresh(); return; }
    if (a === "colocar" && pode("colocar")) { colocar(); return; }
    if (a === "colocacaoEstado" && pode("colocar")) { colocacaoEstado(id); return; }
    if (a === "sitPag") { st.sitPag = Number(id); V.acadRefresh(); return; }
    if (a === "passar" && pode("config")) { C.confirm("Passar " + nomeEst(id) + "? Fica registado no histórico.", function () { passarVarios([id]); }); return; }
    if (a === "passarTurma" && pode("config")) { var ids = Array.prototype.map.call(document.querySelectorAll(".acad-pas:checked"), function (i) { return i.value; }); if (!ids.length) { C.toast("Escolha pelo menos um estudante.", "err"); return; } C.confirm("Passar " + ids.length + " estudante(s)?", function () { passarVarios(ids); }); return; }
    if (a === "passarExc" && pode("config")) { var av = D.avaliarPassagem(D.estudanteById(id)); V.pedirMotivo("Autorizar passagem de " + nomeEst(id), "Falta: " + av.motivos.join("; ") + ". A passagem fica registada como excepção, com o seu nome.", "Autorizar e passar", function (m) { if (String(m).trim().length < 5) return { error: "Escreva o motivo." }; passarVarios([id], m); return {}; }, function () {}); return; }
    if (a === "listaEstagio") { listaEstagio(); return; }
    if (a === "guardarPresencas") { guardarPresencas(); return; }
    if (a === "abrirPauta") { st.notas.disciplina = (document.getElementById("acadNotaDisc").value || "").trim(); V.acadRefresh(); return; }
    if (a === "guardarNotas" && pode("lancarNotas")) { guardarNotas(false); return; }
    if (a === "publicarPauta" && pode("publicarNotas")) { guardarNotas(true); return; }
    if (a === "terminarExcepcao" && pode("excepcoes")) { var x = D.registoById(id); x.activa = false; D.saveRegisto(x); V.acadRefresh(); return; }
    if (a === "guardarCfg" && pode("config")) { guardarCfg(); return; }
  }
  function onChange(ev) {
    var id = ev.target.id;
    if (id === "acadPresCtx") { st.pres.contexto = ev.target.value; st.pres.ref = ""; V.acadRefresh(); }
    else if (id === "acadPresRef") { st.pres.ref = ev.target.value; V.acadRefresh(); }
    else if (id === "acadPresData") { st.pres.data = ev.target.value; V.acadRefresh(); }
    else if (id === "acadNotaTurma") { st.notas.turma = ev.target.value; V.acadRefresh(); }
    else if (id === "acadSitFiltro") { st.sitFiltro = ev.target.value; st.sitPag = 1; V.acadRefresh(); }
    else if (id === "acadPasTurma") { st.passagem.turma = ev.target.value; V.acadRefresh(); }
    else if (id === "acadPasMod") { st.passagem.modulo = ev.target.value; V.acadRefresh(); }
    else if (id === "acadNotaMod") { st.notas.modulo = ev.target.value; V.acadRefresh(); }
  }
  var _busca = U.debounce(function () { V.acadRefresh(); }, 250);
  function onInput(ev) { if (ev.target.id === "acadBusca") { st.busca = ev.target.value; st.sitPag = 1; _busca(); } }

  // Liga os eventos uma só vez, por delegação no documento.
  var _ligado = false;
  V.afterAcademico = function () {
    if (_ligado) return;
    _ligado = true;
    document.addEventListener("click", function (ev) { if (document.getElementById("acadRoot")) onClick(ev); });
    document.addEventListener("change", function (ev) { if (document.getElementById("acadRoot")) onChange(ev); });
    document.addEventListener("input", function (ev) { if (document.getElementById("acadRoot")) onInput(ev); });
  };
})(window);
