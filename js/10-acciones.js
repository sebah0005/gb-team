/* ===================== acciones ===================== */
function toast(msg,img){const t=$('#toast');t.innerHTML=`${img?`<img src="${img}" alt="">`:ic('check')}<span>${msg}</span>`;t.hidden=false;t.classList.remove('show');void t.offsetWidth;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>{t.hidden=true;},2800);}
function burst(el,cols){
  if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const b=el.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2;
  const C=inkCols();cols=cols||[C.acc,C.vio,C.dot];
  const lk=document.createElement('i');lk.className='lock-on brk';lk.style.cssText=`left:${b.left-6}px;top:${b.top-6}px;width:${b.width+12}px;height:${b.height+12}px`;document.body.appendChild(lk);setTimeout(()=>lk.remove(),620);
  for(let i=0;i<14;i++){const d=document.createElement('i');d.className=i%3===0?'spark x':'spark';if(i%3===0)d.textContent='+';const a=Math.random()*Math.PI*2,r=26+Math.random()*36;d.style.left=cx+'px';d.style.top=cy+'px';d.style.background=cols[i%cols.length];d.style.color=cols[i%cols.length];d.style.setProperty('--dx',Math.cos(a)*r+'px');d.style.setProperty('--dy',(Math.sin(a)*r-14)+'px');document.body.appendChild(d);setTimeout(()=>d.remove(),950);}
}
function catJump(){const c=$('#cat');if(!c)return;c.classList.remove('jump');void c.offsetWidth;c.classList.add('jump');}
function setCol(id,col,el){
  const t=TASKS.find(x=>x.id===id);if(!t||t.col===col)return;
  const p=proj(t.p),before=stage(projPct(p)),was=t.col;
  t.prevCol=col==='done'?was:null;t.col=col;
  db(sb.from('tasks').update({col,prev_col:t.prevCol,done_at:col==='done'?new Date().toISOString():null}).eq('id',id));
  if(col==='done')logAct('completó',t.t);
  const after=stage(projPct(p));
  if(col==='done'){burst(el);if(after>before)toast(`${p.name} subió de nivel: ahora es ${STAGE_NAMES[after].toLowerCase()}`,projSpec(p));else toast(`Tarea completada: ${t.t}`);}
  render();if(col==='done')catJump();
}
async function sendChat(key,text){
  text=text.trim();if(!text)return;
  MSG[key]=MSG[key]||[];
  if(/^\/btw/i.test(text)){MSG[key].push({sys:'Por cierto, GB Team corre en Arch. btw.'});render();return;}
  let row={channel:key,body:text};
  if(/^\/llamada/i.test(text)){const room='GBTeam-'+Math.random().toString(36).slice(2,10);row={channel:key,body:'',sys:`${usr(state.me).name} creó una sala de llamada · meet.jit.si/${room}`};}
  const r=await db(sb.from('messages').insert(row).select().single());if(!r)return;
  onMsg({eventType:'INSERT',new:r});if(row.sys)toast('Sala creada y enlace publicado en el chat');
}
async function ask(text){
  text=(text||'').trim();if(!text||state.uses>=30||state.athinking)return;
  state.asist.push({me:true,who:state.me,text});state.athinking=true;render();
  const history=state.asist.filter(m=>m.me||m.real).slice(-12).map(m=>({role:m.me?'user':'assistant',text:m.text}));
  let reply,real=false;
  try{
    const {data,error}=await sb.functions.invoke('asistente',{body:{messages:history,context:assistContext()}});
    if(error){let j=null;try{j=await error.context.json();}catch(e){}const err=new Error(j&&j.error||error.message);err.gb=!!(j&&j.error);throw err;}
    reply=data.text;real=true;if(data.used)state.uses=data.used;
  }catch(e){
    if(e.gb){reply=e.message;if(/límite/i.test(e.message))state.uses=30;}
    else reply='El asistente de Claude todavía no está activado en Supabase. Mientras tanto, una respuesta de ejemplo: '+(ANSWERS[text]||DEFAULT_ANSWER);
  }
  state.athinking=false;state.asist.push({bot:true,real,text:reply});lsSet('asist',state.asist.slice(-30));if(R.view==='asistente')render();
}
async function addUploads(files){
  if(!files.length)return;const p=R.proj?R.proj.id:(PROJECTS[0]&&PROJECTS[0].id);if(!p){toast('Primero crea un proyecto');return;}
  const folder=state.folder||'',ok=files.filter(f=>f.size<=MAX_FILE);
  if(ok.length<files.length)toast(`${files.length-ok.length} archivo(s) superan 50 MB y no se subieron`);
  if(!ok.length)return;
  const ups=ok.map(f=>({uid:Date.now()+Math.random().toString(36).slice(2,6),p,name:f.name,size:fmtSize(f.size||0),pct:50,who:state.me,f}));
  state.uploads.push(...ups);
  if(!(R.proj&&R.tab==='archivos'))location.hash='#'+p+'-archivos';else render();
  for(const u of ups){
    const path=`${p}/${Date.now().toString(36)}-${safeName(u.f.name)}`;
    if(await uploadTo(path,u.f)){const r=await db(sb.from('files').insert({project:p,folder,name:u.f.name,size:u.f.size,path}));if(r){toast(`${u.name} subido`);logAct('subió',`${u.name} a ${pname(p)}`);}}
    state.uploads=state.uploads.filter(x=>x!==u);
  }
  await LOAD.files();safeRender();
}
function openSearch(){
  const ov=$('#overlay');ov.hidden=false;state.qsel=0;
  ov.innerHTML=`<div class="palette" role="dialog" aria-modal="true" aria-label="Buscar en GB Team"><div class="pal-in">${ic('search')}<input id="q" placeholder="Busca mensajes, tareas, archivos, ideas…" autocomplete="off" aria-label="Buscar"><kbd>Esc</kbd></div><ul class="pal-res" id="qres"></ul></div>`;
  const q=$('#q');q.focus();q.addEventListener('input',()=>{state.qsel=0;drawRes();});drawRes();
}
function searchItems(){
  const it=[];
  [['Inicio','#inicio'],['Chat general','#chat'],['Ideas','#ideas'],['Tareas','#tareas'],['Calendario','#calendario'],['Pizarrón','#pizarron'],['Asistente Claude','#asistente'],['Ajustes','#ajustes']].forEach(([t,h])=>it.push({k:'Sección',t,h}));
  PROJECTS.forEach(p=>it.push({k:'Proyecto',t:p.name,h:'#'+p.id+'-resumen'}));
  TASKS.forEach(t=>it.push({k:'Tarea · '+pname(t.p),t:t.t,h:'#'+t.p+'-tareas'}));
  IDEAS.forEach(i=>it.push({k:'Idea',t:i.t,h:'#ideas'}));
  Object.entries(FILES).forEach(([p,fs])=>fs.forEach(f=>it.push({k:'Archivo · '+pname(p),t:f.name,h:'#'+p+'-archivos'})));
  Object.entries(MSG).forEach(([k,ms])=>ms.forEach(m=>{if(m.text&&m.who)it.push({k:'Mensaje · '+usr(m.who).name,t:m.text,h:k==='general'?'#chat':'#'+k});}));
  return it;
}
function drawRes(){
  const raw=$('#q').value.trim(),v=norm(raw);let items=searchItems();
  items=v?items.filter(i=>norm(i.t).includes(v)||norm(i.k).includes(v)):items.slice(0,7);
  items=items.slice(0,12);state.qitems=items;
  $('#qres').innerHTML=items.map((it,i)=>`<li><a href="${it.h}" class="${i===state.qsel?'on':''}" data-act="qgo"><span class="sm muted">${esc(it.k)}</span><span class="qt">${esc(it.t)}</span></a></li>`).join('')||`<li class="pal-empty">Sin resultados para “${esc(raw)}”</li>`;
}
function closeSearch(){const ov=$('#overlay');ov.hidden=true;ov.innerHTML='';state.thread=null;state.icomments=null;if(renderPending&&!busy()){renderPending=false;render();}}
function toggleBell(){
  const pop=$('#pop');if(!pop.hidden){pop.hidden=true;return;}
  NOTIF_LIST=buildNotifs();
  pop.innerHTML=`<div class="card-h"><h2>Notificaciones</h2><button class="link" data-act="readall">Marcar leídas</button></div><ul class="notifs">${NOTIF_LIST.map(n=>`<li><a href="${n.go}">${n.who?av(n.who,30):`<span class="nicon">${ic(n.icon)}</span>`}<div><p>${n.who?`<b>${esc(usr(n.who).name)}</b> `:''}${n.text}</p><span class="sm faint">${n.ago}</span></div></a></li>`).join('')||'<li class="sm muted" style="padding:10px">Nada nuevo.</li>'}</ul>`;
  pop.hidden=false;
}
function setDrawer(open){side.classList.toggle('open',open);$('#scrim').hidden=!open;}
function saveTheme(v){try{if(v)localStorage.setItem('hub-theme',v);else localStorage.removeItem('hub-theme');}catch(e){}}

const ACTS={
  toggle:(b)=>{const t=TASKS.find(x=>x.id===+b.dataset.id);if(!t)return;if(t.col==='done'){t.col=t.prevCol&&t.prevCol!=='done'?t.prevCol:'todo';t.prevCol=null;db(sb.from('tasks').update({col:t.col,prev_col:null,done_at:null}).eq('id',t.id));render();}else setCol(t.id,'done',b);},
  advance:(b)=>{const t=TASKS.find(x=>x.id===+b.dataset.id);const order=['todo','doing','review','done'];const n=order[Math.min(3,order.indexOf(t.col)+1)];setCol(t.id,n,b);},
  vote:(b)=>{const i=IDEAS.find(x=>x.id===+b.dataset.id);if(!i)return;const k=i.votes.indexOf(state.me);if(k>=0)i.votes.splice(k,1);else{i.votes.push(state.me);burst(b);}render();
    sb.rpc('toggle_vote',{p_id:i.id}).then(({data,error})=>{if(error){toast('No se pudo votar: '+error.message);queueReload('ideas');}else{i.votes=data||[];safeRender();}});},
  convert:async(b)=>{const i=IDEAS.find(x=>x.id===+b.dataset.id);if(!i)return;const id=newProjId(i.t);
    if(!await db(sb.from('projects').insert({id,name:i.t,descr:i.d,status:'pending'})))return;
    await db(sb.from('ideas').delete().eq('id',i.id));IDEAS=IDEAS.filter(x=>x!==i);PENDING.push({id,name:i.t,desc:i.d,owners:[],channels:['chat'],phases:[],folders:[]});
    logAct('aprobó la idea',i.t);toast('Idea aprobada: pasó a Pendientes');location.hash='#pendiente-'+id;},
  isort:(b)=>{state.ideaSort=b.dataset.k;render();},
  itab:(b)=>{state.ideaTab=b.dataset.k;state.ideaForm=false;render();},
  iproj:(b)=>{state.ideaProj=b.dataset.k;render();},
  'idea-task':async(b)=>{const i=IDEAS.find(x=>x.id===+b.dataset.id);const p=i&&proj(i.proj);if(!p)return;
    if(!confirm(`¿Pasar "${i.t}" a las tareas de ${p.name}?`))return;
    const r=await db(sb.from('tasks').insert({title:i.t.slice(0,200),project:p.id,phase:curPhase(p),who:i.by}).select().single());if(!r)return;
    if(!TASKS.some(x=>x.id===r.id))TASKS.push(mapTask(r));
    await db(sb.from('ideas').delete().eq('id',i.id));IDEAS=IDEAS.filter(x=>x!==i);
    logAct('pasó a tareas la idea',i.t);toast(`Idea aprobada: ahora es una tarea de ${p.name}`);render();},
  'idea-new':()=>{state.ideaForm=true;render();const t=$('#idea-t');if(t)t.focus();},
  'idea-cancel':()=>{state.ideaForm=false;render();},
  comment:(b)=>commentModal(+b.dataset.id),
  'idea-edit':(b)=>ideaModal(+b.dataset.id),
  'idea-del':async(b)=>{const i=IDEAS.find(x=>x.id===+b.dataset.id);if(!i||!confirm(`¿Borrar la idea "${i.t}" y sus comentarios?`))return;if(await db(sb.from('ideas').delete().eq('id',i.id),'Idea borrada')){IDEAS=IDEAS.filter(x=>x!==i);closeModal();render();}},
  'icomment-del':async(b)=>{const id=+b.dataset.id;if(!confirm('¿Borrar tu comentario?'))return;if(await db(sb.from('idea_comments').delete().eq('id',id))){await LOAD.comments();refreshComments();safeRender();}},
  'task-edit':(b)=>taskModal(+b.dataset.id),
  'panel-new':()=>{if(!R.proj)return;state.panelEdit={pid:R.proj.id,i:-1};render();const n=$('#pa-n');if(n)n.focus();},
  'panel-edit':(b)=>{if(!R.proj)return;state.panelEdit={pid:R.proj.id,i:+b.dataset.i};render();},
  'panel-cancel':()=>{state.panelEdit=null;render();},
  'panel-del':async(b)=>{const p=proj(b.dataset.id);if(!p)return;const i=+b.dataset.i,x=p.panels[i];if(!x||!confirm(`¿Quitar el acceso a "${x.name}"? El panel en sí no se borra.`))return;
    const panels=p.panels.filter((_,j)=>j!==i);if(await db(sb.from('projects').update({panels}).eq('id',p.id),'Acceso quitado')){p.panels=panels;state.panelEdit=null;render();}},
  'task-claim':async(b)=>{const t=TASKS.find(x=>x.id===+b.dataset.id);if(!t||t.who)return;
    const r=await db(sb.from('tasks').update({who:state.me}).eq('id',t.id).is('who',null).select());if(!r)return;
    toast(r.length?'La tarea es tuya':'Otro socio se la quedó antes');if(r.length)logAct('se quedó la tarea',t.t);await LOAD.tasks();render();},
  'task-del':async(b)=>{const t=TASKS.find(x=>x.id===+b.dataset.id);if(!t||!confirm(`¿Borrar la tarea "${t.t}"?`))return;if(await db(sb.from('tasks').delete().eq('id',t.id),'Tarea borrada')){TASKS=TASKS.filter(x=>x!==t);closeModal();render();}},
  'modal-close':()=>closeModal(),
  'sess-del':async(b)=>{if(!confirm('¿Borrar este informe? Los cambios que hizo en tareas e ideas se mantienen.'))return;if(await db(sb.from('sessions').delete().eq('id',+b.dataset.id),'Informe borrado')){await LOAD.sessions();render();}},
  'sess-prompt':()=>copyPrompt(),
  'sess-paste':()=>pasteModal(),
  'tok-del':async(b)=>{if(!confirm('¿Anular esta clave? El Claude que la use dejará de poder actualizar GB Team.'))return;if(await db(sb.from('api_tokens').delete().eq('id',+b.dataset.id),'Clave anulada')){await LOAD.tokens();render();}},
  'copy-el':async(b)=>{const el=document.getElementById(b.dataset.el);if(!el)return;try{await navigator.clipboard.writeText(el.value);toast('Copiado');}catch(e){el.select();toast('Selecciona y copia con Ctrl+C');}},
  'msg-edit':(b)=>msgEditModal(b.dataset.key,+b.dataset.id),
  'msg-del':async(b)=>{const key=b.dataset.key,m=findMsg(key,+b.dataset.id);if(!m)return;const n=(MSG[key]||[]).filter(x=>x.parent===m.id).length;
    if(!confirm(n?`¿Borrar este mensaje y sus ${n} respuestas?`:'¿Borrar este mensaje?'))return;
    if(await db(sb.from('messages').delete().eq('id',m.id))){if(m.file&&m.file.path)sb.storage.from(BUCKET).remove([m.file.path]);MSG[key]=(MSG[key]||[]).filter(x=>x!==m&&x.parent!==m.id);if(state.thread&&state.thread.id===m.id)closeModal();else refreshThread();render();}},
  'pin-msg':async(b)=>{const m=findMsg(b.dataset.key,+b.dataset.id);if(!m)return;if(!PINS_DB){toast('Falta aplicar la mejora 4 en Supabase');return;}
    const k=b.dataset.key,where=k==='general'?'#general':pname(k.split('-')[0]);
    if(await db(sb.from('pins').insert({title:(m.text||(m.file&&m.file.name)||'Mensaje').slice(0,80),detail:`${usr(m.who).name} · ${where}`}),'Fijado')){await LOAD.pins();renderRail();}},
  'pin-new':()=>pinModal(),
  'pin-del':async(b)=>{if(!confirm('¿Quitar este fijado?'))return;if(await db(sb.from('pins').delete().eq('id',+b.dataset.id))){await LOAD.pins();renderRail();}},
  'file-del':async(b)=>{const f=Object.values(FILES).flat().find(x=>x.id===+b.dataset.id);if(!f||!confirm(`¿Borrar "${f.name}"? No se puede deshacer.`))return;
    const {error}=await sb.storage.from(BUCKET).remove([f.path]);if(error){toast('No se pudo borrar el archivo: '+error.message);return;}
    if(await db(sb.from('files').delete().eq('id',f.id),'Archivo borrado')){await LOAD.files();render();}},
  'note-del':async(b)=>{const id=+b.dataset.id;if(!confirm('¿Borrar esta nota? No se puede deshacer.'))return;if(await db(sb.from('notes').delete().eq('id',id),'Nota borrada')){await LOAD.notes();state.note=0;render();}},
  'dec-new':(b)=>decisionModal(b.dataset.id),
  'dec-del':async(b)=>{if(!confirm('¿Borrar esta decisión?'))return;if(await db(sb.from('decisions').delete().eq('id',+b.dataset.id))){await LOAD.decisions();render();}},
  'proj-edit':(b)=>projModal(b.dataset.id),
  'proj-new':()=>openModal('Nuevo proyecto',`<form class="iform" data-form="proj-new"><label class="lbl">Nombre<input id="pn-n" required maxlength="80" placeholder="Ej.: Juego de Roblox"></label><label class="lbl">Descripción<textarea id="pn-d" rows="3" placeholder="De qué trata y qué queremos conseguir"></textarea></label><p class="sm muted">Después eliges la plantilla de fases y lo empiezas.</p><div class="row gap"><button class="btn fill sm" type="submit">Crear</button><button class="btn sm" type="button" data-act="modal-close">Cancelar</button></div></form>`),
  'proj-archive':async(b)=>{const p=PROJECTS.find(x=>x.id===b.dataset.id);if(!p||!confirm(`¿Archivar "${p.name}"? Dejará de estar entre los activos (se puede reactivar).`))return;
    if(await db(sb.from('projects').update({status:'archived',ended_on:TODAY}).eq('id',p.id),'Proyecto archivado')){logAct('archivó el proyecto',p.name);closeModal();await LOAD.projects();location.hash='#archivo-'+p.id;render();}},
  'proj-unarchive':async(b)=>{const p=ARCHIVED.find(x=>x.id===b.dataset.id);if(!p)return;const row={status:'active',ended_on:null};if(!p.phases.length)row.phases=TPL.blanco.phases.map(n=>({name:n}));
    if(await db(sb.from('projects').update(row).eq('id',p.id),'Proyecto reactivado')){await LOAD.projects();location.hash='#'+p.id+'-resumen';render();}},
  'proj-del':async(b)=>{const p=PENDING.find(x=>x.id===b.dataset.id);if(!p||!confirm(`¿Borrar "${p.name}" de pendientes?`))return;if(await db(sb.from('projects').delete().eq('id',p.id),'Borrado')){closeModal();await LOAD.projects();location.hash='#proyectos';render();}},
  'notif-perm':async()=>{if(!('Notification' in window))return;const r=await Notification.requestPermission();if(r==='granted'){toast('Avisos activados');notify('GB Team','Así se verán los avisos.','#inicio',true);}render();},
  install:async()=>{const e=state.installEvt;if(!e)return;e.prompt();await e.userChoice.catch(()=>{});state.installEvt=null;render();},
  'asist-clear':()=>{if(!confirm('¿Borrar la conversación con el asistente en este dispositivo?'))return;state.asist=[{bot:true,text:'Conversación borrada. ¿En qué te ayudo?'}];lsSet('asist',state.asist);render();},
  tf:(b)=>{state.tf=b.dataset.k;render();},
  'tf-mias':()=>{state.tf='mias';state.tp='todas';if(location.hash==='#tareas')render();else location.hash='#tareas';},
  'tf-libres':()=>{state.tf='libres';state.tp='todas';if(location.hash==='#tareas')render();else location.hash='#tareas';},
  tsort:(b)=>{state.ts=b.dataset.k;lsSet('tsort',state.ts);render();},
  'task-new':()=>{state.adding=true;render();const t=$('#newtask');if(t)t.focus();},
  'task-cancel':()=>{state.adding=false;render();},
  react:(b)=>{const m=findMsg(b.dataset.key,+b.dataset.id);if(!m||!m.id)return;const e=b.dataset.e;m.react=m.react||{};const l=m.react[e]=m.react[e]||[];const k=l.indexOf(state.me);if(k>=0)l.splice(k,1);else l.push(state.me);if(!l.length)delete m.react[e];render();
    sb.rpc('toggle_reaction',{p_id:m.id,p_emoji:e}).then(({data,error})=>{if(error){toast('No se pudo reaccionar: '+error.message);queueReload('messages');}else if(data){m.react=data;safeRender();refreshThread();}});refreshThread();},
  thread:(b)=>threadModal(b.dataset.key,+b.dataset.id),
  download:async(b)=>{const path=b.dataset.path;if(!path){toast('Este archivo no tiene copia guardada');return;}
    const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(path,120,{download:b.dataset.name||true});
    if(error){toast('No se pudo descargar: '+error.message);return;}location.href=data.signedUrl;},
  attach:()=>$('#file-in').click(),
  'stage-rm':b=>unstage(b.dataset.key,+b.dataset.i),
  'viewer-close':()=>closeSearch(),
  'viewer-prev':()=>stepViewer(-1),
  'viewer-next':()=>stepViewer(1),
  pick:()=>$('#file-in').click(),
  emoji:()=>{const ta=$('.composer textarea');if(ta){ta.value+='🙂';ta.focus();}},
  at:()=>{const ta=$('.composer textarea');if(ta){ta.value+=(ta.value&&!ta.value.endsWith(' ')?' ':'')+'@';ta.focus();}},
  'channel-new':async()=>{const p=R.proj;if(!p)return;const opts=['ideas','pruebas','musica','referencias'].filter(c=>!p.channels.includes(c));if(!opts.length){toast('Ya tienes todos los canales sugeridos');return;}const c=opts[0];
    if(!await db(sb.from('projects').update({channels:[...p.channels,c]}).eq('id',p.id)))return;p.channels.push(c);
    await sendChatSys(p.id+'-'+c,`${usr(state.me).name} creó el canal #${chName(c)}`);location.hash='#'+p.id+'-'+c;},
  call:async()=>{const w=window.open('','_blank');const room='GBTeam-'+Math.random().toString(36).slice(2,10);
    const r=await db(sb.from('messages').insert({channel:'general',body:'',sys:`${usr(state.me).name} abrió una videollamada · meet.jit.si/${room}`}).select().single());
    if(r){onMsg({eventType:'INSERT',new:r});if(w)w.location='https://meet.jit.si/'+room;toast('Llamada creada y enlace publicado en #general');}else if(w)w.close();},
  search:()=>openSearch(),
  bell:()=>toggleBell(),
  readall:()=>{state.bellRead=true;$('#pop').hidden=true;renderTop();},
  setfx:(b)=>{const v=b.dataset.k;document.documentElement.dataset.fx=v;try{localStorage.setItem('hub-fx',v);}catch(e){}render();},
  drawer:()=>setDrawer(!side.classList.contains('open')),
  cat:(b)=>{state.pets++;const bub=$('#bubble');if(bub)bub.textContent=catLine();catJump();burst($('#cat'));},
  folder:(b)=>{state.folder=b.dataset.id||null;render();view.scrollTop=0;},
  'folder-new':async()=>{const p=R.proj;const n=(FOLDERS[p.id]||[]).filter(f=>f.img).length+1;const fs=[...(FOLDERS[p.id]||[]),{id:'banco'+Date.now().toString(36),name:'Banco de imágenes '+n,c:'sage',img:true}];
    if(await db(sb.from('projects').update({folders:fs}).eq('id',p.id))){FOLDERS[p.id]=p.folders=fs;render();toast('Carpeta creada');}},
  'phase-new':async()=>{const p=R.proj;const ph=[...p.phases,{name:'Nueva fase '+(p.phases.length+1),desc:'Agrega tareas para medir su avance'}];
    if(await db(sb.from('projects').update({phases:ph}).eq('id',p.id))){p.phases=ph;render();toast('Fase añadida al final');}},
  note:(b)=>{state.note=+b.dataset.i;render();},
  'note-new':async()=>{const p=R.proj;const r=await db(sb.from('notes').insert({project:p.id,title:'Nota sin título',body:'<p>Escribe aquí…</p>',hist:[`${usr(state.me).name} creó la nota el ${fmtDay(TODAY)}`]}).select().single());if(!r)return;
    await LOAD.notes();state.note=0;render();const t=$('#ntitle');if(t){t.focus();t.select();}},
  setstatus:async(b)=>{const k=b.dataset.k;if(await db(sb.from('profiles').update({status:k}).eq('id',usr(state.me).id))){usr(state.me).manual=k;applyPresence();render();}},
  'gate-signup':()=>showSignup(),
  'gate-login':()=>showLogin(),
  logout:async()=>{if(sb)await sb.auth.signOut();location.reload();},
  'ev-new':()=>{state.evForm=true;render();const t=$('#ev-t');if(t)t.focus();},
  'ev-cancel':()=>{state.evForm=false;render();},
  'ev-del':async(b)=>{const e=EVENTS.find(x=>x.id===+b.dataset.id);if(!e||!confirm(`¿Borrar "${e.t}" del ${fmtDay(e.d)}?`))return;if(await db(sb.from('events').delete().eq('id',e.id),'Evento borrado')){EVENTS=EVENTS.filter(x=>x!==e);render();}},
  notif:(b)=>{const n=NOTIF_SETTINGS[+b.dataset.i];n.on=!n.on;b.setAttribute('aria-checked',n.on);lsSet('notif',NOTIF_SETTINGS.map(x=>x.on));if(state.pushOn)pushCheck();},
  'push-on':()=>pushOn(),
  'push-off':()=>pushOff(),
  cal:(b)=>{const d=+b.dataset.d;if(d===0){const n=new Date();state.cy=n.getFullYear();state.cm=n.getMonth();}else{const dt=new Date(state.cy,state.cm+d,1);state.cy=dt.getFullYear();state.cm=dt.getMonth();}render();},
  shortcut:(b)=>ask(b.dataset.s),
  copy:(b)=>{const t=state.asist[+b.dataset.i].text;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(()=>toast('Copiado'),()=>toast('No se pudo copiar; selecciona el texto'));}else toast('No se pudo copiar; selecciona el texto');},
  share:(b)=>{const t=state.asist[+b.dataset.i].text;sendChat('general','Del asistente: '+t).then(()=>toast('Compartido en #general'));},
  tpl:(b)=>{state.tpl=b.dataset.k;render();},
  activate:async(b)=>{
    const x=PENDING.find(p=>p.id===b.dataset.id);if(!x)return;
    const t=TPL[state.tpl],id=x.id;
    const row={status:'active',owners:[state.me],channels:['chat'],phases:t.phases.map(n=>({name:n})),folders:[{id:'img',name:'Banco de imágenes',c:'sage',img:true},{id:'docs',name:'Documentos',c:'amber'}]};
    if(!await db(sb.from('projects').update(row).eq('id',id)))return;
    await db(sb.from('notes').insert({project:id,title:'Plan inicial',body:'<p>Objetivo, responsables y primera fecha importante.</p>'}));
    await sendChatSys(id+'-chat',`${usr(state.me).name} creó el proyecto con la plantilla ${t.name}`);
    logAct('activó el proyecto',x.name);
    await Promise.all([LOAD.projects(),LOAD.notes()]);
    toast(`${x.name} ya es un proyecto activo`,specSrc(kindOf(id),0));location.hash='#'+id+'-resumen';render();
  }
};

async function sendChatSys(key,text){const r=await db(sb.from('messages').insert({channel:key,body:'',sys:text}).select().single());if(r)onMsg({eventType:'INSERT',new:r});}

document.addEventListener('click',e=>{
  const pop=$('#pop');if(!pop.hidden&&!e.target.closest('#pop')&&!e.target.closest('[data-act="bell"]'))pop.hidden=true;
  if(e.target.id==='overlay'){closeSearch();return;}
  if(e.target.id==='scrim'){setDrawer(false);return;}
  const b=e.target.closest('[data-act]');
  if(b&&b.dataset.act==='qgo'){e.preventDefault();const h=b.getAttribute('href');closeSearch();location.hash=h;return;}
  if(b&&ACTS[b.dataset.act]){e.preventDefault();ACTS[b.dataset.act](b);return;}
});
document.addEventListener('submit',e=>{
  e.preventDefault();const f=e.target,kind=f.dataset.form;
  if(kind==='login'){doLogin();return;}
  if(kind==='signup'){doSignup();return;}
  if(kind==='task-edit'){saveTask(f);return;}
  if(kind==='proj-new'){(async()=>{const n=$('#pn-n').value.trim();if(!n)return;const id=newProjId(n);
    if(await db(sb.from('projects').insert({id,name:n,descr:$('#pn-d').value.trim(),status:'pending'}))){logAct('propuso el proyecto',n);closeModal();await LOAD.projects();location.hash='#pendiente-'+id;render();}})();return;}
  if(kind==='sess-paste'){(async()=>{let u;try{u=parseReport($('#sp-t').value);}catch(e){toast('El texto no es un JSON válido: '+e.message);return;}
    const {data,error}=await sb.rpc('gb_session_update',{p_update:u});if(error){toast('No se pudo aplicar: '+error.message);return;}
    await Promise.all(['tasks','ideas','sessions','decisions','events','notes','activity'].map(t=>LOAD[t]()));render();reportResult(data);})();return;}
  if(kind==='tok-new'){(async()=>{const {data,error}=await sb.rpc('gb_token_new',{p_label:$('#tok-l').value.trim()||'Claude'});if(error){toast('No se pudo crear: '+error.message);return;}
    await LOAD.tokens();document.activeElement&&document.activeElement.blur();render();tokenShown(data);})();return;}
  if(kind==='proj-edit'){saveProj(f);return;}
  if(kind==='panel'){(async()=>{const p=proj(f.dataset.id);if(!p)return;const i=+f.dataset.i,name=$('#pa-n').value.trim(),url=safeUrl($('#pa-u').value.trim());
    if(!name)return;if(!url){toast('El enlace tiene que empezar por https://');return;}
    const panels=[...p.panels];if(i>=0)panels[i]={name,url};else panels.push({name,url});
    if(await db(sb.from('projects').update({panels}).eq('id',p.id),'Panel guardado')){p.panels=panels;state.panelEdit=null;render();}})();return;}
  if(kind==='idea-edit'){(async()=>{const row={title:$('#ie-t').value.trim(),descr:$('#ie-d').value.trim(),tags:$('#ie-tags').value.split(',').map(x=>x.trim()).filter(Boolean).slice(0,6)};if(!row.title)return;
    if(await db(sb.from('ideas').update(row).eq('id',+f.dataset.id),'Idea guardada')){closeModal();await LOAD.ideas();render();}})();return;}
  if(kind==='icomment'){(async()=>{const ta=$('#ic-t'),v=ta.value.trim();if(!v)return;ta.value='';
    if(await db(sb.from('idea_comments').insert({idea_id:+f.dataset.id,body:v}))){await LOAD.comments();refreshComments();safeRender();ta.focus();}})();return;}
  if(kind==='thread'){(async()=>{const ta=$('#th-t'),v=ta.value.trim();if(!v)return;ta.value='';
    const r=await db(sb.from('messages').insert({channel:f.dataset.key,body:v,parent_id:+f.dataset.id}).select().single());if(r){onMsg({eventType:'INSERT',new:r});refreshThread();ta.focus();}})();return;}
  if(kind==='msg-edit'){(async()=>{const v=$('#me-t').value.trim();if(!v)return;const id=+f.dataset.id;
    if(await db(sb.from('messages').update({body:v,edited_at:new Date().toISOString()}).eq('id',id))){const m=findMsg(f.dataset.key,id);if(m){m.text=v;m.edited=true;}closeModal();render();}})();return;}
  if(kind==='decision'){(async()=>{const t=$('#de-t').value.trim();if(!t)return;
    if(await db(sb.from('decisions').insert({project:f.dataset.id,title:t,who_text:$('#de-w').value.trim(),day:$('#de-d').value||TODAY}),'Decisión guardada')){closeModal();await LOAD.decisions();render();}})();return;}
  if(kind==='pin'){(async()=>{const t=$('#pi-t').value.trim();if(!t)return;
    if(await db(sb.from('pins').insert({title:t,detail:$('#pi-d').value.trim()}),'Fijado')){closeModal();await LOAD.pins();renderRail();}})();return;}
  if(kind==='chat'){const ta=f.querySelector('textarea');const v=ta.value;const k=f.dataset.key;const st=(state.staged[k]||[]);if(!v.trim()&&!st.length)return;ta.value='';ta.style.height='auto';state.drafts[ta.id]='';if(st.length)sendStaged(k,v);else sendChat(k,v);}
  else if(kind==='asist'){const ta=f.querySelector('textarea');const v=ta.value;ta.value='';state.drafts[ta.id]='';ask(v);}
  else if(kind==='task'){(async()=>{const v=$('#newtask').value.trim(),who=$('#newwho').value||null,due=$('#newdue').value||null;
    const pid=R.proj?R.proj.id:(state.tp!=='todas'?state.tp:(PROJECTS[0]&&PROJECTS[0].id));const p=proj(pid);
    if(v&&p){const r=await db(sb.from('tasks').insert({title:v,project:pid,phase:curPhase(p),who,due_date:due}).select().single());if(r){if(!TASKS.some(x=>x.id===r.id))TASKS.push(mapTask(r));toast(`Tarea añadida en ${p.name}`);}}
    else if(!p)toast('Primero crea un proyecto');
    state.adding=false;document.activeElement&&document.activeElement.blur();render();})();}
  else if(kind==='idea'){(async()=>{const t=$('#idea-t').value.trim(),d=$('#idea-d').value.trim();if(!t)return;
    const pe=$('#idea-p'),row={title:t,descr:d||'Sin descripción todavía.',votes:[state.me]};if(state.ideaTab==='proyectos'&&pe&&pe.value){row.project=pe.value;state.ideaProj=pe.value;}
    const r=await db(sb.from('ideas').insert(row).select().single());if(!r)return;
    logAct('propuso la idea',t);await LOAD.ideas();state.ideaForm=false;state.ideaSort='nuevas';document.activeElement&&document.activeElement.blur();render();toast('Idea publicada. Ya tiene tu voto.');})();}
  else if(kind==='event'){(async()=>{const t=$('#ev-t').value.trim(),d=$('#ev-d').value,h=$('#ev-h').value,k=$('#ev-k').value;if(!t||!d)return;
    if(await db(sb.from('events').insert({title:t,day:d,hora:h,kind:k}),'Evento guardado')){await LOAD.events();state.evForm=false;document.activeElement&&document.activeElement.blur();render();}})();}
  else if(kind==='note'){(async()=>{const v=$('#me-note').value.trim().slice(0,80);if(await db(sb.from('profiles').update({note:v}).eq('id',usr(state.me).id),'Guardado')){usr(state.me).note=v;document.activeElement&&document.activeElement.blur();render();}})();}
  else if(kind==='pass'){(async()=>{const a=$('#pw1').value,b=$('#pw2').value;if(a!==b){toast('Las contraseñas no coinciden');return;}
    const {error}=await sb.auth.updateUser({password:a});if(error)toast('No se pudo cambiar: '+error.message);else{toast('Contraseña cambiada');$('#pw1').value='';$('#pw2').value='';}})();}
});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();return;}
  const ov=$('#overlay');
  if(!ov.hidden){
    if(e.key==='Escape'){closeSearch();return;}
    if($('#q')&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();const n=state.qitems.length;if(!n)return;state.qsel=(state.qsel+(e.key==='ArrowDown'?1:-1)+n)%n;drawRes();return;}
    if(e.key==='Enter'&&e.target.id==='q'){e.preventDefault();const it=state.qitems[state.qsel];if(it){closeSearch();location.hash=it.h;}return;}
  }
  if(e.key==='Escape'){$('#pop').hidden=true;setDrawer(false);}
  const ta=e.target.closest&&e.target.closest('textarea[data-enter]');
  if(ta&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ta.form.requestSubmit();}
});
document.addEventListener('input',e=>{const ta=e.target;if(ta.matches&&ta.matches('.composer textarea')){ta.style.height='auto';ta.style.height=Math.min(140,ta.scrollHeight)+'px';const f=ta.form;if(f&&f.dataset.form==='chat')sendTyping(f.dataset.key);}});
/* arrastrar y soltar */
document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('.kcard');if(!c)return;e.dataTransfer.setData('text/plain',c.dataset.id);e.dataTransfer.effectAllowed='move';c.classList.add('dragging');});
document.addEventListener('dragend',()=>{document.querySelectorAll('.dragging,.over').forEach(x=>x.classList.remove('dragging','over'));});
document.addEventListener('dragover',e=>{e.preventDefault();const z=e.target.closest&&e.target.closest('.kcol,.dropzone');document.querySelectorAll('.over').forEach(x=>{if(x!==z)x.classList.remove('over');});if(z)z.classList.add('over');});
document.addEventListener('drop',e=>{
  e.preventDefault();document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));
  const files=[...(e.dataTransfer.files||[])];
  const col=e.target.closest&&e.target.closest('.kcol');
  if(col&&!files.length){const id=+e.dataTransfer.getData('text/plain');if(id)setCol(id,col.dataset.col,col);return;}
  if(files.length&&chatKey()&&e.target.closest('.chat')){stageFiles(chatKey(),files);return;}
  if(files.length&&(e.target.closest('.dropzone')||(R.proj&&R.tab==='archivos')))addUploads(files);
});
/* subir archivos al chat (botón de adjuntar o pegar con Ctrl+V) */
async function uploadChatFile(k,f,body){if(f.size>MAX_FILE){toast(`${f.name} supera 50 MB`);return false;}
  const path=`chat/${k}/${Date.now().toString(36)}-${safeName(f.name)}`;if(!await uploadTo(path,f))return false;
  const r=await db(sb.from('messages').insert({channel:k,body:body||'',file:{name:f.name,ext:(f.name.split('.').pop()||'').slice(0,4).toUpperCase(),size:fmtSize(f.size),path}}).select().single());
  if(r){onMsg({eventType:'INSERT',new:r});return true;}return false;}
/* bandeja de adjuntos antes de enviar (como Discord) */
const MAX_STAGE=10;
function stageHtml(k){const st=state.staged[k]||[];
  return `<div class="stage" id="stage-${esc(k)}" ${st.length?'':'hidden'} aria-label="Archivos listos para enviar">${st.map((s,i)=>`<div class="stage-it"><div class="th">${s.url?`<img src="${s.url}" alt="${esc(s.f.name)}">`:`<span class="ext">${esc((s.f.name.split('.').pop()||'').slice(0,4).toUpperCase())}</span>`}</div><span class="nm" title="${esc(s.f.name)}">${esc(s.f.name)}</span><button type="button" class="rm" data-act="stage-rm" data-key="${esc(k)}" data-i="${i}" aria-label="Quitar ${esc(s.f.name)}" title="Quitar">${ic('x')}</button></div>`).join('')}</div>`;}
function refreshStage(k){const el=document.getElementById('stage-'+k);if(el)el.outerHTML=stageHtml(k);}
function stageFiles(k,files){const st=state.staged[k]=state.staged[k]||[];
  for(const f of files){if(st.length>=MAX_STAGE){toast(`Máximo ${MAX_STAGE} archivos por mensaje`);break;}
    if(f.size>MAX_FILE){toast(`${f.name} supera 50 MB`);continue;}
    st.push({f,url:/^image\//.test(f.type)?URL.createObjectURL(f):null});}
  refreshStage(k);const ta=document.getElementById('ta-'+k);if(ta)ta.focus();}
function unstage(k,i){const st=state.staged[k]||[];const rm=i==null?st.splice(0):st.splice(i,1);rm.forEach(s=>{if(s.url)URL.revokeObjectURL(s.url);});refreshStage(k);}
async function sendStaged(k,text){const st=(state.staged[k]||[]).splice(0);refreshStage(k);
  let body=(text||'').trim();const n=st.length;if(n)toast(n===1?`Enviando ${st[0].f.name}…`:`Enviando ${n} archivos…`);
  for(const s of st){const ok=await uploadChatFile(k,s.f,body);if(ok)body='';if(s.url)URL.revokeObjectURL(s.url);}
  if(body)sendChat(k,body);}
$('#file-in').addEventListener('change',async e=>{const files=[...e.target.files];e.target.value='';
  const k=chatKey();
  if(k&&files.length){stageFiles(k,files);return;}
  addUploads(files);
});
/* pegar imágenes o archivos copiados en el chat */
const EXT_BY_TYPE={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp'};
function pastedName(f,i){const d=new Date(),z=n=>String(n).padStart(2,'0');const stamp=`${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
  const generic=!f.name||/^image\.(png|jpe?g|gif|webp)$/i.test(f.name);if(!generic)return f;
  const ext=EXT_BY_TYPE[f.type]||(f.name.split('.').pop()||'png');return new File([f],`imagen-${stamp}${i?'-'+(i+1):''}.${ext}`,{type:f.type});}
document.addEventListener('paste',e=>{
  const k=chatKey();if(!k||!sb)return;
  const t=e.target,inChat=t&&t.closest&&t.closest('form.composer[data-form="chat"]');
  if(!inChat&&t&&t.closest&&t.closest('input,textarea,select,[contenteditable="true"],.modal,#overlay'))return;
  const cd=e.clipboardData;if(!cd)return;
  let files=[...(cd.files||[])];
  if(!files.length)files=[...(cd.items||[])].filter(it=>it.kind==='file').map(it=>it.getAsFile()).filter(Boolean);
  if(!files.length)return;
  if(cd.getData('text/plain').trim()&&files.every(f=>/^image\//.test(f.type)))return; // texto copiado de Word/Excel: pegar el texto, no la captura
  e.preventDefault();stageFiles(k,files.map(pastedName));
});
/* Esc en el cuadro del chat quita los adjuntos pendientes */
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const f=e.target.closest&&e.target.closest('form.composer[data-form="chat"]');if(!f)return;const k=f.dataset.key;if((state.staged[k]||[]).length){e.preventDefault();unstage(k);}},true);
/* visor de imágenes del chat: un clic para verla en grande */
let viewerList=[],viewerIdx=0;
function openViewer(img){const box=img.closest('#msgs,.thread-list,.modal-b')||document;
  viewerList=[...box.querySelectorAll('.msg .imgs img[data-path]')].map(x=>({path:x.dataset.path,name:x.alt||'imagen'}));
  viewerIdx=Math.max(0,viewerList.findIndex(x=>x.path===img.dataset.path));drawViewer();}
async function drawViewer(){const it=viewerList[viewerIdx];if(!it)return;const ov=$('#overlay');ov.hidden=false;
  const many=viewerList.length>1;
  ov.innerHTML=`<div class="viewer" id="viewer" role="dialog" aria-modal="true" aria-label="Imagen ${esc(it.name)}"><div class="vbar"><b>${esc(it.name)}${many?` · ${viewerIdx+1} de ${viewerList.length}`:''}</b><button class="icon-btn sm" type="button" data-act="download" data-path="${esc(it.path)}" data-name="${esc(it.name)}" aria-label="Descargar" title="Descargar">${ic('down')}</button><button class="icon-btn sm" type="button" data-act="viewer-close" aria-label="Cerrar" title="Cerrar (Esc)">${ic('x')}</button></div>
  <button class="vnav l" type="button" data-act="viewer-prev" aria-label="Anterior" ${many?'':'hidden'}>‹</button><span class="vload">Cargando…</span><button class="vnav r" type="button" data-act="viewer-next" aria-label="Siguiente" ${many?'':'hidden'}>›</button></div>`;
  let x=URLS[it.path];if(!x||x.exp<Date.now()){const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(it.path,3600);if(error||!data){const l=ov.querySelector('.vload');if(l)l.textContent='No se pudo abrir la imagen';return;}x=URLS[it.path]={u:data.signedUrl,exp:Date.now()+3500e3};}
  const v=$('#viewer');if(!v||viewerList[viewerIdx]!==it)return;const l=v.querySelector('.vload');const im=new Image();im.alt=it.name;im.src=x.u;im.dataset.act='viewer-close';l.replaceWith(im);}
function stepViewer(d){if(viewerList.length<2)return;viewerIdx=(viewerIdx+d+viewerList.length)%viewerList.length;drawViewer();}
document.addEventListener('click',e=>{const img=e.target.closest&&e.target.closest('.msg .imgs img[data-path]');if(!img||!sb)return;e.preventDefault();e.stopPropagation();openViewer(img);},true);
document.addEventListener('click',e=>{if(e.target.id==='viewer')closeSearch();});
document.addEventListener('keydown',e=>{if(!$('#viewer'))return;if(e.key==='ArrowRight'){e.preventDefault();stepViewer(1);}else if(e.key==='ArrowLeft'){e.preventDefault();stepViewer(-1);}});
window.addEventListener('hashchange',()=>{state.folder=null;state.adding=false;setDrawer(false);closeSearch();$('#pop').hidden=true;render();view.scrollTop=0;});

/* relojes y animaciones */
setInterval(()=>{const c=$('#clock');if(c)c.textContent=clock();},20000);
setInterval(()=>{const c=$('#cat');if(!c)return;c.classList.add('blink');setTimeout(()=>{const c2=$('#cat');if(c2)c2.classList.remove('blink');},150);},4300);
try{let f=localStorage.getItem('hub-fx');if(!f)f=(navigator.deviceMemory&&navigator.deviceMemory<=4)?'lite':'full';document.documentElement.dataset.fx=f;}catch(e){document.documentElement.dataset.fx='full';}
boot();

/* detector de rendimiento: si el equipo va justo, activa el modo ligero (solo si aún no elegiste uno) */
(function(){let saved=null;try{saved=localStorage.getItem('hub-fx');}catch(e){}
if(saved)return;
let n=0,last=0,sum=0;
function f(t){if(document.hidden){n=0;last=0;sum=0;setTimeout(()=>requestAnimationFrame(f),1500);return;}
 if(last)sum+=t-last;last=t;
 if(++n<60){requestAnimationFrame(f);return;}
 if(sum/59>38){document.documentElement.dataset.fx='lite';toast('Tu equipo va justo: activé el modo ligero. Puedes cambiarlo en Ajustes.');}}
setTimeout(()=>requestAnimationFrame(f),1500);})();
