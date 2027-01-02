// Migração 017, só para uma RÉPLICA isolada. Dívida e pagamentos iguais depois de mudar o nome do curso, da unidade e da turma, pelas contas do próprio sistema.
// Uso: PGHOST=… PGPORT=… node supabase/testes/017_volume.cjs 500 10000 <base-modelo>   |   CENARIO=estabilidade ANULA=1 node … 500 0 <base-modelo> (47.115.000 Kz a 1 Jan 2027)
// 1 Jan 2027: 500/10.000, 2.000/40.000 e 5.000/100.000: 0 contas diferentes, pagamentos iguais; o curso com 5.000 estudantes muda em 1,2 s.
const { execFileSync } = require("child_process"), R = require("path").join(__dirname, "../../js/");
const NE = +process.argv[2], NP = +process.argv[3], MODELO = process.argv[4], DB = "vol" + Date.now(), E = { ...process.env };
const sql = (q, db = DB) => execFileSync("psql", ["-Xqt", "-A", "-v", "ON_ERROR_STOP=1", "-d", db], { input: q, env: E, maxBuffer: 1 << 30 }).toString().trim();
sql(`create database ${DB} template ${MODELO}`, "postgres"); console.log("base", DB);
const M = "v", A = "Curso TESTE Volume", UN = ["Zango 2", "Viana", "Cazenga"], mes = (k) => `2026-${String(7 + k).padStart(2, "0")}`;
const es = Array.from({ length: NE }, (_, i) => { const id = `est_${M}_${i}`; return { id, dados: { id, nome: `TESTE Volume N${i}`, bi: `1234${String(i).padStart(5, "0")}LA0${10 + i % 90}`, curso: A, unidade: UN[i % 3], turma: i % 3 === 1 && i < 300 ? "Turma V" : "", periodo: ["Manhã", "Tarde", "Noite"][i % 3], estado: "ativo", matricula: `VOL-${i}`, inicioAulas: "2026-07-01", dataMatricula: mes(i % 6) + "-05", contacto: "92" + String(1e6 + i).slice(-7) } }; });
const ART = [["Túnica", 20000], ["Aula Prática", 10000], ["Fascículo", 18000], ["Estágio de Observação", 22000], ["Exame de Recurso", 5500], ["Segunda Chamada", 5500], ["Estágio Preliminar", 35000], ["Certificado de Participação", 1000], ["Mesa do Júri", 19999]];
const EST = process.env.CENARIO === "estabilidade", hoje = new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
if (EST) es.forEach((e) => Object.assign(e.dados, { dataMatricula: "2026-07-01" }));
const pg = EST ? es.flatMap((e, i) => Array.from({ length: i % 3 }, (_, k) => ({ id: `pag_${M}_${i}_${k}`, dados: { id: `pag_${M}_${i}_${k}`, recibo: `TST-${i}-${k}`, estudanteId: e.id, estudanteNome: e.dados.nome, curso: A, unidade: "Zango 2", data: hoje + "T09:00:00", emolumento: k ? "Propina" : "Inscrição", categoria: k ? "Propina" : "Inscrição", valorPago: k ? 12500 : 17500, mesReferencia: "2026-07", formaPagamento: "Numerário", confirmado: true, importado: true, lote: "E" } }))) : Array.from({ length: NP }, (_, n) => { const i = n % NE, k = Math.floor(n / NE), e = es[i].dados, a = k === 0 ? ["Inscrição", 17500] : k <= i % 6 ? ["Propina", 12500] : ART[(i + k) % ART.length], an = n % 50 === 49; return { id: `pag_${M}_${n}`, dados: { id: `pag_${M}_${n}`, recibo: `VOL-${n}`, estudanteId: e.id, estudanteNome: e.nome, matricula: e.matricula, curso: A, unidade: e.unidade, data: `${mes(n % 6)}-${String(1 + n % 28).padStart(2, "0")}T09:00:00`, emolumento: a[0], categoria: a[0], valorPago: an ? 0 : a[1], ...(an ? { anulado: true, valorOriginal: a[1], motivoAnulacao: "Anulado no ensaio de volume", anuladoPor: "TESTE" } : {}), mesReferencia: a[0] === "Propina" ? mes(k - 1) : "", formaPagamento: "TPA", funcionario: "TESTE", confirmado: true, importado: true, lote: "VOL" } }; });
if (EST && process.env.ANULA) { const p = pg.find((x) => x.id === `pag_${M}_1_0`).dados; Object.assign(p, { anulado: true, valorOriginal: p.valorPago, valorPago: 0, motivoAnulacao: "Anulado no ensaio", anuladoPor: "TESTE" }); }
const ins = (t, l) => { for (let i = 0; i < l.length; i += 5000) sql(`insert into ${t}(id,dados) select x->>'id', x->'dados' from jsonb_array_elements($J$${JSON.stringify(l.slice(i, i + 5000))}$J$::jsonb) x;`); };
sql(`insert into auth.users(id,email) values ('00000000-0000-4000-8000-0000000170f1','v17@teste.local'); update perfis set ativo=true, perfil='directora' where id='00000000-0000-4000-8000-0000000170f1';
update configuracoes set dados=dados||'{"unidades":["Zango 2","Viana","Cazenga"]}' where id=1;
insert into cursos(id,dados) values ('crs_vol','${JSON.stringify({ id: "crs_vol", nome: A, tipo: "Médio", duracao: "18 Meses", estado: "ativo", valorMensalidade: 12500 })}');
insert into registos(id,dados) values ('tv','{"tipo":"turma","nome":"Turma V","curso":"${A}","unidade":"Viana"}');`);
ins("estudantes", es); ins("pagamentos", pg); sql("analyze");
const w = (global.window = {}), s = {}; w.localStorage = { getItem: (k) => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); }, removeItem: (k) => { delete s[k]; }, clear() {} }; w.sessionStorage = w.localStorage; w.addEventListener = () => {};
["data", "utils"].forEach((f) => require(R + f + ".js")); w.MidasCobranca = require(R + "cobranca.js"); w.MidasPrecos = require(R + "precos.js"); w.MidasFinancas = require(R + "financas.js"); w.MidasRegras = w.MidasRegras || require(R + "regras.js");
["academico-data", "perfis", "precos-app"].forEach((f) => require(R + f + ".js")); const D = w.MidasData; w.MidasPerfil._forcado = { perfil: "admin", nome: "TESTE", unidade: "" };
const ler = (t) => JSON.parse(sql(`select coalesce(jsonb_agg(dados||jsonb_build_object('id',id)),'[]') from ${t} where id like '%\\_v\\_%' or id in ('crs_vol','tv')`));
const contas = () => { const db = D.load(); db.estudantes = ler("estudantes"); db.pagamentos = ler("pagamentos"); db.cursos = ler("cursos"); db.registos = ler("registos"); if (D.save) D.save(db);
  const o = {}; D.estudantes().forEach((e) => { const x = D.contaCorrente(e); o[e.id] = [x.vencida, x.futuras, x.saldo, x.diferenca || 0].join("/"); }); return o; };
const soma = (o) => Object.values(o).reduce((a, x) => a + +x.split("/")[0], 0), igual = (a, b) => Object.keys(a).filter((k) => a[k] !== b[k]).length;
const pags = () => sql("select count(*)||' '||md5(string_agg(id||dados::text,'' order by id)) from pagamentos");
const como = (q) => { const t = Date.now(), r = sql(`select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-0000000170f1","role":"authenticated"}',false); set role authenticated; ${q}`).split("\n").pop(); return r + "  " + ((Date.now() - t) / 1000).toFixed(2) + " s"; };
const a = contas(), p = pags(); console.log(Object.keys(a).length, "estudantes,", p.split(" ")[0], "pagamentos, dívida vencida", soma(a), "Kz");
const passo = (n, q) => { const r = como(q), b = contas(); console.log(n, r, "| dívida", soma(b), "Kz | contas diferentes", igual(a, b), "| pagamentos iguais", pags() === p); };
passo("curso:", `select renomear('curso','crs_vol','${A} Renomeado')`);
passo("unidade:", `select renomear('unidade',(select id from unidades where nome='Viana'),'Viana Vila')`);
passo("turma:", `select renomear('turma','tv','Turma V Nova')`);
passo("gravar turma:", `select gravar_turma('{"id":"tv","nome":"Turma V Final"}', (select array_agg(id) from estudantes where dados->>'turma'='Turma V Nova'))`);
console.log("fichas no curso novo", sql(`select count(*) from estudantes where dados->>'curso'='${A} Renomeado' and dados->>'cursoId'='crs_vol'`), "| na unidade nova", sql(`select count(*) from estudantes where dados->>'unidade'='Viana Vila'`));
