/* ===================== datos (se cargan desde Supabase) ===================== */
let U={};
const ST_LABEL={online:'En línea',away:'Ausente',off:'Desconectado'};
let PROJECTS=[],PENDING=[],ARCHIVED=[],TASKS=[],IDEAS=[],EVENTS=[],ACTIVITY=[],NOTIF_LIST=[];
const MSG={general:[]};
let FOLDERS={},FILES={},NOTES={},DECISIONS={};
const PINS=[{t:'Reparto 40/30/30',d:'Acordado el 14 nov'},{t:'Paleta de GB Team',d:'Negro, cristal y plata'},{t:'Enlace del repo',d:'github.com/sebah0005/gb-team'}];
const TODAY=(()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;})();
const TOMORROW=(()=>{const d=new Date();d.setDate(d.getDate()+1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;})();
const NOBODY={name:'Antiguo socio',ini:'?',hex:'#55555c',status:'off',note:''};
const usr=id=>U[String(id)]||NOBODY;
const NOTIF_SETTINGS=[
 {t:'Te mencionan',d:'@tú o @todos',on:true},{t:'Mensajes nuevos',d:'Cualquier mensaje de otro socio',on:false},
 {t:'Te asignan una tarea',d:'Inmediata',on:true},{t:'Tarea por vencer',d:'La víspera y el mismo día',on:true},
 {t:'Ideas nuevas',d:'Cuando alguien propone una idea',on:true},{t:'Reunión próxima',d:'1 hora antes',on:true},
 {t:'Tareas libres',d:'Cuando aparece una tarea sin asignar',on:true}
];
const TPL={
 videojuego:{name:'Videojuego',phases:['Idea y diseño','Modelado','Animaciones','Programación y pruebas','Lanzamiento']},
 restaurante:{name:'Web para restaurante',phases:['Investigación','Propuesta','Diseño','Entrega']},
 campana:{name:'Campaña de publicidad',phases:['Investigación','Campaña','Medición']},
 blanco:{name:'En blanco',phases:['Inicio','Desarrollo','Cierre']}
};
const SHORTCUTS=['Organizar mi semana','Resumir este chat','Mejorar un prompt','Explicar un concepto'];
const ANSWERS={
 'Organizar mi semana':'Una propuesta para tu semana:\n• Lunes: cerrar la cotización de La Fonda (está vencida).\n• Martes y miércoles: terminar el personaje base.\n• Jueves: revisar el logo del juego con Máximo.\n• Viernes: preparar tus avances para la reunión del sábado.',
 'Resumir este chat':'Resumen del chat general de hoy: Máximo revisa los precios de las webs, Socio 4 busca restaurantes para la encuesta y Jesús ofrece contactar una panadería. Reunión confirmada mañana a las 4 p. m.',
 'Mejorar un prompt':'Pega tu prompt y te sugiero una versión más clara. Por ejemplo, en vez de "hazme un logo", prueba: "Describe 3 conceptos de logo para una asociación de jóvenes creativos, estilo minimalista con un detalle técnico, e incluye los colores sugeridos."',
 'Explicar un concepto':'Claro. Por ejemplo: una PWA es una página web que se instala como app desde el navegador. Tiene icono propio, se abre a pantalla completa y puede enviar notificaciones, sin pasar por una tienda.'
};
const DEFAULT_ANSWER='Buena pregunta. Te respondo en texto: divide el tema en 3 pasos pequeños, asigna cada uno a un socio y ponle fecha en Tareas. Recuerda que no creo documentos ni modifico nada de GB Team.';
const REPLIES=['¡Va! Lo reviso en un rato.','Anotado.','Perfecto, gracias por avisar.','Me parece bien 👍','Dale, lo vemos en la reunión.'];
const TABS=[['resumen','Resumen'],['chat','Chat'],['tareas','Tareas'],['fases','Fases'],['sesiones','Sesiones'],['archivos','Archivos'],['notas','Notas'],['panel','Panel']];
const TITLES={inicio:'Inicio',chat:'Chat general',ideas:'Ideas',tareas:'Tareas',calendario:'Calendario',asistente:'Asistente Claude',ajustes:'Ajustes',pizarron:'Pizarrón',proyectos:'Proyectos',mas:'Más',pendiente:'Proyecto pendiente',archivado:'Archivado'};
const STAGE_NAMES=['Boceto','Prototipo','Beta','Listo'];
const QUIPS=['miau.','sudo dame-comida','uso arch, btw','compilando ronroneos…','git commit -m "siesta"','404: croquetas no encontradas','rm -rf /pendientes ✓','ya casi, ya casi'];

const state={me:null,folder:null,tf:'todas',tp:'todas',ideaSort:'votos',ideaForm:false,ideaTab:'nuevos',ideaProj:'todos',adding:false,evForm:false,cy:new Date().getFullYear(),cm:new Date().getMonth(),note:0,uses:0,athinking:false,
 asist:[{bot:true,text:'Hola. De momento respondo con respuestas de ejemplo: todavía no estoy conectado a Claude de verdad.'}],
 unread:{},drafts:{},typing:null,pets:0,bellRead:false,tpl:'videojuego',qsel:0,qitems:[],uploads:[],staged:{}};
let R={view:'inicio'};

/* ===================== cálculos ===================== */
const proj=id=>PROJECTS.find(p=>p.id===id);
const pname=id=>(proj(id)||{name:id}).name;
const isToday=t=>!!(t.today||t.due==='hoy'||t.due==='vencida');
function phasePct(p,i){const ts=TASKS.filter(t=>t.p===p.id&&t.ph===i);if(!ts.length)return 0;return Math.round(ts.filter(t=>t.col==='done').length/ts.length*100);}
function projPct(p){if(!p.phases.length)return 0;return Math.round(p.phases.reduce((a,_,i)=>a+phasePct(p,i),0)/p.phases.length);}
function curPhase(p){const i=p.phases.findIndex((_,j)=>phasePct(p,j)<100);return i<0?p.phases.length-1:i;}
const stage=pct=>pct<15?0:pct<40?1:pct<75?2:3;
const chName=c=>({codigo:'código',musica:'música'}[c]||c);
const pad=n=>String(n).padStart(2,'0');
const hhmm=()=>{const d=new Date();return d.getHours()+':'+pad(d.getMinutes());};
const clock=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes());};
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fmtDay=s=>{const [y,m,d]=s.split('-');return `${+d} ${MES[+m-1].slice(0,3)}`;};
function fmtSize(b){if(b>=1e9)return (b/1e9).toFixed(1)+' GB';if(b>=1e6)return (b/1e6).toFixed(1)+' MB';if(b>=1e3)return Math.round(b/1e3)+' KB';return b+' B';}
function ftIcon(n){const e=n.split('.').pop().toLowerCase();if(['png','jpg','jpeg','gif','webp'].includes(e))return 'image';if(['wav','mp3','ogg'].includes(e))return 'music';if(['fbx','obj','blend','glb'].includes(e))return 'box';if(['mp4','mov','webm'].includes(e))return 'film';return 'file';}
function effTheme(){return 'dark';}

/* ===================== piezas ===================== */
function av(id,size,status){const u=usr(id);size=size||28;return `<span class="av" style="--uc:${u.hex};width:${size}px;height:${size}px;font-size:${Math.max(8,Math.round(size*.36))}px" title="${esc(u.name)}" role="img" aria-label="${esc(u.name)}"><b aria-hidden="true">${u.ini}</b>${status?`<i class="dot ${u.status}"></i>`:''}</span>`;}
function duePill(t,showDone){if(t.col==='done')return showDone===false?'':'<span class="pill sage">hecha</span>';if(!t.due)return '';const c=t.due==='vencida'?'rose':t.due==='hoy'?'amber':t.due==='revisar'?'sky':'';return `<span class="pill ${c}">${t.due}</span>`;}
function seg(p){return `<div class="seg" role="img" aria-label="Avance por fases: ${projPct(p)}%">${p.phases.map((_,i)=>`<i><b style="width:${phasePct(p,i)}%"></b></i>`).join('')}</div>`;}
function empty(t){return `<div class="empty">${catSvg('',{sleep:true})}<span>${t}</span></div>`;}
function taskRow(t){const d=t.col==='done';return `<li class="trow ${d?'done':''}"><button class="check" data-act="toggle" data-id="${t.id}" aria-pressed="${d}" aria-label="${d?'Desmarcar':'Completar'}: ${esc(t.t)}"></button><div class="trow-m"><button class="trow-t" data-act="task-edit" data-id="${t.id}">${esc(t.t)}</button><span class="trow-p">${pname(t.p)}</span></div>${duePill(t)}</li>`;}
function fileRows(fs){if(!fs.length)return empty('Todavía no hay archivos aquí.');return `<ul class="frows">${fs.map(f=>`<li><span class="ftype">${ic(ftIcon(f.name))}</span><span class="fname" title="${esc(f.name)}">${esc(f.name)}</span><span class="fwho">${av(f.who,20)}<span class="sm muted">${esc(usr(f.who).name)}</span></span><span class="pxf muted">${f.size}</span><span class="facts"><button class="icon-btn sm" data-act="download" data-path="${esc(f.path||'')}" data-name="${esc(f.name)}" aria-label="Descargar ${esc(f.name)}">${ic('down')}</button>${f.id?`<button class="icon-btn sm file-del" data-act="file-del" data-id="${f.id}" aria-label="Borrar ${esc(f.name)}">${ic('x','xs')}</button>`:''}</span></li>`).join('')}</ul>`;}
function catLine(){if(state.pets>0)return `${QUIPS[(state.pets-1)%QUIPS.length]} · ${state.pets}♥`;const n=TASKS.filter(t=>t.who===state.me&&isToday(t)&&t.col!=='done').length;return n?`Te ${n===1?'queda 1 tarea':'quedan '+n+' tareas'} hoy`:'¡Todo listo por hoy!';}
