/* ==========================================================================
   portal.js — Portal do Estudante (só consulta)
   Três origens de dados:
   - demonstração (?demo=1): três estudantes fictícios, para aprovar o aspecto;
   - pré-visualização da equipa (?ver=ID): lê os dados deste navegador;
   - servidor: entrada com número de estudante + senha (função `portal`).
   ========================================================================== */
(function (window) {
  "use strict";
  var D = window.MidasData, Cob = window.MidasCobranca, R = window.MidasRegras, M = window.MidasPortalModelo;
  var app = document.getElementById("pApp");
  var params = new URLSearchParams(location.search);
  var DEMO = params.get("demo") === "1";
  var VER = params.get("ver") || "";
  // Na demonstração, o estudante escolhido vem da sessão (o endereço não leva parâmetros).
  if (!VER && (window.MIDAS_CONFIG || {}).demo) { try { VER = sessionStorage.getItem("midas_demo_portal") || ""; } catch (e) {} }
  var estado = { modelo: null, vista: "inicio", origem: "" };

  /* ---- Utilitários -------------------------------------------------------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function kz(v) { return (Number(v) || 0).toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " Kz"; }
  function dataPT(s) { var m = String(s || "").slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + "/" + m[2] + "/" + m[1] : "—"; }
  function hojeYMD() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
  function addMeses(ymd, n) { var d = new Date(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1 + n, 5), p = function (x) { return (x < 10 ? "0" : "") + x; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
  function tag(txt, cls) { return '<span class="p-tag ' + (cls || "") + '">' + esc(txt) + "</span>"; }
  function linha(a, b) { return '<div class="p-linha"><span>' + esc(a) + "</span><span>" + b + "</span></div>"; }
  var LIDOS_KEY = "midas_portal_lidos";
  function lidos(num) { try { return (JSON.parse(localStorage.getItem(LIDOS_KEY) || "{}")[num]) || []; } catch (e) { return []; } }
  function marcarLido(num, id) {
    try { var o = JSON.parse(localStorage.getItem(LIDOS_KEY) || "{}"); o[num] = (o[num] || []).concat(id); localStorage.setItem(LIDOS_KEY, JSON.stringify(o)); } catch (e) {}
  }

  /* ---- Origem: demonstração (dados fictícios) ----------------------------- */
  function demo(numero) {
    var hoje = hojeYMD();
    var inicio = addMeses(hoje, -3); // aulas começaram há 3 meses: já venceram 2 mensalidades
    var h1 = { tipo: "hospital", id: "h1", nome: "Hospital Demonstração A" };
    var h2 = { tipo: "hospital", id: "h2", nome: "Hospital Demonstração B" };
    var base = [h1, h2,
      { tipo: "escala", id: "e1", hospitalId: "h1", dias: "Segunda a sexta", turno: "07h–11h", pontoEncontro: "Portão principal", horaApresentacao: "06:45", estudantes: ["d1"] },
      { tipo: "aviso", id: "a1", alvoTipo: "todos", titulo: "Regresso às aulas", texto: "As aulas recomeçam na segunda-feira, em todas as unidades. Tragam o cartão de estudante.", data: hoje },
      { tipo: "aviso", id: "a2", alvoTipo: "hospital", alvo: "h1", titulo: "Apresentação no hospital", texto: "Os estagiários do Hospital Demonstração A apresentam-se às 06h45, de bata e com o cartão.", data: hoje },
      { tipo: "provas", id: "p1", publicada: true, turma: "Enfermagem · Manhã I", disciplina: "Anatomia", avaliacao: "P2", data: addMeses(hoje, 1), hora: "08:00" },
      { tipo: "pratica", id: "pr1", turma: "Enfermagem · Manhã I", modulo: "1", data: addMeses(hoje, -1), conteudo: "Sinais vitais e lavagem das mãos" }
    ];
    var casos = {
      "DEMO-001": {
        est: { id: "d1", nome: "Ana Demonstração", matricula: "DEMO-001", curso: "Enfermagem", unidade: "Zango 2", periodo: "Manhã I (08h–10h)", turma: "Enfermagem · Manhã I", modulo: "1", geracao: "Midas27", estado: "activo" },
        pags: [{ data: inicio, meses: 3, confirmado: true }],
        regs: [
          { tipo: "colocacao", id: "c1", estudanteId: "d1", tipoEstagio: "Observação", hospitalId: "h1", inicio: hoje, fim: addMeses(hoje, 1), estado: "Em curso" },
          { tipo: "presenca", contexto: "estagio", refId: "c1", estudanteId: "d1", data: hoje, estado: "presente" },
          { tipo: "presenca", contexto: "pratica", refId: "pr1", estudanteId: "d1", data: addMeses(hoje, -1), estado: "presente" },
          { tipo: "nota", estudanteId: "d1", modulo: "1", disciplina: "Anatomia", p1: 14, p2: 12, exame: 13, publicada: true },
          { tipo: "nota", estudanteId: "d1", modulo: "1", disciplina: "Ética", p1: 9, p2: 8, exame: 10, publicada: true },
          { tipo: "documento", estudanteId: "d1", tipoDocumento: "Cartão", estado: "Entregue" }
        ]
      },
      "DEMO-002": {
        est: { id: "d2", nome: "Bruno Demonstração", matricula: "DEMO-002", curso: "Farmácia", unidade: "Viana", periodo: "Tarde (13h–15h)", turma: "Farmácia · Tarde", modulo: "1", geracao: "Midas27", estado: "activo" },
        pags: [],
        regs: [{ tipo: "nota", estudanteId: "d2", modulo: "1", disciplina: "Farmacologia", p1: 15, p2: 14, exame: 16, publicada: true }]
      },
      "DEMO-003": {
        est: { id: "d3", nome: "Carla Demonstração", matricula: "DEMO-003", curso: "Enfermagem", unidade: "Cazenga", periodo: "Manhã I (08h–10h)", turma: "Enfermagem · Manhã I", modulo: "1", geracao: "Midas27", estado: "activo", delegado: true },
        pags: [{ data: hoje, meses: 3, confirmado: false }],
        regs: [
          { tipo: "colocacao", id: "c3", estudanteId: "d3", tipoEstagio: "Observação", hospitalId: "h2", inicio: addMeses(hoje, -1), fim: hoje, estado: "Em curso" },
          { tipo: "presenca", contexto: "estagio", refId: "c3", estudanteId: "d3", data: "1", estado: "falta" },
          { tipo: "presenca", contexto: "estagio", refId: "c3", estudanteId: "d3", data: "2", estado: "falta justificada" },
          { tipo: "presenca", contexto: "estagio", refId: "c3", estudanteId: "d3", data: "3", estado: "falta" },
          { tipo: "documento", estudanteId: "d3", tipoDocumento: "Declaração", estado: "Em preparação" }
        ]
      }
    };
    var c = casos[String(numero || "").toUpperCase()];
    if (!c) return null;
    var plano = Cob.plano({ inicioAulas: inicio, hoje: hoje, pagamentos: c.pags });
    return M.construir({
      est: c.est, plano: plano, bloqueios: R.bloqueios(plano.emAtraso, true), registos: base.concat(c.regs), regras: R, cfg: {},
      contactoUnidade: "Recepção da unidade (demonstração)",
      dadosBancarios: { titular: "MIDAS 26 (demonstração)", banco: "Banco de demonstração", iban: "AO06 0000 0000 0000 0000 0000 0", instrucoes: "Indique o seu número de estudante na descrição da transferência e entregue o comprovativo na Secretaria." },
      lidos: lidos(c.est.matricula)
    });
  }

  /* ---- Origem: pré-visualização da equipa (dados deste navegador) --------- */
  function local(estId) {
    var e = D.estudanteById(estId);
    if (!e) return null;
    var s = D.situacao(e);
    var cfg = D.cfgAcademico();
    var set = (D.db().settings.academico) || {};
    var est = Object.assign({}, e, { turma: D.turmaDe(e) });
    return M.construir({
      est: est, plano: s.plano, praticas: D.praticasMeses(e), bloqueios: s.bloqueios, registos: D.registos(), regras: R, cfg: cfg, pagamentos: D.pagamentosDeEstudante(e.id), conta: D.cursoByNome(e.curso) ? D.contaCorrente(e) : null,
      contactoUnidade: (set.contactos && set.contactos[e.unidade]) || "",
      dadosBancarios: set.dadosBancarios || null, lidos: lidos(e.matricula)
    });
  }

  /* ---- Origem: servidor ---------------------------------------------------- */
  // Entrada real: o estudante entra com o seu número e a sua senha; a base de dados
  // devolve só a ficha dele (função portal_dados, migração 005). Nada fica guardado no telemóvel.
  var DOMINIO_ESTUDANTES = "estudante.midas.local";
  var sessao = null; // { token } só em memória
  function pedir(caminho, corpo, token, metodo) {
    var cfg = window.MIDAS_CONFIG || {};
    return fetch(cfg.supabaseUrl + caminho, {
      method: metodo || "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + (token || cfg.supabaseAnonKey) },
      body: JSON.stringify(corpo || {})
    }).then(function (r) { return r.text().then(function (x) { var j = null; try { j = x ? JSON.parse(x) : null; } catch (e) {} return { ok: r.ok, status: r.status, j: j }; }); });
  }
  function modeloDoServidor(d) {
    // Os cálculos são os mesmos da equipa, feitos sobre a ficha recebida; nada é gravado neste aparelho.
    D.save = function () {};
    var db = D.load();
    db.estudantes = [d.estudante]; db.pagamentos = d.pagamentos || []; db.registos = d.registos || [];
    db.cursos = d.curso ? [d.curso] : [];
    db.settings.academico = d.academico || {};
    return local(d.estudante.id);
  }
  function servidor(numero, senha) {
    var cfg = window.MIDAS_CONFIG || {};
    if (!cfg.supabaseUrl) return Promise.reject(new Error("O portal ainda não está ligado."));
    var email = String(numero).trim().toLowerCase().replace(/\s+/g, "") + "@" + DOMINIO_ESTUDANTES;
    return pedir("/auth/v1/token?grant_type=password", { email: email, password: senha }).then(function (r) {
      if (!r.ok || !r.j || !r.j.access_token) throw new Error("Número de estudante ou senha incorrectos.");
      sessao = { token: r.j.access_token };
      return carregarDoServidor();
    });
  }
  function carregarDoServidor() {
    return pedir("/rest/v1/rpc/portal_dados", {}, sessao.token).then(function (r) {
      if (r.status === 404) throw new Error("A entrada dos estudantes ainda não está ligada. Fale com a Secretaria.");
      if (r.status === 401) { var x = new Error("A sessão terminou. Entre de novo."); x.sessao = true; throw x; }
      if (!r.ok || !r.j) throw new Error("Não foi possível abrir a sua ficha. Fale com a Secretaria.");
      estado.trocarSenha = !!r.j.trocarSenha;
      if (estado.trocarSenha) return null; // a base só entrega a ficha depois de activar a conta
      // Sem a tabela de preços não se mostram valores: antes um aviso do que uma dívida errada.
      return pedir("/rest/v1/rpc/portal_precos", {}, sessao.token).then(function (p) {
        if (!p.ok || !Array.isArray(p.j)) throw new Error("Não foi possível confirmar os preços do seu curso. Fale com a Secretaria.");
        r.j.registos = (r.j.registos || []).concat(p.j);
        return modeloDoServidor(r.j);
      });
    });
  }
  function senhaFraca(s, numero) {
    if (!s || s.length < 8) return "A senha nova tem de ter pelo menos 8 caracteres.";
    if (!/[a-z]/i.test(s) || !/\d/.test(s)) return "Use letras e números na senha.";
    if (numero && s.toLowerCase().indexOf(String(numero).toLowerCase()) >= 0) return "A senha não pode ser o seu número de estudante.";
    return "";
  }
  function mudarSenha(nova) {
    return pedir("/auth/v1/user", { password: nova }, sessao.token, "PUT").then(function (r) {
      if (!r.ok) throw new Error(r.j && /different|same/i.test(r.j.msg || r.j.message || "") ? "Escolha uma senha diferente da actual." : "Não foi possível mudar a senha. Escolha outra.");
    });
  }
  // Primeiro acesso: confirma o BI na base, escolhe a senha e só depois vê a ficha.
  function activar(bi, nova) {
    return pedir("/rest/v1/rpc/portal_confirmar_bi", { p_bi: bi }, sessao.token).then(function (r) {
      if (!r.ok) throw new Error((r.j && r.j.message) || "Não foi possível confirmar o BI.");
      if (r.j !== true) throw new Error("O número do BI não confere com a sua ficha. Ao fim de 5 tentativas o acesso fica bloqueado.");
      return mudarSenha(nova);
    }).then(function () { return pedir("/rest/v1/rpc/portal_senha_trocada", {}, sessao.token); })
      .then(function (r) { if (!r.ok) throw new Error("Não foi possível concluir. Tente de novo."); return carregarDoServidor(); });
  }

  /* ---- Ecrãs ---------------------------------------------------------------- */
  function entrar() {
    document.getElementById("pSair").hidden = true;
    app.innerHTML =
      "<h1>Entrar</h1><p class='p-sub'>Consulte os seus pagamentos, o estágio, as notas e os avisos.</p>" +
      (DEMO ? "<div class='p-demo'><strong>Versão de demonstração</strong>, com dados fictícios. Escolha um estudante:" +
        "<button data-demo='DEMO-001'>Ana — tudo em dia, em estágio</button>" +
        "<button data-demo='DEMO-002'>Bruno — mensalidades em atraso</button>" +
        "<button data-demo='DEMO-003'>Carla — pagamento por confirmar, estágio suspenso</button></div>" : "") +
      "<form id='pForm' class='p-card' novalidate>" +
      "<div class='p-campo'><label for='pNum'>Número de estudante</label><input id='pNum' autocomplete='username' autocapitalize='characters' placeholder='MIDAS-2026-000001'></div>" +
      "<div class='p-campo'><label for='pSenha'>Senha</label><input id='pSenha' type='password' autocomplete='current-password'></div>" +
      "<div id='pErro' class='p-erro' role='alert'></div>" +
      "<button class='p-btn' type='submit'>Entrar</button></form>" +
      "<p class='p-nota'>Esqueceu a senha? Peça na Secretaria da sua unidade para ser reposta.</p>";
  }

  function alertas(m) {
    var h = "";
    if (m.bloqueado) h += "<div class='p-alerta mau'><strong>Tem mensalidades em atraso.</strong> Enquanto não regularizar, não pode assistir às aulas nem fazer provas, e as notas ficam ocultas.</div>";
    else if (m.pagamentos.estado === "A aguardar confirmação") h += "<div class='p-alerta aviso'>O seu pagamento foi registado e está a aguardar confirmação da Direcção.</div>";
    m.estagios.forEach(function (e) { if (e.estado === "Suspenso") h += "<div class='p-alerta mau'><strong>O seu estágio está suspenso</strong> por ter atingido " + e.faltas + " faltas. Fale com a Direcção.</div>"; });
    return h;
  }

  function inicio(m) {
    var p = m.pagamentos, est = m.estagios[0];
    var naoLidos = m.avisos.filter(function (a) { return !a.lido; }).length;
    var cartao = function (vista, titulo, etiqueta, corpo) {
      return "<button class='p-card' data-vista='" + vista + "'><div class='p-card-head'><strong>" + esc(titulo) + "</strong>" + etiqueta + "</div>" + corpo + "</button>";
    };
    return "<h1>Olá, " + esc(m.estudante.nome.split(" ")[0]) + "</h1><p class='p-sub'>" + esc(m.estudante.numero) + " · " + esc(m.estudante.curso) + " · " + esc(m.estudante.unidade) + "</p>" +
      alertas(m) +
      cartao("pagamentos", "Pagamentos", tag(p.estado, p.estado === "Em dia" ? "ok" : p.estado === "Em atraso" ? "mau" : "aviso"),
        p.total > 0 ? "<div class='p-grande'>" + kz(p.total) + "</div><div class='p-nota'>em dívida</div>"
          : "<div class='p-nota'>" + (p.proximoVencimento ? "Próxima mensalidade até " + dataPT(p.proximoVencimento) : "Sem valores em dívida") + "</div>") +
      cartao("estagio", "Estágio", est ? tag(est.estado, est.estado === "Suspenso" ? "mau" : "ok") : tag("Sem colocação"),
        est ? "<div>" + esc(est.tipo) + " · " + esc(est.hospital) + "</div><div class='p-nota'>" + est.presentes + " presenças · " + est.faltas + " faltas</div>" : "<div class='p-nota'>Ainda não foi colocado num hospital.</div>") +
      cartao("praticas", "Aulas práticas", tag(m.praticas.length + (m.praticas.length === 1 ? " registada" : " registadas")),
        "<div class='p-nota'>" + m.praticas.filter(function (x) { return x.presenca === "presente"; }).length + " feitas</div>") +
      cartao("notas", "Notas e provas", m.notas.ocultas ? tag("Ocultas", "mau") : tag(m.notas.disciplinas.length + (m.notas.disciplinas.length === 1 ? " publicada" : " publicadas")),
        "<div class='p-nota'>" + (m.notas.ocultas ? "Regularize as mensalidades para ver as notas." : (m.provas.length ? "Próxima prova: " + dataPT(m.provas[0].data) + " · " + esc(m.provas[0].disciplina) : "Sem provas marcadas")) + "</div>") +
      cartao("documentos", "Documentos", tag(m.documentos.length + ""),
        "<div class='p-nota'>Certificado, declaração, carteira profissional e cartão</div>") +
      cartao("avisos", "Avisos", naoLidos ? tag(naoLidos + " por ler", "aviso") : tag("Tudo lido", "ok"),
        "<div class='p-nota'>" + (m.avisos[0] ? esc(m.avisos[0].titulo) : "Sem avisos") + "</div>") +
      cartao("horario", "Horário", "", "<div class='p-nota'>" + (m.horario && m.horario.length ? m.horario.length + " aulas por semana" : "Por publicar") + "</div>") +
      cartao("dados", "Os meus dados", "", "<div class='p-nota'>" + esc(m.estudante.turma || m.estudante.curso) + "</div>");
  }

  var VISTA = {
    pagamentos: function (m) {
      var p = m.pagamentos, b = p.dadosBancarios;
      var h = "<h2>Pagamentos</h2><div class='p-card'>" +
        linha("Situação", tag(p.estado, p.estado === "Em dia" ? "ok" : p.estado === "Em atraso" ? "mau" : "aviso")) +
        (p.conta ? Cob.linhasConta(p.conta).map(function (l) {
          return linha(l.k, (l.forte ? "<strong>" : "") + (l.porConfigurar ? "Preço por configurar" : kz(l.v)) + (l.forte ? "</strong>" : "") + (l.nota ? "<br><span class='p-nota'>" + esc(l.nota) + "</span>" : ""));
        }).join("") + (p.conta.certo ? "" : "<p class='p-nota'>Conta a conferir. Fale com a Secretaria.</p>")
        : linha("Mensalidades em dívida", kz(p.dividaMensalidades)) + linha("Multas", kz(p.dividaMultas)) +
          (p.dividaFaltas ? linha("Faltas no estágio", kz(p.dividaFaltas)) : "") +
          linha("Total em dívida", "<strong>" + kz(p.total) + "</strong>")) + "</div>";
      h += "<h2>Os meus recibos</h2><div class='p-card'>" + (p.recibos.length ? p.recibos.map(function (x) {
        return "<div class='p-linha'><span>" + esc(x.descricao) + "<br><span class='p-nota'>" + esc(x.recibo) + " · " + dataPT(x.data) + "</span></span><span>" +
          (x.estado === "Anulado" ? "<s>" + kz(x.valor) + "</s>" : kz(x.valor)) + "<br>" + tag(x.estado, x.estado === "Confirmado" ? "ok" : x.estado === "Anulado" ? "mau" : "aviso") + "</span></div>";
      }).join("") : "<p class='p-nota'>Ainda não há pagamentos registados.</p>") + "</div>";
      h += "<h2>Mensalidades</h2><div class='p-card'>" + (p.mensalidades.length ? "" : "<p class='p-nota'>As mensalidades aparecem aqui depois do início das aulas.</p>") + p.mensalidades.map(function (x) {
        var cls = x.estado === "Paga" ? "ok" : x.estado === "Em atraso" ? "mau" : x.estado === "A aguardar confirmação" ? "aviso" : "";
        return linha("N.º " + x.n + " · até " + dataPT(x.vencimento), tag(x.estado, cls) + (x.multa ? "<br><span class='p-nota'>multa " + kz(x.multa) + "</span>" : ""));
      }).join("") + "</div>";
      if (p.praticas && p.praticas.length) h += "<h2>Meses de práticas</h2><div class='p-card'>" + p.praticas.map(function (x) {
        return linha("Módulo " + x.modulo + " · " + x.competencia.slice(5) + "/" + x.competencia.slice(0, 4), tag(x.estado, x.estado === "Paga" ? "ok" : x.estado === "Em dívida" ? "mau" : x.estado === "A aguardar confirmação" ? "aviso" : "")); }).join("") + "</div>";
      h += "<h2>Como pagar</h2><div class='p-card'>" + (b
        ? linha("Titular", esc(b.titular || "")) + linha("Banco", esc(b.banco || "")) + linha("IBAN", esc(b.iban || "")) + "<p class='p-nota' style='margin-top:10px'>" + esc(b.instrucoes || "") + "</p>"
        : "<p class='p-nota'>Peça os dados bancários na Secretaria da sua unidade.</p>") +
        "<p class='p-nota'>Os pagamentos fazem-se só por transferência, depósito ou no TPA do Midas, sempre com recibo. Nunca em mão.</p></div>";
      return h;
    },
    estagio: function (m) {
      if (!m.estagios.length) return "<h2>Estágio</h2><div class='p-card'><p>Ainda não foi colocado num hospital.</p><p class='p-nota'>A colocação é feita pela Direcção depois de o estágio estar pago e confirmado.</p></div>";
      return "<h2>Estágio</h2>" + m.estagios.map(function (e) {
        return "<div class='p-card'>" + linha("Tipo", esc(e.tipo)) + linha("Hospital", esc(e.hospital)) + linha("Período", dataPT(e.inicio) + " – " + dataPT(e.fim)) +
          linha("Estado", tag(e.estado, e.estado === "Suspenso" ? "mau" : "ok")) + linha("Presenças", String(e.presentes)) +
          linha("Faltas", e.faltas + (e.faltasRestantes ? " (faltam " + e.faltasRestantes + " para a suspensão)" : "")) +
          (e.nota != null && e.nota !== "" ? linha("Nota", "<strong>" + esc(String(e.nota)) + "</strong>") : "") + "</div>" +
          (e.escala ? "<h2>A minha escala</h2><div class='p-card'>" + linha("Dias", esc(e.escala.dias)) + linha("Turno", esc(e.escala.turno)) +
            linha("Hora de apresentação", esc(e.escala.horaApresentacao || "—")) + linha("Ponto de encontro", esc(e.escala.pontoEncontro || "—")) + "</div>" : "");
      }).join("");
    },
    praticas: function (m) {
      return "<h2>Aulas práticas</h2>" + (m.praticas.length ? m.praticas.map(function (x) {
        return "<div class='p-card'><div class='p-card-head'><strong>" + dataPT(x.data) + " · módulo " + esc(x.modulo) + "</strong>" +
          tag(x.presenca === "presente" ? "Feita" : x.presenca === "por fazer" ? "Por fazer" : "Falta", x.presenca === "presente" ? "ok" : x.presenca === "por fazer" ? "" : "mau") + "</div><div>" + esc(x.conteudo) + "</div></div>";
      }).join("") : "<div class='p-card'><p class='p-nota'>Ainda não há aulas práticas registadas para a sua turma.</p></div>");
    },
    notas: function (m) {
      var h = "<h2>Notas</h2>";
      if (m.notas.ocultas) h += "<div class='p-alerta mau'>As notas ficam ocultas enquanto houver mensalidades em atraso.</div>";
      else if (!m.notas.disciplinas.length) h += "<div class='p-card'><p class='p-nota'>Ainda não há notas publicadas.</p></div>";
      else h += m.notas.disciplinas.map(function (n) {
        var cls = n.estado === "Aprovado" ? "ok" : n.estado === "Reprovado" ? "mau" : n.estado === "Recurso" ? "aviso" : "";
        return "<div class='p-card'><div class='p-card-head'><strong>" + esc(n.disciplina) + "</strong>" + tag(n.estado, cls) + "</div>" +
          linha("P1", esc(String(n.p1))) + linha("P2", esc(String(n.p2))) + linha("Exame", esc(String(n.exame))) +
          (n.recurso !== "" ? linha("Recurso", esc(String(n.recurso))) : "") + linha("Nota final", "<strong>" + (n.final == null ? "—" : esc(String(n.final))) + "</strong>") + "</div>";
      }).join("");
      h += "<h2>Calendário de provas</h2>" + (m.provas.length ? "<div class='p-card'>" + m.provas.map(function (p) {
        return linha(dataPT(p.data) + (p.hora ? " · " + p.hora : ""), esc(p.disciplina) + " (" + esc(p.avaliacao) + ")");
      }).join("") + "</div>" : "<div class='p-card'><p class='p-nota'>Sem provas marcadas.</p></div>");
      return h;
    },
    documentos: function (m) {
      return "<h2>Documentos</h2>" + (m.documentos.length ? "<div class='p-card'>" + m.documentos.map(function (d) {
        return linha(d.tipo, tag(d.estado, d.estado === "Entregue" ? "ok" : d.estado === "Pronto para levantar" ? "aviso" : ""));
      }).join("") + "</div>" : "<div class='p-card'><p class='p-nota'>Ainda não há documentos em curso.</p></div>");
    },
    avisos: function (m) {
      return "<h2>Avisos</h2>" + (m.avisos.length ? m.avisos.map(function (a) {
        return "<div class='p-card'><div class='p-card-head'><strong>" + esc(a.titulo) + "</strong>" + (a.lido ? tag("Lido", "ok") : tag("Por ler", "aviso")) + "</div>" +
          "<p>" + esc(a.texto) + "</p><p class='p-nota'>" + dataPT(a.data) + "</p>" +
          (a.lido ? "" : "<button class='p-btn sec' data-lido='" + esc(a.id) + "'>Li este aviso</button>") + "</div>";
      }).join("") : "<div class='p-card'><p class='p-nota'>Sem avisos.</p></div>");
    },
    horario: function (m) {
      return "<h2>Horário da turma</h2>" + (m.horario && m.horario.length ? "<div class='p-card'>" + m.horario.map(function (h) { return linha(h.dia + " · " + h.inicio + "–" + h.fim, "<strong>" + esc(h.disciplina) + "</strong><br><span class='p-nota'>" + esc([h.professor, h.sala].filter(Boolean).join(" · ")) + "</span>"); }).join("") + "</div>" : "<div class='p-card'><p class='p-nota'>O horário ainda não foi publicado.</p></div>");
    },
    dados: function (m) {
      var e = m.estudante;
      return "<h2>Os meus dados</h2><div class='p-card'>" + linha("Nome", esc(e.nome)) + linha("Número de estudante", esc(e.numero)) + linha("Curso", esc(e.curso)) +
        linha("Unidade", esc(e.unidade)) + linha("Horário", esc(e.horario || "—")) + linha("Turma", esc(e.turma || "—")) + linha("Módulo", esc(e.modulo || "—")) +
        linha("Geração", esc(e.geracao || "—")) + "</div>" +
        (m.modulosFeitos && m.modulosFeitos.length ? "<h2>Módulos feitos</h2><div class='p-card'>" + m.modulosFeitos.map(function (x) { return linha("Módulo " + x.de, "até " + dataPT(x.em)); }).join("") + "</div>" : "") +
        (m.indicacoes && m.indicacoes.length ? "<h2>As minhas indicações</h2><div class='p-card'>" + m.indicacoes.map(function (x) { return linha(x.indicado, kz(x.valor) + " " + tag(x.estado, x.estado === "Pago" ? "ok" : "aviso")); }).join("") + "</div>" : "") +
        (estado.origem === "servidor" ? "<h2>Mudar a senha</h2><form id='pMudar' class='p-card' novalidate><div class='p-campo'><label for='mNova'>Senha nova</label><input id='mNova' type='password' autocomplete='new-password'></div><div class='p-campo'><label for='mNova2'>Repita a senha</label><input id='mNova2' type='password' autocomplete='new-password'></div><div class='p-erro' role='alert'></div><button class='p-btn sec' type='submit'>Mudar a senha</button></form>" : "") +
        (m.contactoUnidade ? "<div class='p-card'>" + linha("Recepção da unidade", esc(m.contactoUnidade)) + "</div>" : "") +
        "<p class='p-nota'>Se algum dado estiver errado, peça a correcção na Secretaria. O portal é só de consulta.</p>";
    }
  };

  function desenhar() {
    var m = estado.modelo;
    if (!m) { entrar(); return; }
    document.getElementById("pSair").hidden = false;
    app.innerHTML = estado.vista === "inicio" ? inicio(m) : "<button class='p-voltar' data-vista='inicio'>‹ Voltar</button>" + VISTA[estado.vista](m);
    window.scrollTo(0, 0);
  }
  function abrir(modelo, origem, recarregar) {
    estado.modelo = modelo; estado.origem = origem; estado.vista = "inicio"; estado.recarregar = recarregar; desenhar();
  }

  /* ---- Eventos --------------------------------------------------------------- */
  app.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-vista],[data-demo],[data-lido]");
    if (!t) return;
    if (t.hasAttribute("data-demo")) { var n = t.getAttribute("data-demo"); abrir(demo(n), "demo", function () { return demo(n); }); return; }
    if (t.hasAttribute("data-lido")) {
      marcarLido(estado.modelo.estudante.numero, t.getAttribute("data-lido"));
      if (estado.recarregar) estado.modelo = estado.recarregar();
      desenhar(); return;
    }
    estado.vista = t.getAttribute("data-vista"); desenhar();
  });
  app.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (ev.target.id === "pMudar") {
      var f = ev.target, er = f.querySelector(".p-erro"), n1 = document.getElementById("mNova").value;
      er.textContent = n1 !== document.getElementById("mNova2").value ? "As duas senhas não são iguais." : senhaFraca(n1, estado.modelo.estudante.numero); if (er.textContent) return;
      mudarSenha(n1).then(function () { f.innerHTML = "<p role='status'>Senha mudada. Use-a na próxima entrada.</p>"; }, function (x) { er.textContent = x.message; }); return;
    }
    if (ev.target.id !== "pForm") return;
    var num = document.getElementById("pNum").value.trim(), senha = document.getElementById("pSenha").value;
    var erro = document.getElementById("pErro");
    if (!num || !senha) { erro.textContent = "Escreva o número de estudante e a senha."; return; }
    if (DEMO) {
      var m = demo(num);
      if (!m) { erro.textContent = "Na demonstração use DEMO-001, DEMO-002 ou DEMO-003."; return; }
      abrir(m, "demo", function () { return demo(num); }); return;
    }
    erro.textContent = "A entrar…";
    servidor(num, senha).then(function (m) {
      if (!estado.trocarSenha) { abrir(m, "servidor", null); return; }
      app.innerHTML = "<h1>Primeiro acesso</h1><p class='p-sub'>Confirme o seu número do BI e escolha uma senha só sua, com pelo menos 8 caracteres, letras e números.</p>" +
        "<form id='pActivar' class='p-card' novalidate><div class='p-campo'><label for='pBi'>Número do BI</label><input id='pBi' autocomplete='off' autocapitalize='characters'></div>" +
        "<div class='p-campo'><label for='pNova'>Senha nova</label><input id='pNova' type='password' autocomplete='new-password'></div>" +
        "<div class='p-campo'><label for='pNova2'>Repita a senha</label><input id='pNova2' type='password' autocomplete='new-password'></div>" +
        "<div id='pErro2' class='p-erro' role='alert'></div><button class='p-btn' id='pGuardarSenha' type='submit'>Guardar e entrar</button></form>";
      document.getElementById("pActivar").onsubmit = function (x) {
        x.preventDefault(); x.stopPropagation();
        var v = function (i) { return document.getElementById(i).value; }, e2 = document.getElementById("pErro2"), b = document.getElementById("pGuardarSenha");
        e2.textContent = !v("pBi").trim() ? "Escreva o número do BI." : v("pNova") !== v("pNova2") ? "As duas senhas não são iguais." : senhaFraca(v("pNova"), num); if (e2.textContent) return;
        b.disabled = true; activar(v("pBi"), v("pNova")).then(function (m2) { abrir(m2, "servidor", null); }, function (er) { b.disabled = false; e2.textContent = er.message; });
      };
    }, function (e) { erro.textContent = e.message || "Não foi possível entrar."; });
  });
  function sair() {
    // Termina a sessão também no servidor: a chave deixa de servir.
    if (sessao) pedir("/auth/v1/logout?scope=local", {}, sessao.token).catch(function () {});
    sessao = null; estado.modelo = null;
    if (VER && (window.MIDAS_CONFIG || {}).demo) { location.href = "index.html"; return; } // demonstração: volta à escolha do perfil
    D.load().estudantes = []; D.load().pagamentos = []; D.load().registos = []; estado.origem = ""; estado.trocarSenha = false;
    entrar();
  }
  document.getElementById("pSair").addEventListener("click", sair);
  // Fecha sozinho ao fim de 15 minutos sem actividade.
  var ultimo = Date.now();
  ["click", "keydown", "touchstart", "scroll"].forEach(function (ev) { window.addEventListener(ev, function () { ultimo = Date.now(); }, { passive: true, capture: true }); });
  setInterval(function () { if (estado.modelo && Date.now() - ultimo > 15 * 60000) sair(); }, 20000);

  /* ---- Arranque ---------------------------------------------------------------- */
  if (VER) {
    var m0 = local(VER);
    if (m0) abrir(m0, "local", function () { return local(VER); });
    else { app.innerHTML = "<div class='p-alerta aviso'>Estudante não encontrado neste navegador.</div>"; }
  } else entrar();
})(window);
