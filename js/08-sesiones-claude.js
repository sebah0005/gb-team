/* ===================== v0.6: sesiones de trabajo y claves para Claude ===================== */
let SESSIONS=[],TOKENS=null,SESS_OK=false;
const TIPO_L={tarea:'Tarea',tarea_nueva:'Nueva tarea',idea:'Idea',decision:'Decisión',evento:'Evento',nota:'Nota'};
const COL_L={todo:'Por hacer',doing:'En progreso',review:'En revisión',done:'Hecho'};
function changeTxt(c){
  if(c.tipo==='tarea')return `${esc(c.titulo||'')} <span class="faint">→ ${esc(COL_L[c.ahora]||c.ahora||'')}</span>`;
  if(c.tipo==='tarea_nueva')return `${esc(c.titulo||'')}${c.proyecto?` <span class="faint">· ${esc(pname(c.proyecto))}</span>`:''}`;
  if(c.tipo==='evento')return `${esc(c.titulo||'')} <span class="faint">· ${esc(c.fecha||'')}</span>`;
  return esc(c.titulo||'');
}
function sessionCard(s){
  const d=s.details||{},ch=d.cambios||[],er=d.errores||[];
  const dt=new Date(s.created_at);
  return `<article class="card sess"><header class="sess-h">${av(s.who,32)}<div class="grow"><b>${esc(usr(s.who).name)}</b><span class="sm muted"> · ${fmtDay(iso(dt))} ${pad(dt.getHours())}:${pad(dt.getMinutes())}${s.hours?` · ${s.hours} h`:''} · ${s.source==='pegado'?'pegado a mano':'enviado por Claude'}</span>${!R.proj&&s.project?`<span class="pill">${esc(pname(s.project))}</span>`:''}</div>${s.who===state.me?`<button class="icon-btn sm" data-act="sess-del" data-id="${s.id}" aria-label="Borrar informe">${ic('x','xs')}</button>`:''}</header>
  <p class="sess-sum">${fmtText(s.summary)}</p>
  ${ch.length?`<ul class="sess-ch">${ch.map(c=>`<li><span class="pill">${TIPO_L[c.tipo]||esc(c.tipo)}</span><span>${changeTxt(c)}</span></li>`).join('')}</ul>`:''}
  ${er.length?`<details class="sess-err"><summary class="sm">${er.length} ${er.length===1?'cambio no se pudo aplicar':'cambios no se pudieron aplicar'}</summary><ul>${er.map(e=>`<li class="sm muted">${esc(TIPO_L[e.tipo]||e.tipo)} ${esc(e.titulo||e.id||'')}: ${esc(e.error)}</li>`).join('')}</ul></details>`:''}</article>`;
}
function viewSesiones(p){
  const list=SESSIONS.filter(s=>!p||s.project===p.id);
  return `<div class="page"><div class="page-h"><div><h2>Sesiones de trabajo</h2><p class="muted sm">Al terminar, dile a tu Claude <b>“actualiza GB Team”</b>: marca tareas, crea las nuevas y deja aquí el resumen. Los porcentajes se actualizan solos.</p></div>
  <div class="row gap wrap"><button class="btn sm" data-act="sess-prompt">${ic('copy')}Instrucciones para Claude</button><button class="btn fill sm" data-act="sess-paste">${ic('up')}Pegar informe</button></div></div>
  ${list.length?list.map(sessionCard).join(''):empty(!SESS_OK?'Falta aplicar la mejora 5 en Supabase para usar las sesiones.':'Todavía no hay informes de sesión.')}</div>`;
}
const GB_FORMAT=`FORMATO DEL INFORME DE SESIÓN DE GB TEAM (JSON):
{
  "proyecto": "id o nombre del proyecto principal de la sesión",
  "resumen": "Qué se hizo, en 2 a 6 frases claras (obligatorio)",
  "proyectos_nuevos": [ { "nombre": "…", "descripcion": "…", "fases": ["Diseño","Desarrollo","Lanzamiento"], "responsables": ["seb"] } ],
  "horas": 2.5,
  "tareas_actualizar": [ { "id": 12, "estado": "hecho" } ],
  "tareas_nuevas": [ { "titulo": "…", "responsable": "seb", "fecha": "2026-12-05", "fase": 2, "estado": "por hacer" } ],
  "ideas_nuevas": [ { "titulo": "…", "descripcion": "…", "etiquetas": ["Roblox"], "proyecto": "swhite" } ],
  "decisiones": [ { "titulo": "…", "quien": "Sebastian y Máximo" } ],
  "eventos_nuevos": [ { "fecha": "2026-12-06", "hora": "16:00", "titulo": "…", "tipo": "reunion" } ],
  "nota": { "titulo": "…", "contenido": "Detalles técnicos o pasos, en texto" }
}
REGLAS:
- Solo "resumen" es obligatorio; omite las listas vacías.
- En "ideas_nuevas", pon "proyecto" (id o nombre) solo si la idea es para mejorar un proyecto que ya existe; sin "proyecto" es una idea de proyecto nuevo.
- Para cambiar tareas que ya existen usa su "id" (está en el estado del equipo). No crees una tarea nueva si ya existe una parecida.
- "estado" puede ser: por hacer, en progreso, en revisión, hecho.
- "responsable" es la clave del socio (seb, max, jes, jos…). Si no se indica, es quien envía.
- "fase" es el número de fase (1, 2, 3…) o parte de su nombre; si no se indica, va a la fase actual.
- Fechas en formato AAAA-MM-DD.
- No inventes trabajo: incluye solo lo que de verdad se hizo o se decidió en la sesión.
- "proyectos_nuevos" solo si de verdad empieza un proyecto que no existe; después puedes usar su nombre en "proyecto" y en las tareas.
- No se pueden borrar cosas con el informe.`;
async function copyPrompt(){
  let st='';try{const {data,error}=await sb.rpc('gb_my_state');if(error)throw error;st=JSON.stringify(data,null,1);}catch(e){toast('Falta aplicar la mejora 5 en Supabase');return;}
  const txt=`Al final de esta sesión de trabajo, prepara el informe para GB Team (la web de mi asociación).\n\n${GB_FORMAT}\n\nESTADO ACTUAL DEL EQUIPO (para usar los "id" de las tareas que ya existen):\n${st}\n\nResponde SOLO con el JSON del informe dentro de un bloque de código, para que yo lo copie y lo pegue en GB Team → Sesiones → "Pegar informe".`;
  try{await navigator.clipboard.writeText(txt);toast('Instrucciones copiadas: pégalas en tu chat con Claude');}catch(e){openModal('Instrucciones para Claude',`<p class="sm muted">Copia este texto y pégalo en tu chat con Claude:</p><textarea rows="12" readonly>${esc(txt)}</textarea>`);}
}
function pasteModal(){openModal('Pegar informe de sesión',`<form class="iform" data-form="sess-paste"><p class="sm muted">Pega aquí el JSON que te dio Claude (puede venir dentro de un bloque de código).</p><textarea id="sp-t" rows="12" required placeholder='{ "proyecto": "roblox", "resumen": "…" }'></textarea><div class="row gap"><button class="btn fill sm" type="submit">Aplicar informe</button><button class="btn sm" type="button" data-act="modal-close">Cancelar</button></div></form>`);}
function parseReport(txt){const a=txt.indexOf('{'),b=txt.lastIndexOf('}');if(a<0||b<a)throw new Error('No encuentro un JSON en el texto');return JSON.parse(txt.slice(a,b+1));}
function reportResult(d){
  const ch=d.cambios||[],er=d.errores||[],pg=Object.entries(d.progreso||{});
  openModal('Informe aplicado',`<p>✓ ${ch.length} ${ch.length===1?'cambio aplicado':'cambios aplicados'}${er.length?` · ${er.length} con problemas`:''}.</p>
  ${pg.length?`<ul class="sess-ch">${pg.map(([k,v])=>`<li><span class="pill">${esc(pname(k))}</span><span>${v}% completado</span></li>`).join('')}</ul>`:''}
  ${er.length?`<ul>${er.map(e=>`<li class="sm muted">${esc(TIPO_L[e.tipo]||e.tipo)} ${esc(e.titulo||e.id||'')}: ${esc(e.error)}</li>`).join('')}</ul>`:''}<div class="row gap"><button class="btn fill sm" type="button" data-act="modal-close">Listo</button></div>`);
}

/* claves personales */
function tokensHtml(){
  if(TOKENS===null)return '<p class="sm muted">Falta aplicar la mejora 5 en Supabase para crear claves.</p>';
  return `${TOKENS.length?`<ul class="toks">${TOKENS.map(t=>`<li><div class="grow"><b>${esc(t.label)}</b><span class="sm muted"> · termina en …${esc(t.hint)} · ${t.last_used_at?'usada '+relAgo(t.last_used_at):'sin usar'}</span></div><button class="btn sm" data-act="tok-del" data-id="${t.id}">Anular</button></li>`).join('')}</ul>`:'<p class="sm muted">Todavía no has creado ninguna clave.</p>'}
  <form class="row gap" data-form="tok-new"><input id="tok-l" maxlength="40" placeholder="Nombre (ej.: Claude del portátil)" aria-label="Nombre de la clave"><button class="btn fill sm" type="submit">${ic('plus')}Crear clave</button></form>`;
}
function tokenShown(t){
  const ps=`New-Item -Force -ItemType Directory "$HOME\\.gbteam" | Out-Null; Set-Content -NoNewline -Encoding ascii "$HOME\\.gbteam\\token" "${t}"`;
  const sh=`mkdir -p ~/.gbteam && printf '%s' '${t}' > ~/.gbteam/token && chmod 600 ~/.gbteam/token`;
  openModal('Tu clave de GB Team',`<p class="sm">Esta clave solo se muestra <b>ahora</b>. Guárdala en tu ordenador para que tu Claude pueda usarla. No la compartas: quien la tenga puede actualizar GB Team en tu nombre (si se filtra, anúlala en Ajustes).</p>
  <label class="lbl">Windows (PowerShell): pega y ejecuta en una terminal<textarea rows="3" readonly id="tk-ps">${esc(ps)}</textarea></label><button class="btn sm" type="button" data-act="copy-el" data-el="tk-ps">${ic('copy')}Copiar comando de Windows</button>
  <label class="lbl">Mac o Linux (Terminal)<textarea rows="2" readonly id="tk-sh">${esc(sh)}</textarea></label><button class="btn sm" type="button" data-act="copy-el" data-el="tk-sh">${ic('copy')}Copiar comando de Mac/Linux</button>
  <p class="sm muted">Después, en Claude Code o en la app de Claude con acceso a tu ordenador, instala la habilidad <b>actualizar-gbteam</b> (está en el repositorio, carpeta <code>claude/</code>) y al terminar cada sesión dile: <b>“actualiza GB Team”</b>.</p>
  <div class="row gap"><button class="btn fill sm" type="button" data-act="modal-close">Ya la guardé</button></div>`);
}
