// Migração 010 com muitos documentos no mesmo envio (reposição e importação) e com reenvios, na base de testes LOCAL.
// Uso: node supabase/staging/local/testes-numeracao-volume.mjs   (depois de arrancar.sh e testes-base.mjs)
import fs from "node:fs";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = "http://localhost:8790", N = 5000;
const E = Object.fromEntries(fs.readFileSync(DIR + "/env", "utf8").trim().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const contas = Object.fromEntries(JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas.map((c) => [c.login, c])), x = Date.now().toString(36), res = [];
const passo = async (id, nome, f) => { let c, o; try { o = await f(); c = o === true; } catch (e) { o = e.message; c = false; } res.push(c); console.log(c ? "passa" : "FALHA", id, nome, c ? "" : "→ " + JSON.stringify(o)?.slice(0, 400)); };
const http = async (m, u, t, c, pref = "return=representation") => { const r = await fetch(B + u, { method: m, headers: { apikey: E.ANON, Authorization: "Bearer " + (t || E.ANON), "Content-Type": "application/json", Prefer: pref }, body: c && JSON.stringify(c) }); const q = await r.text(); let d = q; try { d = JSON.parse(q); } catch { /* texto */ } return { s: r.status, d }; };
const entrar = async (l) => (await http("POST", "/auth/v1/token?grant_type=password", null, { email: l + "@midas.local", password: contas[l].senha })).d.access_token;
const [Z, V] = await Promise.all([entrar("sec-zango"), entrar("sec-viana")]), ano = new Intl.DateTimeFormat("en", { timeZone: "Africa/Luanda", year: "numeric" }).format(new Date());
const pag = (id, est, un) => ({ id, dados: { id, estudanteId: est, estudanteNome: "TESTE", valorPago: 100, emolumento: "Outros", unidade: un, data: new Date().toISOString(), formaPagamento: "Depósito", confirmado: false } });
const z = (id) => pag(id, "est_teste-2027-000001", "Zango 2"), v = (id) => pag(id, "est_teste-2027-000003", "Viana");
const conta = async () => (await http("GET", `/rest/v1/numeracao?select=valor&serie=eq.TAL&ano=eq.${ano}`, E.SERVICE)).d[0]?.valor || 0;
const numeros = (r) => r.d.map((l) => Number((l.dados.talao || "").split("-")[2])).sort((a, b) => a - b), seguidos = (l, a) => l.every((n, i) => n === a + i + 1);

await passo("VOL-01", `${N} pagamentos em envios de 500, com Viana a registar 20 ao mesmo tempo: nenhum repetido, nenhum buraco`, async () => {
  const a = await conta(), lotes = Array.from({ length: N / 500 }, (_, i) => Array.from({ length: 500 }, (_, k) => z(`v${x}-${i}-${k}`)));
  const r = await Promise.all([...lotes.map((l) => http("POST", "/rest/v1/pagamentos?select=dados", Z, l)), ...Array.from({ length: 20 }, (_, k) => http("POST", "/rest/v1/pagamentos?select=dados", V, v(`w${x}-${k}`)))]);
  const mau = r.find((q) => q.s !== 201); if (mau) return mau; const l = r.flatMap(numeros).sort((p, q) => p - q); return (l.length === N + 20 && seguidos(l, a) && (await conta()) === a + N + 20) || [a, l.length, l[0], l.at(-1)];
});
await passo("VOL-02", `${N} pagamentos num só envio: a base aguenta e numera todos`, async () => {
  const a = await conta(), r = await http("POST", "/rest/v1/pagamentos?select=dados", Z, Array.from({ length: N }, (_, k) => z(`u${x}-${k}`)), "return=minimal"); return (r.s === 201 && (await conta()) === a + N) || [r.s, r.d, a, await conta()];
});
await passo("VOL-03", "O mesmo pagamento enviado 30 vezes ao mesmo tempo fica uma só vez e gasta um só número", async () => {
  const a = await conta(), r = await Promise.all(Array.from({ length: 30 }, () => http("POST", "/rest/v1/pagamentos?select=dados", Z, z("rep" + x)))); const l = await http("GET", `/rest/v1/pagamentos?select=dados&id=eq.rep${x}`, Z);
  return (r.filter((q) => q.s === 201).length === 1 && l.d.length === 1 && (await conta()) === a + 1) || [r.map((q) => q.s), l.d.length, a, await conta()];
});
console.log(res.length + " verificações, " + res.filter((c) => !c).length + " falham"); process.exit(res.every(Boolean) ? 0 : 1);
