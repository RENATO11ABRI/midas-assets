// N-85: a leitura por mudanças pode deixar as linhas por outra ordem na memória. As contas não podem depender disso.
// Abre a Direcção com as linhas pela ordem da base, ao contrário e baralhadas, e compara a conta de cada estudante e os 16 relatórios.
// Precisa de dados: correr testes-volume.mjs e testes-operacao-sessoes.mjs antes, na mesma base.   Uso: node supabase/staging/local/testes-ordem.mjs   Só na réplica.
import fs from "node:fs"; import { createRequire } from "node:module";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = process.env.BASE || "http://localhost:8790";
if (!/localhost|127\.0\.0\.1/.test(B)) throw new Error("só na réplica");
const { chromium } = createRequire(DIR + "/")("playwright-core"), conta = JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas.find((c) => c.login === "directora");
const br = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium", args: ["--no-proxy-server"] });
const baralha = (l) => { let s = 7; for (let i = l.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) % 2147483648; const j = s % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const ver = async (ordem) => { const p = await (await br.newContext({ locale: "pt-PT", timezoneId: "Africa/Luanda" })).newPage(); let mexidas = 0;
  await p.route(/rpc\/mudancas_desde/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: '{"code":"PGRST202"}' }));
  if (ordem) await p.route(/\/rest\/v1\/(estudantes|pagamentos|registos|leads|despesas|cursos|emolumentos|mensagens|estagios)\?/, async (r) => { if (r.request().method() !== "GET") return r.continue(); const x = await r.fetch(), l = await x.json().catch(() => null); if (!Array.isArray(l)) return r.fulfill({ response: x }); mexidas += l.length; return r.fulfill({ response: x, json: ordem(l) }); });
  await p.goto(B + "/"); await p.fill("#loginUser", conta.login); await p.fill("#loginPass", conta.senha); await p.click(".login-btn"); await p.waitForSelector("#app:not([hidden])", { timeout: 60000 }); await p.waitForTimeout(4000);
  const o = await p.evaluate(() => { const D = MidasData, c = {}, r = {}; D.estudantes().forEach((e) => { const x = D.contaCorrente(e); c[e.id] = [x.vencida, x.futuras, x.saldo, x.diferenca || 0].join("/") + " " + JSON.stringify(D.situacao(e)); });
    ["matriculas", "pagamentos", "estudantes", "receitasMes", "porCurso", "porCategoria", "porFormaPagamento", "porFuncionario", "porPeriodo", "porUnidade", "receitasUnidade", "numeracao", "dividas", "estagios", "certificados", "defesa"].forEach((t) => { const x = V.buildReport(t, "", ""); r[t] = JSON.stringify([x.rows.map((l) => JSON.stringify(l)).sort(), x.totals]); });
    return { c, r, n: [D.estudantes().length, D.pagamentos().length, D.registos("preco").length], v: Object.values(c).reduce((s, x) => s + Number(x.split("/")[0]), 0) }; });
  await p.context().close(); return { ...o, mexidas }; };
const a = await ver(null); let mau = 0; console.log("  estudantes, pagamentos e regras de preço: " + a.n.join(", ") + "; dívida vencida " + a.v + " Kz");
for (const [nome, f] of [["ao contrário", (l) => l.reverse()], ["baralhadas", baralha]]) { const b = await ver(f), c = Object.keys(a.c).filter((k) => a.c[k] !== b.c[k]), r = Object.keys(a.r).filter((k) => a.r[k] !== b.r[k]), ok = b.mexidas > 0 && !c.length && !r.length && b.v === a.v; if (!ok) mau++;
  console.log(ok ? "passa" : "FALHA", "linhas " + nome + ": dívida vencida " + b.v + " Kz; contas diferentes " + c.length + ", relatórios diferentes " + (r.join() || "nenhum")); if (c[0]) console.log("   " + c[0] + "\n    " + a.c[c[0]].slice(0, 400) + "\n    " + b.c[c[0]].slice(0, 400)); if (r[0]) { const x = JSON.parse(a.r[r[0]]), y = JSON.parse(b.r[r[0]]); console.log("   " + r[0] + " " + JSON.stringify([x[1], y[1], x[0].filter((l) => !y[0].includes(l)).slice(0, 2), y[0].filter((l) => !x[0].includes(l)).slice(0, 2)]).slice(0, 900)); } }
await br.close(); process.exit(mau ? 1 : 0);
