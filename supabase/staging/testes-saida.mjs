// A saída fica no histórico de acessos (N-44), o botão «Eliminar» do fecho (N-43) e a causa na conferência da caixa (N-42), numa base de testes.
// Uso: node supabase/staging/testes-saida.mjs   (BASE, MIDAS_TESTES_DIR)
import fs from "node:fs"; import { createRequire } from "node:module";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = process.env.BASE || "http://localhost:8790", { chromium } = createRequire(DIR + "/")("playwright-core");
const contas = Object.fromEntries(JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas.map((c) => [c.login, c]));
const res = [], passo = async (id, nome, f) => { let o; try { o = await f(); } catch (e) { o = e.message.split("\n")[0]; } const ok = o === undefined || o === true; res.push({ id, nome, ok }); console.log(ok ? "passa" : "FALHA", id, nome, ok ? "" : "→ " + JSON.stringify(o).slice(0, 400)); };
const br = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--no-proxy-server"] });
const entrar = async (l) => { const p = await (await br.newContext({ locale: "pt-PT", timezoneId: "Africa/Luanda" })).newPage(); p.setDefaultTimeout(25000); await p.goto(B + "/"); await p.fill("#loginUser", l); await p.fill("#loginPass", contas[l].senha); await p.click(".login-btn"); await p.waitForSelector("#app:not([hidden])"); await p.waitForTimeout(3000); return p; };
const INI = Date.now(), fora = (p) => p.waitForSelector("#loginPass", { state: "visible" });
const sairBotao = async (p) => { await p.evaluate(() => document.getElementById("logoutBtn").click()); await p.locator(".modal-foot").getByText("Terminar sessão").click(); };
const [g, d, z, v, c] = await Promise.all(["director", "directora", "sec-zango", "sec-viana", "sec-cazenga"].map(entrar));
// O que a Direcção lê no histórico, gravado desde o início deste ensaio.
const historico = async () => { await d.reload(); await d.waitForSelector("#app:not([hidden])"); await d.waitForTimeout(3000); return d.evaluate((t) => MidasData.registos("acesso").filter((r) => new Date(r.quando + "+01:00").getTime() >= t - 2000).map((r) => [r.unidade, r.evento, r.perfil, r.quem]), INI); };
await Promise.all([
  passo("SAI-01", "«Terminar sessão» sai e pede a senha; recarregar não reabre", async () => { await sairBotao(z); await fora(z); await z.reload(); await fora(z); }),
  passo("SAI-02", "Por inactividade, sai sozinho ao fim de 15 minutos", async () => { await v.evaluate(() => localStorage.setItem("midas_ultima_actividade", String(Date.now() - 15.1 * 60000))); await fora(v); }),
  passo("SAI-03", "Com a base sem responder, sai na mesma em menos de 6 segundos", async () => { await c.route(/\/rest\/v1\//, () => {}); const t = Date.now(); await sairBotao(c); await fora(c); const s = (Date.now() - t) / 1000; return s < 6 || s; }),
]);
await passo("SAI-04", "As duas saídas ficam no histórico da Direcção, com quem, perfil, unidade e motivo", async () => { const l = await historico(), s = (u, x) => l.filter((r) => r[0] === u && x.test(r[1]) && r[2] === "secretaria" && r[3]).length; const o = [s("Zango 2", /^saída$/), s("Viana", /inactividade/)]; return (o[0] === 1 && o[1] === 1) || [o, l.filter((r) => r[1] !== "entrada")]; });
await passo("SAI-05", "No fecho de caixa, só o Director-Geral vê «Eliminar»", async () => { const n = []; for (const p of [g, d]) { await p.evaluate(() => App.navigate("fecho")); await p.waitForTimeout(1000); n.push(await p.locator("[data-fecho-del]").count(), await p.locator("[data-fecho-print]").count()); } return (n[0] > 0 && n[2] === 0 && n[3] > 0) || n; });
await passo("SAI-06", "A conferência da caixa diz a causa quando a diferença é de 0 Kz", async () => { await d.evaluate(() => { V._finState.tab = "caixa"; App.navigate("financas"); }); await d.waitForTimeout(1200); const r = await d.evaluate(() => { const x = MidasData.reconciliacao(); return [x.ok, x.semNumero]; }), t = await d.innerText("#finBody"); return (r[0] ? !/há diferenças/.test(t) : /0 Kz de diferença, com recibos por rever/.test(t) && /sem número/.test(t)) || [r, t.slice(0, 300)]; });
await br.close(); console.log(res.length + " verificações, " + res.filter((r) => !r.ok).length + " falham");
fs.writeFileSync(DIR + "/resultados-saida.md", "| Código | Verificação | Resultado |\n|---|---|---|\n" + res.map((l) => `| ${l.id} | ${l.nome} | ${l.ok ? "Passa" : "**FALHA**"} |`).join("\n") + "\n");
