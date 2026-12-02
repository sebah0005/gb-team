/* ===================== Supabase: sesión, carga, tiempo real ===================== */
const CFG=window.GB_CONFIG||{};
const BUCKET='archivos',MAX_FILE=50*1024*1024;
let sb=null,presence=null,SESSION=null;
const ONLINE=new Set(),URLS={};
const DOW_L=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];

function relAgo(ts){const s=(Date.now()-new Date(ts))/1000;if(s<60)return 'ahora';if(s<3600)return `hace ${Math.floor(s/60)} min`;if(s<86400)return `hace ${Math.floor(s/3600)} h`;const d=Math.floor(s/86400);if(d===1)return 'ayer';if(d<7)return `hace ${d} días`;return fmtDay(iso(new Date(ts)));}
function msgTime(ts){const d=new Date(ts),k=iso(d);if(k===TODAY)return d.getHours()+':'+pad(d.getMinutes());const y=new Date();y.setDate(y.getDate()-1);if(k===iso(y))return 'Ayer';return fmtDay(k);}
function dueLabel(t){if(!t.dueDate)return t.col==='review'?'revisar':null;if(t.dueDate<TODAY)return 'vencida';if(t.dueDate===TODAY)return 'hoy';if(t.dueDate===TOMORROW)return 'mañana';return fmtDay(t.dueDate);}
function whenLabel(d){return d===TODAY?'hoy':d===TOMORROW?'mañana':fmtDay(d);}
const isImg=n=>/\.(png|jpe?g|gif|webp)$/i.test(n||'');
const imgAttr=p=>`data-path="${esc(p)}"${URLS[p]&&URLS[p].exp>Date.now()?` src="${URLS[p].u}"`:''}`;
function clean(html){const t=document.createElement('template');t.innerHTML=html||'';
  t.content.querySelectorAll('script,style,iframe,object,embed,link,meta,form,input,button,textarea,select,svg,math').forEach(x=>x.remove());
  t.content.querySelectorAll('*').forEach(el=>[...el.attributes].forEach(a=>{const n=a.name.toLowerCase();if(n.startsWith('on')||n==='style'||n==='srcdoc'||(['href','src','xlink:href','action'].includes(n)&&/^\s*(javascript|data|vbscript):/i.test(a.value)))el.removeAttribute(a.name);}));
  return t.innerHTML;}
function actHtml(text){const [v,o]=String(text||'').split('|');return `${esc(v)}${o?` <b>${esc(o)}</b>`:''}`;}

const mapTask=r=>({id:r.id,t:r.title,p:r.project,ph:r.phase,who:r.who,col:r.col,prevCol:r.prev_col,dueDate:r.due_date,today:r.today,get due(){return dueLabel(this);}});
const mapMsg=r=>({id:r.id,who:r.who,at:r.created_at,time:msgTime(r.created_at),text:r.body,sys:r.sys||undefined,file:r.file||undefined,react:r.react||{},parent:r.parent_id||null,edited:!!r.edited_at});
async function q(p){const {data,error}=await p;if(error)throw error;return data;}
const LOAD={
  profiles:async()=>{const rows=await q(sb.from('profiles').select('*').order('created_at'));const old=U;U={};rows.forEach(r=>{U[r.handle]={id:r.id,name:r.name,ini:r.ini,hex:r.hex,manual:r.status,status:(old[r.handle]||{}).status||'off',note:r.note};});
    const {data:dir}=await sb.rpc('member_directory');(dir||[]).forEach(d=>{if(!U[d.handle])U[d.handle]={id:null,name:d.name,ini:d.ini,hex:d.hex,manual:'off',status:'off',note:'Aún no ha creado su cuenta',pending:true};});applyPresence();},
  comments:async()=>{const {data,error}=await sb.from('idea_comments').select('*').order('created_at');COMMENTS={};if(error)return;data.forEach(r=>(COMMENTS[r.idea_id]=COMMENTS[r.idea_id]||[]).push({id:r.id,who:r.who,text:r.body,at:r.created_at}));},
  sessions:async()=>{const {data,error}=await sb.from('sessions').select('*').order('created_at',{ascending:false}).limit(200);SESS_OK=!error;SESSIONS=error?[]:data;},
  tokens:async()=>{const {data,error}=await sb.from('api_tokens').select('id,label,hint,created_at,last_used_at').order('created_at');TOKENS=error?null:data;},
  pins:async()=>{const {data,error}=await sb.from('pins').select('*').order('created_at');PINS_DB=error?null:data.map(r=>({id:r.id,t:r.title,d:r.detail}));},
  projects:async()=>{const rows=await q(sb.from('projects').select('*').order('created_at'));PROJECTS=[];PENDING=[];ARCHIVED=[];FOLDERS={};
    rows.forEach(r=>{const x={id:r.id,name:r.name,desc:r.descr,panels:Array.isArray(r.panels)?r.panels.filter(x=>x&&safeUrl(x.url)):[],owners:r.owners||[],channels:(r.channels&&r.channels.length)?r.channels:['chat'],phases:Array.isArray(r.phases)?r.phases:[],folders:Array.isArray(r.folders)?r.folders:[]};
      FOLDERS[r.id]=x.folders;
      if(r.status==='active'){if(!x.phases.length)x.phases=[{name:'Inicio'}];PROJECTS.push(x);}
      else if(r.status==='pending')PENDING.push(x);
      else ARCHIVED.push({...x,end:r.ended_on?`${fmtDay(r.ended_on)} ${r.ended_on.slice(0,4)}`:'—'});});},
  tasks:async()=>{TASKS=(await q(sb.from('tasks').select('*').order('id'))).map(mapTask);},
  ideas:async()=>{IDEAS=(await q(sb.from('ideas').select('*').order('id'))).map(r=>({id:r.id,t:r.title,d:r.descr,by:r.author,at:r.created_at,get ago(){return relAgo(this.at);},votes:r.votes||[],com:r.comments||0,tags:r.tags||[],proj:r.project||null}));},
  events:async()=>{EVENTS=(await q(sb.from('events').select('*').order('day'))).map(r=>({id:r.id,d:r.day,t:r.title,k:r.kind,hora:r.hora,by:r.created_by}));},
  notes:async()=>{const rows=await q(sb.from('notes').select('*').order('created_at',{ascending:false}));NOTES={};
    rows.forEach(r=>(NOTES[r.project]=NOTES[r.project]||[]).push({id:r.id,t:r.title,body:r.body,by:r.author,at:r.updated_at,get ago(){return relAgo(this.at);},hist:Array.isArray(r.hist)?r.hist:[]}));},
  decisions:async()=>{const rows=await q(sb.from('decisions').select('*').order('day',{ascending:false}));DECISIONS={};
    rows.forEach(r=>(DECISIONS[r.project]=DECISIONS[r.project]||[]).push({id:r.id,d:fmtDay(r.day).toUpperCase(),t:r.title,who:r.who_text}));},
  files:async()=>{const rows=await q(sb.from('files').select('*').order('created_at',{ascending:false}));FILES={};
    rows.forEach(r=>(FILES[r.project]=FILES[r.project]||[]).push({id:r.id,name:r.name,who:r.who,size:fmtSize(r.size),bytes:r.size,f:r.folder,path:r.path}));},
  activity:async()=>{ACTIVITY=(await q(sb.from('activity').select('*').order('created_at',{ascending:false}).limit(8))).map(r=>({who:r.who,text:r.body,at:r.created_at,get ago(){return relAgo(this.at);}}));},
  messages:async()=>{const rows=(await q(sb.from('messages').select('*').order('created_at',{ascending:false}).limit(1500))).reverse();
    Object.keys(MSG).forEach(k=>delete MSG[k]);MSG.general=[];rows.forEach(r=>(MSG[r.channel]=MSG[r.channel]||[]).push(mapMsg(r)));}
};

function applyPresence(){Object.entries(U).forEach(([k,u])=>{u.status=ONLINE.has(k)?(u.manual==='online'?'online':u.manual):'off';});}

/* guardar: muestra el error si algo falla */
async function db(p,okMsg){const {data,error}=await p;if(error){console.error(error);toast('No se pudo guardar: '+error.message);return null;}if(okMsg)toast(okMsg);return data??true;}
function logAct(verb,obj){sb.from('activity').insert({body:verb+'|'+obj}).then(({error})=>{if(error)console.error(error);});}
function newProjId(name){const base=norm(name).replace(/[^a-z0-9]/g,'').slice(0,16)||'proyecto';let id=base;const taken=x=>[...PROJECTS,...PENDING,...ARCHIVED].some(p=>p.id===x)||TITLES[x]||x==='archivo';while(taken(id))id=base.slice(0,14)+Math.random().toString(36).slice(2,4);return id;}
const safeName=n=>n.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-80);

/* no re-pintar mientras alguien escribe en un formulario o una nota */
let renderPending=false;
function busy(){const a=document.activeElement;return !!(a&&a!==document.body&&(a.id==='nbody'||a.id==='ntitle'||(a.closest&&a.closest('form:not(.composer)'))));}
function safeRender(){if(!state.me)return;if(busy()){renderPending=true;return;}render();}
document.addEventListener('focusout',()=>setTimeout(()=>{if(renderPending&&!busy()){renderPending=false;render();}},300));

const reloadQ=new Set();let reloadT=null;
const TABLE_LOAD={idea_comments:'comments',api_tokens:'tokens'};
function queueReload(t){reloadQ.add(TABLE_LOAD[t]||t);clearTimeout(reloadT);reloadT=setTimeout(async()=>{const ts=[...reloadQ];reloadQ.clear();try{await Promise.all(ts.map(x=>x==='tasks'?reloadTasksNotify():x==='ideas'?reloadIdeasNotify():LOAD[x]()));}catch(e){console.error(e);}safeRender();if(ts.includes('comments'))refreshComments();},250);}
function onMsg(ev){
  const r=ev.new;
  if(ev.eventType==='INSERT'){const k=r.channel;MSG[k]=MSG[k]||[];if(MSG[k].some(m=>m.id===r.id))return;MSG[k].push(mapMsg(r));notifyMsg(r);
    if(state.thread&&(r.parent_id===state.thread.id))refreshThread();
    if(state.typing&&state.typing.key===k&&state.typing.who===r.who)state.typing=null;
    if(chatKey()===k)safeRender();
    else if(r.who!==state.me&&!r.sys){state.unread[k]=(state.unread[k]||0)+1;const me=usr(state.me).name;if(r.body&&(r.body.includes('@'+me)||r.body.includes('@todos')))toast(`${usr(r.who).name} te mencionó en ${k==='general'?'#general':pname(k.split('-')[0])}`);renderSide();renderBottom();renderTop();}}
  else if(ev.eventType==='UPDATE'){const m=(MSG[r.channel]||[]).find(x=>x.id===r.id);if(m){Object.assign(m,mapMsg(r));if(chatKey()===r.channel)safeRender();if(state.thread&&(state.thread.id===r.id||state.thread.id===r.parent_id))refreshThread();}}
  else queueReload('messages');
}
function startRealtime(){
  sb.channel('db').on('postgres_changes',{event:'*',schema:'public'},p=>{if(p.table==='messages')onMsg(p);else if(p.table==='board_strokes')PZ.onDb(p);else if(LOAD[p.table]||TABLE_LOAD[p.table])queueReload(p.table);}).subscribe();
  presence=sb.channel('presencia',{config:{presence:{key:state.me}}});
  presence.on('presence',{event:'sync'},()=>{ONLINE.clear();ONLINE.add(state.me);Object.keys(presence.presenceState()).forEach(k=>ONLINE.add(k));applyPresence();safeRender();})
    .on('broadcast',{event:'typing'},({payload})=>{if(!payload||payload.who===state.me||!U[payload.who])return;state.typing={key:payload.key,who:payload.who};
      const el=$('#typing');if(el&&chatKey()===payload.key)el.innerHTML=typingHtml(payload.key);
      clearTimeout(state.typingT);state.typingT=setTimeout(()=>{state.typing=null;const e2=$('#typing');if(e2)e2.innerHTML='';},3500);})
    .subscribe(async s=>{if(s==='SUBSCRIBED')await presence.track({at:Date.now()});});
}
let lastTyping=0;
function sendTyping(key){if(!presence||Date.now()-lastTyping<1500)return;lastTyping=Date.now();presence.send({type:'broadcast',event:'typing',payload:{key,who:state.me}});}

async function hydrateImgs(){
  if(!sb)return;const imgs=[...document.querySelectorAll('img[data-path]')];if(!imgs.length)return;
  const need=[...new Set(imgs.map(i=>i.dataset.path).filter(p=>!URLS[p]||URLS[p].exp<Date.now()))];
  if(need.length){const {data,error}=await sb.storage.from(BUCKET).createSignedUrls(need,3600);if(!error&&data)data.forEach(d=>{if(d.signedUrl&&d.path)URLS[d.path]={u:d.signedUrl,exp:Date.now()+3500e3};});}
  document.querySelectorAll('img[data-path]').forEach(i=>{const x=URLS[i.dataset.path];if(x&&i.getAttribute('src')!==x.u)i.src=x.u;});
}
async function uploadTo(path,f){const {error}=await sb.storage.from(BUCKET).upload(path,f,{contentType:f.type||undefined,upsert:false});if(error){toast(`No se pudo subir ${f.name}: ${error.message}`);return false;}return true;}

function buildNotifs(){
  if(!state.me)return [];const me=usr(state.me).name,out=[];
  Object.entries(MSG).forEach(([k,ms])=>ms.forEach(m=>{if(m.who&&m.who!==state.me&&m.text&&(m.text.includes('@'+me)||m.text.includes('@todos')))out.push({who:m.who,at:m.at,ago:m.time,go:k==='general'?'#chat':'#'+k,text:`te mencionó en <b>${esc(k==='general'?'#general':pname(k.split('-')[0]))}</b>: “${esc(m.text.slice(0,70))}”`});}));
  out.sort((a,b)=>a.at<b.at?1:-1);const list=out.slice(0,5);
  TASKS.filter(t=>t.who===state.me&&t.col!=='done'&&t.dueDate&&t.dueDate<=TOMORROW).forEach(t=>list.push({icon:'clock',ago:fmtDay(t.dueDate),go:'#'+t.p+'-tareas',text:`${t.dueDate<TODAY?'Vencida':t.dueDate===TODAY?'Vence hoy':'Vence mañana'}: <b>${esc(t.t)}</b>`}));
  IDEAS.filter(i=>i.by!==state.me&&Date.now()-new Date(i.at)<3*864e5).forEach(i=>list.push({who:i.by,ago:i.ago,go:'#ideas',text:`propuso una idea: <b>${esc(i.t)}</b>`}));
  return list;
}

/* pantalla de entrada */
function gate(html){let g=$('#gate');if(!g){g=document.createElement('div');g.id='gate';document.body.appendChild(g);}g.innerHTML=`<div class="gate-card card">${LOGO}<h1>GB Team</h1>${html}</div>`;g.hidden=false;}
function hideGate(){const g=$('#gate');if(g)g.hidden=true;}
function showLogin(msg,ok,email){
  gate(`<p class="muted sm">Solo para socios. Entra con tu correo y tu contraseña.</p>
  <form class="iform" data-form="login"><input id="lg-email" type="email" autocomplete="username" placeholder="Correo" required aria-label="Correo" value="${esc(email||'')}"><input id="lg-pass" type="password" autocomplete="current-password" placeholder="Contraseña" required aria-label="Contraseña"><button class="btn fill" type="submit">Entrar</button>${msg?`<p class="sm ${ok?'muted':'gate-err'}" role="alert">${esc(msg)}</p>`:''}</form>
  <p class="sm muted">¿Primera vez? <button class="link" type="button" data-act="gate-signup" style="margin-left:4px">Crear mi cuenta</button></p>`);
  setTimeout(()=>{const e=$(email?'#lg-pass':'#lg-email');if(e)e.focus();},50);
}
function showSignup(msg){
  gate(`<p class="muted sm">Crea tu cuenta con el correo que diste a la asociación. Solo funcionan los correos de la lista de socios.</p>
  <form class="iform" data-form="signup"><input id="su-email" type="email" autocomplete="username" placeholder="Correo" required aria-label="Correo"><input id="su-pass" type="password" autocomplete="new-password" minlength="8" placeholder="Contraseña (mínimo 8)" required aria-label="Contraseña"><input id="su-pass2" type="password" autocomplete="new-password" minlength="8" placeholder="Repite la contraseña" required aria-label="Repite la contraseña"><button class="btn fill" type="submit">Crear cuenta</button>${msg?`<p class="sm gate-err" role="alert">${esc(msg)}</p>`:''}</form>
  <p class="sm muted">¿Ya tienes cuenta? <button class="link" type="button" data-act="gate-login" style="margin-left:4px">Entrar</button></p>`);
  setTimeout(()=>{const e=$('#su-email');if(e)e.focus();},50);
}
async function doLogin(){
  const email=$('#lg-email').value.trim(),password=$('#lg-pass').value;const b=$('#gate button[type=submit]');if(b){b.disabled=true;b.textContent='Entrando…';}
  const {data,error}=await sb.auth.signInWithPassword({email,password});
  if(error){showLogin(/invalid login/i.test(error.message)?'Correo o contraseña incorrectos.':/not confirmed/i.test(error.message)?'Todavía no has confirmado tu correo. Revisa tu bandeja de entrada.':error.message,false,email);return;}
  await enter(data.session);
}
async function doSignup(){
  const email=$('#su-email').value.trim().toLowerCase(),password=$('#su-pass').value;
  if(password!==$('#su-pass2').value){showSignup('Las contraseñas no coinciden.');return;}
  const b=$('#gate button[type=submit]');if(b){b.disabled=true;b.textContent='Creando…';}
  const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});
  if(error){showSignup(/database error|no autorizado/i.test(error.message)?'Ese correo no está en la lista de socios. Pide al administrador que lo añada.':/already registered|already exists/i.test(error.message)?'Ese correo ya tiene cuenta. Entra con tu contraseña.':/password/i.test(error.message)?'La contraseña no es válida: usa al menos 8 caracteres.':error.message);return;}
  if(data.session){await enter(data.session);return;}
  showLogin('Cuenta creada. Si te llega un correo de confirmación, ábrelo; después entra con tu contraseña.',true,email);
}
async function enter(session){
  SESSION=session;gate('<p class="muted">Cargando GB Team…</p>');
  try{await LOAD.profiles();}catch(e){gate(`<p>No se pudo conectar: ${esc(e.message)}</p><p class="sm muted">¿Ejecutaste <code>supabase/1_esquema.sql</code>?</p><button class="btn" data-act="logout">Salir</button>`);return;}
  const me=Object.keys(U).find(k=>U[k].id===session.user.id);
  if(!me){gate(`<p class="muted">Tu cuenta (${esc(session.user.email||'')}) existe, pero todavía no está vinculada como socio.</p><p class="sm muted">Pide al administrador que ejecute <code>supabase/2_socios.sql</code> con tu correo.</p><button class="btn" data-act="logout">Salir</button>`);return;}
  state.me=me;
  try{await Promise.all(['projects','tasks','ideas','events','notes','decisions','files','activity','messages','comments','pins','sessions','tokens'].map(t=>LOAD[t]()));}
  catch(e){gate(`<p>No se pudieron cargar los datos: ${esc(e.message)}</p><button class="btn" data-act="logout">Salir</button>`);return;}
  ONLINE.add(me);applyPresence();loadNotifPrefs();initUnread();
  state.asist=lsGet('asist',state.asist);
  sb.rpc('assistant_uses_today').then(({data})=>{if(typeof data==='number'){state.uses=data;if(R.view==='asistente')safeRender();}});
  hideGate();render();startRealtime();setTimeout(reminderTick,5000);pushCheck();
}
async function boot(){
  if(!window.supabase||!CFG.supabaseUrl||!CFG.supabaseKey){gate(`<p class="muted">Falta conectar Supabase.</p><p class="sm muted">${!window.supabase?'No se pudo cargar la librería de Supabase. Revisa tu conexión a internet.':'Rellena <code>config.js</code> con la URL y la clave del proyecto.'}</p>`);return;}
  registerSW();
  sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey,{auth:{flowType:'pkce'}});
  sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')location.reload();});
  const {data:{session}}=await sb.auth.getSession();
  if(session)await enter(session);else showLogin();
}
