// GB Team · copia de seguridad (Supabase Edge Function "copia-seguridad")
// La llama cada domingo el temporizador de la base de datos (pg_cron, ver
// supabase/11_copias_seguridad.sql). Guarda todas las tablas en
// copias/gbteam-AAAA-MM-DD.json (almacén privado) y deja solo las 8 últimas.
// Solo responde si la petición trae la cabecera x-copia-secreto correcta
// (secreto BACKUP_SECRET); si no, 404.
import { createClient } from "npm:@supabase/supabase-js@2";

const KEEP = 8;
const enc = new TextEncoder();
async function same(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))));
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0 && b.length > 0;
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (!(await same(req.headers.get("x-copia-secreto") ?? "", Deno.env.get("BACKUP_SECRET") ?? ""))) {
    return new Response("Not Found", { status: 404 });
  }
  if (req.method !== "POST") return new Response(null, { status: 405 });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data, error } = await sb.rpc("gb_backup_dump");
  if (error) {
    console.error("copia-seguridad: no se pudo leer la base de datos:", error.message);
    return json({ ok: false, error: "No se pudo leer la base de datos" }, 500);
  }

  const name = `gbteam-${new Date().toISOString().slice(0, 10)}.json`;
  const body = JSON.stringify(data);
  const up = await sb.storage.from("copias").upload(name, new Blob([body], { type: "application/json" }), { upsert: true });
  if (up.error) {
    console.error("copia-seguridad: no se pudo guardar:", up.error.message);
    return json({ ok: false, error: "No se pudo guardar la copia" }, 500);
  }

  // Dejar solo las KEEP copias más recientes
  const { data: list } = await sb.storage.from("copias").list("", { limit: 100, sortBy: { column: "name", order: "desc" } });
  const old = (list ?? []).filter((f) => /^gbteam-\d{4}-\d{2}-\d{2}\.json$/.test(f.name)).slice(KEEP).map((f) => f.name);
  if (old.length) await sb.storage.from("copias").remove(old);

  const tablas = Object.keys((data as { tablas?: Record<string, unknown> })?.tablas ?? {}).length;
  console.log(`copia-seguridad: ${name} (${Math.round(body.length / 1024)} KB, ${tablas} tablas); borradas ${old.length} antiguas`);
  return json({ ok: true, archivo: name, kb: Math.round(body.length / 1024), tablas, borradas: old.length });
});
