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
