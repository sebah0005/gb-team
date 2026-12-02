/* ===================== vistas ===================== */
function viewInicio(){
  const me=usr(state.me);
  const mine=TASKS.filter(t=>t.who===state.me&&isToday(t));
  const left=mine.filter(t=>t.col!=='done').length;
  const online=Object.values(U).filter(u=>u.status==='online').length,nU=Object.keys(U).length;
  const meet=EVENTS.find(e=>e.k==='meet'&&e.d>=TODAY),now=new Date();
  const meetTxt=meet?` y reunión ${whenLabel(meet.d)}${meet.hora?` a las ${meet.hora}`:''}`:'';
  const meetLong=meet?(()=>{const d=new Date(meet.d+'T12:00');return `${DOW_L[d.getDay()][0].toUpperCase()+DOW_L[d.getDay()].slice(1)} ${d.getDate()} de ${MES[d.getMonth()]}${meet.hora?` · ${meet.hora}`:''}`;})():'';
  const h=new Date().getHours();
  const greet=h>=5&&h<12?'Buenos días':h>=12&&h<19?'Buenas tardes':'Buenas noches';
  const mode=h>=7&&h<17?'day':h>=17&&h<19?'dusk':'night';
  const MODE_L={day:'día',dusk:'atardecer',night:'noche'};
  const ideas=[...IDEAS].sort((a,b)=>b.votes.length-a.votes.length).slice(0,3);
  const in7=(()=>{const d=new Date();d.setDate(d.getDate()+6);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;})();
  const byDue=(a,b)=>(a.col==='done')-(b.col==='done')||(a.dueDate||'9999').localeCompare(b.dueDate||'9999');
  const week=TASKS.filter(t=>t.who===state.me&&(isToday(t)||(t.dueDate&&t.dueDate<=in7&&(t.col!=='done'||t.dueDate>=TODAY)))).sort(byDue),weekLeft=week.filter(t=>t.col!=='done').length;
  const free=TASKS.filter(t=>!t.who&&t.col!=='done'&&PROJECTS.some(p=>p.id===t.p)).sort(byDue);
  return `<div class="home">
  <header class="hello"><div><p class="eyebrow">${DOW_L[now.getDay()].slice(0,3)} ${pad(now.getDate())}.${pad(now.getMonth()+1)}.${now.getFullYear()} · ${online}/${nU} en línea</p><h1 class="hello-t">${greet}, <em>${esc(me.name)}</em></h1><p class="muted">${left?`Tienes ${left} ${left===1?'tarea pendiente':'tareas pendientes'} hoy${meetTxt}.`:`No tienes pendientes para hoy.${meet?` Reunión ${whenLabel(meet.d)}${meet.hora?` a las ${meet.hora}`:''}.`:''}`}</p></div>
   <div class="scope brk" title="Hora actual"><img src="${moonSrc(mode)}" alt="${mode==='day'?'Sol':'Luna'} de esta hora"><div><span class="eyebrow">hora local</span><span class="clock" id="clock">${clock()}</span><span class="coord">obj: ${mode==='day'?'sol':'luna'} · ${MODE_L[mode]}</span></div></div></header>
  <section class="card c-tasks"><div class="card-h"><h2>Mis tareas de la semana</h2><span class="pxf count">${week.length-weekLeft}/${week.length}</span><a class="link" href="#tareas" data-act="tf-mias">Ver todas</a></div>
   ${week.length?`<ul class="tlist">${week.map(taskRow).join('')}</ul>`:empty('Nada para esta semana. Mira las tareas libres.')}</section>
  <section class="card c-meet"><div class="card-h"><h2>Próxima reunión</h2>${meet?`<span class="pill sky">${whenLabel(meet.d)}</span>`:''}</div>
   ${meet?`<p class="meet-t">${esc(meet.t)}</p><p class="muted sm">${esc(meetLong)}</p>
   <ul class="agenda"><li>Avances de cada proyecto</li><li>Reparto del mes</li><li>Ideas nuevas para votar</li></ul>`:`<p class="muted sm">No hay reuniones programadas. Añade una en <a class="link" href="#calendario">Calendario</a></p>`}
   <div class="meet-f"><span class="stack">${Object.keys(U).map(id=>av(id,28)).join('')}</span><button class="btn fill sm" data-act="call">${ic('video')}Unirse a llamada</button></div></section>
  <section class="card c-garden lab-card" data-ascii="${asciiField(11,900)}"><div class="card-h"><h2>Laboratorio</h2><span class="muted sm">Cada proyecto se escanea a medida que completan tareas</span><a class="link" href="#proyectos">Proyectos</a></div>
   <div class="labgrid" style="--n:${PROJECTS.length}">
    ${PROJECTS.map((p,i)=>{const pc=projPct(p),ci=curPhase(p),st=stage(pc);return `<a class="spec" href="#${p.id}-resumen"><div class="spec-top"><span class="spec-box brk"><span class="coord">x: ${412+i*137} y: ${96+i*41}</span><img src="${projSpec(p)}" alt="Escaneo de ${esc(p.name)}: ${pc}%"></span><span class="spec-tag"><span class="o">object (${i+1})</span><span>${p.id}.obj</span><span class="o">${pc<100?'escaneando':'completo'}</span></span></div><span class="lab-t">${esc(p.name)}</span><span class="lab-m">Fase ${ci+1} de ${p.phases.length} · ${esc(p.phases[ci].name)}</span>${seg(p)}<span class="lab-f"><span class="pxf">${pc}%</span><span class="stage">${STAGE_NAMES[st]}</span></span></a>`;}).join('')}
    <button class="cat-wrap" data-act="cat" aria-label="Acariciar a Michi, el gato de GB Team"><span class="bubble" id="bubble">${catLine()}</span>${catSvg('cat boil',{id:'cat'})}</button>
   </div></section>
  ${free.length?`<section class="card c-free"><div class="card-h"><h2>Tareas libres</h2><span class="pxf count">${free.length}</span><a class="link" href="#tareas" data-act="tf-libres">Ver todas</a></div>
   <ul class="tlist">${free.slice(0,5).map(t=>`<li class="trow"><div class="trow-m"><button class="trow-t" data-act="task-edit" data-id="${t.id}">${esc(t.t)}</button><span class="trow-p">${pname(t.p)}</span></div>${duePill(t)}<button class="pill sage" data-act="task-claim" data-id="${t.id}">Me la quedo</button></li>`).join('')}</ul>
   ${free.length>5?`<p class="sm muted">Y ${free.length-5} más sin asignar.</p>`:''}</section>`:''}
  <section class="card c-act"><div class="card-h"><h2>Actividad reciente</h2></div><ul class="act-list">${ACTIVITY.map(a=>`<li>${av(a.who,30)}<div><p><b>${esc(usr(a.who).name)}</b> ${actHtml(a.text)}</p><span class="sm faint">${a.ago}</span></div></li>`).join('')||'<li class="sm muted">Todavía no hay actividad.</li>'}</ul></section>
  <section class="card c-ideas"><div class="card-h"><h2>Ideas nuevas</h2><a class="link" href="#ideas">Tablero</a></div><ul class="mini-ideas">${ideas.length?'':'<li class="sm muted">Aún no hay ideas.</li>'}${ideas.map(i=>{const on=i.votes.includes(state.me);return `<li><span class="t">${esc(i.t)}</span><button class="pill ${on?'sage':''}" data-act="vote" data-id="${i.id}" aria-pressed="${on}">${ic('chevup','xs')}<span class="pxf">${i.votes.length}</span></button></li>`;}).join('')}</ul></section>
  </div>`;
}

function typingHtml(key){const t=state.typing;if(!t||t.key!==key)return '';return `<span class="dots"><i></i><i></i><i></i></span>${usr(t.who).name} está escribiendo…`;}
function fmtText(t){const names=['todos',...Object.values(U).map(u=>u.name)].sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));return esc(t).replace(new RegExp('@('+names.map(esc).join('|')+')','g'),(m,n)=>`<span class="mention ${n==='todos'||n===esc(usr(state.me).name)?'me':''}">@${n}</span>`).replace(/(https?:\/\/[^\s<]+|meet\.jit\.si\/[\w-]+)/g,u=>`<a href="${u.startsWith('http')?u:'https://'+u}" target="_blank" rel="noopener noreferrer" class="mention">${u}</a>`);}
function reacts(m,i,key){const r=m.react||{};return `<div class="reacts">${Object.keys(r).map(e=>`<button class="react ${r[e].includes(state.me)?'on':''}" data-act="react" data-key="${esc(key)}" data-id="${m.id}" data-e="${esc(e)}" aria-label="Reacción ${esc(e)}, ${r[e].length}" title="${esc(r[e].map(w=>usr(w).name).join(', '))}">${esc(e)}<span class="pxf">${r[e].length}</span></button>`).join('')}${['👍','🔥','😂'].filter(e=>!r[e]).slice(0,r['👍']?2:1).map(e=>`<button class="react add" data-act="react" data-key="${esc(key)}" data-id="${m.id}" data-e="${e}" aria-label="Reaccionar con ${e}">${e==='👍'?ic('smile'):e}</button>`).join('')}</div>`;}
function msgHtml(m,i,key,inThread){
  if(m.divider)return `<div class="divider"><span>${m.divider}</span></div>`;
  if(m.sys)return `<div class="sysmsg">${ic('video')}<span>${fmtText(m.sys)}</span></div>`;
  const u=usr(m.who);const mt=m.text||'';const hit=m.who!==state.me&&(mt.includes('@todos')||mt.includes('@'+usr(state.me).name));
  const mine=m.who===state.me,rs=inThread?[]:(MSG[key]||[]).filter(x=>x.parent===m.id),last=rs[rs.length-1];
  const acts=m.id?`<div class="msg-acts">${inThread?'':`<button data-act="thread" data-key="${esc(key)}" data-id="${m.id}" aria-label="Responder en hilo" title="Responder en hilo">${ic('msq','xs')}</button>`}<button data-act="pin-msg" data-key="${esc(key)}" data-id="${m.id}" aria-label="Fijar" title="Fijar">${ic('pin','xs')}</button>${mine&&m.text?`<button data-act="msg-edit" data-key="${esc(key)}" data-id="${m.id}" aria-label="Editar" title="Editar">${ic('edit','xs')}</button>`:''}${mine?`<button data-act="msg-del" data-key="${esc(key)}" data-id="${m.id}" aria-label="Borrar" title="Borrar">${ic('x','xs')}</button>`:''}</div>`:'';
  return `<article class="msg ${hit?'hit':''}">${av(m.who,36)}<div class="msg-b"><header><b>${esc(u.name)}</b><time>${m.time}</time>${m.edited?'<span class="edited">(editado)</span>':''}</header>${acts}${m.text?`<p>${fmtText(m.text)}</p>`:''}
  ${m.file&&m.file.path&&isImg(m.file.name)?`<div class="imgs"><span class="imgw"><img class="px" ${imgAttr(m.file.path)} alt="${esc(m.file.name)}"><button class="img-dl" type="button" data-act="download" data-path="${esc(m.file.path)}" data-name="${esc(m.file.name)}" aria-label="Descargar imagen" title="Descargar">${ic('down')}</button></span></div>`:''}
  ${m.file&&!(m.file.path&&isImg(m.file.name))?`<div class="file"><span class="ext">${esc(m.file.ext)}</span><div class="file-m"><b>${esc(m.file.name)}</b><span class="sm muted">${esc(m.file.size)}</span></div><button class="icon-btn sm" data-act="download" data-path="${esc(m.file.path||'')}" data-name="${esc(m.file.name)}" aria-label="Descargar">${ic('down')}</button></div>`:''}
  ${m.imgs?`<div class="imgs">${m.imgs.map(s=>`<img class="px" src="${sceneSrc(s,MODES[s%3])}" alt="Imagen de referencia">`).join('')}</div>`:''}
  ${m.id?reacts(m,i,key):''}${rs.length?`<button class="thread" data-act="thread" data-key="${esc(key)}" data-id="${m.id}">${ic('msq')}${rs.length} ${rs.length===1?'respuesta':'respuestas'} · última de ${esc(usr(last.who).name)} ${relAgo(last.at)}</button>`:''}</div></article>`;
}
function viewChat(key){
  const msgs=(MSG[key]||[]).filter(m=>!m.parent);let head,label;
  if(key==='general'){label='general';head=`<div class="chat-head"><div><h2># general</h2><p class="muted sm">${Object.keys(U).length} socios · lo que no es de un proyecto</p></div><span class="stack">${Object.keys(U).map(id=>av(id,28,true)).join('')}</span></div>`;}
  else{const [pid,ch]=key.split('-');const p=proj(pid);label=chName(ch);head=`<div class="chat-head"><div class="chips">${p.channels.map(c=>`<a class="chip ${c===ch?'on':''}" href="#${pid}-${c}">#${chName(c)}</a>`).join('')}<button class="chip add" data-act="channel-new">${ic('plus')}Canal</button></div><span class="sm muted">Lo ven todos los socios</span></div>`;}
  return `<div class="chat">${head}<div class="msgs" id="msgs">${msgs.length?msgs.map((m,i)=>msgHtml(m,i,key)).join(''):empty('Este canal está vacío. Escribe el primer mensaje.')}</div>
  <div class="typing" id="typing">${typingHtml(key)}</div>
  <form class="composer" data-form="chat" data-key="${key}">${stageHtml(key)}<textarea id="ta-${key}" rows="1" data-enter placeholder="Escribe en #${label}" aria-label="Mensaje"></textarea>
  <div class="row"><button type="button" class="icon-btn sm" data-act="attach" aria-label="Adjuntar archivo">${ic('clip')}</button><button type="button" class="icon-btn sm" data-act="emoji" aria-label="Insertar emoji">${ic('smile')}</button><button type="button" class="icon-btn sm" data-act="at" aria-label="Mencionar">@</button><span class="hint">@ para mencionar · Ctrl+V pega imágenes (Esc las quita) · /llamada crea una sala · pasa el ratón por un mensaje para responder en hilo</span><button class="btn fill sm send" type="submit">${ic('send')}Enviar</button></div></form></div>`;
}

function ideaCard(i){const v=i.votes.length,has=i.votes.includes(state.me),need=NEED(),ready=v>=need,pp=i.proj&&proj(i.proj);
  return `<article class="idea"><button class="vote ${has?'on':''}" data-act="vote" data-id="${i.id}" aria-pressed="${has}" aria-label="${has?'Quitar voto':'Votar'}">${ic('chevup')}<span class="pxf">${v}</span></button>
   <div class="idea-b"><h3>${esc(i.t)}</h3><p class="muted">${esc(i.d)}</p><div class="idea-m">${av(i.by,22)}<span class="sm muted">Propuesta de ${esc(usr(i.by).name)} · ${i.ago}</span>${pp?`<a class="pill sage" href="#${pp.id}-resumen">${esc(pp.name)}</a>`:''}${i.tags.map(t=>`<span class="pill">${esc(t)}</span>`).join('')}</div>
   <div class="idea-f"><span class="stack">${i.votes.map(id=>av(id,22)).join('')}</span><span class="sm muted grow">${ready?(i.proj?'Lista para pasar a tareas':'Lista para ser proyecto'):`Faltan ${need-v} ${need-v===1?'voto':'votos'}`}</span>${i.by===state.me?`<button class="icon-btn sm" data-act="idea-edit" data-id="${i.id}" aria-label="Editar idea">${ic('edit')}</button>`:''}<button class="btn sm" data-act="comment" data-id="${i.id}" aria-label="Comentarios">${ic('msq')}${(COMMENTS[i.id]||[]).length}</button>${i.proj?`<button class="btn sm ${ready?'fill':''}" data-act="idea-task" data-id="${i.id}" ${ready?'':'disabled'}>Pasar a tareas</button>`:`<button class="btn sm ${ready?'fill':''}" data-act="convert" data-id="${i.id}" ${ready?'':'disabled'}>Convertir en proyecto</button>`}</div></div></article>`;}
function viewIdeas(){
  const sortf=(a,b)=>state.ideaSort==='votos'?b.votes.length-a.votes.length:b.id-a.id;
  const live=i=>i.proj&&PROJECTS.some(p=>p.id===i.proj);
  const nuevas=IDEAS.filter(i=>!i.proj),deProy=IDEAS.filter(live),tab=state.ideaTab,need=NEED(),vv=need===1?'voto':'votos';
  if(state.ideaProj!=='todos'&&!PROJECTS.some(p=>p.id===state.ideaProj))state.ideaProj='todos';
  const tabs=`<div class="seg-ctl" role="tablist" aria-label="Apartados de ideas">${[['nuevos','Nuevos proyectos',nuevas.length],['proyectos','Proyectos existentes',deProy.length]].map(([k,l,n])=>`<button role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-act="itab" data-k="${k}">${l} <span class="pxf">${n}</span></button>`).join('')}</div>`;
  const head=`<div class="page-h"><div><h2>Tablero de ideas</h2><p class="muted sm">${tab==='nuevos'?`Ideas para proyectos nuevos. Pasan a proyecto con ${need} ${vv} (la mayoría de los socios con cuenta, máximo 3).`:`Ideas para mejorar los proyectos en marcha. Con ${need} ${vv} pasan a ser una tarea del proyecto.`}</p></div>
  <div class="row gap wrap"><div class="seg-ctl">${[['votos','Más votadas'],['nuevas','Más nuevas']].map(([k,l])=>`<button class="${state.ideaSort===k?'on':''}" data-act="isort" data-k="${k}">${l}</button>`).join('')}</div><button class="btn fill sm" data-act="idea-new" ${tab==='proyectos'&&!PROJECTS.length?'disabled':''}>${ic('plus')}Nueva idea</button></div></div>`;
  const projSel=tab==='proyectos'?`<label class="lbl">Proyecto<select id="idea-p" class="sel" required>${PROJECTS.map(p=>`<option value="${p.id}" ${state.ideaProj===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>`:'';
  const form=state.ideaForm?`<form class="card iform" data-form="idea"><h3>${tab==='proyectos'?'Nueva idea para un proyecto':'Nueva idea de proyecto'}</h3>${projSel}<input id="idea-t" placeholder="Título de la idea" required aria-label="Título de la idea"><textarea id="idea-d" rows="3" placeholder="${tab==='proyectos'?'¿Qué mejorarías o añadirías, y por qué?':'¿De qué trata y por qué vale la pena?'}" aria-label="Descripción"></textarea><div class="row gap"><button class="btn fill sm" type="submit">Publicar idea</button><button class="btn sm" type="button" data-act="idea-cancel">Cancelar</button></div></form>`:'';
  let body;
  if(tab==='nuevos'){
    const life=[['Idea',nuevas.filter(i=>i.votes.length<2).length,'propuestas'],['Votación',nuevas.filter(i=>i.votes.length>=2).length,'con apoyo'],['Pendiente',PENDING.length,'aprobados'],['Activo',PROJECTS.length,'en marcha'],['Archivado',ARCHIVED.length,'terminados']];
    body=`<ol class="life" aria-label="Ciclo de vida de un proyecto">${life.map(([l,n,s])=>`<li><b>${l}</b><span class="pxf">${n}</span><span class="sm">${s}</span></li>`).join('')}</ol>${form}
    <div class="ideas">${nuevas.sort(sortf).map(ideaCard).join('')||empty('No hay ideas de proyectos nuevos todavía.')}</div>`;
  }else{
    const chips=`<div class="chips">${[['todos','Todos',deProy.length],...PROJECTS.map(p=>[p.id,p.name,deProy.filter(i=>i.proj===p.id).length])].map(([k,l,n])=>`<button class="chip ${state.ideaProj===k?'on':''}" data-act="iproj" data-k="${k}">${esc(l)} <span class="faint pxf">${n}</span></button>`).join('')}</div>`;
    const shown=PROJECTS.filter(p=>state.ideaProj==='todos'||p.id===state.ideaProj);
    body=`${chips}${form}${PROJECTS.length?shown.map(p=>{const l=deProy.filter(i=>i.proj===p.id).sort(sortf);
      return `<section class="ideas-proj"><div class="card-h"><h2>${esc(p.name)}</h2><a class="link" href="#${p.id}-resumen">Ir al proyecto</a></div><div class="ideas">${l.map(ideaCard).join('')||`<p class="sm muted">Aún no hay ideas para ${esc(p.name)}.</p>`}</div></section>`;}).join(''):empty('No hay proyectos activos todavía.')}`;
  }
  return `<div class="page">${tabs}${head}${body}</div>`;
}

function phName(t){const pr=PROJECTS.find(x=>x.id===t.p);const ph=pr&&pr.phases&&pr.phases[t.ph];return ph?ph.name:'';}
function sortTasks(ts){
  const dk=t=>t.dueDate||'9999-12-31',byDate=(a,b)=>dk(a)<dk(b)?-1:dk(a)>dk(b)?1:0;
  const byPh=(a,b)=>(a.ph==null?99:a.ph)-(b.ph==null?99:b.ph),byProj=(a,b)=>pname(a.p).localeCompare(pname(b.p),'es');
  const cmp=state.ts==='fase'?(a,b)=>byProj(a,b)||byPh(a,b)||byDate(a,b)||a.id-b.id:(a,b)=>byDate(a,b)||byPh(a,b)||a.id-b.id;
  return [...ts].sort(cmp);
}
function kcard(t,showProj){const phn=state.ts==='fase'&&t.ph!=null?phName(t):'';return `<div class="kcard ${t.col==='done'?'done':''}" draggable="true" data-id="${t.id}"><button class="kt" data-act="task-edit" data-id="${t.id}">${esc(t.t)}</button><div class="km">${showProj?`<span class="pill">${pname(t.p)}</span>`:''}${phn?`<span class="pill sky" title="Fase ${t.ph+1}: ${esc(phn)}">F${t.ph+1} · ${esc(phn)}</span>`:''}${t.who?`${av(t.who,22)}<span class="sm muted">${usr(t.who).name}</span>`:`<span class="sm muted">Sin asignar</span><button class="pill sage" data-act="task-claim" data-id="${t.id}">Me la quedo</button>`}${duePill(t,false)}</div>${t.col!=='done'?`<button class="kmove" data-act="advance" data-id="${t.id}" aria-label="Mover ${esc(t.t)} a la siguiente columna">${ic('right')}</button>`:''}</div>`;}
function viewTareas(p){
  if(!state.ts)state.ts=lsGet('tsort','fecha');
  let ts=sortTasks(TASKS.filter(t=>!p||t.p===p.id));
  if(!p&&state.tp!=='todas')ts=ts.filter(t=>t.p===state.tp);
  if(state.tf==='mias')ts=ts.filter(t=>t.who===state.me);
  if(state.tf==='libres')ts=ts.filter(t=>!t.who);
  if(state.tf==='vencidas')ts=ts.filter(t=>t.due==='vencida'&&t.col!=='done');
  const cols=[['todo','Por hacer'],['doing','En progreso'],['review','En revisión'],['done','Hecho']];
  return `<div class="page wide"><div class="page-h"><div><h2>${p?'Tablero de tareas':'Todas las tareas'}</h2><p class="muted sm">Arrastra las tarjetas entre columnas o usa la flecha. Ordenadas ${state.ts==='fase'?'por fase y, dentro de cada fase, por fecha':'por fecha: primero lo que vence antes'}. Toca el nombre de una tarea para editarla.${p?' El avance de cada fase sale de lo que llega a Hecho.':''}</p></div>
  <div class="row gap wrap"><div class="seg-ctl">${[['todas','Todas'],['mias','Mis tareas'],['libres','Sin asignar'],['vencidas','Vencidas']].map(([k,l])=>`<button class="${state.tf===k?'on':''}" data-act="tf" data-k="${k}">${l}</button>`).join('')}</div>
  <div class="seg-ctl" role="group" aria-label="Ordenar tareas">${[['fecha','Por fecha'],['fase','Por fase']].map(([k,l])=>`<button class="${state.ts===k?'on':''}" aria-pressed="${state.ts===k}" data-act="tsort" data-k="${k}">${l}</button>`).join('')}</div>
  ${p?'':`<select id="tp" class="sel" aria-label="Filtrar por proyecto">${[['todas','Todos los proyectos'],...PROJECTS.map(x=>[x.id,x.name])].map(([k,l])=>`<option value="${k}" ${state.tp===k?'selected':''}>${esc(l)}</option>`).join('')}</select>`}
  <button class="btn fill sm" data-act="task-new">${ic('plus')}Nueva tarea</button></div></div>
  <div class="kanban">${cols.map(([k,l])=>{const cs=ts.filter(t=>t.col===k);return `<section class="kcol" data-col="${k}"><h3><span>${l}</span><span class="pxf">${cs.length}</span></h3>
   ${k==='todo'&&state.adding?`<form class="kadd" data-form="task"><input id="newtask" placeholder="Nombre de la tarea" autocomplete="off" aria-label="Nombre de la tarea" required><div class="row gap"><select id="newwho" aria-label="Responsable">${memberOpts(state.me,true)}</select><input id="newdue" type="date" aria-label="Fecha límite"></div><div class="row gap"><button class="btn fill sm" type="submit">Añadir</button><button class="btn sm" type="button" data-act="task-cancel">Cancelar</button></div></form>`:''}
   ${cs.map(t=>kcard(t,!p)).join('')||`<div class="kempty">${catSvg('',{sleep:true})}<span>Nada por aquí</span></div>`}</section>`;}).join('')}</div></div>`;
}

function viewCal(){
  const y=state.cy,m=state.cm,first=new Date(y,m,1),start=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate();
  const cells=[];for(let i=0;i<42;i++){const date=new Date(y,m,i-start+1);cells.push({d:date.getDate(),out:date.getMonth()!==m,key:iso(date)});}
  const rows=cells.slice(35).every(c=>c.out)?5:6;
  const DOW=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  const ALL=[...EVENTS,...TASKS.filter(t=>t.dueDate&&t.col!=='done').map(t=>({d:t.dueDate,t:t.t,k:t.dueDate<TODAY?'late':'due'}))].sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
  const up=ALL.filter(e=>e.d>=TODAY).slice(0,8);
  return `<div class="page wide"><div class="page-h"><div><h2 class="cap">${MES[m]} ${y}</h2><p class="muted sm">Reuniones, entregas y fechas límite</p></div>
  <div class="row gap"><button class="btn fill sm" data-act="ev-new">${ic('plus')}Evento</button><button class="icon-btn" data-act="cal" data-d="-1" aria-label="Mes anterior">${ic('left')}</button><button class="btn sm" data-act="cal" data-d="0">Hoy</button><button class="icon-btn" data-act="cal" data-d="1" aria-label="Mes siguiente">${ic('right')}</button></div></div>
  <div class="cal-wrap"><div class="cal">${DOW.map(d=>`<div class="dow">${d}</div>`).join('')}${cells.slice(0,rows*7).map((c,i)=>{const evs=ALL.filter(e=>e.d===c.key);return `<div class="day ${c.out?'out':''} ${c.key===TODAY?'today':''} ${i%7===0?'c0':''}"><span class="n">${c.d}</span>${evs.map(e=>`<span class="ev ${e.k}" title="${esc(e.t)}">${esc(e.t)}</span>`).join('')}</div>`;}).join('')}</div>
  <aside class="card"><div class="card-h"><h2>Próximos</h2></div>
  ${state.evForm?`<form class="iform evform" data-form="event"><input id="ev-t" placeholder="Qué es (p. ej. Reunión semanal)" required aria-label="Título del evento"><div class="row gap"><input id="ev-d" type="date" required value="${TODAY}" aria-label="Fecha"><input id="ev-h" type="time" aria-label="Hora"></div><select id="ev-k" aria-label="Tipo"><option value="meet">Reunión</option><option value="launch">Lanzamiento</option><option value="due">Entrega</option><option value="other">Otro</option></select><div class="row gap"><button class="btn fill sm" type="submit">Guardar</button><button class="btn sm" type="button" data-act="ev-cancel">Cancelar</button></div></form>`:''}
  <ul class="up-list">${up.map(e=>`<li><span class="up-d pxf">${fmtDay(e.d)}</span><span>${esc(e.t)}${e.hora?` <span class="sm muted">${esc(e.hora)}</span>`:''}</span><span class="ev-dot ${e.k}"></span>${e.id?`<button class="icon-btn sm ev-del" data-act="ev-del" data-id="${e.id}" aria-label="Borrar ${esc(e.t)}">${ic('x','xs')}</button>`:''}</li>`).join('')||'<li class="sm muted">Nada próximo.</li>'}</ul></aside></div></div>`;
}

function viewAsist(){
  const left=30-state.uses;
  return `<div class="asst"><div class="asst-main"><div class="msgs" id="amsgs">${state.asist.map((m,i)=>m.me
   ?`<div class="amsg">${av(m.who,30)}<div><b>${esc(usr(m.who).name)}</b><p>${esc(m.text)}</p></div></div>`
   :`<div class="amsg bot"><span class="bot-av">${ic('spark')}</span><div><b>Asistente Claude</b> ${m.real===false&&i>0?'<span class="pill">ejemplo</span>':''}<p>${esc(m.text)}</p><div class="row gap wrap"><button class="btn sm" data-act="copy" data-i="${i}">${ic('copy')}Copiar</button><button class="btn sm" data-act="share" data-i="${i}">${ic('share')}Compartir en el chat</button></div></div></div>`).join('')}
   ${state.athinking?`<div class="amsg bot"><span class="bot-av">${ic('spark')}</span><div class="row"><span class="dots"><i></i><i></i><i></i></span></div></div>`:''}</div>
  <form class="composer" data-form="asist"><textarea id="ta-asist" data-enter rows="1" placeholder="${left>0?'Pregunta algo al asistente…':'Llegaste al límite de hoy'}" aria-label="Pregunta al asistente" ${left<=0?'disabled':''}></textarea><div class="row"><span class="hint">Usos hoy: ${state.uses} de 30 · solo responde con texto</span><button class="btn fill sm send" type="submit" ${left<=0?'disabled':''}>${ic('send')}Enviar</button></div></form></div>
  <aside class="asst-side"><section class="card"><div class="card-h"><h2>Atajos</h2></div><div class="shortcuts">${SHORTCUTS.map(s=>`<button class="sc" data-act="shortcut" data-s="${s}" ${left<=0?'disabled':''}>${s}</button>`).join('')}</div></section>
  <section class="card"><div class="card-h"><h2>Límites</h2><span class="pxf count">${state.uses}/30</span></div><div class="meter" aria-label="${state.uses} de 30 usos">${Array.from({length:30},(_,i)=>`<i class="${i<state.uses?'u':''}"></i>`).join('')}</div><p class="muted sm">Usos de hoy por persona. Se reinicia a medianoche.</p><p class="muted sm">No genera documentos ni imágenes y no modifica nada de GB Team. Ve tus tareas, proyectos y fechas para darte respuestas concretas.</p><button class="btn sm" data-act="asist-clear">Borrar conversación</button></section></aside></div>`;
}

function viewResumen(p){
  const pc=projPct(p),st=stage(pc),ci=curPhase(p),k=PROJECTS.indexOf(p);
  const next=TASKS.filter(t=>t.p===p.id&&t.col!=='done').slice(0,4);
  return `<div class="page"><section class="card hero-p"><div class="hp-spec"><span class="spec-box brk"><span class="coord">object (${k+1}) · ${p.id}.obj</span><img src="${projSpec(p)}" alt="Escaneo: ${pc}%"></span><span class="stage">${STAGE_NAMES[st]}</span></div>
  <div class="hp-b"><p class="eyebrow">Proyecto activo</p><h2 class="hp-t">${esc(p.name)}</h2><p class="muted">${esc(p.desc)}</p>
  <div class="hp-meta"><span class="stack">${p.owners.map(o=>av(o,26)).join('')}</span><span class="sm muted">Responsables: ${p.owners.length?p.owners.map(o=>esc(usr(o).name)).join(' y '):'sin asignar'}</span></div>
  <div class="hp-prog"><div class="row between"><span class="sm">Fase ${ci+1} de ${p.phases.length} · ${esc(p.phases[ci].name)}</span><span class="pxf big">${pc}%</span></div>${seg(p)}</div><button class="btn sm hp-edit" data-act="proj-edit" data-id="${p.id}">${ic('edit')}Editar proyecto</button></div></section>
  <div class="grid2"><section class="card"><div class="card-h"><h2>Próximas tareas</h2><a class="link" href="#${p.id}-tareas">Tablero</a></div>${next.length?`<ul class="tlist">${next.map(taskRow).join('')}</ul>`:empty('Sin tareas pendientes.')}</section>
  <section class="card"><div class="card-h"><h2>Archivos recientes</h2><a class="link" href="#${p.id}-archivos">Archivos</a></div>${fileRows((FILES[p.id]||[]).slice(0,4))}</section>
  <section class="card span2"><div class="card-h"><h2>Decisiones</h2><span class="muted sm">Lo que acordaron, con fecha y quién participó</span><button class="link" data-act="dec-new" data-id="${p.id}">${ic('plus','xs')} Añadir</button></div>${(DECISIONS[p.id]||[]).length?`<ul class="dec">${DECISIONS[p.id].map(d=>`<li><span class="pxf dec-d">${d.d}</span><span>${esc(d.t)}</span><span class="sm muted">${esc(d.who)}</span><button class="icon-btn sm dec-del" data-act="dec-del" data-id="${d.id}" aria-label="Borrar decisión">${ic('x','xs')}</button></li>`).join('')}</ul>`:empty('Aún no hay decisiones registradas.')}</section></div></div>`;
}

function viewFases(p){
  const pc=projPct(p),ci=curPhase(p);
  return `<div class="page"><div class="page-h"><div><h2>Fases del proyecto</h2><p class="muted sm">El avance de cada fase se calcula con sus tareas terminadas.</p></div>
  <div class="total"><img src="${projSpec(p)}" alt=""><span><span class="sm muted">Avance total</span><b class="pxf">${pc}%</b></span></div></div>
  <ol class="phases">${p.phases.map((ph,i)=>{const v=phasePct(p,i),ts=TASKS.filter(t=>t.p===p.id&&t.ph===i),dn=ts.filter(t=>t.col==='done').length;
   const status=v===100?'done':i===ci?'cur':'pend',lock=status==='pend'&&i===ci+1;
   const label={done:'Completada',cur:'En curso',pend:lock?'Espera la fase anterior':'Pendiente'}[status],cls={done:'sage',cur:'sky',pend:''}[status];
   const who=[...new Set(ts.map(t=>t.who).filter(Boolean))];
   return `<li class="phase ${status}"><span class="num">${i+1}</span><div class="ph-b"><div class="row between"><h3>${esc(ph.name)}</h3><span class="pill ${cls}">${lock?ic('lock','xs'):''}${label}</span></div><div class="bar"><b style="width:${v}%"></b></div><p class="sm muted">${ts.length?`${dn} de ${ts.length} tareas hechas`:'Sin tareas todavía'}${ph.desc?` · ${esc(ph.desc)}`:''}${who.length?` <span class="stack">${who.map(w=>av(w,20)).join('')}</span>`:''}</p></div></li>`;}).join('')}</ol>
  <div><button class="btn sm" data-act="phase-new">${ic('plus')}Nueva fase</button></div></div>`;
}

function viewArchivos(p){
  const fs=FILES[p.id]||[],ups=state.uploads.filter(u=>u.p===p.id),folders=FOLDERS[p.id]||[];
  if(state.folder){const f=folders.find(x=>x.id===state.folder);if(f){
    const inF=fs.filter(x=>x.f===f.id),pics=inF.filter(x=>isImg(x.name)),rest=inF.filter(x=>!isImg(x.name));
    const body=(f.img&&pics.length?`<div class="gallery">${pics.map(x=>`<figure><img class="px" ${imgAttr(x.path)} alt="${esc(x.name)}" data-act="download" data-path="${esc(x.path)}" data-name="${esc(x.name)}" style="cursor:pointer"><figcaption>${esc(x.name)}</figcaption><button class="icon-btn sm file-del" data-act="file-del" data-id="${x.id}" aria-label="Borrar ${esc(x.name)}">${ic('x','xs')}</button></figure>`).join('')}</div>`:'')+((!f.img||rest.length||!pics.length)?`<section class="card">${fileRows(f.img?rest:inF)}</section>`:'');
    return `<div class="page wide"><div class="page-h"><div><nav class="crumbs" aria-label="Ruta"><button data-act="folder" data-id="">Archivos</button><span>/</span><b>${esc(f.name)}</b></nav><p class="muted sm">${inF.length} archivos</p></div><button class="btn fill sm" data-act="pick">${ic('up')}Subir aquí</button></div>${body}</div>`;}}
  return `<div class="page wide"><div class="page-h"><div><h2>Archivos</h2><p class="muted sm">Se guardan en Supabase y solo los ven los socios.</p></div><div class="row gap"><button class="btn sm" data-act="folder-new">${ic('plus')}Carpeta</button><button class="btn fill sm" data-act="pick">${ic('up')}Subir</button></div></div>
  <div class="folders">${folders.map(f=>`<button class="folder" data-act="folder" data-id="${f.id}">${folderSvg(f.c)}<b>${esc(f.name)}</b><span class="sm muted">${fs.filter(x=>x.f===f.id).length} archivos</span></button>`).join('')}</div>
  ${ups.length?`<section class="card"><div class="card-h"><h2 class="eyebrow">Subiendo</h2></div>${ups.map(u=>`<div class="up" id="up-${u.uid}"><div class="row between"><span>${esc(u.name)} <span class="muted sm">${u.size}</span></span><span class="pxf sm up-pct">subiendo…</span></div><div class="bar"><b style="width:${u.pct}%"></b></div></div>`).join('')}</section>`:''}
  <section class="card"><div class="card-h"><h2 class="eyebrow">Recientes</h2></div>${fileRows(fs)}</section>
  <div class="files-f"><label class="dropzone" for="file-in">${ic('up')}<b>Arrastra archivos aquí o pulsa para subir</b><span class="sm muted">Hasta 50 MB por archivo</span></label>
  <section class="card"><div class="card-h"><h2 class="eyebrow">Espacio</h2></div>${(()=>{const used=Object.values(FILES).flat().reduce((a,x)=>a+(x.bytes||0),0);return `<div class="mrow"><div class="row between sm"><span>Todos los proyectos</span><span class="pxf muted">${fmtSize(used)} / 1 GB</span></div><div class="bar"><b style="width:${Math.min(100,used/1e9*100).toFixed(1)}%"></b></div></div><p class="sm muted">Plan gratis de Supabase: 1 GB en total y 50 MB por archivo.</p>`;})()}</section></div></div>`;
}

const safeUrl=u=>{try{const x=new URL(String(u||''));return /^https?:$/.test(x.protocol)?x.href:'';}catch(e){return '';}};
const hostOf=u=>{try{return new URL(u).host;}catch(e){return '';}};
function viewPanel(p){
  const ps=p.panels||[],pe=state.panelEdit,editing=pe&&pe.pid===p.id?pe.i:null;
  const form=(i)=>{const x=i>=0?ps[i]:{name:'',url:''};return `<form class="card iform" data-form="panel" data-id="${p.id}" data-i="${i}"><h3>${i>=0?'Editar panel':'Añadir un panel'}</h3><label class="lbl">Nombre<input id="pa-n" value="${esc(x.name)}" required maxlength="60" placeholder="Ej.: Supabase, Firebase, Admin de la app"></label><label class="lbl">Enlace<input id="pa-u" type="url" value="${esc(x.url)}" required maxlength="500" placeholder="https://…"></label><div class="row gap"><button class="btn fill sm" type="submit">Guardar</button><button class="btn sm" type="button" data-act="panel-cancel">Cancelar</button>${i>=0?`<button class="btn sm danger" type="button" data-act="panel-del" data-id="${p.id}" data-i="${i}">Quitar</button>`:''}</div></form>`;};
  return `<div class="page"><div class="page-h"><div><h2>Panel de administrador</h2><p class="muted sm">Accesos directos a los paneles donde se administra ${esc(p.name)}. Se abren en una pestaña nueva; cada quien entra con su propia cuenta.</p></div>
  ${editing===null?`<button class="btn fill sm" data-act="panel-new">${ic('plus')}Añadir panel</button>`:''}</div>
  ${editing===-1?form(-1):''}
  ${ps.length?`<div class="panels">${ps.map((x,i)=>editing===i?form(i):`<article class="card panel-c"><div class="panel-i">${ic('sliders')}</div><div class="panel-b"><h3>${esc(x.name)}</h3><p class="sm muted">${esc(hostOf(x.url))}</p></div><div class="row gap"><button class="icon-btn sm" data-act="panel-edit" data-i="${i}" aria-label="Editar ${esc(x.name)}">${ic('edit')}</button><a class="btn fill sm" href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener noreferrer">Abrir panel</a></div></article>`).join('')}</div>`
   :editing===-1?'':empty('Este proyecto aún no tiene panel. Añade el enlace a su panel de administración.')}</div>`;
}
function viewNotas(p){
  const ns=NOTES[p.id]||[];const i=Math.max(0,Math.min(state.note,ns.length-1));const n=ns[i];
  return `<div class="page wide notes"><aside class="nlist"><div class="row between"><h2 class="eyebrow">Notas</h2><button class="icon-btn sm" data-act="note-new" aria-label="Nueva nota">${ic('plus')}</button></div>${ns.map((x,j)=>`<button class="nitem ${j===i?'on':''}" data-act="note" data-i="${j}"><b>${esc(x.t)}</b><span class="sm muted">${esc(usr(x.by).name)} · ${x.ago}</span></button>`).join('')}</aside>
  ${n?`<article class="card editor"><input class="ntitle" id="ntitle" value="${esc(n.t)}" aria-label="Título de la nota"><div class="row between"><p class="sm muted" id="nmeta">Última edición: ${esc(usr(n.by).name)} · ${n.ago}</p><button class="btn sm note-del" data-act="note-del" data-id="${n.id}">${ic('x','xs')}Borrar nota</button></div><div class="nbody" id="nbody" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Contenido de la nota">${clean(n.body)}</div><footer class="nhist"><span class="eyebrow">Historial</span>${(n.hist||[]).map(h=>`<span class="sm muted">${esc(h)}</span>`).join('')}</footer></article>`:empty('Sin notas todavía.')}</div>`;
}

function viewAjustes(){
  const me=usr(state.me);
  return `<div class="page"><div class="page-h"><div><h2>Ajustes</h2><p class="muted sm">Perfil, avisos y apariencia</p></div></div>
  <section class="card"><div class="card-h"><h2>Perfil</h2></div><div class="prof">${av(state.me,64,true)}<div><b class="lg">${esc(me.name)}</b><p class="sm muted">${esc(SESSION&&SESSION.user.email||'')}</p></div></div>
   <form class="field iform" data-form="note"><span class="lbl">En qué estás</span><div class="row gap"><input id="me-note" value="${esc(me.note)}" maxlength="80" placeholder="Ej.: Modelando el personaje" aria-label="En qué estás"><button class="btn sm" type="submit">Guardar</button></div></form>
   <div class="field"><span class="lbl">Estado</span><div class="seg-ctl">${Object.entries(ST_LABEL).map(([k,l])=>`<button class="${me.manual===k?'on':''}" data-act="setstatus" data-k="${k}">${l}</button>`).join('')}</div></div></section>
  <section class="card"><div class="card-h"><h2>Cuenta</h2></div><form class="iform" data-form="pass"><span class="lbl">Cambiar contraseña</span><input id="pw1" type="password" autocomplete="new-password" minlength="8" placeholder="Nueva contraseña (mínimo 8)" required aria-label="Nueva contraseña"><input id="pw2" type="password" autocomplete="new-password" minlength="8" placeholder="Repítela" required aria-label="Repite la contraseña"><div class="row gap"><button class="btn sm" type="submit">Cambiar contraseña</button><button class="btn sm" type="button" data-act="logout">Cerrar sesión</button></div></form></section>
  <section class="card"><div class="card-h"><h2>Notificaciones</h2></div>${!('Notification' in window)?'<p class="sm muted">Este navegador no admite avisos. En iPhone, instala primero GB Team en la pantalla de inicio y ábrela desde ahí.</p>':Notification.permission==='granted'?'<p class="sm muted">✓ Avisos activados en este dispositivo.</p>':Notification.permission==='denied'?'<p class="sm muted">Los avisos están bloqueados para esta web. Actívalos en los ajustes del navegador (icono del candado junto a la dirección).</p>':`<button class="btn fill sm" data-act="notif-perm">${ic('bell')}Activar avisos en este dispositivo</button>`}
  <ul class="toggles">${NOTIF_SETTINGS.map((n,i)=>`<li><div><b>${n.t}</b><span class="sm muted">${n.d}</span></div><button class="tog" role="switch" aria-checked="${n.on}" data-act="notif" data-i="${i}" aria-label="${n.t}"></button></li>`).join('')}</ul><div class="push-box">${!pushSupported()?'<p class="sm muted">Este navegador no admite avisos con la app cerrada. En iPhone, instala GB Team en la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrela desde ahí.</p>':state.pushOn?`<p class="sm">✓ Te llegan avisos aunque GB Team esté cerrada: menciones, mensajes, tareas asignadas, tareas libres e ideas (según lo que marques arriba).</p><button class="btn sm" data-act="push-off">Desactivar en este dispositivo</button>`:`<p class="sm muted">Activa los avisos con la app cerrada para enterarte de menciones, tareas e ideas aunque no tengas GB Team abierta.</p><button class="btn fill sm" data-act="push-on">${ic('bell')}Recibir avisos con la app cerrada</button>`}</div><p class="sm muted">Los avisos de "tarea por vencer" y "reunión próxima" llegan solo con GB Team abierta (aunque sea en segundo plano).</p></section>
  <section class="card"><div class="card-h"><h2>Conecta tu Claude</h2></div><p class="sm muted" style="margin-bottom:12px">Con una clave personal, tu Claude puede leer GB Team y subir el informe de cada sesión de trabajo a tu nombre: marca tareas como hechas, crea las nuevas, añade ideas, decisiones y fechas, y deja el resumen en <b>Sesiones</b>.</p>${tokensHtml()}</section>
  <section class="card"><div class="card-h"><h2>Efectos de cristal</h2></div><div class="seg-ctl">${[['full','Cristal completo'],['lite','Ligero']].map(([k,l])=>`<button class="${(document.documentElement.dataset.fx||'full')===k?'on':''}" data-act="setfx" data-k="${k}">${l}</button>`).join('')}</div><p class="sm muted" style="margin-top:10px">El modo ligero quita el desenfoque y todas las animaciones: útil en equipos lentos o para ahorrar batería. Se activa solo si el equipo va justo.</p></section>
  <section class="card install">${catSvg('boil')}<div><h2>Instala GB Team</h2>${installHtml()}</div></section></div>`;
}

const NEED=()=>Math.max(1,Math.min(3,Math.floor(Object.values(U).filter(u=>!u.pending).length/2)+1));
function viewProyectos(){
  return `<div class="page"><div class="page-h"><div><h2>Proyectos</h2><p class="muted sm">${PROJECTS.length} activos · ${PENDING.length} pendientes · ${ARCHIVED.length} archivado</p></div><button class="btn fill sm" data-act="proj-new">${ic('plus')}Nuevo proyecto</button></div>
  <div class="plist">${PROJECTS.map(p=>{const pc=projPct(p),ci=curPhase(p);return `<a class="pcard card" href="#${p.id}-resumen"><img src="${projSpec(p)}" alt=""><div class="pc-b"><b>${esc(p.name)}</b><span class="sm muted">Fase ${ci+1} de ${p.phases.length} · ${esc(p.phases[ci].name)}</span>${seg(p)}</div><span class="pxf">${pc}%</span></a>`;}).join('')}</div>
  <h3 class="eyebrow sp">Pendientes</h3><div class="plist">${PENDING.map(x=>`<a class="pcard card" href="#pendiente-${x.id}"><img src="${specSrc(kindOf(x.id),0)}" alt=""><div class="pc-b"><b>${esc(x.name)}</b><span class="sm muted">Aprobado · sin escanear</span></div></a>`).join('')||empty('No hay proyectos pendientes.')}</div>
  <h3 class="eyebrow sp">Archivados</h3><div class="plist">${ARCHIVED.map(x=>`<a class="pcard card" href="#archivo-${x.id}"><img src="${specSrc(kindOf(x.id),100)}" alt=""><div class="pc-b"><b>${esc(x.name)}</b><span class="sm muted">Terminado el ${x.end} · solo lectura</span></div></a>`).join('')}</div></div>`;
}
function viewMas(){
  const items=[['#inicio','Inicio','home'],['#calendario','Calendario','cal'],['#pizarron','Pizarrón','edit'],['#asistente','Asistente Claude','spark'],['#proyectos','Proyectos','folder'],['#ajustes','Ajustes','sliders']];
  return `<div class="page"><div class="page-h"><h2>Más</h2></div><div class="mas-list">${items.map(([h,l,i])=>`<a href="${h}">${ic(i)}<span>${l}</span></a>`).join('')}</div></div>`;
}
function viewPend(id){
  const x=PENDING.find(p=>p.id===id);if(!x)return empty('Este proyecto ya no está en pendientes.');
  return `<div class="page"><section class="card hero-p"><div class="hp-spec"><span class="spec-box brk"><span class="coord">object (?) · sin datos</span><img src="${specSrc(kindOf(x.id),0)}" alt=""></span><span class="stage">Sin escanear</span></div>
  <div class="hp-b"><p class="eyebrow">Proyecto pendiente</p><h2 class="hp-t">${esc(x.name)}</h2><p class="muted">${esc(x.desc||'Idea aprobada por la asociación.')}</p><p class="sm muted">Elige una plantilla: crea las fases, un chat y carpetas vacías de una vez.</p></div></section>
  <h3 class="eyebrow sp">Plantilla</h3><div class="tpls">${Object.entries(TPL).map(([k,t])=>`<button class="tpl card ${state.tpl===k?'on':''}" data-act="tpl" data-k="${k}" aria-pressed="${state.tpl===k}"><b>${t.name}</b><ol>${t.phases.map(f=>`<li>${f}</li>`).join('')}</ol></button>`).join('')}</div>
  <div class="row gap wrap"><button class="btn fill" data-act="activate" data-id="${x.id}">Empezar proyecto</button><button class="btn" data-act="proj-edit" data-id="${x.id}">${ic('edit')}Editar</button><span class="sm muted">Pasará a Proyectos activos y empezará a escanearse.</span></div></div>`;
}
function viewArch(id){
  const x=ARCHIVED.find(a=>a.id===id);if(!x)return empty('No encontrado.');
  return `<div class="page"><section class="card hero-p"><div class="hp-spec"><span class="spec-box brk"><span class="coord">${x.id}.obj · archivado</span><img src="${specSrc(kindOf(x.id),100)}" alt=""></span><span class="stage">Lanzado</span></div>
  <div class="hp-b"><p class="eyebrow">Archivado</p><h2 class="hp-t">${esc(x.name)}</h2><p class="muted">${esc(x.desc)}</p><div class="hp-meta"><span class="stack">${x.owners.map(o=>av(o,26)).join('')}</span><span class="sm muted">Terminado el ${x.end}</span></div><button class="btn sm hp-edit" data-act="proj-unarchive" data-id="${x.id}">Reactivar proyecto</button></div></section></div>`;
}
