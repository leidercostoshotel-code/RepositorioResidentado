// Genera un video vertical (1080x1920) para redes a partir de un guion JSON.
//   node tools/redes/video.js <guion.json> <salida.mp4> [solo-vistas]
// El nombre y el título van en el guion ("firma"), no en este archivo.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { chromium } = require('playwright');
const FPS = 30, W = 1080, H = 1920;
const [,, entrada, salida, vistas] = process.argv;
const G = JSON.parse(fs.readFileSync(entrada, 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*(.+?)\*/g, '<b>$1</b>');
let t0 = 0;
const E = G.escenas.map(e => { const x = { ...e, ini: t0, fin: t0 + e.seg }; t0 += e.seg; return x; });
const TOTAL = t0;

const cuerpo = e => {
  const ico = e.icono ? `<div class="ico a">${e.icono}</div>` : '';
  const tit = `<h1 class="a">${esc(e.titulo)}</h1>`;
  const txt = e.texto ? `<p class="a">${esc(e.texto)}</p>` : '';
  const li = e.lista ? `<ul class="${e.tipo}">${e.lista.map(x => `<li class="a"><i>${{ no: '✕', alerta: '!' }[e.tipo] || '✓'}</i><span>${esc(x)}</span></li>`).join('')}</ul>` : '';
  const pie = e.pie ? `<div class="pie a">${esc(e.pie)}</div>` : '';
  const firma = e.tipo === 'cierre' ? `<div class="firma a"><b>${esc(G.firma.nombre)}</b>${G.firma.titulo.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="fuente a">Fuentes: ${esc(G.fuentes_cortas)}<br>Información educativa. No reemplaza una consulta médica.</div>` : '';
  const paso = e.paso ? `<div class="paso a">${e.paso}</div>` : '';
  return `<section class="${e.tipo}">${e.tipo === 'gancho' ? `<div class="tema a">${esc(G.etiqueta)}</div>` : ''}${paso || ico}${tit}${txt}${li}${pie}${firma}${paso ? ico.replace('ico', 'ico abajo') : ''}</section>`;
};
const HTML = `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;overflow:hidden;background:#f6f1e7;color:#12312e;font-family:'Inter Display','Inter',sans-serif}
#fondo{position:absolute;inset:0;transition:none}
.bola{position:absolute;border-radius:50%}
#barra{position:absolute;top:130px;left:80px;right:80px;display:flex;gap:10px}
#barra i{flex:1;height:8px;border-radius:4px;background:rgba(128,150,146,.45);overflow:hidden}#barra i u{display:block;height:100%;background:currentColor;border-radius:4px}
#marca{position:absolute;left:80px;right:200px;bottom:330px;font-size:32px;font-weight:600;opacity:.75}
section{position:absolute;left:80px;right:80px;top:210px;bottom:420px;display:flex;flex-direction:column;justify-content:center;gap:44px}
h1{font-size:104px;line-height:1.04;font-weight:800;letter-spacing:-2.5px;text-wrap:balance}
p{font-size:54px;line-height:1.35;font-weight:500;text-wrap:pretty}p b,li b{font-weight:800}
.tema{align-self:flex-start;font-size:36px;font-weight:700;padding:16px 30px;border-radius:14px;background:#ffd166;color:#12312e}
.ico{font-size:230px;line-height:1.1;font-family:'Noto Color Emoji'}.ico.abajo{font-size:210px;align-self:flex-end}
.paso{width:130px;height:130px;border-radius:50%;background:#0f766e;color:#fff;font-size:76px;font-weight:800;display:flex;align-items:center;justify-content:center}
ul{list-style:none;display:flex;flex-direction:column;gap:26px}
li{display:flex;align-items:center;gap:30px;font-size:52px;line-height:1.25;font-weight:600;background:#fff;border-radius:26px;padding:30px 34px}
li i{flex:none;width:68px;height:68px;border-radius:50%;background:#0f766e;color:#fff;font-style:normal;font-size:40px;font-weight:800;display:flex;align-items:center;justify-content:center}
.no li i,.alerta li i{background:#c8371b}
.pie{font-size:50px;font-weight:800;padding:32px 36px;border-radius:26px;background:#12312e;color:#fff;text-align:center}
.gancho h1{font-size:128px}.gancho,.cierre{color:#fff}.gancho .ico{font-size:280px}
.cierre h1{font-size:92px}.firma{border-top:4px solid #ffd166;padding-top:36px;display:flex;flex-direction:column;gap:8px}
.firma b{font-size:60px;font-weight:800}.firma span{font-size:40px;font-weight:500}
.fuente{font-size:28px;line-height:1.45;opacity:.85}
</style><body><div id="fondo"></div><div class="bola" id="b1"></div><div class="bola" id="b2"></div>
<div id="barra">${E.map(() => '<i><u></u></i>').join('')}</div>${E.map(cuerpo).join('')}<div id="marca">${esc(G.firma.nombre)}</div>
<script>const E=${JSON.stringify(E.map(({ ini, fin, tipo }) => ({ ini, fin, tipo })))};
const C={gancho:['#0b4f4a','#0f766e','#ffffff'],cierre:['#0b4f4a','#0f766e','#ffffff'],no:['#fbe9e2','#f6d3c6','#12312e'],si:['#f6f1e7','#e3efe9','#12312e'],alerta:['#fff3d1','#ffe39a','#12312e']};
const S=[...document.querySelectorAll('section')],U=[...document.querySelectorAll('#barra u')],$=i=>document.getElementById(i);
const sale=x=>1-Math.pow(1-Math.min(1,Math.max(0,x)),3);
function pinta(t){
  let k=E.findIndex(e=>t<e.fin);if(k<0)k=E.length-1;const e=E[k],c=C[e.tipo]||C.si;
  document.body.style.color=c[2];$('fondo').style.background=c[0];$('marca').style.color=c[2];$('marca').style.display=e.tipo==='cierre'?'none':'';
  $('b1').style.cssText+=';width:900px;height:900px;background:'+c[1]+';left:'+(520+40*Math.sin(t*.5))+'px;top:'+(-420+30*Math.cos(t*.4))+'px';
  $('b2').style.cssText+=';width:620px;height:620px;background:'+c[1]+';left:'+(-300+30*Math.cos(t*.45))+'px;top:'+(1480+36*Math.sin(t*.35))+'px';
  U.forEach((u,i)=>u.style.width=(i<k?100:i>k?0:(t-e.ini)/(e.fin-e.ini)*100)+'%');
  document.getElementById('barra').style.color=c[2];
  S.forEach((s,i)=>{s.style.display=i===k?'':'none';if(i!==k)return;
    const fuera=k<E.length-1?sale((t-(e.fin-.28))/.28):0;
    [...s.querySelectorAll('.a')].forEach((a,j)=>{
      const p=(k===0&&j<3)?1:sale((t-e.ini-.08-j*.22)/.5);        /* el primer cuadro ya se lee: es la portada */
      a.style.opacity=p*(1-fuera);
      a.style.transform='translateY('+((1-p)*70-fuera*50)+'px)'+(a.classList.contains('ico')?' rotate('+3*Math.sin(t*2.2)+'deg)':'');});});
}
pinta(0);</script>`;

// Música original generada aquí (sin derechos de terceros): acordes suaves con arpegio.
function musica(ruta) {
  const sr = 44100, n = Math.ceil(TOTAL * sr), b = new Float32Array(n), dur = 2.4;
  const ac = [[220, 277.18, 329.63, 440], [174.61, 220, 261.63, 349.23], [196, 246.94, 293.66, 392], [164.81, 207.65, 246.94, 329.63]];
  const nota = (f, ini, largo, vol, cae) => { const a = Math.floor(ini * sr), z = Math.min(n, a + Math.floor(largo * sr));
    for (let i = a; i < z; i++) { const t = (i - a) / sr, env = Math.min(1, t * (cae ? 120 : 2)) * (cae ? Math.exp(-t * 4.5) : Math.min(1, (largo - t) * 2));
      b[i] += vol * env * (Math.sin(6.28318 * f * t) + .25 * Math.sin(12.56637 * f * t)); } };
  for (let c = 0; c * dur < TOTAL; c++) { const A = ac[(c + (G.musica || 0)) % 4];
    A.forEach(f => nota(f / 2, c * dur, dur + .4, .05));
    for (let k = 0; k < 8; k++) nota(A[[0, 2, 1, 3, 2, 3, 1, 2][k]] * 2, c * dur + k * dur / 8, 1, .075, true); }
  const o = Buffer.alloc(44 + n * 2);
  o.write('RIFF', 0); o.writeUInt32LE(36 + n * 2, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(1, 22);
  o.writeUInt32LE(sr, 24); o.writeUInt32LE(sr * 2, 28); o.writeUInt16LE(2, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const f = Math.min(1, i / sr, (n - i) / sr / 1.5); o.writeInt16LE(Math.max(-1, Math.min(1, b[i] * f)) * 32000, 44 + i * 2); }
  fs.writeFileSync(ruta, o);
}
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'redes-')), b = await chromium.launch();
  const abre = async () => { const p = await b.newPage({ viewport: { width: W, height: H } }); await p.setContent(HTML); await p.evaluate(() => document.fonts.ready); return p; };
  const base = salida.replace(/\.mp4$/, '');
  const p0 = await abre();
  /* nada debe salirse de la zona visible */
  const mal = await p0.evaluate(() => E.flatMap((e, i) => { pinta(e.fin - .4); const s = S[i];
    return [...s.children].filter(x => { const r = x.getBoundingClientRect(); return r.top < 190 || r.bottom > 1540 || r.right > 1040 || x.scrollWidth > x.clientWidth + 2; }).map(x => (i + 1) + ': ' + x.textContent.slice(0, 40)); }));
  if (mal.length) { console.error('NO CABE:', mal); process.exitCode = 1; }
  await p0.evaluate(() => pinta(0)); await p0.screenshot({ path: base + '-portada.jpg', quality: 92, type: 'jpeg' });
  if (vistas) { for (let i = 0; i < E.length; i++) { await p0.evaluate(t => pinta(t), E[i].fin - .4); await p0.screenshot({ path: `${base}-v${i + 1}.jpg`, type: 'jpeg', quality: 70 }); } await b.close(); return; }
  const N = Math.round(TOTAL * FPS), T = 4;
  await Promise.all([...Array(T)].map(async (_, w) => { const p = w ? await abre() : p0;
    for (let f = w; f < N; f += T) { await p.evaluate(t => pinta(t), f / FPS); await p.screenshot({ path: `${tmp}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); } }));
  await b.close(); musica(tmp + '/m.wav');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', tmp + '/%05d.jpg', '-i', tmp + '/m.wav', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', salida], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true }); if (r.status) process.exit(1);
  console.log(salida, TOTAL + ' s', (fs.statSync(salida).size / 1e6).toFixed(1) + ' MB');
})();
