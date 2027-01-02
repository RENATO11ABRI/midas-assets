// Percurso completo no navegador, com contextos separados (como computadores diferentes), na base de testes LOCAL.
// Uso: node supabase/staging/local/testes-navegador.mjs [pasta-das-imagens]   (precisa de arrancar.sh e testes-base.mjs antes)
import fs from "node:fs"; import { createRequire } from "node:module";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = process.env.BASE || "http://localhost:8790", IMG = process.argv[2] || DIR + "/imagens";
const { chromium } = createRequire(DIR + "/")("playwright-core"); fs.mkdirSync(IMG, { recursive: true });
const contas = Object.fromEntries(JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas.map((c) => [c.login, c]));
const res = [], erros = []; const ok = (id, nome, c, o) => { res.push({ id, nome, ok: !!c }); console.log(c ? "passa" : "FALHA", id, nome, c ? "" : "→ " + JSON.stringify(o)?.slice(0, 300)); };
const br = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--no-proxy-server"] });
async function sessao(nome, movel) {
  const cx = await br.newContext({ locale: "pt-PT", timezoneId: "Africa/Luanda", acceptDownloads: true, ...(movel ? { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } }) });
  const p = await cx.newPage(); p.setDefaultTimeout(30000);
  p.on("pageerror", (e) => erros.push(nome + ": " + e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_/.test(m.text())) erros.push(nome + ": " + m.text()); });
  p.on("dialog", (d) => d.accept()); return p;
}
async function entrar(p, login) { await p.goto(B + "/"); await p.fill("#loginUser", login); await p.fill("#loginPass", contas[login].senha); await p.click(".login-btn"); await p.waitForSelector("#app:not([hidden])"); }
const ir = async (p, r) => { await p.evaluate((x) => window.App.navigate(x), r); await p.waitForTimeout(250); };
const passo = async (id, nome, f) => { try { const r = await f(); ok(id, nome, r === undefined || r === true, r); } catch (e) { ok(id, nome, false, e.message.split("\n")[0]); } };
const fecharDias = async (p) => { for (let n = 0; n < 12; n++) { const a = await p.evaluate(() => MidasData.caixaPorFechar()); if (!a) return null; await p.evaluate((a) => { MidasData.load().pagamentos.filter((x) => String(x.data).slice(0, 10) === a.dia && (x.unidade || "") === a.unidade && x.confirmado === false && !x.anulado).forEach((x) => MidasData.confirmarPagamento(x.id)); }, a); await p.waitForTimeout(500); await p.evaluate((a) => { const r = MidasData.resumoCaixa(a.dia, "", a.unidade || "Todas"); return MidasData.gravarFecho({ data: a.dia, unidade: a.unidade || "Todas", funcionario: "Todos", totais: r.totais, totalGeral: r.totalGeral, numRecibos: r.recibos.length, recibos: [], estado: "fechado", fechadoEm: U.agoraISO() }); }, a); } return p.evaluate(() => MidasData.caixaPorFechar()); };
const marca = Date.now().toString(36).slice(-5), NOME = "TESTE Navegacao" + marca + " Completa" + marca; const BI = "00" + String(Date.now()).slice(-7) + "LA0" + String(Date.now()).slice(-2); let estId, pagId;

const z = await sessao("secretaria"), d = await sessao("directora"), v = await sessao("viana");
await Promise.all([entrar(z, "sec-zango"), entrar(d, "directora"), entrar(v, "sec-viana")]);
await passo("NAV-00", "Dia anterior por fechar bloqueia a Secretaria; o fecho da Directora desbloqueia", async () => {
  const antes = await z.evaluate(() => MidasData.caixaPorFechar("Zango 2")); const resto = await fecharDias(d); await d.waitForTimeout(1200); await z.reload(); await z.waitForSelector("#app:not([hidden])"); const depois = await z.evaluate(() => MidasData.caixaPorFechar("Zango 2")); return (!resto && !depois) || { antes, resto, depois };
});
await passo("NAV-01", "Secretaria do Zango 2 matricula um estudante pelo formulário", async () => {
  await ir(z, "matricula"); await z.fill('input[name="nome"]', NOME); await z.fill('input[name="contacto"]', "900111222"); await z.fill('input[name="dataNascimento"]', "2004-05-06"); if (await z.$('input[name="bi"]')) await z.fill('input[name="bi"]', BI);
  for (const s of await z.$$("#formMat select[required], form select[required]")) if (!(await s.inputValue())) await s.evaluate((e) => { e.value = [...e.options].find((o) => o.value)?.value; e.dispatchEvent(new Event("change", { bubbles: true })); });
  const un = await z.$('select[name="unidade"]'); if (un) await un.selectOption("Zango 2");
  await z.click("#matGerar"); await z.waitForTimeout(1500);
  estId = await z.evaluate((n) => (MidasData.estudantes().find((e) => e.nome === n) || {}).id, NOME); return estId ? true : await z.evaluate(() => [...document.querySelectorAll(".toast,:invalid")].map((e) => e.name || e.textContent).join("|"));
});
if (!estId) { await br.close(); console.log("Sem matrícula não há percurso."); process.exit(1); }
await passo("NAV-02", "Regista um pagamento e o recibo sai como talão provisório", async () => {
  await z.evaluate(() => C.closeModal()); await z.evaluate((id) => V.novoPagamento(id), estId); await z.waitForSelector("#savePag");
  await z.selectOption(".pay-emol", await z.$eval(".pay-emol", (e) => [...e.options].find((o) => /^Inscrição/.test(o.textContent.trim())).value)); await z.fill(".pay-val", "17500"); await z.fill("#payMesRef", "2026-12"); const fu = await z.$('select[name="funcionario"]'); if (fu) await fu.evaluate((e) => { if (!e.value) e.value = [...e.options].find((o) => o.value)?.value || ""; });
  await z.click("#savePag"); await z.waitForSelector("#receiptDoc", { timeout: 6000 }).catch(() => {}); const t = await z.textContent("#modalHost"); pagId = await z.evaluate((id) => (MidasData.pagamentosDeEstudante(id).slice(-1)[0] || {}).id, estId); return /PROVIS/i.test(t) || t.slice(0, 200);
});
await passo("NAV-03", "Junta o comprovativo no próprio recibo", async () => { await z.setInputFiles("#rcFicheiro", { name: "talao.png", mimeType: "image/png", buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]) }); await z.waitForSelector("[data-comp]"); });
await passo("NAV-04", "A segunda impressão sai marcada como reimpressão n.º 1", async () => {
  await z.evaluate(() => { U.printElement = () => {}; }); await z.click("#rcPrint"); await z.waitForFunction(() => /Original/.test(document.getElementById("rcDoc").textContent)); await z.click("#rcPrint"); await z.waitForFunction(() => /REIMPRESSÃO N\.º 1/.test(document.getElementById("rcDoc").textContent)); await z.screenshot({ path: IMG + "/talao.png" });
});
await passo("NAV-05", "A Directora vê o pagamento e o comprovativo noutro computador e confirma", async () => {
  await d.evaluate(() => MidasSync.rehidratar(true)); await d.evaluate((id) => C.viewReceipt(MidasData.pagamentoById(id)), pagId); await d.waitForSelector("[data-comp]"); await d.evaluate(() => C.closeModal());
  await d.evaluate(() => { V._acadState.tab = "confirmar"; }); await ir(d, "academico"); await d.click(`[data-acad="confirmarPag"][data-id="${pagId}"]`); await d.waitForTimeout(900);
});
await passo("NAV-06", "Depois de recarregar, a Secretaria vê a confirmação com o nome de quem confirmou", async () => { await z.reload(); await z.waitForSelector("#app:not([hidden])"); return z.evaluate((id) => { const p = MidasData.pagamentoById(id); return (p?.confirmado === true && /Directora/.test(p.confirmadoPor)) || JSON.stringify(p); }, pagId); });
await passo("NAV-07", "Viana não vê este estudante nem este pagamento", async () => { await v.reload(); await v.waitForSelector("#app:not([hidden])"); return v.evaluate((a) => !MidasData.estudanteById(a[0]) && !MidasData.pagamentoById(a[1]), [estId, pagId]); });
await passo("NAV-08", "Sair e voltar a entrar noutro navegador: os dados estão lá", async () => { const n = await sessao("segundo navegador"); await entrar(n, "sec-zango"); const r = await n.evaluate((a) => MidasData.estudanteById(a[0])?.nome === a[1] && !!MidasData.pagamentoById(a[2]), [estId, NOME, pagId]); await n.context().close(); return r; });
let acesso;
await passo("NAV-09", "A Secretaria cria a entrada do estudante no ecrã Operação", async () => {
  await z.evaluate((n) => { V._opState.tab = "acesso"; V._opState.busca = n; }, NOME); await ir(z, "operacao"); await z.click('[data-op="acesso-criar"]'); await z.waitForSelector(".op-senha strong"); acesso = await z.$$eval(".op-senha strong", (l) => l.map((x) => x.textContent).slice(-2));
});
const al = await sessao("estudante", true);
await passo("NAV-10", "O estudante activa a conta no telemóvel e vê o seu pagamento", async () => {
  await al.goto(B + "/portal.html"); await al.fill("#pNum", acesso[0]); await al.fill("#pSenha", acesso[1]); await al.click("#pForm button"); await al.waitForSelector("#pBI"); await al.fill("#pBI", BI.replace("LA0", " LA 0")); await al.fill("#pNova", "MinhaSenha2027"); await al.fill("#pNova2", "MinhaSenha2027"); await al.click("#pGuardarSenha");
  await al.waitForSelector("[data-vista=pagamentos]"); await al.screenshot({ path: IMG + "/portal.png" }); if (!(await al.textContent("body")).includes(acesso[0])) return false; });
await passo("NAV-10B", "No portal, o estudante vê a inscrição que pagou", async () => { await al.click("[data-vista=pagamentos]"); await al.waitForTimeout(600); const pg = await al.textContent("body"); await al.screenshot({ path: IMG + "/portal-pagamentos.png" }); return /17[. \u00a0]?500/.test(pg) || "a página não mostra pagamentos que não sejam mensalidades";
});
await passo("NAV-11", "A Secretaria pede a transferência e Viana aceita", async () => {
  await z.evaluate(() => { V._opState.tab = "transferencias"; }); await ir(z, "operacao"); await z.click('[data-op="pedir-transf"]'); await z.selectOption("#op_est", estId); await z.selectOption("#op_destino", "Viana"); await z.fill("#op_motivo", "Mudou de residência"); await z.click("#opSave"); await z.waitForSelector("text=Pedida");
  await v.reload(); await v.waitForSelector("#app:not([hidden])"); await v.evaluate(() => { V._opState.tab = "transferencias"; }); await ir(v, "operacao"); await v.click('[data-op="aceitar"]'); await v.waitForTimeout(200); const c = await v.$("#confirmOk, #cfOk, .modal-foot .btn-primary, .modal-foot .btn-danger"); if (c) await c.click(); await v.waitForFunction((id) => MidasData.estudanteById(id)?.unidade === "Viana", estId);
});
await passo("NAV-12", "Dois computadores mudam campos diferentes da mesma ficha: ficam os dois", async () => {
  const [g] = [await sessao("director")]; await entrar(g, "director"); await d.evaluate(() => MidasSync.rehidratar(false));
  await Promise.all([g.evaluate((id) => { const e = MidasData.estudanteById(id); MidasData.saveEstudante({ ...e, contacto: "900333444" }); }, estId), d.evaluate((id) => { const e = MidasData.estudanteById(id); MidasData.saveEstudante({ ...e, periodo: "Tarde TESTE" }); }, estId)]);
  await g.waitForTimeout(1200); await g.reload(); await g.waitForSelector("#app:not([hidden])"); const r = await g.evaluate((id) => { const e = MidasData.estudanteById(id); return (e.contacto === "900333444" && e.periodo === "Tarde TESTE") || [e.contacto, e.periodo]; }, estId); await g.context().close(); return r;
});
await passo("NAV-13", "Listas descarregam em PDF, Word e Excel", async () => {
  await d.evaluate(() => { V._opState.tab = "listas"; V._opState.lista = "pagamentos"; }); await ir(d, "operacao"); for (const t of ["pdf", "docx", "xlsx"]) { const [f] = await Promise.all([d.waitForEvent("download"), d.click(`[data-op="exp:${t}"]`)]); await f.saveAs(IMG + "/pagamentos." + t); if (fs.statSync(IMG + "/pagamentos." + t).size < 900) return t; }
});
await passo("NAV-14", "Resumo semanal criado uma só vez, sem ninguém o pedir", async () => { await d.evaluate(() => { V._opState.tab = "resumo"; }); await ir(d, "operacao"); await d.waitForSelector('[data-op="exp:pdf"]'); await d.evaluate(() => V.opArranque()); const sem = (await d.evaluate(() => MidasOperacaoDados.resumos())).filter((r) => r.dados.total).map((r) => r.semana); return sem.length > 0 && new Set(sem).size === sem.length; });
// Cada perfil no telemóvel: todos os ecrãs abrem sem erro e sem passar da largura.
await Promise.all((process.env.TEL ? process.env.TEL.split(",") : ["director", "sec-zango", "coord-pedagogico", "coord-estagios", "prof-enfermagem", "delegado"]).map((l) => passo("TEL " + l, "Todos os ecrãs de «" + l + "» abrem no telemóvel, sem erro e sem passar da largura", async () => {
  const p = await sessao(l + " (telemóvel)", true); await entrar(p, l); const largos = [];
  const rotas = await p.evaluate(() => [...document.querySelectorAll(".nav-link[data-route]")].filter((a) => a.style.display !== "none").map((a) => a.dataset.route));
  const medir = async (r) => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 1) largos.push(r + " +" + x); };
  for (const r of rotas) { if ((process.env.SALTA || "").split(",").includes(r)) continue; await ir(p, r); await medir(r); if (r === "operacao") for (const t of await p.$$eval("[data-op-tab]", (q) => q.map((y) => y.dataset.opTab))) { await p.click(`[data-op-tab="${t}"]`); await p.waitForTimeout(200); await medir("operacao/" + t); if (l === "director" && t === "alertas") await p.screenshot({ path: IMG + "/alertas-telemovel.png" }); } }
  await p.context().close(); return largos.length ? largos : true;
})));
ok("ERR-01", "Nenhum erro de programação em todo o percurso", !erros.length, [...new Set(erros)].slice(0, 6));
await br.close(); console.log(res.length + " verificações, " + res.filter((r) => !r.ok).length + " falham");
fs.writeFileSync(DIR + "/resultados-navegador.md", "| Código | Verificação | Resultado |\n|---|---|---|\n" + res.map((l) => `| ${l.id} | ${l.nome} | ${l.ok ? "Passa" : "**FALHA**"} |`).join("\n") + "\n");
