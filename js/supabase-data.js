/* ==========================================================================
   supabase-data.js — Backend online (Supabase) com cache em memória
   Grupo Midas Angola · Turmas Midas 2026

   Estratégia: "hydrate + write-through".
   - Ao iniciar sessão, carrega tudo do Supabase para a cache (_db).
   - A API síncrona da app (MidasData.*) continua a ler da cache.
   - Cada gravação/eliminação atualiza a cache E é espelhada no Supabase.

   Se não houver configuração (js/config.js vazio), este módulo não faz nada e
   a app continua a funcionar localmente (localStorage).
   ========================================================================== */
(function (window) {
  "use strict";

  var cfg = window.MIDAS_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return; // modo local
  window.MIDAS_SO_SERVIDOR = true; // dados pessoais só na base, nunca no navegador

  if (!window.supabase || !window.supabase.createClient) {
    // Backend configurado mas a biblioteca não carregou (ex.: sem internet).
    // NÃO cair silenciosamente no login local — mostrar erro claro.
    console.error("Supabase JS não carregou — verifique a ligação à internet.");
    window.Auth.gate = function () {
      var screen = document.getElementById("loginScreen");
      var app = document.getElementById("app");
      if (app) app.hidden = true;
      if (screen) {
        screen.hidden = false; screen.classList.add("open");
        screen.innerHTML = '<div class="login-card"><h1>Sem ligação ao servidor</h1>' +
          '<p class="login-hint">Não foi possível carregar a biblioteca do Supabase. ' +
          'Verifique a ligação à internet e recarregue a página.</p>' +
          '<button class="btn btn-primary login-btn" onclick="location.reload()">Recarregar</button></div>';
      }
    };
    return;
  }

  /* O relógio do computador não manda na sessão. A base marca o fim da sessão pela hora dela: com o computador
     adiantado, a biblioteca julgava-a sempre acabada e renovava-a a cada pedido, até o serviço recusar por excesso
     e a pessoa voltar à entrada. Aqui o fim conta-se pelo relógio do computador, a partir da resposta. */
  var MINUTOS_RELOGIO = 5;
  // Minutos de avanço do computador (negativo: atraso), pela hora a que a base emitiu a sessão.
  function desvioRelogio(token) {
    try { var iat = JSON.parse(atob(String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).iat; return iat ? Math.round((Date.now() / 1000 - iat) / 60) : 0; } catch (e) { return 0; }
  }
  function avisarRelogio(min) {
    var f = document.getElementById("relogioFaixa"), n = Math.abs(min);
    if (n < MINUTOS_RELOGIO) { if (f) f.remove(); return; }
    if (!f) { f = document.createElement("div"); f.id = "relogioFaixa"; f.setAttribute("role", "alert"); document.body.appendChild(f); }
    var t = n < 120 ? n + " minutos" : n < 2880 ? Math.round(n / 60) + " horas" : Math.round(n / 1440) + " dias";
    f.textContent = "O relógio deste computador está " + (min > 0 ? "adiantado" : "atrasado") + " cerca de " + t + ". Acerte a data e a hora antes de registar pagamentos ou presenças. ";
    var b = document.createElement("button"); b.type = "button"; b.textContent = "Fechar"; b.onclick = function () { f.remove(); }; f.appendChild(b);
  }
  function pedirRede(url, opts) {
    var u = String((url && url.url) || url), cab = (opts && opts.headers) || {};
    // Sem sessão válida a biblioteca segue com a chave pública, e a base recusava a gravação de vez.
    // Conta como falta de ligação: o que está por enviar fica na fila até a sessão voltar.
    if (_user && /\/(rest|storage)\/v1\//.test(u) && (typeof cab.get === "function" ? cab.get("Authorization") : cab.Authorization) === "Bearer " + cfg.supabaseAnonKey)
      return Promise.reject(new TypeError("Failed to fetch: sessão por renovar"));
    return window.fetch(url, opts).then(function (r) {
      if (u.indexOf("/auth/v1/token") < 0) return r;
      // Excesso de pedidos é para esperar, não é o fim da sessão.
      if (r.status === 429 && u.indexOf("grant_type=refresh_token") >= 0) return new Response(JSON.stringify({ message: "Demasiados pedidos de sessão." }), { status: 503, headers: { "Content-Type": "application/json" } });
      if (!r.ok) return r;
      return r.clone().json().then(function (j) {
        if (!j || !j.access_token || !j.expires_in) return r;
        j.expires_at = Math.floor(Date.now() / 1000) + j.expires_in;
        avisarRelogio(desvioRelogio(j.access_token));
        return new Response(JSON.stringify(j), { status: r.status, headers: r.headers });
      }, function () { return r; });
    });
  }

  var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
    global: { fetch: pedirRede }
  });
  window.sb = sb;

  var D = window.MidasData;
  var U = window.U;
  var _recuperar = /type=recovery|[?&]code=/.test(((window.location || {}).hash || "") + ((window.location || {}).search || ""));
  var _user = null;                 // utilizador Supabase autenticado
  var _perfil = { nome: "", perfil: "secretaria", ativo: true };
  var DOMINIO_INTERNO = "midas.local";   // contas internas (login por nome de utilizador)

  // login pode ser email real OU nome de utilizador (sem "@")
  function loginParaEmail(login) {
    login = (login || "").trim().toLowerCase();
    // A equipa pode entrar com o telefone: aceita espaços e +244.
    var tel = login.replace(/[\s.\-()]/g, "").replace(/^(\+|00)?244(?=\d{9}$)/, "");
    if (/^9\d{8}$/.test(tel)) login = tel;
    return login.indexOf("@") >= 0 ? login : login + "@" + DOMINIO_INTERNO;
  }

  // Recuperação de senha (admin, por email): ao voltar do link de recuperação
  sb.auth.onAuthStateChange(function (event) {
    // A sessão acabou noutro separador: este volta já à entrada, para ninguém escrever o que a base vai recusar.
    if (event === "SIGNED_OUT" && _user) { _user = null; if (window.MidasPerfil && !window.MidasPerfil._aSair) { window.C.lembrarPerdidos(); window.MidasPerfil._aSair = true; } location.reload(); return; }
    if (event !== "PASSWORD_RECOVERY") return;
    var np = window.prompt("Recuperação de senha — escreva a NOVA palavra-passe (8 ou mais caracteres, com letras e números):");
    if (np === null) return;
    if (window.U.erroSenha(np)) { window.alert(window.U.erroSenha(np)); return; }
    sb.auth.updateUser({ password: np }).then(function (res) {
      if (res.error) { window.alert("Não foi possível alterar: " + res.error.message); return; }
      window.alert("Senha alterada. Inicie sessão com a nova senha.");
      sb.auth.signOut().then(function () { location.reload(); });
    });
  });

  function toast(msg, tipo) { try { window.C && window.C.toast(msg, tipo || "ok"); } catch (e) {} }
  function fail(msg, err) {
    var detail = err && (err.message || err.error_description || err.hint || err.details);
    if (err) console.error(msg, err);
    toast(detail ? (msg + " (" + detail + ")") : msg, "err");
  }

  // Que perfis podem ESCREVER em cada tabela (espelha as políticas RLS)
  function podeEscrever(table) {
    var p = _perfil.perfil;
    if (table === "cursos") return ["admin", "directora"].indexOf(p) >= 0;
    if (table === "emolumentos" || table === "configuracoes") return ["admin", "directora"].indexOf(p) >= 0;
    if (table === "estudantes") return ["admin", "directora", "secretaria"].indexOf(p) >= 0;
    if (table === "pagamentos") return ["admin", "directora", "secretaria", "financeiro"].indexOf(p) >= 0;
    if (table === "leads" || table === "mensagens") return ["admin", "directora", "secretaria"].indexOf(p) >= 0;
    return false;
  }

  /* ---- Helpers de leitura/escrita ------------------------------------ */
  // Lê TODAS as linhas em páginas de 1000 (o PostgREST limita cada pedido a
  // 1000 linhas; sem paginação, tabelas grandes ficavam silenciosamente cortadas).
  function fetchAll(table) {
    var PAG = 1000;
    var acc = [];
    function pagina(de) {
      // «id» desempata: linhas gravadas no mesmo lote têm a mesma hora, e sem desempate umas repetiam-se entre páginas e outras faltavam.
      return sb.from(table).select("dados").order("criado_em", { ascending: true }).order("id", { ascending: true }).range(de, de + PAG - 1)
        .then(function (res) {
          if (res.error) { var e = new Error(res.error.message || "Falha ao carregar " + table); e.supa = res.error; throw e; }
          var lote = res.data || [];
          acc = acc.concat(lote);
          if (lote.length === PAG) return pagina(de + PAG); // pode haver mais
          return acc.map(function (r) { return r.dados; });
        });
    }
    return pagina(0);
  }
  // Professor e delegado recebem só a lista da turma (sem telefone, BI nem valores).
  function lerEstudantes() {
    if (["professor", "delegado"].indexOf(_perfil.perfil) < 0) return fetchAllSeguro("estudantes");
    // A base corta cada resposta às 1.000 linhas: lê-se por páginas, com ordem fixa.
    var acc = [];
    function pagina(de) {
      return sb.rpc("lista_turma").order("id", { ascending: true }).range(de, de + 999).then(function (res) {
        if (res.error) { var e = new Error(res.error.message); e.supa = res.error; throw e; }
        var lote = res.data || []; acc = acc.concat(lote);
        return lote.length === 1000 ? pagina(de + 1000) : acc;
      });
    }
    return pagina(0);
  }
  // Renovação de sessão partilhada (evita 7 refresh em paralelo).
  var _refreshPromise = null;
  function refrescarSessao() {
    if (!_refreshPromise) {
      _refreshPromise = sb.auth.refreshSession().then(function (res) {
        _refreshPromise = null; return !!(res && !res.error);
      }, function () { _refreshPromise = null; return false; });
    }
    return _refreshPromise;
  }
  // Leitura tolerante a token expirado: tenta renovar a sessão UMA vez e repete.
  // Se a renovação falhar, propaga o erro (NUNCA devolve vazio — para não
  // esvaziar a cache/ecrã e parecer que os dados foram apagados).
  function fetchAllSeguro(table) {
    return fetchAll(table).catch(function (e) {
      if (!ehErroAuth(e.supa || e)) throw e;
      return refrescarSessao().then(function (ok) { if (!ok) throw e; return fetchAll(table); });
    });
  }

  /* ---- Ler só o que mudou (N-85, migração 020; docs/LEITURA_INCREMENTAL.md) ----
     A cópia guarda o texto de cada linha tal como a base o deu: o que o ecrã muda depois não lhe toca.
     Cópia e marca só trocam no fim de uma leitura completa: se um pedido falhar a meio, fica tudo como estava. */
  var INC = ["estudantes", "pagamentos", "fechos", "registos", "cursos", "emolumentos", "estagios", "leads", "mensagens"];
  var _inc = { ha: null, quem: "", marca: null, t: null };
  function pedir(fazer, renovada) {
    return fazer().then(function (res) {
      if (!res.error) return res.data;
      if (!renovada && ehErroAuth(res.error)) return refrescarSessao().then(function (ok) { if (ok) return pedir(fazer, true); var x = new Error(res.error.message); x.supa = res.error; throw x; });
      var e = new Error(res.error.message || "Falha ao ler"); e.supa = res.error; e.estado = res.status; throw e;
    });
  }
  function porLinhas(m, linhas) { linhas.forEach(function (l) { m.set(l.id, { m: l.mudanca, r: l.resumo, d: JSON.stringify(l.dados) }); }); }
  function lerInteira(table) {
    var m = new Map();
    function pagina(de) {
      return pedir(function () { return sb.from(table).select("id,dados,mudanca,resumo").order("criado_em", { ascending: true }).order("id", { ascending: true }).range(de, de + 999); })
        .then(function (l) { porLinhas(m, l || []); return (l || []).length === 1000 ? pagina(de + 1000) : m; });
    }
    return pagina(0);
  }
  // Junta o que mudou; se a soma não der a da base (eliminados, transferidos, permissões), pergunta que linhas se vêem e acerta.
  // Uma linha antiga que volta a ver-se (transferência desfeita) entraria no fim: também aí se pergunta, porque a resposta traz a ordem (N-91).
  function acertarTabela(table, velha, x, hora) {
    if (x.reler) return lerInteira(table);
    var m = new Map(velha), sm = 0, sr = 0, volta = x.linhas.some(function (l) { return !velha.has(l.id) && l.c < hora; });
    porLinhas(m, x.linhas.map(function (l) { return { id: l.id, mudanca: l.m, resumo: l.r, dados: l.d }; }));
    m.forEach(function (v) { sm += v.m; sr += v.r; });
    if (!volta && m.size === x.n && sm === x.sm && sr === x.sr) return Promise.resolve(m);
    return pedir(function () { return sb.rpc("ids_visiveis", { p_tabela: table }); }).then(function (ids) {
      var ve = new Map(ids), faltam = [];
      Array.from(m.keys()).forEach(function (id) { if (!ve.has(id)) m.delete(id); });
      ve.forEach(function (n, id) { var c = m.get(id); if (!c || c.m !== n) faltam.push(id); });
      if (faltam.length > 1000) return lerInteira(table);
      function parte(i) {
        if (i >= faltam.length) { var o = new Map(); ve.forEach(function (n, id) { if (m.has(id)) o.set(id, m.get(id)); }); return o; }
        return pedir(function () { return sb.from(table).select("id,dados,mudanca,resumo").in("id", faltam.slice(i, i + 100)); }).then(function (l) { porLinhas(m, l || []); return parte(i + 100); });
      }
      return parte(0);
    });
  }
  // Devolve { tabela: linhas, _config: resposta }, sempre em objectos novos, ou null se a base ainda não tiver a 020.
  function lerMudancas() {
    if (_inc.ha === false) return Promise.resolve(null);
    var quem = [_perfil.id, _perfil.perfil, _perfil.unidade].join("|"), novo = _inc.quem !== quem || !_inc.t;
    var soLista = ["professor", "delegado"].indexOf(_perfil.perfil) >= 0, tabs = INC.filter(function (t) { return !soLista || t !== "estudantes"; });
    return pedir(function () { return sb.rpc("mudancas_desde", { p_marca: novo ? null : _inc.marca }); }).then(function (r) {
      _inc.ha = true;
      var tudo = novo || r.completo, mudou = tudo ? null : r.mudou, t = {};
      function afecta(nomes) { return !mudou || nomes.some(function (n) { return mudou.indexOf(n) >= 0; }); }
      return Promise.all(tabs.map(function (n) {
        return (tudo ? lerInteira(n) : r.tabelas[n] ? acertarTabela(n, _inc.t[n], r.tabelas[n], _inc.hora) : Promise.resolve(_inc.t[n])).then(function (m) { t[n] = m; });
      }).concat([
        !soLista ? null : tudo || afecta(["estudantes", "perfis", "unidades", "configuracoes"]) ? lerEstudantes().then(function (l) { t._lista = JSON.stringify(l); }) : (t._lista = _inc.t._lista, null),
        tudo || afecta(["configuracoes"]) ? lerConfig().then(function (c) { t._config = JSON.stringify(c.data || null); }) : (t._config = _inc.t._config, null)
      ])).then(function () {
        _inc.quem = quem; _inc.marca = r.marca; _inc.hora = r.hora; _inc.t = t;
        var o = { _config: { data: JSON.parse(t._config) } };
        tabs.forEach(function (n) { o[n] = Array.from(t[n].values()).map(function (v) { return JSON.parse(v.d); }); });
        if (soLista) o.estudantes = JSON.parse(t._lista);
        return o;
      });
    }, function (e) {
      // A base ainda sem a 020: lê-se tudo, como sempre se leu.
      if (_inc.ha === null && (e.estado === 404 || (e.supa && e.supa.code === "PGRST202"))) { _inc.ha = false; return null; }
      throw e;
    });
  }

  /* ---- Fila de sincronização offline (outbox) ----------------------- */
  var OUTBOX_KEY = "midas_outbox_v1";
  // Sem espaço no navegador, a fila continua em memória e a pessoa é avisada: nunca se perde em silêncio.
  var _filaMem = null, _avisoFila = false;
  window.addEventListener("beforeunload", function (ev) { if ((_filaMem && _filaMem.length) || (nEmCurso() && !(window.MidasPerfil && window.MidasPerfil._aSair))) { ev.preventDefault(); ev.returnValue = ""; } });
  function outboxLer() { if (_filaMem) return _filaMem.slice(); try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) || "[]"); } catch (e) { return []; } }
  // Cada operação tem marca própria: dois separadores não tiram da fila o que o outro lá pôs.
  function marca() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function outboxGravar(q) {
    q.forEach(function (o) { if (!o.u) o.u = marca(); if (!o.de && _perfil.id) o.de = _perfil.id; });
    try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(q)); _filaMem = null; _avisoFila = false; } catch (e) {
      _filaMem = q.slice();
      if (!_avisoFila) { _avisoFila = true; toast("O navegador não tem espaço para guardar o que falta enviar. Não feche esta página até voltar a ligação e tudo ficar gravado.", "err"); }
    }
    notificarSync();
  }
  function enfileirar(op) { var q = outboxLer(); q.push(op); outboxGravar(q); }
  function tirarDaFila(feitas) { outboxGravar(outboxLer().filter(function (o) { return feitas.indexOf(o.u) < 0; })); }

  /* O que já saiu para a base e ainda não teve resposta fica escrito no navegador antes de seguir, e só sai
     com a resposta. Se a página fechar a meio, mesmo à bruta, a abertura seguinte passa-o para a fila.
     Cada separador segura uma tranca com o seu nome: só se recolhe o que é de um separador que já fechou. */
  var CURSO = "midas_curso:", _aba = marca(), _seq = 0, _trancas = window.navigator && window.navigator.locks;
  if (_trancas) _trancas.request(CURSO + _aba, function () { return new Promise(function () {}); }).catch(function () {});
  function anotar(op) {
    if (op.j) { try { localStorage.setItem(op.j, JSON.stringify(op)); } catch (e) {} return; }
    var q = outboxLer(), i = op.u ? q.findIndex(function (o) { return o.u === op.u; }) : -1;
    if (i >= 0) { q[i] = op; outboxGravar(q); }
  }
  function abrirNota(op) { op.u = op.u || marca(); if (!op.de && _perfil.id) op.de = _perfil.id; op.j = CURSO + _aba + ":" + String(++_seq).padStart(8, "0"); anotar(op); if (localStorage.getItem(op.j) === null) delete op.j; }
  function fecharNota(op) { if (op.j) { try { localStorage.removeItem(op.j); } catch (e) {} delete op.j; } }
  function chavesEmCurso() { var l = []; for (var i = 0; i < (localStorage.length || 0); i++) { var k = localStorage.key(i); if (k.indexOf(CURSO) === 0 && k.indexOf(CURSO + _aba + ":") !== 0) l.push(k); } return l.sort(); }
  function recolher(aba) {
    var ks = chavesEmCurso().filter(function (k) { return k.split(":")[1] === aba; }), q = outboxLer(), ops = [];
    ks.forEach(function (k) { try { var o = JSON.parse(localStorage.getItem(k)); delete o.j; if (o.kind === "upsert") o.novo = true; if (!q.some(function (x) { return x.u === o.u; })) ops.push(o); } catch (e) {} });
    // São anteriores ao que já está na fila para a mesma linha: vão à frente.
    if (ops.length) outboxGravar(ops.concat(q));
    ks.forEach(function (k) { localStorage.removeItem(k); });
    if (ops.length && _perfil.id) { aplicarOpsNaCache(ops); flushOutbox().then(function () { rehidratarQuentes(true); }); }
  }
  try {
    chavesEmCurso().map(function (k) { return k.split(":")[1]; }).filter(function (a, i, l) { return l.indexOf(a) === i; }).forEach(function (aba) {
      if (_trancas) _trancas.request(CURSO + aba, function () {
        // A última escrita de um separador fechado à bruta pode chegar um instante depois da tranca.
        return new Promise(function (ok) { setTimeout(function () { recolher(aba); ok(); }, 400); });
      }).catch(function () {}); else recolher(aba);
    });
  } catch (e) {}
  // O envio ficou sem resposta e pode já ter chegado. Se a linha mudou depois, o que outra pessoa lá pôs não se desfaz:
  // fica o dela, e o nosso vai para revisão.
  function semDesfazer(op, l, todos) {
    if (!op.vista || l.atualizado_em === op.vista) return op;
    var fica = {}, rever = {}, n = 0, minhas = outboxLer().filter(function (o) { return o.u !== op.u && o.table === op.table && idDaOp(o) === op.id && o.obj; });
    Object.keys(op.obj).forEach(function (k) {
      var deles = l.dados[k] === undefined ? null : l.dados[k], antes = op.antes[k] === undefined ? null : op.antes[k], meu = op.obj[k];
      if (!igual(meu, antes) && !igual(deles, antes) && !igual(deles, meu) && (todos || typeof meu !== "object" || meu === null)) {
        // O valor que lá está é de uma gravação nossa mais recente, que já chegou: não há nada a rever.
        n++; if (!minhas.some(function (o) { return igual(o.obj[k], deles); })) rever[k] = meu;
      } else fica[k] = meu;
    });
    if (!n) return op;
    if (Object.keys(rever).length) { registarFalha(Object.assign({}, op, { obj: rever }), "A página fechou antes da resposta e a linha mudou entretanto. Ficou o valor que está na base: confirme " + Object.keys(rever).map(function (k) { return (CAMPO[k] || k) + " «" + rever[k] + "»"; }).join(", ") + ".");
    fail("Uma alteração sua ficou por confirmar. Carregue em «Recusas», no menu."); }
    return Object.assign({}, op, { obj: fica, vista: l.atualizado_em });
  }
  // A base respondeu que não: este envio não chegou, e pode repetir-se sem dúvidas.
  function respondeu(op, res) { if (res && res.error && res.status >= 400 && res.status < 500) delete op.vista; }
  function nEmCurso() { return _emCurso.filter(function (x) { return !x.fim; }).length; }
  function notificarSync() { var s = window.MidasSync; if (s && typeof s._onChange === "function") s._onChange(); }

  // Deteta erros de autenticação/sessão expirada (JWT) vindos do PostgREST.
  function ehErroAuth(err) {
    if (!err) return false;
    var m = ((err.message || "") + " " + (err.hint || "") + " " + (err.code || "")).toLowerCase();
    return m.indexOf("jwt") >= 0 || m.indexOf("expired") >= 0 || m.indexOf("token") >= 0 ||
           err.code === "PGRST301" || err.status === 401;
  }
  // Renova a sessão e, em caso de sucesso, re-sincroniza a fila (evita perder
  // gravações feitas enquanto o token estava expirado).
  var _aRenovar = false;
  function renovarSessao() {
    if (_aRenovar) return;
    _aRenovar = true;
    toast("A sua sessão expirou — a renovar…", "ok");
    sb.auth.refreshSession().then(function (res) {
      _aRenovar = false;
      if (res && !res.error) { toast("Sessão renovada. A sincronizar…", "ok"); flushOutbox().then(notificarSync); }
      else if (res && res.error && res.error.name === "AuthRetryableFetchError") fail("Ainda não foi possível renovar a sessão. O que falta enviar está guardado e segue quando o serviço responder.");
      else { fail("A sessão expirou. Inicie sessão novamente para sincronizar."); }
    }).catch(function () { _aRenovar = false; fail("A sessão expirou. Inicie sessão novamente para sincronizar."); });
  }

  // Em modo protegido (cache local corrompida -> sementes), NÃO espelhar para o
  // servidor: evita sobrescrever os dados bons remotos. O servidor é a fonte de
  // verdade até a cache ser recuperada (reload depois de resolvido).
  function modoProtegido() { return !!(D.estaProtegido && D.estaProtegido()); }

  // Duas gravações da mesma linha nunca seguem ao mesmo tempo: a segunda espera pela resposta
  // da primeira, senão a base podia ficar com a mais antiga. Linhas diferentes não esperam.
  var _linhas = {}, _aEspera = [], _emCurso = [];
  // Uma leitura da base que começou antes de uma gravação não a pode apagar do ecrã.
  function limparEmCurso() { _emCurso = _emCurso.filter(function (x) { return !x.fim; }); }
  function idDaOp(op) { return op.id || (op.obj && op.obj.id); }
  function naFila(table, id) { return outboxLer().some(function (o) { return o.table === table && idDaOp(o) === id; }); }
  function porLinha(table, id, op, enviar) {
    var k = table + ":" + id, l = _linhas[k] || (_linhas[k] = { n: 0, fim: null }), item = { op: op };
    function correr() {
      _aEspera = _aEspera.filter(function (x) { return x !== item; });
      if (item.guardada) return;
      // Há uma alteração anterior por enviar: esta vai atrás dela, para não ser desfeita depois.
      if (op && naFila(table, id)) { enfileirar(op); flushOutbox(); return; }
      return enviar();
    }
    l.n++;
    if (l.fim && op) _aEspera.push(item);
    if (op) { _emCurso.push(item); abrirNota(op); notificarSync(); }
    var p = l.fim ? l.fim.then(correr) : Promise.resolve(correr());
    l.fim = p.then(function () {}, function () {}).then(function () { item.fim = true; if (op) { fecharNota(op); notificarSync(); } if (!_aRehidratar) limparEmCurso(); if (!--l.n) delete _linhas[k]; });
    return p;
  }
  // Gravações que esperam pela resposta no ecrã (pagamento, matrícula, fecho): também não desaparecem a meio de uma leitura.
  function acompanhar(table, obj, p) {
    var item = { op: { kind: "upsert", table: table, obj: obj } };
    _emCurso.push(item);
    var fim = function () { item.fim = true; if (!_aRehidratar) limparEmCurso(); };
    return p.then(function (v) { fim(); return v; }, function (e) { item.op.recusada = true; fim(); throw e; });
  }
  // Quem termina a sessão espera um pouco pelo que ainda vai a caminho.
  D.gravacoesEmCurso = function () { return Promise.all(Object.keys(_linhas).map(function (k) { return _linhas[k].fim; })); };
  function haMaisDaLinha(table, id) { var l = _linhas[table + ":" + id]; return !!l && l.n > 1; }
  // Página fechada com gravações à espera da anterior: já estão escritas, por ordem, e a abertura seguinte recolhe-as
  // todas juntas. Só as que não couberam no navegador tentam ainda a fila.
  window.addEventListener("pagehide", function () {
    _aEspera = _aEspera.filter(function (x) { if (x.op.j) return true; x.guardada = true; enfileirar(x.op); return false; });
  });

  /* ---- Duas pessoas a alterar a mesma linha -------------------------
     Cada linha lida da base leva consigo a versão de onde partiu. Ao gravar, só as
     diferenças em relação a essa versão entram na linha que está agora na base: o que
     outra pessoa mudou entretanto fica. Se ambas mudaram o mesmo campo, vale a última. */
  var FUNDE = { registos: 1, leads: 1, cursos: 1, emolumentos: 1, estagios: 1, mensagens: 1 };
  var VER = Symbol("versao"), _versoes = {};   // o símbolo segue nas cópias (Object.assign) e não entra no JSON
  function marcar(table, o) { if (o && o.id) { o[VER] = JSON.stringify(o); _versoes[table + ":" + o.id] = o[VER]; } return o; }
  function marcarTabela(table, lista) { (lista || []).forEach(function (o) { marcar(table, o); }); return lista; }
  function versaoDe(table, o) { return o[VER] || _versoes[table + ":" + o.id] || ""; }
  function igual(a, b) { return canonico(a) === canonico(b); }
  function simples(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function fundirListas(antes, meu, deles) {
    var chaves = function (l) { return l.map(canonico); }, ka = chaves(antes), km = chaves(meu), kd = chaves(deles), inicio = [], fim = [], visto = false;
    meu.forEach(function (x, i) { if (ka.indexOf(km[i]) >= 0) { visto = true; return; } if (kd.indexOf(km[i]) < 0) (visto || !antes.length ? fim : inicio).push(x); });
    return inicio.concat(deles.filter(function (x, i) { return ka.indexOf(kd[i]) < 0 || km.indexOf(kd[i]) >= 0; }), fim);
  }
  // `linha`: no primeiro nível, um campo que o formulário não enviou é um campo que ninguém mexeu.
  function fundir(antes, meu, deles, linha) {
    if (igual(meu, antes)) return deles;
    if (igual(deles, antes)) { if (!linha) return meu; }
    if (Array.isArray(antes) && Array.isArray(meu) && Array.isArray(deles)) return fundirListas(antes, meu, deles);
    if (!simples(antes) || !simples(meu) || !simples(deles)) return meu;
    var novo = Object.assign({}, deles);
    Object.keys(meu).forEach(function (k) { if (!(k in antes) && !(k in deles)) novo[k] = meu[k]; else if (!igual(meu[k], antes[k])) novo[k] = k in deles ? fundir(antes[k], meu[k], deles[k]) : meu[k]; });
    if (!linha) Object.keys(antes).forEach(function (k) { if (!(k in meu)) delete novo[k]; });
    return novo;
  }
  /* Duas pessoas mudam o mesmo campo: fica o último valor, mas quem grava depois é avisado do que lá estava. */
  var CAMPO = { bi: "BI", contacto: "contacto", nome: "nome", curso: "curso", unidade: "unidade", turma: "turma", modulo: "módulo", estado: "estado", dataMatricula: "data da matrícula", inicioAulas: "início das aulas", dataNascimento: "data de nascimento", observacoes: "observações", p1: "1.ª prova", p2: "2.ª prova", exame: "exame", recurso: "recurso", professor: "professor" };
  function avisarConflito(antes, meu, deles) {
    if (!antes || !deles) return;
    var mostra = function (x) { return x == null || x === "" ? "vazio" : typeof x === "object" ? "outra lista" : String(x).slice(0, 60); };
    var l = Object.keys(meu).filter(function (k) {
      return !/^(alterado|criado|actualizado|atualizado)/.test(k) && !Array.isArray(meu[k]) && !simples(meu[k]) && !igual(meu[k], antes[k]) && k in deles && !igual(deles[k], antes[k] === undefined ? null : antes[k]) && !igual(deles[k], meu[k]);
    }).map(function (k) { return (CAMPO[k] || k) + ": a outra pessoa pôs «" + mostra(deles[k]) + "», ficou «" + mostra(meu[k]) + "»"; });
    if (l.length) try { window.C.toast("Outra pessoa mudou o mesmo enquanto editava" + (deles.nome ? " (" + deles.nome + ")" : "") + ". " + l.join("; ") + ". Confirme qual é o certo.", "err", 15000); } catch (e) {}
  }
  // Só os campos mudados seguem; antes, vê-se se alguém mexeu nos mesmos.
  function enviarPatch(op) {
    return sb.from("estudantes").select("dados,atualizado_em").eq("id", op.id).maybeSingle().then(function (l) { return l && !l.error && l.data ? l.data : null; }, function () { return null; }).then(function (l) {
      var o = l ? semDesfazer(op, l, true) : op;
      if (o !== op) op.obj = o.obj;
      if (l) { op.vista = l.atualizado_em; anotar(op); }
      if (!Object.keys(op.obj).length) return { error: null, data: l.dados };
      return sb.rpc("fundir_estudante", { p_id: op.id, p_alteracoes: op.obj }).then(function (res) { respondeu(op, res); if (!res.error) avisarConflito(op.antes, op.obj, l && l.dados); return res; });
    });
  }
  // Lê a linha, junta-lhe as diferenças e só grava se ninguém a mudou entretanto; senão, repete.
  function enviarFusao(op, vistaEm, vez) {
    return sb.from(op.table).select("dados,atualizado_em").eq("id", op.id).maybeSingle().then(function (res) {
      if (res.error) return res;
      if (!res.data && !Object.keys(op.antes).length && !vez) { op.vista = "nova"; anotar(op); return sb.from(op.table).insert({ id: op.id, dados: op.obj, atualizado_em: new Date().toISOString() }).select("dados").then(function (i) {
        // Outra pessoa criou a mesma linha neste instante: juntam-se as duas.
        return i.error ? (i.error.code === "23505" ? enviarFusao(op, "", 1) : i) : { error: null, data: i.data[0].dados };
      }); }
      if (!res.data) return { error: { message: "este registo já não existe na base: outra pessoa eliminou-o" }, status: 409 };
      var l = res.data, o = vez ? op : semDesfazer(op, l), novo = fundir(op.antes, o.obj, l.dados, true);
      if (igual(novo, l.dados)) return { error: null, data: l.dados };
      if (l.atualizado_em === vistaEm || vez > 5) return { error: { message: "sem permissão para alterar este registo" }, status: 403 };
      op.obj = o.obj; op.vista = l.atualizado_em; anotar(op);
      return sb.from(op.table).update({ dados: novo, atualizado_em: new Date().toISOString() }).eq("id", op.id).eq("atualizado_em", l.atualizado_em).select("dados").then(function (u) {
        respondeu(op, u);
        if (u.error) return u;
        if ((u.data || []).length) avisarConflito(op.antes, op.obj, l.dados);
        return (u.data || []).length ? { error: null, data: u.data[0].dados } : enviarFusao(op, l.atualizado_em, (vez || 0) + 1);
      });
    });
  }
  function gravarFusao(table, obj) {
    var antes = JSON.parse(versaoDe(table, obj)), meu = {}, linha = obj.toJSON ? obj.toJSON() : obj;
    Object.keys(linha).forEach(function (k) { if (linha[k] !== undefined) meu[k] = linha[k]; else if (antes[k] != null) meu[k] = null; });
    meu = JSON.parse(JSON.stringify(meu));
    if (igual(Object.assign({}, antes, meu), antes)) return;
    if (_bloco) {
      var so = {}; Object.keys(meu).forEach(function (k) { if (!igual(meu[k], antes[k])) so[k] = meu[k]; });
      paraBloco(table, obj, so); return;
    }
    var op = { kind: "fusao", table: table, id: obj.id, obj: meu, antes: antes };
    obj[VER] = _versoes[table + ":" + obj.id] = JSON.stringify(Object.assign({}, antes, meu));
    if (!navigator.onLine) { enfileirar(op); return; }
    porLinha(table, obj.id, op, function () { return enviarFusao(op).then(function (res) {
      if (res.error && (res.status === 409 || res.status === 403) && !ehErroAuth(res.error)) {
        op.recusada = true; registarFalha(op, res.error.message); fail("A alteração não foi gravada: " + res.error.message + ".", res.error); rehidratarQuentes(true, true); return;
      }
      if (res.error) { enfileirar(op); if (ehErroAuth(res.error)) renovarSessao(); else fail("Não foi possível guardar online — guardado para nova tentativa.", res.error); return; }
      if (res.data && !haMaisDaLinha(table, obj.id)) { Object.assign(obj, res.data); marcar(table, obj); D.acertarUnidade(obj); }
    }, function () { enfileirar(op); }); });
  }

  /* Importação: as gravações juntam-se e seguem em partes de 500, cada parte inteira ou nada. O lote fica
     «A importar» até à última parte; se algo falhar, diz-se o quê e o lote retira-se por inteiro. */
  var _bloco = null, PARTE = 500;
  function paraBloco(table, obj, alteracoes) { _bloco.push({ tabela: table, obj: obj, alteracoes: alteracoes ? JSON.parse(JSON.stringify(alteracoes)) : null }); }
  function opsDoBloco(l) {
    var por = {}, ops = [];
    l.forEach(function (x) {
      var k = x.tabela + ":" + x.obj.id, o = por[k];
      if (!o) { o = por[k] = { tabela: x.tabela, id: x.obj.id }; if (x.alteracoes) o.alteracoes = {}; else o.obj = x.obj; ops.push(o); }
      if (o.alteracoes && x.alteracoes) Object.assign(o.alteracoes, x.alteracoes);
    });
    return ops.map(function (o) { return o.obj ? { tabela: o.tabela, id: o.id, dados: JSON.parse(JSON.stringify(o.obj)) } : o; });
  }
  if (D.gravarLinhaUnica) {
    var _linhaUnica = D.gravarLinhaUnica;
    D.gravarLinhaUnica = function (obj, partes) { if (_registosTabela) obj[VER] = "{}"; return _linhaUnica(obj, partes); };
  }
  D.emBloco = function (fn, progresso) {
    if (!_registosTabela) return Promise.resolve().then(fn);
    if (_bloco) return Promise.reject(new Error("Já há uma importação a decorrer."));
    if (!navigator.onLine || modoProtegido()) return Promise.reject(new Error("Sem ligação à base não se importa. Nada foi gravado."));
    var r, ops, feitas = 0;
    _bloco = [];
    try { r = fn(); ops = opsDoBloco(_bloco); } catch (e) { _bloco = null; rehidratarQuentes(true, true); return Promise.reject(e); }
    _bloco = null;
    var sair = function (ev) { ev.preventDefault(); ev.returnValue = ""; };
    window.addEventListener("beforeunload", sair);
    // Sem resposta, repete-se a mesma parte: a base reconhece as linhas que já tem e não as duplica.
    function parte(vez) {
      if (feitas >= ops.length) return r;
      if (progresso) progresso(feitas, ops.length);
      return Promise.resolve(sb.rpc("gravar_lote", { p_ops: ops.slice(feitas, feitas + PARTE) })).catch(function (e) { return { error: e }; }).then(function (res) {
        if (!res.error) { feitas += PARTE; return parte(0); }
        if (ehErroAuth(res.error) && vez < 1) return refrescarSessao().then(function (ok) { if (!ok) throw new Error("A sessão terminou a meio."); return parte(vez + 1); });
        if (res.status >= 400 && res.status < 500) throw new Error(res.error.message);
        if (vez < 3) return new Promise(function (ok) { setTimeout(ok, 1500 * (vez + 1)); }).then(function () { return parte(vez + 1); });
        throw new Error("a ligação à base falhou.");
      });
    }
    return Promise.resolve(parte(0)).then(function (v) { window.removeEventListener("beforeunload", sair); return rehidratarQuentes(true, true).then(function () { return v; }); }, function (e) {
      window.removeEventListener("beforeunload", sair);
      return rehidratarQuentes(true, true).then(function () { throw Object.assign(e, { gravadas: feitas }); });
    });
  };
  function upsertRow(table, obj) {
    if (modoProtegido()) return;
    if (_bloco && !(FUNDE[table] && versaoDe(table, obj))) { paraBloco(table, obj); return; }
    if (FUNDE[table] && versaoDe(table, obj)) { gravarFusao(table, obj); return; }
    if (FUNDE[table]) marcar(table, obj);
    var op = { kind: "upsert", table: table, obj: obj };
    if (!navigator.onLine) { enfileirar(op); return; }
    var p = porLinha(table, obj.id, op, function () { return enviarUpsert(table, obj, op); });
    // O pagamento de um estudante novo espera que a ficha dele chegue à base.
    if (table === "estudantes") { _fichaACaminho[obj.id] = p; p.then(function () { if (_fichaACaminho[obj.id] === p) delete _fichaACaminho[obj.id]; }); }
  }
  function enviarUpsert(table, obj, op) {
    var row = { id: obj.id, dados: obj, atualizado_em: new Date().toISOString() };
    var semNumero = faltaNumero(table, obj), pedido = sb.from(table).upsert(row);
    return (semNumero ? pedido.select("dados").single() : pedido)
      .then(function (res) {
        if (!res.error) { if (semNumero && res.data) guardarNumero(table, obj, res.data.dados); return; }
        // Recusada por uma regra da base: repetir dava o mesmo. Diz-se o que foi e fica na lista das recusas.
        var fichaPorChegar = obj.estudanteId && outboxLer().some(function (o) { return o.table === "estudantes" && idDaOp(o) === obj.estudanteId; });
        if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429 && !ehErroAuth(res.error) && !fichaPorChegar) {
          op.recusada = true; registarFalha(op, res.error.message); avisarRecusas([op]); return;
        }
        // QUALQUER erro (auth OU servidor) → enfileira, para o registo NUNCA se
        // perder. A fila volta a tentar e, se o servidor rejeitar de forma
        // definitiva, fica em "falhas" para revisão (nunca desaparece em silêncio).
        if (!(res.status >= 400 && res.status < 500)) op.novo = true;   // pode ter chegado: repetir não apaga o que outra pessoa mudou
        enfileirar(op);
        if (ehErroAuth(res.error)) renovarSessao();
        else fail("Não foi possível guardar online — guardado para nova tentativa.", res.error);
      })
      .catch(function () { op.novo = true; enfileirar(op); }); // falha de rede -> fila
  }
  var _fichaACaminho = {};

  // Edição de uma ficha: envia só os campos alterados, para não apagar o que outra
  // pessoa mudou entretanto. _orig guarda a ficha tal como veio da base.
  var _orig = {};
  function fotografarUm(e) { _orig[e.id] = e[VER] = JSON.stringify(e); }
  function fotografar(lista) { _orig = {}; (lista || []).forEach(fotografarUm); }
  function gravarFicha(est) {
    if (modoProtegido()) return;
    var versao = est[VER] || _orig[est.id], antes = versao ? JSON.parse(versao) : null;
    fotografarUm(est);
    if (!antes) { upsertRow("estudantes", est); return; }
    var dif = {}, eram = {}, n = 0;
    Object.keys(est).forEach(function (k) { if (JSON.stringify(est[k]) !== JSON.stringify(antes[k])) { dif[k] = est[k] === undefined ? null : est[k]; eram[k] = antes[k] === undefined ? null : antes[k]; n++; } });
    if (!n) return;
    if (_bloco) { paraBloco("estudantes", est, dif); return; }
    var op = { kind: "patch", table: "estudantes", id: est.id, obj: dif, antes: eram };
    if (!navigator.onLine) { enfileirar(op); return; }
    porLinha("estudantes", est.id, op, function () { return enviarPatch(op).then(function (res) {
      // Recusada por uma regra da base (documento repetido, desconto sem autorização): não se repete; o ecrã volta ao que está gravado.
      if (res.error && res.status >= 400 && res.status < 500 && !ehErroAuth(res.error)) { op.recusada = true; registarFalha(op, res.error.message); fail("A alteração não foi gravada: " + res.error.message, res.error); rehidratarQuentes(true, true); return; }
      if (res.error) { enfileirar(op); if (ehErroAuth(res.error)) renovarSessao(); else fail("Não foi possível guardar online — guardado para nova tentativa.", res.error); return; }
      // Com outra alteração a caminho, a resposta desta já não é a ficha mais recente.
      if (res.data && !haMaisDaLinha("estudantes", est.id)) { Object.assign(est, res.data); fotografarUm(est); }
    }, function () { enfileirar(op); }); });
  }

  // Actualiza uma linha que já existe. Zero linhas = a base não deixou.
  function enviarUpdate(op) {
    function enviar(dados) {
      op.conferir = true; anotar(op);
      return sb.from(op.table).update({ dados: dados, atualizado_em: new Date().toISOString() }).eq("id", op.obj.id).select("id").then(function (res) {
        if (res.error && res.status >= 400 && res.status < 500) delete op.conferir;
        if (!res.error && !(res.data || []).length) return { error: { message: "sem permissão para alterar este registo" }, status: 403 };
        return res;
      });
    }
    if (!op.conferir || !op.antes) return enviar(op.obj);
    // Já seguiu uma vez e ficou sem resposta. Vê-se primeiro o que a base tem: se chegou, não se repete;
    // se não chegou e ninguém mexeu no mesmo, segue agora; se outra pessoa mexeu, vai para revisão.
    return sb.from(op.table).select("dados").eq("id", op.obj.id).maybeSingle().then(function (res) {
      if (res.error) return res;
      if (!res.data) return { error: { message: "este registo já não existe na base" }, status: 409 };
      var la = res.data.dados, v = function (o, k) { return o[k] === undefined ? null : o[k]; }, mudei = {};
      Object.keys(op.obj).forEach(function (k) { if (!igual(v(op.obj, k), v(op.antes, k))) mudei[k] = v(op.obj, k); });
      var ks = Object.keys(mudei);
      if ((mudei.anulado && la.anulado) || ks.every(function (k) { return igual(v(la, k), mudei[k]); })) return { error: null, data: [] };
      if (ks.every(function (k) { return igual(v(la, k), v(op.antes, k)); })) return enviar(Object.assign({}, la, mudei));
      return { error: { message: "a página fechou antes da resposta e outra pessoa mudou este pagamento entretanto: confirme-o na lista" }, status: 409 };
    });
  }

  // Devolve o que aconteceu: nada (apagado), { recusada, motivo } ou { fila }. `calado`: quem chama dá o aviso.
  function deleteRow(table, id, calado) {
    if (modoProtegido()) return;
    var op = { kind: "delete", table: table, id: id }, FILA = { fila: true };
    if (!navigator.onLine) { enfileirar(op); return Promise.resolve(FILA); }
    return porLinha(table, id, op, function () { return sb.from(table).delete().eq("id", id).select("id")
      .then(function (res) {
        // Sem permissão, a base não dá erro: apaga zero linhas. Só conta como recusa se o registo ainda lá estiver.
        if (!res.error && res.data && !res.data.length) return sb.from(table).select("id").eq("id", id).then(function (r2) {
          if (r2.error || !r2.data || !r2.data.length) return;
          op.recusada = true;
          if (!calado) { fail("Não foi eliminado: este perfil não tem permissão. Nada mudou.", { message: "sem permissão" }); rehidratarQuentes(true, true); }
          return { recusada: true, motivo: "sem permissão" };
        });
        if (!res.error) return;
        // Recusada por uma regra da base (está em uso): não se repete, e o registo volta ao ecrã.
        if (res.status >= 400 && res.status < 500 && !ehErroAuth(res.error)) { op.recusada = true; if (!calado) { fail("Não foi eliminado: " + res.error.message, res.error); rehidratarQuentes(true, true); } return { recusada: true, motivo: res.error.message }; }
        enfileirar(op);
        if (ehErroAuth(res.error)) renovarSessao();
        else if (!calado) fail("Não foi possível eliminar online — guardado para nova tentativa.", res.error);
        return FILA;
      })
      .catch(function () { enfileirar(op); return FILA; }); }).then(function (r) { return r || (naFila(table, id) ? FILA : undefined); });
  }

  var FALHAS_KEY = "midas_outbox_falhas_v1";
  function falhasLer() { try { return JSON.parse(localStorage.getItem(FALHAS_KEY) || "[]"); } catch (e) { return []; } }
  function falhasGravar(f) { try { localStorage.setItem(FALHAS_KEY, JSON.stringify(f)); } catch (e) {} notificarSync(); }
  // Num computador partilhado, cada pessoa vê as suas recusas; a Direcção vê todas.
  function falhasMinhas() {
    var dir = _perfil.perfil === "admin" || _perfil.perfil === "directora";
    return falhasLer().filter(function (f) { return dir || (f.de ? f.de === _perfil.id : podeEscrever(f.table)); });
  }
  function semFalhas(quais) { var us = quais.map(chaveFalha); falhasGravar(falhasLer().filter(function (f) { return us.indexOf(chaveFalha(f)) < 0; })); }
  function chaveFalha(f) { return f.u || f.quando + idDaOp(f); }
  // O que foi recusado, em palavras: quem, quanto e de que dia.
  var TABELA = { pagamentos: "Pagamento", estudantes: "Ficha", leads: "Contacto comercial", cursos: "Curso", emolumentos: "Tipo de pagamento", estagios: "Estágio", mensagens: "Mensagem", fechos: "Fecho de caixa", configuracoes: "Configurações" };
  var REGISTO = { nota: "Nota", presenca: "Presença", turma: "Turma", colocacao: "Colocação em estágio", despesa: "Despesa", devolucao: "Devolução", documento: "Documento" };
  D.descreverRecusa = function (f) {
    var o = f.obj || {}, linha = Object.assign({}, (D.db()[f.table] || []).filter(function (x) { return x && x.id === idDaOp(f); })[0], f.antes, o);
    var nome = linha.estudanteNome || (linha.estudanteId && (D.estudanteById(linha.estudanteId) || {}).nome) || linha.nome || linha.descricao || "";
    var valor = linha.anulado ? linha.valorOriginal : linha.valorPago != null ? linha.valorPago : linha.valor, dia = linha.data || "";
    return (f.kind === "delete" ? "Eliminar: " : linha.anulado ? "Anulação: " : "") + (f.table === "registos" ? REGISTO[linha.tipo] || "Registo académico" : TABELA[f.table] || "Registo") +
      (nome ? " de " + nome : "") + (valor ? ", " + U.moeda(valor) : "") + (dia ? ", dia " + U.dataPT(dia) : "");
  };
  // Aviso com nome, valor e motivo; a linha recusada sai logo do ecrã e dos totais.
  function avisarRecusas(l) {
    if (!l.length) return;
    l.forEach(function (op) { if (op.kind === "upsert" && Array.isArray(D.db()[op.table])) { var t = D.db(); t[op.table] = t[op.table].filter(function (x) { return !x || x.id !== idDaOp(op); }); } });
    try { window.C.toast("Não entrou na base: " + D.descreverRecusa(l[0]) + ". Motivo: " + String(l[0].motivo || "").replace(/\.$/, "") + "." + (l.length > 1 ? " E mais " + (l.length - 1) + "." : "") + " Carregue em «Recusas», no menu, para tratar.", "err", 15000); } catch (e) {}
    notificarSync();
    rehidratarQuentes(true, true);
  }
  function registarFalha(op, motivo) {
    op.motivo = motivo;
    var f = falhasLer();
    f.push({ u: op.u || marca(), de: op.de || _perfil.id, kind: op.kind, table: op.table, obj: op.obj, id: op.id, antes: op.antes, novo: op.novo, erro: motivo, quando: new Date().toISOString() });
    falhasGravar(f);
  }
  var _aFazerFlush = false;
  function flushOutbox() {
    if (!navigator.onLine) return Promise.resolve(false);
    if (_aFazerFlush) return Promise.resolve(false); // mutex: evita flushes concorrentes
    var q = outboxLer();
    if (!q.length) { notificarSync(); return Promise.resolve(true); }
    if (q.some(function (o) { return !o.u; })) outboxGravar(q);
    _aFazerFlush = true;
    var i = 0, recusas = [];
    function fim(val) { _aFazerFlush = false; notificarSync(); var l = recusas; recusas = []; avisarRecusas(l); return val; }
    // Sai da fila só o que já teve resposta; o que entrou entretanto, aqui ou noutro separador, fica.
    function guardarResto(resto) {
      var ficam = resto.map(function (o) { return o.u; });
      tirarDaFila(q.map(function (o) { return o.u; }).filter(function (u) { return ficam.indexOf(u) < 0; }));
    }
    function passo() {
      if (i >= q.length) {
        guardarResto([]); // remove só as processadas; mantém as enfileiradas entretanto
        fim(true);
        // O que entrou na fila durante o envio segue já a seguir.
        if (outboxLer().length) setTimeout(flushOutbox, 0);
        return Promise.resolve(true);
      }
      var op = q[i++];
      var p = porLinha(op.table, idDaOp(op), null, function () { return op.kind === "delete"
        ? sb.from(op.table).delete().eq("id", op.id)
        : op.kind === "update" ? enviarUpdate(op)
        : op.kind === "fusao" ? enviarFusao(op)
        : op.kind === "patch" ? enviarPatch(op)
        : op.novo ? sb.from(op.table).upsert({ id: op.obj.id, dados: op.obj }, { ignoreDuplicates: true })
        : sb.from(op.table).upsert({ id: op.obj.id, dados: op.obj, atualizado_em: new Date().toISOString() }); });
      return p.then(function (res) {
        if (res && res.error) {
          if (ehErroAuth(res.error)) {
            // Sessão expirada a meio: para, mantém o resto da fila + as novas, e renova.
            guardarResto(q.slice(i - 1));
            renovarSessao();
            return fim(false);
          }
          // Sem resposta do servidor (rede ou indisponibilidade): mantém na fila.
          if (!res.status || res.status >= 500 || res.status === 408 || res.status === 429) { guardarResto(q.slice(i - 1)); return fim(false); }
          // Erro de servidor (RLS, violação de unicidade…): NÃO se perde — guarda-se
          // em "falhas" para revisão manual e prossegue, evitando bloquear a fila.
          recusas.push(op); registarFalha(op, res.error.message || "erro de servidor"); tirarDaFila([op.u]);
          return passo();
        }
        tirarDaFila([op.u]);
        return op.kind === "upsert" && faltaNumero(op.table, op.obj) ? lerNumero(op).then(passo) : passo();
      }).catch(function () {
        // Falha de rede: mantém esta e as seguintes + as novas, para nova tentativa.
        guardarResto(q.slice(i - 1));
        return fim(false);
      });
    }
    // Rede de segurança: qualquer exceção inesperada liberta sempre o mutex,
    // senão o outbox ficaria trancado até um reload.
    return Promise.resolve().then(passo).catch(function (e) {
      _aFazerFlush = false; notificarSync();
      if (window.console) console.error("flushOutbox: erro inesperado", e);
      return false;
    });
  }

  // Documentos a que a base dá número ao gravar. Quem grava sem número vai buscá-lo a seguir.
  function faltaNumero(table, o) {
    if (!D.numerosDaBase || !o) return false;
    return table === "pagamentos" ? !D.numeroDoc(o) : table === "estudantes" ? !o.matricula : table === "estagios" ? !o.numero
      : table === "registos" && o.tipo === "colocacao" && !o.numero;
  }
  function guardarNumero(table, obj, dados) {
    var lista = D.db()[table] || [], alvo = lista.filter(function (x) { return x.id === obj.id; })[0];
    [obj, alvo].forEach(function (o) { if (o) ["matricula", "numMatricula", "recibo", "talao", "numero"].forEach(function (k) { if (dados[k] && !o[k]) o[k] = dados[k]; }); });
    if (alvo && table === "estudantes" && _orig[obj.id]) alvo[VER] = _orig[obj.id] = JSON.stringify(Object.assign(JSON.parse(_orig[obj.id]), { matricula: alvo.matricula, numMatricula: alvo.numMatricula }));
    return alvo;
  }
  // Um pagamento que ficou em espera só recebe o número quando chega à base.
  function lerNumero(op) {
    return Promise.resolve(sb.from(op.table).select("dados").eq("id", op.obj.id).single()).then(function (res) {
      if (res.error || !res.data) return;
      var p = guardarNumero(op.table, op.obj, res.data.dados); D.save();
      if (p && op.table === "pagamentos") toast("O pagamento de " + (p.estudanteNome || "estudante") + " chegou à base com o número " + D.numeroDoc(p) + ". Já pode imprimir o comprovativo.", "ok");
    }).catch(function () {});
  }

  function bulkUpsert(table, arr) {
    if (!arr || !arr.length) return Promise.resolve();
    var rows = arr.map(function (o) { return { id: o.id, dados: o }; });
    return sb.from(table).upsert(rows).then(function (res) {
      if (res.error) fail("Falha ao semear " + table + ".", res.error);
    });
  }

  function canonico(o) {
    return JSON.stringify(o, function (k, v) { if (!v || typeof v !== "object" || Array.isArray(v)) return v; var s = {}; Object.keys(v).sort().forEach(function (c) { s[c] = v[c]; }); return s; });
  }
  // Verdadeiro quando a tabela própria `lixo` existe (depois de correr lixo.sql).
  // Mantém compatibilidade: enquanto não existir, a reciclagem viaja na config.
  var _lixoTabela = false;
  // Verdadeiro quando a tabela `registos` existe (depois de correr academico.sql).
  var _registosTabela = false;

  function podeEscreverConfig() {
    return _perfil.perfil === "admin" || _perfil.perfil === "directora";
  }

  function pushConfig() {
    // Só admin/directora podem gravar configurações (RLS). Para outros perfis,
    // os contadores de matrícula/recibo são reconstruídos a partir dos dados
    // existentes em cada arranque (ver reconcileSeqs).
    if (modoProtegido() || !podeEscreverConfig()) return Promise.resolve();
    var db = D.db();
    var dados = {
      settings: db.settings,
      periodos: db.periodos, regimes: db.regimes, tiposCurso: db.tiposCurso,
      unidades: db.unidades, formasPagamento: db.formasPagamento,
      funcionarios: db.funcionarios
    };
    // Enquanto a tabela própria `lixo` não existir, a reciclagem continua a viajar
    // dentro da config (compatibilidade). Quando existir, sai daqui (tabela própria).
    if (!_lixoTabela) dados.lixo = db.lixo;
    if (_config) {
      var meu = JSON.parse(JSON.stringify(dados));
      if (igual(Object.assign({}, _config, meu), _config)) return Promise.resolve();
      var op = { kind: "fusao", table: "configuracoes", id: 1, obj: meu, antes: _config };
      _config = Object.assign({}, _config, meu);
      if (!navigator.onLine) { enfileirar(op); return Promise.resolve(); }
      return porLinha("configuracoes", 1, op, function () { return enviarFusao(op).then(function (res) {
        if (res.error) { enfileirar(op); if (ehErroAuth(res.error)) renovarSessao(); else fail("Não foi possível guardar as configurações — guardado para nova tentativa.", res.error); return; }
        if (res.data && !haMaisDaLinha("configuracoes", 1)) porConfig(res.data);
      }, function () { enfileirar(op); }); });
    }
    return sb.from("configuracoes")
      .upsert({ id: 1, dados: dados, atualizado_em: new Date().toISOString() })
      .then(function (res) { if (res.error) console.error("configuracoes", res.error); else _config = JSON.parse(JSON.stringify(dados)); });
  }
  // _config: as configurações tal como estão na base; o que muda em relação a elas é o que se envia.
  var _config = null;
  function porConfig(d) {
    var db = D.db();
    _config = JSON.parse(JSON.stringify(d));
    if (d.settings) db.settings = Object.assign(db.settings, d.settings);
    ["periodos", "regimes", "tiposCurso", "unidades", "formasPagamento", "funcionarios"].concat(_lixoTabela ? [] : ["lixo"])
      .forEach(function (k) { if (Array.isArray(d[k])) db[k] = JSON.parse(JSON.stringify(d[k])); });
    db.unidadesRegisto = Array.isArray(d.unidadesRegisto) ? JSON.parse(JSON.stringify(d.unidadesRegisto)) : [];   // só de leitura: quem o escreve é a base
  }

  /* ---- Hidratação da cache a partir do Supabase ---------------------- */
  function lerConfig() {
    return sb.from("configuracoes").select("dados").eq("id", 1).maybeSingle().then(function (res) {
      if (res.error) {
        var e = new Error(res.error.message); e.supa = res.error;
        if (ehErroAuth(res.error)) return refrescarSessao().then(function (ok) { if (!ok) throw e; return lerConfig(); });
        throw e;
      }
      return res;
    });
  }
  function hydrate() {
    var db = D.db(), inicio = null;
    return lerConfig()
      .then(function (res) {
        if (res.data && res.data.dados) {
          porConfig(res.data.dados);
          return null;
        }
        return pushConfig(); // primeiro arranque: grava as predefinições
      })
      .then(lerMudancas)
      .then(function (o) { inicio = o; return o ? [o.cursos, o.emolumentos, o.estudantes, o.pagamentos, o.fechos, o.estagios, o.leads, o.mensagens] : Promise.all([
        fetchAllSeguro("cursos"), fetchAllSeguro("emolumentos"),
        lerEstudantes(), fetchAllSeguro("pagamentos"), fetchAllSeguro("fechos"), fetchAllSeguro("estagios"), fetchAllSeguro("leads"), fetchAllSeguro("mensagens")
      ]); })
      .then(function (r) {
        db.cursos = r[0]; db.emolumentos = r[1];
        marcarTabela("cursos", r[0]); marcarTabela("emolumentos", r[1]); marcarTabela("estagios", r[5]); marcarTabela("leads", r[6]); marcarTabela("mensagens", r[7]);
        db.estudantes = r[2]; db.pagamentos = r[3]; fotografar(r[2]); db.fechos = r[4] || []; db.estagios = r[5] || []; db.leads = r[6] || []; db.mensagens = r[7] || [];
        var seeds = [];
        // Só semeia se o perfil tiver permissão de escrita (evita erros de RLS
        // para quem não é admin/directora). Os dados ficam na cache de qualquer forma.
        if (!db.cursos.length && D._seedCursos) {
          db.cursos = D._seedCursos();
          if (podeEscrever("cursos")) seeds.push(bulkUpsert("cursos", db.cursos));
        }
        if (!db.emolumentos.length && D._seedEmolumentos) {
          db.emolumentos = D._seedEmolumentos();
          if (podeEscrever("emolumentos")) seeds.push(bulkUpsert("emolumentos", db.emolumentos));
        }
        if (!db.mensagens.length && D._seedMensagens) {
          db.mensagens = D._seedMensagens();
          db._msgSeeded = true;
          if (podeEscrever("mensagens")) seeds.push(bulkUpsert("mensagens", db.mensagens));
        }
        reconcileSeqs(db);
        return Promise.all(seeds);
      })
      .then(function () {
        // Tabela própria da reciclagem (se já existir): passa a ser a fonte de
        // verdade do lixo. Se a tabela ainda não foi criada (lixo.sql não corrido),
        // o erro é ignorado e mantém-se o lixo vindo da configuração.
        return sb.from("lixo").select("dados").order("criado_em", { ascending: false }).limit(1000)
          .then(function (res) {
            if (!res.error) { _lixoTabela = true; db.lixo = (res.data || []).map(function (x) { return x.dados; }); }
          })
          .catch(function () {});
      })
      .then(function () {
        // Módulos novos: se a tabela ainda não existir, os registos ficam só neste navegador.
        return (inicio ? Promise.resolve(inicio.registos) : fetchAllSeguro("registos"))
          .then(function (rows) { inicio = null; _registosTabela = true; db.registos = marcarTabela("registos", rows || []); })
          .catch(function () { _registosTabela = false; if (!Array.isArray(db.registos)) db.registos = []; })
          .then(function () { D.acertarUnidades(); });
      })
      .then(function () {
        return sb.from("numeracao").select("serie").limit(1).then(function (res) { D.numerosDaBase = !res.error; }, function () { D.numerosDaBase = false; });
      })
      .then(function () {
        // Contador real (tabela `contadores`, servido pela RPC proximo_contador).
        // É a ÚNICA fonte de verdade da numeração. Sincroniza o "Próximo nº"
        // mostrado nas Configurações com o servidor, para não enganar o utilizador.
        return sb.from("contadores").select("tipo,valor")
          .then(function (res) {
            if (res.error || !res.data) return;
            res.data.forEach(function (c) {
              var prox = Number(c.valor) + 1;
              if (c.tipo === "matricula" && prox > (db.settings.seqMatricula || 0)) db.settings.seqMatricula = prox;
              if (c.tipo === "recibo" && prox > (db.settings.seqRecibo || 0)) db.settings.seqRecibo = prox;
            });
          })
          .catch(function () {});
      })
      .then(function (r) {
        // O hydrate substituiu a cache pelos dados do servidor. Reaplica os
        // registos ainda pendentes na fila (criados/editados offline) para que
        // NÃO desapareçam do ecrã até um reload; e envia-os ao servidor.
        var pendentes = outboxLer();
        aplicarOpsNaCache(pendentes);
        flushOutbox().then(notificarSync);
        return r;
      });
  }
  // Aplica operações da fila (upsert/delete) à cache em memória, por id.
  function aplicarOpsNaCache(ops) {
    if (!ops || !ops.length) return;
    var db = D.db();
    ops.forEach(function (op) {
      if (op.recusada) return;
      if (op.table === "configuracoes" && _config && op.antes) { porConfig(fundir(op.antes, op.obj, _config, true)); return; }
      var arr = db[op.table];
      if (!Array.isArray(arr)) return;
      if (op.kind === "delete") {
        for (var i = 0; i < arr.length; i++) { if (arr[i] && arr[i].id === op.id) { arr.splice(i, 1); break; } }
      } else if (op.kind === "patch") {
        arr.forEach(function (x) { if (x && x.id === op.id) { Object.assign(x, op.obj); if (op.table === "estudantes") fotografarUm(x); } });
      } else if (op.kind === "fusao") {
        var ha = false;
        arr.forEach(function (x) { if (x && x.id === op.id) { ha = true; marcar(op.table, Object.assign(x, fundir(op.antes, op.obj, x, true))); } });
        if (!ha && !Object.keys(op.antes).length) arr.push(marcar(op.table, Object.assign({}, op.obj)));   // linha nova, ainda por chegar à base
      } else if (op.obj) {
        var achou = false;
        for (var j = 0; j < arr.length; j++) { if (arr[j] && arr[j].id === op.obj.id) { arr[j] = op.obj; achou = true; break; } }
        if (!achou) arr.push(op.obj);
        if (FUNDE[op.table] && !op.obj[VER]) marcar(op.table, op.obj);
      }
    });
  }

  // Evita números repetidos entre dispositivos: avança os contadores para além
  // do maior número já existente em estudantes/pagamentos.
  function reconcileSeqs(db) {
    var maxMat = maxSeq((db.estudantes || []).map(function (e) { return e.matricula; }));
    var maxRec = maxSeq((db.pagamentos || []).map(function (p) { return p.recibo; }));
    if (maxMat + 1 > (db.settings.seqMatricula || 0)) db.settings.seqMatricula = maxMat + 1;
    if (maxRec + 1 > (db.settings.seqRecibo || 0)) db.settings.seqRecibo = maxRec + 1;
  }
  function maxSeq(arr) {
    var m = 0;
    (arr || []).forEach(function (s) {
      if (!s) return;
      var mt = String(s).match(/(\d+)\s*$/);
      if (mt) { var n = parseInt(mt[1], 10); if (n > m) m = n; }
    });
    return m;
  }

  /* ---- Override das mutações (write-through) -------------------------- */
  var base = {};
  ["save", "saveEstudante", "deleteEstudante", "savePagamento", "deletePagamento",
   "saveCurso", "deleteCurso", "saveEmolumento", "deleteEmolumento", "toggleEmolumento",
   "restaurarLixo", "esvaziarLixo", "reporCatalogo", "reset", "import",
   "saveFecho", "deleteFecho", "saveEstagio", "deleteEstagio",
   "saveLead", "deleteLead", "saveMensagem", "deleteMensagem", "queryEstudantes"].forEach(function (m) { base[m] = D[m].bind(D); });

  /* ---- Escala: consultas paginadas no servidor (opt-in) -------------- */
  // Ativa-se com MIDAS_CONFIG.escala = true E ligação online. Quando inativa,
  // ou em falha, recorre à versão local (base.queryEstudantes) — offline continua a funcionar.
  D.escalaAtiva = function () { return !!cfg.escala && navigator.onLine; };
  D.queryEstudantes = function (opts) {
    opts = opts || {};
    if (!D.escalaAtiva()) return base.queryEstudantes(opts);
    var pp = Math.max(1, opts.porPagina || 50);
    var pag = Math.max(1, opts.pagina || 1);
    return sb.rpc("midas_estudantes_pagina", {
      p_busca: opts.busca || "", p_curso: opts.curso || "", p_estado: opts.estado || "",
      p_ordenar: opts.ordenar || "recente", p_limite: pp, p_offset: (pag - 1) * pp
    }).then(function (res) {
      if (res.error || !res.data) { return base.queryEstudantes(opts); } // fallback
      var total = (res.data[0] && res.data[0].total) ? Number(res.data[0].total) : res.data.length;
      var nPaginas = Math.max(1, Math.ceil(total / pp));
      return { rows: res.data.map(function (r) { return r.dados; }), total: total, pagina: pag, porPagina: pp, nPaginas: nPaginas, servidor: true };
    }).catch(function () { return base.queryEstudantes(opts); });
  };

  // Evita reenviar a configuração completa a cada gravação de entidade: as
  // entidades têm a sua própria linha, por isso o save() interno é silenciado.
  var _suppressConfig = false;
  function quiet(fn, args) {
    _suppressConfig = true;
    try { return fn.apply(D, args); } finally { _suppressConfig = false; }
  }

  // settings + listas + sequências (nextMatricula/nextRecibo chamam this.save())
  D.save = function () { base.save(); if (!_suppressConfig) pushConfig(); };

  D.saveEstudante = function (est) { var r = quiet(base.saveEstudante, [est]); gravarFicha(r); return r; };
  D.deleteEstudante = function (id) {
    if (window.MidasPerfil && !window.MidasPerfil.direccao()) {
      toast("Não foi eliminado: este perfil não tem permissão. Nada mudou.", "err");
      return Promise.resolve({ recusada: true, motivo: "sem permissão" });
    }
    var lx = quiet(base.deleteEstudante, [id]);
    // A cópia para a reciclagem sai logo, antes do pedido de eliminar: fechar a página a meio não a perde (N-88).
    if (_lixoTabela) { if (lx) upsertRow("lixo", lx); } else pushConfig();
    return Promise.resolve(deleteRow("estudantes", id)).then(function (r) {
      if (r && r.recusada && lx && _lixoTabela) deleteRow("lixo", lx.id);
      return r;
    });
  };

  // Novo = inserção. Já existente = actualização simples: a base diz se recusou (confirmar,
  // anular) e nesse caso o ecrã volta a mostrar o que está na base.
  D.savePagamento = function (pag) {
    var existe = !!(pag.id && D.pagamentoById(pag.id));
    var antes = existe ? JSON.parse(JSON.stringify(D.pagamentoById(pag.id))) : null;
    var r = quiet(base.savePagamento, [pag]);
    if (existe) actualizarPagamento(r, antes); else upsertRow("pagamentos", r);
    return r;
  };
  function actualizarPagamento(p, antes) {
    if (modoProtegido()) return;
    var op = { kind: "update", table: "pagamentos", obj: p, antes: antes };
    if (!navigator.onLine) { enfileirar(op); return; }
    porLinha("pagamentos", p.id, op, function () { return enviarUpdate(op).then(function (res) {
      if (!res.error) return;
      if (ehErroAuth(res.error)) { enfileirar(op); renovarSessao(); return; }
      if (!res.status || res.status >= 500) { enfileirar(op); return; }
      op.recusada = true;
      fail("A base recusou a alteração do pagamento " + D.numeroDoc(p) + ". Nada mudou.", res.error);
      rehidratarQuentes(true, true);
    }).catch(function () { enfileirar(op); }); });
  }
  // Um pagamento nunca se apaga da base.
  D.deletePagamento = function () { toast("Um pagamento não se apaga: anula-se com motivo.", "err"); return null; };
  // Reversão de um lote importado: apaga na base as linhas desse lote.
  // «Revertido» só com a base a dizer que já não tem linhas do lote: as que esperam na fila não estão no ecrã, mas ainda lá estão (INT-3d).
  D.apagarLote = function (fora, lote, presos) {
    var l = [];
    ["pagamentos", "fechos", "registos", "estudantes"].forEach(function (t) { (fora[t] || []).forEach(function (id) { l.push(deleteRow(t, id, true)); }); });
    return Promise.all(l).then(function (r) {
      var nao = r.filter(function (x) { return x && x.recusada; }), o = { recusadas: nao.length, motivo: nao.length ? nao[0].motivo : "", porEnviar: r.filter(function (x) { return x && x.fila; }).length };
      return nao.length ? rehidratarQuentes(true, true).then(function () { return o; }) : o;
    }).then(function (o) {
      if (o.porEnviar) return o;
      return Promise.all(["pagamentos", "fechos", "registos", "estudantes"].map(function (t) {
        return Promise.resolve(sb.from(t).select("id", { count: "exact", head: true }).eq("dados->>lote", lote).neq("id", lote)).catch(function (e) { return { error: e }; });
      })).then(function (q) {
        if (q.some(function (x) { return x.error; })) o.semResposta = true;
        o.porEnviar = o.semResposta ? 1 : Math.max(0, q.reduce(function (s, x) { return s + (x.count || 0); }, 0) - o.recusadas - (presos || 0));
        return o;
      });
    });
  };
  // Pagamento novo: o recibo só aparece depois de a base responder. Recusa da base =
  // nada registado. Falha de rede depois de ter número = fica na fila, sem risco de repetir o número.
  D.gravarNovoPagamento = function (pag) {
    var r = quiet(base.savePagamento, [pag]);
    var op = { kind: "upsert", table: "pagamentos", obj: r, novo: true };
    return acompanhar("pagamentos", r, Promise.resolve(_fichaACaminho[r.estudanteId]).then(function () {
      return porLinha("pagamentos", r.id, null, function () {
        var q = sb.from("pagamentos").insert({ id: r.id, dados: r });
        return D.numerosDaBase ? q.select("dados").single() : q;
      });
    }).then(function (res) {
      if (!res.error) { if (res.data && res.data.dados) Object.assign(r, res.data.dados); return r; }
      if (ehErroAuth(res.error)) { enfileirar(op); renovarSessao(); return r; }
      if (!res.status || res.status >= 500) { enfileirar(op); D.porEnviar = r.id; toast("Sem resposta da base: o pagamento " + (D.numeroDoc(r) || "ainda sem número") + " ficou guardado e será enviado.", "err"); return r; }
      var m = res.error.message || "";
      if (/Estudante inexistente/.test(m) && outboxLer().some(function (o) { return o.table === "estudantes" && ((o.obj && o.obj.id) || o.id) === r.estudanteId; })) { enfileirar(op); return r; }
      var db = D.db(); db.pagamentos = db.pagamentos.filter(function (x) { return x.id !== r.id; });
      throw new Error(/idx_pag_mensalidade_unica/.test(m) ? "Esta mensalidade já foi registada por outra pessoa." : "A base recusou o pagamento: " + m);
    }));
  };

  D.saveFecho = function (f) { var r = quiet(base.saveFecho, [f]); upsertRow("fechos", r); return r; };
  // Fecho feito no ecrã: a base confere o total e a unidade. Se recusar, não fica guardado aqui.
  D.gravarFecho = function (f) {
    if (modoProtegido()) return Promise.reject(new Error("Dados protegidos: o fecho não foi gravado."));
    if (!navigator.onLine) return Promise.reject(new Error("Sem ligação: o fecho tem de ser conferido pela base. Nada foi gravado."));
    var r = quiet(base.saveFecho, [f]);
    var q = sb.from("fechos").insert({ id: r.id, dados: r });
    return acompanhar("fechos", r, Promise.resolve(D.numerosDaBase ? q.select("dados").single() : q).catch(function (e) { return { error: e }; }).then(function (res) {
      if (!res.error) { if (res.data && res.data.dados) Object.assign(f, Object.assign(r, res.data.dados)); return r; }
      quiet(base.deleteFecho, [r.id]);
      throw new Error("O fecho não foi gravado: " + (res.error.message || "sem resposta da base"));
    }));
  };
  D.deleteFecho = function (id) { quiet(base.deleteFecho, [id]); deleteRow("fechos", id); };

  D.saveEstagio = function (e) { var r = quiet(base.saveEstagio, [e]); upsertRow("estagios", r); return r; };
  D.deleteEstagio = function (id) { quiet(base.deleteEstagio, [id]); deleteRow("estagios", id); };

  // Registos dos módulos novos (tabela `registos`, criada por supabase/migracoes/003_registos_academicos.sql).
  var _baseSaveRegisto = D.saveRegisto ? D.saveRegisto.bind(D) : null;
  var _baseDeleteRegisto = D.deleteRegisto ? D.deleteRegisto.bind(D) : null;
  if (_baseSaveRegisto) {
    D.saveRegisto = function (o) {
      var r = quiet(_baseSaveRegisto, [o]); if (!_registosTabela) return r;
      // O histórico de acessos só entra: quem o escreve não o pode ler nem alterar.
      if (r.tipo === "acesso") D.acessoGravado = sb.from("registos").insert({ id: r.id, dados: r }).then(function (res) { if (res.error) console.error("acesso", res.error); }, function () {});
      else upsertRow("registos", r);
      return r;
    };
    D.deleteRegisto = function (id) {
      var aulas = D.aulasDaTurma ? D.aulasDaTurma(id) : [];
      quiet(_baseDeleteRegisto, [id]); if (!_registosTabela) return;
      // As aulas saem primeiro: a base só deixa a Secretaria apagá-las enquanto a turma existir.
      if (!aulas.length) deleteRow("registos", id);
      else Promise.all(aulas.map(function (a) { return deleteRow("registos", a); })).then(function () { deleteRow("registos", id); });
    };
  }

  D.saveLead = function (l) { var r = quiet(base.saveLead, [l]); upsertRow("leads", r); return r; };
  D.deleteLead = function (id) { quiet(base.deleteLead, [id]); deleteRow("leads", id); };

  D.saveMensagem = function (m) { var r = quiet(base.saveMensagem, [m]); if (r && r.mensagem) upsertRow("mensagens", r.mensagem); return r; };
  D.deleteMensagem = function (id) { quiet(base.deleteMensagem, [id]); deleteRow("mensagens", id); };

  D.saveCurso = function (c) { var r = quiet(base.saveCurso, [c]); upsertRow("cursos", r); return r; };
  // O nome muda na base numa só operação, ou não muda nada. Só depois muda no ecrã.
  var _renomearLocal = D.renomearCurso.bind(D);
  D.renomearCurso = function (id, novo) {
    var erro = D.erroNomeCurso(id, novo);
    if (erro) return Promise.reject(new Error(erro));
    if (!navigator.onLine || modoProtegido()) return Promise.reject(new Error("Sem ligação à base, o nome do curso não pode mudar."));
    return sb.rpc("renomear_curso", { p_id: id, p_novo: String(novo).trim() }).then(function (res) {
      if (res.error) throw new Error(res.error.message || "A base não mudou o nome.");
      return quiet(_renomearLocal, [id, novo]).then(function (r) { return rehidratarQuentes(false, true).then(function () { return Object.assign(r, res.data || {}); }, function () { return r; }); });
    });
  };
  // Mudanças que tocam em muitas fichas: a base faz tudo ou não faz nada. Depois lê-se o que ficou gravado.
  function operacaoUnica(nome, args, recusa) {
    if (!navigator.onLine || modoProtegido()) return Promise.reject(new Error("Sem ligação à base, " + recusa + ". Nada mudou."));
    return Promise.resolve(sb.rpc(nome, args)).catch(function (e) { return { error: e }; }).then(function (res) {
      var certa = !res.error, recusada = !certa && res.status >= 400 && res.status < 500;
      // Sem resposta, não se sabe se a base chegou a gravar: lê-se antes de dizer o que aconteceu.
      return rehidratarQuentes(false, true).then(function () { return true; }, function () { return false; }).then(function () {
        if (certa) return res.data;
        throw new Error(recusada ? res.error.message : "A ligação falhou a meio. A base guarda tudo ou nada: veja na lista como ficou antes de repetir.");
      });
    });
  }
  var _renomearUnidadeLocal = D.renomearUnidade.bind(D);
  D.renomearUnidade = function (u, novo) {
    var erro = D.erroNomeUnidade(u, novo), reg = D.unidadeRegisto(u);
    if (erro) return Promise.reject(new Error(erro));
    if (!reg) return D.referenciasUnidade(u).total ? Promise.reject(new Error("Esta base ainda não permite mudar o nome de uma unidade com registos.")) : _renomearUnidadeLocal(u, novo);
    return operacaoUnica("renomear", { p_tipo: "unidade", p_id: reg.id, p_novo: String(novo).trim() }, "o nome da unidade não pode mudar");
  };
  if (D.renomearRegisto) {
    var _renomearRegistoLocal = D.renomearRegisto, _gravarTurmaLocal = D.gravarTurma;
    D.renomearRegisto = function (id, novo) {
      var r = D.registoById(id);
      if (!_registosTabela || !r) return _renomearRegistoLocal(id, novo);
      return operacaoUnica("renomear", { p_tipo: r.tipo, p_id: id, p_novo: String(novo || "").trim() }, "o nome não pode mudar");
    };
    // `aberta`: a turma como o ecrã a mostrou. Seguem só as diferenças, para não desfazer o que outra pessoa gravou.
    D.gravarTurma = function (t, aberta) {
      if (!_registosTabela) return _gravarTurmaLocal(t);
      var ids = (t.estudantes || []).slice(), dados = {};
      Object.keys(t).forEach(function (k) { if (k !== "estudantes" && (!aberta || k === "id" || !igual(t[k], aberta[k]))) dados[k] = t[k]; });
      if (!dados.id) dados.id = D.uid("reg");
      return operacaoUnica("gravar_turma", { p_dados: dados, p_estudantes: ids, p_antes: aberta ? (aberta.estudantes || []).slice() : null }, "a turma não pode ser guardada").then(function (d) { return D.registoById(dados.id) || d; });
    };
  }
  D.deleteCurso = function (id) { quiet(base.deleteCurso, [id]); deleteRow("cursos", id); };

  D.saveEmolumento = function (e) { var r = quiet(base.saveEmolumento, [e]); if (r && r.emolumento) upsertRow("emolumentos", r.emolumento); return r; };
  D.deleteEmolumento = function (id) { quiet(base.deleteEmolumento, [id]); deleteRow("emolumentos", id); };
  D.toggleEmolumento = function (id) { var r = quiet(base.toggleEmolumento, [id]); if (r) upsertRow("emolumentos", r); return r; };

  D.restaurarLixo = function (id) {
    var db = D.db();
    var item = (db.lixo || []).filter(function (x) { return x.id === id; })[0];
    var ok = quiet(base.restaurarLixo, [id]);
    if (ok && item) {
      if (item.tipo === "estudante") upsertRow("estudantes", item.registo);
      else if (item.tipo === "pagamento") upsertRow("pagamentos", item.registo);
    }
    if (ok) { if (_lixoTabela) deleteRow("lixo", id); else pushConfig(); }
    return ok;
  };
  D.esvaziarLixo = function () {
    var ids = (D.db().lixo || []).map(function (x) { return x.id; });
    quiet(base.esvaziarLixo, []);
    if (_lixoTabela) ids.forEach(function (lid) { deleteRow("lixo", lid); });
    else pushConfig();
  };

  // Repor catálogo: acrescenta os cursos oficiais que faltam.
  // base.reporCatalogo() grava localmente e faz pushConfig (catalogoVersao).
  D.reporCatalogo = function () {
    var cs = base.reporCatalogo(); // só os que faltavam
    bulkUpsert("cursos", cs);
    return cs;
  };

  /* ---- Repor uma cópia (N-80) ------------------------------------------
     SÓ acrescenta e actualiza; nunca apaga. (O apagar tudo e voltar a pôr era a raiz da perda total.)
     A cópia fica guardada no navegador até a base confirmar tudo: uma reposição cortada a meio é
     anunciada na abertura seguinte e continua-se. Só se envia o que difere da base. */
  var _rep = null; // { estado: corre | parada | pendente | fim, meta, total, vistas, gravadas, iguais, recusadas, tabela, motivo }
  function cofre(modo, fn) { // dois registos: «copia» (o ficheiro) e «estado» (onde vai)
    return new Promise(function (ok, erro) {
      if (typeof indexedDB === "undefined") { erro(new Error("sem IndexedDB")); return; }
      var r = indexedDB.open("midas_reposicao", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("r"); };
      r.onerror = function () { erro(r.error); };
      r.onsuccess = function () {
        var t = r.result.transaction("r", modo), p = fn(t.objectStore("r"));
        t.oncomplete = function () { r.result.close(); ok(p && p.result); };
        t.onerror = t.onabort = function () { r.result.close(); erro(t.error); };
      };
    });
  }
  // Um separador de cada vez. Sem Web Locks, segue sem essa guarda.
  function soUm(fn, ocupado) {
    if (!navigator.locks) return Promise.resolve().then(fn);
    return navigator.locks.request("midas_reposicao", { ifAvailable: true }, function (l) { return l ? fn() : ocupado(); });
  }
  function repMudou(x) { if (_rep) Object.assign(_rep, x); notificarSync(); }
  // Sem resposta, sessão ou base sobrecarregada: não é culpa da linha, repete-se. O resto é recusa.
  function passageiro(res) { var c = String(res.error.code || ""); return res.status !== 413 && (!c || ehErroAuth(res.error) || /^(08|40|53|57|PGRST0)/.test(c)); }
  function enviarLote(table, l, vez) {
    return Promise.resolve(sb.from(table).upsert(l)).catch(function (e) { return { error: e }; }).then(function (res) {
      if (!res.error || !passageiro(res) || (res.error.code === "57014" && l.length > 1)) return res;
      if (vez >= 5) throw new Error(ehErroAuth(res.error) ? "a sessão terminou." : "a ligação à base falhou.");
      return new Promise(function (ok) { setTimeout(ok, [1000, 2000, 4000, 8000, 15000][vez]); })
        .then(function () { return ehErroAuth(res.error) ? refrescarSessao() : null; }).then(function () { return enviarLote(table, l, vez + 1); });
    });
  }
  // Um lote recusado divide-se ao meio até ficar só a linha errada: as outras entram.
  function reporTabela(table, arr) {
    repMudou({ tabela: table });
    return fetchAllSeguro(table).then(function (actuais) {
      var ha = {}, falta = [], fila = [];
      actuais.forEach(function (o) { if (o && o.id) ha[o.id] = o; });
      arr.forEach(function (o) { if (ha[o.id] && igual(ha[o.id], o)) { _rep.iguais++; _rep.vistas++; } else falta.push({ id: o.id, dados: o }); });
      for (var i = 0; i < falta.length; i += 500) fila.push(falta.slice(i, i + 500));
      repMudou();
      function braco() {
        var l = fila.shift(); if (!l) return Promise.resolve();
        return enviarLote(table, l, 0).then(function (res) {
          if (!res.error) { if (FUNDE[table]) l.forEach(function (x) { marcar(table, x.dados); }); _rep.gravadas += l.length; _rep.vistas += l.length; }
          else if (l.length > 1) { var m = l.length >> 1; fila.unshift(l.slice(0, m), l.slice(m)); }
          else { _rep.vistas++; _rep.recusadas.push({ tabela: table, id: l[0].id, motivo: res.error.message || "sem indicação" }); }
          repMudou(); return braco();
        });
      }
      return Promise.all([braco(), braco(), braco()].map(function (p) { return p.catch(function (e) { fila.length = 0; return e; }); }))
        .then(function (r) { var e = r.filter(Boolean)[0]; if (e) throw e; });
    });
  }
  function correrReposicao(json, meta, guardada) {
    var data = JSON.parse(json);
    // Por ordem: os pagamentos precisam dos estudantes; os fechos vêm depois dos pagamentos.
    var ordem = ["cursos", "emolumentos", "estudantes", "pagamentos", "fechos", "estagios", "leads", "mensagens"].concat(_registosTabela ? ["registos"] : []);
    var linhas = function (t) { return (data[t] || []).filter(function (r) { return r && r.id && !(t === "registos" && r.tipo === "acesso"); }); }; // o histórico de acessos não se reescreve
    _rep = { estado: "corre", meta: meta, guardada: guardada, total: 0, vistas: 0, gravadas: meta.gravadas || 0, iguais: meta.iguais || 0, recusadas: meta.recusadas || [], tabela: "", motivo: "" };
    ordem.forEach(function (t) { _rep.total += linhas(t).length; if (meta.feitas.indexOf(t) >= 0) _rep.vistas += linhas(t).length; });
    notificarSync();
    function marcaFeita(t) {
      meta.feitas.push(t); meta.gravadas = _rep.gravadas; meta.iguais = _rep.iguais; meta.recusadas = _rep.recusadas;
      return guardada ? cofre("readwrite", function (r) { r.put(meta, "estado"); }).catch(function () {}) : null;
    }
    function config() {
      if (meta.feitas.indexOf("config") >= 0) return null;
      var db = D.db();
      if (data.settings) db.settings = Object.assign(db.settings, data.settings);
      ["periodos", "regimes", "tiposCurso", "unidades", "formasPagamento", "funcionarios"].concat(_lixoTabela ? [] : ["lixo"])
        .forEach(function (k) { if (Array.isArray(data[k])) db[k] = JSON.parse(JSON.stringify(data[k])); });
      D.save();
      return D.gravacoesEmCurso().then(function () { return marcaFeita("config"); });
    }
    return ordem.filter(function (t) { return meta.feitas.indexOf(t) < 0; })
      .reduce(function (p, t) { return p.then(function () { return reporTabela(t, linhas(t)); }).then(function () { return marcaFeita(t); }); }, Promise.resolve(config()))
      .then(function () {
        return cofre("readwrite", function (r) { r.clear(); }).catch(function () {}).then(function () { return rehidratarQuentes(true, true); }).catch(function () {});
      }).then(function () {
        if (_rep.recusadas.length) console.error("Linhas recusadas na reposição", _rep.recusadas);
        D._recusadasNaReposicao = _rep.recusadas; repMudou({ estado: "fim" });
        if (window.MidasPerfil) window.MidasPerfil.registarAcesso("repôs a cópia «" + meta.nome + "»: " + _rep.gravadas + " linhas gravadas, " + _rep.iguais + " já iguais, " + _rep.recusadas.length + " recusadas");
        return _rep;
      }, function (e) {
        var m = e.message || "a ligação à base falhou."; console.error("reposição parada", e);
        repMudou({ estado: "parada", motivo: /fetch|network|load failed/i.test(m) ? "a ligação à base falhou." : m, json: guardada ? null : json });
        return _rep;
      });
  }
  // Devolve logo (erro de ficheiro incluído); o andamento segue em D.reposicao().
  D.repor = function (json, nome) {
    var data = JSON.parse(json);
    if (!data || typeof data !== "object" || !Array.isArray(data.estudantes) || !Array.isArray(data.pagamentos)) throw new Error("Ficheiro de backup inválido (faltam 'estudantes'/'pagamentos').");
    if (!podeEscreverConfig()) throw new Error("Só a Direcção repõe uma cópia.");
    if (modoProtegido() || !navigator.onLine) throw new Error("Sem ligação à base não se repõe uma cópia. Nada foi alterado.");
    if (_rep && _rep.estado !== "fim") throw new Error("Já há uma reposição por acabar. Conclua-a primeiro.");
    delete D._recusadasNaReposicao;
    var meta = { nome: nome || "ficheiro", inicio: D.now(), quem: (window.MidasPerfil && window.MidasPerfil.nome()) || "", feitas: [] };
    _rep = { estado: "corre", meta: meta, total: 0, vistas: 0, gravadas: 0, iguais: 0, recusadas: [], tabela: "" };
    return soUm(function () {
      return cofre("readwrite", function (r) { r.put(json, "copia"); r.put(meta, "estado"); }).then(function () { return true; }, function () { return false; }).then(function (ok) {
        if (window.MidasPerfil) window.MidasPerfil.registarAcesso("começou a repor a cópia «" + meta.nome + "»");
        return correrReposicao(json, meta, ok);
      });
    }, function () { _rep = null; throw new Error("Há uma reposição a correr noutro separador. Espere que acabe."); });
  };
  D.reposicao = function () { return _rep; };
  D.continuarReposicao = function () {
    if (!_rep || ["parada", "pendente"].indexOf(_rep.estado) < 0) return Promise.resolve(_rep);
    var antes = _rep; _rep = Object.assign({}, antes, { estado: "corre" }); notificarSync();
    return soUm(function () {
      return Promise.resolve(antes.json || cofre("readonly", function (r) { return r.get("copia"); })).then(function (json) { return correrReposicao(json, antes.meta, !antes.json); });
    }, function () { _rep = antes; notificarSync(); throw new Error("Há uma reposição a correr noutro separador."); });
  };
  D.largarReposicao = function () {
    var r = _rep; _rep = null; notificarSync();
    if (!r || r.estado === "fim") return Promise.resolve();
    if (window.MidasPerfil) window.MidasPerfil.registarAcesso("deixou incompleta a reposição da cópia «" + r.meta.nome + "»");
    return cofre("readwrite", function (x) { x.clear(); }).catch(function () {});
  };
  // Ao entrar: ficou alguma reposição a meio neste navegador? (Só se nenhum separador a está a correr.)
  D.procurarReposicao = function () {
    if (_rep || !podeEscreverConfig()) return Promise.resolve(null);
    return soUm(function () { return cofre("readonly", function (r) { return r.get("estado"); }); }, function () { return null; }).catch(function () { return null; }).then(function (meta) {
      if (!meta || _rep) return null;
      _rep = { estado: "pendente", meta: meta, total: 0, vistas: 0, gravadas: meta.gravadas || 0, iguais: meta.iguais || 0, recusadas: meta.recusadas || [] }; notificarSync();
      return _rep;
    });
  };
  window.addEventListener("beforeunload", function (ev) {
    if (_rep && (_rep.estado === "corre" || _rep.estado === "parada") && !(window.MidasPerfil && window.MidasPerfil._aSair)) { ev.preventDefault(); ev.returnValue = ""; }
  });
  window.addEventListener("online", function () { if (_rep && _rep.estado === "parada") D.continuarReposicao().catch(function () {}); });

  // "Repor dados de fábrica" é LOCAL (limpa só a cache deste dispositivo). NÃO
  // apaga o servidor — senão um reset acidental destruía a base de todos. Ao
  // recarregar, o hydrate traz os dados de volta do servidor.
  D.reset = function () { return base.reset(); };
  D.import = function (json) { D.repor(json).catch(function (e) { toast(e.message, "err"); }); return D.db(); };

  // Numeração atómica via RPC (evita números repetidos entre dispositivos).
  base.nextMatricula = D.nextMatricula.bind(D);
  base.nextRecibo = D.nextRecibo.bind(D);
  function alocarAtomico(tipo, prefixo, digitos, fallbackSync) {
    return sb.rpc("proximo_contador", { p_tipo: tipo }).then(function (res) {
      // Nunca inventar um número no navegador: repetia recibos de outros estudantes.
      if (res.error || res.data == null) {
        throw new Error("Sem ligação à base: não é possível emitir " + (tipo === "recibo" ? "recibos" : "matrículas") + " agora. Nada foi registado; tente de novo quando a ligação voltar.");
      }
      var n = Number(res.data);
      var db = D.db();
      // mantém o "peek" local coerente com o servidor
      if (tipo === "matricula" && n >= (db.settings.seqMatricula || 0)) db.settings.seqMatricula = n + 1;
      if (tipo === "recibo" && n >= (db.settings.seqRecibo || 0)) db.settings.seqRecibo = n + 1;
      return D._fmtNum(prefixo, n, digitos);
    });
  }
  // Numeração anual (supabase/migracoes/010): a base põe o número ao gravar o documento, na mesma
  // transacção. Os documentos novos seguem sem número e lê-se a linha de volta. Numa base sem a 010,
  // recibo e estudante usam o contador antigo e os outros documentos ficam sem número.
  D.alocarNumero = function (tipo) {
    var s = D.db().settings;
    if (D.numerosDaBase) return Promise.resolve("");
    if (tipo === "recibo") return alocarAtomico("recibo", s.prefixoRecibo, s.digitosRecibo);
    if (tipo === "estudante") return alocarAtomico("matricula", s.prefixoMatricula, s.digitosMatricula);
    return Promise.resolve("");
  };
  function inserirELer(tabela, r, desfazer) {
    var falha = function (m) { desfazer(); return new Error(m); };
    if (modoProtegido()) return Promise.reject(falha("Dados protegidos: nada foi gravado."));
    if (!navigator.onLine) return Promise.reject(falha("Sem ligação à base não há número para este documento. Nada foi registado; tente de novo quando a ligação voltar."));
    return acompanhar(tabela, r, Promise.resolve(sb.from(tabela).insert({ id: r.id, dados: r }).select("dados").single()).catch(function (e) { return { error: e }; }).then(function (res) {
      if (!res.error) { Object.assign(r, res.data.dados); return FUNDE[tabela] ? marcar(tabela, r) : r; }
      // Regra da base (documento repetido, data, desconto): diz só o motivo. A dúvida fica para quando não houve resposta.
      if (res.status >= 400 && res.status < 500 && res.error.message) throw falha(res.error.message);
      throw falha("A base não gravou: " + (res.error.message || "sem resposta") + ". Confirme na lista antes de repetir.");
    }));
  }
  D.gravarNovoEstudante = function (est) {
    if (!D.numerosDaBase) return Promise.resolve(D.saveEstudante(est));
    var r = quiet(base.saveEstudante, [est]), tirar = function () { var db = D.db(); db.estudantes = db.estudantes.filter(function (x) { return x.id !== r.id; }); };
    return inserirELer("estudantes", r, tirar).then(function () { fotografarUm(r); return r; });
  };
  D.gravarNovoRegisto = function (o) {
    if (!D.numerosDaBase || !_registosTabela) return Promise.resolve(D.saveRegisto(o));
    var r = quiet(_baseSaveRegisto, [o]);
    return inserirELer("registos", r, function () { quiet(_baseDeleteRegisto, [r.id]); });
  };
  D.confirmarNaBase = function (p) {
    if (!navigator.onLine || modoProtegido()) return Promise.reject(new Error("sem ligação à base, não há número de recibo"));
    return porLinha("pagamentos", p.id, null, function () { return sb.from("pagamentos").update({ dados: p, atualizado_em: new Date().toISOString() }).eq("id", p.id).select("dados"); }).then(function (res) {
      if (res.error || !(res.data || []).length) { rehidratarQuentes(true, true); throw new Error(!res.error ? "sem permissão" : res.status >= 400 ? res.error.message : "a ligação falhou a meio. Veja na lista se o pagamento já tem recibo antes de repetir"); }
      var l = D.pagamentoById(p.id); return l ? D.acertarUnidade(Object.assign(l, res.data[0].dados)) : res.data[0].dados;
    });
  };
  // Delegado, professor e coordenadores não leem pagamentos: a base diz-lhes só quem pode assistir e quem tem as práticas livres.
  // Devolve o mapa por estudante, null enquanto pergunta e false se não houver resposta.
  var _acesso = {};
  D.acessoAulas = function (data, turma, aoChegar) {
    if (["delegado", "professor", "coordenador", "coordenador_estagios"].indexOf(_perfil.perfil) < 0) return undefined;
    var chave = data + "|" + turma, x = _acesso[chave];
    if (x && Date.now() - x.em < 60000) return x.mapa;
    x = _acesso[chave] = { em: Date.now(), mapa: null };
    var mapa = {};
    function pagina(de) {
      return sb.rpc("acesso_aulas", { p_data: data, p_turma: turma || null }).order("id", { ascending: true }).range(de, de + 999).then(function (res) {
        if (res.error) return false;
        (res.data || []).forEach(function (l) { mapa[l.id] = l; });
        return (res.data || []).length === 1000 ? pagina(de + 1000) : mapa;
      });
    }
    pagina(0).then(function (m) { x.mapa = m; }, function () { x.mapa = false; }).then(function () { if (aoChegar) aoChegar(); });
    return null;
  };
  D.verNumero = function () { return "atribuído ao gravar"; };

  /* ---- Autenticação (Supabase Auth) ---------------------------------- */
  D.auth = function () {
    return {
      enabled: true,
      user: _user ? _user.email : "",
      nome: _perfil.nome || (_user ? _user.email : ""),
      perfil: _perfil.perfil,
      unidade: _perfil.unidade || "",
      precisaTrocar: false
    };
  };

  // Alterar nome/palavra-passe da conta autenticada
  D.definirCredenciais = function (user, nome, novaPass) {
    if (novaPass) {
      sb.auth.updateUser({ password: novaPass })
        .then(function (res) { if (res.error) fail("Não foi possível alterar a palavra-passe.", res.error); });
    }
    if (nome != null && nome !== _perfil.nome) {
      _perfil.nome = nome;
      if (_user) sb.from("perfis").update({ nome: nome }).eq("id", _user.id)
        .then(function (res) { if (res.error) console.error("perfis", res.error); });
    }
    return D.auth();
  };

  // Cada pessoa muda a sua senha; a actual é pedida para ninguém a mudar num computador deixado aberto.
  D.mudarMinhaSenha = function (actual, nova) {
    if (!_user) return Promise.reject(new Error("Sessão terminada. Entre de novo."));
    return sb.auth.signInWithPassword({ email: _user.email, password: actual }).then(function (r) {
      if (r.error) throw new Error(/invalid/i.test(r.error.message || "") ? "A senha actual não está certa." : "Não foi possível confirmar a senha actual. Tente de novo.");
      return sb.auth.updateUser({ password: nova });
    }).then(function (r) {
      if (r.error) throw new Error(/different|same/i.test(r.error.message || "") ? "A senha nova tem de ser diferente da actual." : "Não foi possível mudar a senha. Escolha outra.");
    });
  };

  function loadPerfil() {
    return sb.from("perfis").select("nome,perfil,ativo,unidade").eq("id", _user.id).maybeSingle()
      .then(function (res) {
        _perfil.id = _user.id; // necessário p/ as guardas (rehidratarQuentes, etc.)
        if (res.data) {
          _perfil.nome = res.data.nome || _user.email;
          _perfil.perfil = res.data.perfil || "secretaria";
          _perfil.ativo = res.data.ativo !== false;
          _perfil.unidade = res.data.unidade || "";
        } else {
          _perfil.nome = _user.email;
        }
      });
  }

  // Enquanto a base responde (pode estar a acordar), nunca mostrar um ecrã em branco.
  function mostrarEspera(screen) {
    if (!screen) return;
    screen.hidden = false; screen.classList.add("open");
    screen.innerHTML = '<div class="login-card" role="status"><h1>A abrir o sistema…</h1><p class="login-hint">A ligar à base de dados. Se estiver parada, pode demorar até um minuto.</p></div>';
  }
  function afterAuth(session, onReady) {
    _user = session.user;
    var screen = document.getElementById("loginScreen");
    var app = document.getElementById("app");
    mostrarEspera(screen);
    return loadPerfil()
      .then(function () {
        if (!_perfil.ativo) {
          throw new Error("Conta desativada. Contacte o administrador.");
        }
        return hydrate();
      })
      .then(function () {
        screen.hidden = true; screen.classList.remove("open"); screen.innerHTML = "";
        app.hidden = false;
        onReady();
      })
      .catch(function (err) {
        if (/desativada/.test(err.message || "")) { sb.auth.signOut(); showSupaLogin(onReady, err.message); return; }
        fail("Não foi possível abrir os dados.", err);
        showSupaLogin(onReady, "A base de dados não respondeu. Espere um minuto e volte a entrar. Nenhum dado foi alterado.");
      });
  }

  function showSupaLogin(onReady, erro) {
    try { var perdidos = sessionStorage.getItem("midas_por_guardar"); sessionStorage.removeItem("midas_por_guardar"); if (perdidos) erro = (erro ? erro + " " : "") + perdidos; } catch (e) {}
    var s = D.db().settings;
    var screen = document.getElementById("loginScreen");
    var app = document.getElementById("app");
    app.hidden = true; screen.hidden = false; screen.classList.add("open");
    screen.innerHTML =
      '<div class="login-card">' +
        '<div class="login-brand">' +
          '<img src="' + U.logoURL(false) + '" alt="Grupo Midas Angola" class="logo" />' +
          "<h1>" + U.esc(s.instituicao) + "</h1>" +
          '<div class="sys">' + U.esc(s.sistema) + "</div>" +
          '<div class="slogan">' + U.esc(s.slogan) + "</div>" +
        "</div>" +
        '<form id="loginForm" class="login-form">' +
          '<div class="field"><label>Telefone, e-mail ou nome de utilizador</label>' +
            '<input id="loginUser" type="text" autocomplete="username" required autofocus></div>' +
          '<div class="field"><label>Palavra-passe</label>' +
            '<input id="loginPass" type="password" autocomplete="current-password" required></div>' +
          '<div class="login-err" id="loginErr"' + (erro ? "" : " hidden") + ">" +
            U.esc(erro || "Dados de acesso incorretos.") + "</div>" +
          '<button type="submit" class="btn btn-primary login-btn">Entrar</button>' +
          '<button type="button" class="btn-link login-forgot" id="loginForgot">Esqueci a senha</button>' +
        "</form>" +
        '<div class="login-foot">© ' + U.hoje().slice(0, 4) + ' ' + U.esc(s.instituicao) + " · " + U.esc(s.slogan) + "</div>" +
      "</div>";

    document.getElementById("loginForm").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = loginParaEmail(document.getElementById("loginUser").value);
      var pass = document.getElementById("loginPass").value;
      var btn = ev.target.querySelector("button[type=submit]");
      var err = document.getElementById("loginErr");
      btn.disabled = true; btn.textContent = "A entrar…";
      sb.auth.signInWithPassword({ email: email, password: pass }).then(function (res) {
        if (res.error || !res.data.session) {
          err.hidden = false; err.textContent = "Dados de acesso incorretos.";
          btn.disabled = false; btn.textContent = "Entrar";
          document.getElementById("loginPass").value = "";
          document.getElementById("loginPass").focus();
          return;
        }
        afterAuth(res.data.session, onReady);
      });
    });

    document.getElementById("loginForgot").onclick = function () {
      var id = (document.getElementById("loginUser").value || "").trim();
      if (!id || id.indexOf("@") < 0 || id.toLowerCase().indexOf("@" + DOMINIO_INTERNO) >= 0) {
        window.alert("A recuperação automática por email só funciona para a conta de administrador (email real). " +
          "As restantes contas são recuperadas pelo administrador em Configurações → Utilizadores.");
        return;
      }
      sb.auth.resetPasswordForEmail(id, { redirectTo: location.origin }).then(function (res) {
        if (res.error) window.alert("Erro: " + res.error.message);
        else window.alert("Enviámos um link de recuperação para " + id + ". Verifique o email (e a pasta de spam).");
      });
    };
  }

  /* ---- Substitui o portão de autenticação da app -------------------- */
  window.Auth.isLoggedIn = function () { return !!_user; };
  window.Auth.logout = function () {
    try { sessionStorage.removeItem("midas_rascunho_matricula"); } catch (e) {} // o rascunho tem dados pessoais
    return sb.auth.signOut({ scope: "local" });
  };
  window.Auth.showLogin = function (onReady) { showSupaLogin(onReady); };
  window.Auth.gate = function (onReady) {
    sb.auth.getSession().then(function (res) {
      var session = res.data && res.data.session;
      // O link de recuperação de senha traz uma sessão acabada de criar: essa abre sempre.
      if (session && !_recuperar && window.MidasPerfil && window.MidasPerfil.sessaoCaducou()) {
        window.Auth.logout().then(null, function () {}).then(function () { showSupaLogin(onReady, "A sessão terminou por falta de actividade. Entre de novo."); });
        return;
      }
      if (session) afterAuth(session, onReady);
      else showSupaLogin(onReady);
    });
  };

  /* ---- Gestão de utilizadores (via Edge Function, só admin) ---------- */
  function chamarAdmin(body) {
    return sb.functions.invoke("admin-users", { body: body }).then(function (res) {
      if (res.error) {
        var ctx = res.error.context;
        if (ctx && typeof ctx.json === "function") {
          return ctx.json().catch(function () { return { error: "O serviço de contas não respondeu. Tente de novo dentro de momentos." }; }).then(function (j) { throw new Error((j && j.error) || res.error.message); });
        }
        throw new Error(res.error.message || "Falha ao contactar o servidor.");
      }
      if (res.data && res.data.error) throw new Error(res.data.error);
      return res.data;
    });
  }
  window.MidasUsers = {
    isAdmin: function () { return _perfil.perfil === "admin"; },
    // A lista vem da função de administração; a unidade de cada conta lê-se na tabela de perfis.
    list: function () {
      return chamarAdmin({ action: "list" }).then(function (r) {
        return sb.from("perfis").select("id,unidade").then(function (p) {
          var m = {}; (p.data || []).forEach(function (x) { m[x.id] = x.unidade || ""; });
          ((r && r.users) || []).forEach(function (u) { u.unidade = m[u.id] || ""; });
          return r;
        });
      });
    },
    setUnidade: function (userId, unidade) {
      return sb.from("perfis").update({ unidade: unidade || null }).eq("id", userId).then(function (res) { if (res.error) throw new Error(res.error.message); });
    },
    create: function (nome, login, password, perfil) {
      return chamarAdmin({ action: "create", nome: nome, login: login, password: password, perfil: perfil });
    },
    setRole: function (userId, perfil) { return chamarAdmin({ action: "setRole", userId: userId, perfil: perfil }); },
    setActive: function (userId, ativo) { return chamarAdmin({ action: "setActive", userId: userId, ativo: ativo }); },
    setPassword: function (userId, password) { return chamarAdmin({ action: "setPassword", userId: userId, password: password }); },
    remove: function (userId) { return chamarAdmin({ action: "remove", userId: userId }); }
  };

  /* ---- Auditoria (leitura; só o Director-Geral, pela RLS) -------------- */
  window.MidasAudit = {
    podeVer: function () { return _perfil.perfil === "admin"; },
    list: function (filtros) {
      filtros = filtros || {};
      var q = sb.from("auditoria")
        .select("tabela,registo_id,accao,utilizador_nome,quando")
        .order("quando", { ascending: false }).limit(300);
      if (filtros.tabela) q = q.eq("tabela", filtros.tabela);
      if (filtros.accao) q = q.eq("accao", filtros.accao);
      return q.then(function (res) { if (res.error) throw new Error(res.error.message); return res.data || []; });
    }
  };

  /* ---- Re-hidratação leve das tabelas "quentes" ---------------------
     Sem realtime, a app só via os dados do servidor no login. Isto refaz o
     fetch de estudantes/pagamentos/fechos (as tabelas que mudam entre
     dispositivos), reconcilia contadores e reaplica a fila offline. Evita
     cobrança dupla e fechos de caixa incompletos. */
  var _aRehidratar = false, _leitura = Promise.resolve();
  var _avisoAnomalia = false; // aviso da guarda anti-anomalia mostrado (1x por episódio)
  // Com um formulário aberto os dados não mudam por baixo de quem escreve: actualizam-se depois.
  function aEscrever() {
    var mh = document.getElementById("modalHost");
    return !!(mh && mh.classList.contains("open")) || !!document.querySelector('#formInst, #acadCfg, #formMatricula input[name="id"]');
  }
  // O que se escreveu na página e ainda não se guardou: voltar a desenhar o ecrã apagava-o.
  function paginaMexida() {
    return [].some.call(document.querySelectorAll("#view form input, #view textarea, #view .acad-nota, #view .acad-check input"), function (i) {
      if (i.type === "hidden" || i.type === "file" || i.disabled) return false;
      return i.type === "radio" || i.type === "checkbox" ? i.checked !== i.defaultChecked : i.value !== i.defaultValue;
    });
  }
  var MORNAS = ["cursos", "emolumentos", "estagios", "leads", "mensagens"];
  function rehidratarQuentes(recarregar, forcar) {
    if (_aRehidratar && forcar) return _leitura.then(function () { return rehidratarQuentes(recarregar, true); });
    if (!navigator.onLine || _aRehidratar || modoProtegido()) return Promise.resolve(false);
    if (!_perfil || !_perfil.id) return Promise.resolve(false); // só com sessão
    if (!forcar && aEscrever()) return Promise.resolve(false);
    _aRehidratar = true;
    var db = D.db();
    // fetchAllSeguro: se falhar (token expirado e sem renovação), LANÇA — assim
    // os db.* NÃO são substituídos por vazio (a cache/ecrã ficam intactos).
    return _leitura = lerMudancas().then(function (o) { return o ? [o.estudantes, o.pagamentos, o.fechos, _registosTabela ? o.registos : null, o._config, MORNAS.map(function (t) { return o[t]; })]
      : Promise.all([lerEstudantes(), fetchAllSeguro("pagamentos"), fetchAllSeguro("fechos"), _registosTabela ? fetchAllSeguro("registos") : null, lerConfig(), Promise.all(MORNAS.map(fetchAllSeguro))]); })
      .then(function (r) {
        if (!forcar && aEscrever()) return false;
        // Guarda anti-anomalia: NUNCA substituir uma cache não-vazia por VAZIO
        // (resposta de 0 linhas por RLS/sessão em vez de erro esvaziaria o ecrã).
        var suspeito = ((db.estudantes && db.estudantes.length) && (!r[0] || !r[0].length)) ||
                       ((db.pagamentos && db.pagamentos.length) && (!r[1] || !r[1].length));
        if (suspeito) {
          // Avisa UMA vez por sessão (a sondagem corre a cada 90s — sem isto,
          // o mesmo aviso repetia-se indefinidamente).
          if (!_avisoAnomalia) { _avisoAnomalia = true; toast("Atualização ignorada: o servidor devolveu 0 registos (possível sessão/permissão). Os dados no ecrã foram mantidos.", "err"); }
          return false;
        }
        _avisoAnomalia = false; // recuperou: volta a poder avisar no futuro
        db.estudantes = r[0]; db.pagamentos = r[1]; fotografar(r[0]); if (_registosTabela && r[3]) db.registos = marcarTabela("registos", r[3]); db.fechos = r[2] || [];
        if (r[4].data && r[4].data.dados) porConfig(r[4].data.dados);
        D.acertarUnidades();
        MORNAS.forEach(function (t, i) { if (r[5][i].length || !(db[t] || []).length) db[t] = marcarTabela(t, r[5][i]); });
        reconcileSeqs(db);
        // Preserva o que ainda está na fila e o que se gravou enquanto esta leitura decorria.
        aplicarOpsNaCache(outboxLer().concat(_emCurso.map(function (x) { return x.op; })));
        notificarSync();
        // Re-renderiza a vista atual SÓ se não houver um modal/formulário aberto
        // (não interromper a secretária a meio de um registo).
        if (recarregar && window.App && App.refresh) {
          var mh = document.getElementById("modalHost");
          var appEl = document.getElementById("app");
          if ((!mh || !mh.classList.contains("open")) && appEl && !appEl.hidden && !paginaMexida()) {
            try { App.refresh(); } catch (e) {}
          }
        }
        return true;
      })
      .catch(function (e) {
        // Falha de leitura (ex.: sessão expirada sem renovação possível): NÃO
        // toca na cache. Avisa o utilizador para reentrar, sem fingir 'sem dados'.
        if (ehErroAuth(e && (e.supa || e))) toast("A sua sessão expirou. Termine sessão e entre de novo para sincronizar (os dados estão guardados).", "err");
        return false;
      })
      .then(function (v) { _aRehidratar = false; limparEmCurso(); return v; });
  }

  /* ---- Estado de sincronização / offline ---------------------------- */
  window.MidasSync = {
    online: function () { return navigator.onLine; },
    pendentes: function () { return outboxLer().length + nEmCurso(); },
    sincronizar: function () { return flushOutbox().then(function (ok) { notificarSync(); return ok; }); },
    // Atualiza as tabelas quentes a partir do servidor (devolve Promise).
    rehidratar: function (recarregar, forcar) { return rehidratarQuentes(recarregar, forcar); },
    // Falhas: operações que o servidor rejeitou (não se perdem; ficam para revisão).
    nFalhas: function () { return falhasMinhas().length; },
    falhas: function () { return falhasMinhas(); },
    reprocessarFalhas: function (so) {
      var f = so || falhasMinhas();
      if (!f.length) return Promise.resolve(true);
      var q = outboxLer();
      f.forEach(function (op) {
        q.push(op.kind === "delete"
          ? { kind: "delete", table: op.table, id: op.id }
          : op.kind === "fusao" ? { kind: "fusao", table: op.table, id: op.id, obj: op.obj, antes: op.antes }
          : op.kind === "update" ? { kind: "update", table: op.table, obj: op.obj, antes: op.antes, conferir: true }
          : op.kind === "patch" ? { kind: "patch", table: op.table, id: op.id, obj: op.obj, antes: op.antes }
          : { kind: "upsert", table: op.table, obj: op.obj, novo: op.novo });
        q[q.length - 1].de = op.de;
      });
      outboxGravar(q);
      semFalhas(f); // saem das falhas; voltam para a fila e tenta-se de novo
      return flushOutbox().then(function (ok) { notificarSync(); return ok; });
    },
    descartarFalhas: function (so) { semFalhas(so || falhasMinhas()); return true; },
    _onChange: null,
    aoMudar: function (cb) { this._onChange = cb; }
  };
  window.addEventListener("online", function () { flushOutbox().then(function () { rehidratarQuentes(true); }); });
  window.addEventListener("offline", notificarSync);
  // Ao voltar ao separador / focar a janela: sincroniza e traz dados frescos.
  window.addEventListener("focus", function () { flushOutbox().then(function () { rehidratarQuentes(true); }); });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") { flushOutbox().then(function () { rehidratarQuentes(true); }); }
  });
  // Sondagem periódica (silenciosa) enquanto a app está visível.
  setInterval(function () {
    // O que ficou na fila por falha do serviço segue também aqui, sem esperar que a pessoa saia e volte à janela.
    if (document.visibilityState === "visible") (outboxLer().length ? flushOutbox() : Promise.resolve()).then(function () { rehidratarQuentes(false); });
  }, 90000);

})(window);
