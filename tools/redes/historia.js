// Historia dibujada para redes (1080x1920): planos cortos con personajes, subtítulos arriba y voz. Ver LEEME.md.
//   node tools/redes/historia.js <guion.js> <salida.mp4> [1 = solo una hoja con todos los planos y el audio]
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { chromium } = require('playwright');
const FPS = 30, W = 1080, H = 1920, SR = 44100, [,, entrada, salida, vistas] = process.argv;
const G = require(path.resolve(entrada)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'historia-')), base = salida.replace(/\.mp4$/, '');
const corre = (c, a, o = {}) => { const r = spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1e8, ...o }); if (r.status) { console.error(r.stderr || ''); process.exit(1); } return r.stdout; };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), mz = (a, b, p) => a + (b - a) * p;

/* ---- voz: cada bloque se dice de corrido; los planos se cortan en la primera palabra que les toca ---- */
const DV = corre('bash', [path.join(__dirname, 'prepara.sh')]).trim().split('\n').pop(), RX = /\{([^|}]*)\|([^}]*)\}/g;
const pal = x => x.split(/\s+/).filter(y => /[\p{L}\p{N}]/u.test(y)), dice = t => t.replace(RX, '$2').replace(/\*/g, '');
const P = [], textos = G.bloques.map(b => b.planos.map(p => dice(p.dice)).join(' '));
corre(DV + '/venv/bin/python', [path.join(__dirname, 'voz.py'), DV, tmp, String(G.velocidad || 1.1), G.locutora || 'Sulafat'], { input: JSON.stringify(textos), stdio: ['pipe', 'pipe', 'inherit'] });
const TW = JSON.parse(fs.readFileSync(tmp + '/tiempos.json', 'utf8')); let t = .05; const pistas = [];
G.bloques.forEach((b, i) => {
  const a = fs.readFileSync(`${tmp}/${i}.wav`), sr = a.readUInt32LE(24), n = (a.length - 44) >> 1, pcm = new Float32Array(n); for (let k = 0; k < n; k++) pcm[k] = a.readInt16LE(44 + k * 2) / 32768;
  pistas.push({ ini: t, sr, pcm }); let c = 0;
  b.planos.forEach((p, j) => { const sub = [];
    /* {106|ciento seis}: se ve lo primero y se dice lo segundo; *palabra* va en negrita */
    for (const x of pal(p.dice.replace(RX, (_, u, v) => u.replace(/ /g, '\u00a0') + '\u0001' + pal(v).length + '\u0002'))) { const m = /\u0001(\d+)\u0002/.exec(x), q = m ? +m[1] : 1, w = TW[i].slice(c, c += q); if (!w.length) continue;
      sub.push({ x: x.replace(/\u0001\d+\u0002/, '').replace(/\*/g, ''), k: /\*/.test(x) ? 1 : 0, a: +(t + w[0][1]).toFixed(3), b: +(t + w[w.length - 1][2]).toFixed(3) }); }
    P.push({ ...p, sub, ini: !P.length ? 0 : j ? sub[0].a - .06 : t - .04 }); });
  t += n / sr + (b.pausa ?? .16);
});
const TOTAL = t + (G.cola ?? 1.1); P.forEach((p, i) => p.fin = i < P.length - 1 ? P[i + 1].ini : TOTAL);
const N = Math.round(TOTAL * FPS), voz = new Float32Array(Math.ceil(TOTAL * SR) + SR);
for (const f of pistas) { const a = Math.floor(f.ini * SR), k = f.sr / SR, n = f.pcm.length; for (let i = 0; i * k < n - 2; i++) { const x = i * k, j = Math.floor(x); voz[a + i] += f.pcm[j] + (f.pcm[j + 1] - f.pcm[j]) * (x - j); } }
const SUB = P.flatMap(p => { const o = []; for (const w of p.sub) { const g = o[o.length - 1];
  (g && g.length < 5 && g.map(y => y.x).join(' ').length + w.x.length < 25 && !/[.!?:;…]$/.test(g[g.length - 1].x) ? g : (o.push([]), o[o.length - 1])).push(w); } return o; });

const HTML = `<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}body{width:${W}px;height:${H}px;overflow:hidden;background:#000;font-family:'Inter Display','Inter',sans-serif}svg{position:absolute;inset:0}text{font-family:'Inter Display','Inter',sans-serif}
#sub{position:absolute;left:30px;right:30px;top:262px;text-align:center;font-size:63px;line-height:1.2;font-weight:550;color:#f3f1f7;white-space:nowrap}#sub span{display:inline-block;margin:0 -.04em;padding:0 .09em;border-radius:12px;border:3px solid transparent}#sub .k{font-weight:850;color:#fff}#sub .on{background:#a67a10;border-color:#f3c33c;color:#fff}
#nota{position:absolute;left:60px;top:1560px;max-width:820px;font-size:27px;font-weight:550;color:#1d1020;background:rgba(255,255,255,.72);border-radius:12px;padding:7px 16px}
#firma{position:absolute;left:60px;right:60px;top:1240px;background:rgba(12,10,28,.93);border-radius:30px;padding:34px 40px;color:#fff}#firma b{display:block;font-size:62px;font-weight:850}#firma span{font-size:37px;font-weight:550;color:#ffd774}#firma i{display:block;font-style:normal;font-size:25px;line-height:1.4;margin-top:16px;color:#c6c8d8}
</style><body><svg id="e" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"></svg><div id="sub"></div><div id="nota"></div><div id="firma"><b>${esc(G.firma.nombre)}</b><span>${G.firma.titulo.map(esc).join(' · ')}</span><i>Fuentes: ${esc(G.fuentes)} Información educativa, no reemplaza una consulta médica. Voz y personajes digitales.</i></div>
<script>${fs.readFileSync(path.join(__dirname, 'dibujos.js'), 'utf8')}
const P=[${P.map(p => `{ini:${p.ini.toFixed(3)},fin:${p.fin.toFixed(3)},nota:${JSON.stringify(p.nota || '')},firma:${p.firma ? 1 : 0},w:${JSON.stringify(p.sub.map(w => +(w.a - p.ini).toFixed(3)))},f:${p.dibujo.toString()}}`).join(',\n')}],SUB=${JSON.stringify(SUB)};
const $=i=>document.getElementById(i);
/* dibujo(u, d, w): u = segundos del plano, d = duración, w[i] = segundo en que suena la palabra i del plano */
const plano=(k,t)=>{const p=P[k],u=Math.max(0,t-p.ini),d=p.fin-p.ini,z=1.015+.055*Math.min(1,u/d)+.05*Math.exp(-u*9);return'<g transform="translate(540 1000) scale('+z+') translate(-540 -1000)">'+p.f(u,d,p.w)+'</g>'};
function pinta(t){let k=P.findIndex(p=>t<p.fin);if(k<0)k=P.length-1;const p=P[k],u=t-p.ini,T=.2;let s;
  if(k&&u<T){const q=1-Math.pow(1-u/T,3),d=k%2?1:-1,v=k%3===2;const m=x=>v?'translate(0 '+x*1920+')':'translate('+x*1080+' 0)';s='<g transform="'+m(-d*q)+'">'+plano(k-1,p.ini-.001)+'</g><g transform="'+m(d*(1-q))+'">'+plano(k,t)+'</g>';}else s=plano(k,t);
  $('e').innerHTML=L.DEFS+s+'<rect width="1080" height="1920" fill="url(#vin)"/><rect width="1080" height="560" fill="url(#techo)"/>';
  const g=SUB.find((x,i)=>t>=x[0].a-.03&&t<x[x.length-1].b+.35&&!(SUB[i+1]&&t>=SUB[i+1][0].a-.03));
  $('sub').innerHTML=g?g.map((w,i)=>t<w.a-.05?'<span style="opacity:0">'+w.x+'</span>':'<span class="'+(w.k?'k ':'')+(t<(g[i+1]?g[i+1].a-.05:w.b+.1)?'on':'')+'">'+w.x+'</span>').join(' '):'';
  $('nota').style.display=p.nota&&u>.25?'':'none';$('nota').textContent=p.nota;$('firma').style.display=p.firma&&u>.5?'':'none';$('firma').style.transform='translateY('+(1-L.pop(u,.5,.4))*300+'px)';}
pinta(0);</script>`;

/* ---- música propia (pizzicato juguetón) bajo la voz, con soplos en los cortes y burbujas en los globos ---- */
function audio(ruta) {
  const n = Math.ceil(TOTAL * SR), b = new Float32Array(n), m = (G.musica || 0) % 4, q = 60 / [104, 112, 98, 108][m], tau = 6.28318, hz = x => 440 * Math.pow(2, (x - 69) / 12);
  const pon = (ini, largo, fn) => { const a = Math.max(0, Math.floor(ini * SR)), z = Math.min(n, a + Math.floor(largo * SR)); for (let i = a; i < z; i++) b[i] += fn((i - a) / SR); };
  const B = [[45, 50, 40, 45], [48, 45, 41, 43], [43, 48, 50, 43], [45, 41, 48, 40]][m], R = [[0, 3, 7, 3, 10, 7, 3, 7], [0, 4, 7, 12, 7, 4, 9, 7], [0, 7, 4, 7, 12, 7, 4, 2], [0, 3, 7, 12, 10, 7, 3, 2]][m];
  for (let k = 0; k * q < TOTAL; k++) { const t = k * q, r = B[Math.floor(k / 4) % 4];
    pon(t, .5, x => .15 * Math.exp(-x * 7) * Math.min(1, x * 250) * (Math.sin(tau * hz(k % 2 ? r + 7 : r) * x) + .4 * Math.sin(2 * tau * hz(k % 2 ? r + 7 : r) * x)));
    if (k % 2) pon(t, .05, x => .07 * Math.exp(-x * 70) * (Math.random() * 2 - 1));
    for (let h = 0; h < 2; h++) { const f = hz(r + 24 + R[(k * 2 + h) % 8]); pon(t + h * q / 2, .22, x => .075 * Math.exp(-x * 17) * Math.min(1, x * 400) * (Math.sin(tau * f * x) + .5 * Math.sin(2 * tau * f * x) + .2 * Math.sin(3 * tau * f * x))); } }
  let env = 0; for (let i = 0; i < n; i++) { env = Math.max(Math.abs(voz[i]), env * .99993); b[i] *= mz(.75, .3, Math.min(1, env * 2.5)); }
  P.forEach((p, i) => { if (i) pon(p.ini - .05, .24, x => .09 * Math.sin(Math.PI * x / .24) * (Math.random() * 2 - 1));
    for (const s of p.sonidos || []) { const [c, a] = Array.isArray(s) ? s : [s, .3];
      if (c === 'pop') pon(p.ini + a, .12, x => .2 * Math.exp(-x * 30) * Math.sin(tau * (380 + 2600 * x) * x));
      if (c === 'ding') pon(p.ini + a, .7, x => .13 * Math.exp(-x * 6) * (Math.sin(tau * 1319 * x) + .5 * Math.sin(tau * 2637 * x)));
      if (c === 'caida') pon(p.ini + a, .6, x => .13 * Math.sin(tau * (1100 * x - 750 * x * x)) * (1 - x / .6));
      if (c === 'golpe') pon(p.ini + a, .3, x => .45 * Math.exp(-x * 16) * Math.sin(tau * (90 * x - 60 * x * x)));
      if (c === 'zumbido') pon(p.ini + a, .7, x => .07 * Math.sign(Math.sin(tau * 72 * x)) * Math.sin(Math.PI * x / .7)); } });
  const o = Buffer.alloc(44 + n * 2); o.write('RIFF', 0); o.writeUInt32LE(36 + n * 2, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(1, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 2, 28); o.writeUInt16LE(2, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) o.writeInt16LE(Math.round(Math.tanh(b[i] * Math.min(1, (n - i) / SR / .8) + voz[i] * .9) * 32000), 44 + i * 2);
  fs.writeFileSync(ruta, o);
}
(async () => {
  const b = await chromium.launch(), fallos = [], abre = async () => { const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => fallos.push(e.message)); await p.setContent(HTML); await p.evaluate(() => document.fonts.ready); return p; };
  const p0 = await abre(), foto = (p, r, q) => p.screenshot({ path: r, type: 'jpeg', quality: q });
  const ancho = await p0.evaluate(() => SUB.filter(g => { pinta(g[g.length - 1].a + .01); return $('sub').scrollWidth > $('sub').clientWidth; }).map(g => g.map(w => w.x).join(' ')));
  if (ancho.length) { console.error('SUBTÍTULO MUY ANCHO:', ancho); process.exitCode = 1; }
  console.log(TOTAL.toFixed(1) + ' s,', P.length, 'planos:', P.map(p => (p.fin - p.ini).toFixed(1)).join(' '));
  await p0.evaluate(t => pinta(t), G.portada ?? Math.min(1.2, P[0].fin - .1)); await foto(p0, base + '-portada.jpg', 92);
  if (vistas) { for (let i = 0; i < P.length; i++) { await p0.evaluate(t => pinta(t), P[i].ini + (P[i].fin - P[i].ini) * .8); await foto(p0, `${tmp}/v${String(i).padStart(2, '0')}.jpg`, 80); }
    const c = Math.ceil(P.length / 2); corre('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp + '/v%02d.jpg', '-vf', `scale=300:-1,tile=${c}x2:padding=6`, '-frames:v', '1', base + '-hoja.jpg']); audio(base + '.wav'); if (fallos.length) console.error('ERRORES:', fallos); return b.close(); }
  await Promise.all([0, 1, 2, 3].map(async w => { const p = w ? await abre() : p0; for (let f = w; f < N; f += 4) { await p.evaluate(t => pinta(t), f / FPS); await foto(p, `${tmp}/${String(f).padStart(5, '0')}.jpg`, 90); } }));
  await b.close(); if (fallos.length) { console.error('ERRORES:', fallos); process.exitCode = 1; } audio(tmp + '/m.wav');
  corre('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', tmp + '/%05d.jpg', '-i', tmp + '/m.wav', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', salida]);
  console.log(salida, (fs.statSync(salida).size / 1e6).toFixed(1) + ' MB');
})().finally(() => fs.rmSync(tmp, { recursive: true, force: true }));
