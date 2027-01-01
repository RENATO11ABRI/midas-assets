"use strict";
const test = require("node:test"), assert = require("node:assert");
const X = require("../js/exportar.js");
const doc = { titulo: "Devedores & multas", subtitulo: "Janeiro", org: "Grupo Midas Angola", emitido: "Hoje", seccoes: [{ titulo: "Lista", cab: ["Nome", "Valor (Kz)"], num: [1], total: true,
  linhas: [["Conceição <João>", 12500], ["=SOMA(A1)", 2000]].concat(Array.from({ length: 90 }, (_, i) => ["Estudante " + i, i])).concat([["Total", 18505]]) }] };
test("gera PDF, Word e Excel com as assinaturas certas", () => {
  for (const t of ["pdf", "docx", "xlsx"]) { const b = Buffer.from(X.gerar(t, doc)); assert.ok(b.length > 1000, t); assert.equal(b.slice(0, t === "pdf" ? 5 : 2).toString("latin1"), t === "pdf" ? "%PDF-" : "PK"); assert.ok(X.MIME[t]); }
});
test("tabela vazia não parte a exportação", () => { for (const t of ["pdf", "docx", "xlsx"]) assert.ok(X.gerar(t, { titulo: "Vazio", seccoes: [{ cab: ["A"], linhas: [] }] }).length > 500); });
