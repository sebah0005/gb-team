/* ===================== v0.5: ventanas, hilos, comentarios, fijados, avisos, asistente ===================== */
let COMMENTS={},PINS_DB=null,SWREG=null;
const LS=k=>'gb-'+(state.me||'x')+'-'+k;
function lsGet(k,d){try{const v=localStorage.getItem(LS(k));return v?JSON.parse(v):d;}catch(e){return d;}}
function lsSet(k,v){try{localStorage.setItem(LS(k),JSON.stringify(v));}catch(e){}}
const opt=(v,l,sel)=>`<option value="${esc(String(v))}" ${sel?'selected':''}>${esc(l)}</option>`;
const COLS=[['todo','Por hacer'],['doing','En progreso'],['review','En revisión'],['done','Hecho']];

/* ---------- ventana genérica ---------- */
function openModal(title,body){
  const ov=$('#overlay');ov.hidden=false;
  ov.innerHTML=`<div class="palette modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-h"><h2>${esc(title)}</h2><button class="icon-btn sm" type="button" data-act="modal-close" aria-label="Cerrar">${ic('x')}</button></div><div class="modal-b">${body}</div></div>`;
  setTimeout(()=>{const f=ov.querySelector('.modal-b input:not([type=checkbox]):not([type=date]):not([type=time]),.modal-b textarea');if(f){f.focus();if(f.select&&f.tagName==='INPUT')f.select();}},30);
}
function closeModal(){closeSearch();}
const modalBtns=(extra)=>`<div class="row gap"><button class="btn fill sm" type="submit">Guardar</button><button class="btn sm" type="button" data-act="modal-close">Cancelar</button>${extra||''}</div>`;

/* ---------- tareas ---------- */
function phaseOpts(pid,sel){const p=proj(pid);return (p?p.phases:[]).map((ph,i)=>opt(i,`${i+1}. ${ph.name}`,i===sel)).join('');}
function memberOpts(sel,none){return (none?opt('','Sin asignar',!sel):'')+Object.entries(U).map(([k,u])=>opt(k,u.name+(u.pending?' (aún sin cuenta)':''),k===sel)).join('');}
function taskModal(id){
  const t=TASKS.find(x=>x.id===id);if(!t)return;
  const projs=PROJECTS.some(p=>p.id===t.p)?PROJECTS:[...PROJECTS,{id:t.p,name:pname(t.p),phases:[]}];
  openModal('Editar tarea',`<form class="iform" data-form="task-edit" data-id="${t.id}">
  <label class="lbl">Tarea<input id="te-t" value="${esc(t.t)}" required maxlength="200"></label>
  <div class="row gap"><label class="lbl">Proyecto<select id="te-p">${projs.map(x=>opt(x.id,x.name,x.id===t.p)).join('')}</select></label><label class="lbl">Fase<select id="te-ph">${phaseOpts(t.p,t.ph)}</select></label></div>
  <div class="row gap"><label class="lbl">Responsable<select id="te-who">${memberOpts(t.who,true)}</select></label><label class="lbl">Fecha límite<input id="te-due" type="date" value="${t.dueDate||''}"></label></div>
  <div class="row gap"><label class="lbl">Columna<select id="te-col">${COLS.map(([k,l])=>opt(k,l,k===t.col)).join('')}</select></label><label class="chk"><input id="te-today" type="checkbox" ${t.today?'checked':''}> Marcar para hoy</label></div>
  ${modalBtns(`<button class="btn sm danger" type="button" data-act="task-del" data-id="${t.id}">Borrar</button>`)}</form>`);
  const ps=$('#te-p');if(ps)ps.addEventListener('change',()=>{$('#te-ph').innerHTML=phaseOpts(ps.value,0);});
}
async function saveTask(f){
  const id=+f.dataset.id,t=TASKS.find(x=>x.id===id);
  const row={title:$('#te-t').value.trim(),project:$('#te-p').value,phase:+($('#te-ph').value||0),who:$('#te-who').value||null,due_date:$('#te-due').value||null,col:$('#te-col').value,today:$('#te-today').checked};
  if(!row.title)return;
  if(t&&row.col!==t.col){row.prev_col=row.col==='done'?t.col:null;row.done_at=row.col==='done'?new Date().toISOString():null;}
  if(await db(sb.from('tasks').update(row).eq('id',id),'Tarea guardada')){if(t&&row.col==='done'&&t.col!=='done')logAct('completó',row.title);closeModal();await LOAD.tasks();render();}
}

/* ---------- ideas y comentarios ---------- */
function ideaModal(id){
  const i=IDEAS.find(x=>x.id===id);if(!i)return;
  openModal('Editar idea',`<form class="iform" data-form="idea-edit" data-id="${i.id}"><label class="lbl">Título<input id="ie-t" value="${esc(i.t)}" required maxlength="140"></label><label class="lbl">Descripción<textarea id="ie-d" rows="4">${esc(i.d)}</textarea></label><label class="lbl">Etiquetas (separadas por comas)<input id="ie-tags" value="${esc(i.tags.join(', '))}"></label>
  ${modalBtns(`<button class="btn sm danger" type="button" data-act="idea-del" data-id="${i.id}">Borrar idea</button>`)}</form>`);
}
function commentsHtml(id){const cs=COMMENTS[id]||[];return cs.length?cs.map(c=>`<div class="amsg">${av(c.who,28)}<div class="grow"><b>${esc(usr(c.who).name)}</b> <span class="sm faint">${relAgo(c.at)}</span>${c.who===state.me?` <button class="link-x" data-act="icomment-del" data-id="${c.id}" aria-label="Borrar comentario">${ic('x','xs')}</button>`:''}<p>${fmtText(c.text)}</p></div></div>`).join(''):'<p class="sm muted">Todavía no hay comentarios. Escribe el primero.</p>';}
function commentModal(id){
  const i=IDEAS.find(x=>x.id===id);if(!i)return;state.icomments=id;
  openModal(`Comentarios · ${i.t}`,`<div class="mlist" id="ic-list">${commentsHtml(id)}</div><form class="iform" data-form="icomment" data-id="${id}"><textarea id="ic-t" rows="2" placeholder="Escribe un comentario…" required maxlength="2000" data-enter></textarea><div class="row gap"><button class="btn fill sm" type="submit">Comentar</button></div></form>`);
  const l=$('#ic-list');if(l)l.scrollTop=l.scrollHeight;
}
function refreshComments(){if(state.icomments==null)return;const l=$('#ic-list');if(l){l.innerHTML=commentsHtml(state.icomments);l.scrollTop=l.scrollHeight;}}

/* ---------- hilos y mensajes ---------- */
function threadHtml(key,id){
  const l=MSG[key]||[],root=l.find(m=>m.id===id);if(!root)return '<p class="sm muted">Este mensaje ya no existe.</p>';
  const rs=l.filter(m=>m.parent===id);
  return msgHtml(root,0,key,true)+`<div class="divider"><span>${rs.length} ${rs.length===1?'respuesta':'respuestas'}</span></div>`+rs.map(m=>msgHtml(m,0,key,true)).join('');
}
function threadModal(key,id){
  state.thread={key,id};
  openModal('Hilo',`<div class="mlist" id="th-list">${threadHtml(key,id)}</div><form class="iform" data-form="thread" data-key="${esc(key)}" data-id="${id}"><textarea id="th-t" rows="2" placeholder="Responder en el hilo…" required data-enter></textarea><div class="row gap"><button class="btn fill sm" type="submit">Responder</button></div></form>`);
  const l=$('#th-list');if(l)l.scrollTop=l.scrollHeight;hydrateImgs();
}
function refreshThread(){const t=state.thread;if(!t)return;const l=$('#th-list');if(l){l.innerHTML=threadHtml(t.key,t.id);l.scrollTop=l.scrollHeight;hydrateImgs();}}
const findMsg=(key,id)=>(MSG[key]||[]).find(m=>m.id===id);

/* ---------- proyectos ---------- */
function projModal(id){
  const p=[...PROJECTS,...PENDING,...ARCHIVED].find(x=>x.id===id);if(!p)return;
  const active=PROJECTS.includes(p),pending=PENDING.includes(p);
  openModal('Editar proyecto',`<form class="iform" data-form="proj-edit" data-id="${p.id}"><label class="lbl">Nombre<input id="pe-n" value="${esc(p.name)}" required maxlength="80"></label><label class="lbl">Descripción<textarea id="pe-d" rows="3">${esc(p.desc||'')}</textarea></label>
  <div class="lbl">Responsables<div class="checks">${Object.entries(U).map(([k,u])=>`<label class="chk"><input type="checkbox" name="pe-o" value="${k}" ${p.owners.includes(k)?'checked':''}> ${esc(u.name)}</label>`).join('')}</div></div>
  ${active?`<label class="lbl">Fases (una por línea, en orden)<textarea id="pe-ph" rows="5">${esc(p.phases.map(x=>x.name).join('\n'))}</textarea></label><p class="sm muted">Si quitas una fase, sus tareas pasan a la última fase que quede.</p>`:''}
  ${modalBtns(active?`<button class="btn sm danger" type="button" data-act="proj-archive" data-id="${p.id}">Archivar proyecto</button>`:pending?`<button class="btn sm danger" type="button" data-act="proj-del" data-id="${p.id}">Borrar</button>`:'')}</form>`);
}
async function saveProj(f){
  const id=f.dataset.id,p=[...PROJECTS,...PENDING,...ARCHIVED].find(x=>x.id===id);if(!p)return;
  const row={name:$('#pe-n').value.trim(),descr:$('#pe-d').value.trim(),owners:[...document.querySelectorAll('input[name=pe-o]:checked')].map(x=>x.value)};
  if(!row.name)return;
  const phT=$('#pe-ph');let fix=null;
  if(phT){const names=phT.value.split('\n').map(s=>s.trim()).filter(Boolean);if(!names.length){toast('El proyecto necesita al menos una fase');return;}
    row.phases=names.map((n,i)=>({name:n,desc:((p.phases.find(x=>x.name===n)||p.phases[i]||{}).desc)||''}));
    if(names.length<p.phases.length)fix=names.length-1;}
  if(!await db(sb.from('projects').update(row).eq('id',id),'Proyecto guardado'))return;
  if(fix!=null)await db(sb.from('tasks').update({phase:fix}).eq('project',id).gt('phase',fix));
  closeModal();await Promise.all([LOAD.projects(),LOAD.tasks()]);render();
}

/* ---------- formularios sencillos ---------- */
function decisionModal(pid){openModal('Nueva decisión',`<form class="iform" data-form="decision" data-id="${pid}"><label class="lbl">Qué se decidió<input id="de-t" required maxlength="200" placeholder="Ej.: El juego sale el 15 de enero"></label><div class="row gap"><label class="lbl">Quién participó<input id="de-w" value="Todos" maxlength="60"></label><label class="lbl">Fecha<input id="de-d" type="date" value="${TODAY}" required></label></div>${modalBtns()}</form>`);}
function pinModal(){openModal('Nuevo fijado',`<form class="iform" data-form="pin"><label class="lbl">Título<input id="pi-t" required maxlength="80" placeholder="Ej.: Contraseña del wifi del local"></label><label class="lbl">Detalle<input id="pi-d" maxlength="160"></label>${modalBtns()}</form>`);}
function msgEditModal(key,id){const m=findMsg(key,id);if(!m)return;openModal('Editar mensaje',`<form class="iform" data-form="msg-edit" data-key="${esc(key)}" data-id="${id}"><textarea id="me-t" rows="4" required maxlength="4000">${esc(m.text||'')}</textarea>${modalBtns()}</form>`);}

/* ---------- no leídos (se recuerdan por dispositivo) ---------- */
function initUnread(){
  state.lastRead=lsGet('read',null);const now=new Date().toISOString();
  if(!state.lastRead){state.lastRead={};Object.keys(MSG).forEach(k=>state.lastRead[k]=now);lsSet('read',state.lastRead);}
  state.unread={};Object.entries(MSG).forEach(([k,ms])=>{const lr=state.lastRead[k]||'';const n=ms.filter(m=>m.who&&m.who!==state.me&&!m.sys&&m.at>lr).length;if(n)state.unread[k]=n;});
}
function markRead(k){if(!state.lastRead)return;state.lastRead[k]=new Date().toISOString();lsSet('read',state.lastRead);}

/* ---------- avisos del dispositivo ---------- */
function loadNotifPrefs(){const s=lsGet('notif',null);if(Array.isArray(s))NOTIF_SETTINGS.forEach((n,i)=>{if(typeof s[i]==='boolean')n.on=s[i];});}
const notifOn=i=>!!(NOTIF_SETTINGS[i]&&NOTIF_SETTINGS[i].on);
/* ---------- avisos con la app cerrada (Web Push) ---------- */
const PUSH_KINDS={0:'mencion',1:'mensaje',2:'asignada',4:'idea',6:'libre'};
// si este dispositivo recibe avisos push, esos tipos los manda el servidor y aquí no se repiten
const localOn=i=>notifOn(i)&&!(state.pushOn&&PUSH_KINDS[i]);
const pushKinds=()=>Object.entries(PUSH_KINDS).filter(([i])=>notifOn(+i)).map(([,k])=>k);
const pushSupported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&!!CFG.vapidPublicKey;
const b64u=s=>{const p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(r,c=>c.charCodeAt(0));};
async function pushReg(){return SWREG||await navigator.serviceWorker.ready;}
async function pushCheck(){if(!pushSupported())return;try{const s=await (await pushReg()).pushManager.getSubscription();state.pushOn=!!s;if(s)await pushSave(s);}catch(e){state.pushOn=false;}if(R.view==='ajustes')safeRender();}
async function pushSave(s){const j=s.toJSON();const {error}=await sb.rpc('push_save',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_kinds:pushKinds()});if(error)console.warn('push_save',error.message);return !error;}
async function pushOn(){
  if(!pushSupported()){toast('Este dispositivo no admite avisos con la app cerrada');return;}
  if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){toast('Sin permiso para avisos');render();return;}
  try{const reg=await pushReg();const s=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(CFG.vapidPublicKey)});
    if(await pushSave(s)){state.pushOn=true;toast('Listo: te llegarán avisos aunque GB Team esté cerrada');}else toast('No se pudo guardar la suscripción');}
  catch(e){console.warn(e);toast('No se pudieron activar: '+(e.message||e));}
  render();
}
async function pushOff(){
  try{const s=await (await pushReg()).pushManager.getSubscription();if(s){await sb.from('push_subscriptions').delete().eq('endpoint',s.endpoint);await s.unsubscribe();}}catch(e){console.warn(e);}
  state.pushOn=false;toast('Avisos con la app cerrada desactivados en este dispositivo');render();
}
const canNotify=()=>'Notification' in window&&Notification.permission==='granted';
async function notify(title,body,hash,force){
  if(!canNotify())return;if(!force&&!document.hidden&&document.hasFocus())return;
  const url='./'+(hash||'');const opts={body:String(body||'').slice(0,180),icon:'icons/icon-192.png',badge:'icons/icon-192.png',data:{url},tag:title+(hash||'')};
  try{if(SWREG){await SWREG.showNotification(title,opts);return;}}catch(e){}
  try{const n=new Notification(title,opts);n.onclick=()=>{window.focus();if(hash)location.hash=hash;n.close();};}catch(e){}
}
function notifyMsg(r){
  if(r.who===state.me||r.sys)return;const me=usr(state.me).name,k=r.channel,body=r.body||(r.file?'📎 '+r.file.name:'');
  const where=k==='general'?'#general':pname(k.split('-')[0]),hash=k==='general'?'#chat':'#'+k;
  if(body&&(body.includes('@'+me)||body.includes('@todos'))){if(localOn(0))notify(`${usr(r.who).name} te mencionó en ${where}`,body,hash);}
  else if(localOn(1)&&(document.hidden||chatKey()!==k))notify(`${usr(r.who).name} en ${where}`,body,hash);
}
async function reloadTasksNotify(){
  const before=new Set(TASKS.filter(t=>t.who===state.me).map(t=>t.id)),known=new Set(TASKS.map(t=>t.id));await LOAD.tasks();
  const fresh=TASKS.filter(t=>!t.who&&t.col!=='done'&&!known.has(t.id));
  if(localOn(6)&&fresh.length){const ps=[...new Set(fresh.map(t=>t.p))];notify(fresh.length===1?'Hay una tarea libre nueva':`Hay ${fresh.length} tareas libres nuevas`,fresh.length===1?`${fresh[0].t} · ${pname(fresh[0].p)}`:ps.map(pname).join(', '),ps.length===1?'#'+ps[0]+'-tareas':'#tareas');}
  if(localOn(2))TASKS.filter(t=>t.who===state.me&&!before.has(t.id)&&t.col!=='done').forEach(t=>notify('Te asignaron una tarea',`${t.t} · ${pname(t.p)}`,'#'+t.p+'-tareas'));
}
async function reloadIdeasNotify(){
  const before=new Set(IDEAS.map(i=>i.id));await LOAD.ideas();
  if(localOn(4))IDEAS.filter(i=>!before.has(i.id)&&i.by!==state.me).forEach(i=>notify(`${usr(i.by).name} propuso una idea`,i.t,'#ideas'));
}
function reminderTick(){
  if(!state.me||!canNotify())return;const now=new Date();
  if(notifOn(5))EVENTS.filter(e=>e.k==='meet'&&e.d===TODAY&&/^\d{1,2}:\d{2}$/.test(e.hora||'')).forEach(e=>{
    const [h,m]=e.hora.split(':').map(Number),start=new Date(now);start.setHours(h,m,0,0);const mins=(start-now)/60000;
    if(mins>0&&mins<=60&&!lsGet('meet-'+e.id,false)){lsSet('meet-'+e.id,true);notify(`${e.t} en ${Math.round(mins)} min`,`Hoy a las ${e.hora}`,'#calendario',true);}});
  if(notifOn(3)&&now.getHours()>=9&&lsGet('dueday','')!==TODAY){const ts=TASKS.filter(t=>t.who===state.me&&t.col!=='done'&&t.dueDate&&t.dueDate<=TOMORROW);
    lsSet('dueday',TODAY);if(ts.length)notify(ts.length===1?'Tienes 1 tarea por vencer':`Tienes ${ts.length} tareas por vencer`,ts.slice(0,4).map(t=>`${t.t} (${t.due})`).join(' · '),'#tareas',true);}
}
setInterval(reminderTick,60000);

/* ---------- app instalable ---------- */
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();state.installEvt=e;if(R.view==='ajustes')safeRender();});
window.addEventListener('appinstalled',()=>{state.installEvt=null;toast('GB Team instalada');safeRender();});
function registerSW(){if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))navigator.serviceWorker.register('sw.js').then(r=>{SWREG=r;}).catch(e=>console.warn('SW',e));}
function installHtml(){
  if(isStandalone())return '<p class="sm muted">Ya la estás usando como app. 🎉</p>';
  if(state.installEvt)return `<p class="sm muted">Se abre a pantalla completa, con su icono, como cualquier app.</p><button class="btn fill sm" data-act="install">${ic('down')}Instalar GB Team</button>`;
  if(isIOS())return '<p class="sm muted">En iPhone o iPad, abre esta página en <b>Safari</b>, toca <b>Compartir</b> (el cuadrado con la flecha) y elige <b>“Añadir a pantalla de inicio”</b>.</p>';
  return '<p class="sm muted">En Chrome, Edge o Brave: menú del navegador → <b>“Instalar GB Team”</b> o <b>“Añadir a pantalla de inicio”</b>. Si no aparece, recarga la página una vez.</p>';
}

/* ---------- asistente Claude ---------- */
function assistContext(){
  const mine=TASKS.filter(t=>t.who===state.me&&t.col!=='done').slice(0,12).map(t=>`- ${t.t} (${pname(t.p)}${t.dueDate?', vence '+t.dueDate:''}, ${t.col})`).join('\n');
  const evs=EVENTS.filter(e=>e.d>=TODAY).slice(0,6).map(e=>`- ${e.d} ${e.hora||''} ${e.t}`).join('\n');
  const ps=PROJECTS.map(p=>`- ${p.name}: ${projPct(p)}%, fase ${curPhase(p)+1}/${p.phases.length} (${p.phases[curPhase(p)].name})`).join('\n');
  return `Hoy es ${TODAY}. Quien pregunta: ${usr(state.me).name}.\nSus tareas pendientes:\n${mine||'- ninguna'}\nPróximos eventos:\n${evs||'- ninguno'}\nProyectos activos:\n${ps||'- ninguno'}`;
}
