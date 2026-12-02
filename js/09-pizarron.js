/* ===================== v0.7: pizarrón compartido ===================== */
const PZ=(()=>{
const W=1600,H=1000,PAPER='#ffffff',BOARD='main';
const COLORS=['#111111','#e53935','#fb8c00','#fdd835','#43a047','#1e88e5','#8e24aa','#6d4c41','#ec407a','#00acc1','#9e9e9e'];
const TOOLS=['pen','marker','eraser','line','rect','ellipse','text'];
const SHAPES=new Set(['line','rect','ellipse']);
const TOOL_UI=[['pen','Lápiz (P)','<path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4z"/><path d="M14 7l3 3"/>'],['marker','Marcador (M)','<path d="M9 15l-4 4h5l2-2"/><path d="M9 15l8-8 3 3-8 8z"/><path d="M15 9l3 3"/>'],['eraser','Borrador (E)','<path d="M8 20h12"/><path d="M4.5 14.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 18H8z"/><path d="M9 10l5 5"/>'],['line','Línea (L)','<path d="M5 19L19 5"/>'],['rect','Rectángulo (R)','<rect x="4" y="6" width="16" height="12" rx="1.5"/>'],['ellipse','Círculo (C)','<ellipse cx="12" cy="12" rx="8" ry="6.5"/>'],['text','Texto (T)','<path d="M5 6h14M12 6v13M9 19h6"/>']];
const svg=b=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
let mounted=false,el={},bctx,octx,ro=null,ch=null,loaded=false;
let tool='pen',color='#111111',size=4,scale=1,cssScale=1,showAuthors=false,cur=null,sentLen=0,emitTimer=0,lastPresence=0,raf=0,armed=0;
const dbStrokes=new Map(),pending=new Map(),live=new Map(),cursorEls=new Map();let all=[],drawnOrder=[],peers=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const newId=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const safeColor=c=>typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c)?c:null;
const textPx=s=>16+s*2;
const nameOf=id=>id?usr(id).name:'Alguien';
const colorOf=id=>{let h=0;for(const ch of String(id||''))h=(h*31+ch.charCodeAt(0))>>>0;return ['#e53935','#fb8c00','#43a047','#1e88e5','#8e24aa','#ec407a','#00acc1','#6d4c41'][h%8];};
function banner(m){if(!el.banner)return;el.banner.textContent=m||'';el.banner.hidden=!m;}
function clean(raw,id){
  if(!raw||typeof raw!=='object')return null;const t=TOOLS.includes(raw.tool)?raw.tool:null,c=safeColor(raw.c);
  if(!t||!c||!Array.isArray(raw.p))return null;const p=[];
  for(let i=0;i<raw.p.length&&i<12000;i++){const n=raw.p[i];if(typeof n!=='number'||!isFinite(n))return null;p.push(clamp(Math.round(n),-50,1700));}
  if(p.length<2||p.length%2)return null;
  return {id,tool:t,c,s:clamp(Number(raw.s)||4,1,40),p,t:Number(raw.t)||0,by:typeof raw.by==='string'?raw.by:null,txt:t==='text'?String(raw.txt||'').slice(0,600):undefined};
}
/* ---------- dibujo ---------- */
function drawStroke(ctx,st){
  const p=st.p;if(!p||p.length<2)return;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  const col=st.tool==='eraser'?PAPER:st.c;ctx.strokeStyle=col;ctx.fillStyle=col;let w=st.s;
  if(st.tool==='marker'){w=st.s*2.4;ctx.globalAlpha=.38;ctx.lineCap='square';}
  if(st.tool==='eraser')w=st.s*3;ctx.lineWidth=w;
  if(st.tool==='text'){const fs=textPx(st.s);ctx.font=`700 ${fs}px Kalam, "Comic Sans MS", cursive`;ctx.textBaseline='top';String(st.txt||'').split('\n').forEach((l,i)=>ctx.fillText(l,p[0],p[1]+i*fs*1.2));}
  else if(SHAPES.has(st.tool)){if(p.length>=4){const [x0,y0,x1,y1]=p;ctx.beginPath();if(st.tool==='line'){ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);}else if(st.tool==='rect')ctx.rect(Math.min(x0,x1),Math.min(y0,y1),Math.abs(x1-x0),Math.abs(y1-y0));else ctx.ellipse((x0+x1)/2,(y0+y1)/2,Math.abs(x1-x0)/2,Math.abs(y1-y0)/2,0,0,Math.PI*2);ctx.stroke();}}
  else if(p.length===2){ctx.beginPath();ctx.arc(p[0],p[1],w/2,0,Math.PI*2);ctx.fill();}
  else{ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length-2;i+=2){const mx=(p[i]+p[i+2])/2,my=(p[i+1]+p[i+3])/2;ctx.quadraticCurveTo(p[i],p[i+1],mx,my);}ctx.lineTo(p[p.length-2],p[p.length-1]);ctx.stroke();}
  ctx.restore();
}
function fullRedraw(){if(!mounted)return;bctx.setTransform(1,0,0,1,0,0);bctx.clearRect(0,0,el.base.width,el.base.height);bctx.setTransform(scale,0,0,scale,0,0);for(const st of all)drawStroke(bctx,st);drawnOrder=all.map(s=>s.id);}
function rebuild(){
  for(const id of pending.keys())if(dbStrokes.has(id))pending.delete(id);
  all=[...dbStrokes.values(),...pending.values()].sort((a,b)=>a.t-b.t||(a.id<b.id?-1:a.id>b.id?1:0));
  const ids=new Set(all.map(s=>s.id));for(const [k,L] of live)if(ids.has(L.id))live.delete(k);
  if(!mounted)return;
  let prefix=drawnOrder.length<=all.length;for(let i=0;prefix&&i<drawnOrder.length;i++)if(drawnOrder[i]!==all[i].id)prefix=false;
  if(prefix){bctx.setTransform(scale,0,0,scale,0,0);for(let i=drawnOrder.length;i<all.length;i++)drawStroke(bctx,all[i]);drawnOrder=all.map(s=>s.id);}else fullRedraw();
  renderPeople();dirty();
}
function dirty(){if(!raf)raf=requestAnimationFrame(renderOverlay);}
function tag(ctx,x,y,label,col){ctx.save();ctx.font='600 13px Inter, system-ui, sans-serif';const w=ctx.measureText(label).width+12;ctx.fillStyle=col;ctx.globalAlpha=.92;ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y-22,w,19,5):ctx.rect(x,y-22,w,19);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.fillText(label,x+6,y-12.5);ctx.restore();}
function renderOverlay(){
  raf=0;if(!mounted)return;octx.setTransform(1,0,0,1,0,0);octx.clearRect(0,0,el.over.width,el.over.height);octx.setTransform(scale,0,0,scale,0,0);
  const now=Date.now();for(const [k,L] of live){if(now-L.seen>8000){live.delete(k);continue;}drawStroke(octx,L);}
  if(cur)drawStroke(octx,cur);
  if(showAuthors){const seen=[];for(const st of all){if(st.tool==='eraser')continue;const x=st.p[0],y=st.p[1];if(seen.some(q=>Math.abs(q[0]-x)<60&&Math.abs(q[1]-y)<22&&q[2]===st.by))continue;seen.push([x,y,st.by]);tag(octx,x,y,nameOf(st.by),st.c==='#fdd835'?'#8a7400':st.c);}}
  for(const L of live.values()){const n=L.p.length;if(n<2)continue;tag(octx,L.p[n-2]+8,L.p[n-1],nameOf(L.by)+' ✎',colorOf(L.by));}
  if(live.size)setTimeout(dirty,1000);
}
function fit(){
  if(!mounted)return;const r=el.stage.getBoundingClientRect();
  const bw=Math.max(200,Math.min(r.width,r.height*W/H)),bh=bw*H/W;
  el.board.style.width=bw+'px';el.board.style.height=bh+'px';
  const dpr=Math.min(2,window.devicePixelRatio||1);for(const c of [el.base,el.over]){c.width=Math.round(bw*dpr);c.height=Math.round(bh*dpr);}
  scale=(bw*dpr)/W;cssScale=bw/W;fullRedraw();dirty();renderCursors();
}
/* ---------- tiempo real ---------- */
function scheduleEmit(){if(!emitTimer)emitTimer=setTimeout(flushEmit,70);}
function send(payload){if(ch)ch.send({type:'broadcast',event:'draw',payload}).catch(()=>{});}
function flushEmit(){
  clearTimeout(emitTimer);emitTimer=0;if(!ch||!cur||cur.tool==='text')return;
  const hdr={id:cur.id,tool:cur.tool,c:cur.c,s:cur.s,by:state.me};
  if(SHAPES.has(cur.tool)){send({...hdr,from:0,shape:1,p:cur.p.slice()});return;}
  while(sentLen<cur.p.length){const chunk=cur.p.slice(sentLen,sentLen+400);send({...hdr,from:sentLen,p:chunk});sentLen+=chunk.length;}
}
function sendPresence(x,y){if(!ch)return;const now=Date.now();if(x!==null&&now-lastPresence<60)return;lastPresence=now;ch.track({by:state.me,cur:x===null?null:[x,y]}).catch(()=>{});}
function onDraw({payload:d}){
  if(!d||typeof d!=='object'||typeof d.id!=='string'||d.id.length>64||false)return;
  if(d.done){return;}
  if(all.some(s=>s.id===d.id))return;
  const key=(d.by||'?')+':'+d.id,st=clean({tool:d.tool,c:d.c,s:d.s,p:Array.isArray(d.p)&&d.p.length?d.p:[0,0],txt:d.txt},d.id);if(!st)return;
  let L=live.get(key);if(!L){L={...st,p:[],by:typeof d.by==='string'?d.by:null};live.set(key,L);}
  if(d.shape)L.p=st.p;else{const from=Number(d.from)||0;if(from<L.p.length)L.p.length=from;L.p.push(...st.p);}
  L.seen=Date.now();dirty();
}
function syncPeers(){
  if(!ch)return;const st=ch.presenceState();peers=[];
  Object.entries(st).forEach(([key,arr])=>(arr||[]).forEach(m=>peers.push({key,by:m.by,cur:m.cur,me:key===ch._pzKey})));
  renderCursors();renderPeople();
}
function renderCursors(){
  if(!mounted)return;const keep=new Set();
  for(const p of peers){
    if(p.me||!Array.isArray(p.cur)||typeof p.cur[0]!=='number'||typeof p.cur[1]!=='number')continue;keep.add(p.key);
    let c=cursorEls.get(p.key);
    if(!c){c=document.createElement('div');c.className='pz-cursor';c.innerHTML='<svg viewBox="0 0 18 18"><path d="M2 2l5 14 2.2-5.8L15 8z" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg><span></span>';el.cursors.appendChild(c);cursorEls.set(p.key,c);}
    const col=colorOf(p.by);c.querySelector('path').setAttribute('fill',col);const sp=c.querySelector('span');sp.style.background=col;sp.textContent=nameOf(p.by);
    c.style.transform=`translate(${clamp(p.cur[0],0,W)*cssScale-2}px, ${clamp(p.cur[1],0,H)*cssScale-2}px)`;
  }
  for(const [k,c] of cursorEls)if(!keep.has(k)){c.remove();cursorEls.delete(k);}
}
function renderPeople(){
  if(!mounted)return;const byPerson=new Map();for(const p of peers){if(p.by&&(!byPerson.has(p.by)||p.me))byPerson.set(p.by,p);}
  if(!byPerson.has(state.me))byPerson.set(state.me,{by:state.me,me:true});
  const list=[...byPerson.values()];
  el.faces.innerHTML=list.slice(0,5).map(p=>av(p.by,26)).join('');
  el.online.innerHTML=list.map(p=>`<li><span class="pz-cdot" style="background:${colorOf(p.by)}"></span><span class="pz-nm">${esc(nameOf(p.by))}${p.by===state.me?' (tú)':''}</span></li>`).join('');
  const counts=new Map();for(const s of all)counts.set(s.by||'',(counts.get(s.by||'')||0)+1);
  el.counts.innerHTML=counts.size?[...counts.entries()].sort((a,b)=>b[1]-a[1]).map(([id,n])=>`<li><span class="pz-nm">${esc(id?nameOf(id):'Sin nombre')}${id===state.me?' (tú)':''}</span><span class="pz-ct">${n} ${n===1?'trazo':'trazos'}</span></li>`).join(''):'<li class="pz-empty">Todavía nadie. Elige una herramienta y empieza.</li>';
  const n=list.length;el.statusText.textContent=!ch?'Conectando…':n<=1?'En vivo · solo tú':`En vivo · ${n} personas`;el.status.className='pz-pill'+(ch?' live':'');
}
/* ---------- guardar ---------- */
async function commit(st){
  const rec={by:state.me,t:st.t||Date.now(),tool:st.tool,c:st.c,s:st.s,p:st.p.slice()};if(st.tool==='text')rec.txt=st.txt;
  pending.set(st.id,{...rec,id:st.id});rebuild();
  if(st.tool==='text')send({id:st.id,tool:'text',c:st.c,s:st.s,from:0,shape:1,p:st.p,txt:st.txt,by:state.me});
  const {error}=await sb.from('board_strokes').insert({id:st.id,board:BOARD,data:rec});
  if(error){pending.delete(st.id);rebuild();toast(/relation|does not exist|schema cache/i.test(error.message)?'Falta aplicar el SQL 8 del pizarrón en Supabase':'No se pudo guardar ese trazo: '+error.message);}
  else if(!dbStrokes.has(st.id)){const s=clean(rec,st.id);if(s){dbStrokes.set(st.id,s);rebuild();}}
}
async function undo(){
  for(let i=all.length-1;i>=0;i--){const s=all[i];if(s.by===state.me){pending.delete(s.id);dbStrokes.delete(s.id);rebuild();const {error}=await sb.from('board_strokes').delete().eq('id',s.id);if(error)toast('No se pudo deshacer: '+error.message);return;}}
  toast('No tienes trazos para deshacer.');
}
async function clearAll(b){
  if(!armed){b.classList.add('armed');b.querySelector('span').textContent='¿Seguro?';armed=setTimeout(()=>{armed=0;b.classList.remove('armed');b.querySelector('span').textContent='Limpiar';},4000);toast('Pulsa Limpiar otra vez para borrar todo el pizarrón para todos.');return;}
  clearTimeout(armed);armed=0;b.classList.remove('armed');b.querySelector('span').textContent='Limpiar';
  const {error}=await sb.from('board_strokes').delete().eq('board',BOARD);
  if(error){toast('No se pudo limpiar: '+error.message);return;}dbStrokes.clear();pending.clear();rebuild();toast('Pizarrón limpio.');logAct('limpió el pizarrón','');
}
async function download(){
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle=PAPER;x.fillRect(0,0,W,H);for(const s of all)drawStroke(x,s);
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`pizarron-gb-team-${TODAY}.png`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}
function onDb(p){
  if(p.eventType==='INSERT'&&p.new&&p.new.board===BOARD){const s=clean(p.new.data,p.new.id);if(s){if(!s.by)s.by=p.new.who;dbStrokes.set(s.id,s);rebuild();}}
  else if(p.eventType==='DELETE'&&p.old&&p.old.id){if(dbStrokes.delete(p.old.id))rebuild();}
}
async function load(){
  const {data,error}=await sb.from('board_strokes').select('id,who,data').eq('board',BOARD).order('created_at').limit(5000);
  if(error){banner(/relation|does not exist|schema cache/i.test(error.message)?'Falta aplicar el SQL 8 del pizarrón en Supabase. Mientras tanto, lo que dibujes no se guarda.':'No se pudieron cargar los dibujos guardados.');return;}
  dbStrokes.clear();for(const r of data){const s=clean(r.data,r.id);if(s){if(!s.by)s.by=r.who;dbStrokes.set(r.id,s);}}loaded=true;banner('');rebuild();
}
/* ---------- entrada ---------- */
function pt(e){const r=el.board.getBoundingClientRect();return [Math.round(((e.clientX-r.left)/r.width)*W),Math.round(((e.clientY-r.top)/r.height)*H)];}
function onDown(e){
  if(e.button!==0&&e.pointerType==='mouse')return;if($('#pz-textbox'))return;const [x,y]=pt(e);
  if(tool==='text'){e.preventDefault();openText(x,y);return;}
  el.board.setPointerCapture(e.pointerId);cur={id:newId(),tool,c:color,s:size,p:SHAPES.has(tool)?[x,y,x,y]:[x,y],t:Date.now(),by:state.me};sentLen=0;scheduleEmit();dirty();
}
function onMove(e){
  const [x,y]=pt(e);sendPresence(x,y);if(!cur)return;
  if(SHAPES.has(cur.tool)){cur.p[2]=x;cur.p[3]=y;}
  else{const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];for(const ev of evs.length?evs:[e]){const [a,b]=pt(ev),n=cur.p.length;if(Math.hypot(a-cur.p[n-2],b-cur.p[n-1])>=2)cur.p.push(a,b);}
    if(cur.p.length>3000){const lx=cur.p[cur.p.length-2],ly=cur.p[cur.p.length-1],st=cur;flushEmit();commit(st);cur={id:newId(),tool:st.tool,c:st.c,s:st.s,p:[lx,ly],t:Date.now(),by:state.me};sentLen=0;}}
  scheduleEmit();dirty();
}
function endStroke(){if(!cur)return;const st=cur;flushEmit();cur=null;if(SHAPES.has(st.tool)&&Math.hypot(st.p[2]-st.p[0],st.p[3]-st.p[1])<3){dirty();return;}commit(st);}
function openText(x,y){
  const ta=document.createElement('textarea');ta.id='pz-textbox';ta.className='pz-textbox';ta.rows=1;
  ta.style.left=x*cssScale+'px';ta.style.top=y*cssScale+'px';ta.style.fontSize=textPx(size)*cssScale+'px';ta.style.color=color;ta.placeholder='Escribe y pulsa Enter';
  el.board.appendChild(ta);setTimeout(()=>ta.focus(),0);
  ta.addEventListener('input',()=>{ta.style.height='auto';ta.style.height=ta.scrollHeight+'px';ta.style.width=Math.max(120,ta.scrollWidth+8)+'px';});
  let done=false;const finish=keep=>{if(done)return;done=true;const txt=ta.value.replace(/\s+$/,'');ta.remove();if(keep&&txt)commit({id:newId(),tool:'text',c:color,s:size,p:[x,y],t:Date.now(),by:state.me,txt:txt.slice(0,600)});};
  ta.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();finish(true);}else if(e.key==='Escape')finish(false);});
  ta.addEventListener('blur',()=>finish(true));
}
function setTool(t){tool=t;el.root.querySelectorAll('.pz-tool').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)));el.board.classList.toggle('text',t==='text');updateDot();}
function setColor(c,isCustom){color=c;el.root.querySelectorAll('.pz-sw[data-c]').forEach(b=>b.setAttribute('aria-pressed',String(!isCustom&&b.dataset.c===c)));el.custom.style.boxShadow=isCustom?'0 0 0 2px var(--text)':'';if(tool==='eraser')setTool('pen');updateDot();}
function updateDot(){const d=el.dot;const px=clamp(size*(tool==='marker'?1.4:1)*.6+2,3,26);d.style.width=d.style.height=px+'px';d.style.background=tool==='eraser'?'var(--muted)':color;}
function onKey(e){
  if(!mounted||R.view!=='pizarron')return;const t=e.target;if(t&&(t.tagName==='TEXTAREA'||t.tagName==='INPUT'||t.isContentEditable))return;if(!$('#overlay').hidden)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return;}
  const map={p:'pen',m:'marker',e:'eraser',l:'line',r:'rect',c:'ellipse',t:'text'};if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&map[e.key.toLowerCase()])setTool(map[e.key.toLowerCase()]);
}
document.addEventListener('keydown',onKey);
/* ---------- montar / desmontar ---------- */
function html(){
  return `<div class="pz" id="pz-root">
  <header class="pz-head"><div><h2>Pizarrón</h2><p class="muted sm">Todos dibujan, todos lo ven en vivo</p></div><div class="pz-sp"></div><div class="stack" id="pz-faces"></div><span class="pz-pill" id="pz-status"><span class="pz-dot"></span><span id="pz-status-t">Conectando…</span></span><button class="btn sm" id="pz-people-btn" type="button" aria-expanded="false">Personas</button></header>
  <aside class="pz-rail" aria-label="Herramientas del pizarrón">
    <div class="pz-group"><div class="pz-gl">Herramienta</div><div class="pz-tools">${TOOL_UI.map(([k,l,s])=>`<button class="pz-tool" type="button" data-tool="${k}" title="${l}" aria-label="${l}" aria-pressed="${k==='pen'}">${svg(s)}</button>`).join('')}</div></div>
    <div class="pz-group"><div class="pz-gl">Color</div><div class="pz-swatches">${COLORS.map(c=>`<button class="pz-sw" type="button" data-c="${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${c===color}"></button>`).join('')}<label class="pz-sw pz-custom" title="Otro color"><input type="color" id="pz-custom" value="#1d7a5a" aria-label="Elegir otro color"></label></div></div>
    <div class="pz-group"><div class="pz-gl">Grosor</div><div class="pz-size"><span class="pz-sizedot"><i id="pz-dot"></i></span><input id="pz-size" type="range" min="1" max="40" value="${size}" aria-label="Grosor"></div></div>
    <div class="pz-group"><div class="pz-gl">Acciones</div><div class="pz-actions">
      <button class="pz-act" id="pz-undo" type="button" title="Deshacer mi último trazo (Ctrl+Z)">${svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')}<span>Deshacer</span></button>
      <button class="pz-act" id="pz-authors" type="button" aria-pressed="${showAuthors}" title="Mostrar quién hizo cada trazo">${svg('<path d="M20 12l-8 8-8-8V4h8z"/><circle cx="8" cy="8" r="1.5"/>')}<span>Autores</span></button>
      <button class="pz-act" id="pz-download" type="button" title="Descargar como imagen">${svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>')}<span>Descargar</span></button>
      <button class="pz-act danger" id="pz-clear" type="button" title="Borrar todo el pizarrón">${svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>')}<span>Limpiar</span></button>
    </div></div>
  </aside>
  <main class="pz-stage" id="pz-stage"><div class="pz-board" id="pz-board"><canvas id="pz-base"></canvas><canvas id="pz-over"></canvas><div id="pz-cursors"></div><div class="pz-banner" id="pz-banner" hidden></div></div>
    <section class="pz-people" id="pz-people" hidden aria-label="Personas en el pizarrón"><h3>Conectados ahora</h3><ul id="pz-online"></ul><h3>Quién ha dibujado</h3><ul id="pz-counts"></ul></section></main>
  </div>`;
}
function mount(){
  if(mounted)return;mounted=true;const q=id=>document.getElementById(id);
  el={root:q('pz-root'),stage:q('pz-stage'),board:q('pz-board'),base:q('pz-base'),over:q('pz-over'),cursors:q('pz-cursors'),banner:q('pz-banner'),faces:q('pz-faces'),status:q('pz-status'),statusText:q('pz-status-t'),online:q('pz-online'),counts:q('pz-counts'),dot:q('pz-dot'),custom:el.custom};
  el.custom=el.root.querySelector('.pz-custom');bctx=el.base.getContext('2d');octx=el.over.getContext('2d');drawnOrder=[];
  el.root.querySelectorAll('.pz-tool').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
  el.root.querySelectorAll('.pz-sw[data-c]').forEach(b=>b.onclick=()=>setColor(b.dataset.c));
  q('pz-custom').addEventListener('input',e=>setColor(e.target.value,true));
  q('pz-size').addEventListener('input',e=>{size=Number(e.target.value);updateDot();});
  q('pz-undo').onclick=undo;q('pz-download').onclick=download;q('pz-clear').onclick=e=>clearAll(e.currentTarget);
  q('pz-authors').onclick=e=>{showAuthors=!showAuthors;e.currentTarget.setAttribute('aria-pressed',String(showAuthors));dirty();};
  q('pz-people-btn').onclick=e=>{const p=q('pz-people');p.hidden=!p.hidden;e.currentTarget.setAttribute('aria-expanded',String(!p.hidden));};
  el.board.addEventListener('pointerdown',onDown);el.board.addEventListener('pointermove',onMove);el.board.addEventListener('pointerup',endStroke);el.board.addEventListener('pointercancel',endStroke);el.board.addEventListener('pointerleave',()=>sendPresence(null));
  updateDot();setTool(tool);
  ro=new ResizeObserver(fit);ro.observe(el.stage);
  if(document.fonts&&document.fonts.load)document.fonts.load('700 20px Kalam').then(()=>{fullRedraw();dirty();}).catch(()=>{});
  rebuild();if(!loaded)banner('Cargando dibujos…');load();
  if(sb){const key=state.me+'-'+Math.random().toString(36).slice(2,6);ch=sb.channel('pizarron-'+BOARD,{config:{presence:{key},broadcast:{self:false}}});ch._pzKey=key;
    ch.on('broadcast',{event:'draw'},onDraw).on('presence',{event:'sync'},syncPeers)
      .subscribe(s=>{if(s==='SUBSCRIBED'){ch.track({by:state.me,cur:null}).catch(()=>{});renderPeople();}});}
}
function unmount(){
  if(!mounted)return;mounted=false;endStroke();if(ro){ro.disconnect();ro=null;}
  if(ch){sb.removeChannel(ch);ch=null;}peers=[];live.clear();cursorEls.clear();el={};
}
return {html,mount,unmount,onDb,get mounted(){return mounted;}};
})();
