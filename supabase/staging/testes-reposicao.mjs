// N-80: repor uma cópia demora, porque a base grava linha a linha quando um lote tem uma recusa. O ecrã não pode dizer que acabou antes de acabar, nem deixar fechar a página sem aviso.
// Uso: node supabase/staging/testes-reposicao.mjs   (BASE, MIDAS_TESTES_DIR). Só na réplica: reescreve todas as tabelas. Só dados fictícios.
import fs from "node:fs"; import { createRequire } from "node:module";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = process.env.BASE || "http://localhost:8790", { chromium } = createRequire(DIR + "/")("playwright-core");
if (!/localhost:8790/.test(B)) { console.log("Só na réplica."); process.exit(2); }
const contas = JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas, res = [], passo = async (id, nome, f) => { let o; try { o = await f(); } catch (e) { o = e.message.split("\n")[0]; } const ok = o === true; res.push(ok); console.log(ok ? "passa" : "FALHA", id, nome, ok ? "" : "→ " + JSON.stringify(o).slice(0, 700)); };
const br = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--no-proxy-server"] }), cx = await br.newContext({ timezoneId: "Africa/Luanda" });
const abrir = async () => { const p = await cx.newPage(); p.setDefaultTimeout(30000); await p.goto(B + "/"); await p.waitForTimeout(1200); if (await p.locator("#loginPass").isVisible()) { await p.fill("#loginUser", "director"); await p.fill("#loginPass", contas.find((c) => c.login === "director").senha); await p.click(".login-btn"); } await p.waitForSelector("#app:not([hidden])"); await p.waitForTimeout(2000); return p; };
const marca = "Reposta " + Date.now().toString(36), p = await abrir(), alvo = await p.evaluate(() => MidasData.estudantes().slice(-1)[0].id);
let o = {};
await p.route(/\/rest\/v1\//, async (r) => { if (r.request().method() === "GET") return r.continue(); await new Promise((k) => setTimeout(k, 1500)); await r.continue().catch(() => {}); });
// A cópia chega pelo ecrã das Configurações: aqui entra como o ficheiro de backup entra, com uma morada que a base não tem.
await p.evaluate(([i, m]) => { window._av = []; const t = C.toast; C.toast = (...a) => { _av.push(a[0]); return t.apply(C, a); }; const d = JSON.parse(JSON.stringify(MidasData.load())); d.estudantes.find((e) => e.id === i).morada = m; window._copia = JSON.stringify(d); }, [alvo, marca]);
await p.evaluate(() => { MidasData.import(_copia); }); await p.waitForTimeout(4000);
o = await p.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return { acabou: Array.isArray(MidasData._recusadasNaReposicao), perguntaAoFechar: e.defaultPrevented || e.returnValue === false, pendentes: MidasSync.pendentes(), indicador: document.querySelector("#syncPill")?.textContent.trim(), avisos: _av }; });
await passo("RPC-01", "Reposição a meio: fechar a página pergunta, e o ecrã mostra que ainda está a gravar", async () => (!o.acabou && o.perguntaAoFechar && (o.pendentes > 0 || /gravar|repor|sincroniz/i.test(o.indicador + o.avisos.join()))) || o);
await p.close({ runBeforeUnload: false }); const q = await abrir(); await q.waitForTimeout(4000);
await passo("RPC-02", "Página fechada a meio da reposição: ao abrir, ou a reposição continua, ou o ecrã diz que ficou incompleta", async () => { const r = await q.evaluate((i) => ({ morada: MidasData.estudanteById(i).morada || "", pendentes: MidasSync.pendentes(), falhas: MidasSync.nFalhas(), ecra: /reposi[çc][ãa]o.*(incompleta|a meio|interrompida)/i.test(document.body.innerText) }), alvo); return r.morada === marca || r.pendentes > 0 || r.falhas > 0 || r.ecra || r; });
await br.close(); console.log(res.length + " verificações, " + res.filter((x) => !x).length + " falham"); process.exit(res.every(Boolean) ? 0 : 1);
