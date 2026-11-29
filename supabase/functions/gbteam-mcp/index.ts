// GB Team · conector MCP (Supabase Edge Function "gbteam-mcp")
// Deja que Claude en claude.ai lea y actualice los DATOS de GB Team (no la web)
// con las mismas funciones que usa el skill actualizar-gbteam:
//   gbteam_estado     → gb_api_state
//   gbteam_actualizar → gb_api_update   (no hay ninguna herramienta para borrar)
//
// Se despliega con --no-verify-jwt y solo responde en
//   https://<proyecto>.supabase.co/functions/v1/gbteam-mcp/<GBTEAM_MCP_SECRET>
// Cualquier otra ruta devuelve 404.
//
// Secretos (supabase secrets set): GBTEAM_TOKEN (clave personal de GB Team)
// y GBTEAM_MCP_SECRET (segmento secreto de la URL). Nunca se escriben en logs
// ni en las respuestas.

const FN = "gbteam-mcp";
const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

const enc = new TextEncoder();
async function sha256(s: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}
// Comparación en tiempo constante: se comparan las huellas (siempre 32 bytes).
async function sameSecret(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0 && b.length > 0;
}

const notFound = () => new Response("Not Found", { status: 404 });
const rpcOut = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const ok = (id: unknown, result: unknown) => rpcOut({ jsonrpc: "2.0", id, result });
const fail = (id: unknown, code: number, message: string) => rpcOut({ jsonrpc: "2.0", id, error: { code, message } });

const TASK_STATE = { type: "string", description: "por hacer, en progreso, en revisión o hecho" };
const TOOLS = [
  {
    name: "gbteam_estado",
    title: "Estado de GB Team",
    description:
      "Lee el estado actual de GB Team: quién eres, socios, proyectos (id, fases, fase actual, % de avance), tareas (id, título, proyecto, fase, responsable, estado, fecha), ideas, próximos eventos y últimas sesiones. Llámala siempre antes de gbteam_actualizar para usar los id reales y no duplicar tareas.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: "gbteam_actualizar",
    title: "Subir informe de sesión a GB Team",
    description:
      "Sube a GB Team el informe de una sesión de trabajo (mismo formato que el skill actualizar-gbteam). Solo 'resumen' es obligatorio; omite las listas vacías. Tareas que ya existen → 'tareas_actualizar' con su id; marca 'hecho' solo lo terminado de verdad. En 'ideas_nuevas', pon 'proyecto' solo si la idea es una mejora de un proyecto que ya existe. Fechas AAAA-MM-DD. 'responsable' es la clave del socio (seb, max, jes, jos…). No borra nada. Devuelve los cambios aplicados, los errores y el nuevo % de cada proyecto tocado.",
    inputSchema: {
      type: "object",
      required: ["resumen"],
      properties: {
        proyecto: { type: "string", description: "id o nombre del proyecto principal de la sesión" },
        resumen: { type: "string", description: "Qué se hizo, en 2 a 6 frases claras" },
        horas: { type: "number" },
        proyectos_nuevos: {
          type: "array",
          items: {
            type: "object",
            required: ["nombre"],
            properties: {
              nombre: { type: "string" }, descripcion: { type: "string" },
              fases: { type: "array", items: { type: "string" } },
              responsables: { type: "array", items: { type: "string" } },
            },
          },
        },
        tareas_actualizar: {
          type: "array",
          items: {
            type: "object",
            required: ["id"],
            properties: {
              id: { type: "integer" }, estado: TASK_STATE, titulo: { type: "string" },
              responsable: { type: "string" }, fecha: { type: "string" }, fase: { type: ["integer", "string"] },
            },
          },
        },
        tareas_nuevas: {
          type: "array",
          items: {
            type: "object",
            required: ["titulo"],
            properties: {
              titulo: { type: "string" }, proyecto: { type: "string" }, responsable: { type: "string" },
              fecha: { type: "string" }, fase: { type: ["integer", "string"] }, estado: TASK_STATE,
            },
          },
        },
        ideas_nuevas: {
          type: "array",
          items: {
            type: "object",
            required: ["titulo"],
            properties: {
              titulo: { type: "string" }, descripcion: { type: "string" },
              etiquetas: { type: "array", items: { type: "string" } },
              proyecto: { type: "string", description: "Solo si es una mejora de un proyecto existente" },
            },
          },
        },
        decisiones: {
          type: "array",
          items: {
            type: "object",
            required: ["titulo"],
            properties: { titulo: { type: "string" }, quien: { type: "string" }, fecha: { type: "string" }, proyecto: { type: "string" } },
          },
        },
        eventos_nuevos: {
          type: "array",
          items: {
            type: "object",
            required: ["titulo", "fecha"],
            properties: {
              titulo: { type: "string" }, fecha: { type: "string" }, hora: { type: "string" },
              tipo: { type: "string", description: "reunion, lanzamiento, entrega u otro" },
            },
          },
        },
        nota: {
          type: "object",
          properties: { titulo: { type: "string" }, contenido: { type: "string" } },
        },
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];

async function callRpc(fn: string, args: Record<string, unknown>): Promise<{ ok: boolean; data: unknown }> {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_token: Deno.env.get("GBTEAM_TOKEN") ?? "", ...args }),
  });
  const text = await r.text();
  let data: unknown = text;
  try { data = JSON.parse(text); } catch { /* texto plano */ }
  return { ok: r.ok, data };
}

const toolText = (data: unknown, isError = false) => ({
  content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }],
  ...(isError ? { isError: true } : {}),
});

async function handle(msg: { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> }) {
  const { id, method, params = {} } = msg;
  switch (method) {
    case "initialize": {
      const asked = String(params.protocolVersion ?? "");
      return ok(id, {
        protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "gbteam", title: "GB Team", version: "1.0.0" },
        instructions:
          "GB Team guarda los proyectos, tareas, ideas y sesiones de trabajo de la asociación. Para registrar una sesión: llama primero a gbteam_estado, relaciona el trabajo con las tareas existentes por su id y después envía el informe con gbteam_actualizar. No inventes trabajo.",
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS });
    case "tools/call": {
      const name = String(params.name ?? "");
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      if (!Deno.env.get("GBTEAM_TOKEN")) return ok(id, toolText("El conector no está configurado (falta GBTEAM_TOKEN).", true));
      if (name === "gbteam_estado") {
        const r = await callRpc("gb_api_state", {});
        return ok(id, toolText(r.ok ? r.data : (r.data as { message?: string })?.message ?? r.data, !r.ok));
      }
      if (name === "gbteam_actualizar") {
        if (typeof args !== "object" || Array.isArray(args) || typeof args.resumen !== "string" || !args.resumen.trim()) {
          return ok(id, toolText('Falta "resumen".', true));
        }
        const r = await callRpc("gb_api_update", { p_update: args });
        return ok(id, toolText(r.ok ? r.data : (r.data as { message?: string })?.message ?? r.data, !r.ok));
      }
      return fail(id, -32602, `Herramienta desconocida: ${name}`);
    }
    default:
      return fail(id, -32601, `Método no soportado: ${method}`);
  }
}

Deno.serve(async (req) => {
  // Ruta: /gbteam-mcp/<secreto> (a veces llega con /functions/v1 delante)
  const parts = new URL(req.url).pathname.split("/").filter(Boolean);
  const i = parts.indexOf(FN);
  const given = i >= 0 && parts.length === i + 2 ? parts[i + 1] : "";
  if (!(await sameSecret(given, Deno.env.get("GBTEAM_MCP_SECRET") ?? ""))) return notFound();

  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });

  let msg: unknown;
  try { msg = await req.json(); } catch { return fail(null, -32700, "JSON no válido"); }
  if (Array.isArray(msg)) return fail(null, -32600, "No se admiten lotes");
  const m = msg as { id?: unknown; method?: string };
  if (!m || typeof m.method !== "string") return fail(m?.id ?? null, -32600, "Petición no válida");
  // Notificaciones (sin id): se aceptan sin respuesta
  if (m.id === undefined || m.id === null) return new Response(null, { status: 202 });

  try {
    return await handle(m);
  } catch (e) {
    console.error("gbteam-mcp: error interno", e instanceof Error ? e.name : "desconocido");
    return fail(m.id, -32603, "Error interno del conector");
  }
});
