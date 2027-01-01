// ============================================================================
// Edge Function: midas-acesso — contas de entrada dos ESTUDANTES no portal.
// Grupo Midas Angola
//
// A equipa nunca escolhe a senha: o servidor gera uma provisória, mostrada uma só
// vez, e o estudante troca-a no primeiro acesso, depois de confirmar o BI.
//
// POST JSON { action, estudanteId }:
//   criar  — Direcção, ou a Secretaria da unidade do estudante
//   repor  — só a Direcção (decisão do Director: repor senhas é da Direcção)
//   activar / desactivar — só a Direcção (bloqueia mesmo o início de sessão)
//   estado — diz se o estudante já tem conta e se já a activou
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DOMINIO = "estudante.midas.local";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { ...cors, "Content-Type": "application/json" } });

// Sem letras nem algarismos que se confundam (0/O, 1/l).
function senhaProvisoria(): string {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  while (s.length < 10) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += abc[b % abc.length]; }
  return s;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." });
  const url = Deno.env.get("SUPABASE_URL")!;
  const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
  if (!token) return json({ error: "Sem sessão." });
  const quem = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: u } = await quem.auth.getUser(token);
  if (!u?.user) return json({ error: "Sessão inválida." });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: p } = await admin.from("perfis").select("perfil, ativo, unidade").eq("id", u.user.id).maybeSingle();
  if (!p?.ativo || !["admin", "directora", "secretaria"].includes(p.perfil)) return json({ error: "Este perfil não gere entradas de estudantes." });
  const direccao = p.perfil !== "secretaria";

  const c = await req.json().catch(() => ({}));
  const { data: e } = await admin.from("estudantes").select("id, dados").eq("id", String(c.estudanteId || "")).maybeSingle();
  if (!e || (!direccao && (!p.unidade || e.dados.unidade !== p.unidade))) return json({ error: "Estudante não encontrado na sua unidade." });
  const { data: conta } = await admin.from("perfis").select("id, ativo, trocar_senha").eq("estudante_id", e.id).maybeSingle();

  if (c.action === "estado") return json({ temConta: !!conta, activada: !!conta && !conta.trocar_senha, ativo: !!conta?.ativo });

  if (c.action === "activar" || c.action === "desactivar") {
    if (!direccao) return json({ error: "Só o Director ou a Directora Administrativa activam ou desactivam entradas." });
    if (!conta) return json({ error: "Este estudante ainda não tem entrada no portal." });
    const ativo = c.action === "activar";
    const { error: e1 } = await admin.from("perfis").update({ ativo }).eq("id", conta.id);
    if (e1) return json({ error: "Não foi possível mudar a entrada." });
    const { error } = await admin.auth.admin.updateUserById(conta.id, { ban_duration: ativo ? "none" : "876000h" });
    if (error) return json({ error: "Não foi possível mudar a entrada: " + error.message });
    return json({ ok: true, ativo });
  }

  const senha = senhaProvisoria();
  if (c.action === "criar") {
    if (conta) return json({ error: "Este estudante já tem entrada no portal. Se esqueceu a senha, a Direcção pode repô-la." });
    if (!e.dados.matricula) return json({ error: "O estudante não tem número de matrícula." });
    if (!String(e.dados.bi || "").trim()) return json({ error: "Preencha primeiro o número do BI na ficha: o estudante confirma-o no primeiro acesso." });
    const email = String(e.dados.matricula).trim().toLowerCase().replace(/\s+/g, "") + "@" + DOMINIO;
    const { data, error } = await admin.auth.admin.createUser({
      email, password: senha, email_confirm: true, user_metadata: { nome: e.dados.nome },
      app_metadata: { perfil: "estudante", estudante_id: e.id, trocar_senha: true },
    });
    if (error) return json({ error: "Não foi possível criar a entrada: " + error.message });
    const { error: e2 } = await admin.from("perfis").upsert({ id: data.user.id, nome: e.dados.nome, perfil: "estudante", ativo: true, unidade: null, estudante_id: e.id, trocar_senha: true });
    if (e2) { await admin.auth.admin.deleteUser(data.user.id); return json({ error: "Não foi possível ligar a entrada à ficha." }); }
    return json({ numero: e.dados.matricula, senha });
  }
  if (c.action === "repor") {
    if (!direccao) return json({ error: "Só o Director ou a Directora Administrativa repõem senhas." });
    if (!conta) return json({ error: "Este estudante ainda não tem entrada no portal." });
    const { error: e1 } = await admin.from("perfis").update({ trocar_senha: true, bi_confirmado_em: null, tentativas_bi: 0 }).eq("id", conta.id);
    if (e1) return json({ error: "Não foi possível repor a senha." });
    const { error } = await admin.auth.admin.updateUserById(conta.id, { password: senha });
    if (error) return json({ error: "Não foi possível repor a senha: " + error.message });
    return json({ numero: e.dados.matricula, senha });
  }
  return json({ error: "Acção desconhecida." });
});
