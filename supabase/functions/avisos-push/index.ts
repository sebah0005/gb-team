// GB Team · avisos con la app cerrada (Supabase Edge Function "avisos-push")
// La llaman los disparadores de supabase/12_avisos_push.sql cuando se crea un
// mensaje, una idea o una tarea, o cambia el responsable de una tarea.
// Decide a quién avisar según las preferencias guardadas de cada dispositivo
// (push_subscriptions.kinds) y envía el aviso con Web Push (VAPID).
//
// Tipos de aviso: mencion, mensaje, asignada, idea, libre.
// Secretos: PUSH_SECRET (cabecera x-push-secreto), VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY y VAPID_SUBJECT.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type Row = Record<string, unknown>;
type Aviso = { to: string[]; kind: string; title: string; body: string; url: string; tag: string };

const enc = new TextEncoder();
async function same(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))));
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0 && b.length > 0;
}
const clip = (s: unknown, n = 160) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

Deno.serve(async (req) => {
  if (!(await same(req.headers.get("x-push-secreto") ?? "", Deno.env.get("PUSH_SECRET") ?? ""))) {
    return new Response("Not Found", { status: 404 });
  }
  if (req.method !== "POST") return new Response(null, { status: 405 });

  let ev: { tabla?: string; op?: string; actor?: string | null; filas?: Row[]; prueba?: { endpoint: string; p256dh: string; auth: string } };
  try { ev = await req.json(); } catch { return new Response("JSON no válido", { status: 400 }); }

  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);

  // Prueba de cifrado y envío contra una suscripción dada (no toca la base de datos)
  if (ev.prueba) {
    try {
      const r = await webpush.sendNotification({ endpoint: ev.prueba.endpoint, keys: { p256dh: ev.prueba.p256dh, auth: ev.prueba.auth } },
        JSON.stringify({ title: "GB Team", body: "Prueba", url: "./" }), { TTL: 60 });
      return Response.json({ ok: true, status: r.statusCode });
    } catch (e) {
      const err = e as { statusCode?: number; message?: string };
      return Response.json({ ok: false, status: err.statusCode ?? null, error: clip(err.message, 200) });
    }
  }

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const [{ data: members }, { data: projects }] = await Promise.all([
    sb.from("allowed_members").select("handle,name"),
    sb.from("projects").select("id,name"),
  ]);
  const name = (k: unknown) => (members ?? []).find((m) => m.handle === k)?.name ?? "Alguien";
  const pname = (id: unknown) => (projects ?? []).find((p) => p.id === id)?.name ?? String(id ?? "");
  const everyone = (members ?? []).map((m) => m.handle as string);
  const others = (...not: unknown[]) => everyone.filter((h) => !not.includes(h));

  const filas = ev.filas ?? [];
  const avisos: Aviso[] = [];

  if (ev.tabla === "messages") {
    for (const m of filas) {
      if (!m.who || m.sys) continue;
      const ch = String(m.channel ?? "general");
      const where = ch === "general" ? "#general" : pname(ch.split("-")[0]);
      const url = ch === "general" ? "./#chat" : `./#${ch}`;
      const text = clip(m.body) || ((m.file as Row | null)?.name ? `📎 ${(m.file as Row).name}` : "");
      const body = String(m.body ?? "");
      const all = body.includes("@todos");
      const mentioned = all ? others(m.who) : (members ?? []).filter((u) => u.handle !== m.who && body.includes("@" + u.name)).map((u) => u.handle as string);
      if (mentioned.length) avisos.push({ to: mentioned, kind: "mencion", title: `${name(m.who)} te mencionó en ${where}`, body: text, url, tag: `msg-${m.id}` });
      const rest = others(m.who, ...mentioned);
      if (rest.length) avisos.push({ to: rest, kind: "mensaje", title: `${name(m.who)} en ${where}`, body: text, url, tag: `msg-${m.id}` });
    }
  }

  if (ev.tabla === "ideas") {
    for (const i of filas) {
      avisos.push({ to: others(i.author), kind: "idea", title: `${name(i.author)} propuso una idea`, body: clip(i.title),
        url: "./#ideas", tag: `idea-${i.id}` });
    }
  }

  if (ev.tabla === "tasks") {
    const open = filas.filter((t) => t.col !== "done");
    // asignadas a alguien (nuevas o que cambian de responsable), salvo a uno mismo
    for (const t of open) {
      if (t.who && t.who !== ev.actor) {
        avisos.push({ to: [String(t.who)], kind: "asignada", title: "Te asignaron una tarea", body: `${clip(t.title, 120)} · ${pname(t.project)}`,
          url: `./#${t.project}-tareas`, tag: `task-${t.id}` });
      }
    }
    // libres: un solo aviso por operación, aunque sean muchas
    const free = open.filter((t) => !t.who && (ev.op === "INSERT" || t.who_antes));
    if (free.length) {
      const ps = [...new Set(free.map((t) => t.project))];
      avisos.push({
        to: others(ev.actor), kind: "libre",
        title: free.length === 1 ? "Hay una tarea libre nueva" : `Hay ${free.length} tareas libres nuevas`,
        body: free.length === 1 ? `${clip(free[0].title, 120)} · ${pname(free[0].project)}` : ps.map(pname).join(", "),
        url: ps.length === 1 ? `./#${ps[0]}-tareas` : "./#tareas", tag: `libres-${ps.join("-")}`,
      });
    }
  }

  if (!avisos.length) return Response.json({ ok: true, enviados: 0 });

  const handles = [...new Set(avisos.flatMap((a) => a.to))];
  const { data: subs } = await sb.from("push_subscriptions").select("id,who,endpoint,p256dh,auth,kinds").in("who", handles);
  let sent = 0;
  const gone: number[] = [];
  await Promise.all(avisos.flatMap((a) =>
    (subs ?? []).filter((s) => a.to.includes(s.who) && (s.kinds ?? []).includes(a.kind)).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: a.title, body: a.body, url: a.url, tag: a.tag }), { TTL: 60 * 60 * 24, urgency: a.kind === "mencion" || a.kind === "asignada" ? "high" : "normal" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.id); // el dispositivo ya no existe
        else console.error("avisos-push: fallo al enviar", code ?? (e as Error).name);
      }
    })
  ));
  if (gone.length) await sb.from("push_subscriptions").delete().in("id", gone);
  return Response.json({ ok: true, enviados: sent, borradas: gone.length });
});
