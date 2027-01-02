// N-85: quanto sai da base num dia de trabalho, com e sem a 020. Precisa dos 500 estudantes e 10.000 pagamentos de testes-volume.mjs, corrido antes na mesma base.
// Dia: 8 horas com a página à vista, uma actualização a cada 90 s (320), 40 regressos à janela, e 150 gravações espalhadas (60 pagamentos, 40 fichas mudadas, 20 matrículas, 20 contactos, 10 registos).
// Conta o corpo das respostas de /rest/v1/, tal como vem e comprimido com gzip. Sem a 020 cada actualização traz tudo: mede algumas e multiplica. Não conta cabeçalhos, fotografias nem documentos.
// Uso: node supabase/staging/local/testes-consumo.mjs   Só na réplica.
import fs from "node:fs"; import { gzipSync } from "node:zlib"; import { createRequire } from "node:module";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = process.env.BASE || "http://localhost:8790", DIA = 320, FOCO = 40, GRAVA = 150;
if (!/localhost|127\.0\.0\.1/.test(B)) throw new Error("só na réplica");
const { chromium } = createRequire(DIR + "/")("playwright-core"), contas = Object.fromEntries(JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas.map((c) => [c.login, c])), cab = {};
const br = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--no-proxy-server"] }), pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const entrar = async (l, antiga) => { const p = await (await br.newContext({ locale: "pt-PT", timezoneId: "Africa/Luanda" })).newPage(); p.c = { n: 0, bruto: 0, gz: 0 }; p.voo = new Set(); p.contas = [];
  p.on("request", (r) => { if (/\/rest\/v1\//.test(r.url())) { p.voo.add(r); const h = r.headers(); if (/^Bearer ey/.test(h.authorization || "")) cab[l] = { apikey: h.apikey, authorization: h.authorization, url: r.url().split("/rest/v1/")[0] }; } }); p.on("requestfailed", (r) => p.voo.delete(r));
  p.on("response", (r) => { if (!/\/rest\/v1\//.test(r.url())) return; p.contas.push(r.body().then((b) => { p.c.n++; p.c.bruto += b.length; p.c.gz += gzipSync(b).length; }, () => {}).then(() => p.voo.delete(r.request()))); });
  if (antiga) await p.route(/rpc\/mudancas_desde/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: '{"code":"PGRST202"}' }));
  await p.goto(B + "/"); await p.fill("#loginUser", l); await p.fill("#loginPass", contas[l].senha); await p.click(".login-btn"); await p.waitForSelector("#app:not([hidden])", { timeout: 60000 }); await sossego(p); return p; };
const sossego = async (p) => { let q = 0; for (let i = 0; i < 600 && q < 5; i++) { q = p.voo.size ? 0 : q + 1; await pausa(60); } await Promise.all(p.contas); };
const medir = async (p, f) => { await sossego(p); const a = { ...p.c }, ms = await f(); await Promise.all(p.contas); await sossego(p); return { pedidos: p.c.n - a.n, bruto: p.c.bruto - a.bruto, gz: p.c.gz - a.gz, ms }; };
const ler = (p) => medir(p, () => p.evaluate(async () => { const t = performance.now(); await MidasSync.rehidratar(true, true); return Math.round(performance.now() - t); }));
const api = async (m, q, c) => { const k = cab.directora, r = await fetch(k.url + "/rest/v1/" + q, { method: m, headers: { apikey: k.apikey, authorization: k.authorization, "content-type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(c) }), t = await r.text(); if (r.status >= 400) throw new Error(r.status + " " + t.slice(0, 160)); return t ? JSON.parse(t) : null; };
const kb = (n) => (n < 1e6 ? (n / 1e3).toFixed(1) + " KB" : (n / 1e6).toFixed(2) + " MB"), mes = (n) => (n * 22 / 1e9).toFixed(3) + " GB", M = Date.now().toString(36).slice(-5), hoje = new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
for (const l of ["directora", "sec-zango"]) {
  const a = await entrar(l, true), ea = { ...a.c }, ra = []; for (let i = 0; i < 4; i++) ra.push(await ler(a)); const m = ra.reduce((s, x) => s + x.gz, 0) / 4, mb = ra.reduce((s, x) => s + x.bruto, 0) / 4; await a.context().close();
  const diaA = { bruto: ea.bruto + mb * (DIA + FOCO), gz: ea.gz + m * (DIA + FOCO) };
  console.log(`${l} SEM a 020: entrada ${ea.n} pedidos, ${kb(ea.bruto)}, ${kb(ea.gz)} comprimido; cada actualização ${ra[0].pedidos} pedidos, ${kb(mb)}, ${kb(m)} comprimido, ${ra[3].ms} ms; dia ${kb(diaA.bruto)}, ${kb(diaA.gz)} comprimido; mês de 22 dias ${mes(diaA.bruto)}, ${mes(diaA.gz)} comprimido`);
  const d = l === "directora" ? null : await entrar("directora"), p = await entrar(l), ep = { ...p.c }, es = await p.evaluate(() => MidasData.estudantes().slice(0, 60)), nada = await ler(p), rs = []; let g = 0;
  const grava = async () => { const i = g++, e = es[i % es.length], k = "con" + M + l.slice(0, 3) + i, t = ["p", "f", "p", "m", "p", "f", "l", "p", "f", "p", "m", "r", "p", "f", "l"][i % 15];
    if (t === "p") await api("POST", "pagamentos", { id: k, dados: { id: k, recibo: "CON-" + k, estudanteId: e.id, estudanteNome: e.nome, matricula: e.matricula, curso: e.curso, unidade: e.unidade, data: hoje + "T09:00:00", emolumento: "Túnica", categoria: "Túnica", valorPago: 20000, formaPagamento: "Numerário", confirmado: true, funcionario: "Ensaio" } });
    if (t === "f") await api("PATCH", "estudantes?id=eq." + e.id, { dados: { ...e, observacao: "consumo " + i } });
    if (t === "m") await api("POST", "estudantes", { id: k, dados: { ...e, numMatricula: undefined, numEstudante: undefined, numero: undefined, id: k, nome: "TESTE Consumo " + k, matricula: "CON-" + k, bi: "0" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "LA0" + (10 + i % 90), contacto: "93" + String(Math.floor(Math.random() * 1e7)).padStart(7, "0") } });
    if (t === "l") await api("POST", "leads", { id: k, dados: { id: k, nome: "TESTE Consumo", telefone: "923000000", estado: "Novo" } }); if (t === "r") await api("POST", "registos", { id: k, dados: { id: k, tipo: "disciplina", nome: k, curso: e.curso, modulo: "1" } }); };
  for (let i = 0; i < DIA + FOCO; i++) { while (g < ((i + 1) * GRAVA) / (DIA + FOCO) && g < GRAVA) await grava(); rs.push(await p.evaluate(async () => { const t = performance.now(); await MidasSync.rehidratar(true, true); return performance.now() - t; })); }
  await sossego(p); rs.sort((x, y) => x - y); const c = { bruto: p.c.bruto, gz: p.c.gz };
  const certo = await p.evaluate(() => [MidasData.estudantes().length, MidasData.pagamentos().length]), q = await entrar(l, true), base = await q.evaluate(() => [MidasData.estudantes().length, MidasData.pagamentos().length]);
  console.log(`${l} COM a 020: entrada ${ep.n} pedidos, ${kb(ep.bruto)}, ${kb(ep.gz)} comprimido; sem mudanças ${nada.pedidos} pedido, ${nada.bruto} bytes; dia com ${g} gravações ${p.c.n} pedidos, ${kb(c.bruto)}, ${kb(c.gz)} comprimido; mês ${mes(c.bruto)}, ${mes(c.gz)} comprimido; actualização mediana ${Math.round(rs[rs.length >> 1])} ms, pior ${Math.round(rs.at(-1))} ms; no fim ${certo} no ecrã, ${base} na base`);
  console.log(`   ${certo.join() === base.join() ? "passa" : "FALHA"} ${l}: o ecrã acaba o dia igual à base · poupança ${(100 - (c.gz * 100) / diaA.gz).toFixed(1)}% comprimido`);
  await q.context().close(); await p.context().close(); if (d) await d.context().close();
}
await br.close();
