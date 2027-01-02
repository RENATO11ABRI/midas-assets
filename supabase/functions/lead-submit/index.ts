// ============================================================================
// Edge Function: lead-submit  (PÚBLICA — pré-matrícula online / captação)
// Grupo Midas Angola — Turmas Midas 2026
//
// Recebe o formulário público (inscricao.html) e regista um "lead" na tabela
// public.leads usando a service_role (que fica SÓ no servidor). A tabela não
// tem acesso anónimo direto — toda a inserção pública passa por aqui, com
// validação e proteção anti-spam (campo "honeypot").
//
// Publicar: Supabase → Edge Functions → Create function → nome "lead-submit"
//   → colar este código → Deploy. IMPORTANTE: desative "Verify JWT" nesta
//   função (Settings da função) para permitir chamadas públicas.
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não suportado." }, 405);

  let body: Record<string, unknown>;
  try {
    const texto = await req.text();
    if (texto.length > 5000) return json({ error: "O pedido é demasiado grande." }, 413);
    body = JSON.parse(texto);
  } catch { return json({ error: "Pedido inválido." }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Pedido inválido." }, 400);

  // Honeypot: se o campo invisível "website" vier preenchido, é um robô.
  if ((body.website || "").toString().trim() !== "") return json({ ok: true });

  const nome = (body.nome || "").toString().trim();
  const contacto = (body.contacto || "").toString().trim();
  if (nome.length < 3) return json({ error: "Indique o seu nome completo." }, 400);
  if (nome.length > 120) return json({ error: "O nome é demasiado comprido." }, 400);
  if (!/^(\+?244)?9\d{8}$/.test(contacto.replace(/[\s-]/g, ""))) return json({ error: "O telefone tem de ter 9 dígitos e começar por 9." }, 400);

  // O formulário manda sempre a mesma chave: reenviar depois de a internet falhar não cria outra pré-matrícula.
  const chave = (body.chave || "").toString();
  const lead = {
    id: "lead_" + (/^[a-z0-9]{12,40}$/.test(chave) ? chave : Date.now().toString(36) + Math.random().toString(36).slice(2, 7)),
    nome,
    // Os mesmos nomes que o ecrã «CRM WhatsApp» lê.
    telefone: "+244" + contacto.replace(/\D/g, "").slice(-9),
    whatsapp: (body.whatsapp || "").toString().trim().slice(0, 30),
    curso: (body.curso || "").toString().trim().slice(0, 120),
    periodo: (body.periodo || "").toString().trim().slice(0, 60),
    unidade: (body.unidade || "").toString().trim().slice(0, 60),
    observacoes: (body.mensagem || "").toString().slice(0, 1000),
    estado: "Novo Lead",
    origem: "Site",
    criadoEm: new Date().toISOString(),
  };

  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(url, key);
  // Três pré-matrículas por telefone em 24 horas chegam para uma família; o resto é repetição.
  const ontem = new Date(Date.now() - 864e5).toISOString();
  const { count } = await sb.from("leads").select("id", { count: "exact", head: true }).eq("dados->>telefone", lead.telefone).gte("criado_em", ontem).neq("id", lead.id);
  if ((count || 0) >= 3) return json({ error: "Já recebemos o seu pedido. A nossa equipa vai contactá-lo." }, 429);
  const { error } = await sb.from("leads").insert({ id: lead.id, dados: lead });
  if (error && error.code !== "23505") return json({ error: "Não foi possível registar agora. Tente mais tarde." }, 500);

  return json({ ok: true });
});
