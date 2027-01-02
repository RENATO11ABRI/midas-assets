// Migração 020, só para uma RÉPLICA isolada: o ecrã que lê só o que mudou fica sempre igual ao que leria tudo de novo.
// Escritores e leitores em simultâneo, com transacções lentas, anuladas, eliminações, transferências e mudanças de permissão.
// Uso: PGHOST=… PGPORT=… node supabase/testes/020_leitura.mjs <base-modelo com a 020> [voltas]
import { spawn, execFileSync } from "node:child_process";
const MODELO = process.argv[2], VOLTAS = +(process.argv[3] || 60), DB = "lei" + Date.now();
const T = ["estudantes", "pagamentos", "fechos", "registos", "cursos", "emolumentos", "estagios", "leads", "mensagens"];
execFileSync("psql", ["-Xqc", `create database ${DB} template ${MODELO}`, "-d", "postgres"]); console.log("base", DB);
// Uma sessão aberta de cada vez, como uma ligação verdadeira.
function sessao(uid) {
  const p = spawn("sh", ["-c", `exec psql -XqAt -d ${DB} 2>&1`]); let buf = "", fila = [];
  p.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("§fim\n")) >= 0) { const r = buf.slice(0, i).trim(); buf = buf.slice(i + 5); fila.shift()(r); } });
  const s = { q: (sql, livre) => new Promise((ok, mal) => { fila.push((r) => (/^(ERROR|FATAL):/m.test(r) && !livre ? mal(new Error(sql.slice(0, 120) + " → " + r)) : ok(r))); p.stdin.write(sql + ";\n\\echo §fim\n"); }), fecha: () => p.stdin.end() };
  if (uid) s.q(`select set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',false); set role authenticated`);
  return s;
}
// O algoritmo do ecrã (docs/LEITURA_INCREMENTAL.md).
function leitor(s) {
  const L = { cache: {}, marca: null, bytes: 0, acertos: 0, completas: 0 };
  const j = async (sql) => { const r = await s.q(sql); L.bytes += r.length; return JSON.parse(r.split("\n").pop()); };
  const linha = (t, x) => L.cache[t].set(x.id, { m: x.m, r: x.r, d: x.d });
  const campos = "jsonb_build_object('id',id,'m',mudanca,'r',resumo,'d',dados)";
  async function tudo(t) { L.completas++; L.cache[t] = new Map(); for (let de = 0; ; de += 1000) { const l = await j(`select coalesce(jsonb_agg(x),'[]') from (select ${campos} x from ${t} order by criado_em,id offset ${de} limit 1000) y`); l.forEach((x) => linha(t, x)); if (l.length < 1000) return; } }
  L.ler = async () => {
    const r = await j(`select mudancas_desde(${L.marca ?? "null"})`);
    if (r.completo) { for (const t of T) await tudo(t); L.marca = r.marca; return; }
    for (const [t, x] of Object.entries(r.tabelas)) {
      if (x.reler) { await tudo(t); continue; }
      x.linhas.forEach((l) => linha(t, l));
      let sm = 0, sr = 0; L.cache[t].forEach((v) => { sm += v.m; sr += v.r; });
      if (L.cache[t].size === x.n && sm === x.sm && sr === x.sr) continue;
      L.acertos++;
      const ve = new Map(await j(`select ids_visiveis('${t}')`)), faltam = [];
      [...L.cache[t].keys()].forEach((id) => { if (!ve.has(id)) L.cache[t].delete(id); });
      ve.forEach((m, id) => { const c = L.cache[t].get(id); if (!c || c.m !== m) faltam.push(id); });
      for (let i = 0; i < faltam.length; i += 200) (await j(`select coalesce(jsonb_agg(${campos}),'[]') from ${t} where id in (${faltam.slice(i, i + 200).map((x) => `$i$${x}$i$`).join(",")})`)).forEach((l) => linha(t, l));
    }
    L.marca = r.marca;
  };
  const ord = (o) => (Array.isArray(o) ? o.map(ord) : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, ord(o[k])])) : o);
  L.igual = async () => { for (const t of T) {
    const v = JSON.parse((await s.q(`select coalesce(jsonb_object_agg(id,dados),'{}') from ${t}`)).split("\n").pop()), c = L.cache[t];
    if (Object.keys(v).length !== c.size) return `${t}: ${c.size} no ecrã, ${Object.keys(v).length} na base`;
    for (const id in v) if (!c.has(id) || JSON.stringify(ord(v[id])) !== JSON.stringify(ord(c.get(id).d))) return `${t}: ${id} diferente`; } return ""; };
  return L;
}
const dono = sessao(), pausa = (ms) => new Promise((r) => setTimeout(r, ms)), ao = (n) => Math.floor(Math.random() * n);
const QUEM = { directora: ["directora", ""], financeiro: ["financeiro", ""], viana: ["secretaria", "Viana"], cazenga: ["secretaria", "Cazenga"], coordenador: ["coordenador", ""], professor: ["professor", ""] };
const uid = Object.fromEntries(Object.keys(QUEM).map((k, i) => [k, `00000000-0000-4000-8000-00000020000${i}`]));
await dono.q(`update configuracoes set dados=dados||'{"unidades":["Zango 2","Viana","Cazenga"]}' where id=1`);
for (const k in QUEM) { await dono.q(`insert into auth.users(id,email) values('${uid[k]}','l20${k}@teste.local')`); await dono.q(`update perfis set ativo=true,perfil='${QUEM[k][0]}',unidade='${QUEM[k][1]}' where id='${uid[k]}'`); }
// As regras de negócio têm os seus próprios ensaios; aqui importa só a leitura, e por isso ficam desligadas. As duas da 020 ficam ligadas.
for (const t of T) for (const g of (await dono.q(`select tgname from pg_trigger where tgrelid='${t}'::regclass and not tgisinternal and tgname not like 'zz\\_%'`)).split("\n").filter(Boolean)) await dono.q(`alter table ${t} disable trigger ${g}`);
await dono.q(`insert into estudantes(id,dados) select 'e'||n, jsonb_build_object('id','e'||n,'nome','TESTE '||n,'unidade',(array['Viana','Cazenga','Zango 2'])[n%3+1]) from generate_series(1,1500) n`);
await dono.q(`insert into pagamentos(id,dados) select 'p'||n, jsonb_build_object('id','p'||n,'estudanteId','e'||(n%1500+1),'unidade',(array['Viana','Cazenga','Zango 2'])[(n%1500+1)%3+1],'valorPago',n) from generate_series(1,3000) n`);
let fim = false, feitas = 0, recusas = 0, n = 0;
async function escritor() { const s = sessao(); while (!fim) {
  const e = "e" + (1 + ao(1500)), p = "p" + (1 + ao(3000)), u = ["Viana", "Cazenga", "Zango 2"][ao(3)], k = "n" + ++n;
  const op = [() => `update estudantes set dados=dados||'{"nome":"TESTE ${k}"}' where id='${e}'`, () => `update estudantes set dados=dados||'{"unidade":"${u}"}' where id='${e}'`,
    () => `insert into pagamentos(id,dados) values('${k}','{"id":"${k}","estudanteId":"${e}","unidade":"${u}","valorPago":1}')`, () => `delete from pagamentos where id='${p}'`, () => `update pagamentos set dados=dados||'{"v":${n}}' where id='${p}'`,
    () => `insert into registos(id,dados) values('${k}','{"id":"${k}","tipo":"presenca","nome":"${k}"}')`, () => `delete from registos where id='n${ao(n)}'`, () => `insert into leads(id,dados) values('${k}','{"id":"${k}"}')`,
    () => `update registos set dados=dados||'{"v":${n}}' where id in (select id from registos order by random() limit 20)`][ao(9)];
  await s.q("begin"); for (let i = 1 + ao(3); i--;) { const a = await s.q(op(), true); if (/ERROR/.test(a)) recusas++; } if (ao(3) === 0) await pausa(ao(150)); await s.q(ao(6) ? "commit" : "rollback", true); feitas++; await pausa(ao(15)); } s.fecha(); }
let falhas = 0; const diz = (ok, x) => { if (!ok) falhas++; console.log(ok ? "ok " : "FALHA ", x); };
const fixos = [], livres = []; for (const k in QUEM) { fixos.push([k, sessao(uid[k])]); livres.push([k, sessao(uid[k])]); }
const lf = fixos.map(([k, s]) => [k, s, leitor(s)]), ll = livres.map(([k, s]) => [k, s, leitor(s)]);
const esc = [1, 2, 3, 4].map(escritor); let comparadas = 0, mau = "";
await Promise.all([
  // Leitura e comparação na mesma fotografia da base: têm de coincidir a cada volta.
  ...lf.map(async ([k, s, L]) => { for (let i = 0; i < VOLTAS && !mau; i++) { await s.q("begin isolation level repeatable read"); await L.ler(); const x = await L.igual(); await s.q("commit"); comparadas++; if (x) mau = `${k}, volta ${i}: ${x}`; await pausa(ao(40)); } }),
  // Como o ecrã verdadeiro: pedidos soltos, com gravações pelo meio.
  ...ll.map(async ([, , L]) => { for (let i = 0; i < VOLTAS; i++) { await L.ler(); await pausa(ao(40)); } })]);
fim = true; await Promise.all(esc);
diz(!mau, `${comparadas} comparações na mesma fotografia, ${feitas} transacções ${mau}`);
const todos = async (titulo) => { let m = ""; for (const [k, , L] of [...lf, ...ll]) { await L.ler(); const x = await L.igual(); if (x) m += ` ${k}: ${x};`; } diz(!m, titulo + m); };
await todos("no fim, os 12 ecrãs iguais à base");
await dono.q(`update perfis set unidade='Cazenga' where id='${uid.viana}'`); await todos("funcionária muda de unidade: deixa de ver a antiga e passa a ver a nova");
await dono.q(`update perfis set perfil='professor' where id='${uid.financeiro}'`); await todos("perfil baixado: deixa de ver os pagamentos");
await dono.q(`insert into registos(id,dados) select 'g'||n,'{"tipo":"presenca"}' from generate_series(1,1500) n`); await todos("1.500 linhas de uma vez: lê a tabela toda");
await dono.q("begin; delete from registos where id='g1'; insert into registos(id,dados) values('g1b','{\"tipo\":\"presenca\"}'); commit"); await todos("uma sai e outra entra na mesma transacção");
// Transacção aberta antes da leitura e fechada depois de várias leituras.
const lento = sessao(); await lento.q(`begin; update estudantes set dados=dados||'{"nome":"TESTE lento"}' where id='e7'`); for (let i = 0; i < 3; i++) { await dono.q(`update estudantes set dados=dados||'{"v":${i}}' where id='e8'`); await todos("com uma gravação por acabar, leitura " + (i + 1)); } await lento.q("commit"); lento.fecha(); await todos("gravação lenta acabada: aparece");
const D = lf[0][2]; let b = D.bytes; await D.ler(); diz(D.bytes - b < 200, `sem mudanças: ${D.bytes - b} bytes`);
b = D.bytes; await dono.q("update pagamentos set dados=dados||'{\"v\":0}' where id=(select min(id) from pagamentos)"); await D.ler(); diz(D.bytes - b < 1500, `um pagamento alterado: ${D.bytes - b} bytes`);
D.marca = 9e14; await D.ler(); diz(!(await D.igual()), "marca de outra base: lê tudo");
await dono.q("alter table pagamentos disable trigger user; update pagamentos set mudanca=8e14; alter table pagamentos enable trigger user"); D.marca = null; await D.ler(); await dono.q("insert into leads(id,dados) values('zz','{}')"); b = D.bytes; await D.ler(); diz(D.bytes - b < 1500 && !(await D.igual()), `cópia reposta com números mais altos: não relê (${D.bytes - b} bytes)`);
const fora = sessao("00000000-0000-4000-8000-0000000fffff"); diz(/Sessão sem perfil/.test(await fora.q("select mudancas_desde(1)", true)), "pedido sem perfil"); 
diz((await dono.q("select bool_and(not has_function_privilege('anon',f,'execute')) and not has_table_privilege('authenticated','mudancas','select') from unnest(array['mudancas_desde(bigint)','ids_visiveis(text)','tabelas_mudadas(bigint)']) f")) === "t", "sem sessão não se executa; o registo de mudanças não se lê");
console.log(JSON.stringify({ recusas, leitores: ll.map(([k, , L]) => [k, L.acertos, L.completas]) }));
[...fixos, ...livres].forEach(([, s]) => s.fecha()); dono.fecha(); fora.fecha(); console.log(falhas ? falhas + " FALHAS" : "tudo certo"); process.exitCode = falhas ? 1 : 0;
