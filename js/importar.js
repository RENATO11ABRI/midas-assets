/* ==========================================================================
   importar.js — Importador de Excel (regras puras, sem ecrã).
   Lê texto colado do Excel, CSV ou folhas .xlsx já convertidas em linhas;
   reconhece as colunas pelo nome, valida, aponta repetidos e erros,
   e devolve só as linhas seguras para importar. Cada importação é um lote
   que se pode reverter.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MidasImportar = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function norm(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function numero(v) {
    if (typeof v === "number") return v;
    var s = String(v == null ? "" : v).replace(/kz|akz|aoa/ig, "").replace(/\s/g, "");
    if (!s) return NaN;
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");       // 12.500,00
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");           // 12.500
    else s = s.replace(/,/g, "");
    return Number(s);
  }
  function data(v) {
    if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
    var s = String(v == null ? "" : v).trim(), m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return valida(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/))) return valida(+m[3], +m[2], +m[1]);
    if (/^\d{5}$/.test(s)) { var d = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000); return d.toISOString().slice(0, 10); } // n.º de série do Excel
    return "";
  }
  function valida(a, m, d) {
    var x = new Date(Date.UTC(a, m - 1, d));
    return (x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === d) ? x.toISOString().slice(0, 10) : "";
  }
  function telefone(v) { var s = String(v == null ? "" : v).replace(/\D/g, ""); if (s.length === 12 && s.indexOf("244") === 0) s = s.slice(3); return s; }

  var C = function (k, rot, sin, o) { return Object.assign({ k: k, rot: rot, sin: [rot].concat(sin || []).map(norm) }, o || {}); };
  var CATEGORIAS = {
    estudantes: { rotulo: "Estudantes e matrículas", campos: [
      C("matricula", "N.º de estudante", ["matricula", "numero de estudante", "n estudante", "numero", "n"]),
      C("nome", "Nome completo", ["nome", "estudante", "aluno", "formando"], { req: true }),
      C("bi", "N.º do BI", ["bi", "bilhete", "bilhete de identidade"]),
      C("contacto", "Telefone", ["contacto", "telemovel", "celular", "whatsapp", "numero de telefone"], { tipo: "telefone", req: true }),
      C("dataNascimento", "Data de nascimento", ["nascimento", "data nasc"], { tipo: "data" }),
      C("curso", "Curso", [], { req: true }), C("unidade", "Unidade", ["polo", "local", "centro"], { req: true }),
      C("periodo", "Horário", ["periodo", "turno"]), C("turma", "Turma", []), C("modulo", "Módulo", []),
      C("dataMatricula", "Data de matrícula", ["data de inscricao", "inscricao", "matriculado em"], { tipo: "data" }),
      C("inicioAulas", "Início das aulas", ["inicio", "data de inicio"], { tipo: "data" })],
      exemplo: ["MIDAS-2026-000123", "Nome Apelido Exemplo", "000000000LA000", "900000000", "15/03/2004", "Curso Médio de Enfermagem", "Zango 2", "Manhã I (08h–10h)", "Enfermagem · Manhã I · Zango 2", "1", "05/10/2026", "06/10/2026"] },
    pagamentos: { rotulo: "Pagamentos já recebidos", campos: [
      C("recibo", "N.º do recibo", ["recibo", "numero do recibo", "documento"]),
      C("matricula", "N.º de estudante", ["matricula", "numero de estudante", "n estudante"], { req: true }),
      C("data", "Data", ["data do pagamento", "pago em"], { tipo: "data", req: true }),
      C("emolumento", "Emolumento", ["tipo", "descricao", "tipo de pagamento", "rubrica"], { req: true }),
      C("mesReferencia", "Mês de referência", ["mes", "referente a"]),
      C("valor", "Valor (Kz)", ["valor", "montante", "valor pago", "quantia"], { tipo: "numero", req: true }),
      C("forma", "Forma de pagamento", ["forma", "meio de pagamento", "meio"], { req: true }),
      C("referencia", "N.º do comprovativo", ["comprovativo", "referencia", "talao"])],
      exemplo: ["REC-2026-000045", "MIDAS-2026-000123", "05/11/2026", "Mensalidade", "2026-11", "12.500,00", "Depósito", "DEP-000111"] },
    notas: { rotulo: "Notas", campos: [
      C("matricula", "N.º de estudante", ["matricula", "numero de estudante"], { req: true }), C("disciplina", "Disciplina", ["cadeira", "modulo formativo"], { req: true }),
      C("modulo", "Módulo", [], { req: true }), C("p1", "1.ª prova", ["p1", "prova 1", "1 prova"], { tipo: "nota" }), C("p2", "2.ª prova", ["p2", "prova 2", "2 prova"], { tipo: "nota" }),
      C("exame", "Exame", [], { tipo: "nota" }), C("recurso", "Recurso", [], { tipo: "nota" })],
      exemplo: ["MIDAS-2026-000123", "Anatomia", "1", "12", "13", "14", ""] },
    faltas: { rotulo: "Faltas e presenças", campos: [
      C("matricula", "N.º de estudante", ["matricula", "numero de estudante"], { req: true }), C("data", "Data", [], { tipo: "data", req: true }),
      C("contexto", "Aula ou estágio", ["contexto", "onde"], { req: true, opcoes: ["aula", "estagio"] }),
      C("estado", "Situação", ["estado", "presenca"], { req: true, opcoes: ["presente", "falta", "falta justificada"] })],
      exemplo: ["MIDAS-2026-000123", "12/11/2026", "Aula", "Falta"] },
    matriculas: { rotulo: "Matrículas (actualizar estudantes existentes)", campos: [
      C("matricula", "N.º de estudante", ["matricula", "numero de estudante"], { req: true }), C("curso", "Curso", []), C("unidade", "Unidade", ["polo", "local", "centro"]),
      C("periodo", "Horário", ["periodo", "turno"]), C("turma", "Turma", []), C("modulo", "Módulo", []),
      C("inicioAulas", "Início das aulas", ["inicio", "data de inicio"], { tipo: "data" }),
      C("estado", "Estado da matrícula", ["estado", "situacao"], { opcoes: ["ativo", "trancado", "desistente", "concluido"] })],
      exemplo: ["EXEMPLO-000001", "Curso Médio de Enfermagem", "Zango 2", "Manhã I (08h–10h)", "Enfermagem · Manhã I · Zango 2", "2", "06/10/2026", "Ativo"] },
    turmas: { rotulo: "Turmas", campos: [
      C("nome", "Nome da turma", ["turma", "nome"], { req: true }), C("curso", "Curso", [], { req: true }), C("unidade", "Unidade", ["polo", "local", "centro"], { req: true }),
      C("periodo", "Horário", ["periodo", "turno"]), C("modulo", "Módulo", []), C("inicioAulas", "Início das aulas", ["inicio", "data de inicio"], { tipo: "data", req: true }),
      C("professor", "Professor", ["professores", "formador"])],
      exemplo: ["EXEMPLO · Enfermagem · Manhã I · Zango 2", "Curso Médio de Enfermagem", "Zango 2", "Manhã I (08h–10h)", "1", "06/10/2026", "Nome do professor"] },
    dividas: { rotulo: "Dívidas anteriores (saldo inicial)", campos: [
      C("matricula", "N.º de estudante", ["matricula", "numero de estudante"], { req: true }), C("descricao", "Descrição", ["referente a", "motivo"], { req: true }),
      C("valor", "Valor em dívida (Kz)", ["valor", "divida", "montante", "saldo"], { tipo: "numero", req: true }), C("data", "Data de referência", ["data"], { tipo: "data", req: true })],
      exemplo: ["EXEMPLO-000001", "Mensalidades de 2026 por pagar", "25.000,00", "31/12/2026"] },
    estagios: { rotulo: "Estágios (colocações)", campos: [
      C("matricula", "N.º de estudante", ["matricula", "numero de estudante"], { req: true }),
      C("tipoEstagio", "Tipo de estágio", ["tipo", "estagio"], { req: true, opcoes: ["observacao", "preliminar", "curricular"] }),
      C("hospital", "Hospital", ["local de estagio", "unidade sanitaria", "instituicao"], { req: true }), C("dataInicio", "Data de início", ["inicio"], { tipo: "data", req: true }),
      C("estadoEstagio", "Situação do estágio", ["situacao", "estado"], { opcoes: ["em curso", "concluido", "suspenso"] })],
      exemplo: ["EXEMPLO-000001", "Observação", "Nome do hospital", "12/01/2027", "Em curso"] },
    professores: { rotulo: "Professores", campos: [
      C("nome", "Nome completo", ["nome", "professor", "formador"], { req: true }), C("unidade", "Unidade", ["polo", "local"]),
      C("contacto", "Telefone", ["contacto", "telemovel"], { tipo: "telefone", req: true }), C("disciplinas", "Disciplinas", ["cadeiras", "disciplina"], { req: true })],
      exemplo: ["Nome Apelido (EXEMPLO)", "Zango 2", "900000000", "Anatomia; Ética"] },
    funcionarios: { rotulo: "Funcionários", campos: [
      C("nome", "Nome completo", ["nome", "funcionario", "colaborador"], { req: true }), C("funcao", "Função", ["cargo", "funcao", "categoria"], { req: true }),
      C("unidade", "Unidade", ["polo", "local"]), C("contacto", "Telefone", ["contacto", "telemovel"], { tipo: "telefone", req: true })],
      exemplo: ["Nome Apelido (EXEMPLO)", "Secretaria", "Zango 2", "900000000"] }
  };
  // Exemplos dos modelos: todos levam a palavra EXEMPLO e nunca são importados.
  ["estudantes", "pagamentos", "notas", "faltas"].forEach(function (k) {
    CATEGORIAS[k].exemplo = CATEGORIAS[k].exemplo.map(function (v) { return String(v).replace(/MIDAS-2026-000123/, "EXEMPLO-000001").replace("Nome Apelido Exemplo", "Nome Apelido (EXEMPLO)"); });
  });

  // Procura a linha dos títulos (os modelos .xlsx têm um cabeçalho institucional por cima) e ignora as linhas de exemplo.
  function tabelaDe(cat, linhas) {
    linhas = (linhas || []).map(function (l) { return l.map(function (c) { return c == null ? "" : c; }); }).filter(function (l) { return l.some(function (c) { return String(c).trim() !== ""; }); });
    var iCab = 0, melhor = -1;
    for (var i = 0; i < Math.min(12, linhas.length); i++) {
      var r = reconhecer(cat, linhas[i].map(function (c) { return String(c).trim(); })), n = Object.keys(r.mapa).length;
      if (n > melhor) { melhor = n; iCab = i; }
    }
    var dados = linhas.slice(iCab + 1).filter(function (l) { return !l.some(function (c) { return /EXEMPLO/.test(String(c)); }); });
    return { cabecalho: (linhas[iCab] || []).map(function (c) { return String(c).trim(); }), linhas: dados };
  }

  /* ---- Ler texto (colado do Excel, CSV com ; ou ,) ------------------------- */
  function lerTexto(texto) {
    texto = String(texto || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    var primeira = texto.split("\n")[0] || "";
    var sep = primeira.indexOf("\t") >= 0 ? "\t" : ((primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ";" : ",");
    var linhas = [], cel = "", lin = [], aspas = false;
    for (var i = 0; i < texto.length; i++) {
      var ch = texto[i];
      if (aspas) { if (ch === '"') { if (texto[i + 1] === '"') { cel += '"'; i++; } else aspas = false; } else cel += ch; }
      else if (ch === '"') aspas = true;
      else if (ch === sep) { lin.push(cel); cel = ""; }
      else if (ch === "\n") { lin.push(cel); linhas.push(lin); lin = []; cel = ""; }
      else cel += ch;
    }
    if (cel !== "" || lin.length) { lin.push(cel); linhas.push(lin); }
    linhas = linhas.filter(function (l) { return l.some(function (c) { return String(c).trim() !== ""; }); });
    return { cabecalho: (linhas[0] || []).map(function (c) { return String(c).trim(); }), linhas: linhas.slice(1), todas: linhas };
  }

  /* ---- Reconhecer colunas --------------------------------------------------- */
  function reconhecer(cat, cabecalho) {
    var def = CATEGORIAS[cat]; if (!def) throw new Error("Categoria desconhecida.");
    var hs = cabecalho.map(norm), mapa = {}, usadas = {};
    def.campos.forEach(function (c) {           // 1.º correspondência exacta, depois aproximada
      var i = -1;
      hs.forEach(function (h, j) { if (i < 0 && !usadas[j] && c.sin.indexOf(h) >= 0) i = j; });
      if (i < 0) hs.forEach(function (h, j) { if (i < 0 && !usadas[j] && h && c.sin.some(function (s) { return s.length > 3 && (h.indexOf(s) >= 0 || s.indexOf(h) >= 0 && h.length > 3); })) i = j; });
      if (i >= 0) { mapa[c.k] = i; usadas[i] = 1; }
    });
    return { mapa: mapa, emFalta: def.campos.filter(function (c) { return c.req && mapa[c.k] == null; }).map(function (c) { return c.rot; }),
      ignoradas: cabecalho.filter(function (h, j) { return !usadas[j] && h; }) };
  }

  /* ---- Validar, apontar repetidos e inconsistências ------------------------- */
  // existentes: { estudantes, pagamentos, cursos, unidades, formas }
  function doc(v) { return String(v || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); }
  function preparar(cat, tabela, existentes) {
    var def = CATEGORIAS[cat], rec = reconhecer(cat, tabela.cabecalho), ex = existentes || {};
    var r = { categoria: cat, colunas: rec, validas: [], erros: [], duplicados: [], totais: { linhas: tabela.linhas.length, valor: 0 } };
    if (rec.emFalta.length) { r.erros.push({ n: 1, motivo: "Faltam colunas obrigatórias: " + rec.emFalta.join(", ") + "." }); return fechar(r); }
    var porMat = {}, porBI = {}, recibos = {}, refs = {}, cursos = {}, unidades = {}, formas = {};
    (ex.estudantes || []).forEach(function (e) { if (e.matricula) porMat[norm(e.matricula)] = e; if (e.bi) porBI[doc(e.bi)] = e; });
    (ex.pagamentos || []).forEach(function (p) { if (p.recibo) recibos[norm(p.recibo)] = 1; if (p.referencia) refs[norm(p.referencia)] = 1; });
    (ex.cursos || []).forEach(function (c) { cursos[norm(c.nome)] = c.nome; });
    (ex.unidades || []).forEach(function (u) { unidades[norm(u)] = u; });
    (ex.formas || []).forEach(function (f) { formas[norm(f)] = f; });
    var vistos = {};
    tabela.linhas.forEach(function (lin, idx) {
      var n = idx + 2, o = {}, erros = [];
      def.campos.forEach(function (c) {
        var bruto = rec.mapa[c.k] == null ? "" : String(lin[rec.mapa[c.k]] == null ? "" : lin[rec.mapa[c.k]]).trim();
        if (!bruto) { if (c.req) erros.push("falta " + c.rot); return; }
        if (c.tipo === "data") { o[c.k] = data(bruto); if (!o[c.k]) erros.push(c.rot + " inválida (" + bruto + ")"); }
        else if (c.tipo === "numero") { o[c.k] = numero(bruto); if (!(o[c.k] > 0)) erros.push(c.rot + " inválido (" + bruto + ")"); }
        else if (c.tipo === "nota") { o[c.k] = numero(String(bruto).replace(",", ".")); if (!(o[c.k] >= 0 && o[c.k] <= 20)) erros.push(c.rot + " fora de 0–20 (" + bruto + ")"); }
        else if (c.tipo === "telefone") { o[c.k] = telefone(bruto); if (o[c.k].length !== 9) erros.push(c.rot + " deve ter 9 algarismos (" + bruto + ")"); }
        else if (c.opcoes) { var v = norm(bruto); if (c.opcoes.indexOf(v) < 0) erros.push(c.rot + ": use " + c.opcoes.join(", ")); else o[c.k] = v; }
        else o[c.k] = bruto;
      });
      var dup = "";
      if (o.curso) { if (cursos[norm(o.curso)]) o.curso = cursos[norm(o.curso)]; else erros.push("o curso «" + o.curso + "» não existe no catálogo"); }
      if (o.unidade) { if (unidades[norm(o.unidade)]) o.unidade = unidades[norm(o.unidade)]; else erros.push("a unidade «" + o.unidade + "» não existe"); }
      if (o.unidade && ex.minhaUnidade && norm(o.unidade) !== norm(ex.minhaUnidade)) erros.push("a unidade «" + o.unidade + "» não é a sua (" + ex.minhaUnidade + ")");
      if (cat === "estudantes") {
        var ch = o.matricula ? "m" + norm(o.matricula) : (o.bi ? "b" + doc(o.bi) : "n" + norm(o.nome) + o.contacto);
        if (o.matricula && porMat[norm(o.matricula)]) dup = "já existe um estudante com o n.º " + o.matricula;
        else if (o.bi && porBI[doc(o.bi)]) dup = "já existe um estudante com este BI (" + porBI[doc(o.bi)].nome + ")";
        else if (o.bi && vistos["b" + doc(o.bi)]) dup = "BI repetido neste ficheiro (linha " + vistos["b" + doc(o.bi)] + ")";
        else if (vistos[ch]) dup = "repetido neste ficheiro (linha " + vistos[ch] + ")";
        vistos[ch] = vistos[ch] || n;
        if (o.bi) {
          if (!/^\d{9}[A-Z]{2}\d{3}$/.test(doc(o.bi))) erros.push("BI inválido (" + o.bi + "): são 9 algarismos, 2 letras e 3 algarismos");
          o.bi = doc(o.bi); vistos["b" + o.bi] = vistos["b" + o.bi] || n;
        }
      } else {
        if (o.matricula) { var e = porMat[norm(o.matricula)]; if (!e) erros.push("não existe estudante com o n.º " + o.matricula); else { o.estudanteId = e.id; o._est = e; } }
      }
      if (ex.hoje) ["data", "dataMatricula"].forEach(function (k) { if (o[k] && o[k] > ex.hoje && cat !== "turmas") erros.push("a data " + o[k] + " está no futuro"); });
      if (cat === "estagios" && o._est && o.estadoEstagio !== "concluido" && ex.avaliarEstagio) { var mot = ex.avaliarEstagio(o); if (mot) erros.push(mot); }
      if (cat === "pagamentos") {
        if (o.forma) { if (formas[norm(o.forma)]) o.forma = formas[norm(o.forma)]; else erros.push("forma de pagamento desconhecida (" + o.forma + ")"); }
        var cp = o.recibo ? "r" + norm(o.recibo) : [norm(o.matricula), o.data, o.valor, norm(o.emolumento), norm(o.mesReferencia)].join("|");
        if (o.recibo && recibos[norm(o.recibo)]) dup = "já existe o recibo " + o.recibo;
        else if (o.referencia && refs[norm(o.referencia)]) dup = "o comprovativo " + o.referencia + " já foi usado";
        else if (vistos[cp]) dup = "repetido neste ficheiro (linha " + vistos[cp] + ")";
        vistos[cp] = vistos[cp] || n;
      }
      if (cat === "turmas" && (ex.turmas || []).some(function (x) { return norm(x.nome) === norm(o.nome); })) dup = "já existe uma turma com este nome";
      if ((cat === "professores" || cat === "funcionarios") && (ex.pessoal || []).some(function (x) { return norm(x.nome) === norm(o.nome) && x.contacto === o.contacto; })) dup = "já existe esta pessoa";
      if (cat === "estagios" && (ex.colocacoes || []).some(function (x) { return x.estudanteId === o.estudanteId && norm(x.tipoEstagio) === o.tipoEstagio; })) dup = "este estudante já tem este estágio registado";
      if (["notas", "faltas", "matriculas", "turmas", "dividas", "estagios", "professores", "funcionarios"].indexOf(cat) >= 0 && !dup) {
        var cn = cat === "notas" ? [norm(o.matricula), norm(o.disciplina), norm(o.modulo)].join("|") : cat === "faltas" ? [norm(o.matricula), o.data, o.contexto].join("|")
          : cat === "matriculas" ? norm(o.matricula) : cat === "turmas" ? norm(o.nome) : cat === "dividas" ? [norm(o.matricula), norm(o.descricao)].join("|")
          : cat === "estagios" ? [norm(o.matricula), o.tipoEstagio].join("|") : [norm(o.nome), o.contacto].join("|");
        if (vistos[cn]) dup = "repetido neste ficheiro (linha " + vistos[cn] + ")";
        vistos[cn] = vistos[cn] || n;
      }
      if (erros.length) r.erros.push({ n: n, motivo: erros.join("; ") + ".", linha: lin });
      else if (dup) r.duplicados.push({ n: n, motivo: dup + ".", linha: lin });
      else { r.validas.push({ n: n, obj: o }); if (cat === "pagamentos" || cat === "dividas") r.totais.valor += o.valor; }
    });
    return fechar(r);
  }
  function fechar(r) {
    r.totais.validas = r.validas.length; r.totais.erros = r.erros.length; r.totais.duplicados = r.duplicados.length;
    // Conferência: o valor total das linhas válidas de pagamentos tem de ser a soma das linhas, ao kwanza.
    r.totais.confere = r.validas.reduce(function (s, v) { return s + (v.obj.valor || 0); }, 0) === r.totais.valor;
    return r;
  }

  function celula(v) { v = String(v == null ? "" : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function modelo(cat) {
    var def = CATEGORIAS[cat];
    return "\uFEFF" + def.campos.map(function (c) { return celula(c.rot); }).join(";") + "\n" + def.exemplo.map(celula).join(";") + "\n";
  }
  function relatorioErros(r) {
    var l = [["Linha", "Situação", "Motivo"].join(";")];
    r.erros.forEach(function (e) { l.push([e.n, "Erro", celula(e.motivo)].join(";")); });
    r.duplicados.forEach(function (e) { l.push([e.n, "Repetido", celula(e.motivo)].join(";")); });
    return "\uFEFF" + l.join("\n") + "\n";
  }

  return { CATEGORIAS: CATEGORIAS, tabelaDe: tabelaDe, lerTexto: lerTexto, reconhecer: reconhecer, preparar: preparar, modelo: modelo, relatorioErros: relatorioErros, numero: numero, data: data, telefone: telefone };
});
