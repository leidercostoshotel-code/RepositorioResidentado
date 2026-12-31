// Video vertical (1080x1920) para redes con un personaje que habla, a partir de un guion JSON. Ver LEEME.md.
//   node tools/redes/video.js <guion.json> <salida.mp4> [1 = solo una vista por escena]
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { chromium } = require('playwright');
const FPS = 30, W = 1080, H = 1920, SR = 44100, [,, entrada, salida, vistas] = process.argv;
const G = JSON.parse(fs.readFileSync(entrada, 'utf8')), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'redes-'));
const corre = (c, a, o = {}) => { const r = spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1e8, ...o }); if (r.status) { console.error(r.stderr || ''); process.exit(1); } return r.stdout; };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*(.+?)\*/g, '<b>$1</b>');

/* ---- voz: cada bloque se dice de corrido; voz.py devuelve cuándo empieza y termina cada palabra ---- */
const DV = corre('bash', [path.join(__dirname, 'prepara.sh')]).trim().split('\n').pop();
const frases = [], RX = /\{([^|}]*)\|([^}]*)\}/g, pal = x => x.split(/\s+/).filter(y => /[\p{L}\p{N}]/u.test(y));
const parte = (t, e, q) => { if (!t) return;
  /* {106|ciento seis}: se ve lo primero, se dice lo segundo */
  const ve = pal(t.replace(RX, (_, a, b) => a.replace(/ /g, '\u00a0') + '\u0001' + pal(b).length + '\u0002')).map(x => { const m = /\u0001(\d+)\u0002/.exec(x); return { x: x.replace(/\u0001\d+\u0002/, ''), n: m ? +m[1] : 1 }; });
  frases.push({ e, q, dice: t.replace(RX, '$2'), ve }); };
G.escenas.forEach((e, i) => { parte(e.voz, i, 1); parte(e.voz2, i, 2); });
corre(DV + '/venv/bin/python', [path.join(__dirname, 'voz.py'), DV, tmp, String(G.velocidad || 1.08), G.locutora || 'Sulafat'], { input: JSON.stringify(frases.map(f => f.dice)), stdio: ['pipe', 'pipe', 'inherit'] });
const TW = JSON.parse(fs.readFileSync(tmp + '/tiempos.json', 'utf8'));
frases.forEach((f, i) => { const b = fs.readFileSync(`${tmp}/${i}.wav`), sr = b.readUInt32LE(24), n = (b.length - 44) >> 1; f.pcm = new Float32Array(n); f.sr = sr; f.dur = n / sr;
  for (let k = 0; k < n; k++) f.pcm[k] = b.readInt16LE(44 + k * 2) / 32768; });
let t = 0;
const E = G.escenas.map((e, i) => {
  const ini = t; let c = t + (i ? .1 : .05), rev = 0;
  for (const f of frases.filter(f => f.e === i && f.q === 1)) { f.ini = c; c += f.dur + .06; }
  if (e.tipo === 'quiz') { rev = c + 1.2; c = rev + .08; for (const f of frases.filter(f => f.e === i && f.q === 2)) { f.ini = c; c += f.dur + .06; } }
  t = Math.max(c + (i === G.escenas.length - 1 ? 1.1 : .12), ini + (e.min || 1.6)); return { ...e, ini, fin: t, rev };
});
const TOTAL = t, N = Math.round(TOTAL * FPS), voz = new Float32Array(Math.ceil(TOTAL * SR) + SR);
for (const f of frases) { const a = Math.floor(f.ini * SR), k = f.sr / SR; for (let i = 0; i < f.dur * SR - 2; i++) { const x = i * k, j = Math.floor(x); voz[a + i] += f.pcm[j] + ((f.pcm[j + 1] || 0) - f.pcm[j]) * (x - j); } }
const boca = [...Array(N)].map((_, i) => { let s = 0; const a = Math.floor(i / FPS * SR); for (let k = 0; k < SR / FPS; k++) s += voz[a + k] ** 2; return Math.min(1, Math.sqrt(s / (SR / FPS)) * 4.2); });
const CORTE = /[,.!?:;…]$/, INICIOS = [];
const SUB = frases.flatMap((f, i) => { let c = 0; const o = [];
  f.ve.forEach((v, j) => { const w = TW[i].slice(c, c += v.n); if (!w.length) return; const a = f.ini + w[0][1], b = f.ini + w[w.length - 1][2], g = o[o.length - 1];
    if (!j || /[.!?…]$/.test(f.ve[j - 1].x)) INICIOS.push(+a.toFixed(2));
    const cab = g && g.w.length < 3 && g.w.map(y => y.x).join(' ').length + v.x.length < 17 && !CORTE.test(g.w[g.w.length - 1].x);
    (cab ? g : (o.push({ w: [] }), o[o.length - 1])).w.push({ x: v.x, a: +a.toFixed(3) }); o[o.length - 1].b = +b.toFixed(3); }); return o; });

/* ---- escenas ---- */
const POSE = { gancho: 'duda', quiz: 'duda', no: 'alto', numero: 'senala', si: 'senala', alerta: 'senala', cierre: 'ambos' };
const CARA = { gancho: 'sorpresa', quiz: 'sorpresa', no: 'seria', numero: 'feliz', si: 'feliz', alerta: 'seria', cierre: 'feliz' };
const cuerpo = e => `<section class="${e.tipo}">` +
  (e.etiqueta || e.tipo === 'quiz' || e.tipo === 'gancho' ? `<div class="tema a">${esc(e.etiqueta || G.etiqueta)}</div>` : '') +
  (e.numero ? `<div class="num a"><b data-n="${e.numero}">${e.numero}</b><span>${esc(e.unidad || '')}</span></div>` : '') +
  `<h1 class="a">${esc(e.titulo)}</h1>` + (e.texto ? `<p class="a">${esc(e.texto)}</p>` : '') +
  (e.lista ? `<ul>${e.lista.map(x => `<li class="a"><i>${{ no: '✕', alerta: '!' }[e.tipo] || '✓'}</i><span>${esc(x)}</span></li>`).join('')}</ul>` : '') +
  (e.opciones ? `<ol>${e.opciones.map((x, i) => `<li class="a op${i === e.correcta ? ' ok' : ''}"><i>${'ABC'[i]}</i><span>${esc(x)}</span></li>`).join('')}</ol><div class="cuenta"><u></u></div>` : '') +
  (e.pie ? `<div class="pie a">${esc(e.pie)}</div>` : '') +
  (e.tipo === 'cierre' ? `<div class="firma a"><b>${esc(G.firma.nombre)}</b><span>${G.firma.titulo.map(esc).join(' · ')}</span></div><div class="fuente a">Fuentes: ${esc(G.fuentes_cortas)} Información educativa, no reemplaza una consulta médica. Voz y personaje digitales.</div>` : '') + '</section>' +
  (e.vuelan || []).map((x, j) => `<div class="vuela" data-e="${E.indexOf(e)}" data-j="${j}">${x}</div>`).join('');
const SVG = `<svg id="dra" width="1080" height="1920"><g id="todo"><g id="brL0"></g><g id="brR0"></g>
<g id="cab0"><path d="M-160-205C-180-392 180-392 160-205C178-90 196 0 156 78C60 110-60 110-156 78C-196 0-178-90-160-205Z" fill="#2a1712"/></g>
<path d="M-74-22C-160 0-222 44-232 140L-244 900H244L232 140C222 44 160 0 74-22Z" fill="#fff" stroke="#c9d5d6" stroke-width="5"/>
<path d="M-60-18L0 215L60-18Z" fill="#12a594"/><path d="M-44-90H44V-8C30 34-30 34-44-8Z" fill="#d99a72"/>
<path d="M-74-22L-116 52L-66 112L0 262L-58-14ZM74-22L116 52L66 112L0 262L58-14Z" fill="#edf3f3" stroke="#c9d5d6" stroke-width="4"/>
<path d="M0 262V900" stroke="#c9d5d6" stroke-width="5"/><path d="M-78-8C-112 150-84 250-40 300M78-8C112 150 100 230 96 306" fill="none" stroke="#33454c" stroke-width="13" stroke-linecap="round"/><circle cx="96" cy="326" r="28" fill="#8fa3aa" stroke="#33454c" stroke-width="9"/><circle cx="-40" cy="304" r="11" fill="#33454c"/>
<g id="cab"><ellipse cx="-130" cy="-182" rx="22" ry="32" fill="#e2a47c"/><ellipse cx="130" cy="-182" rx="22" ry="32" fill="#e2a47c"/><circle cx="-134" cy="-146" r="9" fill="#ffd166"/><circle cx="134" cy="-146" r="9" fill="#ffd166"/>
<path d="M-130-215C-130-385 130-385 130-215C134-110 74-38 0-38C-74-38-134-110-130-215Z" fill="#efb890"/>
<ellipse cx="-78" cy="-136" rx="27" ry="17" fill="#ee8a72" opacity=".45"/><ellipse cx="78" cy="-136" rx="27" ry="17" fill="#ee8a72" opacity=".45"/>
<g id="ojos"><g id="oL"><ellipse rx="27" ry="31" fill="#fff"/><g class="pu"><circle r="18" fill="#4a2a1a"/><circle r="9" fill="#140a06"/><circle cx="6" cy="-7" r="6" fill="#fff"/></g><path d="M-29-10C-20-36 20-36 29-10" fill="none" stroke="#2a1712" stroke-width="8" stroke-linecap="round"/></g><g id="oR"><ellipse rx="27" ry="31" fill="#fff"/><g class="pu"><circle r="18" fill="#4a2a1a"/><circle r="9" fill="#140a06"/><circle cx="6" cy="-7" r="6" fill="#fff"/></g><path d="M-29-10C-20-36 20-36 29-10" fill="none" stroke="#2a1712" stroke-width="8" stroke-linecap="round"/></g></g>
<path id="cL" d="M-30 6Q0-14 30 4" fill="none" stroke="#2a1712" stroke-width="12" stroke-linecap="round"/><path id="cR" d="M-30 4Q0-14 30 6" fill="none" stroke="#2a1712" stroke-width="12" stroke-linecap="round"/>
<path d="M-6-160C-14-140-10-134 6-136" fill="none" stroke="#cf8c63" stroke-width="7" stroke-linecap="round"/>
<clipPath id="cb"><path id="bc"/></clipPath><path id="bo" fill="#7d1f24" stroke="#b1423f" stroke-width="7" stroke-linejoin="round"/><g clip-path="url(#cb)"><rect id="di" x="-60" width="120" height="17" fill="#fff"/><ellipse id="le" rx="34" ry="20" fill="#e8736c"/></g>
<path d="M-138-196C-150-352-50-378 8-372C90-376 152-330 138-196C128-262 92-300 44-316C4-268-96-262-138-196Z" fill="#3a211a"/></g>
<g id="brL"></g><g id="brR"></g></g></svg>`;
const HTML = `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}body{width:${W}px;height:${H}px;overflow:hidden;color:#12312e;font-family:'Inter Display','Inter',sans-serif}
#esc{position:absolute;inset:0;transform-origin:50% 45%}#fondo{position:absolute;inset:-60px}#rayos{position:absolute;left:-660px;top:-260px;width:2400px;height:2400px;border-radius:50%}
svg{position:absolute;inset:0;overflow:visible}
#barra{position:absolute;top:110px;left:70px;right:70px;display:flex;gap:10px}#barra i{flex:1;height:9px;border-radius:5px;background:rgba(128,150,146,.45);overflow:hidden}#barra u{display:block;height:100%;background:currentColor;border-radius:5px}
section{position:absolute;left:70px;right:70px;top:165px;height:860px;display:flex;flex-direction:column;justify-content:center;gap:28px}
h1{font-size:92px;line-height:1.03;font-weight:850;letter-spacing:-2.4px;text-wrap:balance}p{font-size:48px;line-height:1.3;font-weight:550;text-wrap:pretty}b{font-weight:850}
.gancho h1{font-size:124px}.tema{align-self:flex-start;font-size:36px;font-weight:750;padding:14px 28px;border-radius:14px;background:#ffd166;color:#12312e}
ul,ol{list-style:none;display:flex;flex-direction:column;gap:18px}li{display:flex;align-items:center;gap:26px;font-size:46px;line-height:1.18;font-weight:650;background:#fff;color:#12312e;border-radius:24px;padding:22px 28px}
li i{flex:none;width:62px;height:62px;border-radius:50%;background:#0f766e;color:#fff;font-style:normal;font-size:36px;font-weight:850;display:flex;align-items:center;justify-content:center}.no li i,.alerta li i{background:#c8371b}
.op i{background:#12312e}.op.bien{background:#ffd166}.op.bien i{background:#0f766e}.cuenta{height:18px;border-radius:9px;background:rgba(255,255,255,.28);overflow:hidden}.cuenta u{display:block;height:100%;background:#ffd166}
.pie{font-size:48px;font-weight:850;padding:24px;border-radius:24px;background:#12312e;color:#fff;text-align:center}
.num{display:flex;align-items:baseline;gap:26px;color:#c8371b}.num b{font-size:360px;line-height:.85;font-weight:900;letter-spacing:-12px;font-variant-numeric:tabular-nums}.num span{font-size:84px;font-weight:850}
.firma{border-top:4px solid #ffd166;padding-top:24px}.firma b{display:block;font-size:60px}.firma span{font-size:36px;font-weight:550}.fuente{font-size:26px;line-height:1.4;opacity:.9}
.vuela{position:absolute;font:150px 'Noto Color Emoji';line-height:1.2}
#sub{position:absolute;left:40px;right:40px;top:1030px;text-align:center;font-size:82px;line-height:1.1;font-weight:900;letter-spacing:-1px;color:#fff;-webkit-text-stroke:18px #0c2220;paint-order:stroke fill}#sub span{display:inline-block;margin:0 .13em}#sub .on{color:#ffd166}
</style><body><div id="esc"><div id="fondo"></div><div id="rayos"></div>${SVG}<div id="barra">${E.map(() => '<i><u></u></i>').join('')}</div>${E.map(cuerpo).join('')}<div id="sub"></div></div>
<script>const E=${JSON.stringify(E.map(e => ({ ini: e.ini, fin: e.fin, tipo: e.tipo, rev: e.rev, pose: e.pose || POSE[e.tipo], cara: e.cara || CARA[e.tipo], lado: e.lado || 0, zoom: e.zoom || 1, cara2: e.cara2, pose2: e.pose2 })))},SUB=${JSON.stringify(SUB)},BOCA=${JSON.stringify(boca.map(x => +x.toFixed(2)))},FR=${JSON.stringify(INICIOS)};
const C={gancho:['#c8371b','#dc5232','#fff'],quiz:['#b8321a','#cf4a2d','#fff'],no:['#fbd9cd','#f7c7b6','#12312e'],numero:['#ffd166','#ffc63f','#12312e'],si:['#8fd9cb','#7bcdbd','#12312e'],alerta:['#ffc94d','#ffba21','#12312e'],cierre:['#0b4f4a','#0f625c','#fff']};
/* brazos: [ángulo del brazo, ángulo del antebrazo, mano] a cada lado; 0 = abajo, 180 = arriba */
const P={reposo:[8,-12,'',8,-12,''],senala:[10,-20,'',34,168,'dedo'],alto:[10,-24,'',38,164,'palma'],duda:[14,140,'palma',14,140,'palma'],feliz:[10,-20,'',46,158,'palma'],ambos:[44,160,'palma',44,160,'palma']};
const K={feliz:{c:-8,g:0,s:1,o:1},sorpresa:{c:-26,g:0,s:.45,o:1.14},seria:{c:6,g:13,s:-.25,o:.92},preocupa:{c:-6,g:-13,s:-.4,o:1}};
const $=i=>document.getElementById(i),S=[...document.querySelectorAll('section')],U=[...document.querySelectorAll('#barra u')],V=[...document.querySelectorAll('.vuela')];
const li=x=>Math.min(1,Math.max(0,x)),bota=x=>{x=li(x);return 1+2.4*Math.pow(x-1,3)+1.4*Math.pow(x-1,2)},sale=x=>1-Math.pow(1-li(x),3),mz=(a,b,p)=>a+(b-a)*p;
function brazo(id,lado,a1,a2,mano,frente){const r=Math.PI/180,sx=184*lado,sy=104,ex=sx+Math.sin(a1*r)*200*lado,ey=sy+Math.cos(a1*r)*200,mx=ex+Math.sin(a2*r)*188*lado,my=ey+Math.cos(a2*r)*188;
  const d='M'+sx+' '+sy+'L'+ex+' '+ey+'L'+mx+' '+my,an=Math.atan2(my-ey,mx-ex),f=(g,l,w)=>{const q=an+g*r;return'<path d="M'+(mx+Math.cos(an)*34+Math.cos(q)*14)+' '+(my+Math.sin(an)*34+Math.sin(q)*14)+'L'+(mx+Math.cos(an)*34+Math.cos(q)*l)+' '+(my+Math.sin(an)*34+Math.sin(q)*l)+'" stroke="#efb890" stroke-width="'+w+'" stroke-linecap="round"/>'};
  const h=mano==='dedo'?f(0,92,25)+f(-78*lado,44,24):mano==='palma'?f(-27,76,22)+f(-9,86,22)+f(9,84,22)+f(27,72,22)+f(-84*lado,58,24):'';
  $(id).innerHTML=h+'<circle cx="'+(mx+Math.cos(an)*30)+'" cy="'+(my+Math.sin(an)*30)+'" r="43" fill="#efb890"/><path d="'+d+'" fill="none" stroke="#c9d5d6" stroke-width="102" stroke-linejoin="round" stroke-linecap="round"/><path d="'+d+'" fill="none" stroke="#fff" stroke-width="92" stroke-linejoin="round" stroke-linecap="round"/>';}
function pinta(t){
  let k=E.findIndex(e=>t<e.fin);if(k<0)k=E.length-1;const e=E[k],a=E[Math.max(0,k-1)],c=C[e.tipo],u=t-e.ini,rv=e.rev&&t>=e.rev;
  document.body.style.color=c[2];$('fondo').style.background=c[0];$('rayos').style.background='repeating-conic-gradient('+c[1]+' 0 12deg,transparent 12deg 24deg)';$('rayos').style.transform='rotate('+t*14+'deg)';
  let ul=-9;for(const f of FR)if(f<=t)ul=f;const gol=Math.exp(-(t-ul)*7)*(t-ul>=0?1:0);          /* golpe de cámara en cada frase */
  $('esc').style.transform='scale('+(1+.022*gol+.03*Math.exp(-u*9))+')';
  U.forEach((x,i)=>x.style.width=(i<k?100:i>k?0:(t-e.ini)/(e.fin-e.ini)*100)+'%');
  S.forEach((s,i)=>{s.style.display=i===k?'':'none';if(i!==k)return;
    if(e.rev){s.querySelectorAll('.op').forEach(o=>{o.classList.toggle('bien',!!rv&&o.classList.contains('ok'));o.style.filter=rv&&!o.classList.contains('ok')?'opacity(.45)':'';});const q=e.rev-1.2;s.querySelector('.cuenta u').style.width=(t<q?100:li((e.rev-t)/1.2)*100)+'%';}
    const b=s.querySelector('[data-n]');if(b)b.textContent=Math.round(b.dataset.n*sale(u/1));
    [...s.querySelectorAll('.a')].forEach((x,j)=>{const p=k===0?1:bota((u-j*.11)/.34),z=x.classList.contains('bien')?1+.06*Math.exp(-(t-e.rev)*5)*Math.cos((t-e.rev)*22)+.03:1;x.style.opacity=li(p*1.7);x.style.transform='translateY('+(1-p)*120+'px) scale('+(.8+.2*p)*z+')';});});
  V.forEach(v=>{const on=+v.dataset.e===k,j=+v.dataset.j;v.style.display=on?'':'none';if(!on)return;const p=bota((u-.15-j*.18)/.45),x=[110,820,60,860][j%4],y=[1240,1200,1560,1500][j%4];
    v.style.left=x+'px';v.style.top=y+'px';v.style.transform='translate('+(1-p)*(j%2?500:-500)+'px,'+Math.sin(t*3+j*2)*22+'px) rotate('+(Math.sin(t*2.4+j)*14+(1-p)*200)+'deg)';});
  const g=SUB.find((x,i)=>t>=x.w[0].a-.02&&(t<x.b+.12)&&!(SUB[i+1]&&t>=SUB[i+1].w[0].a-.02));
  $('sub').innerHTML=g?g.w.map((w,i)=>{const on=t>=w.a-.02&&(i===g.w.length-1||t<g.w[i+1].a-.02),q=li((t-w.a+.02)/.12);return'<span class="'+(on?'on':'')+'" style="transform:scale('+(on?1.14-.06*q:1)+')">'+w.x.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</span>'}).join(''):'';
  $('sub').style.transform='scale('+(g?.86+.14*bota((t-g.w[0].a+.02)/.16):1)+')';
  /* personaje */
  const f=Math.min(BOCA.length-1,Math.max(0,Math.round(t*30))),o=(BOCA[f]*2+(BOCA[f-1]||0)+(BOCA[f+1]||0))/4,pp=k===0?1:bota(u/.4),cf=rv?K[e.cara2||'seria']:K[e.cara],ca=K[a.cara],Q=n=>mz(ca[n],cf[n],k===0?1:li(u/.18));
  const de=P[a.pose2||a.pose],pa=P[rv?(e.pose2||'alto'):e.pose],pr=rv?bota((t-e.rev)/.35):pp,dd=rv?P[e.pose]:de,A=i=>mz(dd[i],pa[i],pr),ges=Math.sin(t*6.5)*7*(.3+o);
  brazo('brL0',-1,A(0),A(1)+ges*(pa[1]>60?1:.2),pr>.4?pa[2]:dd[2]);brazo('brR0',1,A(3),A(4)-ges*(pa[4]>60?1:.2)+(e.tipo==='cierre'?Math.sin(t*9)*16:0),pr>.4?pa[5]:dd[5]);
  const X=mz(540+a.lado*150,540+e.lado*150,pp),niega=(rv||e.tipo==='no')?Math.sin((t-(rv?e.rev:e.ini))*15)*Math.exp(-(t-(rv?e.rev:e.ini))*1.5)*20:0,asi=o*7;
  $('todo').setAttribute('transform','translate('+(X+Math.sin(t*1.9)*10)+' '+(1545-Math.abs(Math.sin(t*3.4))*8-gol*16+(1-(k?pp:1))*0+(mz(a.zoom,e.zoom,pp)-1)*330)+') scale('+1.03*mz(a.zoom,e.zoom,pp)+')');
  const inc=Math.sin(t*2.1)*4+(rv?0:e.pose==='duda'?5:0),tr='translate('+niega+' '+(asi-gol*7)+') rotate('+inc+' 0 -40)';$('cab').setAttribute('transform',tr);$('cab0').setAttribute('transform','rotate('+inc*.6+' 0 -40) translate('+niega*.5+' 0)');
  const pes=((t+1.2)%2.7)<.13?.08:1,oj=Q('o')*pes;$('oL').setAttribute('transform','translate(-54 -196) scale('+Q('o')+' '+oj+')');$('oR').setAttribute('transform','translate(54 -196) scale('+Q('o')+' '+oj+')');
  const mi=e.pose==='senala'?-8:Math.sin(t*1.3)*4;document.querySelectorAll('.pu').forEach(x=>x.setAttribute('transform','translate('+(Math.sin(t*1.7)*4+niega*.3)+' '+mi+')'));
  const ce=Q('c')-o*9;$('cL').setAttribute('transform','translate(-54 '+(-246+ce)+') rotate('+Q('g')+')');$('cR').setAttribute('transform','translate(54 '+(-246+ce)+') rotate('+-Q('g')+')');
  const s=Q('s'),w=mz(46,34,o)+s*8,y=-98,m='M'+-w+' '+(y-s*13)+'Q0 '+(y+s*12-o*6)+' '+w+' '+(y-s*13)+'Q0 '+(y+s*20+o*74+5)+' '+-w+' '+(y-s*13)+'Z';
  $('bo').setAttribute('d',m);$('bc').setAttribute('d',m);$('di').setAttribute('y',y-16+s*2);$('le').setAttribute('cy',y+12+o*30);
}
pinta(0);</script>`;

/* ---- música original (sin derechos de terceros) mezclada bajo la voz ---- */
function audio(ruta) {
  const n = Math.ceil(TOTAL * SR), b = new Float32Array(n), x4 = (G.musica || 0) % 4, q = 60 / [112, 118, 106, 122][x4], tau = 6.28318, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const pon = (ini, largo, fn) => { const a = Math.max(0, Math.floor(ini * SR)), z = Math.min(n, a + Math.floor(largo * SR)); for (let i = a; i < z; i++) b[i] += fn((i - a) / SR); };
  const bajo = [[45, 41, 48, 43], [40, 48, 43, 50], [45, 50, 41, 43], [48, 45, 41, 43]][x4], riff = [0, 7, 12, 7, 15, 12, 7, 12];
  for (let k = 0; k * q < TOTAL; k++) { const t = k * q, r = bajo[Math.floor(k / 4) % 4];
    pon(t, .22, x => .4 * Math.exp(-x * 18) * Math.sin(tau * (50 * x + 9 * (1 - Math.exp(-x * 28))))); if (k % 2) pon(t, .13, x => .12 * Math.exp(-x * 32) * (Math.random() * 2 - 1)); pon(t + q / 2, .05, x => .05 * Math.exp(-x * 80) * (Math.random() * 2 - 1));
    for (const d of [0, .75]) pon(t + d * q, q * .5, x => .14 * Math.exp(-x * 5) * Math.min(1, x * 200) * (Math.sin(tau * hz(r) * x) + .3 * Math.sin(2 * tau * hz(r) * x)));
    for (let h = 0; h < 2; h++) { const m = hz(r + 24 + riff[(k * 2 + h) % 8] - 12); pon(t + h * q / 2, .3, x => .07 * Math.exp(-x * 11) * Math.min(1, x * 300) * (Math.sin(tau * m * x) + .35 * Math.sin(2 * tau * m * x))); } }
  let env = 0; for (let i = 0; i < n; i++) { env = Math.max(Math.abs(voz[i]), env * .99993); b[i] *= mz(.8, .3, Math.min(1, env * 2.5)); }        /* la música baja cuando habla */
  for (const e of E) { if (e.ini) pon(e.ini - .1, .22, x => .1 * Math.sin(Math.PI * x / .22) * (Math.random() * 2 - 1));
    if (e.rev) { for (const d of [1.2, .8, .4]) pon(e.rev - d, .08, x => .16 * Math.exp(-x * 40) * Math.sin(tau * 1100 * x)); for (const [d, m] of [[0, 84], [.09, 91]]) pon(e.rev + d, .5, x => .14 * Math.exp(-x * 7) * Math.sin(tau * hz(m) * x)); } }
  const o = Buffer.alloc(44 + n * 2); o.write('RIFF', 0); o.writeUInt32LE(36 + n * 2, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(1, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 2, 28); o.writeUInt16LE(2, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) o.writeInt16LE(Math.round(Math.tanh(b[i] * Math.min(1, (n - i) / SR / .8) + voz[i] * .85) * 32000), 44 + i * 2);
  fs.writeFileSync(ruta, o);
}
const mz = (a, b, p) => a + (b - a) * p;
(async () => {
  const b = await chromium.launch(), abre = async () => { const p = await b.newPage({ viewport: { width: W, height: H } }); await p.setContent(HTML); await p.evaluate(() => document.fonts.ready); return p; };
  const base = salida.replace(/\.mp4$/, ''), p0 = await abre(), foto = (p, r, q) => p.screenshot({ path: r, type: 'jpeg', quality: q });
  const mal = await p0.evaluate(() => E.flatMap((e, i) => { pinta(e.fin - .05); return [...S[i].children].filter(x => { const r = x.getBoundingClientRect(); return r.top < 135 || r.bottom > 1040 || r.right > 1050 || x.scrollWidth > x.clientWidth + 40; }).map(x => (i + 1) + ': ' + x.textContent.slice(0, 40)); }));
  if (mal.length) { console.error('NO CABE:', mal); process.exitCode = 1; }
  await p0.evaluate(() => pinta(.9)); await foto(p0, base + '-portada.jpg', 92);
  console.log(TOTAL.toFixed(1) + ' s;', E.map(e => (e.fin - e.ini).toFixed(1)).join(' '));
  if (vistas) { for (let i = 0; i < E.length; i++) { await p0.evaluate(t => pinta(t), E[i].fin - .35); await foto(p0, `${base}-v${i + 1}.jpg`, 70); } audio(base + '.wav'); return b.close(); }
  await Promise.all([0, 1, 2, 3].map(async w => { const p = w ? await abre() : p0; for (let f = w; f < N; f += 4) { await p.evaluate(t => pinta(t), f / FPS); await foto(p, `${tmp}/${String(f).padStart(5, '0')}.jpg`, 92); } }));
  await b.close(); audio(tmp + '/m.wav');
  corre('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', tmp + '/%05d.jpg', '-i', tmp + '/m.wav', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', salida]);
  console.log(salida, (fs.statSync(salida).size / 1e6).toFixed(1) + ' MB');
})().finally(() => fs.rmSync(tmp, { recursive: true, force: true }));
