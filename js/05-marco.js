/* ===================== marco ===================== */
const side=$('#side'),topEl=$('#top'),view=$('#view'),rail=$('#rail'),bnav=$('#bnav');
function parse(){
  const h=(location.hash||'#inicio').slice(1)||'inicio';const parts=h.split('-');const p=proj(parts[0]);
  if(p){let tab=parts[1]||'resumen',ch='chat';if(p.channels.includes(tab)){ch=tab;tab='chat';}if(!TABS.some(t=>t[0]===tab))tab='resumen';return {proj:p,tab,ch};}
  if(parts[0]==='pendiente')return {view:'pendiente',id:parts[1]};
  if(parts[0]==='archivo')return {view:'archivado',id:parts[1]};
  return {view:TITLES[h]&&h!=='pendiente'&&h!=='archivado'?h:'inicio'};
}
function chatKey(){if(R.view==='chat')return 'general';if(R.proj&&R.tab==='chat')return `${R.proj.id}-${R.ch}`;return null;}
function renderSide(){
  const h=location.hash||'#inicio',on=x=>h===x?'on':'';
  const gen=[['#inicio','Inicio','home'],['#chat','Chat general','chat',state.unread.general],['#ideas','Ideas','bulb'],['#tareas','Tareas','check'],['#calendario','Calendario','cal'],['#pizarron','Pizarrón','edit'],['#asistente','Asistente Claude','spark']];
  side.innerHTML=`<a class="brand" href="#inicio">${LOGO}<span><b>GB Team</b><small>v0.7.1 · ${Object.keys(U).length} socios · privado</small></span></a>
  <div class="side-scroll"><p class="sec">General</p>${gen.map(([href,l,i,b])=>`<a class="nav-i ${on(href)}" href="${href}">${ic(i)}<span>${l}</span>${b?`<span class="badge pxf">${b}</span>`:''}</a>`).join('')}
  <p class="sec">Proyectos activos</p>${PROJECTS.map(p=>{const open=R.proj===p,pc=projPct(p),uc=open?0:p.channels.reduce((a,c)=>a+(state.unread[p.id+'-'+c]||0),0);return `<a class="nav-i ${open&&R.tab==='resumen'?'on':''}" href="#${p.id}-resumen">${ring(pc)}<span>${esc(p.name)}</span>${uc?`<span class="badge pxf">${uc}</span>`:`<span class="pct pxf">${pc}%</span>`}</a>
   ${open?`<div class="sub">${p.channels.map(c=>{const u=state.unread[p.id+'-'+c];return `<a class="nav-i ${R.tab==='chat'&&R.ch===c?'on':''}" href="#${p.id}-${c}">${ic('hash','xs')}<span>${chName(c)}</span>${u?`<span class="badge pxf">${u}</span>`:''}</a>`;}).join('')}${[['tareas','Tareas','check'],['fases','Fases','layers'],['sesiones','Sesiones','clock'],['archivos','Archivos','folder'],['notas','Notas','edit'],['panel','Panel','sliders']].map(([k,l,i])=>`<a class="nav-i ${R.tab===k?'on':''}" href="#${p.id}-${k}">${ic(i,'xs')}<span>${l}</span></a>`).join('')}</div>`
   :(p.channels.some(c=>state.unread[p.id+'-'+c])?'':'')}`;}).join('')}
  <p class="sec">Pendientes</p>${PENDING.map(x=>`<a class="nav-i ${on('#pendiente-'+x.id)}" href="#pendiente-${x.id}"><span class="seed"></span><span>${esc(x.name)}</span><span class="faint sm">idea</span></a>`).join('')||'<p class="sm faint" style="padding:4px 9px">Ninguno por ahora</p>'}
  <p class="sec">Archivados</p>${ARCHIVED.map(x=>`<a class="nav-i ${on('#archivo-'+x.id)}" href="#archivo-${x.id}">${ic('archive','xs')}<span>${esc(x.name)}</span></a>`).join('')}</div>
  <a class="me-chip" href="#ajustes">${av(state.me,32,true)}<span><b>${esc(usr(state.me).name)}</b><small>${ST_LABEL[usr(state.me).status]}</small></span>${ic('sliders','xs')}</a>`;
}
function renderTop(){
  let title,tabs='';
  if(R.proj){const p=R.proj;title=`<img src="${projSpec(p)}" alt="">${esc(p.name)}`;tabs=`<nav class="tabs" aria-label="Secciones del proyecto">${TABS.map(([k,l])=>`<a href="#${p.id}-${k}" class="tab ${R.tab===k?'on':''}">${l}</a>`).join('')}</nav>`;}
  else title=TITLES[R.view]||'Inicio';
  const dark=effTheme()==='dark';
  topEl.innerHTML=`<button class="icon-btn only-m" data-act="drawer" aria-label="Abrir menú">${ic('menu')}</button><h1 class="top-t">${title}</h1>${tabs}
  <div class="top-r"><button class="search-pill" data-act="search" aria-label="Buscar">${ic('search')}<span>Buscar</span><kbd>Ctrl K</kbd></button>
  <button class="icon-btn hide-m" data-act="call" aria-label="Llamada rápida">${ic('video')}</button>
  <button class="icon-btn" data-act="bell" aria-label="Notificaciones">${ic('bell')}${state.bellRead||!buildNotifs().length?'':'<i class="ping"></i>'}</button></div>`;
}
function renderMain(){
  if(!R.proj&&R.view==='pizarron'){if(!PZ.mounted||!view.querySelector('#pz-root')){PZ.unmount();view.className='view pz-mode';view.innerHTML=PZ.html();PZ.mount();}return;}
  if(PZ.mounted)PZ.unmount();
  let html,chat=false;
  if(R.proj){const p=R.proj;switch(R.tab){case 'chat':html=viewChat(`${p.id}-${R.ch}`);chat=true;break;case 'tareas':html=viewTareas(p);break;case 'fases':html=viewFases(p);break;case 'archivos':html=viewArchivos(p);break;case 'notas':html=viewNotas(p);break;case 'sesiones':html=viewSesiones(p);break;case 'panel':html=viewPanel(p);break;default:html=viewResumen(p);}}
  else switch(R.view){case 'chat':html=viewChat('general');chat=true;break;case 'ideas':html=viewIdeas();break;case 'tareas':html=viewTareas(null);break;case 'calendario':html=viewCal();break;case 'asistente':html=viewAsist();chat=true;break;case 'ajustes':html=viewAjustes();break;case 'proyectos':html=viewProyectos();break;case 'mas':html=viewMas();break;case 'pendiente':html=viewPend(R.id);break;case 'archivado':html=viewArch(R.id);break;default:html=viewInicio();}
  view.className='view'+(chat?' chat-mode':'');view.innerHTML=html;
}
function renderRail(){
  const show=(R.view&&['inicio','chat','ideas'].includes(R.view))||(R.proj&&['chat','resumen'].includes(R.tab));
  rail.hidden=!show;if(!show)return;
  const ids=Object.keys(U),n=ids.filter(i=>U[i].status==='online').length;
  rail.innerHTML=`<p class="eyebrow">En línea · ${n}</p><ul class="people">${ids.map(id=>`<li class="${usr(id).status}">${av(id,32,true)}<div><b>${esc(usr(id).name)}</b><span class="sm muted">${esc(usr(id).note)}</span></div></li>`).join('')}</ul>
  <div class="rail-h"><p class="eyebrow">Fijados</p>${PINS_DB?`<button class="icon-btn sm" data-act="pin-new" aria-label="Fijar algo">${ic('plus','xs')}</button>`:''}</div><ul class="pins">${(PINS_DB||PINS).map(p=>`<li>${ic('pin','xs')}<div><b>${esc(p.t)}</b><span class="sm muted">${fmtText(p.d||'')}</span></div>${p.id?`<button class="icon-btn sm pin-del" data-act="pin-del" data-id="${p.id}" aria-label="Quitar fijado">${ic('x','xs')}</button>`:''}</li>`).join('')||'<li class="sm muted">Nada fijado todavía.</li>'}</ul>`;
}
function renderBottom(){
  const h=location.hash||'#inicio',act=R.proj||R.view==='pendiente'||R.view==='archivado'?'#proyectos':h;
  bnav.innerHTML=[['#chat','Chat','chat'],['#proyectos','Proyectos','folder'],['#tareas','Tareas','check'],['#ideas','Ideas','bulb'],['#mas','Más','more']].map(([href,l,i])=>`<a href="${href}" class="${act===href?'on':''}">${ic(i)}<span>${l}</span>${href==='#chat'&&state.unread.general?'<i class="bdot"></i>':''}</a>`).join('');
}
function render(){
  if(!state.me)return;
  const ta=document.querySelector('.composer textarea');
  if(ta){state.drafts[ta.id]=ta.value;state.focusId=document.activeElement===ta?ta.id:null;}
  R=parse();
  const k=chatKey();if(k){state.unread[k]=0;markRead(k);}
  renderSide();renderTop();renderMain();renderRail();renderBottom();
  const nta=document.querySelector('.composer textarea');
  if(nta){if(state.drafts[nta.id])nta.value=state.drafts[nta.id];if(state.focusId===nta.id)nta.focus();}
  const ms=$('#msgs')||$('#amsgs');if(ms)ms.scrollTop=ms.scrollHeight;
  const tp=$('#tp');if(tp)tp.onchange=()=>{state.tp=tp.value;render();};
  bindNotes();hydrateImgs();
}
function bindNotes(){
  const nb=$('#nbody'),nt=$('#ntitle');if(!nb||!R.proj)return;
  const ns=NOTES[R.proj.id]||[],n=ns[Math.max(0,Math.min(state.note,ns.length-1))];if(!n)return;
  let dirty=false,t=null;
  const save=(withHist)=>{clearTimeout(t);const row={title:n.t,body:n.body,author:state.me};
    if(withHist){const d=new Date(),h=`${usr(state.me).name} editó el ${fmtDay(TODAY)} a las ${clock()}`;if(n.hist[0]!==h)n.hist=[h,...n.hist].slice(0,12);row.hist=n.hist;}
    db(sb.from('notes').update(row).eq('id',n.id));};
  const mark=()=>{dirty=true;n.by=state.me;n.at=new Date().toISOString();const m=$('#nmeta');if(m)m.textContent=`Última edición: ${usr(state.me).name} · ahora`;clearTimeout(t);t=setTimeout(()=>save(false),900);};
  nb.addEventListener('input',()=>{n.body=nb.innerHTML;mark();});
  nt.addEventListener('input',()=>{n.t=nt.value;mark();});
  const done=()=>{if(dirty){dirty=false;save(true);}};
  nb.addEventListener('blur',done);nt.addEventListener('blur',done);
}
