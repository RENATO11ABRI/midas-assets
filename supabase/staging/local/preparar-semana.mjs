// Base LOCAL mínima para testes-semana.mjs: as 16 contas fictícias, as unidades e um curso de 18 meses, como no midas-staging.
// Uso: depois de arrancar.sh numa base nova, node supabase/staging/local/preparar-semana.mjs
import fs from "node:fs";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = "http://localhost:8790";
const E = Object.fromEntries(fs.readFileSync(DIR + "/env", "utf8").trim().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const pede = async (u, t, c) => { const r = await fetch(B + u, { method: "POST", headers: { apikey: E.ANON, Authorization: "Bearer " + t, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(c) }); return [r.status, await r.json().catch(() => null)]; };
let c; for (let i = 0; i < 20 && !c?.[1]?.contas; i++) { c = await pede("/functions/v1/staging-contas", E.ANON, { chave: E.CHAVE }).catch(() => null); if (!c?.[1]?.contas) await new Promise((r) => setTimeout(r, 1000)); }
if (!c[1].contas || c[1].contas.some((x) => x.erro)) { console.error("Precisa de uma base nova (arrancar.sh limpar; arrancar.sh)."); process.exit(1); }
fs.writeFileSync(DIR + "/contas.json", JSON.stringify(c[1]), { mode: 0o600 });
const a = await pede("/rest/v1/configuracoes", E.SERVICE, [{ id: 1, dados: { unidades: ["Zango 2", "Viana", "Cazenga"], settings: { instituicao: "Grupo Midas Angola (TESTE)", academico: { confirmacaoObrigatoria: true } } } }]);
const b = await pede("/rest/v1/cursos", E.SERVICE, [{ id: "curso_teste", dados: { id: "curso_teste", nome: "Enfermagem TESTE", tipo: "Médio", duracao: "18 meses", valorInscricao: 17500, valorMatricula: 0, valorMensalidade: 12500, valorTotal: 242500, ativo: true } }]);
console.log("Pronto:", a[0], b[0]);
