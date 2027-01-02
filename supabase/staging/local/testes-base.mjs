// Testes de permissões, persistência e simultaneidade na base de testes LOCAL, com sessões reais de cada perfil.
// Uso (depois de arrancar.sh): node supabase/staging/local/testes-base.mjs [ficheiro-de-resultados.md]
// Só dados fictícios. As senhas ficam em /tmp/midas-testes/contas.json, fora do repositório.
import fs from "node:fs";
const DIR = process.env.MIDAS_TESTES_DIR || "/tmp/midas-testes", B = "http://localhost:8790";
const E = Object.fromEntries(fs.readFileSync(DIR + "/env", "utf8").trim().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const res = [];
function ok(id, nome, cond, obtido) { res.push({ id, nome, ok: !!cond, obtido: cond ? "" : JSON.stringify(obtido)?.slice(0, 220) }); }
async function http(metodo, url, token, corpo, h = {}) {
  const bin = corpo instanceof Uint8Array;
  const r = await fetch(B + url, { method: metodo, headers: { apikey: E.ANON, Authorization: "Bearer " + (token || E.ANON), ...(bin ? {} : { "Content-Type": "application/json" }), ...h }, body: corpo == null ? undefined : bin ? corpo : JSON.stringify(corpo) });
  const t = await r.text(); let j = t; try { j = JSON.parse(t); } catch { /* texto */ } return { s: r.status, j };
}
const rpc = (f, t, c = {}) => http("POST", "/rest/v1/rpc/" + f, t, c);
const ler = (tab, t, q = "select=*") => http("GET", `/rest/v1/${tab}?${q}`, t);
const por = (tab, t, o) => http("POST", "/rest/v1/" + tab, t, o, { Prefer: "return=representation" });
const mudar = (tab, t, q, o) => http("PATCH", `/rest/v1/${tab}?${q}`, t, o, { Prefer: "return=representation" });
const apagar = (tab, t, q) => http("DELETE", `/rest/v1/${tab}?${q}`, t, null, { Prefer: "return=representation" });
const fn = (f, t, c) => http("POST", "/functions/v1/" + f, t, c);
const entrar = (email, password) => http("POST", "/auth/v1/token?grant_type=password", null, { email, password });
const n = (r) => (Array.isArray(r.j) ? r.j.length : "erro " + r.s);
const recusado = (r) => r.s >= 400 || (Array.isArray(r.j) && r.j.length === 0);

// --- Preparação: contas e fichas fictícias ---
let c0; for (let i = 0; i < 20; i++) { c0 = await fn("staging-contas", null, { chave: E.CHAVE }); if (c0.j.contas) break; await new Promise((r) => setTimeout(r, 1000)); } // as funções demoram a abrir
if (!c0.j.contas) { console.error("staging-contas não respondeu: " + JSON.stringify(c0).slice(0, 200)); process.exit(1); }
if (c0.j.contas && !c0.j.contas.some((c) => c.erro)) fs.writeFileSync(DIR + "/contas.json", JSON.stringify(c0.j), { mode: 0o600 });
const contas = JSON.parse(fs.readFileSync(DIR + "/contas.json", "utf8")).contas, S = E.SERVICE;
const SOBE = { Prefer: "resolution=merge-duplicates" };
const gravar = (tab, l) => http("POST", "/rest/v1/" + tab, S, l, SOBE);
const UN = ["Zango 2", "Viana", "Cazenga"];
await gravar("configuracoes", [{ id: 1, dados: { unidades: UN, settings: { instituicao: "Grupo Midas Angola (TESTE)", academico: { confirmacaoObrigatoria: true } } } }]);
const est = (i, un, o = {}) => { const num = "TESTE-2027-00000" + i; return { id: "est_" + num.toLowerCase(), dados: { id: "est_" + num.toLowerCase(), matricula: num, nome: "TESTE Estudante " + i, bi: "00000000" + i + "LA00" + i, contacto: "90000000" + i, curso: "Enfermagem TESTE", periodo: "Manhã", unidade: un, turma: "Turma TESTE " + un, modulo: "1", estado: "ativo", inicioAulas: "2026-10-05", ...o } }; };
await gravar("cursos", [["crs_teste1", "Enfermagem TESTE"], ["crs_teste2", "Farmácia TESTE"]].map(([id, nome]) => ({ id, dados: { id, nome } })));   // sem curso, a 016 recusa a matrícula
await gravar("estudantes", [est(1, "Zango 2"), est(2, "Zango 2"), est(3, "Viana"), est(4, "Cazenga"), est(5, "Zango 2"), est(6, "Zango 2", { bi: "" })]);
const pag = (id, e, un, o = {}) => ({ id, dados: { id, recibo: "T-" + id, estudanteId: e, estudanteNome: "TESTE", valorPago: 12500, emolumento: "Mensalidade", unidade: un, data: "2026-12-28T10:00:00", formaPagamento: "Depósito", confirmado: false, ...o } });
const e1 = "est_teste-2027-000001", e3 = "est_teste-2027-000003", e5 = "est_teste-2027-000005", e6 = "est_teste-2027-000006", x = Date.now().toString(36);
await gravar("pagamentos", [pag("pz" + x, e1, "Zango 2"), pag("pv" + x, e3, "Viana"), pag("px" + x, e1, "Zango 2"), pag("pt" + x, e5, "Zango 2", { confirmado: true })]);
const T = {};
await Promise.all(contas.map(async (c) => { const r = await entrar(c.login.includes("TESTE") ? c.login.toLowerCase() + "@estudante.midas.local" : c.login + "@midas.local", c.senha); T[c.login] = r.j.access_token; }));
const Z = T["sec-zango"], V = T["sec-viana"], DG = T.director, DA = T.directora, PR = T["prof-enfermagem"], DE = T.delegado, CP = T["coord-pedagogico"], CE = T["coord-estagios"], AL = T["TESTE-2027-000001"];

// --- Entrada ---
ok("ENT-01", "As 16 contas fictícias entram com a sua senha", contas.every((c) => T[c.login]), contas.filter((c) => !T[c.login]).map((c) => c.login));
ok("ENT-02", "Senha errada é recusada", (await entrar("director@midas.local", "errada123")).s === 400);
ok("ENT-03", "Ninguém cria conta sozinho pela internet", (await http("POST", "/auth/v1/signup", null, { email: "intruso@exemplo.test", password: "Abcdef12345" })).s >= 400);
for (const t of ["estudantes", "pagamentos", "registos", "perfis", "fechos", "configuracoes", "auditoria", "impressoes", "transferencias", "resumos_semanais"]) { const r = await ler(t); ok("ENT-04 " + t, "Sem sessão não se lê " + t, recusado(r), r); }
for (const t of ["estudantes", "pagamentos", "registos"]) { const r = await ler(t, T.desactivada); ok("ENT-05 " + t, "Conta desactivada não lê " + t, recusado(r), r); }

// --- Secretaria por unidade ---
let r = await ler("estudantes", Z); ok("SEC-01", "Secretaria do Zango 2 só vê estudantes do Zango 2", r.j.length >= 4 && r.j.every((l) => l.dados.unidade === "Zango 2"), n(r));
r = await ler("pagamentos", Z); ok("SEC-02", "Secretaria do Zango 2 só vê pagamentos do Zango 2", r.j.length >= 2 && r.j.every((l) => l.dados.unidade === "Zango 2"), n(r));
r = await ler("estudantes", V); ok("SEC-03", "Secretaria de Viana só vê Viana", r.j.length >= 1 && r.j.every((l) => l.dados.unidade === "Viana"), n(r));
r = await por("estudantes", Z, { ...est(8, "Zango 2"), id: "ez" + x }); ok("SEC-04", "Secretaria inscreve na sua unidade", r.s === 201, r);
r = await por("estudantes", Z, { ...est(9, "Viana"), id: "ev" + x }); ok("SEC-05", "Secretaria não inscreve noutra unidade", r.s >= 400, r);
r = await mudar("estudantes", Z, "id=eq." + e3, { dados: est(3, "Zango 2").dados }); ok("SEC-06", "Secretaria não puxa um estudante de outra unidade", recusado(r), r);
r = await por("pagamentos", Z, pag("pn" + x, e1, "Zango 2")); ok("SEC-07", "Secretaria regista pagamento por confirmar", r.s === 201, r);
r = await por("pagamentos", Z, pag("pc" + x, e1, "Zango 2", { confirmado: true })); ok("SEC-08", "Um pagamento da Secretaria nunca nasce confirmado, mesmo que o peça", r.s >= 400 || r.j[0]?.dados.confirmado === false, r);
r = await mudar("pagamentos", Z, "id=eq.pz" + x, { dados: pag("pz" + x, e1, "Zango 2", { confirmado: true }).dados }); ok("SEC-09", "Secretaria não confirma pagamentos", recusado(r), r);
r = await mudar("pagamentos", Z, "id=eq.px" + x, { dados: pag("px" + x, e1, "Zango 2", { valorPago: 1 }).dados }); ok("SEC-10", "Secretaria não altera o valor de um pagamento", recusado(r), r);
r = await apagar("pagamentos", Z, "id=eq.px" + x); ok("SEC-11", "Secretaria não apaga pagamentos", recusado(r), r);
r = await apagar("pagamentos", DG, "id=eq.px" + x); ok("SEC-12", "Nem o Director apaga um pagamento (anula-se)", recusado(r), r);
r = await mudar("perfis", Z, "perfil=eq.secretaria", { perfil: "admin" }); ok("SEC-13", "Secretaria não se promove a Director", recusado(r), r);
r = await fn("admin-users", Z, { action: "list" }); ok("SEC-14", "Secretaria não gere utilizadores", r.j.error || r.s >= 400, r);
r = await por("registos", Z, { id: "dv" + x, dados: { id: "dv" + x, tipo: "devolucao", unidade: "Zango 2", valor: 500 } }); ok("SEC-15", "Secretaria não autoriza devoluções", r.s >= 400, r);
r = await por("registos", Z, { id: "ds" + x, dados: { id: "ds" + x, tipo: "despesa", unidade: "Viana", valor: 500 } }); ok("SEC-16", "Secretaria não lança despesas noutra unidade", r.s >= 400, r);

// --- Direcção ---
r = await ler("estudantes", DG); ok("DIR-01", "Director vê as três unidades", new Set(r.j.map((l) => l.dados.unidade)).size === 3, n(r));
r = await mudar("pagamentos", DA, "id=eq.pz" + x, { dados: pag("pz" + x, e1, "Zango 2", { confirmado: true, confirmadoPor: "TESTE Directora Administrativa", confirmadoEm: "2027-01-06T09:00:00" }).dados }); ok("DIR-02", "Directora confirma o pagamento", r.s === 200 && r.j.length === 1, r);
r = await ler("pagamentos", Z, "id=eq.pz" + x + "&select=dados"); ok("DIR-03", "A Secretaria vê a confirmação noutra sessão", r.j[0]?.dados.confirmado === true, r);

// --- Académico ---
for (const [q, t] of [["professor", PR], ["delegado", DE], ["coordenador pedagógico", CP], ["coordenador de estágios", CE]]) { r = await ler("pagamentos", t); ok("ACA-01 " + q, "O " + q + " não vê pagamentos", recusado(r), r); }
for (const [q, t] of [["professor", PR], ["delegado", DE]]) {
  r = await ler("estudantes", t); ok("ACA-02 " + q, "O " + q + " não lê fichas completas", recusado(r), r);
  r = await rpc("lista_turma", t); ok("ACA-03 " + q, "O " + q + " recebe a lista sem telefone nem BI", r.j.length >= 5 && !/contacto|"bi"/.test(JSON.stringify(r.j)), r);
}
const nota = (id, o = {}) => ({ id, dados: { id, tipo: "nota", estudanteId: e1, disciplina: "Anatomia", modulo: "1", p1: 12, p2: 13, exame: 14, publicada: false, ...o } });
r = await por("registos", PR, nota("n1" + x)); ok("ACA-04", "Professor lança notas", r.s === 201, r);
r = await por("registos", PR, nota("n2" + x, { publicada: true })); ok("ACA-05", "Professor não publica notas", r.s >= 400, r);
r = await por("registos", DE, nota("n3" + x)); ok("ACA-06", "Delegado não lança notas", r.s >= 400, r);
r = await por("registos", DE, { id: "pa" + x, dados: { id: "pa" + x, tipo: "presenca", contexto: "aula", estudanteId: e1, data: "2027-01-05", estado: "falta" } }); ok("ACA-07", "Delegado marca presenças da aula", r.s === 201, r);
r = await por("registos", DE, { id: "pe" + x, dados: { id: "pe" + x, tipo: "presenca", contexto: "estagio", estudanteId: e1, data: "2027-01-05", estado: "falta" } }); ok("ACA-08", "Delegado não marca presenças do estágio", r.s >= 400, r);
r = await por("registos", CE, { id: "pf" + x, dados: { id: "pf" + x, tipo: "presenca", contexto: "estagio", estudanteId: e1, data: "2027-01-05", estado: "presente" } }); ok("ACA-09", "Coordenador de estágios marca presenças do estágio", r.s === 201, r);
r = await por("registos", CP, { id: "dd" + x, dados: { id: "dd" + x, tipo: "disciplina", nome: "Ética", curso: "Enfermagem TESTE", modulo: "1" } }); ok("ACA-10", "Coordenador pedagógico cria disciplinas", r.s === 201, r);

// --- Estudante ---
for (const t of ["estudantes", "pagamentos", "registos", "configuracoes", "perfis", "transferencias", "impressoes"]) { r = await ler(t, AL); ok("EST-01 " + t, "O estudante não lê a tabela " + t, recusado(r) || (t === "perfis" && r.j.length === 1), r); }
r = await rpc("portal_dados", AL); ok("EST-02", "O estudante recebe só a sua ficha", r.j.estudante?.matricula === "TESTE-2027-000001" && r.j.pagamentos.every((p) => p.estudanteId === e1), r);
ok("EST-03", "A nota por publicar não aparece no portal", r.j.registos && !r.j.registos.some((l) => l.tipo === "nota"), r.j.registos);
r = await rpc("portal_dados", Z); ok("EST-04", "A equipa não usa a função do portal", r.s >= 400, r);

// --- Entrada do estudante: criar, activar, repor ---
r = await fn("midas-acesso", V, { action: "criar", estudanteId: e5 }); ok("POR-01", "Secretaria de outra unidade não cria a entrada", r.j.error, r);
r = await fn("midas-acesso", Z, { action: "criar", estudanteId: e6 }); ok("POR-02", "Sem BI na ficha não se cria a entrada", /BI/.test(r.j.error || ""), r);
r = await fn("midas-acesso", PR, { action: "criar", estudanteId: e5 }); ok("POR-03", "Professor não cria entradas", r.j.error, r);
r = await fn("midas-acesso", Z, { action: "criar", estudanteId: e5 }); const s1 = r.j.senha; ok("POR-04", "Secretaria da unidade cria a entrada e recebe a senha provisória", s1, { erro: r.j.error });
if (s1) {
  const em = "teste-2027-000005@estudante.midas.local"; let t = (await entrar(em, s1)).j.access_token;
  ok("POR-05", "O estudante entra com a senha provisória", t);
  r = await rpc("portal_dados", t); ok("POR-06", "Antes de activar, o portal não entrega a ficha", r.j.trocarSenha === true && !r.j.estudante, { trocarSenha: r.j.trocarSenha, entregouFicha: !!r.j.estudante });
  r = await rpc("portal_activar", t, { p_bi: "errado" }); ok("POR-07", "BI errado não activa", r.j === false, r);
  r = await rpc("portal_activar", t, { p_bi: "000000005 la-005" }); ok("POR-08", "BI certo activa, mesmo escrito com espaços", r.j === true, r);
  await http("PUT", "/auth/v1/user", t, { password: "NovaSenha123" }); await rpc("portal_senha_trocada", t);
  ok("POR-09", "A senha provisória deixa de servir", (await entrar(em, s1)).s === 400);
  t = (await entrar(em, "NovaSenha123")).j.access_token; r = await rpc("portal_dados", t); ok("POR-10", "Com a senha nova vê a sua ficha", r.j.estudante?.matricula === "TESTE-2027-000005" && !r.j.trocarSenha, r);
  ok("POR-11", "Não se cria uma segunda entrada", (await fn("midas-acesso", Z, { action: "criar", estudanteId: e5 })).j.error);
  ok("POR-12", "Secretaria não repõe senhas", (await fn("midas-acesso", Z, { action: "repor", estudanteId: e5 })).j.error);
  r = await fn("midas-acesso", DA, { action: "repor", estudanteId: e5 }); ok("POR-13", "Directora repõe a senha", r.j.senha, { erro: r.j.error });
  ok("POR-14", "Depois de reposta, a senha anterior deixa de servir", (await entrar(em, "NovaSenha123")).s === 400);
}

// --- Simultaneidade ---
// Com a migração 010 o número é dado pela base ao gravar: o contador antigo recusa e os documentos mandam-se sem número.
const com010 = (await http("GET", "/rest/v1/numeracao?select=serie&limit=1", S)).s === 200;
const cont = await Promise.all(Array.from({ length: 30 }, (_, i) => rpc("proximo_contador", i % 2 ? Z : V, { p_tipo: "recibo" })));
if (com010) ok("SIM-01", "O contador antigo recusa, para uma página desactualizada não emitir números", cont.every((c) => c.s >= 400), cont.slice(0, 2));
else ok("SIM-01", "30 recibos pedidos ao mesmo tempo por duas unidades: nenhum número repetido", new Set(cont.map((c) => c.j)).size === 30 && cont.every((c) => c.s === 200), cont.slice(0, 2));
const imp = await Promise.all(Array.from({ length: 12 }, (_, i) => rpc("registar_impressao", i % 2 ? Z : DA, { p_pagamento: "pz" + x })));
ok("SIM-02", "12 impressões ao mesmo tempo ficam numeradas de 1 a 12", imp.map((i) => i.j.numero).sort((a, b) => a - b).join() === Array.from({ length: 12 }, (_, i) => i + 1).join(), imp.map((i) => i.j.numero ?? i.j));
ok("SIM-03", "Dois registos com o mesmo identificador: só entra um", (await Promise.all([1, 2].map(() => por("pagamentos", Z, pag("dup" + x, e1, "Zango 2"))))).filter((q) => q.s === 201).length === 1);

// --- Impressões e comprovativos ---
ok("IMP-01", "Outra unidade não imprime este recibo", (await rpc("registar_impressao", V, { p_pagamento: "pz" + x })).s >= 400);
ok("IMP-02", "Professor não imprime recibos", (await rpc("registar_impressao", PR, { p_pagamento: "pz" + x })).s >= 400);
ok("IMP-03", "Ninguém escreve a contagem à mão", (await por("impressoes", DG, { pagamento_id: "pz" + x, documento: "recibo", numero: 99 })).s >= 400);
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]), up = (t, c, b = png, tipo = "image/png") => http("POST", "/storage/v1/object/comprovativos/" + c, t, b, { "Content-Type": tipo });
r = await up(Z, `pz${x}/a.png`); ok("CMP-01", "Secretaria junta o comprovativo", r.s === 200, r);
ok("CMP-02", "Outra unidade não junta comprovativos aqui", (await up(V, `pz${x}/b.png`)).s >= 400);
ok("CMP-03", "O estudante não junta nem lê comprovativos pela base", (await up(AL, `pz${x}/c.png`)).s >= 400 && (await http("GET", `/storage/v1/object/authenticated/comprovativos/pz${x}/a.png`, AL)).s >= 400);
ok("CMP-04", "A Direcção abre o comprovativo", (await http("GET", `/storage/v1/object/authenticated/comprovativos/pz${x}/a.png`, DG)).s === 200);
ok("CMP-05", "Outra unidade não abre o comprovativo", (await http("GET", `/storage/v1/object/authenticated/comprovativos/pz${x}/a.png`, V)).s >= 400);
ok("CMP-06", "Não há endereço público", (await http("GET", `/storage/v1/object/public/comprovativos/pz${x}/a.png`)).s >= 400);
await http("PUT", `/storage/v1/object/comprovativos/pz${x}/a.png`, Z, new Uint8Array([1]), { "Content-Type": "image/png" }); await http("DELETE", `/storage/v1/object/comprovativos/pz${x}/a.png`, Z);
r = await fetch(B + `/storage/v1/object/authenticated/comprovativos/pz${x}/a.png`, { headers: { apikey: E.ANON, Authorization: "Bearer " + DG } }); ok("CMP-07", "Um comprovativo não se troca nem se apaga", r.status === 200 && (await r.arrayBuffer()).byteLength === 11, r.status);
ok("CMP-08", "Ficheiros de outro tipo são recusados", (await up(Z, `pz${x}/x.html`, png, "text/html")).s >= 400);
ok("CMP-09", "Ficheiros com mais de 5 MB são recusados", (await up(Z, `pz${x}/g.png`, new Uint8Array(5300000))).s >= 400);

// --- Transferências ---
const e2 = "est_teste-2027-000002"; await gravar("pagamentos", [pag("p2" + x, e2, "Zango 2", { confirmado: true })]);
await http("DELETE", "/rest/v1/transferencias?estudante_id=eq." + e2, S); 
ok("TRF-01", "Outra unidade não pede a transferência", (await rpc("pedir_transferencia", V, { p_estudante: e2, p_destino: "Viana", p_motivo: "Mudou de casa" })).s >= 400);
ok("TRF-02", "Sem motivo não se pede", (await rpc("pedir_transferencia", Z, { p_estudante: e2, p_destino: "Viana", p_motivo: " " })).s >= 400);
r = await rpc("pedir_transferencia", Z, { p_estudante: e2, p_destino: "Viana", p_motivo: "Mudou de casa" }); const tr = r.j; ok("TRF-03", "A Secretaria de origem pede", r.s === 200, r);
ok("TRF-04", "Não se pede duas vezes", (await rpc("pedir_transferencia", Z, { p_estudante: e2, p_destino: "Cazenga", p_motivo: "Mudou de casa" })).s >= 400);
ok("TRF-05", "A origem não aceita por si", (await rpc("decidir_transferencia", Z, { p_id: tr, p_aceitar: true })).s >= 400);
ok("TRF-06", "Uma terceira unidade não vê o pedido", n(await ler("transferencias", T["sec-cazenga"], "id=eq." + tr)) === 0);
const dec = await Promise.all([rpc("decidir_transferencia", V, { p_id: tr, p_aceitar: true }), rpc("decidir_transferencia", DG, { p_id: tr, p_aceitar: false, p_nota: "Turma cheia" })]);
ok("TRF-07", "Duas decisões ao mesmo tempo: só vale uma", dec.filter((d) => d.s < 300).length === 1, dec);
if (dec[0].s < 300) {
  ok("TRF-08", "O estudante passa para Viana e sai do Zango 2", n(await ler("estudantes", V, "id=eq." + e2)) === 1 && n(await ler("estudantes", Z, "id=eq." + e2)) === 0);
  ok("TRF-09", "Viana vê os pagamentos antigos, mas não os altera", n(await ler("pagamentos", V, "id=eq.p2" + x)) === 1 && recusado(await mudar("pagamentos", V, "id=eq.p2" + x, { dados: pag("p2" + x, e2, "Viana").dados })));
}
// --- Resumo semanal ---
await http("DELETE", "/rest/v1/resumos_semanais?semana=eq.2026-12-28", S);
const rs = await Promise.all([DG, DA].map((t) => http("POST", "/rest/v1/resumos_semanais", t, { semana: "2026-12-28", dados: { teste: true } })));
ok("RES-01", "Duas pessoas da Direcção ao mesmo tempo criam um só resumo", rs.filter((q) => q.s === 201).length === 1, rs);
ok("RES-02", "A Secretaria não lê o resumo", recusado(await ler("resumos_semanais", Z)));
ok("RES-03", "O resumo guardado não se altera", recusado(await mudar("resumos_semanais", DG, "semana=eq.2026-12-28", { dados: {} })));

// --- Tabela de preços (só se a migração 008 estiver aplicada) ---
if ((await rpc("portal_precos", AL)).s !== 404) {
  const C1 = "crs_teste1", C2 = "crs_teste2";
  await gravar("cursos", [{ id: C1, dados: { id: C1, nome: "Enfermagem TESTE" } }, { id: C2, dados: { id: C2, nome: "Farmácia TESTE" } }]);
  const pr = (id, o = {}) => ({ id: id + x, dados: { id: id + x, tipo: "preco", artigo: "Mensalidade", cursoId: C1, valor: 11111, vigenteDe: "2027-02-01", estado: "Por confirmar", geracao: x, ...o } });
  for (const [q, t] of [["Secretaria", Z], ["Coordenador", CP], ["Professor", PR], ["Estudante", AL]]) ok("PRC-01 " + q, q + " não cria preços", (await por("registos", t, pr("pr0" + q))).s >= 400);
  r = await por("registos", DA, pr("pr1")); ok("PRC-02", "Directora cria um preço por confirmar", r.s === 201, r);
  ok("PRC-03", "O estudante não vê um preço por confirmar", !JSON.stringify((await rpc("portal_precos", AL)).j).includes("pr1" + x));
  r = await mudar("registos", Z, "id=eq.pr1" + x, pr("pr1", { estado: "Confirmado" })); ok("PRC-04", "Secretaria não confirma preços", recusado(r), r);
  r = await mudar("registos", DG, "id=eq.pr1" + x, { dados: pr("pr1", { estado: "Confirmado", confirmadoPor: "Outra pessoa" }).dados }); ok("PRC-05", "Director confirma e o nome gravado é o verdadeiro", r.j[0]?.dados.confirmadoPor === "TESTE Director-Geral", r);
  r = await mudar("registos", DG, "id=eq.pr1" + x, { dados: pr("pr1", { estado: "Confirmado", valor: 1 }).dados }); ok("PRC-06", "Um preço confirmado não muda de valor", r.s >= 400, r);
  r = await apagar("registos", DG, "id=eq.pr1" + x); ok("PRC-07", "Um preço confirmado não se apaga", r.s >= 400, r);
  const q = "dados->>tipo=eq.preco&select=id,dados";
  for (const [k, t] of [["Coordenador Pedagógico", CP], ["Coordenador de Estágios", CE], ["Professor", PR], ["Delegado", DE]]) ok("PRC-08 " + k, k + " não vê preços", n(await ler("registos", t, q)) === 0);
  ok("PRC-09", "Secretaria vê os preços", n(await ler("registos", Z, q)) >= 1);
  await por("registos", DG, pr("pr2", { cursoId: C2, estado: "Confirmado" })); await por("registos", DG, pr("pr3", { estudanteId: e1, valor: 9000, motivo: "Bolsa de teste", estado: "Confirmado" })); await por("registos", DG, pr("pr4", { estudanteId: e5, valor: 8000, motivo: "Bolsa de outro", estado: "Confirmado" }));
  const meus = (await rpc("portal_precos", AL)).j, ids = meus.map((l) => l.id);
  ok("PRC-10", "O estudante recebe os preços do seu curso e a sua excepção", ids.includes("pr1" + x) && ids.includes("pr3" + x), ids);
  ok("PRC-11", "O estudante não recebe outro curso nem a excepção de outro estudante", !ids.includes("pr2" + x) && !ids.includes("pr4" + x), ids);
  ok("PRC-12", "O portal não mostra motivos nem nomes", !/Bolsa|motivo|confirmadoPor/.test(JSON.stringify(meus)), meus);
  const dois = await Promise.all([DG, DA].map((t, i) => por("registos", t, pr("pr5" + i, { vigenteDe: "2027-05-01" })))); ok("PRC-13", "Dois preços iguais ao mesmo tempo: só entra um", dois.filter((d) => d.s === 201).length === 1, dois.map((d) => d.s));
  const rev = (t, desde) => mudar("registos", t, "id=eq.pr1" + x, { dados: pr("pr1", { estado: "Confirmado", revogadoEm: "x", revogadoDesde: desde, motivoRevogacao: "Teste de revogação" }).dados });
  ok("PRC-14", "Secretaria não revoga", recusado(await rev(Z, "2027-12-01"))); ok("PRC-15", "Não se revoga para trás", (await rev(DG, "2026-01-01")).s >= 400);
  r = await rev(DA, "2027-12-01"); ok("PRC-16", "Directora revoga com o seu nome", r.j[0]?.dados.revogadoPor === "TESTE Directora Administrativa", r);
  // Bolsas, descontos e artigos gerais
  const bolsa = (id, e, o = {}) => { const d = pr(id, { estudanteId: e, desconto: 50, motivo: "Bolsa TESTE", vigenteDe: "2027-03-01", estado: "Confirmado", ...o }); if (!("valor" in o)) delete d.dados.valor; return d; };
  ok("PRC-17", "Secretaria não cria bolsas", (await por("registos", Z, bolsa("bo0", e1))).s >= 400);
  r = await por("registos", DA, bolsa("bo1", e1)); ok("PRC-18", "Directora cria e confirma uma bolsa de 50%", r.s === 201 && r.j[0]?.dados.confirmadoPor === "TESTE Directora Administrativa", r);
  r = await mudar("registos", DG, "id=eq.bo1" + x, { dados: bolsa("bo1", e1, { desconto: 90 }).dados }); ok("PRC-19", "Uma bolsa confirmada não se altera", r.s >= 400, r);
  ok("PRC-20", "Desconto acima de 100% ou sem estudante é recusado", (await por("registos", DA, bolsa("bo2", e1, { desconto: 101 }))).s >= 400 && (await por("registos", DA, bolsa("bo3", "", {}))).s >= 400);
  await por("registos", DA, bolsa("bo4", e5)); r = await por("registos", DA, pr("ge1", { artigo: "Uniforme", cursoId: "", valor: 2222, estado: "Confirmado" })); ok("PRC-21", "Directora define o preço de um artigo geral", r.s === 201, r);
  const pv = ((await rpc("portal_precos", AL)).j || []).map((p) => p.id); ok("PRC-22", "O estudante vê a sua bolsa e os artigos gerais, não a bolsa de outro", pv.includes("bo1" + x) && pv.includes("ge1" + x) && !pv.includes("bo4" + x), pv);
}

// --- Fecho de caixa por unidade (009) ---
const DIA_F = new Date(Date.now() + 36e5 - 6 * 864e5).toISOString().slice(0, 10);   // a Secretaria só regista até 7 dias atrás (016)
if ((await rpc("caixa_fechado", S, { p_dia: DIA_F, p_unidade: "Viana" })).s < 400) {
  const dia = DIA_F, agora = new Date(Date.now() + 36e5).toISOString().slice(0, 19);
  const pg = (id, e, un, v, o = {}) => ({ ...pag(id + x, e, un, { valorPago: v, data: dia + "T10:00:00", ...o }) });
  const fec = (id, un, t, o = {}) => ({ id: id + x, dados: { id: id + x, data: dia, funcionario: "Todos", unidade: un, totalGeral: t, estado: "fechado", fechadoEm: agora, ...o } });
  await por("pagamentos", Z, pg("fz", e1, "Zango 2", 1000)); await por("pagamentos", V, pg("fv", e3, "Viana", 700));
  ok("FEC-01", "Não fecha com pagamentos por confirmar", (await por("fechos", DA, fec("f1", "Zango 2", 1000))).s >= 400);
  await mudar("pagamentos", DA, "id=eq.fz" + x, { dados: pg("fz", e1, "Zango 2", 1000, { confirmado: true, ...(com010 ? { recibo: undefined } : {}) }).dados });
  ok("FEC-02", "Fecho com 1 Kz de diferença é recusado", (await por("fechos", DA, fec("f1", "Zango 2", 1001))).s >= 400);
  ok("FEC-03", "A Secretaria não fecha o caixa", recusado(await por("fechos", Z, fec("f1", "Zango 2", 1000))));
  const dois = await Promise.all([por("fechos", DA, fec("f1", "Zango 2", 1000)), por("fechos", DG, fec("f2", "Zango 2", 1000))]);
  ok("FEC-04", "Direcção fecha o Zango 2; dois fechos ao mesmo tempo: só entra um", dois.filter((d) => d.s === 201).length === 1, dois.map((d) => [d.s, d.j.message]));
  ok("FEC-05", "Zango 2 fechado não recebe mais nesse dia", (await por("pagamentos", Z, pg("fz2", e1, "Zango 2", 5))).s >= 400);
  r = await por("pagamentos", V, pg("fv2", e3, "Viana", 300)); ok("FEC-06", "Viana continua a receber no mesmo dia", r.s === 201, r);
  ok("FEC-07", "«Todas» não fecha por cima do Zango 2", (await por("fechos", DA, fec("f3", "Todas", 2000))).s >= 400);
  r = await ler("fechos", V, "select=id&id=in.(f1" + x + ",f2" + x + ")"); ok("FEC-08", "Viana não vê o fecho do Zango 2", n(r) === 0, r);
  r = await ler("fechos", Z, "select=id&id=in.(f1" + x + ",f2" + x + ")"); ok("FEC-09", "Zango 2 vê o seu fecho", n(r) === 1, r);
}

const falhas = res.filter((l) => !l.ok);
for (const l of falhas) console.log("FALHA", l.id, l.nome, "→", l.obtido);
console.log(`${res.length} verificações, ${res.length - falhas.length} passam, ${falhas.length} falham`);
if (process.argv[2]) fs.writeFileSync(process.argv[2], `| Código | Verificação | Resultado |\n|---|---|---|\n` + res.map((l) => `| ${l.id} | ${l.nome} | ${l.ok ? "Passa" : "**FALHA**"} |`).join("\n") + "\n");
process.exit(falhas.length ? 1 : 0);
