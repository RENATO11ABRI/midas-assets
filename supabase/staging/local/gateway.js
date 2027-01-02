// Porta de entrada da base de testes LOCAL: serve a aplicação e encaminha /auth, /rest, /storage e
// /functions para os componentes do Supabase. Só escuta em 127.0.0.1.
// Com TESTES_URL e TESTES_CHAVE só serve a aplicação, ligada à base de testes na internet (midas-staging).
const http = require("http"), fs = require("fs"), path = require("path"), cp = require("child_process");
const RAIZ = path.resolve(__dirname, "../../.."), E = process.env, PORTA = Number(E.PORTA || 8790);
const DIR = E.MIDAS_TESTES_DIR || "/tmp/midas-testes", BASE = "http://localhost:" + PORTA;
const DEST = { auth: [E.AUTH_IP, 9999], rest: [E.REST_IP, 3000], storage: [E.STO_IP, 5000] };
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
// Funções do servidor: cada uma corre no Deno, tal como no Supabase.
const FN = {}; let porta = 8800;
if (!E.TESTES_URL && fs.existsSync(DIR + "/node_modules/.bin/deno")) for (const n of ["admin-users", "staging-contas", "midas-acesso", "resumo-semanal", "lead-submit"]) {
  const f = path.join(RAIZ, "supabase/functions", n, "index.ts"); if (!fs.existsSync(f)) continue;
  FN[n] = ++porta;
  const arranque = path.join(DIR, n + ".ts");
  fs.writeFileSync(arranque, `const s = Deno.serve; (Deno as any).serve = (h: any) => s({ port: ${porta}, hostname: "127.0.0.1" }, h); await import("${"file://" + f}");`);
  const p = cp.spawn(DIR + "/node_modules/.bin/deno", ["run", "-A", "--no-lock", "--import-map", path.join(DIR, "mapa.json"), arranque], { stdio: "inherit",
    env: { ...E, SUPABASE_URL: BASE, SUPABASE_ANON_KEY: E.ANON, SUPABASE_SERVICE_ROLE_KEY: E.SERVICE, MIDAS_AMBIENTE: "staging", STAGING_CHAVE: E.CHAVE, NO_PROXY: "localhost,127.0.0.1" } });
  process.on("exit", () => p.kill());
}
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => process.exit(0));
function encaminha(req, res, host, port, url) {
  const p = http.request({ host, port, path: url, method: req.method, headers: req.headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  p.on("error", e => { res.writeHead(502); res.end(String(e.message)); }); req.pipe(p);
}
http.createServer((req, res) => {
  const m = req.url.match(/^\/(auth|rest|storage)\/v1(\/.*)?$/), f = req.url.match(/^\/functions\/v1\/([\w-]+)/);
  if (m) return encaminha(req, res, DEST[m[1]][0], DEST[m[1]][1], m[2] || "/");
  if (f) return FN[f[1]] ? encaminha(req, res, "127.0.0.1", FN[f[1]], "/") : (res.writeHead(404), res.end("{}"));
  let u = decodeURIComponent(req.url.split("?")[0]); if (u.endsWith("/")) u += "index.html";
  if (u === "/_supabase.js") { res.writeHead(200, { "Content-Type": TIPOS[".js"] }); return fs.createReadStream(DIR + "/node_modules/@supabase/supabase-js/dist/umd/supabase.js").pipe(res); }
  const ficheiro = path.join(RAIZ, u);
  if (!ficheiro.startsWith(RAIZ + path.sep) || /\/\.|\/supabase\//.test(u) || !fs.existsSync(ficheiro) || fs.statSync(ficheiro).isDirectory()) { res.writeHead(404); return res.end("404"); }
  let c = fs.readFileSync(ficheiro);
  if (u.endsWith(".html")) c = String(c).replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/g, "/_supabase.js");
  if (u === "/js/config.js") { const antes = String(c); c = antes.replace(/var TESTES = \{[^}]*\}/, `var TESTES = { url: "${E.TESTES_URL || BASE}", chave: "${E.TESTES_CHAVE || E.ANON}" }`); if (!/var TESTES = \{[^}]*\}/.test(antes)) { res.writeHead(500); return res.end("config.js sem TESTES: recuso servir, para não ligar os testes a outra base"); } }
  if (u === "/sw.js") c = "self.addEventListener('install',()=>self.skipWaiting())";
  res.writeHead(200, { "Content-Type": TIPOS[path.extname(u)] || "application/octet-stream", "Cache-Control": "no-store" }); res.end(c);
}).listen(PORTA, "127.0.0.1");
