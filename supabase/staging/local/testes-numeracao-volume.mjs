// Migração 010 com muitos documentos no mesmo envio (reposição e importação) e com reenvios, na base de testes LOCAL.
// Uso: node supabase/staging/local/testes-numeracao-volume.mjs   (depois de arrancar.sh e testes-base.mjs e testes-numeracao.mjs)
import fs from "node:fs";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = "http://localhost:8790", N = 5000;
const E = Object.fromEntries(fs.readFileSync(DIR + "/env", "utf8").trim().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const contas = Object.fromEntries(JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas.map((c) => [c.login, c])), x = Date.now().toString(36), res = [];
const passo = async (id, nome, f) => { let c, o; try { o = await f(); c = o === true; } catch (e) { o = e.message; c = false; } res.push(c); console.log(c ? "passa" : "FALHA", id, nome, c ? "" : "→ " + JSON.stringify(o)?.slice(0, 400)); };
const http = async (m, u, t, c, pref = "return=representation") => { const r = await fetch(B + u, { method: m, headers: { apikey: E.ANON, Authorization: "Bearer " + (t || E.ANON), "Content-Type": "application/json", Prefer: pref }, body: c && JSON.stringify(c) }); const q = await r.text(); let d = q; try { d = JSON.parse(q); } catch { /* texto */ } return { s: r.status, d }; };
const entrar = async (l) => (await http("POST", "/auth/v1/token?grant_type=password", null, { email: l + "@midas.local", password: contas[l].senha })).d.access_token;
const [Z, V] = await Promise.all([entrar("sec-zango"), entrar("sec-cazenga")]), ano = new Intl.DateTimeFormat("en", { timeZone: "Africa/Luanda", year: "numeric" }).format(new Date());
const pag = (id, est, un) => ({ id, dados: { id, estudanteId: est, estudanteNome: "TESTE", valorPago: 100, emolumento: "Outros", unidade: un, data: new Date().toISOString(), formaPagamento: "Depósito", confirmado: false } });
const z = (id, i = 0) => pag(id, `vol${x}-${i % 500}`, "Zango 2"), v = (id) => pag(id, "est_teste-2027-000004", "Cazenga");
const conta = async () => (await http("GET", `/rest/v1/numeracao?select=valor&serie=eq.TAL&ano=eq.${ano}`, E.SERVICE)).d[0]?.valor || 0;
const numeros = (r) => r.d.map((l) => Number((l.dados.talao || "").split("-")[2])).sort((a, b) => a - b), seguidos = (l, a) => l.every((n, i) => n === a + i + 1);

// Um pagamento confere-se com os que o estudante já tem: 500 estudantes, como numa importação verdadeira.
await http("POST", "/rest/v1/estudantes", Z, Array.from({ length: 500 }, (_, i) => ({ id: `vol${x}-${i}`, dados: { id: `vol${x}-${i}`, nome: "TESTE Volume " + i, unidade: "Zango 2", curso: "Enfermagem TESTE", estado: "ativo" } })), "return=minimal");
await passo("VOL-01", `${N} pagamentos em envios de 500, com o Cazenga a registar 20 pelo meio: nenhum repetido, nenhum buraco`, async () => {
  const a = await conta(), r = []; let pior = 0;
  await Promise.all([(async () => { for (let i = 0; i < N / 500; i++) { const t = Date.now(); r.push(await http("POST", "/rest/v1/pagamentos?select=dados", Z, Array.from({ length: 500 }, (_, k) => z(`v${x}-${i}-${k}`, k)))); pior = Math.max(pior, Date.now() - t); } })(),
    (async () => { for (let k = 0; k < 20; k++) r.push(await http("POST", "/rest/v1/pagamentos?select=dados", V, v(`w${x}-${k}`))); })()]);
  console.log(`  envio de 500 mais demorado: ${pior} ms`); const mau = r.find((q) => q.s !== 201); if (mau) return mau; const l = r.flatMap(numeros).sort((p, q) => p - q); return (l.length === N + 20 && seguidos(l, a) && (await conta()) === a + N + 20) || [a, l.length, l[0], l.at(-1)];
});
await passo("VOL-02", `${N} pagamentos num só pedido: entram todos, ou passa do tempo limite da base e não fica nenhum nem se gasta número`, async () => {
  const a = await conta(), r = await http("POST", "/rest/v1/pagamentos?select=dados", Z, Array.from({ length: N }, (_, k) => z(`u${x}-${k}`, k)), "return=minimal"), n = (await http("GET", `/rest/v1/pagamentos?select=id&id=like.u${x}-*&limit=1`, Z)).d.length, f = await conta();
  console.log("  resposta da base:", r.s, r.d?.message || ""); return (r.s === 201 ? n === 1 && f === a + N : r.d?.code === "57014" && n === 0 && f === a) || [r.s, r.d, n, a, f];
});
await passo("VOL-03", "O mesmo pagamento enviado 30 vezes ao mesmo tempo fica uma só vez e gasta um só número", async () => {
  const a = await conta(), r = await Promise.all(Array.from({ length: 30 }, () => http("POST", "/rest/v1/pagamentos?select=dados", Z, z("rep" + x)))); const l = await http("GET", `/rest/v1/pagamentos?select=dados&id=eq.rep${x}`, Z);
  return (r.filter((q) => q.s === 201).length === 1 && l.d.length === 1 && (await conta()) === a + 1) || [r.map((q) => q.s), l.d.length, a, await conta()];
});
console.log(res.length + " verificações, " + res.filter((c) => !c).length + " falham"); process.exit(res.every(Boolean) ? 0 : 1);
