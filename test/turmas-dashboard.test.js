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
test("os gráficos e as listas não cortam valores sem o dizer (N-78)", function () {
  const path = require("node:path"), ctx = { window: {}, document: {}, localStorage: {} };
  ctx.window.window = ctx.window; require("node:vm").runInNewContext(fs.readFileSync(path.join(__dirname, "../js/utils.js"), "utf8"), ctx);
  const U = ctx.window.U, soma = (l) => l.reduce((s, x) => s + x.value, 0);
  for (const n of [0, 7, 8, 9, 31]) {
    const l = Array.from({ length: n }, (_, i) => ({ label: "C" + i, value: (i * 37) % 11 + 1 })), r = U.maiores(l, 8, "Outros cursos");
    assert.equal(r.length, Math.min(n, 8)); assert.equal(soma(r), soma(l));
    assert.equal(r.some((x) => /^Outros cursos/.test(x.label)), n > 8);
  }
  assert.equal(U.maiores(Array.from({ length: 31 }, (_, i) => ({ label: "C" + i, value: 1 })), 8, "Outros cursos")[7].label, "Outros cursos (24)");
  assert.equal(U.avisoCorte(40, 40), ""); assert.match(U.avisoCorte(40, 41), /40 de 41/);
  const src = fs.readFileSync(path.join(__dirname, "../js/views.js"), "utf8");
  assert.ok(/chartCurso = U\.maiores\(/.test(src)); assert.ok(!/by\[b\] - by\[a\]; \}\)\.slice/.test(src));
});
