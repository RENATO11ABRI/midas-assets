// N-83: relógio do computador errado e excesso de pedidos não podem acabar com a sessão (js/supabase-data.js).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/supabase-data.js"), "utf8");
const bloco = src.slice(src.indexOf("  var MINUTOS_RELOGIO"), src.indexOf("  var sb = window.supabase.createClient"));
function montar(resposta, user) {
  const avisos = [], idas = [];
  const win = { fetch: async (u) => { idas.push(u); return resposta; } };
  const f = new Function("window", "cfg", "_user", "avisos", bloco + "; avisarRelogio = function (m) { avisos.push(m); }; return { pedirRede, desvioRelogio };")(win, { supabaseAnonKey: "publica" }, user, avisos);
  return Object.assign(f, { avisos, idas });
}
const token = (iat) => "x." + Buffer.from(JSON.stringify({ iat })).toString("base64url") + ".y";
const agora = () => Math.floor(Date.now() / 1000), T = "https://b/auth/v1/token?grant_type=";

test("o fim da sessão conta-se pelo relógio do computador e o desvio é medido", async () => {
  const serv = agora() - 3 * 3600;   // computador 3 horas adiantado
  const m = montar(new Response(JSON.stringify({ access_token: token(serv), expires_in: 3600, expires_at: serv + 3600 }), { status: 200 }), null);
  const j = await (await m.pedirRede(T + "password")).json();
  assert.ok(Math.abs(j.expires_at - agora() - 3600) <= 2); assert.deepEqual(m.avisos, [180]);
});
test("excesso de pedidos na renovação é para repetir; renovação recusada continua a acabar a sessão", async () => {
  assert.equal((await montar(new Response("{}", { status: 429 }), {}).pedirRede(T + "refresh_token")).status, 503);
  assert.equal((await montar(new Response("{}", { status: 400 }), {}).pedirRede(T + "refresh_token")).status, 400);
  assert.equal((await montar(new Response("{}", { status: 429 }), null).pedirRede(T + "password")).status, 429);
});
test("com alguém dentro, nenhum pedido segue com a chave pública", async () => {
  const h = { headers: new Headers({ Authorization: "Bearer publica" }) }, R = "https://b/rest/v1/pagamentos";
  const m = montar(new Response("[]"), { id: "1" });
  await assert.rejects(m.pedirRede(R, h), TypeError); assert.equal(m.idas.length, 0);
  await m.pedirRede(R, { headers: new Headers({ Authorization: "Bearer da-pessoa" }) }); assert.equal(m.idas.length, 1);
  await montar(new Response("[]"), null).pedirRede(R, h);
});
