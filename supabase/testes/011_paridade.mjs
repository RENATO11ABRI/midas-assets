// Migração 011: acesso_aulas dá o mesmo que o ecrã da Direcção (D.situacao e D.praticasDe), estudante a estudante.
// Só para uma RÉPLICA isolada com 001 a 011. Dados fictícios; tudo é desfeito no fim (rollback).
// Correr: PGDATABASE=<replica> node supabase/testes/011_paridade.mjs [n.º de estudantes ao acaso] [semente]
process.env.TZ = "Africa/Luanda";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const require = createRequire(import.meta.url), w = (globalThis.window = {}), mem = {};
w.localStorage = w.sessionStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; }, clear() {} };
w.addEventListener = () => {};
const js = (f) => require("../../js/" + f + ".js");
js("data"); js("utils"); w.MidasCobranca = js("cobranca"); w.MidasPrecos = js("precos"); w.MidasFinancas = js("financas"); w.MidasRegras = w.MidasRegras || js("regras"); js("academico-data");
const D = w.MidasData, N = Number(process.argv[2] || 600);
let s = Number(process.argv[3] || 20270101);
const ac = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const um = (l) => l[Math.floor(ac() * l.length)], sim = (p) => ac() < p;
const ymd = (d) => new Date(d.getTime() + 36e5).toISOString().slice(0, 10), dia = (n) => ymd(new Date(Date.now() + n * 864e5)), hora = (n) => dia(n) + "T" + um(["08:10:00", "12:00:00", "23:40:00"]);

const db = D.load(); ["cursos", "emolumentos", "estudantes", "pagamentos", "registos"].forEach((t) => { db[t] = []; });
db.settings.academico = { feriados: [dia(-20), "2026-11-10", "2026-12-10"], nMensalidades: 18, mesesPorModulo: 6 };
let n = 0; const id = (p) => "t011_" + p + ++n;
const por = (t, o) => { o.id = o.id || id(t[0]); db[t].push(o); return o; };
por("cursos", { id: "t011_A", nome: "T011 A", duracao: "18 meses", valorMensalidade: 12500 });
por("cursos", { id: "t011_B", nome: "T011 B", duracao: "18 Meses", valorMensalidade: 13500, vigenteDesde: dia(-60), historicoPrecos: [{ em: hora(-200), antes: { valorMensalidade: 11000, vigenteDesde: "" } }, { em: hora(-70), antes: { valorMensalidade: 12500, vigenteDesde: dia(-200) } }] });
por("cursos", { id: "t011_C", nome: "T011 C", duracao: "18 meses", valorMensalidade: 0 });
por("cursos", { id: "t011_D", nome: "T011 D", duracao: "6 meses", valorMensalidade: 15000 });
por("cursos", { id: "t011_E", nome: "T011 E", duracao: "18 meses", valorMensalidade: 12500 });
por("emolumentos", { nome: "Aula Prática", valor: 10000, estado: "ativo" });
por("emolumentos", { nome: "Aula prática", curso: "T011 B", valor: 8000, estado: "ativo" });
por("emolumentos", { nome: "Aula Prática", curso: "T011 E", valor: 5000, estado: "inativo" });
const preco = (o) => por("registos", Object.assign({ tipo: "preco", estado: "Confirmado", vigenteDe: dia(-400), confirmadoEm: hora(-400), confirmadoPor: "TESTE" }, o));
preco({ cursoId: "t011_E", valor: 14000, vigenteDe: dia(-150), confirmadoEm: hora(-120) });
preco({ cursoId: "t011_E", valor: 9000, unidade: "Viana" });
preco({ cursoId: "t011_E", valor: 10000, geracao: "Midas26", modulo: "1" });
preco({ cursoId: "t011_E", valor: 16000, modulo: "2", vigenteAte: dia(-40) });
preco({ cursoId: "t011_E", valor: 20000, unidade: "Cazenga", revogadoEm: hora(-90), revogadoDesde: dia(-90), revogadoPor: "TESTE", motivoRevogacao: "TESTE de revogação" });
preco({ cursoId: "t011_E", valor: 1, estado: "Por confirmar", vigenteDe: dia(-5) });
preco({ cursoId: "t011_C", valor: 12000, unidade: "Viana" });
preco({ cursoId: "t011_A", artigo: "Uniforme", valor: 20000 });
for (let i = 0; i < 40; i++) por("registos", { tipo: "pratica", turma: "T" + (i % 4), data: dia(-Math.floor(ac() * 300)) });

const pag = (e, cat, valor, d, o) => por("pagamentos", Object.assign({ estudanteId: e.id, unidade: e.unidade, categoria: cat, emolumento: cat === "Propina" ? "Mensalidade" : cat, valorPago: valor, data: d, confirmado: true }, o));
const est = (o) => por("estudantes", Object.assign({ nome: "TESTE", curso: "T011 A", unidade: "Zango 2", turma: "T0", estado: "ativo", inicioAulas: dia(-100) }, o));
// Casos com nome, pedidos na matriz.
const caso = {};
caso["sem pagar"] = est(); caso["em dia"] = est(); pag(caso["em dia"], "Propina", 12500 * 6, hora(-50));
caso["excepção da Direcção"] = est(); por("registos", { tipo: "excepcao", estudanteId: caso["excepção da Direcção"].id, activa: "sim", autorizadoPor: "Director", nota: "TESTE" });
caso["excepção desligada"] = est(); por("registos", { tipo: "excepcao", estudanteId: caso["excepção desligada"].id, activa: false, autorizadoPor: "Director", nota: "TESTE" });
[["excepção vencida ontem", -1], ["excepção a vencer hoje", 0], ["excepção por vencer", 30]].forEach(([k, d]) => { caso[k] = est(); por("registos", { tipo: "excepcao", estudanteId: caso[k].id, activa: "sim", autorizadoPor: "Director", nota: "TESTE", ate: dia(d) }); });
caso["curso de 6 meses"] = est({ curso: "T011 D" });
caso["pagamento anulado"] = est(); pag(caso["pagamento anulado"], "Propina", 0, hora(-50), { anulado: true, valorOriginal: 75000, motivoAnulacao: "TESTE engano" });
caso["por confirmar"] = est(); pag(caso["por confirmar"], "Propina", 12500 * 6, hora(-50), { confirmado: false });
caso["preço por configurar"] = est({ curso: "T011 C" }); caso["matrícula trancada"] = est({ trancadoEm: dia(-95) });
caso["prática por confirmar"] = est(); pag(caso["prática por confirmar"], "Aula Prática", 90000, hora(-50), { confirmado: false });
caso["prática paga"] = est({ turma: "sem aulas" }); pag(caso["prática paga"], "Aula Prática", 8500, hora(-50));
caso["sem data de início"] = est({ inicioAulas: "", dataMatricula: "" }); caso["curso fora do catálogo"] = est({ curso: "T011 Z" });

for (let i = 0; i < N; i++) {
  const ini = -Math.floor(ac() * 620) + 20, e = est({ curso: um(["T011 A", "T011 B", "T011 C", "T011 D", "T011 E", "T011 E", "T011 Z", ""]), unidade: um(["Zango 2", "Viana", "Cazenga"]), turma: um(["T0", "T1", "T2", "T3", ""]), periodo: "Manhã", inicioAulas: sim(0.9) ? dia(ini) : "", dataMatricula: dia(ini - 9) });
  if (sim(0.1)) e.trancadoEm = dia(ini + Math.floor(ac() * 300)); if (sim(0.2)) e.geracao = um(["midas26", "Midas25"]); if (sim(0.2)) e.moduloDesde = dia(-100); if (sim(0.1)) e.delegado = true;
  if (sim(0.12) && e.curso === "T011 E") preco(Object.assign({ cursoId: "t011_E", estudanteId: e.id, motivo: "TESTE bolsa", vigenteDe: dia(um([-500, -60])), confirmadoEm: hora(-60) }, sim(0.5) ? { desconto: um([15, 33, 50, 100]) } : { valor: um([0, 7000]) }));
  const meses = Math.max(0, Math.floor(-ini / 30.4)), alvo = meses + um([-3, -1, -1, 0, 0, 0, 1]), u = um([9000, 12500, 12500, 13500, 14000]);
  for (let k = 0; k < alvo;) { const q = um([1, 1, 2, 3]), d = hora(Math.min(0, ini + 30 * k + Math.floor(ac() * 40))), fora = { confirmado: !sim(0.12) }; if (sim(0.06)) Object.assign(fora, { anulado: true, valorOriginal: 1, motivoAnulacao: "TESTE engano" });
    if (sim(0.15)) pag(e, "Vários", u * q + 20000, d, Object.assign({ itens: [{ categoria: "Propina", emolumento: "Mensalidade", valorPago: u * q }, { categoria: "Uniforme", emolumento: "Túnica", valorPago: 10000 }, { categoria: "Aula Prática", emolumento: "", valorPago: 10000 }] }, fora));
    else pag(e, sim(0.05) ? "Multa de mensalidade" : "Propina", fora.anulado ? 0 : u * q, d, fora); k += q; }
  for (let k = 0; k < um([0, 0, 1, 2, 5]); k++) pag(e, "Aula Prática", um([10000, 8500, 20000, 8000, 4000]), hora(-Math.floor(ac() * 200)), { confirmado: !sim(0.2) });
  if (sim(0.2)) por("registos", { tipo: "presenca", contexto: "pratica", refId: um(db.registos.filter((r) => r.tipo === "pratica")).id, estudanteId: e.id, estado: "presente" });
  if (sim(0.05)) por("registos", { tipo: "excepcao", estudanteId: e.id, activa: um(["sim", true, false]), autorizadoPor: um(["Director", ""]), nota: "TESTE", ate: um(["", "", dia(-1), dia(0), dia(40)]) });
}

// A mesma situação na base, lida por um delegado.
const datas = [dia(0), dia(-45), dia(-120)], q = (o) => "'" + JSON.stringify(o).replace(/'/g, "''") + "'::jsonb";
let sql = "\\set ON_ERROR_STOP 1\nbegin;\nset local session_replication_role = replica;\ndelete from public.estudantes; delete from public.pagamentos; delete from public.registos; delete from public.cursos; delete from public.emolumentos;\n" +
  `insert into public.configuracoes(id,dados) values (1, ${q({ settings: { academico: db.settings.academico } })}) on conflict (id) do update set dados = excluded.dados;\n` +
  "insert into public.perfis(id,nome,perfil,ativo) values ('00000000-0000-4000-8000-000000011001','TESTE delegado','delegado',true);\n";
for (const t of ["cursos", "emolumentos", "estudantes", "pagamentos", "registos"]) for (let i = 0; i < db[t].length; i += 500)
  sql += `insert into public.${t}(id,dados,criado_em) values ` + db[t].slice(i, i + 500).map((o, k) => `('${o.id}',${q(o)},'2020-01-01'::timestamptz + ${i + k} * interval '1 second')`).join(",") + ";\n";
sql += "analyze public.estudantes; analyze public.pagamentos; analyze public.registos;\nset local session_replication_role = origin;\nset local role authenticated;\nselect set_config('request.jwt.claims','{\"sub\":\"00000000-0000-4000-8000-000000011001\",\"role\":\"authenticated\"}',true) \\g /dev/null\n";
datas.forEach((d) => { sql += `select clock_timestamp() as t0 \\gset a_\nselect '${d}' || '|' || id || '|' || aulas_bloqueadas || '|' || praticas_livres from public.acesso_aulas('${d}');\nselect 'TEMPO|' || round(extract(epoch from clock_timestamp() - :'a_t0'::timestamptz) * 1000);\n`; });
sql += "rollback;\n";
const f = join(mkdtempSync(join(tmpdir(), "t011-")), "p.sql"); writeFileSync(f, sql);
const sai = execFileSync("psql", ["-XqAt", "-f", f], { maxBuffer: 1 << 28 }).toString().trim().split("\n");
const obt = {}; sai.forEach((l) => { const c = l.split("|"); if (c.length === 4) obt[c[0] + c[1]] = c[2] + "|" + c[3]; });
let mal = 0, total = 0; const conta = {};
D.emLote(() => datas.forEach((d) => db.estudantes.forEach((e) => {
  const esp = D.situacao(e).bloqueios.aulas + "|" + D.praticasDe(e, d).livre; total++; conta[esp] = (conta[esp] || 0) + 1;
  if (obt[d + e.id] !== esp && ++mal <= 8) console.log("DIFERENTE", d, e.id, e.curso, "ecrã", esp, "base", obt[d + e.id], JSON.stringify(e), JSON.stringify(D.pagamentosDeEstudante(e.id).map((p) => [p.data, p.valorPago, p.confirmado, p.anulado])));
})));
Object.keys(caso).forEach((k) => console.log("caso", k.padEnd(24), "impedido|práticas pagas =", obt[datas[0] + caso[k].id]));
console.log("combinações", JSON.stringify(conta), "· tempo por chamada (ms)", sai.filter((l) => l.startsWith("TEMPO")).map((l) => l.slice(6)).join(", "));
console.log(mal ? `FALHA: ${mal} diferenças em ${total}` : `TUDO CERTO: ${total} comparações iguais (${db.estudantes.length} estudantes, ${datas.length} datas).`);
process.exit(mal ? 1 : 0);
