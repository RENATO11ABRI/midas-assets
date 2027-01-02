// Os sete documentos recebem o número da base ao serem feitos pelos ecrãs (migração 010), na base de testes LOCAL.
// Uso: node supabase/staging/local/testes-numeracao-ecras.mjs   (depois de arrancar.sh, testes-base.mjs e testes-numeracao.mjs ou testes-modulos.mjs; uma vez por dia em cada base, porque fecha o caixa de Viana)
import fs from "node:fs"; import { createRequire } from "node:module";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = "http://localhost:8790";
const { chromium } = createRequire(DIR + "/")("playwright-core"), contas = Object.fromEntries(JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas.map((c) => [c.login, c]));
const E = Object.fromEntries(fs.readFileSync(DIR + "/env", "utf8").trim().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const base = async (q) => (await fetch(B + "/rest/v1/" + q, { headers: { apikey: E.SERVICE, Authorization: "Bearer " + E.SERVICE } })).json();
const HOJE = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Luanda" }).format(new Date()), ano = HOJE.slice(0, 4);
const conta = async (s) => ((await base(`numeracao?select=valor&serie=eq.${s}&ano=eq.${ano}`))[0] || { valor: 0 }).valor;
const num = (s, n) => `${s}-${ano}-${String(n).padStart(6, "0")}`;
const res = [], erros = [];
const passo = async (id, nome, f) => {
  let c, o; try { o = await f(); c = o === true; } catch (e) { o = e.message.split("\n")[0]; c = false; }
  res.push({ id, nome, ok: c }); console.log(c ? "passa" : "FALHA", id, nome, c ? "" : "→ " + JSON.stringify(o)?.slice(0, 400));
};
const br = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--no-proxy-server"] });
const pronto = (p) => p.waitForSelector("#app:not([hidden])"), esp = (p, ms = 1200) => p.waitForTimeout(ms), novo = async (p) => { await p.reload(); await pronto(p); };
const avisos = (p) => p.evaluate(() => [...document.querySelectorAll(".toast")].map((t) => t.textContent));
async function entrar(l) {
  const p = await (await br.newContext({ locale: "pt-PT", timezoneId: "Africa/Luanda" })).newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => erros.push(l + ": " + e.message)); p.on("dialog", (d) => d.accept());
  await p.goto(B + "/"); await p.fill("#loginUser", l); await p.fill("#loginPass", contas[l].senha); await p.click(".login-btn"); await pronto(p); return p;
}
const [v, d] = await Promise.all([entrar("sec-viana"), entrar("directora")]), NOME = "TESTE Numeros " + Date.now().toString(36).slice(-5);
const SEIS = String(Date.now()).slice(-6); let est, pag, TAL, REC;

// Com um dia anterior por fechar, o ecrã não deixa registar nada (regra do caixa). Os outros guiões deixam pagamentos de dias anteriores em Viana: fecha-os antes de começar.
let fechados = 0;
for (let c; fechados < 40 && (c = await d.evaluate(() => MidasData.caixaPorFechar("Viana"))); fechados++) {
  await d.evaluate(async (dia) => { for (const p of MidasData.pagamentos().filter((x) => x.unidade === "Viana" && String(x.data).slice(0, 10) === dia && x.confirmado === false && !x.anulado)) await MidasData.confirmarPagamento(p.id); App.navigate("fecho"); }, c.dia);
  await d.waitForSelector("#fcGuardar"); await d.fill("#fcData", c.dia); await d.selectOption("#fcUnidade", "Viana"); await esp(d, 400); await d.click("#fcGuardar"); await esp(d, 1500); await novo(d);
}
if (fechados) { console.log("preparação: caixas anteriores de Viana fechados:", fechados); await novo(v); }
if ((await base(`fechos?select=id&dados->>data=eq.${HOJE}&dados->>unidade=eq.Viana`)).length) { console.log("Viana já tem o caixa de hoje fechado, por isso não recebe pagamentos. Não é uma falha: corra arrancar.sh outra vez."); await br.close(); process.exit(2); }

await passo("NUE-01", "Matrícula pelo formulário: recebe o MIDAS e o MAT seguintes", async () => {
  const a = await conta("MIDAS"), b = await conta("MAT");
  await v.evaluate(() => App.navigate("matricula")); await v.waitForSelector("#matGerar");
  for (const [k, x] of [["nome", NOME], ["contacto", "912" + SEIS], ["dataNascimento", "2004-05-06"], ["bi", "007" + SEIS + "LA077"]]) { const c = await v.$(`input[name="${k}"]`); if (c) await c.fill(x); }
  for (const s of await v.$$("form select[required]")) if (!(await s.inputValue())) await s.evaluate((e) => { e.value = [...e.options].find((o) => o.value)?.value; e.dispatchEvent(new Event("change", { bubbles: true })); });
  const un = await v.$('select[name="unidade"]'); if (un) await un.selectOption("Viana");
  await v.click("#matGerar"); await esp(v, 1800);
  est = (await base(`estudantes?select=id,dados&dados->>nome=eq.${encodeURIComponent(NOME)}`))[0]; const e = est && est.dados;
  return (e && e.matricula === num("MIDAS", a + 1) && e.numMatricula === num("MAT", b + 1)) || [a, b, e && e.matricula, e && e.numMatricula, await avisos(v)];
});
await passo("NUE-02", "Pagamento pelo formulário: o talão mostra o TAL seguinte e ainda não há recibo", async () => {
  const a = await conta("TAL"), r = await conta("REC");
  await v.evaluate(() => C.closeModal()); await v.evaluate((i) => V.novoPagamento(i), est.id); await v.waitForSelector("#savePag");
  const ops = await v.$$eval(".pay-emol option", (l) => l.map((o) => [o.value, o.textContent])); await v.selectOption(".pay-emol", ops.find((o) => /inscri/i.test(o[1]))[0]);   // a base recusa um valor diferente do preço do artigo
  await v.fill(".pay-val", "17500"); await v.fill("#payMesRef", HOJE.slice(0, 7)); await v.evaluate(() => { const f = document.querySelector("#payForma, [name=formaPagamento]"); if (f && !f.value) { f.value = [...f.options].find((o) => o.value).value; f.dispatchEvent(new Event("change", { bubbles: true })); } });
  await v.click("#savePag"); await v.waitForSelector("#receiptDoc").catch(async () => { throw Error("o ecrã não gravou: " + JSON.stringify([ops, await avisos(v), (await v.innerText("body")).slice(-300)])); }); await esp(v, 600);
  TAL = num("TAL", a + 1); const t = await v.locator("#receiptDoc").innerText();
  pag = (await base(`pagamentos?select=id,dados&dados->>estudanteId=eq.${est.id}`))[0];
  return (t.includes(TAL) && pag.dados.talao === TAL && !pag.dados.recibo && (await conta("REC")) === r) || [TAL, pag.dados.talao, pag.dados.recibo, t.slice(0, 200)];
});
await passo("NUE-03", "A Directora confirma no ecrã: sai o REC seguinte e fica a referência do talão", async () => {
  const a = await conta("REC"); await novo(d); await d.evaluate(() => { V._acadState.tab = "confirmar"; App.navigate("academico"); });
  await d.click(`[data-acad="confirmarPag"][data-id="${pag.id}"]`); await esp(d);
  REC = num("REC", a + 1); const p = (await base(`pagamentos?select=dados&id=eq.${pag.id}`))[0].dados; return (p.recibo === REC && p.talao === TAL) || [REC, p.recibo, p.talao];
});
await passo("NUE-04", "A Secretaria imprime duas vezes: o número não muda e a contagem não avança", async () => {
  const a = await conta("REC"); await novo(v);
  await v.evaluate((i) => { U.printElement = () => {}; C.viewReceipt(MidasData.pagamentoById(i)); }, pag.id); await v.waitForSelector("#rcPrint");
  for (let n = 0; n < 2; n++) { await v.click("#rcPrint"); await esp(v, 700); }
  const t = await v.locator("#receiptDoc").innerText(); return (t.includes(REC) && /REIMPRESS/i.test(t) && (await conta("REC")) === a) || [REC, t.slice(0, 250)];
});
await passo("NUE-05", "Declaração pelo formulário recebe o DEC seguinte; um certificado não gasta número", async () => {
  const a = await conta("DEC");
  for (const tipo of ["Declaração", "Certificado"]) {
    await d.evaluate(() => { C.closeModal(); V._acadState.tab = "documentos"; App.navigate("academico"); }); await d.click('[data-acad="novo:documento"]');
    await d.selectOption('#acadForm [name="estudanteId"]', est.id); await d.selectOption('#acadForm [name="tipoDocumento"]', tipo);
    await d.locator('#acadForm [name="estado"]').selectOption({ index: 1 }); await d.click("#acadSave"); await esp(d);
  }
  const l = (await base(`registos?select=dados&dados->>tipo=eq.documento&dados->>estudanteId=eq.${est.id}`)).map((x) => [x.dados.tipoDocumento, x.dados.numero || ""]).sort();
  return (l.length === 2 && l[0][0] === "Certificado" && !l[0][1] && l[1][1] === num("DEC", a + 1) && (await conta("DEC")) === a + 1) || [a, l, await avisos(d)];
});
await passo("NUE-06", "As colocações em estágio feitas pelo formulário têm número EST, todos diferentes", async () => {
  const l = (await base("registos?select=dados&dados->>tipo=eq.colocacao")).map((x) => x.dados.numero);
  if (!l.length) return "sem colocações na base: corra antes testes-modulos.mjs ou testes-numeracao.mjs";
  return (l.length > 0 && l.every((n) => /^EST-\d{4}-\d{6}$/.test(n)) && new Set(l).size === l.length) || l;
});
await passo("NUE-07", "Fecho de caixa de Viana pelo ecrã recebe o CX seguinte", async () => {
  if ((await base(`fechos?select=id&dados->>data=eq.${HOJE}&dados->>unidade=eq.Viana`)).length) return "Viana já tem fecho de hoje: repetir em base nova";
  await d.evaluate(async () => { for (const p of MidasData.pagamentos().filter((x) => x.unidade === "Viana" && x.confirmado === false && !x.anulado)) await MidasData.confirmarPagamento(p.id); });
  await esp(d); await novo(d); const a = await conta("CX");
  await d.evaluate(() => App.navigate("fecho")); await d.waitForSelector("#fcGuardar"); await d.fill("#fcData", HOJE); await d.selectOption("#fcUnidade", "Viana"); await esp(d, 400);
  await d.click("#fcGuardar"); await esp(d, 2500);
  const f = (await base(`fechos?select=dados&dados->>data=eq.${HOJE}&dados->>unidade=eq.Viana`))[0]; return (f && f.dados.numero === num("CX", a + 1)) || [a, f && f.dados.numero, await avisos(d)];
});
await passo("NUE-08", "Nenhum erro de programação no percurso", async () => !erros.length || erros);
await br.close(); const falham = res.filter((r) => !r.ok).length; console.log(res.length + " verificações, " + falham + " falham");
fs.writeFileSync(DIR + "/resultados-numeracao-ecras.md", "| Código | Verificação | Resultado |\n|---|---|---|\n" + res.map((l) => `| ${l.id} | ${l.nome} | ${l.ok ? "Passa" : "**FALHA**"} |`).join("\n") + "\n");
process.exit(falham ? 1 : 0);
