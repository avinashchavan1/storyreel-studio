// ElevenLabs relay (owner, Dec 18 2026): cloud sessions can't use the key saved in the app directly (the cloud proxy replaces
// the xi-api-key header with the environment's own secret), so they call this function instead. It adds the key saved on
// Connections → Voices (integrations.elevenlabs.token) and forwards the request unchanged:
//   <SUPABASE_URL>/functions/v1/eleven/v1/text-to-speech/<voice>?output_format=…  →  https://api.elevenlabs.io/v1/text-to-speech/<voice>?…
// Only callers holding a key that can read the integrations table (the service key) get through; anyone else gets 401.
import { cors, getIntegration, json, SERVICE_KEY, SUPABASE_URL } from "../_shared/util.ts";

async function allowed(req: Request): Promise<boolean> {
  const key = req.headers.get("apikey") ?? "";
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if ((key && key === SERVICE_KEY) || (bearer && bearer === SERVICE_KEY)) return true;
  if (!key && !bearer) return false;
  // Other key formats (e.g. a secret API key): allowed if that key can read the integrations row (RLS hides it from anon/users).
  const h: Record<string, string> = { apikey: key || bearer };
  if (bearer) h.authorization = `Bearer ${bearer}`;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/integrations?provider=eq.elevenlabs&select=provider`, { headers: h });
  if (!r.ok) return false;
  const rows = await r.json().catch(() => []);
  return Array.isArray(rows) && rows.length > 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...cors, "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS" } });
  if (!(await allowed(req))) return json({ error: "unauthorized" }, 401);
  const token = (await getIntegration("elevenlabs"))?.token;
  if (!token) return json({ error: "No ElevenLabs key saved on Connections → Voices." }, 400);
  const u = new URL(req.url);
  const path = u.pathname.replace(/^.*?\/eleven(?=\/|$)/, "") || "/";
  if (!path.startsWith("/v1/") && !path.startsWith("/v2/")) return json({ error: `unsupported path ${path}` }, 400);
  const headers: Record<string, string> = { "xi-api-key": token };
  for (const k of ["content-type", "accept"]) { const v = req.headers.get(k); if (v) headers[k] = v; }
  const body = ["GET", "HEAD"].includes(req.method) ? undefined : await req.arrayBuffer();
  const r = await fetch(`https://api.elevenlabs.io${path}${u.search}`, { method: req.method, headers, body });
  const out = new Headers(cors);
  for (const k of ["content-type", "request-id", "x-character-count", "history-item-id"]) { const v = r.headers.get(k); if (v) out.set(k, v); }
  return new Response(r.body, { status: r.status, headers: out });
});
