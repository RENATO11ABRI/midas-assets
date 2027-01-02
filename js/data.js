/* ==========================================================================
   data.js — Camada de dados (localStorage)
   Grupo Midas Angola · Turmas Midas 2026
   ========================================================================== */
(function (window) {
  "use strict";

  var STORAGE_KEY = "midas2026_db_v2";

  // ---- Defaults / seed -----------------------------------------------------
  var DEFAULT_PERIODOS = ["Manhã", "Tarde", "Fim de Semana"];
  var DEFAULT_REGIMES = ["Dias úteis", "Sábado", "Domingo", "Sábado e Domingo"];
  var DEFAULT_TIPOS = ["Médio", "Intensivo", "Imersão", "Premium", "Capacitação"];
  var CATALOG_VERSION = 2;
  var DEFAULT_UNIDADES = ["Polo Sede — Luanda", "Polo Viana", "Polo Cacuaco"];
  // Categorias de emolumentos
  var CATEGORIAS_EMOLUMENTO = [
    "Matrícula", "Inscrição", "Propina", "Estágio Preliminar", "Estágio Curricular",
    "Declaração", "Túnica", "Certificado de Participação", "Certificado de Fim do Curso",
    "Mesa do Júri", "Sala da Defesa", "Emolumentos da Defesa", "Aula Prática",
    "Orientação", "Exame Prático", "Termo de Frequência", "Diploma de Mérito",
    "Cartão de Estudante", "Fascículo", "Estágio de Observação", "Actualização de Módulo",
    "Exame de Recurso", "Segunda Chamada", "Multa", "Falta ao Estágio", "Outros"
  ];
  // Valores predefinidos (Kz) dos emolumentos da defesa/finalistas (editáveis em Configurações)
  var VALORES_EMOLUMENTO = {
    "Termo de Frequência": 49997,
    "Mesa do Júri": 19999,
    "Sala da Defesa": 10998,
    "Diploma de Mérito": 0,
    "Inscrição": 17500, "Estágio de Observação": 22000, "Estágio Preliminar": 35000,
    "Estágio Curricular": 70000, "Túnica": 20000, "Aula Prática": 10000, "Fascículo": 18000,
    "Cartão de Estudante": 2500, "Actualização de Módulo": 10000, "Exame de Recurso": 5500,
    "Segunda Chamada": 5500, "Multa": 2000, "Falta ao Estágio": 250,
    "Exame Prático": 16000,
    "Emolumentos da Defesa": 150000
  };
  // Certificados e declaração não têm emolumento: só se acompanha o estado (Director, 31 Dez 2026, 14:47).
  var SEM_EMOLUMENTO = ["Declaração", "Certificado de Participação", "Certificado de Fim do Curso"];
  // Catálogo inicial de emolumentos (um por categoria; valores predefinidos acima)
  function seedEmolumentos() {
    return CATEGORIAS_EMOLUMENTO.map(function (cat) {
      return {
        id: MidasData.uid("emo"), nome: cat, categoria: cat, valor: VALORES_EMOLUMENTO[cat] || 0,
        curso: "", tipoCurso: "", unidade: "", estado: SEM_EMOLUMENTO.indexOf(cat) < 0 ? "ativo" : "inativo", observacoes: ""
      };
    });
  }
  var DEFAULT_FORMAS = ["Transferência", "Depósito"];
  var DEFAULT_FUNCIONARIOS = ["Secretaria Geral"];

  // Cursos iniciais (valores indicativos em Kz — editáveis no painel)
  function seedCursos() {
    var sede = DEFAULT_UNIDADES[0];
    function c(nome, tipo, dur, periodo, regime, insc, matr, mens, total) {
      return {
        id: MidasData.uid("crs"),
        nome: nome, tipo: tipo, duracao: dur, periodo: periodo, regime: regime,
        valorInscricao: insc, valorMatricula: matr, valorMensalidade: mens,
        valorEstagio: 0, valorDefesa: 0, valorCertificado: 0,
        valorTotal: total, unidade: sede, estado: "ativo"
      };
    }
    var sem = "4 semanas ou 8 sábados";
    return [
      // ===== Cursos Médios (18 meses) — inscrição 17.500 (10.000 + cartão e t-shirt 7.500) + 12.500/mês =====
      // total = inscrição + (mensalidade × 18)
      c("Curso Médio de Enfermagem", "Médio", "18 meses", "", "", 17500, 0, 12500, 242500),
      c("Curso Médio de Farmácia", "Médio", "18 meses", "", "", 17500, 0, 12500, 242500),
      c("Curso Médio de Análises Clínicas", "Médio", "18 meses", "", "", 17500, 0, 12500, 242500),

      // ===== Intensivos / Imersão — inscrição presencial 17.500 (online 10.000) =====
      c("Técnico de Fisioterapia", "Intensivo", "18 meses", "", "", 17500, 0, 12500, 242500),
      c("Flebotomia Avançado", "Intensivo", sem, "Fim de Semana", "Sábado", 17500, 0, 0, 35000),
      c("Tratamento de Feridas", "Intensivo", sem, "Fim de Semana", "Sábado", 17500, 0, 0, 35000),
      c("Primeiros Socorros", "Intensivo", sem, "Fim de Semana", "Sábado", 17500, 0, 0, 35000),
      c("Urgência e Emergência", "Intensivo", sem, "Fim de Semana", "Sábado", 17500, 0, 0, 35000),
      c("Recepcionista Hospitalar", "Intensivo", sem, "Fim de Semana", "Sábado", 17500, 0, 0, 35000),
      c("Enfermagem do Trabalho", "Intensivo", sem, "Fim de Semana", "Sábado", 17500, 0, 0, 35000),
      c("Imagiologia (Ultrassonografia)", "Imersão", "6 meses", "", "", 17500, 0, 50000, 317500),
      c("Logística", "Intensivo", sem, "Fim de Semana", "Sábado", 10000, 0, 0, 25000),

      // ===== Técnicos Premium — Saúde & Enfermagem (inscrição 30.000) =====
      c("Bloco 1: Técnica de Enfermagem & Cuidados Diretos", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco 2: Diagnóstico, Laboratório & Imagiologia", "Premium", "6 meses", "", "", 30000, 0, 0, 0),
      c("Bloco 3: Saúde da Mulher, Criança & Ciclo de Vida", "Premium", "6 meses", "", "", 30000, 0, 0, 0),
      c("Bloco 4: Reabilitação & Funcionalidade", "Premium", "6 meses", "", "", 30000, 0, 0, 0),
      c("Bloco 5: Gestão, Administração & Poder em Saúde", "Premium", "6 meses", "", "", 30000, 0, 0, 0),
      c("Bloco 6: Marketing, Tecnologia & Futuro da Saúde", "Premium", "6 meses", "", "", 30000, 0, 0, 0),
      c("Bloco 7: Ecografia Obstétrica, Ginecológica & Doppler", "Premium", "6 meses", "", "", 30000, 0, 0, 0),
      c("Bloco 8: Fisioterapia Neurológica & Reabilitação Funcional", "Premium", "6 meses", "", "", 30000, 0, 0, 0),

      // ===== Premium — Estética & Beleza (inscrição 30.000) =====
      c("Bloco B1: Estética Facial & Dermocosmética", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco B2: Estética Corporal & Modelagem", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco B3: Massagem Terapêutica, Relaxante & Bem-Estar", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco B4: Estética Avançada & Procedimentos Não Invasivos", "Premium", "6 meses", "", "", 30000, 0, 0, 0),
      c("Bloco B5: Depilação Profissional & Design Corporal", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco B6: Maquiagem Profissional & Imagem Pessoal", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco B7: Estética Capilar & Terapias do Couro Cabeludo", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco B8: Unhas de Gel, Acrílico & Nail Art", "Premium", "4 meses", "", "", 30000, 0, 0, 0),

      // ===== Premium — Medicina Natural (inscrição 30.000) =====
      c("Bloco MN1: Emagrecimento Saudável & Controlo de Peso", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco MN2: Desintoxicação Natural & Limpeza do Organismo", "Premium", "4 meses", "", "", 30000, 0, 0, 0),
      c("Bloco MN3: Fitoterapia & Plantas Medicinais", "Premium", "4 meses", "", "", 30000, 0, 0, 0)
    ];
  }

  // Data/hora ISO (a app não importa U em data.js; helper local).
  function U_now() { return new Date().toISOString(); }

  // Biblioteca inicial de mensagens do CRM (editável em CRM WhatsApp → Mensagens).
  function seedMensagens() {
    var base = [
      ["Primeiro contacto", "Boas-vindas",
        "Olá {nome}, fala o Grupo Midas Angola. Vi o seu interesse no curso de {curso} e vou acompanhá-lo(a) pessoalmente. Posso enviar-lhe já toda a informação do curso?"],
      ["Tabela de preços", "Valores do curso",
        "Olá {nome}. Sobre o curso de {curso} ({periodo}): tenho aqui os valores de inscrição, matrícula e propina para lhe explicar com clareza. Prefere que envie por aqui ou que marquemos uma breve chamada?"],
      ["Documentos necessários", "Documentos para matrícula",
        "Olá {nome}. Para a matrícula no curso de {curso} precisa de levar: BI a cores, 2 fotografias tipo passe e uma capa de mica. Já tem estes documentos consigo ou prefere que lhe explique como preparar?"],
      ["Localização", "Como chegar",
        "Olá {nome}. O Grupo Midas Angola fica em Luanda e envio-lhe já a localização exata. Que dia desta semana lhe fica melhor para passar por cá e conhecer o curso de {curso}?"],
      ["Promoção", "Condição especial",
        "Olá {nome}. Temos neste momento uma condição especial de inscrição para o curso de {curso} no período da {periodo}, e as vagas são limitadas. Quer avançar com a sua inscrição enquanto a condição está disponível?"],
      ["Agendar visita", "Marcar visita",
        "Olá {nome}. Gostaria de o(a) receber para conhecer as instalações e esclarecer todas as dúvidas sobre o curso de {curso}. Prefere durante a {periodo}? Que dia e hora lhe ficam melhor?"],
      ["Lembrar matrícula", "Lembrete de matrícula",
        "Olá {nome}. As inscrições para o curso de {curso} estão a chegar ao fim. Quer avançar com a sua matrícula ainda esta semana para não ficar de fora?"],
      ["Recuperar lead antigo", "Voltar a contactar",
        "Olá {nome}. Há algum tempo demonstrou interesse no curso de {curso}. As inscrições estão abertas novamente — faz sentido retomarmos agora o seu processo?"],
      ["Confirmação de pré-matrícula", "Pré-matrícula confirmada",
        "Olá {nome}. A sua pré-matrícula no curso de {curso} ({periodo}) está registada. O próximo passo é concluir a matrícula connosco. Quer que combinemos agora o dia em que vem finalizar?"]
    ];
    return base.map(function (m, i) {
      return { id: "msg_seed_" + (i + 1), categoria: m[0], titulo: m[1], corpo: m[2], ativo: true, criadoEm: U_now() };
    });
  }

  function defaultDB() {
    return {
      settings: {
        instituicao: "Grupo Midas Angola",
        razaoSocial: "",
        sistema: "MIDAS2026",
        slogan: "Do Zero ao Emprego",
        moeda: "Kz",
        nif: "",
        endereco: "Luanda, Angola",
        telefone: "",
        whatsapp: "",
        email: "",
        website: "",
        secretaria: "",
        diretora: "",
        directorGeral: "",
        logoPrincipal: "",
        logoImpressao: "",
        tema: "Verde Midas",
        modo: "dia",
        corPrincipal: "",
        corSecundaria: "",
        corBotao: "",
        casasDecimais: 2,
        anoLectivo: "2026/2027",
        prefixoMatricula: "MIDAS",
        digitosMatricula: 6,
        prefixoRecibo: "REC",
        digitosRecibo: 6,
        seqMatricula: 1,
        seqRecibo: 1,
        catalogoVersao: CATALOG_VERSION
      },
      auth: {
        enabled: true,
        user: "secretaria",
        nome: "Secretaria",
        // Palavra-passe inicial: midas2026 (deve ser alterada em Configurações → Conta)
        passHash: MidasData.hash("midas2026"),
        precisaTrocar: true
      },
      periodos: DEFAULT_PERIODOS.slice(),
      regimes: DEFAULT_REGIMES.slice(),
      tiposCurso: DEFAULT_TIPOS.slice(),
      unidades: DEFAULT_UNIDADES.slice(),
      emolumentos: [],
      formasPagamento: DEFAULT_FORMAS.slice(),
      funcionarios: DEFAULT_FUNCIONARIOS.slice(),
      cursos: [],
      estudantes: [],
      pagamentos: [],
      fechos: [],
      estagios: [],
      registos: [],
      leads: [],
      mensagens: [],
      lixo: []
    };
  }

  // ---- Core store ----------------------------------------------------------
  // Data LOCAL (Angola, UTC+1) em YYYY-MM-DD — evita o recuo de 1 dia do
  // toISOString() (UTC) em datas à meia-noite.
  function ymdLocal(d) {
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function nowLocalISO() {
    var d = new Date();
    return ymdLocal(d) + "T" + d.toTimeString().slice(0, 8);
  }
  // Dia LOCAL (YYYY-MM-DD) de uma data/timestamp. Converte timestamps antigos em
  // UTC ('…Z') para o dia local de Angola — evita que um pagamento perto da
  // meia-noite caia no dia errado e bloqueie o fecho de caixa.
  function diaLocal(s) {
    s = String(s || "");
    if (s.length <= 10) return s.slice(0, 10); // já é YYYY-MM-DD
    var d = new Date(s);
    return isNaN(d) ? s.slice(0, 10) : ymdLocal(d);
  }
  // Soma n meses a uma data sem "transbordar": 31/01 + 1 mês = 28/02 (não 03/03).
  function addMeses(base, n) {
    var d = new Date(base.getFullYear(), base.getMonth() + n, 1);
    var diaMax = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(base.getDate(), diaMax));
    return d;
  }

  var _db = null;
  // Modo protegido: ativado quando a leitura do localStorage falha tendo dados
  // presentes (ex.: JSON truncado por quota). Bloqueia save() para NÃO destruir
  // dados possivelmente recuperáveis. Só sai com um reload depois de resolvido.
  var _protegido = false;

  var MidasData = {
    uid: function (prefix) {
      return (prefix || "id") + "_" + Date.now().toString(36) +
        Math.random().toString(36).slice(2, 7);
    },

    // Hash simples (ofuscação) para a palavra-passe. Nota: login do lado do
    // cliente — protege contra acesso casual, não substitui autenticação real.
    hash: function (str) {
      var h = 5381;
      str = String(str);
      for (var i = 0; i < str.length; i++) {
        h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
      }
      return "h" + h.toString(36);
    },

    // ---- Auth --------------------------------------------------------------
    auth: function () { return this.load().auth; },
    verificarLogin: function (user, pass) {
      var a = this.load().auth;
      return user === a.user && this.hash(pass) === a.passHash;
    },
    definirCredenciais: function (user, nome, novaPass) {
      var a = this.load().auth;
      if (user) a.user = user;
      if (nome != null) a.nome = nome;
      if (novaPass) { a.passHash = this.hash(novaPass); a.precisaTrocar = false; }
      this.save();
      return a;
    },

    load: function () {
      if (_db) return _db;
      var raw = null;
      try { raw = window.localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
      if (raw) {
        try {
          _db = JSON.parse(raw);
          // versão do catálogo ANTES do forward-compat (que preencheria a chave)
          var prevCatalogo = (_db.settings && _db.settings.catalogoVersao) || 0;
          // forward-compat: ensure new keys exist
          var def = defaultDB();
          for (var k in def) { if (!(k in _db)) _db[k] = def[k]; }
          for (var s in def.settings) { if (!(s in _db.settings)) _db.settings[s] = def.settings[s]; }
          // migração: só são permitidas transferência e depósito (conta MIDAS).
          // Remove formas de pagamento descontinuadas (Dinheiro, TPA, Multicaixa Express).
          if (Array.isArray(_db.formasPagamento)) {
            var _descontinuadas = ["Dinheiro", "TPA", "Multicaixa Express", "Multicaixa"];
            _db.formasPagamento = _db.formasPagamento.filter(function (fp) { return _descontinuadas.indexOf(fp) < 0; });
            if (!_db.formasPagamento.length) _db.formasPagamento = ["Transferência", "Depósito"];
          }
          // migração: remove o período "Noite" (não há turmas nocturnas)
          if (Array.isArray(_db.periodos)) {
            _db.periodos = _db.periodos.filter(function (p) { return p !== "Noite"; });
          }
          // migração: emolumentos passam a objetos completos (categoria, valor, estado…)
          if (!_db.emolumentos || !_db.emolumentos.length) {
            _db.emolumentos = seedEmolumentos();
          } else {
            _db.emolumentos = _db.emolumentos.map(function (e) {
              if (typeof e === "string") {
                return { id: MidasData.uid("emo"), nome: e, categoria: e, valor: 0, curso: "", tipoCurso: "", unidade: "", estado: "ativo", observacoes: "" };
              }
              return {
                id: e.id || MidasData.uid("emo"),
                nome: e.nome || e.categoria || "Emolumento",
                categoria: e.categoria || e.nome || "Outros",
                valor: Number(e.valor) || 0,
                curso: e.curso || "", tipoCurso: e.tipoCurso || "", unidade: e.unidade || "",
                estado: e.estado || "ativo", observacoes: e.observacoes || ""
              };
            });
          }
          if (!_db.lixo) _db.lixo = [];
          // atualiza o catálogo oficial de cursos (preserva estudantes e pagamentos)
          if (prevCatalogo < CATALOG_VERSION) {
            _db.cursos = seedCursos();
            _db.settings.catalogoVersao = CATALOG_VERSION;
            // garante que os tipos de curso novos existem na lista
            DEFAULT_TIPOS.forEach(function (t) {
              if (_db.tiposCurso && _db.tiposCurso.indexOf(t) < 0) _db.tiposCurso.push(t);
            });
            this.save();
          }
          if (_db.unidadesRegisto) this.acertarUnidades();
          return _db;
        } catch (e) {
          // Dados EXISTEM mas não puderam ser lidos (ex.: JSON truncado por
          // quota). NÃO sobrescrever — podem ser recuperáveis. Trabalha em
          // memória SEM persistir (modo protegido) e avisa de forma destacada.
          console.error("Dados guardados ilegíveis — proteção contra perda ativada.", e);
          _db = defaultDB();
          _db.cursos = seedCursos();
          _db.emolumentos = seedEmolumentos();
          _protegido = true;
          if (window.C && C.toast) {
            C.toast("Não foi possível ler os dados guardados. Eles NÃO foram apagados. Faça uma cópia de segurança e contacte o suporte antes de continuar.", "err");
          }
          return _db;
        }
      }
      // Sem dados guardados (primeira utilização real): semear e gravar.
      _db = defaultDB();
      _db.cursos = seedCursos();
      _db.emolumentos = seedEmolumentos();
      this.save();
      return _db;
    },

    save: function () {
      if (_protegido) {
        // Cache em estado suspeito após leitura falhada: não gravar por cima
        // do localStorage para não destruir dados possivelmente recuperáveis.
        if (window.console) console.warn("Gravação local bloqueada (modo protegido).");
        return;
      }
      try {
        // Com base online, o navegador guarda só preferências e listas: nunca
        // estudantes, telefones ou pagamentos (computadores partilhados).
        var guardar = _db;
        if (window.MIDAS_SO_SERVIDOR) {
          guardar = Object.assign({}, _db);
          ["estudantes", "pagamentos", "fechos", "estagios", "registos", "leads", "lixo"].forEach(function (k) { guardar[k] = []; });
        }
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(guardar));
      } catch (e) {
        // Ex.: QuotaExceededError. Os dados continuam em memória e (em modo
        // Supabase) são gravados no servidor; só a cache local falhou.
        if (window.console) console.error("Falha ao gravar cache local:", e);
        if (window.C && C.toast) C.toast("Aviso: o navegador está sem espaço e não guardou a cópia local. Veja no indicador de sincronização se falta enviar alguma coisa antes de fechar a página.", "err");
      }
    },

    db: function () { return this.load(); },

    // Verdadeiro quando a cache local entrou em modo protegido (leitura falhada):
    // a camada Supabase usa isto para NÃO espelhar a cache (sementes) por cima
    // dos dados bons do servidor.
    estaProtegido: function () { return _protegido; },

    reset: function () {
      _db = defaultDB();
      _db.cursos = seedCursos();
      _db.emolumentos = seedEmolumentos();
      this.save();
      return _db;
    },

    export: function () { return JSON.stringify(this.load(), null, 2); },

    import: function (json) {
      var data = JSON.parse(json);
      // Valida a forma do backup ANTES de o aceitar — um ficheiro vazio/errado
      // não pode passar (em modo Supabase desencadearia o apagar do servidor).
      if (!data || typeof data !== "object" || !Array.isArray(data.estudantes) || !Array.isArray(data.pagamentos)) {
        throw new Error("Ficheiro de backup inválido (faltam 'estudantes'/'pagamentos').");
      }
      _db = data; this.save(); return _db;
    },

    // ---- Sequence helpers (prefixo/dígitos configuráveis) ------------------
    _fmtNum: function (prefixo, n, digitos) {
      // O ano é o do dia em que o número se atribui; a contagem continua de um ano para o outro.
      return (prefixo || "MIDAS") + "-" + String(this.now()).slice(0, 4) + "-" + String(n).padStart(digitos || 4, "0");
    },
    // Numeração anual: cada tipo de documento tem a sua sequência, que recomeça em 000001 no
    // primeiro registo de cada ano civil (hora de Luanda). Um número dado não volta a ser usado.
    PREFIXOS: { recibo: "REC", matricula: "MAT", estudante: "MIDAS", talao: "TAL", declaracao: "DEC", caixa: "CX", estagio: "EST" },
    _serie: function (tipo, quando) {
      var t = new Date(quando || this.now()).getTime();
      return this.PREFIXOS[tipo] + "-" + new Date((isNaN(t) ? Date.now() : t) + 3600000).toISOString().slice(0, 4) + "-";
    },
    _numerosDe: function (tipo) {
      var db = this.load(), regs = function (t) { return (db.registos || []).filter(function (r) { return r.tipo === t; }).map(function (r) { return r.numero; }); };
      if (tipo === "recibo") return db.pagamentos.map(function (p) { return p.recibo; });
      if (tipo === "talao") return db.pagamentos.map(function (p) { return p.talao; });
      if (tipo === "estudante") return db.estudantes.map(function (e) { return e.matricula; });
      if (tipo === "matricula") return db.estudantes.map(function (e) { return e.numMatricula; });
      if (tipo === "caixa") return db.fechos.map(function (f) { return f.numero; });
      return regs(tipo === "estagio" ? "colocacao" : "documento");
    },
    _seguinte: function (tipo, quando) {
      var serie = this._serie(tipo, quando), s = this.load().settings, n = (s.seqAnual || {})[serie] || 0;
      this._numerosDe(tipo).forEach(function (x) { x = String(x || ""); if (x.indexOf(serie) === 0) n = Math.max(n, Number(x.slice(serie.length)) || 0); });
      return { serie: serie, n: n + 1 };
    },
    proximoNumero: function (tipo, quando) {
      var p = this._seguinte(tipo, quando), s = this.load().settings;
      (s.seqAnual = s.seqAnual || {})[p.serie] = p.n;
      this.save();
      return p.serie + String(p.n).padStart(6, "0");
    },
    verNumero: function (tipo) { var p = this._seguinte(tipo); return p.serie + String(p.n).padStart(6, "0"); },
    nextMatricula: function (quando) { return this.proximoNumero("estudante", quando); },
    nextRecibo: function (quando) { return this.proximoNumero("recibo", quando); },
    peekMatricula: function () { return this.verNumero("estudante"); },
    peekRecibo: function () { return this.verNumero("recibo"); },
    // Número a mostrar num pagamento: o do recibo; antes da confirmação, o do talão provisório.
    numeroDoc: function (p) { return (p && (p.recibo || p.talao)) || ""; },

    // Alocação de número (assíncrona). No backend Supabase é substituída por um
    // contador atómico (RPC) que evita números repetidos entre dispositivos.
    alocarNumero: function (tipo) { return Promise.resolve(this.proximoNumero(tipo)); },
    alocarMatricula: function () { return this.alocarNumero("estudante"); },
    alocarRecibo: function () { return this.alocarNumero("recibo"); },
    gravarNovoEstudante: function (est) { return Promise.resolve(this.saveEstudante(est)); },
    // Inscrição nova: o número do estudante fica para todo o percurso; o da matrícula é o do processo.
    alocarInscricao: function () {
      var self = this;
      return this.alocarMatricula().then(function (n) { return self.alocarNumero("matricula").then(function (m) { return { matricula: n, numMatricula: m || "" }; }); });
    },

    // ---- Emolumentos (cadastro com valor, categoria, curso/unidade…) -------
    categoriasEmolumento: function () { return CATEGORIAS_EMOLUMENTO.slice(); },
    emolumentos: function () { return this.load().emolumentos; },
    emolumentosAtivos: function () {
      return this.load().emolumentos.filter(function (e) { return e.estado === "ativo"; });
    },
    emolumentoById: function (id) {
      return this.load().emolumentos.filter(function (e) { return e.id === id; })[0];
    },
    emolumentoValor: function (id) {
      var e = this.emolumentoById(id);
      return e ? (Number(e.valor) || 0) : 0;
    },
    // Primeiro emolumento ativo de uma categoria (para pré-seleção)
    emolumentoPadrao: function (categoria) {
      var e = this.emolumentosAtivos().filter(function (x) { return x.categoria === categoria; })[0];
      return e ? e.id : (this.emolumentosAtivos()[0] ? this.emolumentosAtivos()[0].id : "");
    },
    saveEmolumento: function (emo) {
      var db = this.load();
      var nome = (emo.nome || "").trim();
      if (!nome) return { error: "Indique o nome do emolumento." };
      // impede duplicação: mesmo nome + curso + unidade
      var dup = db.emolumentos.filter(function (e) {
        return e.id !== emo.id &&
          e.nome.toLowerCase() === nome.toLowerCase() &&
          (e.curso || "") === (emo.curso || "") &&
          (e.unidade || "") === (emo.unidade || "");
      })[0];
      if (dup) return { error: "Já existe este emolumento para o mesmo curso e unidade." };
      var velho = emo.id ? this.emolumentoById(emo.id) : null, hist = (velho && velho.historicoValor) || undefined;
      if (velho && (Number(velho.valor) || 0) !== (Number(emo.valor) || 0)) {
        if (!String(emo.motivo || "").trim()) return { error: "Escreva o motivo da mudança do valor." };
        hist = (hist || []).concat([{ em: this.now(), por: (this.auth && this.auth() && (this.auth().nome || this.auth().user)) || "", antes: Number(velho.valor) || 0, depois: Number(emo.valor) || 0, motivo: String(emo.motivo).trim() }]);
      }
      var rec = {
        historicoValor: hist,
        id: emo.id || this.uid("emo"),
        nome: nome, categoria: emo.categoria || "Outros", valor: Number(emo.valor) || 0,
        curso: emo.curso || "", tipoCurso: emo.tipoCurso || "", unidade: emo.unidade || "",
        estado: emo.estado || "ativo", observacoes: emo.observacoes || ""
      };
      if (emo.id) {
        for (var i = 0; i < db.emolumentos.length; i++) {
          if (db.emolumentos[i].id === emo.id) { db.emolumentos[i] = rec; this.save(); return { emolumento: rec }; }
        }
      }
      db.emolumentos.push(rec); this.save(); return { emolumento: rec };
    },
    toggleEmolumento: function (id) {
      var e = this.emolumentoById(id);
      if (e) { e.estado = e.estado === "ativo" ? "inativo" : "ativo"; this.save(); }
      return e;
    },
    deleteEmolumento: function (id) {
      var db = this.load();
      db.emolumentos = db.emolumentos.filter(function (e) { return e.id !== id; });
      this.save();
    },

    // ---- Reciclagem (recuperação de eliminados) ----------------------------
    lixo: function () { return this.load().lixo || []; },
    _paraLixo: function (tipo, registo) {
      var db = this.load();
      if (!db.lixo) db.lixo = [];
      var item = { id: this.uid("lix"), tipo: tipo, registo: registo, eliminadoEm: this.now() };
      db.lixo.unshift(item);
      if (db.lixo.length > 200) db.lixo = db.lixo.slice(0, 200);
      return item;
    },
    restaurarLixo: function (lixoId) {
      var db = this.load();
      var item = (db.lixo || []).filter(function (x) { return x.id === lixoId; })[0];
      if (!item) return false;
      if (item.tipo === "estudante") db.estudantes.push(item.registo);
      else if (item.tipo === "pagamento") db.pagamentos.push(item.registo);
      db.lixo = db.lixo.filter(function (x) { return x.id !== lixoId; });
      this.save();
      return true;
    },
    esvaziarLixo: function () { var db = this.load(); db.lixo = []; this.save(); },
    now: function () { return nowLocalISO(); },

    // ---- Cursos ------------------------------------------------------------
    cursos: function () { return this.load().cursos; },
    // Cursos ordenados com prioridade institucional: Enfermagem, Farmácia,
    // Análises Clínicas no topo; depois os restantes por ordem alfabética.
    // Listas de escolha: os cursos activos, mais os inactivos que ainda têm estudantes ou registos.
    cursosParaEscolher: function (manter) {
      var db = this.load(), uso = {};
      (db.estudantes || []).concat(db.registos || [], db.leads || [], db.pagamentos || []).forEach(function (x) { if (x && x.curso) uso[x.curso] = 1; if (x && x.cursoId) uso[x.cursoId] = 1; });
      return this.cursosOrdenados().filter(function (c) { return c.estado !== "inativo" || c.nome === manter || uso[c.nome] || uso[c.id]; });
    },
    cursosOrdenados: function () {
      var exact = {
        "curso médio de enfermagem": 0,
        "curso médio de farmácia": 1,
        "curso médio de análises clínicas": 2
      };
      var prio = function (nome) {
        var n = (nome || "").toLowerCase();
        if (exact[n] !== undefined) return exact[n];
        if (n.indexOf("enfermagem") >= 0) return 3;
        if (n.indexOf("farm") >= 0) return 4;
        if (n.indexOf("anális") >= 0 || n.indexOf("analis") >= 0) return 5;
        return 9;
      };
      return this.cursos().slice().sort(function (a, b) {
        var pa = prio(a.nome), pb = prio(b.nome);
        if (pa !== pb) return pa - pb;
        return a.nome < b.nome ? -1 : 1;
      });
    },
    cursoById: function (id) { return this.load().cursos.filter(function (c) { return c.id === id; })[0]; },
    // Também reconhece um nome que o curso já teve: um pagamento antigo nunca fica sem curso.
    cursoByNome: function (nome) {
      var l = this.load().cursos;
      return l.filter(function (c) { return c.nome === nome; })[0] || (nome ? l.filter(function (c) { return (c.nomesAnteriores || []).indexOf(nome) >= 0; })[0] : undefined);
    },
    nomeCursoActual: function (nome) { var c = nome ? this.cursoByNome(nome) : null; return c ? c.nome : (nome || ""); },
    // true quando o estudante referencia um curso que já não existe (eliminado/renomeado)
    cursoEmFalta: function (est) { return !!(est && est.curso && !this.cursoByNome(est.curso)); },
    saveCurso: function (curso) {
      var db = this.load();
      if (curso.id) {
        for (var i = 0; i < db.cursos.length; i++) {
          if (db.cursos[i].id === curso.id) {
            db.cursos[i] = curso; this.save(); return curso; }
        }
      }
      curso.id = this.uid("crs");
      db.cursos.push(curso); this.save(); return curso;
    },
    // Um nome serve um só curso, também depois de mudar. Devolve a frase do erro, ou "".
    erroNomeCurso: function (id, nome) {
      var n = this._normNome(nome), self = this;
      var c = this.cursos().filter(function (x) { return x.id !== id && [x.nome].concat(x.nomesAnteriores || []).some(function (y) { return self._normNome(y) === n; }); })[0];
      return c ? (this._normNome(c.nome) === n ? "Já existe um curso com este nome." : "Este nome já foi do curso «" + c.nome + "».") : "";
    },
    // Tudo o que está ligado a um curso: com isto, ele não se elimina.
    referenciasCurso: function (id) {
      var db = this.load(), c = this.cursoById(id), r = { estudantes: 0, pagamentos: 0, registos: 0, total: 0 };
      if (!c) return r;
      var nomes = [c.nome].concat(c.nomesAnteriores || []), eh = function (x) { return nomes.indexOf(x.curso) >= 0 || x.cursoId === id; };
      r.estudantes = db.estudantes.filter(eh).length; r.pagamentos = db.pagamentos.filter(eh).length; r.registos = (db.registos || []).filter(eh).length;
      r.total = r.estudantes + r.pagamentos + r.registos;
      return r;
    },
    // Muda o nome do curso e de tudo o que o guarda por nome, de uma só vez. Os pagamentos ficam como foram
    // emitidos: o curso lembra os nomes anteriores e continua ligado a eles.
    renomearCurso: function (id, novo) {
      var db = this.load(), c = this.cursoById(id), nome = String(novo || "").trim(), r = { estudantes: 0, registos: 0 };
      var erro = !c ? "Curso não encontrado." : !nome ? "Indique o nome do curso." : this.erroNomeCurso(id, nome);
      if (erro) return Promise.reject(new Error(erro));
      var antigo = c.nome, grupo = antigo + " · ";
      if (antigo === nome) return Promise.resolve(r);
      // Sem turma, o grupo do estudante chama-se «Curso · Período».
      var troca = function (v) { return v === antigo ? nome : String(v || "").indexOf(grupo) === 0 ? nome + String(v).slice(antigo.length) : v; };
      c.nomesAnteriores = (c.nomesAnteriores || []).filter(function (x) { return x !== nome && x !== antigo; }).concat(antigo);
      c.nome = nome;
      db.estudantes.forEach(function (e) { if (e.curso === antigo) { e.curso = nome; r.estudantes++; } });
      (db.registos || []).forEach(function (x) {
        var mudou = false;
        ["curso", "turma", "alvo"].forEach(function (k) { var v = x[k] ? troca(x[k]) : x[k]; if (v !== x[k]) { x[k] = v; mudou = true; } });
        if (mudou) r.registos++;
      });
      (db.emolumentos || []).concat(db.leads || []).forEach(function (x) { if (x.curso === antigo) x.curso = nome; });
      this.save();
      return Promise.resolve(r);
    },
    deleteCurso: function (id) {
      if (this.referenciasCurso(id).total) throw new Error("Este curso tem estudantes ou histórico e não pode ser eliminado. Passe-o a inactivo.");
      var db = this.load();
      db.cursos = db.cursos.filter(function (c) { return c.id !== id; });
      this.save();
    },
    /* A unidade tem identificador permanente; o nome pode mudar. Pagamentos, fechos e despesas guardam o nome que
       tinham na altura; para somar e filtrar, o ecrã usa o nome actual. Ao gravar, segue o nome da altura. */
    unidadeRegisto: function (u) {
      return (this.load().unidadesRegisto || []).filter(function (x) { return x.nome === u || (x.nomesAnteriores || []).indexOf(u) >= 0; })[0] || null;
    },
    unidadeActual: function (u) { var r = u ? this.unidadeRegisto(u) : null; return r ? r.nome : u; },
    unidadeDaEpoca: function (x) { return x && x.toJSON ? x.toJSON().unidade : (x || {}).unidade; },
    acertarUnidade: function (x) {
      var velha = x && x.unidade, nova = velha ? this.unidadeActual(velha) : velha;
      if (!velha || nova === velha) return x;
      if (!x.toJSON) Object.defineProperty(x, "toJSON", { enumerable: false, value: function () { return Object.assign({}, this, { unidade: velha }); } });
      x.unidade = nova;
      return x;
    },
    acertarUnidades: function () {
      var db = this.load(), self = this;
      if (!(db.unidadesRegisto || []).some(function (r) { return (r.nomesAnteriores || []).length; })) return;
      [db.pagamentos, db.fechos, db.registos].forEach(function (l) { (l || []).forEach(function (x) { self.acertarUnidade(x); }); });
    },
    erroNomeUnidade: function (u, novo) {
      var self = this, n = this._normNome(String(novo || "").trim());
      if (!n) return "Escreva o nome novo da unidade.";
      if (n === "todas") return "«Todas» não pode ser o nome de uma unidade.";
      var reg = this.unidadeRegisto(u) || {};
      var outra = (this.load().unidades || []).some(function (x) { return x !== u && self._normNome(x) === n; }) ||
        (this.load().unidadesRegisto || []).some(function (x) { return x.id !== reg.id && [x.nome].concat(x.nomesAnteriores || []).some(function (y) { return self._normNome(y) === n; }); });
      return outra ? "Já existe, ou já existiu, outra unidade com esse nome." : "";
    },
    renomearUnidade: function (u, novo) {
      var db = this.load(), nome = String(novo || "").trim().replace(/\s+/g, " "), erro = this.erroNomeUnidade(u, nome), r = { estudantes: 0, registos: 0 };
      if (db.unidades.indexOf(u) < 0) erro = "Unidade não encontrada.";
      if (erro) return Promise.reject(new Error(erro));
      if (u === nome) return Promise.resolve(r);
      var reg = this.unidadeRegisto(u);
      if (!reg) { reg = { id: this.uid("uni"), nome: u, nomesAnteriores: [], activa: true }; db.unidadesRegisto = (db.unidadesRegisto || []).concat(reg); }
      reg.nomesAnteriores = (reg.nomesAnteriores || []).filter(function (x) { return x !== nome && x !== u; }).concat(u);
      reg.nome = nome;
      db.unidades[db.unidades.indexOf(u)] = nome;
      var historia = { despesa: 1, devolucao: 1, stock_mov: 1, documento: 1, acesso: 1 };
      db.estudantes.forEach(function (e) { if (e.unidade === u) { e.unidade = nome; r.estudantes++; } });
      (db.registos || []).forEach(function (x) {
        if (x.alvoTipo === "unidade" && x.alvo === u) { x.alvo = nome; r.registos++; }
        if (x.unidade === u && !historia[x.tipo]) { x.unidade = nome; r.registos++; }
      });
      (db.emolumentos || []).concat(db.leads || [], db.estagios || []).forEach(function (x) { if (x.unidade === u) x.unidade = nome; });
      this.acertarUnidades();
      this.save();
      return Promise.resolve(r);
    },
    // O que está ligado a uma unidade: com isto, ela não sai da lista.
    referenciasUnidade: function (u) {
      var db = this.load(), n = function (l) { return (l || []).filter(function (x) { return x.unidade === u; }).length; };
      var r = { estudantes: n(db.estudantes), pagamentos: n(db.pagamentos), registos: n(db.registos) + n(db.fechos) };
      r.total = r.estudantes + r.pagamentos + r.registos;
      return r;
    },
    /* Documento de identificação. BI angolano: 9 algarismos, 2 letras, 3 algarismos.
       Outro documento só quando é declarado. O mesmo número não serve dois estudantes, em nenhuma unidade. */
    normDocumento: function (v) { return String(v || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); },
    erroDocumento: function (numero, tipo, idProprio) {
      var self = this, n = this.normDocumento(numero);
      if (!n) return "Indique o número do documento.";
      if (!tipo || tipo === "BI") { if (!/^\d{9}[A-Z]{2}\d{3}$/.test(n)) return "O BI tem 9 algarismos, 2 letras e 3 algarismos. Exemplo: 001234567LA041."; }
      else if (!/^[0-9A-Z]{5,20}$/.test(n)) return "O número do documento tem de ter entre 5 e 20 letras e algarismos.";
      var ja = this.estudantes().filter(function (e) { return e.id !== idProprio && e.bi && self.normDocumento(e.bi) === n; })[0];
      return ja ? "Já existe um estudante com este documento (n.º " + (ja.matricula || "—") + "). Abra a ficha dele em vez de criar outra." : "";
    },
    // Acrescenta os cursos oficiais que faltam. Os que existem ficam como estão, com os preços e o nome que a Direcção lhes deu.
    reporCatalogo: function () {
      var db = this.load();
      var self = this, novos = seedCursos().filter(function (c) { return !self.cursoByNome(c.nome); });
      db.cursos = db.cursos.concat(novos);
      db.settings.catalogoVersao = CATALOG_VERSION;
      this.save();
      return novos;
    },

    // ---- Estudantes --------------------------------------------------------
    estudantes: function () { return this.load().estudantes; },
    estudanteById: function (id) { return this.load().estudantes.filter(function (e) { return e.id === id; })[0]; },

    // Consulta paginada de estudantes (versão local — também serve de fallback
    // offline da versão Supabase). Devolve sempre uma Promise para uma API única
    // entre modo local e modo servidor.
    // opts: { busca, curso, estado, ordenar:'recente'|'nome', pagina, porPagina }
    queryEstudantes: function (opts) {
      opts = opts || {};
      var self = this;
      // Normaliza igual à pesquisa inteligente (ignora acentos): "joao" encontra "João".
      var q = this._normNome(opts.busca || "");
      var fc = opts.curso || "", fe = opts.estado || "";
      var lista = this.estudantes().filter(function (e) {
        if (fc && e.curso !== fc) return false;
        if (fe && e.estado !== fe) return false;
        if (q) {
          var hay = self._normNome((e.nome || "") + " " + (e.contacto || "") + " " + (e.matricula || "") + " " + (e.curso || "") + " " + (e.bi || ""));
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      });
      if (opts.ordenar === "nome") lista.sort(function (a, b) { return (a.nome || "") < (b.nome || "") ? -1 : 1; });
      else lista.sort(function (a, b) { return (a.dataMatricula || "") < (b.dataMatricula || "") ? 1 : -1; }); // recente primeiro
      var total = lista.length;
      var pp = Math.max(1, opts.porPagina || 50);
      var nPaginas = Math.max(1, Math.ceil(total / pp));
      var pag = Math.min(nPaginas, Math.max(1, opts.pagina || 1));
      var ini = (pag - 1) * pp;
      return Promise.resolve({ rows: lista.slice(ini, ini + pp), total: total, pagina: pag, porPagina: pp, nPaginas: nPaginas, servidor: false });
    },
    saveEstudante: function (est) {
      var db = this.load();
      // Desistente: a cobrança pára na data da desistência.
      if (est.estado === "desistente") { if (!est.trancadoEm) { est.trancadoEm = ymdLocal(new Date()); est.trancadoPor = "desistência"; } }
      else if (est.trancadoPor === "desistência") { est.trancadoEm = ""; est.trancadoPor = ""; }
      if (est.id) {
        for (var i = 0; i < db.estudantes.length; i++) {
          if (db.estudantes[i].id === est.id) { db.estudantes[i] = est; this.save(); return est; }
        }
      }
      est.id = this.uid("est");
      db.estudantes.push(est); this.save(); return est;
    },
    deleteEstudante: function (id) {
      var db = this.load();
      var rec = this.estudanteById(id);
      var lx = rec ? this._paraLixo("estudante", rec) : null;
      db.estudantes = db.estudantes.filter(function (e) { return e.id !== id; });
      this.save();
      return lx; // item de lixo criado (para a camada Supabase espelhar na tabela)
    },

    // ---- Pagamentos / Recibos ---------------------------------------------
    pagamentos: function () { return this.load().pagamentos; },
    pagamentoById: function (id) { return this.load().pagamentos.filter(function (p) { return p.id === id; })[0]; },
    pagamentosDeEstudante: function (estId) {
      return this.load().pagamentos.filter(function (p) { return p.estudanteId === estId; });
    },
    savePagamento: function (pag) {
      var db = this.load();
      if (pag.id) {
        for (var i = 0; i < db.pagamentos.length; i++) {
          if (db.pagamentos[i].id === pag.id) { db.pagamentos[i] = pag; this.save(); return pag; }
        }
      }
      pag.id = this.uid("pag");
      db.pagamentos.push(pag); this.save(); return pag;
    },
    deletePagamento: function (id) {
      var db = this.load();
      var rec = this.pagamentoById(id);
      var lx = rec ? this._paraLixo("pagamento", rec) : null;
      db.pagamentos = db.pagamentos.filter(function (p) { return p.id !== id; });
      this.save();
      return lx;
    },
    // Cria um pagamento (recibo) a partir de um estudante + dados. Devolve uma
    // Promise<pagamento> (o número do recibo é alocado de forma atómica). Suporta
    // vários emolumentos por recibo (extra.itens); valida a data e bloqueia dias
    // já fechados. (Lógica de dinheiro centralizada e testável.)
    criarPagamento: function (est, extra) {
      var self = this; extra = extra || {};
      var data = extra.data || this.now();
      var dia = String(data).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || isNaN(new Date(dia + "T00:00:00").getTime())) {
        return Promise.reject(new Error("Data do pagamento inválida (" + data + "). Use o formato AAAA-MM-DD."));
      }
      if (dia > ymdLocal(new Date())) {
        return Promise.reject(new Error("A data do pagamento não pode ser no futuro (" + dia + ")."));
      }
      var P = window.MidasPerfil, atras = Math.round((Date.parse(ymdLocal(new Date())) - Date.parse(dia)) / 86400000);
      if (P && !P.direccao() && atras > 7) return Promise.reject(new Error("A data do pagamento (" + dia + ") tem mais de 7 dias. Corrija-a; se estiver certa, só a Direcção o pode registar."));
      if (P && atras > 366) return Promise.reject(new Error("A data do pagamento (" + dia + ") tem mais de um ano. Corrija-a; o histórico antigo entra por «Importar do Excel»."));
      if (!est || !est.id || !this.estudanteById(est.id)) return Promise.reject(new Error("Escolha um estudante já matriculado."));
      var linhasP = (extra.itens && extra.itens.length) ? extra.itens : [{ categoria: extra.categoria, emolumento: extra.emolumento, valorPago: extra.valorPago }];
      if (linhasP.some(function (l) { return !(Number(l.valorPago) > 0); })) return Promise.reject(new Error("Cada linha do pagamento tem de ter um valor maior do que zero."));
      var mensal = this._validarMensalidade(est, linhasP, extra.mesReferencia, data), erroM = mensal.erro;
      if (erroM) return Promise.reject(new Error(erroM));
      var cursoE = est.curso ? this.cursoByNome(est.curso) : null;
      var mensalidadeActual = cursoE ? Number(cursoE.valorMensalidade) || 0 : 0;
      if (this.diaFechadoPara(data, est.unidade || "")) {
        return Promise.reject(new Error("O caixa do dia " + dia + (est.unidade ? " (" + est.unidade + ")" : "") + " já está fechado — reabra o fecho desse dia para registar."));
      }
      // Por confirmar: só tem número de talão. O do recibo é dado na confirmação.
      var provisorio = extra.confirmado === undefined && this.cfgAcademico && this.cfgAcademico().confirmacaoObrigatoria;
      return (provisorio ? this.alocarNumero("talao") : Promise.resolve("")).then(function (talao) {
        return talao ? { talao: talao, recibo: "" } : self.alocarRecibo().then(function (r) { return { recibo: r }; });
      }).then(function (num) {
        var itens = (extra.itens && extra.itens.length) ? extra.itens : null;
        var valorTotal = itens
          ? itens.reduce(function (s, it) { return s + (Number(it.valorPago) || 0); }, 0)
          : (Number(extra.valorPago) || 0);
        var resumoEmol = itens
          ? (itens.length === 1 ? itens[0].emolumento : itens.map(function (it) { return it.emolumento; }).join(" + "))
          : (extra.emolumento || "Outros");
        var pag = {
          recibo: num.recibo, talao: num.talao || undefined,
          estudanteId: est.id, estudanteNome: est.nome, matricula: est.matricula,
          contacto: est.contacto, curso: est.curso, periodo: est.periodo,
          unidade: est.unidade, tipoCurso: est.tipoCurso, duracao: est.duracao, regime: est.regime,
          data: data, registadoEm: self.now(),
          emolumentoId: itens && itens.length === 1 ? itens[0].emolumentoId : (extra.emolumentoId || ""),
          emolumento: resumoEmol,
          categoria: itens ? (itens[0].categoria || "") : (extra.categoria || ""),
          itens: itens || undefined,
          mesReferencia: extra.mesReferencia || "",
          valorMensalidade: mensalidadeActual || undefined,
          mesesPagos: mensal.meses || undefined,
          modulo: est.modulo || "",
          valorPago: valorTotal,
          formaPagamento: extra.formaPagamento || "",
          parcial: extra.parcial, parcialMotivo: extra.parcialMotivo, autorizacaoParcialId: extra.autorizacaoParcialId,
          // "Recebido por": nunca deixar vazio — recai no utilizador autenticado.
          funcionario: extra.funcionario || (self.auth && self.auth().nome) || "",
          referencia: extra.referencia || "",
          observacoes: extra.observacoes || "",
          chaveOperacao: extra.chaveOperacao || undefined
        };
        return self.gravarNovoPagamento ? self.gravarNovoPagamento(pag) : self.savePagamento(pag);
      });
    },
    // Mensalidade: só inteira, e cada mês só se paga uma vez. Devolve { erro, meses }.
    // Nos cursos com plano de mensalidades, o preço de cada mês vem da tabela (D.erroMensalidade);
    // nos outros, vale a mensalidade do curso.
    _validarMensalidade: function (est, linhas, mes, quando) {
      var self = this;
      var eh = function (l) { var t = self._normNome((l.categoria || "") + " " + (l.emolumento || "")); return /propina|mensalidade/.test(t) && !/multa/.test(t); };
      var somaM = function (ls) { return ls.filter(eh).reduce(function (s, l) { return s + (Number(l.valorPago) || 0); }, 0); };
      var total = somaM(linhas);
      if (!total) return { erro: "", meses: 0 };
      var c = est.curso ? this.cursoByNome(est.curso) : null, unit = c ? Number(c.valorMensalidade) || 0 : 0, n = 0;
      var plano = this.mensalidadesAPagar ? this.mensalidadesAPagar(est, quando || "") : null;
      if (plano) {
        var e = this.erroMensalidade(est, total, quando || "");
        if (e) return { erro: e, meses: 0 };
        for (var s = 0; s < total && n < plano.length; n++) s += plano[n].valor;
      } else {
        if (!unit) return { erro: "", meses: 0 };
        if (Math.abs(total / unit - Math.round(total / unit)) > 1e-9) return { erro: "A mensalidade só se paga inteira: " + unit + " Kz por mês (ou múltiplos).", meses: 0 };
        n = Math.round(total / unit);
      }
      var idxMes = function (m) { var x = String(m || "").match(/^(\d{4})-(\d{2})/); return x ? +x[1] * 12 + (+x[2] - 1) : null; };
      var ini = idxMes(mes), jaPagos = 0, choque = "", max = (c && this._mesesDuracao(c.duracao)) || 18;
      this.pagamentosDeEstudante(est.id).forEach(function (p) {
        if (p.anulado) return;
        var t = somaM((p.itens && p.itens.length) ? p.itens : [p]);
        if (!t) return;
        var k = Number(p.mesesPagos) || Math.max(1, Math.round(t / (Number(p.valorMensalidade) || unit || t))); jaPagos += k;
        var a = idxMes(p.mesReferencia);
        if (ini != null && a != null && ini < a + k && a < ini + n) choque = self.numeroDoc(p);
      });
      if (choque) return { erro: "Este mês já está pago (n.º " + choque + ").", meses: 0 };
      if (!plano && jaPagos + n > max) return { erro: "O valor ultrapassa as " + max + " mensalidades do curso (já pagas: " + jaPagos + ").", meses: 0 };
      return { erro: "", meses: n };
    },
    // Dinheiro recebido: só o que a Direcção confirmou e não foi anulado. Critério único dos relatórios.
    ehRecebido: function (p) { return !!p && p.confirmado !== false && !p.anulado; },
    pagamentosRecebidos: function () { return this.pagamentos().filter(this.ehRecebido); },
    // Os anulados continuam na lista de pagamentos, com valor 0 e o valor original guardado
    // (D.anularPagamento está em financas-app.js).
    anulados: function () { return this.load().pagamentos.filter(function (p) { return p.anulado; }); },
    // Números de recibo em falta na sequência (gastos sem recibo registado).
    lacunasRecibos: function () {
      var series = {}, f = [];
      this.load().pagamentos.forEach(function (p) {
        var m = String(p.recibo || "").match(/^(.*?)(\d+)$/); if (!m) return;
        var x = series[m[1]] = series[m[1]] || { tem: {}, max: 0, casas: m[2].length }; x.tem[+m[2]] = 1; if (+m[2] > x.max) x.max = +m[2];
      });
      Object.keys(series).sort().forEach(function (k) { var x = series[k]; for (var i = 1; i < x.max && f.length < 500; i++) if (!x.tem[i]) f.push(k + String(i).padStart(x.casas, "0")); });
      return f;
    },
    // Resumo do caixa de um dia (por forma de pagamento, emolumento e funcionário).
    resumoCaixa: function (ymd, funcionario, unidade) {
      var pags = this.pagamentosDoDia(ymd, funcionario, unidade);
      // Buckets das formas configuradas (mostram 0 quando não há movimento) +
      // qualquer forma antiga encontrada nos pagamentos (não se perde histórico).
      var totais = {}; (this.load().formasPagamento || DEFAULT_FORMAS).forEach(function (f) { totais[f] = 0; }); totais["Outras"] = 0;
      var porEmol = {}, porFunc = {}, totalGeral = 0;
      pags.forEach(function (p) {
        var v = Number(p.valorPago) || 0; totalGeral += v;
        var forma = p.formaPagamento;
        if (forma) totais[forma] = (totais[forma] || 0) + v; else totais["Outras"] += v;
        var fn = p.funcionario || "—"; porFunc[fn] = (porFunc[fn] || 0) + v;
        if (p.itens && p.itens.length) {
          p.itens.forEach(function (it) { var k = it.emolumento || "Outros"; porEmol[k] = (porEmol[k] || 0) + (Number(it.valorPago) || 0); });
        } else { var k = p.emolumento || "Outros"; porEmol[k] = (porEmol[k] || 0) + v; }
      });
      var recibos = pags.slice().sort(function (a, b) { return (a.data || "") < (b.data || "") ? 1 : -1; });
      return { recibos: recibos, totais: totais, porEmol: porEmol, porFunc: porFunc, totalGeral: totalGeral };
    },

    // ---- Fecho de caixa ----------------------------------------------------
    fechos: function () { return this.load().fechos || []; },
    fechoById: function (id) { return (this.load().fechos || []).filter(function (f) { return f.id === id; })[0]; },
    // Pagamentos de um dia (YYYY-MM-DD), opcionalmente de um funcionário e de uma unidade
    pagamentosDoDia: function (ymd, funcionario, unidade) {
      return this.load().pagamentos.filter(function (p) {
        if (diaLocal(p.data) !== ymd) return false;
        if (funcionario && p.funcionario !== funcionario) return false;
        if (unidade && unidade !== "Todas" && p.unidade !== unidade) return false;
        return true;
      });
    },
    saveFecho: function (fecho) {
      var db = this.load();
      if (!db.fechos) db.fechos = [];
      if (fecho.id) {
        for (var i = 0; i < db.fechos.length; i++) {
          if (db.fechos[i].id === fecho.id) { db.fechos[i] = fecho; this.save(); return fecho; }
        }
      }
      fecho.id = this.uid("fec");
      db.fechos.push(fecho); this.save(); return fecho;
    },
    deleteFecho: function (id) {
      var db = this.load();
      db.fechos = (db.fechos || []).filter(function (f) { return f.id !== id; });
      this.save();
    },
    // O caixa fecha por unidade. Um fecho sem unidade (ou "Todas") fecha o dia em todas.
    // Só conta o fecho de "Todos" os funcionários; o de um só é um resumo.
    // Sem indicar a unidade, o dia só está fechado se não faltar nenhuma unidade com movimento.
    caixaDiaFechado: function (ymd, unidade) {
      var fs = (this.load().fechos || []).filter(function (f) { return diaLocal(f.data) === ymd && (!f.funcionario || f.funcionario === "Todos"); });
      var fechada = function (u) { return fs.some(function (f) { return !f.unidade || f.unidade === "Todas" || f.unidade === u; }); };
      if (unidade !== undefined) return fechada(unidade);
      return fs.length > 0 && this.pagamentosDoDia(ymd).every(function (p) { return fechada(p.unidade || ""); });
    },
    // O dia (local) de uma data/timestamp já está fechado nessa unidade?
    diaFechadoPara: function (data, unidade) { return this.caixaDiaFechado(diaLocal(data), unidade); },
    // Diz porque não se pode guardar este fecho ("" se pode): o mesmo dinheiro não entra em dois fechos.
    erroFecho: function (ymd, unidade) {
      var todas = !unidade || unidade === "Todas";
      var ja = (this.load().fechos || []).filter(function (f) {
        return diaLocal(f.data) === ymd && (!f.funcionario || f.funcionario === "Todos") && (todas || !f.unidade || f.unidade === "Todas" || f.unidade === unidade);
      })[0];
      return ja ? "O dia " + ymd + " já tem fecho (" + (ja.unidade || "Todas") + "). " + (!window.MidasPerfil || window.MidasPerfil.e("admin") ? "Elimine-o primeiro se precisar de fechar de novo." : "Se precisar de fechar de novo, peça ao Director-Geral que o elimine.") : "";
    },
    // Dia e unidade MAIS ANTIGOS (antes de hoje) com movimentos por fechar, ou null.
    // Com a unidade indicada, as outras unidades não bloqueiam.
    caixaPorFechar: function (unidade) {
      var hoje = ymdLocal(new Date()), self = this, vistos = {}, lista = [];
      this.load().pagamentos.forEach(function (p) {
        var d = diaLocal(p.data), u = p.unidade || "", k = d + "|" + u;
        // Lançado depois do próprio dia: avisa a Direcção (alertas), mas não pára a Secretaria.
        if (p.anulado || (p.registadoEm && diaLocal(p.registadoEm) > d)) return;
        if (!d || d >= hoje || vistos[k] || (unidade && u !== unidade)) return;
        vistos[k] = true;
        if (!self.caixaDiaFechado(d, u)) lista.push({ dia: d, unidade: u });
      });
      return lista.sort(function (a, b) { return a.dia < b.dia ? -1 : 1; })[0] || null;
    },
    caixaBloqueado: function (unidade) { var c = this.caixaPorFechar(unidade); return c ? c.dia : null; },

    // ---- Estágios ----------------------------------------------------------
    estagios: function () { return this.load().estagios || []; },
    estagioById: function (id) { return (this.load().estagios || []).filter(function (e) { return e.id === id; })[0]; },
    estagiosDeEstudante: function (estId) { return (this.load().estagios || []).filter(function (e) { return e.estudanteId === estId; }); },
    saveEstagio: function (est) {
      var db = this.load();
      if (!db.estagios) db.estagios = [];
      if (est.id) {
        for (var i = 0; i < db.estagios.length; i++) {
          if (db.estagios[i].id === est.id) { db.estagios[i] = est; this.save(); return est; }
        }
      }
      throw new Error("Os estágios registam-se em «Académico e Estágios», onde o sistema confere os pagamentos.");
    },
    deleteEstagio: function (id) {
      var db = this.load();
      db.estagios = (db.estagios || []).filter(function (e) { return e.id !== id; });
      this.save();
    },

    // ---- Aptidão para a defesa --------------------------------------------
    // Catálogo de critérios possíveis para a Aptidão à Defesa (configuráveis).
    // tipo: "propinas" (saldo<=0), "estagio" (curricular concluído) ou "emol"
    // (existe pagamento cuja categoria/emolumento contém "frag", já normalizado).
    // frags: lista de fragmentos (já normalizados, sem acentos/minúsculas) que,
    // se encontrados no nome/categoria de um pagamento, satisfazem o critério.
    _CRITERIOS_APTIDAO: [
      { id: "propinas", nome: "Propinas regularizadas", tipo: "propinas" },
      { id: "estagio_concl", nome: "Estágio curricular concluído", tipo: "estagio" },
      { id: "estagio_pago", nome: "Estágio curricular pago", tipo: "emol", frags: ["estagio curricular"] },
      { id: "exame", nome: "Exame prático pago", tipo: "emol", frags: ["exame pratico"] },
      { id: "tunica", nome: "Túnica paga", tipo: "emol", frags: ["tunica"] },
      { id: "defesa", nome: "Emolumentos da defesa pagos", tipo: "emol", frags: ["emolumentos da defesa"] },
      { id: "juri", nome: "Mesa do júri paga", tipo: "emol", frags: ["juri", "jurado"] },
      { id: "sala", nome: "Sala da defesa paga", tipo: "emol", frags: ["sala da defesa", "sala de defesa"] },
      { id: "orientacao", nome: "Orientação paga", tipo: "emol", frags: ["orientacao"] },
      { id: "termo", nome: "Termo de frequência pago", tipo: "emol", frags: ["termo"] }
    ],
    // Critérios ativos (settings.criteriosAptidao = lista de ids). Sem definição
    // => todos ativos (predefinição).
    criteriosAptidaoAtivos: function () {
      var ids = this.load().settings.criteriosAptidao;
      var cat = this._CRITERIOS_APTIDAO;
      if (!Array.isArray(ids)) return cat.slice();
      return cat.filter(function (c) { return ids.indexOf(c.id) >= 0; });
    },
    aptidaoDefesa: function (est) {
      var self = this;
      if (!est) return { apto: false, criterios: [], motivos: ["Estudante inválido"] };
      // Só conta o que a Direcção confirmou e não foi anulado.
      var pags = this.pagamentosDeEstudante(est.id).filter(function (p) { return !p.anulado && p.confirmado !== false; });
      // Procura, em qualquer pagamento (incl. itens de recibos multi-emolumento),
      // algum dos fragmentos do critério. Ignora acentos e maiúsculas.
      var temAlgum = function (frags) {
        return pags.some(function (p) {
          var textos = [self._normNome((p.categoria || "") + " " + (p.emolumento || ""))];
          if (p.itens && p.itens.length) p.itens.forEach(function (it) {
            textos.push(self._normNome((it.categoria || "") + " " + (it.emolumento || "")));
          });
          return frags.some(function (f) { return textos.some(function (t) { return t.indexOf(f) >= 0; }); });
        });
      };
      // C8: total pago numa categoria (rateia recibos multi-emolumento).
      var pagoCategoria = function (frags) {
        var tot = 0;
        pags.forEach(function (p) {
          if (p.itens && p.itens.length) {
            p.itens.forEach(function (it) {
              if (frags.some(function (f) { return self._normNome((it.categoria || "") + " " + (it.emolumento || "")).indexOf(f) >= 0; })) tot += Number(it.valorPago) || 0;
            });
          } else if (frags.some(function (f) { return self._normNome((p.categoria || "") + " " + (p.emolumento || "")).indexOf(f) >= 0; })) {
            tot += Number(p.valorPago) || 0;
          }
        });
        return tot;
      };
      // Valor configurado esperado para a categoria (maior emolumento que casa).
      var emols = this.load().emolumentos || [];
      var valorEsperado = function (frags) {
        var max = 0;
        emols.forEach(function (em) {
          var t = self._normNome((em.categoria || "") + " " + (em.nome || ""));
          if (frags.some(function (f) { return t.indexOf(f) >= 0; })) max = Math.max(max, Number(em.valor) || 0);
        });
        return max;
      };
      var estagioConcluido = this.estagiosDeEstudante(est.id).some(function (e) {
        return self._normNome(e.tipo).indexOf("curricular") >= 0 && self._normNome(e.estado).indexOf("conclu") >= 0;
      }) || (this.load().registos || []).some(function (c) { // colocações do ecrã Académico
        return c.tipo === "colocacao" && c.estudanteId === est.id && self._normNome(c.tipoEstagio).indexOf("curricular") >= 0 && self._normNome(c.estado).indexOf("conclu") >= 0;
      });
      var crit = this.criteriosAptidaoAtivos().map(function (c) {
        var ok;
        if (c.tipo === "propinas") ok = self.saldoDevedor(est) <= 0;
        else if (c.tipo === "estagio") ok = estagioConcluido;
        else {
          var fr = c.frags || [c.frag];
          var esp = valorEsperado(fr);
          // Se há valor configurado, exige o montante pago >= esperado; senão,
          // basta existir um pagamento dessa categoria (retrocompatível).
          ok = esp > 0 ? (pagoCategoria(fr) >= esp - 0.005) : temAlgum(fr);
        }
        return { id: c.id, nome: c.nome, ok: ok };
      });
      var motivos = crit.filter(function (c) { return !c.ok; }).map(function (c) { return c.nome; });
      return { apto: motivos.length === 0, criterios: crit, motivos: motivos };
    },

    // ---- Mapa de propinas / carnê -----------------------------------------
    _mesesDuracao: function (duracao) {
      var m = String(duracao || "").match(/(\d+)\s*m[eê]s/i); // "12 meses", "1 mês"
      return m ? parseInt(m[1], 10) : 0;
    },
    // Valor pago pelo estudante que conta para a dívida do CURSO (inscrição,
    // matrícula, propinas, estágio, defesa, certificado). Compras à parte —
    // túnica/bata, fascículo, cartão, declarações, aulas práticas, exames,
    // multas, "Outros"… — NÃO abatem a dívida do curso. Recibos com vários
    // emolumentos contam item a item. Pagamentos sem categoria contam (legado).
    _valorCurso: function (p) {
      var self = this;
      var CURSO = ["inscri", "matricula", "propina", "mensalidade", "estagio", "defesa", "juri", "certificado"];
      var conta = function (cat, emol) {
        var t = self._normNome((cat || "") + " " + (emol || "")).trim();
        if (!t) return true;
        return CURSO.some(function (f) { return t.indexOf(f) >= 0; });
      };
      if (p.itens && p.itens.length) {
        return p.itens.reduce(function (a, it) {
          return a + (conta(it.categoria, it.emolumento) ? (Number(it.valorPago) || 0) : 0);
        }, 0);
      }
      return conta(p.categoria, p.emolumento) ? (Number(p.valorPago) || 0) : 0;
    },
    pagoCursoEstudante: function (estId) {
      var self = this;
      return this.pagamentosDeEstudante(estId).reduce(function (s, p) { return s + self._valorCurso(p); }, 0);
    },
    mapaPropinas: function (est) {
      var itens = [];
      var pago0 = est ? this.pagoCursoEstudante(est.id) : 0;
      var curso = est && est.curso ? this.cursoByNome(est.curso) : null;
      if (!est || !curso) return { itens: itens, totalPrevisto: 0, totalPago: pago0, totalDivida: 0 };
      var hojeYMD = ymdLocal(new Date());
      var inscricaoItem = null;
      var push = function (categoria, descricao, previsto, venc) {
        if (!(Number(previsto) > 0)) return;
        var it = { categoria: categoria, descricao: descricao, valorPrevisto: Number(previsto) || 0, vencimento: venc || "" };
        itens.push(it);
        return it;
      };
      inscricaoItem = push("Inscrição", "Inscrição", curso.valorInscricao);
      push("Matrícula", "Matrícula", curso.valorMatricula);
      var nMeses = this._mesesDuracao(curso.duracao);
      var inicio = est.dataMatricula ? new Date(String(est.dataMatricula).slice(0, 10) + "T00:00:00") : null;
      for (var i = 0; i < nMeses; i++) {
        var venc = "";
        if (inicio && !isNaN(inicio)) { venc = ymdLocal(addMeses(inicio, i)); }
        push("Propina", "Mensalidade " + (i + 1), curso.valorMensalidade, venc);
      }
      push("Estágio", "Estágio", curso.valorEstagio);
      push("Defesa", "Defesa", curso.valorDefesa);
      push("Certificado", "Certificado", curso.valorCertificado);

      // O valor CONTRATADO do curso (valorTotal) é a fonte de verdade do preço.
      // Se a soma das linhas (inscrição + mensalidades + extras) não bater certo
      // com o valorTotal, reconcilia-se para o carnê nunca cobrar mais nem menos
      // do que o curso custa. O ajuste vai primeiro à inscrição (a rubrica que
      // costuma divergir) e, se preciso, corta das últimas mensalidades.
      var somaLinhas = function () { return itens.reduce(function (s, it) { return s + it.valorPrevisto; }, 0); };
      var rawSum = somaLinhas();
      var total = Number(curso.valorTotal) > 0 ? Number(curso.valorTotal) : rawSum;
      if (itens.length && total !== rawSum) {
        if (inscricaoItem) {
          var outras = rawSum - inscricaoItem.valorPrevisto;
          inscricaoItem.valorPrevisto = Math.max(0, total - outras);
        }
        var over = somaLinhas() - total; // >0 ainda sobra (ex.: total < mensalidades)
        for (var k = itens.length - 1; k >= 0 && over > 0.0001; k--) {
          var cut = Math.min(over, itens[k].valorPrevisto);
          itens[k].valorPrevisto -= cut; over -= cut;
        }
      }

      // Credita TODO o dinheiro recebido (pago0 = soma dos recibos do estudante),
      // por ordem das linhas: inscrição → matrícula → mensalidades por data →
      // extras. Não perde pagamentos cuja categoria não corresponda a uma linha
      // (ex.: valor da matrícula lançado como "Matrícula" quando a matrícula é 0
      // — o dinheiro abate à dívida à mesma, em vez de desaparecer).
      var pago = pago0;
      itens.forEach(function (it) {
        var p = Math.min(pago, it.valorPrevisto);
        it.valorPago = p; pago -= p;
        it.saldo = Math.max(0, it.valorPrevisto - p);
        if (p >= it.valorPrevisto) it.estado = "Pago";
        else if (p > 0) it.estado = "Parcial";
        else if (it.vencimento && it.vencimento < hojeYMD) it.estado = "Atrasado";
        else it.estado = "Em Falta";
      });
      return {
        itens: itens,
        totalPrevisto: total,
        totalPago: pago0,
        totalDivida: Math.max(0, total - pago0)
      };
    },
    // Separa a dívida de propinas em VENCIDA (já passou o vencimento) e A VENCER,
    // a partir do mapa de propinas — para a vista de cobrança ser acionável.
    resumoCobranca: function (est) {
      var m = this.mapaPropinas(est);
      var hoje = ymdLocal(new Date());
      var venc = 0, fut = 0;
      m.itens.forEach(function (it) {
        var s = Number(it.saldo) || 0;
        if (s <= 0) return;
        if (it.vencimento && it.vencimento < hoje) venc += s; else fut += s;
      });
      // Curso de pagamento único, sem linhas: o que falta deve-se desde a matrícula.
      venc += Math.max(0, m.totalDivida - venc - fut);
      // Bolsa/desconto abate primeiro ao vencido e depois ao a-vencer.
      var desc = Number(est && est.desconto) || 0;
      var aV = Math.min(desc, venc); venc -= aV; desc -= aV;
      var aF = Math.min(desc, fut); fut -= aF;
      return { vencido: venc, futuro: fut, total: Math.max(0, m.totalDivida - (Number(est && est.desconto) || 0)), desconto: Number(est && est.desconto) || 0 };
    },

    // Dívida vencida: o que falta pagar menos as prestações cujo prazo ainda não passou.
    dividaVencida: function (est) { return Math.max(0, this.saldoDevedor(est) - this.resumoCobranca(est).futuro); },

    // ---- Leads (pré-matrícula / funil) ------------------------------------
    saveLead: function (lead) {
      var db = this.load();
      if (!db.leads) db.leads = [];
      if (lead.id) {
        for (var i = 0; i < db.leads.length; i++) {
          if (db.leads[i].id === lead.id) { db.leads[i] = lead; this.save(); return lead; }
        }
      }
      lead.id = this.uid("lead");
      db.leads.push(lead); this.save(); return lead;
    },
    deleteLead: function (id) {
      var db = this.load();
      db.leads = (db.leads || []).filter(function (l) { return l.id !== id; });
      this.save();
    },

    /* ========================================================================
       CRM WhatsApp — leads manuais, biblioteca de mensagens e funil comercial.
       Sem integração externa: tudo é colado/clicado pela equipa.
       ====================================================================== */
    // Estados do funil (ordem = avanço comercial). "Perdido" é terminal lateral.
    ESTADOS_LEAD: [
      "Novo Lead", "Contactado", "Interessado", "Visita Agendada",
      "Visitou a Instituição", "Negociação", "Pré-Matrícula", "Matriculado", "Perdido"
    ],
    ORIGENS_LEAD: [
      "WhatsApp", "Facebook", "Instagram", "TikTok", "Site",
      "Indicação", "Google", "Feiras", "Outros"
    ],
    estadosLead: function () { return this.ESTADOS_LEAD.slice(); },
    origensLead: function () { return this.ORIGENS_LEAD.slice(); },

    // Normaliza um número para o formato canónico de Angola: +244XXXXXXXXX.
    // Aceita 923..., +244923..., 244923..., 00244923..., com espaços/traços.
    // Devolve "" se o número não tiver 9 dígitos nacionais (incompleto).
    normalizarTelefone: function (raw) {
      var d = String(raw == null ? "" : raw).replace(/\D/g, "");
      if (!d) return "";
      d = d.replace(/^00/, "");        // prefixo internacional 00
      d = d.replace(/^244/, "");        // indicativo de Angola
      if (d.length > 9) d = d.slice(-9); // fica com os 9 dígitos nacionais
      if (d.length !== 9) return "";     // número incompleto/ inválido
      return "+244" + d;
    },
    // Versão para o link wa.me (só dígitos com indicativo, sem "+").
    telefoneWhats: function (raw) {
      var n = this.normalizarTelefone(raw);
      return n ? n.replace(/\D/g, "") : "";
    },
    // Pré-matrículas gravadas pela função antiga do site trazem «contacto», «cursoInteresse» e estado «Novo»: lêem-se com os nomes deste ecrã.
    leads: function () {
      var self = this;
      return (this.load().leads || []).map(function (l) {
        if (l.telefone || !l.contacto) return l;
        return Object.assign({}, l, { telefone: self.normalizarTelefone(l.contacto) || l.contacto, curso: l.curso || l.cursoInteresse || "", observacoes: l.observacoes || l.mensagem || "", estado: !l.estado || l.estado === "Novo" ? "Novo Lead" : l.estado, origem: l.origem === "site" ? "Site" : l.origem });
      });
    },
    leadById: function (id) { return this.leads().filter(function (l) { return l.id === id; })[0]; },
    leadById: function (id) {
      return this.leads().filter(function (l) { return l.id === id; })[0] || null;
    },
    // Procura um lead pelo telefone normalizado (chave de deduplicação).
    leadByTelefone: function (tel) {
      var n = this.normalizarTelefone(tel);
      if (!n) return null;
      return this.leads().filter(function (l) { return l.telefone === n; })[0] || null;
    },

    // Tenta casar um texto livre com um período conhecido (Manhã/Tarde/…).
    _matchPeriodo: function (txt) {
      var n = this._normNome(txt);
      if (!n) return "";
      var periodos = this.load().periodos || [];
      // procura por palavra-chave dentro do texto
      var chaves = { "manha": "Manhã", "tarde": "Tarde", "noite": "Noite",
        "fim de semana": "Fim de Semana", "fds": "Fim de Semana",
        "pos laboral": "Pós-laboral", "pos-laboral": "Pós-laboral" };
      for (var k in chaves) { if (n.indexOf(k) >= 0) {
        // devolve o valor da lista de períodos se existir (respeita o cadastro)
        var alvo = chaves[k], self = this;
        var match = periodos.filter(function (p) { return self._normNome(p) === self._normNome(alvo); })[0];
        return match || alvo;
      } }
      return "";
    },
    // Tenta casar um texto com um curso existente (nome canónico).
    _matchCurso: function (txt) {
      var n = this._normNome(txt);
      if (!n || n.length < 3) return "";
      var self = this;
      var cursos = this.cursos ? this.cursos() : (this.load().cursos || []);
      var exato = cursos.filter(function (c) { return self._normNome(c.nome) === n; })[0];
      if (exato) return exato.nome;
      var contido = cursos.filter(function (c) {
        var cn = self._normNome(c.nome);
        return cn.indexOf(n) >= 0 || n.indexOf(cn) >= 0;
      })[0];
      return contido ? contido.nome : "";
    },

    // Limpa uma linha colada do WhatsApp: remove emojis/símbolos e marcação
    // simples (*negrito*, _itálico_) para não sujar os dados lidos.
    _limparLinhaCRM: function (l) {
      l = String(l == null ? "" : l);
      // emojis/setas/dingbats/símbolos no plano 0 (setas, relógio, check, bullet, VS16)
      l = l.replace(/[•←-⇿⌀-➿⬀-⯿️]/g, " ");
      // emojis nos planos suplementares (👤 📱 🎯 📅 🎓 …)
      try { l = l.replace(/[\u{1F000}-\u{1FAFF}]/gu, " "); } catch (e) {}
      l = l.replace(/[*_~`]+/g, "");           // marcação do WhatsApp
      return l.replace(/\s+/g, " ").trim();
    },
    // Linhas de cabeçalho/título a ignorar (não são dados do lead).
    _ehCabecalhoCRM: function (l) {
      return /(pr[eé]\s*[-]?\s*inscri|inscri[cç][aã]o|grupo\s+midas|ficha\s+de|formul[aá]rio)/i.test(l);
    },

    // Lê texto livre colado e devolve uma lista de leads { nome, telefone, … }.
    // Suporta: só número; nome + número; blocos com rótulos (Nome:/Contacto:…);
    // texto do WhatsApp com emojis; e várias linhas (um lead por linha).
    parsearLeads: function (texto) {
      var self = this;
      texto = String(texto == null ? "" : texto).replace(/\r\n?/g, "\n");
      if (!texto.trim()) return [];
      var rotulo = /(nome|contacto|telefone|whats\s*app|whatsapp|n[uú]mero|numero|tel|curso|per[ií]odo|periodo|modalidade|regime|unidade|origem|observa)\s*[:\-]/i;
      // Divide em blocos por linhas em branco
      var blocos = texto.split(/\n\s*\n/).map(function (b) { return b.trim(); }).filter(Boolean);
      var leads = [];
      blocos.forEach(function (bloco) {
        var linhas = bloco.split("\n")
          .map(function (l) { return self._limparLinhaCRM(l); })
          .filter(Boolean);
        var temRotulos = linhas.some(function (l) { return rotulo.test(l); });
        if (temRotulos) {
          var lead = self._parseBlocoRotulado(linhas);
          if (lead) leads.push(lead);
        } else {
          // uma linha = um lead
          linhas.forEach(function (l) {
            var lead = self._parseLinha(l);
            if (lead) leads.push(lead);
          });
        }
      });
      return leads;
    },
    _parseBlocoRotulado: function (linhas) {
      var self = this, lead = { nome: "", telefone: "", curso: "", periodo: "", unidade: "", origem: "", modalidade: "", observacoes: "" };
      var extras = [];
      linhas.forEach(function (l) {
        var m = l.match(/^([^:\-]+)\s*[:\-]\s*(.+)$/);
        if (!m) { if (!self._ehCabecalhoCRM(l)) extras.push(l); return; }
        var chave = self._normNome(m[1]), val = m[2].trim();
        if (/\bnome\b/.test(chave)) lead.nome = val;
        else if (/contacto|telefone|whats|numero|^tel\b|n.mero/.test(chave)) lead.telefone = self.normalizarTelefone(val) || lead.telefone;
        else if (/curso/.test(chave)) lead.curso = self._matchCurso(val) || val;
        else if (/periodo/.test(chave)) lead.periodo = self._matchPeriodo(val) || val;
        else if (/modalidade|regime/.test(chave)) lead.modalidade = val;
        else if (/unidade/.test(chave)) lead.unidade = val;
        else if (/origem/.test(chave)) lead.origem = val;
        else if (/observa/.test(chave)) lead.observacoes = val;
        else if (!self._ehCabecalhoCRM(l)) extras.push(l);
      });
      if (lead.modalidade) extras.push("Modalidade: " + lead.modalidade);
      if (extras.length) lead.observacoes = (lead.observacoes ? lead.observacoes + " · " : "") + extras.join(" · ");
      if (!lead.telefone) return null; // sem número não há como contactar/deduplicar
      if (!lead.nome) lead.nome = "Sem nome";
      return lead;
    },
    _parseLinha: function (linha) {
      var self = this;
      // extrai o primeiro número de telefone da linha
      var m = linha.match(/(\+?\d[\d\s\-().]{7,})/);
      var tel = m ? self.normalizarTelefone(m[0]) : "";
      if (!tel) return null;
      var antes = m ? linha.slice(0, m.index) : "";
      var depois = m ? linha.slice(m.index + m[0].length) : "";
      var nome = antes.replace(/[—–\-:•|,]+\s*$/, "").trim();
      // resto (depois do número): tenta período + curso
      var resto = depois.replace(/^[—–\-:•|,]+/, "").trim();
      var periodo = self._matchPeriodo(resto);
      var curso = "";
      if (resto) {
        // remove a parte do período do texto para isolar o curso
        var semPeriodo = resto;
        if (periodo) {
          semPeriodo = resto.replace(new RegExp("(manh[aã]|tarde|noite|fim\\s*de\\s*semana|fds|p[oó]s[\\s-]?laboral)", "ig"), "").trim();
        }
        curso = self._matchCurso(semPeriodo) || semPeriodo.replace(/[—–\-:•|,]+/g, " ").trim();
      }
      return {
        nome: nome || "Sem nome", telefone: tel,
        curso: curso || "", periodo: periodo || "", unidade: "", origem: "", observacoes: ""
      };
    },

    // Importa leads de texto colado. Deduplica por telefone normalizado:
    // novo → cria; existente → atualiza campos vazios + guarda observação no histórico.
    importarLeads: function (texto, opts) {
      opts = opts || {};
      var origem = opts.origem || "", responsavel = opts.responsavel || "", autor = opts.autor || responsavel;
      var parsed = this.parsearLeads(texto);
      var res = { total: parsed.length, criados: 0, atualizados: 0, ignorados: 0, leads: [] };
      var self = this;
      parsed.forEach(function (p) {
        if (!p.telefone) { res.ignorados++; return; }
        var existente = self.leadByTelefone(p.telefone);
        if (existente) {
          var mudou = false;
          ["nome", "curso", "periodo", "unidade"].forEach(function (k) {
            if (p[k] && (!existente[k] || existente[k] === "Sem nome")) { existente[k] = p[k]; mudou = true; }
          });
          if (p.observacoes) { existente.observacoes = (existente.observacoes ? existente.observacoes + " · " : "") + p.observacoes; mudou = true; }
          self._pushHistorico(existente, {
            tipo: "Importação", observacao: "Reimportado" + (mudou ? " (dados atualizados)" : " (sem novidades)"),
            funcionario: autor
          });
          existente.atualizadoEm = U_now();
          self.saveLead(existente);
          res.atualizados++;
          res.leads.push(existente);
        } else {
          var lead = {
            nome: p.nome || "Sem nome", telefone: p.telefone,
            curso: p.curso || "", periodo: p.periodo || "", unidade: p.unidade || "",
            origem: p.origem || origem || "", estado: "Novo Lead",
            responsavel: responsavel || "", observacoes: p.observacoes || "",
            criadoEm: U_now(), atualizadoEm: U_now(), ultimoContacto: "",
            matriculaId: "", historico: []
          };
          self._pushHistorico(lead, { tipo: "Criação", observacao: "Lead importado", funcionario: autor });
          self.saveLead(lead);
          res.criados++;
          res.leads.push(lead);
        }
      });
      return res;
    },

    // Acrescenta uma entrada ao histórico do lead (não grava — usar com saveLead).
    _pushHistorico: function (lead, entry) {
      if (!lead.historico) lead.historico = [];
      lead.historico.unshift({
        data: U_now(),
        funcionario: entry.funcionario || "",
        tipo: entry.tipo || "Nota",
        mensagem: entry.mensagem || "",
        observacao: entry.observacao || "",
        estadoAnterior: entry.estadoAnterior || "",
        estadoNovo: entry.estadoNovo || ""
      });
      return lead;
    },
    // Regista uma interação no histórico e grava.
    registarInteracao: function (id, entry) {
      var lead = this.leadById(id);
      if (!lead) return null;
      this._pushHistorico(lead, entry || {});
      lead.ultimoContacto = U_now();
      lead.atualizadoEm = U_now();
      return this.saveLead(lead);
    },
    // Altera o estado do lead, registando a transição no histórico.
    mudarEstadoLead: function (id, novoEstado, opts) {
      opts = opts || {};
      var lead = this.leadById(id);
      if (!lead) return null;
      var anterior = lead.estado || "";
      if (anterior === novoEstado && !opts.forcar) return lead;
      lead.estado = novoEstado;
      lead.atualizadoEm = U_now();
      this._pushHistorico(lead, {
        tipo: "Mudança de estado", funcionario: opts.funcionario || "",
        observacao: opts.observacao || "", mensagem: opts.mensagem || "",
        estadoAnterior: anterior, estadoNovo: novoEstado
      });
      if (novoEstado === "Contactado" || opts.contacto) lead.ultimoContacto = U_now();
      return this.saveLead(lead);
    },

    // ---- Biblioteca de mensagens (modelos com variáveis) -------------------
    CATEGORIAS_MENSAGEM: [
      "Primeiro contacto", "Tabela de preços", "Documentos necessários",
      "Localização", "Promoção", "Agendar visita", "Lembrar matrícula",
      "Recuperar lead antigo", "Confirmação de pré-matrícula"
    ],
    categoriasMensagem: function () { return this.CATEGORIAS_MENSAGEM.slice(); },
    mensagens: function () {
      var db = this.load();
      if (!db.mensagens) db.mensagens = [];
      if (!db.mensagens.length && !db._msgSeeded) {
        db.mensagens = seedMensagens();
        db._msgSeeded = true;
        this.save();
      }
      return db.mensagens;
    },
    mensagemById: function (id) {
      return this.mensagens().filter(function (m) { return m.id === id; })[0] || null;
    },
    mensagensPorCategoria: function (cat) {
      return this.mensagens().filter(function (m) {
        return m.ativo !== false && (!cat || m.categoria === cat);
      });
    },
    saveMensagem: function (msg) {
      var db = this.load();
      if (!db.mensagens) db.mensagens = [];
      var titulo = (msg.titulo || "").trim();
      if (!titulo) return { error: "Indique um título para a mensagem." };
      if (!(msg.corpo || "").trim()) return { error: "Escreva o corpo da mensagem." };
      if (msg.id) {
        for (var i = 0; i < db.mensagens.length; i++) {
          if (db.mensagens[i].id === msg.id) { db.mensagens[i] = msg; this.save(); return { mensagem: msg }; }
        }
      }
      msg.id = this.uid("msg");
      if (msg.ativo == null) msg.ativo = true;
      db.mensagens.push(msg); this.save();
      return { mensagem: msg };
    },
    deleteMensagem: function (id) {
      var db = this.load();
      db.mensagens = (db.mensagens || []).filter(function (m) { return m.id !== id; });
      this.save();
    },

    // Substitui variáveis {nome} {curso} {periodo} {telefone} pelos dados do lead.
    aplicarVariaveis: function (texto, lead) {
      lead = lead || {};
      var mapa = {
        nome: (lead.nome && lead.nome !== "Sem nome") ? lead.nome : "",
        curso: lead.curso || "", periodo: lead.periodo || "",
        telefone: lead.telefone || "", unidade: lead.unidade || "",
        responsavel: lead.responsavel || ""
      };
      return String(texto == null ? "" : texto).replace(/\{(\w+)\}/g, function (todo, chave) {
        var k = chave.toLowerCase();
        return Object.prototype.hasOwnProperty.call(mapa, k) ? mapa[k] : todo;
      });
    },
    // Lista as variáveis ainda por preencher num texto já com substituições.
    variaveisEmFalta: function (texto, lead) {
      var faltam = [];
      var aplicado = this.aplicarVariaveis(texto, lead);
      var m = aplicado.match(/\{(\w+)\}/g);
      if (m) faltam = m.map(function (x) { return x; });
      // variáveis conhecidas que ficaram vazias por falta de dado no lead
      ["nome", "curso", "periodo"].forEach(function (k) {
        if (/\{/.test(texto) && new RegExp("\\{" + k + "\\}").test(texto) && !(lead && lead[k] && lead[k] !== "Sem nome")) {
          if (faltam.indexOf("{" + k + "}") < 0) faltam.push("{" + k + "}");
        }
      });
      return faltam;
    },

    // ---- Estatísticas do funil (Dashboard CRM) -----------------------------
    crmStats: function () {
      var leads = this.leads();
      var porEstado = {};
      this.ESTADOS_LEAD.forEach(function (e) { porEstado[e] = 0; });
      var porCurso = {}, porOrigem = {};
      var mes = (U_now() || "").slice(0, 7), matriculadosMes = 0;
      leads.forEach(function (l) {
        porEstado[l.estado || "Novo Lead"] = (porEstado[l.estado || "Novo Lead"] || 0) + 1;
        if (l.curso) porCurso[l.curso] = (porCurso[l.curso] || 0) + 1;
        var org = l.origem || "—"; porOrigem[org] = (porOrigem[org] || 0) + 1;
        if (l.estado === "Matriculado" && (l.atualizadoEm || "").slice(0, 7) === mes) matriculadosMes++;
      });
      var total = leads.length;
      var matriculados = porEstado["Matriculado"] || 0;
      var cursoTop = Object.keys(porCurso).sort(function (a, b) { return porCurso[b] - porCurso[a]; })[0] || "—";
      return {
        total: total, porEstado: porEstado, porCurso: porCurso, porOrigem: porOrigem,
        matriculados: matriculados, matriculadosMes: matriculadosMes,
        perdidos: porEstado["Perdido"] || 0,
        conversao: total ? Math.round((matriculados / total) * 100) : 0,
        cursoTop: cursoTop
      };
    },

    // ---- Aggregations ------------------------------------------------------
    // Saldo em dívida de um estudante (valor do curso - total pago)
    // saldoDevedor(est[, idxPago]): se idxPago (mapa estudanteId→totalPago,
    // ver _totalPagoIndex) for fornecido, evita varrer todos os pagamentos por
    // estudante — usado nos cálculos em lote (Turmas).
    saldoDevedor: function (est, idxPago) {
      var curso = est && est.curso ? this.cursoByNome(est.curso) : null;
      var total = curso ? (Number(curso.valorTotal) || 0) : 0;
      if (!total) return 0;
      // Só o dinheiro do CURSO abate a dívida (ver pagoCursoEstudante).
      var pago = (idxPago && idxPago.__curso) ? (idxPago.__curso[est.id] || 0) : this.pagoCursoEstudante(est.id);
      var desconto = Number(est && est.desconto) || 0; // bolsa/desconto por estudante
      return Math.max(0, total - desconto - pago);
    },
    // Índice estudanteId → total pago, num único varrimento dos pagamentos.
    // Transforma cálculos O(estudantes × pagamentos) em O(estudantes + pagamentos).
    _totalPagoIndex: function () {
      var self = this, idx = {}, curso = {};
      this.load().pagamentos.forEach(function (p) {
        if (!p.estudanteId) return;
        idx[p.estudanteId] = (idx[p.estudanteId] || 0) + (Number(p.valorPago) || 0);
        curso[p.estudanteId] = (curso[p.estudanteId] || 0) + self._valorCurso(p);
      });
      // Índice paralelo (não enumerável) só com o dinheiro do curso, para saldoDevedor.
      Object.defineProperty(idx, "__curso", { value: curso, enumerable: false });
      return idx;
    },
    totalRecebido: function () {
      return this.load().pagamentos.reduce(function (s, p) { return s + (Number(p.valorPago) || 0); }, 0);
    },
    totalPagoEstudante: function (estId) {
      return this.pagamentosDeEstudante(estId).reduce(function (s, p) { return s + (Number(p.valorPago) || 0); }, 0);
    },
    // Último pagamento de um estudante (ou null).
    ultimoPagamentoDe: function (estId) {
      var ps = this.pagamentosDeEstudante(estId);
      if (!ps.length) return null;
      return ps.slice().sort(function (a, b) { return (a.data || "") < (b.data || "") ? 1 : -1; })[0];
    },
    // Ano letivo de um estudante: ano da matrícula; sem ela, o ano em curso.
    _anoLectivoDe: function (est) {
      var d = (est && est.dataMatricula ? String(est.dataMatricula) : "").slice(0, 4);
      return d || nowLocalISO().slice(0, 4);
    },

    // ---- Turmas (visão CALCULADA: curso + período + ano letivo) -------------
    // Não é uma entidade nova; agrupa os estudantes existentes.
    turmas: function () {
      var self = this;
      var grupos = {};
      this.estudantes().forEach(function (e) {
        if (!e.curso) return;
        var per = e.periodo || "—";
        var ano = self._anoLectivoDe(e);
        var key = e.curso + "|" + per + "|" + ano;
        if (!grupos[key]) grupos[key] = { id: key, curso: e.curso, periodo: per, anoLectivo: ano, estudantes: [] };
        grupos[key].estudantes.push(e);
      });
      var arr = Object.keys(grupos).map(function (k) {
        var g = grupos[k];
        g.total = g.estudantes.length;
        g.comDivida = g.estudantes.filter(function (e) { return self.dividaVencida(e) > 0; }).length;
        g.regularizados = g.total - g.comDivida;
        g.nome = g.curso + " — " + g.periodo + " — " + g.anoLectivo;
        return g;
      });
      arr.sort(function (a, b) { return a.nome < b.nome ? -1 : 1; });
      return arr;
    },
    turmaById: function (id) { return this.turmas().filter(function (t) { return t.id === id; })[0]; },

    // Pesquisa inteligente de estudantes (nome/1º nome/matrícula/contacto/BI).
    pesquisarEstudantes: function (q, limite) {
      var self = this;
      q = this._normNome(q);
      if (!q) return [];
      return this.estudantes().filter(function (e) {
        var hay = self._normNome((e.nome || "") + " " + (e.matricula || "") + " " + (e.contacto || "") + " " + (e.bi || ""));
        return hay.indexOf(q) >= 0;
      }).sort(function (a, b) { return (a.nome || "") < (b.nome || "") ? -1 : 1; }).slice(0, limite || 8);
    },

    // Resolve um texto (nome, "nome · matrícula" ou parcial) para UM estudante.
    // Devolve null quando não há correspondência OU quando é AMBÍGUO (vários com
    // o mesmo nome) — nesse caso o chamador deve pedir desambiguação, para nunca
    // associar um pagamento ao homónimo errado.
    resolverEstudante: function (valor) {
      var norm = this._normNome;
      var v = norm(valor);
      if (!v) return null;
      var ests = this.estudantes();
      var exato = ests.filter(function (x) {
        return norm(x.nome + " · " + x.matricula) === v || norm(x.nome) === v;
      });
      if (exato.length === 1) return exato[0];
      if (exato.length > 1) return null; // ambíguo: não adivinhar o homónimo
      var porMat = ests.filter(function (x) { return x.matricula && v.indexOf(norm(x.matricula)) >= 0; });
      if (porMat.length === 1) return porMat[0];
      var parc = ests.filter(function (x) {
        return norm(x.nome + " · " + x.matricula).indexOf(v) >= 0 || norm(x.nome).indexOf(v) >= 0;
      });
      if (parc.length === 1) return parc[0];
      return null;
    },

    // Possíveis duplicados: estudantes com nome semelhante (ignora maiúsculas/
    // acentos), nome contido, >=2 tokens em comum, ou mesmo contacto/BI.
    _normNome: function (s) {
      return String(s == null ? "" : s).trim().toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
    },
    estudantesSemelhantes: function (nome, contacto, bi) {
      var norm = this._normNome;
      var n = norm(nome);
      if (!n) return [];
      var ct = norm(contacto), b = norm(bi);
      var tokens = n.split(" ").filter(Boolean);
      return this.estudantes().filter(function (e) {
        var en = norm(e.nome);
        if (!en) return false;
        if (en === n) return true;
        if (en.indexOf(n) >= 0 || n.indexOf(en) >= 0) return true;
        if (ct && norm(e.contacto) && norm(e.contacto) === ct) return true;
        if (b && norm(e.bi) && norm(e.bi) === b) return true;
        var et = en.split(" ").filter(Boolean);
        var comuns = tokens.filter(function (t) { return t.length > 1 && et.indexOf(t) >= 0; }).length;
        return comuns >= 2;
      });
    }
  };

  // Expostos para a camada Supabase poder semear uma base vazia
  MidasData._seedCursos = seedCursos;
  MidasData._seedEmolumentos = seedEmolumentos;
  MidasData._seedMensagens = seedMensagens;

  // Boot
  MidasData.load();
  window.MidasData = MidasData;
})(window);
