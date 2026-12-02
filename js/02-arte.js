/* ===================== arte generativo: semitono, ASCII y tinta ===================== */
const CACHE={};
function rng(seed){let a=(seed*9301+49297)%233280;return()=>{a=(a*9301+49297)%233280;return a/233280;};}
const cssv=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function inkCols(){const k='cols'+effTheme();if(CACHE[k])return CACHE[k];return CACHE[k]={dot:cssv('--dot')||'#f1ebf3',ghost:cssv('--ghost')||'rgba(241,235,243,.28)',acc:cssv('--acc')||'#e5a8d6',vio:cssv('--violet')||'#a77bff'};}
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const ASCII=' .:-=+*#%';
function newCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];}

/* especímenes: cada proyecto es una forma en semitono que se "escanea" de abajo hacia arriba según su avance.
   Lo que falta por escanear se ve como ASCII tenue, como en los pósters de rayos X. */
const LV=(()=>{const l=[-.55,-.62,.56],n=Math.hypot(...l);return l.map(x=>x/n);})();
const SHAPES=[
 (u,v)=>{const d=u*u+v*v;if(d>.72)return null;const z=Math.sqrt(.72-d);return Math.max(.05,(u*LV[0]+v*LV[1]+z*LV[2])/Math.sqrt(.72));},
 (u,v)=>{const w=v/.62,r=Math.hypot(u,w),t=Math.abs(r-.58);if(t>.27)return null;const k=Math.sqrt(1-t/.27),dir=(-.6*u-.8*w)/Math.max(r,.01);return Math.max(.05,k*(.58+.42*dir));},
 (u,v)=>{const au=Math.abs(u);if(au>.72||Math.abs(v)>.82-au*.57)return null;if(v<-au*.57)return .95;return u<0?.55:.2;},
 (u,v)=>{if(Math.abs(u)/.68+Math.abs(v)/.86>1)return null;return u<0?(v<0?.95:.5):(v<0?.66:.18);}
];
const KIND={roblox:0,webs:1,publi:2,logo:3};
const kindOf=id=>id in KIND?KIND[id]:[...id].reduce((a,c)=>a+c.charCodeAt(0),0)%SHAPES.length;
function specSrc(kind,pct){
  pct=Math.max(0,Math.min(100,Math.round(pct)));
  const key=`sp${kind}_${pct}_${effTheme()}`;if(CACHE[key])return CACHE[key];
  const C=inkCols(),N=30,cs=5,S=N*cs,[c,x]=newCanvas(S,S);
  const f=SHAPES[kind%SHAPES.length],scan=pct>=100?0:Math.round(N*(1-pct/100));
  x.font=`${cs+1.5}px "Geist Mono",ui-monospace,monospace`;x.textAlign='center';x.textBaseline='middle';
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const u=(i+.5)/N*2-1,v=(j+.5)/N*2-1,I=f(u,v);if(I==null)continue;
    const cx=i*cs+cs/2,cy=j*cs+cs/2;
    if(j>=scan){const r=cs*.56*Math.sqrt(Math.min(1,I));if(r<.45)continue;x.fillStyle=C.dot;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();}
    else{const ch=ASCII[Math.min(ASCII.length-1,1+Math.floor(I*(ASCII.length-1)))];x.fillStyle=C.ghost;x.fillText(ch,cx,cy+.5);}
  }
  if(pct>0&&pct<100){const y=scan*cs;x.fillStyle=C.acc;x.globalAlpha=.22;x.fillRect(0,y-4,S,8);x.globalAlpha=1;x.fillRect(0,y-.75,S,1.5);x.fillRect(0,y-3,3,6);x.fillRect(S-3,y-3,3,6);}
  return CACHE[key]=c.toDataURL();
}
const projSpec=p=>specSrc(kindOf(p.id),projPct(p));

/* luna / sol en semitono para el reloj del inicio */
function moonSrc(mode){
  const key='mo'+mode+effTheme();if(CACHE[key])return CACHE[key];
  const C=inkCols(),N=24,cs=5,S=N*cs,[c,x]=newCanvas(S,S);
  const l={day:[-.25,-.35,.9],dusk:[-.95,-.2,.3],night:[-.92,-.1,-.4]}[mode],n=Math.hypot(...l);
  x.font=`${cs+1.5}px "Geist Mono",ui-monospace,monospace`;x.textAlign='center';x.textBaseline='middle';
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const u=(i+.5)/N*2-1,v=(j+.5)/N*2-1,d=u*u+v*v;if(d>.8)continue;
    const z=Math.sqrt(.8-d),I=(u*l[0]+v*l[1]+z*l[2])/n/Math.sqrt(.8),cx=i*cs+cs/2,cy=j*cs+cs/2;
    if(I>.06){x.fillStyle=mode==='day'?C.acc:C.dot;x.beginPath();x.arc(cx,cy,cs*.56*Math.sqrt(Math.min(1,I)),0,7);x.fill();}
    else if((i+j)%2===0){x.fillStyle=C.ghost;x.fillText(d>.62?':':'.',cx,cy+.5);}
  }
  return CACHE[key]=c.toDataURL();
}

/* "fotos" de referencia: paisajes en tramado ordenado (1 bit), estilo póster de semitono */
const MODES=['day','dusk','night'];
function sceneSrc(seed,mode){
  mode=mode||'day';const key='sc'+seed+mode;if(CACHE[key])return CACHE[key];
  const w=96,h=60,[c,x]=newCanvas(w,h),img=x.createImageData(w,h),r=rng(seed+3);
  const ink={day:[244,244,246],dusk:[205,205,212],night:[150,150,160]}[mode],bg=[8,8,9];
  const sx=w*(.2+r()*.6),sy=h*(.16+r()*.12),sr=4.5+r()*4,ph=r()*6,ph2=r()*6;
  const top={day:.26,dusk:.14,night:.05}[mode],bot={day:.1,dusk:.36,night:.14}[mode];
  const trees=Array.from({length:4},()=>w*r());
  for(let y=0;y<h;y++)for(let X=0;X<w;X++){
    let I=top+(bot-top)*Math.min(1,y/(h*.6));
    const dS=Math.hypot(X-sx,y-sy);if(dS<sr)I=1;else if(dS<sr*2.4)I=Math.max(I,.62*(1-(dS-sr)/(sr*1.4)));
    if(mode==='night'&&y<h*.5&&((X*73856093^y*19349663)>>>0)%89===0)I=1;
    const far=h*.56+4*Math.sin(X/14+ph)+1.6*Math.sin(X/5+ph2);if(y>far)I=.3+.08*Math.sin(X/3+y/2);
    const near=h*.76+3.5*Math.sin(X/9+ph*2);if(y>near)I=.16+.14*Math.sin(X*.7)*Math.sin(y*.9);
    for(const tx of trees){const base=h*.76+3.5*Math.sin(tx/9+ph*2);if(y>base-15&&y<base+1&&Math.abs(X-tx)<(y-(base-15))*.32)I=.03;}
    const on=I>BAYER[(y%4)*4+(X%4)],col=on?ink:bg,o=(y*w+X)*4;
    img.data[o]=col[0];img.data[o+1]=col[1];img.data[o+2]=col[2];img.data[o+3]=255;
  }
  x.putImageData(img,0,0);
  return CACHE[key]=c.toDataURL();
}

/* campo ASCII decorativo */
function asciiField(seed,n){const r=rng(seed);let s='';for(let i=0;i<n;i++){const k=r();s+=k<.55?' ':ASCII[1+Math.floor(r()*(ASCII.length-1))];}return s;}

/* Michi: gato dibujado a tinta con trazos sueltos (dos variantes que se alternan = "line boil")
   y aberración cromática por CSS. Se dibuja con el color del texto: blanco en oscuro, negro en claro. */
function tri(x,y,ax,ay,bx,by,cx,cy){const d=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);const s=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/d,t=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/d;return s>=0&&t>=0&&s+t<=1;}
function catPaths(seed){
  const r=rng(seed),J=a=>(r()-.5)*a,f=n=>n.toFixed(1);
  const inside=(x,y)=>((x-32)/12.5)**2+((y-21)/10.5)**2<1||(((x-29)/16)**2+((y-44)/14)**2<1&&y<57)||tri(x,y,21,16,30,11,23,4)||tri(x,y,34,11,43,16,41,4);
  const bib=(x,y)=>((x-32)/6)**2+((y-34)/8)**2<1||((x-32)/6.8)**2+((y-26.5)/4)**2<1||((x-32)/9)**2+((y-21.5)/5.5)**2<1;
  let fur='',line='',tail='';
  for(let k=0,m=0;k<900&&m<250;k++){
    const x=6+r()*52,y=2+r()*56;if(!inside(x,y)||bib(x,y))continue;m++;
    const head=y<31;let a=head?Math.atan2(y-21,x-32)+(r()-.5)*.6:Math.PI/2-(x-29)/16*.9+(r()-.5)*.5;
    const len=head?1.6+r()*2.4:2.4+r()*3.6,x2=x+Math.cos(a)*len,y2=y+Math.sin(a)*len;
    fur+=`M${f(x)} ${f(y)}Q${f((x+x2)/2+J(1.6))} ${f((y+y2)/2+J(1.6))} ${f(x2)} ${f(y2)}`;
  }
  const arc=(cx,cy,rx,ry,a0,a1,passes)=>{for(let p=0;p<passes;p++){const n=26;for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n;line+=(i?'L':'M')+f(cx+Math.cos(t)*rx+J(1.1))+' '+f(cy+Math.sin(t)*ry+J(1.1));}}};
  arc(32,21,12.5,10.5,0,Math.PI*2,2);
  arc(29,44,16,14,-.4,Math.PI+.35,2);
  arc(24,56.5,4,2,Math.PI,Math.PI*2,1);arc(34,56.5,4,2,Math.PI,Math.PI*2,1);
  for(let p=0;p<2;p++)line+=`M${f(21.5+J(1))} ${f(15.5+J(1))}L${f(23+J(1))} ${f(4+J(1))}L${f(29.5+J(1))} ${f(11+J(1))}M${f(34.5+J(1))} ${f(11+J(1))}L${f(41+J(1))} ${f(4+J(1))}L${f(42.5+J(1))} ${f(15.5+J(1))}`;
  for(let p=0;p<6;p++)tail+=`M${f(42+J(2))} ${f(53+J(1.5))}C${f(57+J(3))} ${f(49+J(3))} ${f(58+J(3))} ${f(32+J(3))} ${f(51+J(3))} ${f(22+J(2))}`;
  const wh=`M27 26.5Q20 25 13 25.5M27 27.5Q20 28 14 30M27.5 28.5Q22 31 16 34.5M37 26.5Q44 25 51 25.5M37 27.5Q44 28 50 30M36.5 28.5Q42 31 48 34.5`;
  return `<path d="${fur}" stroke-width=".5"/><path d="${line}" stroke-width=".7"/><path d="${tail}" stroke-width=".8"/><path d="${wh}" stroke-width=".35"/>`;
}
function catSvg(cls,opts){
  opts=opts||{};const key='cat'+(opts.sleep?1:0);
  if(!CACHE[key]){
    const eyes=opts.sleep?`<path d="M25.2 20.4q2.5 1.9 5 0M34 20.4q2.5 1.9 5 0" stroke-width=".9"/>`
      :`<g class="eyes"><path d="M25 20.8q2.6-2.6 5.6-.2q-2.9 1.7-5.6.2zM33.6 20.6q3-2.4 5.6.2q-2.7 1.5-5.6-.2z" fill="currentColor" stroke="none"/></g>`;
    const z=opts.sleep?`<text x="45" y="10" font-size="6.5" fill="currentColor" stroke="none" font-family="Geist Mono,monospace">z</text><text x="51" y="4" font-size="4.6" fill="currentColor" stroke="none" font-family="Geist Mono,monospace">z</text>`:'';
    CACHE[key]=`<g class="b1">${catPaths(7)}</g><g class="b2">${catPaths(19)}</g>${eyes}<path d="M30.7 25h2.7l-1.35 1.6z" fill="currentColor" stroke="none"/>${z}`;
  }
  return `<svg class="ink ${cls||''}" ${opts.id?`id="${opts.id}"`:''} viewBox="0 0 64 60" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">${CACHE[key]}</svg>`;
}

/* carpeta de líneas con rayado */
function folderSvg(c){
  const col={sage:'var(--acc)',sky:'var(--sky)',lilac:'var(--violet)',amber:'var(--amber)'}[c]||'var(--acc)';
  return `<svg class="fold" viewBox="0 0 46 38" style="--fc:${col}" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><defs><pattern id="hatch-${c}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="currentColor" stroke-width="1"/></pattern></defs><path d="M2 7a3 3 0 0 1 3-3h11l4 4h21a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="url(#hatch-${c})" fill-opacity=".35"/><path d="M2 14h42"/><circle cx="8" cy="30" r="1.4" fill="currentColor" stroke="none"/></svg>`;
}

/* marca: cuatro socios que convergen en un mismo punto */
const LOGO=`<svg class="mark" viewBox="0 0 200 200" fill="none" role="img" aria-label="GB Team"><path d="M22 62V22H62M138 22H178V62M178 138V178H138M62 178H22V138" stroke-width="8" stroke="#F1EDF3"/><path d="M100 26V36M100 164V174M26 100H36M164 100H174" stroke-width="3" stroke="#8A8290"/><path d="M75.048 143.256C71.2347 143.256 67.8907 142.699 65.016 141.584C62.2 140.469 59.8827 138.885 58.064 136.832C56.304 134.837 55.072 132.461 54.368 129.704L66.864 129C67.392 130.408 68.3013 131.523 69.592 132.344C70.8827 133.165 72.7013 133.576 75.048 133.576C78.392 133.576 80.9147 132.813 82.616 131.288C84.376 129.821 85.256 127.651 85.256 124.776V119.32C84.2 121.491 82.5867 123.251 80.416 124.6C78.2453 125.891 75.5173 126.536 72.232 126.536C68.4773 126.536 65.104 125.597 62.112 123.72C59.1787 121.784 56.8613 119.144 55.16 115.8C53.5173 112.397 52.696 108.496 52.696 104.096C52.696 99.344 53.5173 95.2373 55.16 91.776C56.8027 88.256 59.0613 85.5573 61.936 83.68C64.8693 81.744 68.2133 80.776 71.968 80.776C75.136 80.776 77.864 81.5093 80.152 82.976C82.4987 84.384 84.2587 86.408 85.432 89.048L85.608 81.832H97.224V123.28C97.224 127.68 96.3147 131.347 94.496 134.28C92.6773 137.272 90.096 139.501 86.752 140.968C83.4667 142.493 79.5653 143.256 75.048 143.256ZM75.224 116.944C78.216 116.944 80.6213 115.859 82.44 113.688C84.3173 111.459 85.256 108.173 85.256 103.832C85.3147 100.899 84.904 98.464 84.024 96.528C83.2027 94.5333 82.0293 93.0373 80.504 92.04C78.9787 90.984 77.2187 90.456 75.224 90.456C71.9973 90.456 69.504 91.6 67.744 93.888C65.984 96.176 65.104 99.4907 65.104 103.832C65.104 108.173 65.984 111.459 67.744 113.688C69.5627 115.859 72.056 116.944 75.224 116.944ZM129.838 130.056C126.435 130.056 123.56 129.264 121.214 127.68C118.867 126.096 117.078 124.043 115.846 121.52L115.494 129H104.054V66.52H116.022V88.52C117.195 86.232 118.955 84.384 121.302 82.976C123.707 81.5093 126.552 80.776 129.838 80.776C133.592 80.776 136.878 81.744 139.694 83.68C142.51 85.616 144.68 88.432 146.206 92.128C147.79 95.7653 148.582 100.195 148.582 105.416C148.582 110.637 147.79 115.096 146.206 118.792C144.68 122.429 142.51 125.216 139.694 127.152C136.878 129.088 133.592 130.056 129.838 130.056ZM126.406 119.496C129.632 119.496 132.067 118.293 133.71 115.888C135.352 113.424 136.174 109.933 136.174 105.416C136.174 100.84 135.352 97.3493 133.71 94.944C132.067 92.5387 129.632 91.336 126.406 91.336C124.352 91.336 122.534 91.864 120.95 92.92C119.366 93.976 118.134 95.56 117.254 97.672C116.432 99.784 116.022 102.365 116.022 105.416C116.022 108.408 116.432 110.96 117.254 113.072C118.134 115.184 119.336 116.797 120.862 117.912C122.446 118.968 124.294 119.496 126.406 119.496Z" fill="#E5A8D6"/></svg>`;

/* anillo de avance para la barra lateral */
function ring(pc){const r=7.5,C=2*Math.PI*r;return `<svg class="pl" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="${r}" fill="none" stroke="var(--line-2)" stroke-width="2" stroke-dasharray="1 1.6"/><circle cx="10" cy="10" r="${r}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-dasharray="${(C*pc/100).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 10 10)"/></svg>`;}
