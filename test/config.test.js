const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const codigo = fs.readFileSync(path.join(__dirname, "..", "js", "config.js"), "utf8");
function abrir(host, search, guardado) {
  const g = guardado || {}, w = { location: { hostname: host, search: search || "" }, sessionStorage: { getItem: (k) => (k in g ? g[k] : null), setItem: (k, v) => { g[k] = v; } } };
  vm.runInNewContext(codigo, { window: w }); return { c: w.MIDAS_CONFIG, g };
}
test("o site oficial liga sempre à base oficial, mesmo com ?demo", () => {
  for (const s of ["", "?demo", "?demo=1"]) { const c = abrir("midas26.com", s, { midas_modo_demo: "1" }).c; assert.match(c.supabaseUrl, /cfwntrkztoeiugbtcesh/); assert.equal(c.demo, false); assert.equal(c.ambiente, "production"); }
});
test("as pré-visualizações nunca ligam à base oficial", () => {
  const a = abrir("x.vercel.app"); assert.equal(a.c.ambiente, "staging"); assert.doesNotMatch(a.c.supabaseUrl, /cfwntrkztoeiugbtcesh/);
  const d = abrir("x.vercel.app", "?demo"); assert.equal(d.c.demo, true); assert.equal(d.c.supabaseUrl, ""); assert.equal(d.c.supabaseAnonKey, "");
  assert.equal(abrir("x.vercel.app", "", d.g).c.demo, true);
  assert.equal(abrir("x.vercel.app", "?demo=nao", d.g).c.ambiente, "staging");
  assert.equal(abrir("x.vercel.app", "?demonio=1").c.demo, false);
});
