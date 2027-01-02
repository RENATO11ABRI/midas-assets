// Migração 021: a base recusa as mensalidades partidas exactamente como o ecrã (D.erroMensalidade, D._validarMensalidade), caso a caso e com os mesmos valores.
// Só para uma RÉPLICA isolada com 001 a 019 e 021. Dados fictícios; tudo é desfeito no fim (rollback).
// Correr: PGDATABASE=<replica> node supabase/testes/021_paridade.mjs [n.º de estudantes ao acaso] [semente]
// Corre duas vezes: com os preços guardados pela Direcção, e sem nenhum (o ecrã usa os de omissão, a base os da tabela de emolumentos).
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
let s = Number(process.argv[3] || 20270102), falhou = 0;
const ac = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const um = (l) => l[Math.floor(ac() * l.length)], sim = (p) => ac() < p;
const ymd = (d) => new Date(d.getTime() + 36e5).toISOString().slice(0, 10), dia = (n) => ymd(new Date(Date.now() + n * 864e5)), hora = (n) => dia(n) + "T" + um(["00:10:00", "08:10:00", "12:00:00", "23:40:00"]);
const q = (o) => "'" + JSON.stringify(o).replace(/'/g, "''") + "'::jsonb", num = (t) => (String(t).replace(/«[^»]*»/g, "").match(/\d[\d.\s\u00a0\u202f]*(?:,\d+)?/g) || []).map((x) => x.replace(/[.\s\u00a0\u202f]/g, "")).join("/");
const EMOL = [["Inscrição", 17500], ["Matrícula", 0], ["Propina", 0], ["Estágio de Observação", 22000], ["Estágio Preliminar", 35000], ["Estágio Curricular", 70000], ["Túnica", 20000], ["Aula Prática", 10000], ["Fascículo", 18000], ["Actualização de Módulo", 10000], ["Exame de Recurso", 5500], ["Segunda Chamada", 5500], ["Cartão de Estudante", 2500], ["Multa", 2000], ["Falta ao Estágio", 250], ["Mesa do Júri", 19999], ["Orientação", 0], ["Outros", 0]];

for (const comTabela of [true, false]) {
  const db = D.load(); ["cursos", "emolumentos", "estudantes", "pagamentos", "registos"].forEach((t) => { db[t] = []; });
  let n = 0; const id = (p) => "t021_" + p + ++n, por = (t, o) => { o.id = o.id || id(t[0]); db[t].push(o); return o; };
  db.settings.academico = comTabela
    ? { feriados: [dia(-20)], nMensalidades: 18, mesesPorModulo: 6, valorMulta: 2500, valorFalta: 300, descontoDelegado: 0.2, precos: { "Preliminar": 36000, "Uniforme": 21000, "Curricular": 70000, "Aula prática": 9000, "Observação": 0, "Inscrição": 18000, "Fascículo": 18000, "Actualização de módulo": 10000, "Exame de recurso": 5500, "Segunda chamada": 5500, "Segunda via do cartão": 2500 },
      historicoBase: [{ em: hora(-150), artigo: "Preliminar", antes: 30000, depois: 35000 }, { em: hora(-40), artigo: "Preliminar", antes: 35000, depois: 36000 }, { em: hora(-90), artigo: "Inscrição", antes: 15000, depois: 18000 }, { em: hora(-30), artigo: "Observação", antes: 22000, depois: 0 }] }
    : { confirmacaoObrigatoria: true };
  por("cursos", { id: "t021_A", nome: "T021 A", duracao: "18 meses", valorMensalidade: 12500, valorTotal: 242500, nomesAnteriores: ["T021 A antigo"] });
  por("cursos", { id: "t021_B", nome: "T021 B", duracao: "18 meses", valorMensalidade: 12500, valorInscricao: 16000, valorMatricula: 1500 });
  por("cursos", { id: "t021_C", nome: "T021 C", duracao: "18 meses", valorMensalidade: 0, valorTotal: 60000 });
  por("cursos", { id: "t021_D", nome: "T021 D", duracao: "6 meses", valorMensalidade: 15000, valorInscricao: 17500, valorTotal: 35000 });
  por("cursos", { id: "t021_E", nome: "T021 E", duracao: "4 semanas ou 8 sábados", valorInscricao: 17500 });
  EMOL.forEach(([nome, valor]) => por("emolumentos", { nome, categoria: nome, valor, estado: "ativo" }));
  const preco = (o) => por("registos", Object.assign({ tipo: "preco", estado: "Confirmado", vigenteDe: dia(-400), confirmadoEm: hora(-400), confirmadoPor: "TESTE" }, o));
  preco({ artigo: "Mensalidade", cursoId: "t021_C", valor: 11000, unidade: "Viana" });
  preco({ artigo: "Mensalidade", cursoId: "t021_C", valor: 9000, modulo: "3" });
  preco({ artigo: "Preliminar", cursoId: "t021_B", valor: 32000, vigenteDe: dia(-100), confirmadoEm: hora(-95) });
  preco({ artigo: "Preliminar", valor: 33000, unidade: "Viana", vigenteAte: dia(-10) });
  preco({ artigo: "Curricular", valor: 65000, geracao: "Midas26" }); preco({ artigo: "Curricular", valor: 60000, modulo: "2", vigenteDe: dia(-60) });
  preco({ artigo: "Uniforme", valor: 15000, cursoId: "t021_A", revogadoEm: hora(-50), revogadoDesde: dia(-50) }); preco({ artigo: "Uniforme", valor: 1, estado: "Por confirmar" });
  preco({ artigo: "Inscrição", valor: 12000, cursoId: "t021_E", vigenteDe: dia(-30), confirmadoEm: hora(-30) });
  const TEXTOS = ["Inscrição", "Matrícula", "Inscrição e matrícula", "Estágio de Observação", "Estágio Preliminar", "Estágio  curricular", "Estágio", "Uniforme", "Túnica", "Bata", "Aula Prática", "Aulas práticas", "Fascículo", "Actualização de Módulo", "Exame de Recurso", "Segunda Chamada", "Cartão de Estudante", "Multa", "Falta ao Estágio", "Mesa do Júri", "Outros", "Propina", "Dívida anterior", "Orientação", "Artigo que não existe"];
  const VAL = [250, 300, 600, 1000, 2000, 2500, 4000, 5000, 5500, 9000, 10000, 11000, 12000, 15000, 17500, 18000, 20000, 21000, 22000, 30000, 32000, 35000, 36000, 45000, 60000, 70000, 90000, 150000];
  const linha = () => { const t = um(TEXTOS), e = EMOL.find((x) => x[0] === t), emo = e && sim(0.5) ? db.emolumentos.find((x) => x.nome === t) : null; return { emolumentoId: emo ? emo.id : undefined, categoria: sim(0.8) ? t : "", emolumento: t, valorPago: um(VAL) }; };
  for (let i = 0; i < N; i++) {
    const ini = -Math.floor(ac() * 400), e = por("estudantes", { nome: "TESTE", curso: um(["T021 A", "T021 A", "T021 A antigo", "T021 B", "T021 C", "T021 D", "T021 E", "T021 Z", ""]), unidade: um(["Zango 2", "Viana"]), estado: um(["ativo", "ativo", "ativo", "activo", "", "suspenso"]), modulo: um(["1", "2", "3", ""]), inicioAulas: sim(0.8) ? dia(ini) : "", dataMatricula: sim(0.9) ? dia(ini - 9) : "" });
    if (sim(0.25)) e.delegado = true; if (sim(0.2)) e.geracao = um(["midas26", "Midas25"]); if (sim(0.08)) e.trancadoEm = dia(ini + Math.floor(ac() * 200));
    if (sim(0.3)) preco(Object.assign({ artigo: um(["Preliminar", "Curricular", "Observação", "Uniforme", "Inscrição", "Aula prática"]), estudanteId: e.id, motivo: "TESTE bolsa", vigenteDe: dia(um([-300, -5, 5])), confirmadoEm: hora(-5) }, sim(0.5) ? { desconto: um([10, 33, 50, 100]) } : { valor: um([0, 7000, 20000]) }));
    if (sim(0.6)) for (let k = 0, m = Math.floor(-ini / 30.4) + um([-1, 0, 0, 1]); k < m; k++) por("pagamentos", { estudanteId: e.id, categoria: "Propina", emolumento: "Mensalidade", valorPago: 12500, data: hora(Math.min(0, ini + 30 * k)), confirmado: !sim(0.05) });
    for (let k = 0; k < um([0, 1, 2, 3, 4]); k++) {
      const its = sim(0.2) ? [linha(), linha()] : null, l = linha(), p = { estudanteId: e.id, data: sim(0.03) ? "" : sim(0.1) ? dia(-Math.floor(ac() * 200)) : hora(-Math.floor(ac() * 200)), recibo: "R018-" + n, confirmado: !sim(0.25) };
      Object.assign(p, its ? { itens: its, emolumento: "Vários", valorPago: its[0].valorPago + its[1].valorPago } : l);
      if (sim(0.12)) { p.anulado = true; p.valorPago = 0; if (its) its.forEach((x) => { x.valorPago = 0; }); }
      por("pagamentos", p); if (sim(0.15)) por("registos", { tipo: "devolucao", estudanteId: e.id, reciboOrigem: " " + p.recibo.toLowerCase(), valor: um([5000, 10000, 35000]) });
    }
    if (sim(0.15)) por("registos", { tipo: "excepcao", estudanteId: e.id, activa: um(["sim", true, false]), autorizadoPor: um(["Director", "Director", ""]), nota: um(["TESTE", "TESTE", ""]), ate: um(["", dia(-1), dia(0), dia(40)]) });
  }
  const casos = []; db.estudantes.forEach((e) => { const pl = D.mensalidadesAPagar(e, ""), ok = pl ? pl.reduce((l, x) => l.concat((l[l.length - 1] || 0) + x.valor), []) : [];
    for (let k = 0; k < 6; k++) casos.push({ e, v: sim(0.5) && ok.length ? um(ok.slice(0, 4).concat(ok[ok.length - 1])) : um([1000, 6250, 9000, 11000, 12500, 15000, 24000, 25000, 30000, 37500, 50000, 100000, 300000]) }); });
  let sql = "\\set ON_ERROR_STOP 1\nbegin;\nset local session_replication_role = replica;\ndelete from public.estudantes; delete from public.pagamentos; delete from public.registos; delete from public.cursos; delete from public.emolumentos;\n" +
    `insert into public.configuracoes(id,dados) values (1, ${q({ settings: { academico: db.settings.academico } })}) on conflict (id) do update set dados = excluded.dados;\n`;
  for (const t of ["cursos", "emolumentos", "estudantes", "pagamentos", "registos"]) for (let i = 0; i < db[t].length; i += 500)
    sql += `insert into public.${t}(id,dados,criado_em) values ` + db[t].slice(i, i + 500).map((o, k) => `('${o.id}',${q(o)},'2020-01-01'::timestamptz + ${i + k} * interval '1 second')`).join(",") + ";\n";
  sql += "analyze public.estudantes; analyze public.pagamentos; analyze public.registos;\ncreate temp table c(n int, e text, p jsonb);\n";
  for (let i = 0; i < casos.length; i += 500) sql += "insert into c values " + casos.slice(i, i + 500).map((c, k) => `(${i + k},'${c.e.id}',${q({ categoria: "Propina", emolumento: "Mensalidade", valorPago: c.v })})`).join(",") + ";\n";
  sql += "select 'P|' || n || '|' || public.erro_mensalidade(x.dados || jsonb_build_object('id', x.id), p) from c join public.estudantes x on x.id = c.e;\nrollback;\n";
  const f = join(mkdtempSync(join(tmpdir(), "t021-")), "p.sql"); writeFileSync(f, sql);
  const obt = {}; execFileSync("psql", ["-XqAt", "-f", f], { maxBuffer: 1 << 28 }).toString().trim().split("\n").forEach((l) => { const c = l.split("|"); if (c[0] === "P") obt[c[1]] = c[2]; });
  let mal = 0, rec = 0;
  casos.forEach((c, i) => { const a = D._validarMensalidade(c.e, [{ categoria: "Propina", emolumento: "Mensalidade", valorPago: c.v }], "", "").erro.replace(/; duas são.*/, "."), b = obt[i]; if (a) rec++;
    if (b === undefined || !!a !== !!b || num(a) !== num(b)) { if (++mal <= 8) console.log("DIFERENTE", JSON.stringify({ ecra: a, base: b, v: c.v, e: c.e, pags: D.pagamentosDeEstudante(c.e.id) })); } });
  console.log(`${mal ? "FALHA" : "TUDO CERTO"} (${comTabela ? "preços da Direcção" : "preços de omissão"}): ${casos.length} pagamentos, ${rec} recusados; ${mal} diferenças.`); falhou += mal;
}
process.exit(falhou ? 1 : 0);
