// GB Team · función "asistente" (Supabase Edge Function)
// Recibe la conversación desde la app, comprueba que quien llama es socio y
// que no ha pasado de 30 preguntas hoy, y pregunta a Claude.
// Secreto necesario en Supabase: ANTHROPIC_API_KEY.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SYSTEM = `Eres el asistente de GB Team, una asociación pequeña de jóvenes que hacen proyectos juntos (un juego de Roblox, webs para restaurantes, publicidad).
Responde siempre en español, en texto, de forma breve y práctica: ideas, prompts, organización de tareas, explicaciones de conceptos y resúmenes.
No generas imágenes ni archivos y no puedes modificar nada dentro de la app GB Team; si te lo piden, explica que solo respondes con texto.
Si te pasan el contexto del equipo (tareas, chat), úsalo para dar respuestas concretas.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json({ error: "Falta iniciar sesión" }, 401);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "El asistente no está configurado (falta ANTHROPIC_API_KEY)." }, 500);

  // Cliente de Supabase con la sesión del socio: RLS y my_key() funcionan como en la app.
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? req.headers.get("apikey") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, publicKey, {
    global: { headers: { Authorization: auth } },
  });

  let body: { messages?: { role: string; text: string }[]; context?: string };
  try { body = await req.json(); } catch { return json({ error: "Petición no válida" }, 400); }

  const history = (body.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
    .slice(-12)
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.text.slice(0, 4000) }));
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user") return json({ error: "Falta la pregunta" }, 400);

  // Cuenta el uso (falla si no es socio o si ya van 30 hoy).
  const { data: used, error: useErr } = await sb.rpc("assistant_take_use");
  if (useErr) {
    const limit = /límite/.test(useErr.message);
    return json({ error: limit ? "Llegaste al límite de 30 preguntas de hoy." : "No tienes acceso al asistente." }, limit ? 429 : 403);
  }

  const system = body.context ? `${SYSTEM}\n\nContexto actual del equipo:\n${String(body.context).slice(0, 6000)}` : SYSTEM;
  const client = new Anthropic({ apiKey });
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system,
      messages: history,
    });
    if (response.stop_reason === "refusal") {
      return json({ text: "No puedo ayudar con eso. Prueba a plantearlo de otra forma.", used });
    }
    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    return json({ text: text || "No tengo respuesta para eso.", used });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: "Claude está saturado, prueba en un minuto." }, 429);
    if (error instanceof Anthropic.AuthenticationError) return json({ error: "La clave de Anthropic no es válida." }, 500);
    if (error instanceof Anthropic.APIError) return json({ error: `Error de Claude (${error.status}).` }, 502);
    return json({ error: "No se pudo contactar con Claude." }, 502);
  }
});
