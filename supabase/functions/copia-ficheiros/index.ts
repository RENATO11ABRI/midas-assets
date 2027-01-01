// ============================================================================
// Edge Function: copia-ficheiros — entrega um ficheiro guardado (comprovativos e
// outros baldes) à cópia de segurança diária. Só lê. Não altera nem lista nada.
// Grupo Midas Angola
//
// Quem pode pedir: só o trabalho de cópia do repositório privado midas-copias.
// O GitHub assina a identidade desse trabalho a cada execução (validade de minutos)
// e aqui confere-se a assinatura. Não há senha nem chave guardada em lado nenhum.
// Instalar com verify_jwt desligado: a credencial é do GitHub, não do Supabase.
//
// GET ?balde=<balde>&nome=<caminho>   Authorization: Bearer <identidade do GitHub>
// ============================================================================
const EMISSOR = "https://token.actions.githubusercontent.com";
const EXIGIDO: Record<string, string> = {
  iss: EMISSOR,
  aud: "midas-copia-ficheiros",
  repository: "RENATO11ABRI/midas-copias",
  repository_id: "1520519066",
  repository_visibility: "private",
  ref: "refs/heads/main",
};

type Chave = JsonWebKey & { kid: string };
let chaves: Chave[] = [], lidasEm = 0;
async function chave(kid: string): Promise<Chave | undefined> {
  const idade = Date.now() - lidasEm;
  // Uma identidade inventada não pode obrigar a pedir as chaves ao GitHub a cada tentativa.
  if (idade > 3600_000 || (!chaves.some((k) => k.kid === kid) && idade > 60_000)) {
    const r = await fetch(EMISSOR + "/.well-known/jwks");
    if (!r.ok) throw new Error("Chaves do GitHub indisponíveis.");
    chaves = (await r.json()).keys; lidasEm = Date.now();
  }
  return chaves.find((k) => k.kid === kid);
}
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const objecto = (s: string) => JSON.parse(new TextDecoder().decode(bytes(s)));

async function autorizado(token: string): Promise<boolean> {
  const p = token.split(".");
  if (p.length !== 3) return false;
  let cab, dados, assinatura;
  try { cab = objecto(p[0]); dados = objecto(p[1]); assinatura = bytes(p[2]); } catch { return false; }
  if (cab?.alg !== "RS256" || typeof cab.kid !== "string" || !dados) return false;
  for (const k in EXIGIDO) if (dados[k] !== EXIGIDO[k]) return false;
  const agora = Date.now() / 1000;
  if (!(dados.exp > agora) || (dados.nbf && dados.nbf > agora + 60)) return false;
  const jwk = await chave(cab.kid);
  if (!jwk) return false;
  const alg = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const k = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e }, alg, false, ["verify"]);
  return crypto.subtle.verify(alg.name, k, assinatura, new TextEncoder().encode(p[0] + "." + p[1]));
}

const erro = (estado: number, texto: string) => new Response(JSON.stringify({ error: texto }), { status: estado, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return erro(405, "Método não permitido.");
  try {
    if (!(await autorizado((req.headers.get("Authorization") || "").replace(/^Bearer /, "")))) return erro(401, "Identidade recusada.");
  } catch { return erro(503, "Não foi possível conferir a identidade."); }
  const q = new URL(req.url).searchParams, balde = q.get("balde") || "", nome = q.get("nome") || "";
  const partes = [balde, ...nome.split("/")];
  if (!nome || partes.some((x) => !x || x === "." || x === "..")) return erro(400, "Indique o balde e o nome do ficheiro.");
  const servico = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/storage/v1/object/" + partes.map(encodeURIComponent).join("/"), { headers: { Authorization: "Bearer " + servico, apikey: servico } });
  if (!r.ok) { await r.body?.cancel(); return erro(r.status === 400 || r.status === 404 ? 404 : 502, "Ficheiro indisponível."); }
  return new Response(r.body, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
});
