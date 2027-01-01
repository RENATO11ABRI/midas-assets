// Capturas dos principais ecrãs, só com dados fictícios, na base de testes LOCAL. Uso: node supabase/staging/local/capturas.mjs <pasta>
import fs from "node:fs"; import { createRequire } from "node:module";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = "http://localhost:8790", IMG = process.argv[2] || DIR + "/capturas"; fs.mkdirSync(IMG, { recursive: true });
const { chromium } = createRequire(DIR + "/")("playwright-core"), contas = Object.fromEntries(JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas.map((c) => [c.login, c]));
const br = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--no-proxy-server"] });
async function entrar(l, w) { const p = await (await br.newContext({ locale: "pt-PT", timezoneId: "Africa/Luanda", viewport: { width: w || 1280, height: 800 } })).newPage(); await p.goto(B + "/"); await p.fill("#loginUser", l); await p.fill("#loginPass", contas[l].senha); await p.click(".login-btn"); await p.waitForSelector("#app:not([hidden])"); return p; }
const foto = async (p, n, f) => { await p.evaluate(() => C.closeModal()); await p.evaluate(f); await p.waitForTimeout(600); await p.screenshot({ path: `${IMG}/${n}.png` }); };
const [d, z, t] = await Promise.all([entrar("directora"), entrar("sec-zango"), entrar("sec-zango", 375)]);
await foto(d, "01-painel-direccao", () => App.navigate("dashboard"));
await foto(d, "02-estudantes", () => App.navigate("estudantes"));
await foto(d, "03-devedores", () => App.navigate("devedores"));
await foto(d, "04-caixa-por-unidade", () => { V._finState.tab = "caixa"; App.navigate("financas"); });
await foto(d, "05-precos", () => { V._finState.tab = "precos"; App.navigate("financas"); });
await foto(d, "06-situacao-dos-estudantes", () => { V._acadState.tab = "situacao"; App.navigate("academico"); });
await foto(d, "07-estagios", () => { V._acadState.tab = "estagios"; App.navigate("academico"); });
await foto(d, "08-resumo-semanal", () => { V._opState.tab = "resumo"; App.navigate("operacao"); });
await foto(d, "09-importar-do-excel", () => App.navigate("importar"));
await foto(z, "10-matricula", () => App.navigate("matricula"));
await foto(z, "11-recibo", () => C.viewReceipt(MidasData.pagamentos().filter((p) => !p.anulado && p.valorPago > 0 && /^REC-/.test(p.recibo || "") && p.estudanteNome && p.matricula).slice(-1)[0]));
await foto(z, "12-ficha-do-estudante", () => C.viewStudent ? C.viewStudent(MidasData.estudantes().find((e) => /Modulos/.test(e.nome)).id) : (V.fichaEstudante || V.verEstudante)(MidasData.estudantes().find((e) => /Modulos/.test(e.nome)).id));
await foto(t, "13-secretaria-telemovel", () => App.navigate("dashboard"));
await foto(d, "14-calendario", () => { V._opState.tab = "calendario"; V._opState.calTudo = "1"; App.navigate("operacao"); });
await foto(d, "15-confirmar-pagamentos", () => { V._acadState.tab = "confirmar"; App.navigate("academico"); });
{ const p = await (await br.newContext({ locale: "pt-PT", viewport: { width: 1280, height: 800 } })).newPage(); await p.goto(B + "/?demo"); await p.waitForTimeout(1500); await p.screenshot({ path: IMG + "/16-demonstracao-perfis.png" }); }
await br.close();
