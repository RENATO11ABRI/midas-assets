"use strict";
const test = require("node:test"), assert = require("node:assert");
const X = require("../js/exportar.js");
const doc = { titulo: "Devedores & multas", subtitulo: "Janeiro", org: "Grupo Midas Angola", emitido: "Hoje", seccoes: [{ titulo: "Lista", cab: ["Nome", "Valor (Kz)"], num: [1], total: true,
  linhas: [["Conceição <João>", 12500], ["=SOMA(A1)", 2000]].concat(Array.from({ length: 90 }, (_, i) => ["Estudante " + i, i])).concat([["Total", 18505]]) }] };
test("gera PDF, Word e Excel com as assinaturas certas", () => {
  for (const t of ["pdf", "docx", "xlsx"]) { const b = Buffer.from(X.gerar(t, doc)); assert.ok(b.length > 1000, t); assert.equal(b.slice(0, t === "pdf" ? 5 : 2).toString("latin1"), t === "pdf" ? "%PDF-" : "PK"); assert.ok(X.MIME[t]); }
});
test("tabela vazia não parte a exportação", () => { for (const t of ["pdf", "docx", "xlsx"]) assert.ok(X.gerar(t, { titulo: "Vazio", seccoes: [{ cab: ["A"], linhas: [] }] }).length > 500); });
test("uma contagem nunca sai com ar de dinheiro", () => {
  const d = { titulo: "Receitas", seccoes: [{ cab: ["Mês", "N.º", "Total (Kz)"], num: [1, 2], int: [1], total: true, linhas: [["Dezembro", 46, 575000], ["TOTAL", 46, 575000]] }] };
  const t = (x) => Buffer.from(X.gerar(x, d)).toString("utf8");
  assert.ok(!t("docx").includes("46,00") && t("docx").includes("575.000,00"));
  assert.ok(!t("pdf").includes("(46,00)"));
  assert.ok(/<c r="B\d+" s="0"><v>46<\/v>/.test(t("xlsx")));
});
