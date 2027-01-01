/* O painel conta turmas com estudantes, não cursos. Corre com: node --test */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
test("o indicador «Turmas abertas» usa as turmas com estudantes", function () {
  const src = fs.readFileSync(require("node:path").join(__dirname, "../js/views.js"), "utf8");
  assert.ok(/var turmasAbertas = D\.turmas\(\)\.filter\(function \(tm\) \{ return tm\.total > 0; \}\)\.length;/.test(src));
  assert.ok(!/turmas\[c\.nome \+ "\|" \+ c\.periodo/.test(src));
});
test("os gráficos de receita do painel só usam pagamentos confirmados (REC-03)", function () {
  const src = fs.readFileSync(require("node:path").join(__dirname, "../js/views.js"), "utf8");
  assert.ok(!/agg\(db\.pagamentos/.test(src));
  assert.equal((src.match(/agg\(confirmados,/g) || []).length, 3);
});
test("os ecrãs não usam cores sem definição em modo noite", function () {
  const dir = require("node:path").join(__dirname, "../css/"), css = ["styles.css", "midas-ds.css", "midas-os.css"].map((f) => fs.readFileSync(dir + f, "utf8")).join("\n");
  const def = new Set((css.match(/--[\w-]+(?=\s*:)/g) || []));
  const falta = [...new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))].filter((v) => !def.has(v));
  assert.deepEqual(falta, []);
});
