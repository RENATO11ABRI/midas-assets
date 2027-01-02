/* ==========================================================================
   operacao-app.js — Ecrã "Operação": alertas à Direcção, resumo semanal,
   listas em PDF/Word/Excel, disciplinas, professores, horários, passagem de
   módulo, transferências e entrada dos estudantes. Junta também os
   comprovativos e a numeração das reimpressões ao recibo.
   Regras puras em operacao.js; ficheiros em exportar.js; base na migração 007.
   ========================================================================== */
(function (window) {
  "use strict";
  var D = window.MidasData, U = window.U, C = window.C, V = window.V, P = window.MidasPerfil,
    F = window.MidasFinancas, R = window.MidasRegras, O = window.MidasOperacao, X = window.MidasExportar;
  if (!D || !V || !P || !O || !X) return;

  function hoje() { return U.hoje ? U.hoje() : new Date().toISOString().slice(0, 10); }
  function esc(s) { return U.esc(s == null ? "" : String(s)); }
  function dataPT(d) { return d ? (U.dataPT ? U.dataPT(d) : d) : "—"; }
  function porNome(a, b) { return String(a.nome).localeCompare(String(b.nome)); }
  function norm(s) { return D._normNome(s || ""); }
  function unidades() { return (D.load().unidades || []).slice(); }
  function meusEstudantes() { return D.estudantes().filter(function (e) { return P.daMinhaUnidade(e.unidade); }).sort(porNome); }

  /* ======================= Armazém: base de dados ou demonstração ======================= */
  function sb() { return window.sb || null; }
  function loc() { var db = D.load(); return db.operacao || (db.operacao = { transferencias: [], impressoes: [], comprovativos: [], resumos: [] }); }
  function certo(res) { if (res.error) throw new Error(res.error.message || "A base de dados recusou o pedido."); return res.data; }
  function tentar(fn) { try { return Promise.resolve(fn()); } catch (e) { return Promise.reject(e); } }
  var LIMITE = 5 * 1024 * 1024, TIPOS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

  var A = window.MidasOperacaoDados = {
    registarImpressao: function (pag) {
      if (sb()) return sb().rpc("registar_impressao", { p_pagamento: pag.id }).then(certo);
      return tentar(function () {
        var e = F.estadoPagamento(pag), doc = e === "anulado" ? "anulado" : e === "provisorio" ? "talao" : "recibo", l = loc().impressoes;
        var n = l.filter(function (x) { return x.pagamento_id === pag.id && x.documento === doc; }).length + 1;
        var r = { pagamento_id: pag.id, documento: doc, numero: n, quem: P.nome(), quando: D.now() }; l.push(r); D.save(); return r;
      });
    },
    comprovativos: function (pagId) {
      if (sb()) return sb().storage.from("comprovativos").list(pagId, { limit: 50, sortBy: { column: "created_at", order: "asc" } }).then(certo)
        .then(function (l) { return (l || []).map(function (f) { return { nome: f.name, quando: f.created_at, caminho: pagId + "/" + f.name }; }); });
      return tentar(function () { return loc().comprovativos.filter(function (c) { return c.pagamento_id === pagId; }); });
    },
    juntarComprovativo: function (pagId, ficheiro) {
      if (!ficheiro) return Promise.reject(new Error("Escolha o ficheiro do comprovativo."));
      if (!TIPOS[ficheiro.type]) return Promise.reject(new Error("Só se aceitam fotografias (JPG, PNG, WEBP) ou PDF."));
      if (ficheiro.size > LIMITE) return Promise.reject(new Error("O ficheiro tem mais de 5 MB. Tire a fotografia com menos qualidade ou envie o PDF."));
      if (!ficheiro.size) return Promise.reject(new Error("O ficheiro está vazio."));
      var nome = D.now().replace(/\D/g, "").slice(0, 14) + "-" + Math.random().toString(36).slice(2, 7) + "." + TIPOS[ficheiro.type];
      if (sb()) {
        var enviar = function () { return sb().storage.from("comprovativos").upload(pagId + "/" + nome, ficheiro, { contentType: ficheiro.type, upsert: false }).then(certo); };
        // O pagamento acabado de registar pode ainda estar a caminho da base: tenta uma segunda vez.
        return enviar().catch(function () { return new Promise(function (ok) { setTimeout(ok, 1500); }).then(enviar); });
      }
      return new Promise(function (ok, nao) {
        if (ficheiro.size > 400000) { nao(new Error("Na demonstração use um ficheiro até 400 KB.")); return; }
        var r = new FileReader(); r.onerror = function () { nao(new Error("Não foi possível ler o ficheiro.")); };
        r.onload = function () { var c = { pagamento_id: pagId, nome: nome, quando: D.now(), url: r.result }; loc().comprovativos.push(c); D.save(); ok(c); }; r.readAsDataURL(ficheiro);
      });
    },
    abrirComprovativo: function (c) { return c.url ? Promise.resolve(c.url) : sb().storage.from("comprovativos").createSignedUrl(c.caminho, 120).then(certo).then(function (x) { return x.signedUrl; }); },

    transferencias: function () {
      if (sb()) return sb().from("transferencias").select("*").order("pedida_em", { ascending: false }).limit(500).then(certo);
      return tentar(function () { return loc().transferencias.filter(function (t) { return P.direccao() || (P.e("secretaria") && [t.origem, t.destino].indexOf(P.unidade()) >= 0); }).slice().reverse(); });
    },
    pedirTransferencia: function (estId, destino, motivo) {
      if (sb()) return sb().rpc("pedir_transferencia", { p_estudante: estId, p_destino: destino, p_motivo: motivo }).then(certo);
      return tentar(function () {
        var e = D.estudanteById(estId);
        if (!e || !P.e("admin", "directora", "secretaria") || !P.daMinhaUnidade(e.unidade)) throw new Error("Estudante não encontrado na sua unidade.");
        if (destino === e.unidade) throw new Error("O estudante já está nessa unidade.");
        if (String(motivo || "").trim().length < 5) throw new Error("Escreva o motivo da transferência.");
        if (loc().transferencias.some(function (t) { return t.estudante_id === estId && t.estado === "Pedida"; })) throw new Error("Este estudante já tem uma transferência por decidir.");
        var t = { id: loc().transferencias.length + 1, estudante_id: estId, matricula: e.matricula, nome: e.nome, curso: e.curso, turma_origem: e.turma, origem: e.unidade, destino: destino, motivo: motivo, estado: "Pedida", pedida_por: P.nome(), pedida_em: D.now() };
        loc().transferencias.push(t); D.save(); return t.id;
      });
    },
    decidirTransferencia: function (id, aceitar, nota) {
      if (sb()) return sb().rpc("decidir_transferencia", { p_id: id, p_aceitar: aceitar, p_nota: nota || "" }).then(certo)
        .then(function () { return window.MidasSync ? window.MidasSync.rehidratar(false, true) : null; });
      return tentar(function () {
        var t = loc().transferencias.filter(function (x) { return x.id === id; })[0];
        if (!t || !(P.direccao() || (P.e("secretaria") && P.unidade() === t.destino))) throw new Error("Só a unidade de destino ou a Direcção decidem esta transferência.");
        if (t.estado !== "Pedida") throw new Error("Esta transferência já foi decidida.");
        if (!aceitar && String(nota || "").trim().length < 5) throw new Error("Escreva o motivo da recusa.");
        if (aceitar) { var e = D.estudanteById(t.estudante_id); Object.assign(e, { unidade: t.destino, turma: "", delegado: false, transferidoDe: t.origem, transferidoEm: hoje() }); D.saveEstudante(e); }
        Object.assign(t, { estado: aceitar ? "Aceite" : "Recusada", decidida_por: P.nome(), decidida_em: D.now(), nota: nota || "" }); D.save();
      });
    },

    resumos: function () {
      if (sb()) return sb().from("resumos_semanais").select("semana,dados,criado_em").order("semana", { ascending: false }).limit(60).then(certo);
      return tentar(function () { return loc().resumos.slice().sort(function (a, b) { return a.semana < b.semana ? 1 : -1; }); });
    },
    guardarResumo: function (semana, dados) {
      if (sb()) return sb().from("resumos_semanais").insert({ semana: semana, dados: dados }).then(function (res) {
        if (res.error && res.error.code === "23505") return false; // outra pessoa da Direcção já o criou
        certo(res); return true;
      });
      return tentar(function () { if (loc().resumos.some(function (r) { return r.semana === semana; })) return false; loc().resumos.push({ semana: semana, dados: dados, criado_em: D.now() }); D.save(); return true; });
    },
    acesso: function (accao, estId) {
      if (!sb()) return Promise.reject(new Error("Na demonstração não se criam contas de estudante."));
      return sb().functions.invoke("midas-acesso", { body: { action: accao, estudanteId: estId } }).then(function (r) {
        if (r.error) throw new Error("O serviço de entradas não respondeu. Tente de novo.");
        if (r.data && r.data.error) throw new Error(r.data.error);
        return r.data;
      });
    }
  };

  /* ======================= Recibo: comprovativos e reimpressão numerada ======================= */
  var _aviso = C._avisoEstadoRecibo;
  C._avisoEstadoRecibo = function (pag) {
    if (!pag._via) return _aviso(Object.assign({}, pag, { impressoes: 0 }));
    var v = pag._via, t = v.semNumero ? "Impresso sem ligação à base de dados: esta via não ficou numerada"
      : v.numero > 1 ? "REIMPRESSÃO N.º " + (v.numero - 1) + " · " + String(v.quando).slice(0, 10).split("-").reverse().join("/") + " · " + (v.quem || P.nome()) : "Original";
    return _aviso(Object.assign({}, pag, { impressoes: 0 })) + '<div class="doc-estado" style="font-size:11px;margin:4px 0;font-weight:700;color:#172033">' + esc(t) + "</div>";
  };
  C.viewReceipt = function (pag) {
    var podeImprimir = P.e("admin", "directora", "secretaria", "financeiro");
    function corpoComprovativos(l) {
      return (l.length ? l.map(function (c, i) { return '<button class="btn btn-light btn-sm" data-comp="' + i + '">Comprovativo ' + (i + 1) + " · " + dataPT(String(c.quando).slice(0, 10)) + "</button>"; }).join(" ") : '<span class="help">Sem comprovativo junto.</span>') +
        (podeImprimir ? ' <label class="btn btn-light btn-sm" style="cursor:pointer">Juntar comprovativo<input type="file" id="rcFicheiro" accept="image/jpeg,image/png,image/webp,application/pdf" style="position:absolute;width:1px;height:1px;opacity:0"></label>' : "");
    }
    C.modal({
      title: F.tituloDocumento(pag) + " " + D.numeroDoc(pag),
      body: '<div id="rcComp" class="op-comp"><span class="help">A procurar comprovativos…</span></div><p id="rcErro" class="help" role="alert" style="color:var(--danger)"></p><div id="rcDoc">' + C.receiptHTML(pag) + "</div>",
      footer: '<button class="btn btn-light" id="rcClose">Fechar</button>' + (podeImprimir ? '<button class="btn btn-gold" id="rcPrint">Imprimir</button><button class="btn btn-primary" id="rcPdf">Guardar PDF</button>' : ""),
      onOpen: function () {
        var $ = function (i) { return document.getElementById(i); };
        $("rcClose").onclick = C.closeModal;
        function listar() {
          return A.comprovativos(pag.id).then(function (l) {
            if (!$("rcComp")) return;
            $("rcComp").innerHTML = corpoComprovativos(l);
            Array.prototype.forEach.call($("rcComp").querySelectorAll("[data-comp]"), function (b) {
              b.onclick = function () {
                var w = window.open("", "_blank"); // abre já, para o navegador não bloquear a janela
                A.abrirComprovativo(l[Number(b.getAttribute("data-comp"))]).then(function (u) {
                  if (!w) return; if (/^data:/.test(u)) w.document.write('<iframe style="border:0;width:100%;height:100%" src="' + esc(u) + '"></iframe>'); else w.location = u;
                }, function (e) { if (w) w.close(); $("rcErro").textContent = e.message; });
              };
            });
            var f = $("rcFicheiro"); if (f) f.onchange = function () {
              var fic = f.files[0]; $("rcErro").textContent = ""; f.disabled = true;
              A.juntarComprovativo(pag.id, fic).then(function () { C.toast("Comprovativo junto ao pagamento.", "ok"); return listar(); }, function (e) { f.disabled = false; f.value = ""; $("rcErro").textContent = e.message; });
            };
          }, function () { if ($("rcComp")) $("rcComp").innerHTML = '<span class="help">Os comprovativos não estão disponíveis neste momento.</span>'; });
        }
        listar();
        if (!podeImprimir) return;
        function numerar(botao, feito) {
          // Entretanto o número pode ter chegado da base. Sem número não se imprime nada (OBS-02).
          pag = D.pagamentos().filter(function (x) { return x.id === pag.id; })[0] || pag;
          if (!D.numeroDoc(pag)) { $("rcErro").textContent = "Ainda sem número: o pagamento está guardado e imprime-se assim que a base responder."; return; }
          $("rcErro").textContent = "";
          botao.disabled = true;
          return A.registarImpressao(pag).catch(function (e) {
            if (navigator.onLine !== false) throw e;
            return { semNumero: true };
          }).then(function (v) { $("rcDoc").innerHTML = C.receiptHTML(Object.assign({}, pag, { _via: v })); return feito(); })
            .catch(function (e) { $("rcErro").textContent = "Não foi possível imprimir: " + e.message; }).then(function () { botao.disabled = false; });
        }
        $("rcPrint").onclick = function () { numerar(this, function () { U.printElement("receiptDoc", "Recibo " + D.numeroDoc(pag)); }); };
        $("rcPdf").onclick = function () { C.toast("A gerar o PDF…", "ok"); numerar(this, function () { return U.baixarPDF("receiptDoc", "Recibo " + D.numeroDoc(pag)); }); };
      }
    });
  };

  /* ======================= Exportação em PDF, Word e Excel ======================= */
  function texto(h) { var d = document.createElement("textarea"); d.innerHTML = String(h == null ? "" : h).replace(/<[^>]*>/g, " "); return d.value.replace(/\s+/g, " ").trim(); }
  function numero(s) { var t = String(s).replace(/\s|\u00a0|Kz/gi, ""); if (!/^-?[\d.]+(,\d+)?$/.test(t)) return s; var n = Number(t.replace(/\./g, "").replace(",", ".")); return isFinite(n) ? n : s; }
  function org() { var s = D.load().settings; return { nome: s.instituicao || "Grupo Midas Angola", razao: s.razaoSocial || "", nif: s.nif || "" }; }
  function emitido() { return dataPT(hoje()) + " por " + P.nome(); }
  function docDe(r) {
    // Dinheiro: colunas com «(Kz)». Contagens: números inteiros, nunca com ar de dinheiro.
    var num = [], int = []; r.headers.forEach(function (h, i) { if (/\(Kz\)/.test(h)) num.push(i); else if (/^(N\.?º|N\.?º (de )?(pagamentos|recibos|estudantes)|Estudantes|Em stock|Mínimo)$/.test(h)) { num.push(i); int.push(i); } });
    function linha(l) { return l.map(function (c, i) { var t = texto(c); return num.indexOf(i) >= 0 ? numero(t) : t; }); }
    var linhas = r.rows.map(linha);
    if (r.totals && r.totals.length) linhas.push(linha(r.totals));
    return { titulo: r.titulo, subtitulo: texto(r.sub), org: org().nome, emitido: emitido(), seccoes: [{ titulo: "", cab: r.headers.map(texto), num: num, int: int, linhas: linhas, total: !!(r.totals && r.totals.length) }] };
  }
  function descarregar(tipo, doc) {
    var b = new Blob([X.gerar(tipo, doc)], { type: X.MIME[tipo] }), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = (norm(doc.titulo + " " + (doc.subtitulo || "")).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "documento") + "." + tipo;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }
  window.MidasDescarregar = { ficheiro: descarregar, docDe: docDe };
  function tresBotoes(chave) { return ["pdf", "docx", "xlsx"].map(function (t) { return btn({ pdf: "PDF", docx: "Word", xlsx: "Excel" }[t], "exp:" + t, chave); }).join(" "); }

  var DIN = ["admin", "directora", "financeiro"], DINS = DIN.concat(["secretaria"]), ACAD = ["admin", "directora", "secretaria", "coordenador"];
  function rel(t) { return function () { return V.buildReport(t, st.de, st.ate); }; }
  function tab(titulo, headers, rows, sub, totals) { return { titulo: titulo, sub: sub || "", headers: headers, rows: rows, totals: totals }; }
  function regs(tipo) { return D.registos(tipo).filter(function (r) { return P.daMinhaUnidade(r.unidade) && (!r.data || ((!st.de || r.data >= st.de) && (!st.ate || r.data <= st.ate))); }); }
  function periodo() { return st.de || st.ate ? "De " + (st.de ? dataPT(st.de) : "início") + " a " + (st.ate ? dataPT(st.ate) : "hoje") : "Todos os registos"; }
  var LISTAS = {
    matriculas: ["Matrículas", DINS, rel("matriculas")],
    turma: ["Lista de uma turma", ACAD, function () {
      var l = meusEstudantes().filter(function (e) { return !st.turma || D.turmaDe(e) === st.turma; });
      return tab("Lista de turma", ["N.º", "Matrícula", "Nome", "Horário", "Módulo", "Estado"], l.map(function (e, i) { return [i + 1, e.matricula, e.nome, e.periodo, e.modulo || "1", e.estado].map(esc); }), st.turma || "Todas as turmas");
    }],
    pauta: ["Pauta de notas de uma turma", ["admin", "directora", "coordenador"], function () {
      var ids = {}; meusEstudantes().forEach(function (e) { if (!st.turma || D.turmaDe(e) === st.turma) ids[e.id] = e; });
      var l = D.registos("nota").filter(function (n) { return ids[n.estudanteId]; }).sort(function (a, b) { return String(a.disciplina + ids[a.estudanteId].nome).localeCompare(b.disciplina + ids[b.estudanteId].nome); });
      return tab("Pauta de notas", ["Disciplina", "Módulo", "Nome", "P1", "P2", "Exame", "Recurso", "Final", "Situação"], l.map(function (n) { var r = R.notaDisciplina(n); return [n.disciplina, n.modulo, ids[n.estudanteId].nome, n.p1, n.p2, n.exame, n.recurso, r.final, r.estado].map(esc); }), st.turma || "Todas as turmas");
    }],
    pagamentos: ["Pagamentos", DINS, rel("pagamentos")],
    dividas: ["Devedores e multas", DINS, function () {
      var l = meusEstudantes().filter(O.emFormacao).map(function (e) { return { e: e, s: D.situacao(e) }; }).filter(function (x) { return x.s.divida > 0; }).sort(function (a, b) { return b.s.divida - a.s.divida; });
      var t = l.reduce(function (s, x) { return s + x.s.divida; }, 0), m = l.reduce(function (s, x) { return s + (x.s.plano.dividaMultas || 0); }, 0);
      return tab("Devedores em formação e multas", ["Matrícula", "Nome", "Contacto", "Curso", "Unidade", "Em dívida (Kz)", "Das quais, multas (Kz)"], l.map(function (x) { return [esc(x.e.matricula), esc(x.e.nome), esc(x.e.contacto), esc(x.e.curso), esc(x.e.unidade), x.s.divida, x.s.plano.dividaMultas || 0]; }), "À data de " + dataPT(hoje()), ["", "", "", "", "Total", t, m]);
    }],
    receitas: ["Receitas por mês", DIN, rel("receitasMes")],
    formas: ["Receitas por forma de pagamento", DIN, rel("porFormaPagamento")],
    despesas: ["Despesas", DINS, function () {
      var l = regs("despesa"); return tab("Despesas", ["Data", "Unidade", "Categoria", "Descrição", "Comprovativo", "Registou", "Valor (Kz)"], l.map(function (r) { return [dataPT(r.data), esc(r.unidade), esc(r.categoria), esc(r.descricao), esc(r.comprovativo), esc(r.criadoPor), Number(r.valor) || 0]; }), periodo(), ["", "", "", "", "", "Total", l.reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0)]);
    }],
    stock: ["Stock por unidade", ["admin", "directora", "secretaria"], function () {
      var m = D.registos("stock_mov"); return tab("Stock por unidade", ["Artigo", "Unidade", "Em stock", "Mínimo", "Situação"], D.registos("stock_item").filter(function (r) { return P.daMinhaUnidade(r.unidade); }).sort(porNome).map(function (i) { var s = F.saldoStock(i.id, m); return [esc(i.nome), esc(i.unidade), s, i.minimo || 0, Number(i.minimo) > 0 && s <= Number(i.minimo) ? "Repor" : "Suficiente"]; }), "À data de " + dataPT(hoje()));
    }],
    indicacoes: ["Programa de indicação", ["admin", "directora", "secretaria"], function () {
      return tab("Programa de indicação", ["Data", "Quem indicou", "Indicado", "Unidade", "Estado", "Bónus (Kz)"], regs("indicacao").map(function (r) { return [dataPT(r.data), esc((D.estudanteById(r.estudanteId) || {}).nome), esc(r.indicado), esc(r.unidade), esc(r.estado), Number(r.valorBonus) || 0]; }), periodo());
    }],
    professores: ["Professores", ["admin", "directora", "coordenador"], function () { return tab("Professores", ["Nome", "Unidade", "Disciplinas", "Situação"], professores(true).map(function (p) { return [p.nome, p.unidade || "Todas", p.disciplinas, p.activo === false ? "Inactivo" : "Activo"].map(esc); })); }],
    horario: ["Horário das turmas", ACAD, function () { return tab("Horário das turmas", ["Turma", "Dia", "Início", "Fim", "Disciplina", "Professor", "Sala"], horarios().map(function (h) { return [h.turma, h.dia, h.inicio, h.fim, h.disciplina, h.professor, h.sala].map(esc); }), st.turma || "Todas as turmas"); }]
  };

  /* ======================= Ecrã ======================= */
  var st = V._opState = { tab: "", de: "", ate: "", turma: "", lista: "", modulo: "", busca: "", acesso: null };
  var TABS = [
    ["alertas", "Alertas", ["admin", "directora"]], ["resumo", "Resumo semanal", ["admin", "directora"]],
    ["listas", "Listas e relatórios", ["admin", "directora", "secretaria", "financeiro", "coordenador"]],
    ["disciplinas", "Disciplinas", ["admin", "directora", "secretaria", "coordenador"]], ["professores", "Professores", ["admin", "directora", "coordenador"]],
    ["horarios", "Horários", ["admin", "directora", "secretaria", "coordenador"]], ["calendario", "Calendário", ["admin", "directora", "secretaria", "coordenador", "financeiro"]], ["modulos", "Passagem de módulo", ["admin", "directora", "secretaria"]],
    ["transferencias", "Transferências", ["admin", "directora", "secretaria"]], ["acesso", "Entrada dos estudantes", ["admin", "directora", "secretaria"]]
  ];
  function tabs() { var p = P.atual(); return TABS.filter(function (t) { return t[2].indexOf(p) >= 0; }); }
  function badge(t, c) { return '<span class="badge ' + (c || "off") + '">' + esc(t) + "</span>"; }
  function btn(t, a, id, c) { return '<button class="btn ' + (c || "btn-light") + ' btn-sm" data-op="' + esc(a) + '"' + (id != null && id !== "" ? ' data-id="' + esc(id) + '"' : "") + ">" + esc(t) + "</button>"; }
  function tabela(h, l, vazio) { return l.length ? '<div class="table-wrap"><table class="data"><thead><tr>' + h.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" + l.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>" : C.empty("", vazio); }
  function cartao(t, corpo, ac) { return '<div class="card mb"><div class="card-head"><h3>' + esc(t) + "</h3><div>" + (ac || "") + "</div></div>" + corpo + "</div>"; }
  function opcoes(l, v, vazio) { return (vazio != null ? '<option value="">' + esc(vazio) + "</option>" : "") + l.map(function (o) { o = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join(""); }
  function professores(todos) { return D.registos("pessoal").filter(function (p) { return p.categoria === "Professor" && (todos || p.activo !== false); }).sort(porNome); }
  function turmas() { return D.registos("turma").filter(function (t) { return P.daMinhaUnidade(t.unidade); }).sort(porNome); }
  var DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  function horarios() { var n = {}; turmas().forEach(function (t) { n[t.nome] = 1; }); return D.registos("horario").filter(function (h) { return n[h.turma] && (!st.turma || h.turma === st.turma); }).sort(function (a, b) { return a.turma.localeCompare(b.turma) || DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) || String(a.inicio).localeCompare(b.inicio); }); }
  // Calendário académico: os períodos da Direcção e as provas já marcadas, por ordem de data. Não mexe em mensalidades nem multas.
  var TIPOS_CAL = ["Início de aulas", "Fim de aulas", "Pausa pedagógica", "Feriado", "Matrículas", "Estágio", "Evento"];
  function calendario(passado) {
    var h = hoje(), l = D.registos("calendario").filter(function (x) { return !x.unidade || P.daMinhaUnidade(x.unidade); });
    return l.concat(D.registos("provas").map(function (p) { return { prova: true, tipoCal: "Prova", titulo: p.disciplina + (p.avaliacao ? " · " + p.avaliacao : ""), inicio: p.data, fim: p.data, turma: p.turma, curso: "", unidade: "" }; }))
      .filter(function (x) { return passado || (x.fim || x.inicio) >= h; }).sort(function (a, b) { return String(a.inicio).localeCompare(b.inicio); });
  }
  function erroBase(e) { return '<p class="fin-alerta">Esta parte ainda não está ligada na base de dados (' + esc(e.message) + ").</p>"; }

  /* ---- Formulário ---- */
  function formulario(titulo, campos, atual, guardar) {
    C.modal({
      title: titulo,
      body: '<form id="opForm" class="form-grid">' + campos.map(function (c) {
        var v = atual[c.k] == null ? "" : atual[c.k], i = 'id="op_' + c.k + '" name="' + c.k + '"', h = '<div class="field' + (c.full ? " full" : "") + '"><label for="op_' + c.k + '">' + esc(c.label) + (c.req ? " *" : "") + "</label>";
        h += c.ops ? "<select " + i + ">" + opcoes(c.ops(), v, "—") + "</select>" : c.type === "textarea" ? "<textarea " + i + ' rows="3">' + esc(v) + "</textarea>" : "<input " + i + ' type="' + (c.type || "text") + '" value="' + esc(v) + '">';
        return h + (c.help ? '<div class="help">' + esc(c.help) + "</div>" : "") + "</div>";
      }).join("") + '</form><p id="opErro" class="help" role="alert" style="color:var(--danger);margin:10px 0 0"></p>',
      footer: '<button class="btn btn-light" id="opCancel">Cancelar</button><button class="btn btn-primary" id="opSave">Guardar</button>',
      onOpen: function () {
        var b = document.getElementById("opSave"), er = document.getElementById("opErro");
        document.getElementById("opCancel").onclick = C.closeModal;
        document.getElementById("opForm").onsubmit = function (e) { e.preventDefault(); b.click(); };
        b.onclick = function () {
          var fd = new FormData(document.getElementById("opForm")), o = {}; campos.forEach(function (c) { o[c.k] = String(fd.get(c.k) || "").trim(); });
          var falta = campos.filter(function (c) { return c.req && !o[c.k]; })[0];
          if (falta) { er.textContent = "Preencha: " + falta.label; return; }
          b.disabled = true; // um segundo toque não grava duas vezes
          tentar(function () { return guardar(o); }).then(function () { C.closeModal(); C.toast("Guardado.", "ok"); V.opRefresh(); }, function (e) { b.disabled = false; er.textContent = e.message; });
        };
      }
    });
  }
  var MODS = ["1", "2", "3"], cursos = function () { return D.cursosParaEscolher().map(function (c) { return c.nome; }); };
  function repetida(tipo, o, id, iguais) { return D.registos(tipo).some(function (r) { return r.id !== id && iguais.every(function (k) { return norm(r[k]) === norm(o[k]); }); }); }
  var FORMS = {
    disciplina: { titulo: "Disciplina", campos: [{ k: "nome", label: "Nome da disciplina", req: true }, { k: "curso", label: "Curso", req: true, ops: cursos }, { k: "modulo", label: "Módulo", req: true, ops: function () { return MODS; } },
      { k: "cargaHoraria", label: "Carga horária (horas)", type: "number" }, { k: "professorId", label: "Professor", ops: function () { return professores().map(function (p) { return [p.id, p.nome]; }); } }],
      validar: function (o, id) { if (repetida("disciplina", o, id, ["nome", "curso", "modulo"])) return "Esta disciplina já existe neste curso e módulo."; if (o.cargaHoraria && !(Number(o.cargaHoraria) > 0)) return "A carga horária tem de ser maior que zero."; } },
    pessoal: { titulo: "Professor", campos: [{ k: "nome", label: "Nome completo", req: true }, { k: "contacto", label: "Telefone", req: true }, { k: "unidade", label: "Unidade", ops: unidades, help: "Deixe vazio se dá aulas em todas." }, { k: "disciplinas", label: "Disciplinas", full: true, help: "Separe com ponto e vírgula." }],
      validar: function (o, id) { o.contacto = o.contacto.replace(/\D/g, "").replace(/^244(?=\d{9}$)/, ""); if (!/^9\d{8}$/.test(o.contacto)) return "O telefone tem de ter 9 algarismos e começar por 9."; if (repetida("pessoal", o, id, ["contacto"])) return "Já existe uma pessoa com este telefone."; } },
    horario: { titulo: "Aula no horário", campos: [{ k: "turma", label: "Turma", req: true, ops: function () { return turmas().map(function (t) { return t.nome; }); } }, { k: "dia", label: "Dia", req: true, ops: function () { return DIAS; } },
      { k: "inicio", label: "Início", type: "time", req: true }, { k: "fim", label: "Fim", type: "time", req: true },
      { k: "disciplina", label: "Disciplina", req: true, ops: function () { var v = {}; D.registos("disciplina").forEach(function (d) { v[d.nome] = 1; }); return Object.keys(v).sort(); } },
      { k: "professor", label: "Professor", ops: function () { return professores().map(function (p) { return p.nome; }); } }, { k: "sala", label: "Sala" }],
      validar: function (o, id) { return O.conflitoHorario(o, D.registos("horario").filter(function (h) { return h.id !== id; }), turmas()); } },
    calendario: { titulo: "Data no calendário", campos: [{ k: "tipoCal", label: "Tipo", req: true, ops: function () { return TIPOS_CAL; } }, { k: "titulo", label: "Descrição", req: true },
      { k: "inicio", label: "Começa em", type: "date", req: true }, { k: "fim", label: "Acaba em", type: "date", help: "Deixe vazio se for um só dia." },
      { k: "unidade", label: "Unidade", ops: unidades, help: "Vazio: todas." }, { k: "curso", label: "Curso", ops: cursos, help: "Vazio: todos." }],
      validar: function (o, id) { if (o.fim && o.fim < o.inicio) return "A data do fim é anterior à do início."; if (!o.fim) o.fim = o.inicio; if (repetida("calendario", o, id, ["tipoCal", "titulo", "inicio", "unidade", "curso"])) return "Esta data já está no calendário."; } }
  };
  function editar(tipo, id) {
    var f = FORMS[tipo], a = id ? D.registoById(id) : { turma: st.turma };
    formulario((id ? "Editar: " : "Novo registo: ") + f.titulo.toLowerCase(), f.campos, a, function (o) {
      var e = f.validar(o, id); if (e) throw new Error(e);
      var novo = Object.assign({}, id ? a : {}, o, { tipo: tipo }); if (tipo === "pessoal") { novo.categoria = "Professor"; novo.funcao = novo.funcao || "Professor"; }
      if (tipo !== "disciplina" || !id || a.nome === novo.nome) { D.saveRegisto(novo); return; }
      // O nome muda primeiro, com as notas, as provas e o horário; só depois o resto da ficha.
      return D.renomearRegisto(id, novo.nome).then(function () { novo.nomesAnteriores = D.registoById(id).nomesAnteriores; D.saveRegisto(novo); });
    });
  }

  /* ---- Alertas e resumo ---- */
  var _transf = [];
  function lerTransf() { return A.transferencias().then(function (l) { _transf = l || []; return _transf; }, function () { return _transf; }); }
  function alertas() { return O.alertas({ hoje: hoje(), agora: D.now(), pagamentos: D.pagamentos(), registos: D.registos(), fechos: D.fechos(), transferencias: _transf, cursos: D.cursos() }); }
  function calcularResumo(sem) {
    return O.resumoSemanal({ de: sem.de, ate: sem.ate, unidades: unidades(), pagamentos: D.pagamentos(), registos: D.registos(), estudantes: D.estudantes(), transferencias: _transf,
      situacao: function (e) { var s = D.situacao(e); return { divida: s.divida, multas: s.plano.dividaMultas || 0 }; } });
  }
  function criarResumo() {
    var sem = O.semanaAnterior(hoje());
    return lerTransf().then(function () { return A.resumos(); }).then(function (l) { return l.some(function (r) { return r.semana === sem.de; }) ? false : A.guardarResumo(sem.de, calcularResumo(sem)); });
  }
  function marcarMenu() {
    var l = document.querySelector('.nav-link[data-route="operacao"]'); if (!l) return;
    var n = P.direccao() ? alertas().filter(function (a) { return a.grau === "alto"; }).length : _transf.filter(function (t) { return t.estado === "Pedida" && t.destino === P.unidade(); }).length;
    var b = l.querySelector(".op-n"); if (!b) { b = document.createElement("span"); b.className = "op-n"; l.appendChild(b); }
    b.textContent = n || ""; b.hidden = !n; b.setAttribute("aria-label", n + " alertas");
  }

  var ABA = {
    alertas: function () {
      return lerTransf().then(function () {
        var l = alertas(); marcarMenu();
        var COR = { alto: ["Urgente", "err"], medio: ["Atenção", "warn"], baixo: ["Informação", "off"] };
        return cartao("O que precisa da Direcção", tabela(["Grau", "Assunto", "Detalhe", ""], l.map(function (a) { return [badge(COR[a.grau][0], COR[a.grau][1]), "<strong>" + esc(a.titulo) + "</strong>", esc(a.detalhe), a.rota ? btn("Abrir", "ir", a.rota) : ""]; }), "Nada por tratar."));
      });
    },
    resumo: function () {
      return A.resumos().then(function (l) {
        st._res = l;
        return '<p class="help">Cada semana fecha ao domingo. O resumo é criado na primeira entrada da Direcção a partir de segunda-feira e não muda depois.</p>' +
          cartao("Resumos semanais", tabela(["Semana", "Recebido", "Saídas", "Devedores", "Em dívida", "Descarregar"], l.map(function (r) { var t = r.dados.total || {}; return [dataPT(r.dados.de) + " a " + dataPT(r.dados.ate), U.moeda(t.recebido || 0), U.moeda(t.saidas || 0), String(t.devedores || 0), U.moeda(t.divida || 0), tresBotoes("resumo:" + r.semana)]; }), "Ainda não há resumos."), btn("Criar o da semana passada", "criar-resumo", "", "btn-primary"));
      });
    },
    listas: function () {
      var l = Object.keys(LISTAS).filter(function (k) { return LISTAS[k][1].indexOf(P.atual()) >= 0; }); if (l.indexOf(st.lista) < 0) st.lista = l[0];
      var r = LISTAS[st.lista][2](), vis = r.rows.slice(0, 50);
      return '<div class="fin-filtros"><label>Lista <select data-opst="lista">' + opcoes(l.map(function (k) { return [k, LISTAS[k][0]]; }), st.lista) + '</select></label><label>De <input type="date" data-opst="de" value="' + st.de + '"></label><label>Até <input type="date" data-opst="ate" value="' + st.ate + '"></label><label>Turma <select data-opst="turma">' + opcoes(turmas().map(function (t) { return t.nome; }), st.turma, "Todas") + "</select></label></div>" +
        cartao(r.titulo + " · " + r.rows.length + " linhas", tabela(r.headers, vis.map(function (x) { return x.map(function (c) { return typeof c === "number" ? '<span class="num">' + c.toLocaleString("pt-PT") + "</span>" : c; }); }), "Sem dados para esta lista.") + (r.rows.length > 50 ? '<p class="help">Mostram-se 50 linhas. O ficheiro leva todas.</p>' : ""), tresBotoes("lista"));
    },
    disciplinas: function () {
      var l = D.registos("disciplina").sort(function (a, b) { return String(a.curso + a.modulo + a.nome).localeCompare(b.curso + b.modulo + b.nome); });
      return cartao("Disciplinas por curso e módulo", tabela(["Curso", "Módulo", "Disciplina", "Horas", "Professor", ""], l.map(function (d) { return [esc(d.curso), esc(d.modulo), esc(d.nome), esc(d.cargaHoraria || "—"), esc((D.registoById(d.professorId) || {}).nome || "Por atribuir"), btn("Editar", "editar:disciplina", d.id)]; }), "Sem disciplinas."), btn("Nova disciplina", "editar:disciplina", "", "btn-primary"));
    },
    professores: function () {
      var l = professores(true), dir = P.direccao();
      return cartao("Professores", tabela(["Nome", "Telefone", "Unidade", "Disciplinas", "Aulas por semana", "Situação", ""], l.map(function (p) {
        var n = D.registos("horario").filter(function (h) { return h.professor === p.nome; }).length;
        return [esc(p.nome), dir ? esc(p.contacto) : "—", esc(p.unidade || "Todas"), esc(p.disciplinas || "—"), String(n), p.activo === false ? badge("Inactivo") : badge("Activo", "ok"), dir ? btn("Editar", "editar:pessoal", p.id) + " " + btn(p.activo === false ? "Reactivar" : "Desactivar", "activo", p.id) : ""];
      }), "Sem professores."), dir ? btn("Novo professor", "editar:pessoal", "", "btn-primary") : "");
    },
    horarios: function () {
      return '<div class="fin-filtros"><label>Turma <select data-opst="turma">' + opcoes(turmas().map(function (t) { return t.nome; }), st.turma, "Todas") + "</select></label></div>" +
        cartao("Horário", tabela(["Turma", "Dia", "Horas", "Disciplina", "Professor", "Sala", ""], horarios().map(function (h) { return [esc(h.turma), esc(h.dia), esc(h.inicio + "–" + h.fim), esc(h.disciplina), esc(h.professor || "Por atribuir"), esc(h.sala || "—"), btn("Editar", "editar:horario", h.id) + " " + btn("Remover", "remover", h.id)]; }), "Sem aulas marcadas."), btn("Marcar aula", "editar:horario", "", "btn-primary"));
    },
    calendario: function () {
      var dir = P.direccao();
      return '<div class="fin-filtros"><label>Mostrar <select data-opst="calTudo">' + opcoes([["", "De hoje em diante"], ["1", "Tudo"]], st.calTudo) + "</select></label></div>" +
        cartao("Calendário académico", tabela(["Datas", "Tipo", "Descrição", "Unidade", "Curso ou turma", ""], calendario(st.calTudo).map(function (x) {
          return [dataPT(x.inicio) + (x.fim && x.fim !== x.inicio ? " a " + dataPT(x.fim) : ""), badge(x.tipoCal), esc(x.titulo), esc(x.unidade || "Todas"), esc(x.turma || x.curso || "Todos"),
            dir && !x.prova ? btn("Editar", "editar:calendario", x.id) + " " + btn("Remover", "remover", x.id) : ""];
        }), "Ainda não há datas marcadas."), dir ? btn("Marcar data", "editar:calendario", "", "btn-primary") : "") + '<p class="help">As provas marcam-se em Académico e Estágios e aparecem aqui sozinhas. O calendário é informativo: não altera mensalidades nem multas.</p>';
    },
    modulos: function () {
      var ts = turmas(); if (!st.modulo || !ts.some(function (t) { return t.id === st.modulo; })) st.modulo = ts.length ? ts[0].id : "";
      var t = D.registoById(st.modulo); if (!t) return C.empty("", "Crie primeiro uma turma em Académico e Estágios.");
      var l = meusEstudantes().filter(function (e) { return D.turmaDe(e) === t.nome && !/desist|conclu|tranc/.test(norm(e.estado)); }).map(function (e) { var r = avaliarModulo(e); return [esc(e.matricula), esc(e.nome), "Módulo " + esc(e.modulo || "1"), r.pode ? badge(r.fim ? "Pode concluir o curso" : "Pode passar", "ok") : badge("Não pode", "err"), esc(r.motivos.join(" · ") || "—"), r.pode ? btn(r.fim ? "Concluir curso" : "Passar ao módulo " + r.seguinte, "passar", e.id, "btn-primary") : ""]; });
      return '<div class="fin-filtros"><label>Turma <select data-opst="modulo">' + opcoes(ts.map(function (x) { return [x.id, x.nome]; }), st.modulo) + "</select></label></div>" +
        cartao("Quem pode passar de módulo", tabela(["Matrícula", "Nome", "Actual", "Decisão", "O que falta", ""], l, "Esta turma não tem estudantes activos."));
    },
    transferencias: function () {
      return lerTransf().then(function (l) {
        marcarMenu(); var E = { Pedida: "warn", Aceite: "ok", Recusada: "err" };
        return cartao("Transferências entre unidades", tabela(["Pedida em", "Estudante", "De", "Para", "Motivo", "Estado", ""], l.map(function (t) {
          var dec = t.estado === "Pedida" && (P.direccao() || P.unidade() === t.destino);
          return [dataPT(String(t.pedida_em).slice(0, 10)), esc(t.nome) + "<br><span class='help'>" + esc(t.matricula) + "</span>", esc(t.origem), esc(t.destino), esc(t.motivo), badge(t.estado, E[t.estado]) + (t.decidida_por ? "<br><span class='help'>" + esc(t.decidida_por + (t.nota ? ": " + t.nota : "")) + "</span>" : ""), dec ? btn("Aceitar", "aceitar", t.id, "btn-primary") + " " + btn("Recusar", "recusar", t.id) : ""];
        }), "Sem transferências."), btn("Pedir transferência", "pedir-transf", "", "btn-primary")) + '<p class="help">Os pagamentos já feitos ficam na unidade onde o dinheiro entrou. A nova unidade tem de pôr o estudante numa turma.</p>';
      }).catch(erroBase);
    },
    acesso: function () {
      var q = norm(st.busca), l = q.length < 2 ? [] : meusEstudantes().filter(function (e) { return norm(e.nome + " " + e.matricula).indexOf(q) >= 0; }).slice(0, 20), a = st.acesso;
      return (a ? '<div class="card mb op-senha"><h3>Entregue estes dados ao estudante</h3><p>Nome: <strong>' + esc(a.nome) + "</strong><br>Número: <strong>" + esc(a.numero) + "</strong><br>Senha provisória: <strong class=\"num\">" + esc(a.senha) + '</strong></p><p class="help">Esta senha só aparece agora e sai do ecrã quando procurar outro estudante. No primeiro acesso o estudante confirma o BI e escolhe uma senha só sua.</p>' + btn("Já entreguei", "limpar-senha") + "</div>" : "") +
        '<div class="fin-filtros"><label>Procurar estudante <input type="search" data-opst="busca" value="' + esc(st.busca) + '" placeholder="Nome ou número"></label></div>' +
        cartao("Entrada no portal", tabela(["Matrícula", "Nome", "BI na ficha", ""], l.map(function (e) { return [esc(e.matricula), esc(e.nome), e.bi ? badge("Sim", "ok") : badge("Falta", "err"), btn("Criar entrada", "acesso-criar", e.id, "btn-primary") + (P.direccao() ? " " + btn("Repor senha", "acesso-repor", e.id) : "")]; }), q.length < 2 ? "Escreva pelo menos duas letras do nome ou do número." : "Nenhum estudante encontrado."));
    }
  };

  // Passagem de módulo: usa as regras já aprovadas (actualização paga, sem atraso, estágio concluído, positivas).
  function avaliarModulo(e) {
    var m = String(e.modulo || "1"), notas = D.registos("nota").filter(function (n) { return n.estudanteId === e.id && String(n.modulo) === m; }).map(function (n) { return R.notaDisciplina(n); });
    var nDisc = D.registos("disciplina").filter(function (d) { return d.curso === e.curso && String(d.modulo) === m; }).length, s = D.situacao(e), desde = e.moduloDesde || "";
    var actual = D.pagamentosDeEstudante(e.id).some(function (p) { return !p.anulado && p.confirmado !== false && String(p.data).slice(0, 10) >= desde && /actualizacao|atualizacao/.test(norm(p.emolumento + " " + (p.itens || []).map(function (i) { return i.emolumento; }).join(" "))); });
    var est = D.registos("colocacao").some(function (c) { return c.estudanteId === e.id && /conclu/.test(norm(c.estado)) && String(c.dataFim || c.fim || c.dataInicio || "") >= desde; });
    var r = R.podePassarModulo({ actualizacaoPaga: m === "3" || actual, mensalidadesEmAtraso: s.plano.emAtraso, estagioConcluido: est, notas: notas });
    if (nDisc > notas.length && notas.length) { r.motivos.push((nDisc - notas.length) + " disciplina(s) do módulo sem notas"); r.pode = false; }
    r.fim = m === "3"; r.seguinte = String(Number(m) + 1); return r;
  }
  D.passarModulo = function (id) {
    var e = D.estudanteById(id); if (!e || !P.e("admin", "directora", "secretaria") || !P.daMinhaUnidade(e.unidade)) throw new Error("Estudante não encontrado na sua unidade.");
    var r = avaliarModulo(e); if (!r.pode) throw new Error(r.motivos.join("; "));
    var de = String(e.modulo || "1");
    e.historicoModulos = (e.historicoModulos || []).concat([{ de: de, para: r.fim ? "concluído" : r.seguinte, em: hoje(), por: P.nome() }]);
    if (r.fim) e.estado = "concluído"; else { e.modulo = r.seguinte; e.moduloDesde = hoje(); }
    return D.saveEstudante(e);
  };

  /* ---- Ligação do ecrã ---- */
  V.operacao = function () {
    var ts = tabs(); if (!ts.some(function (t) { return t[0] === st.tab; })) st.tab = ts.length ? ts[0][0] : "";
    return C.pageHead("Operação", "Alertas, resumo semanal, listas, disciplinas, professores, módulos, transferências e portal") +
      '<div id="opRoot"><div class="tabs">' + ts.map(function (t) { return '<div class="tab' + (t[0] === st.tab ? " active" : "") + '" role="button" tabindex="0" data-op-tab="' + t[0] + '">' + esc(t[1]) + "</div>"; }).join("") + '</div><div id="opBody">' + (ts.length ? "" : C.empty("", "Sem acesso.")) + "</div></div>";
  };
  var _pedido = 0;
  function corpo() {
    var n = ++_pedido, al = document.getElementById("opBody"); if (!al || !st.tab) return Promise.resolve();
    return tentar(ABA[st.tab]).catch(erroBase).then(function (h) { var b = document.getElementById("opBody"); if (b && n === _pedido) b.innerHTML = h; });
  }
  V.opRefresh = function () {
    var root = document.getElementById("opRoot"); if (!root) return Promise.resolve();
    Array.prototype.forEach.call(root.querySelectorAll("[data-op-tab]"), function (t) { t.classList.toggle("active", t.getAttribute("data-op-tab") === st.tab); });
    return corpo();
  };
  function pedirTransf() {
    formulario("Pedir transferência", [{ k: "est", label: "Estudante", req: true, full: true, ops: function () { return meusEstudantes().map(function (e) { return [e.id, e.nome + " · " + e.matricula + " · " + e.unidade]; }); } }, { k: "destino", label: "Unidade de destino", req: true, ops: unidades }, { k: "motivo", label: "Motivo", type: "textarea", req: true, full: true }], {},
      function (o) { return A.pedirTransferencia(o.est, o.destino, o.motivo); });
  }
  function falha(e) { C.toast(e.message, "err"); }
  function onClick(ev) {
    var t = ev.target.closest("[data-op-tab]"); if (t) { st.tab = t.getAttribute("data-op-tab"); V.opRefresh(); return; }
    var b = ev.target.closest("[data-op]"); if (!b) return;
    var a = b.getAttribute("data-op"), id = b.getAttribute("data-id");
    if (a.indexOf("editar:") === 0) editar(a.slice(7), id);
    else if (a.indexOf("exp:") === 0) {
      try {
        var tipo = a.slice(4), doc;
        if (id === "lista") doc = docDe(LISTAS[st.lista][2]()); else { var s = id.slice(7); doc = O.docResumo(st._res.filter(function (r) { return r.semana === s; })[0].dados, org().nome, emitido()); }
        descarregar(tipo, doc);
      } catch (e) { falha(e); }
    }
    else if (a === "ir") window.App.navigate(id);
    else if (a === "criar-resumo") { b.disabled = true; criarResumo().then(function (ok) { C.toast(ok ? "Resumo criado." : "O resumo da semana passada já existe.", "ok"); V.opRefresh(); }, function (e) { b.disabled = false; falha(e); }); }
    else if (a === "activo") { var p = D.registoById(id); p.activo = p.activo === false; D.saveRegisto(p); V.opRefresh(); }
    else if (a === "remover") C.confirm((D.registoById(id) || {}).tipo === "calendario" ? "Remover esta data do calendário?" : "Remover esta aula do horário?", function () { D.deleteRegisto(id); V.opRefresh(); });
    else if (a === "passar") C.confirm("Confirmar a passagem deste estudante? Fica registada com o seu nome e a data.", function () { try { D.passarModulo(id); C.toast("Passagem registada.", "ok"); } catch (e) { falha(e); } V.opRefresh(); });
    else if (a === "pedir-transf") pedirTransf();
    else if (a === "aceitar") C.confirm("Aceitar o estudante nesta unidade?", function () { A.decidirTransferencia(Number(id), true, "").then(function () { C.toast("Transferência aceite.", "ok"); V.opRefresh(); }, falha); });
    else if (a === "recusar") formulario("Recusar transferência", [{ k: "nota", label: "Motivo da recusa", type: "textarea", req: true, full: true }], {}, function (o) { return A.decidirTransferencia(Number(id), false, o.nota); });
    else if (a === "limpar-senha") { st.acesso = null; V.opRefresh(); }
    else if (a === "acesso-criar" || a === "acesso-repor") {
      var ir = function () { b.disabled = true; A.acesso(a.slice(7), id).then(function (r) { st.acesso = { numero: r.numero, senha: r.senha, nome: (D.estudanteById(id) || {}).nome || "" }; V.opRefresh(); }, function (e) { b.disabled = false; falha(e); }); };
      if (a === "acesso-repor") C.confirm("Repor a senha? A actual deixa de funcionar.", ir); else ir();
    }
  }
  function onChange(ev) { var k = ev.target.getAttribute && ev.target.getAttribute("data-opst"); if (!k) return; st[k] = ev.target.value; if (k === "busca") st.acesso = null; V.opRefresh(); }
  V.afterOperacao = function () {
    var root = document.getElementById("opRoot"); if (!root) return;
    if (!root._ligado) {
      root._ligado = true; root.addEventListener("click", onClick); root.addEventListener("change", onChange);
      root.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.hasAttribute("data-op-tab")) e.target.click(); });
    }
    return corpo();
  };

  // À entrada da equipa: cria o resumo da semana passada (Direcção) e mostra no menu o que está por tratar.
  V.opArranque = function () {
    if (!P.podeRota("operacao")) return Promise.resolve();
    return (P.direccao() ? criarResumo().catch(function () {}) : Promise.resolve()).then(lerTransf).then(marcarMenu);
  };
})(window);
