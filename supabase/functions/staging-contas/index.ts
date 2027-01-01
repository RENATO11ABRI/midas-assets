// staging-contas — cria as contas fictícias do AMBIENTE DE TESTES pela API oficial de
// administração (auth.admin.createUser). Nunca instalar na base oficial: recusa-se a correr lá.
// Exige no pedido uma chave, que vem de um destes sítios:
//   - segredos MIDAS_AMBIENTE = "staging" e STAGING_CHAVE (base local); ou
//   - tabela public.staging_chave (chave text), criada só para isto e sem acesso a anon/authenticated.
//     Serve uma vez: a função apaga a chave antes de criar as contas.
// Devolve as senhas geradas uma única vez.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CONTAS = [
  ["director", "TESTE Director-Geral", "admin", null],
  ["directora", "TESTE Directora Administrativa", "directora", null],
  ["sec-zango", "TESTE Secretaria do Zango 2", "secretaria", "Zango 2"],
  ["sec-viana", "TESTE Secretaria de Viana", "secretaria", "Viana"],
  ["sec-cazenga", "TESTE Secretaria do Cazenga", "secretaria", "Cazenga"],
  ["coord-pedagogico", "TESTE Coordenador Pedagógico", "coordenador", null],
  ["coord-estagios", "TESTE Coordenador de Estágios", "coordenador_estagios", null],
  ["prof-enfermagem", "TESTE Professor de Enfermagem", "professor", null],
  ["prof-farmacia", "TESTE Professor de Farmácia", "professor", null],
  ["prof-analises", "TESTE Professor de Análises Clínicas", "professor", null],
  ["delegado", "TESTE Delegado de turma", "delegado", null],
  ["desactivada", "TESTE Conta desactivada", "secretaria", "Zango 2"],
] as const;
// Estudantes fictícios: activo, com dívidas, suspenso e finalista (as fichas são criadas pelo guião de testes).
const ESTUDANTES = [["TESTE-2027-000001", "activo"], ["TESTE-2027-000002", "com dívidas"], ["TESTE-2027-000003", "suspenso"], ["TESTE-2027-000004", "finalista"]] as const;

function senha() { const b = new Uint8Array(15); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, "x") + "9a"; }

Deno.serve(async (req: Request) => {
  const erro = (m: string, status: number) => new Response(JSON.stringify({ error: m }), { status });
  const url = Deno.env.get("SUPABASE_URL")!;
  if (url.includes("cfwntrkztoeiugbtcesh")) return erro("Nunca na base oficial.", 403);
  const corpo = await req.json().catch(() => ({}));
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  if (Deno.env.get("MIDAS_AMBIENTE") === "staging") {
    if (!corpo.chave || corpo.chave !== Deno.env.get("STAGING_CHAVE")) return erro("Chave inválida.", 401);
  } else {
    if (typeof corpo.chave !== "string" || corpo.chave.length < 32) return erro("Só no ambiente de testes.", 403);
    const { data, error } = await admin.from("staging_chave").delete().eq("chave", corpo.chave).select();
    if (error || !data?.length) return erro("Só no ambiente de testes.", 403);
  }
  const feitas: unknown[] = [];
  for (const [login, nome, perfil, unidade] of CONTAS) {
    const pw = senha();
    const { data, error } = await admin.auth.admin.createUser({ email: `${login}@midas.local`, password: pw, email_confirm: true, user_metadata: { nome }, app_metadata: { perfil, unidade } });
    if (error) { feitas.push({ login, erro: error.message }); continue; }
    await admin.from("perfis").upsert({ id: data.user.id, nome, perfil, unidade, ativo: login !== "desactivada" });
    feitas.push({ login, perfil, unidade, senha: pw });
  }
  for (const [numero, tipo] of ESTUDANTES) {
    const pw = senha(), id = "est_" + numero.toLowerCase();
    const { data, error } = await admin.auth.admin.createUser({ email: `${numero.toLowerCase()}@estudante.midas.local`, password: pw, email_confirm: true, user_metadata: { nome: `TESTE Estudante ${tipo}` }, app_metadata: { perfil: "estudante", estudante_id: id } });
    if (error) { feitas.push({ login: numero, erro: error.message }); continue; }
    await admin.from("perfis").upsert({ id: data.user.id, nome: `TESTE Estudante ${tipo}`, perfil: "estudante", estudante_id: id, ativo: true, trocar_senha: false });
    feitas.push({ login: numero, perfil: "estudante", estudante_id: id, senha: pw });
  }
  return new Response(JSON.stringify({ contas: feitas }), { headers: { "Content-Type": "application/json" } });
});
