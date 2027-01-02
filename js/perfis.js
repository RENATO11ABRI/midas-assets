/* ==========================================================================
   perfis.js — Perfis, menus por função, fim de sessão por inactividade e
   histórico de acessos. Vale no modo online e na demonstração.
   As permissões a sério estão na base de dados (supabase/migracoes);
   aqui só se decide o que cada perfil vê no ecrã.
   ========================================================================== */
(function (window) {
  "use strict";
  var D = window.MidasData;
  if (!D) return;

  var ROTULOS = {
    admin: "Director-Geral", directora: "Directora Administrativa", financeiro: "Financeiro",
    secretaria: "Secretaria", coordenador: "Coordenador Pedagógico", coordenador_estagios: "Coordenador de Estágios",
    professor: "Professor", delegado: "Delegado", estudante: "Estudante"
  };
  // Ecrãs de cada perfil. Sem entrada aqui = todos os ecrãs (Direcção).
  var ROTAS = {
    secretaria: ["dashboard", "matricula", "recibos", "estudantes", "turmas", "cursos", "pagamentos", "devedores", "fecho", "financas", "academico", "operacao", "crm", "importar"],
    financeiro: ["dashboard", "recibos", "pagamentos", "devedores", "fecho", "financas", "academico", "operacao", "relatorios"],
    coordenador: ["academico", "operacao", "turmas", "cursos"],
    coordenador_estagios: ["academico"],
    professor: ["academico"],
    delegado: ["academico"]
  };
  var MINUTOS_INACTIVIDADE = 15;
  var CHAVE_ACT = "midas_ultima_actividade";

  var P = {
    ROTULOS: ROTULOS,
    _forcado: null, // usado pela demonstração
    dados: function () { return P._forcado || (window.MidasUsers ? (D.auth() || {}) : { perfil: "admin", nome: (D.auth() || {}).nome || "Direcção" }); },
    atual: function () { return P.dados().perfil || "secretaria"; },
    unidade: function () { var u = P.dados().unidade || ""; return u && D.unidadeActual ? D.unidadeActual(u) : u; },
    nome: function () { var d = P.dados(); return d.nome || d.user || ROTULOS[P.atual()] || ""; },
    rotulo: function (p) { return ROTULOS[p || P.atual()] || p || ""; },
    direccao: function () { return ["admin", "directora"].indexOf(P.atual()) >= 0; },
    e: function () { return Array.prototype.indexOf.call(arguments, P.atual()) >= 0; },
    rotas: function () { return ROTAS[P.atual()] || null; },
    rotasDe: function (perfil) { return ROTAS[perfil] || null; },
    podeRota: function (r) { var l = P.rotas(); return !l || l.indexOf(r) >= 0; },
    // Quem lê pagamentos na base. Os outros perfis nunca veem dívidas: sem os pagamentos, sairiam erradas.
    vePagamentos: function () { return P.e("admin", "directora", "secretaria", "financeiro"); },
    // A Secretaria só trabalha na sua unidade.
    daMinhaUnidade: function (u) { return !(P.atual() === "secretaria" && P.unidade()) || u === P.unidade(); },

    aplicarMenu: function () {
      var links = document.querySelectorAll(".nav-link[data-route]");
      for (var i = 0; i < links.length; i++) links[i].style.display = P.podeRota(links[i].getAttribute("data-route")) ? "" : "none";
      var chip = document.getElementById("userChip");
      if (chip && P._forcado) chip.textContent = P.nome() + " · " + P.rotulo() + (P.unidade() ? " · " + P.unidade() : "");
      var rota = (location.hash || "#dashboard").replace(/^#/, "").split("?")[0].split("/")[0];
      var l = P.rotas();
      if (l && rota && l.indexOf(rota) < 0) location.hash = "#" + l[0];
    },

    /* ---- Histórico de acessos ------------------------------------------- */
    registarAcesso: function (evento) {
      try {
        if (!D.saveRegisto) return;
        return D.saveRegisto({ tipo: "acesso", evento: evento || "entrada", quem: P.nome(), perfil: P.atual(), unidade: P.unidade(), quando: D.now() });
      } catch (e) { /* o histórico nunca impede o trabalho */ }
    },

    /* ---- Fim de sessão após 15 minutos sem actividade --------------------- */
    _toque: function () { try { localStorage.setItem(CHAVE_ACT, String(Date.now())); } catch (e) {} },
    _parado: function () {
      var t = 0; try { t = Number(localStorage.getItem(CHAVE_ACT)) || 0; } catch (e) {}
      return t ? (Date.now() - t) / 60000 : 0;
    },
    // Uma sessão guardada só abre sem senha se houve actividade nos últimos 15 minutos, também depois de fechar o navegador.
    sessaoCaducou: function () {
      var t = 0; try { t = Number(localStorage.getItem(CHAVE_ACT)) || 0; } catch (e) {}
      return !t || Math.abs(Date.now() - t) >= MINUTOS_INACTIVIDADE * 60000;
    },
    sair: function (motivo) {
      if (P._aSair) return;
      P._aSair = true;
      if (motivo && window.C && window.C.lembrarPerdidos) window.C.lembrarPerdidos();
      P.registarAcesso(motivo || "saída");
      try { localStorage.removeItem(CHAVE_ACT); sessionStorage.removeItem("midas_rascunho_matricula"); sessionStorage.setItem("midas_saida_motivo", motivo || ""); } catch (e) {}
      if (window.MidasDemo) { window.MidasDemo.sair(); return; }
      // A saída só fica no histórico se a base a receber antes de a sessão acabar; sem rede, sai na mesma ao fim de 3 segundos.
      var fim = function () { location.reload(); };
      Promise.race([Promise.all([D.acessoGravado, D.gravacoesEmCurso && D.gravacoesEmCurso()]), new Promise(function (ok) { setTimeout(ok, 3000); })]).then(function () {
        return window.Auth && window.Auth.logout && window.Auth.logout();
      }).then(fim, fim);
    },
    vigiar: function () {
      if (P._vigia) return;
      P._toque();
      ["click", "keydown", "touchstart", "scroll", "mousemove"].forEach(function (ev) {
        window.addEventListener(ev, P._debounceToque, { passive: true, capture: true });
      });
      P._vigia = setInterval(function () {
        var app = document.getElementById("app");
        if (!app || app.hidden) { P._toque(); return; } // ecrã de entrada: nada a fechar
        var rep = D.reposicao && D.reposicao();
        if (rep && rep.estado === "corre") { P._toque(); return; } // repor uma cópia é actividade: a sessão não a corta a meio
        if (P._parado() >= MINUTOS_INACTIVIDADE) P.sair("sessão encerrada por inactividade");
      }, 20000);
    },
    _debounceToque: (function () { var u = 0; return function () { var n = Date.now(); if (n - u > 5000) { u = n; P._toque(); } }; })(),
    MINUTOS_INACTIVIDADE: MINUTOS_INACTIVIDADE
  };

  // Em STAGING mostra-se sempre uma faixa: ninguém confunde a base de testes com a oficial.
  if ((window.MIDAS_CONFIG || {}).ambiente === "staging") window.addEventListener("DOMContentLoaded", function () {
    var f = document.createElement("div"); f.id = "demoFaixa"; f.textContent = "AMBIENTE DE TESTES · base de dados separada da oficial · só dados fictícios";
    document.body.appendChild(f);
  });
  window.MidasPerfil = P;
  window.addEventListener("hashchange", function () { if (P.rotas()) P.aplicarMenu(); });
})(window);
