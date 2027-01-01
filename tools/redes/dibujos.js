// Biblioteca de dibujos para historia.js. Corre en el navegador: cada función devuelve SVG para un lienzo de 1080x1920.
// u = segundos desde que empezó el plano. Todo es propio y paramétrico; en el guion se combina o se agrega SVG suelto.
const L = (() => {
  const li = x => Math.min(1, Math.max(0, x)), mz = (a, b, p) => a + (b - a) * p, r = Math.PI / 180;
  const pop = (u, t0 = 0, d = .35) => { const x = li((u - t0) / d); return 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2); };
  const suave = (u, t0 = 0, d = .5) => { const x = li((u - t0) / d); return x * x * (3 - 2 * x); };
  const vai = (u, f = 1, a = 1, p = 0) => Math.sin(u * f * 6.2832 + p) * a;
  const tono = (c, k) => { const n = parseInt(c.slice(1), 16); return '#' + [16, 8, 0].map(s => { const v = n >> s & 255; return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0'); }).join(''); };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const g = (x, y, s, rot, c) => `<g transform="translate(${x} ${y}) rotate(${rot || 0}) scale(${Array.isArray(s) ? s.join(' ') : s})">${c}</g>`;
  /* forma con volumen: color plano + luz de arriba a la izquierda + borde oscuro del mismo tono */
  const forma = (d, c, o = {}) => `<path d="${d}" fill="${c}"/><path d="${d}" fill="url(#vol)" stroke="${o.borde || tono(c, -.55)}" stroke-width="${o.w ?? 6}" stroke-linejoin="round"/>`;
  const caja = (x, y, w, h, q, c, o) => forma(`M${x + q} ${y}H${x + w - q}Q${x + w} ${y} ${x + w} ${y + q}V${y + h - q}Q${x + w} ${y + h} ${x + w - q} ${y + h}H${x + q}Q${x} ${y + h} ${x} ${y + h - q}V${y + q}Q${x} ${y} ${x + q} ${y}Z`, c, o);
  const elipse = (x, y, a, b, c, o) => forma(`M${x - a} ${y}A${a} ${b} 0 1 1 ${x + a} ${y}A${a} ${b} 0 1 1 ${x - a} ${y}Z`, c, o);
  const tubo = (d, c, w, luz = true) => `<path d="${d}" fill="none" stroke="${tono(c, -.55)}" stroke-width="${w + 11}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` + (luz ? `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="${w * .28}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${-w * .18} ${-w * .12})"/>` : '');
  const sombra = (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${a * .13}" fill="#000" opacity=".35"/>`;
  const texto = (t, x, y, s, c = '#fff', o = {}) => `<text x="${x}" y="${y}" font-size="${s}" fill="${c}" font-weight="${o.peso || 850}" text-anchor="${o.ancla || 'middle'}" ${o.borde ? `stroke="${o.borde}" stroke-width="${o.w || 10}" paint-order="stroke" stroke-linejoin="round"` : ''} ${o.extra || ''}>${esc(t)}</text>`;

  /* ---- caras: sirven para personas y para cualquier objeto ---- */
  function cara(o = {}) {
    const { ojos = 'normal', boca = 'sonrisa', mira = [0, 0], sep = 46, habla = 0, u = 0 } = o, c = '#1d1020'; let s = '';
    const pes = (u % 2.9) < .12 ? .1 : 1;
    for (const k of [-1, 1]) { const x = k * sep;
      if (ojos === 'feliz') s += `<path d="M${x - 24} 6Q${x} -30 ${x + 24} 6" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`;
      else if (ojos === 'dormido') s += `<path d="M${x - 24} -4Q${x} 20 ${x + 24} -4" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`;
      else if (ojos === 'lentes') { if (k === 1) s += `<path d="M-${sep + 44} -26H${sep + 44}L${sep + 34} 16Q${sep} 40 ${sep - 32} 14L8 -12H-8L-${sep - 32} 14Q-${sep} 40 -${sep + 34} 16Z" fill="#15151f" stroke="#000" stroke-width="5"/><path d="M-${sep + 20} -14l22 0l-22 24zM${sep - 14} -14l22 0l-22 24z" fill="#fff" opacity=".35"/>`; }
      else { const a = ojos === 'sorpresa' ? 32 : 27, b = ojos === 'sorpresa' ? 38 : 31;
        s += `<ellipse cx="${x}" cy="0" rx="${a}" ry="${b * pes}" fill="#fff" stroke="${c}" stroke-width="4"/>` + (pes < 1 ? '' : `<circle cx="${x + mira[0] * 11}" cy="${mira[1] * 11}" r="${ojos === 'sorpresa' ? 11 : 15}" fill="${c}"/><circle cx="${x + mira[0] * 11 + 5}" cy="${mira[1] * 11 - 6}" r="5" fill="#fff"/>`);
        if (ojos === 'cansado') s += `<path d="M${x - 31} -32H${x + 31}V-2H${x - 31}Z" fill="${o.parpado || '#d99a72'}"/><path d="M${x - 29} -2H${x + 29}" stroke="${c}" stroke-width="6"/>`;
        if (ojos === 'enojo') s += `<path d="M${x - k * 34} ${-22}L${x + k * 30} ${-48}" stroke="${c}" stroke-width="13" stroke-linecap="round"/>`;
        else if (ojos === 'pena') s += `<path d="M${x - k * 30} ${-54}L${x + k * 30} ${-38}" stroke="${c}" stroke-width="11" stroke-linecap="round"/>`;
        else if (o.cejas !== 0) s += `<path d="M${x - 26} ${ojos === 'sorpresa' ? -58 : -44}q26 -14 52 0" fill="none" stroke="${o.ceja || c}" stroke-width="10" stroke-linecap="round"/>`; } }
    const y = o.by ?? 62, h = habla ? 8 + Math.abs(Math.sin(u * 15)) * 26 : 0;
    s += h ? `<path d="M-30 ${y - 6}Q0 ${y - 14} 30 ${y - 6}Q22 ${y + h + 10} 0 ${y + h + 10}Q-22 ${y + h + 10} -30 ${y - 6}Z" fill="#6d1522" stroke="${c}" stroke-width="6"/><ellipse cx="0" cy="${y + h * .7 + 2}" rx="14" ry="${h * .28}" fill="#f0808a"/>` : {
      sonrisa: `<path d="M-30 ${y - 6}Q0 ${y + 24} 30 ${y - 6}" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`,
      grande: `<path d="M-40 ${y - 12}Q0 ${y - 2} 40 ${y - 12}Q36 ${y + 42} 0 ${y + 42}Q-36 ${y + 42} -40 ${y - 12}Z" fill="#6d1522" stroke="${c}" stroke-width="7" stroke-linejoin="round"/><ellipse cx="0" cy="${y + 28}" rx="20" ry="10" fill="#f0808a"/>`,
      o: `<ellipse cx="0" cy="${y + 6}" rx="17" ry="23" fill="#6d1522" stroke="${c}" stroke-width="7"/>`,
      dientes: `<rect x="-38" y="${y - 14}" width="76" height="34" rx="14" fill="#fff" stroke="${c}" stroke-width="7"/><path d="M-19 ${y - 12}v30M0 ${y - 12}v30M19 ${y - 12}v30M-36 ${y + 3}h72" stroke="${c}" stroke-width="4"/>`,
      plana: `<path d="M-24 ${y + 4}H24" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`,
      triste: `<path d="M-28 ${y + 16}Q0 ${y - 14} 28 ${y + 16}" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>` }[boca] || '';
    return s;
  }
  /* brazo o pierna corta de objeto, con guante blanco */
  const miembro = (x1, y1, x2, y2, c, o = {}) => { const mx = (x1 + x2) / 2 + (o.cx || 0), my = (y1 + y2) / 2 + (o.cy || 0);
    return tubo(`M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`, c, o.w || 20, false) + (o.pie ? elipse(x2 + (o.pie === 'i' ? -10 : 10), y2 + 4, 30, 18, '#ffffff', { w: 5 }) : elipse(x2, y2, 24, 24, '#ffffff', { w: 5 })); };

  /* ---- persona: origen en la base del cuello; cabeza arriba, pies en y=640 ---- */
  function persona(o = {}) {
    const { x = 540, y = 900, s = 1, piel = '#e0a078', pelo = '#2b1a16', estilo = 'corto', ropa = '#1f9e8f', pantalon = '#33508a', izq = [14, -8], der = [14, -8], rot = 0, cab = 0, u = 0, piernas = true } = o;
    const brazo = (k, [a, b], extra) => { const sx = 92 * k, sy = 48, ex = sx + Math.sin(a * r) * 150 * k, ey = sy + Math.cos(a * r) * 150, hx = ex + Math.sin(b * r) * 138 * k, hy = ey + Math.cos(b * r) * 138;
      return tubo(`M${sx} ${sy}L${ex} ${ey}L${hx} ${hy}`, o.mandil ? '#f4f8f8' : ropa, 62) + elipse(hx + Math.sin(b * r) * 30 * k, hy + Math.cos(b * r) * 30, 37, 37, piel) + (extra ? g(hx + Math.sin(b * r) * 42 * k, hy + Math.cos(b * r) * 42, 1, 0, extra) : ''); };
    const ropaC = o.mandil ? '#f4f8f8' : ropa;
    let c = '';
    if (piernas) c += [-1, 1].map(k => tubo(`M${46 * k} 300V590`, pantalon, 74) + forma(`M${46 * k - 46} 640Q${46 * k - 48} 592 ${46 * k} 590Q${46 * k + 48} 592 ${46 * k + 46} 640Z`, '#f2f2f2')).join('');
    if (estilo === 'largo') c += forma('M-132 -150C-150 -330 150 -330 132 -150C140 -40 142 30 112 70H-112C-142 30 -140 -40 -132 -150Z', tono(pelo, -.25));
    if (!o.brazosDelante) c += brazo(-1, izq, o.enIzq) + brazo(1, der, o.enDer);
    c += forma('M-52 -12C-108 0 -126 40 -124 110L-112 330H112L124 110C126 40 108 0 52 -12Z', ropaC);
    if (o.mandil) c += forma('M-40 -12L0 130L40 -12Z', '#12a594', { w: 4 }) + '<path d="M0 130V328M-44 -6C-70 90 -50 150 -22 180M44 -6C70 90 62 140 58 184" fill="none" stroke="#33454c" stroke-width="9" stroke-linecap="round"/><circle cx="58" cy="198" r="18" fill="#9fb2b8" stroke="#33454c" stroke-width="6"/>';
    else if (o.delantal) c += forma('M-70 60H70L92 330H-92Z', o.delantal, { w: 5 }) + `<path d="M-70 60L-40 -8M70 60L40 -8" stroke="${tono(o.delantal, -.3)}" stroke-width="12"/>`;
    else if (o.chaleco) c += forma('M-52 -10L-118 60L-110 330H-16V40ZM52 -10L118 60L110 330H16V40Z', '#ff8a1f', { w: 5 }) + '<path d="M-113 190H-16M16 190H113" stroke="#f5f0a8" stroke-width="26"/>';
    else c += `<path d="M-50 -10Q0 34 50 -10" fill="none" stroke="${tono(ropa, -.35)}" stroke-width="14" stroke-linecap="round"/>`;
    let k = forma('M-34 -50H34V-4Q0 24 -34 -4Z', tono(piel, -.14), { w: 4 }) + elipse(-116, -138, 20, 28, piel) + elipse(116, -138, 20, 28, piel) + forma('M-114 -160C-114 -290 114 -290 114 -160C116 -76 62 -32 0 -32C-62 -32 -116 -76 -114 -160Z', piel);
    k += '<ellipse cx="-70" cy="-98" rx="22" ry="13" fill="#e8604c" opacity=".3"/><ellipse cx="70" cy="-98" rx="22" ry="13" fill="#e8604c" opacity=".3"/>' + `<path d="M-6 -126Q-14 -106 8 -108" fill="none" stroke="${tono(piel, -.35)}" stroke-width="7" stroke-linecap="round"/>`;
    k += g(0, -150, .92, 0, cara({ u, ceja: pelo, parpado: tono(piel, -.1), ...o.cara, by: 76 }));
    const H = { corto: 'M-122 -168C-136 -300 -60 -326 10 -322C96 -322 138 -270 120 -166C104 -206 92 -222 70 -232C20 -206 -60 -210 -96 -222C-112 -206 -116 -190 -122 -168Z',
      largo: 'M-124 -150C-140 -300 -60 -330 6 -326C90 -328 144 -280 124 -150C118 -210 92 -240 42 -256C0 -214 -88 -206 -124 -150Z',
      mono: 'M-122 -168C-138 -300 -60 -322 0 -322C60 -322 138 -300 122 -168C108 -214 60 -246 0 -246C-60 -246 -108 -214 -122 -168Z' }[estilo === 'casco' ? 'corto' : estilo];
    if (estilo === 'mono') k = elipse(0, -346, 46, 42, pelo) + k;
    if (H) k += forma(H, pelo);
    if (estilo === 'casco') k += forma('M-134 -206C-134 -350 134 -350 134 -206Z', '#ffc928') + caja(-152, -222, 304, 30, 15, '#ffc928') + '<path d="M-22 -312Q0 -320 22 -312V-226H-22Z" fill="#e5a900"/>';
    if (o.gorra) k += forma('M-124 -214C-130 -336 130 -336 124 -214Z', o.gorra) + forma('M-136 -222H136Q150 -186 96 -184H-96Q-150 -186 -136 -222Z', tono(o.gorra, -.4)) + elipse(0, -262, 24, 24, '#ffd23f', { w: 5 });
    if (o.gorro) k += forma('M-122 -210C-130 -340 130 -340 122 -210Z', o.gorro) + caja(-126, -232, 252, 34, 12, o.gorro);
    c += `<g transform="rotate(${cab} 0 -30)">${k}</g>`;
    if (o.brazosDelante) c += brazo(-1, izq, o.enIzq) + brazo(1, der, o.enDer);
    return (piernas ? sombra(x, y + 646 * s, 170 * s) : '') + g(x, y, s, rot, c);
  }

  /* ---- mano grande (palma): origen en el centro de la palma ---- */
  const DEDOS = { menique: [-118, -96, -176, -262, 62], anular: [-52, -128, -72, -350, 70], medio: [18, -136, 24, -388, 72], indice: [88, -118, 122, -338, 70], pulgar: [104, 62, 246, -62, 76] };
  function mano(o = {}) {
    const { x = 540, y = 1100, s = 1, rot = 0, piel = '#e6a67e', manga = '#3e5fb0', u = 0, dedos = {} } = o; let c = '';
    c += tubo('M-6 150V700', piel, 190) + caja(-128, 380, 244, 420, 26, manga) + caja(-140, 360, 268, 74, 30, tono(manga, .18));
    for (const k of ['pulgar', 'menique', 'anular', 'medio', 'indice']) { const [a, b, e, f, w] = DEDOS[k], D = dedos[k] || {}, m = D.mueve || [0, 0], X = e + m[0], Y = f + m[1];
      c += tubo(`M${a} ${b}L${X} ${Y}`, D.color || piel, w);
      if (D.mitad) c += `<path d="M${a + w * .22} ${b}L${X + w * .22} ${Y}" stroke="${D.mitad}" stroke-width="${w * .48}" stroke-linecap="round" opacity="${D.op ?? 1}"/>`; }
    c += forma('M-150 -90Q-154 -150 -90 -150H70Q128 -150 130 -90Q140 20 106 120Q92 186 20 190H-40Q-116 184 -134 90Z', piel) + `<path d="M108 -40Q40 -20 30 120M-120 -50Q-20 -90 92 -66" fill="none" stroke="${tono(piel, -.3)}" stroke-width="7" stroke-linecap="round" opacity=".6"/>`;
    for (const k in dedos) if (dedos[k].cara) { const [, , e, f] = DEDOS[k], m = dedos[k].mueve || [0, 0]; c += g(e + m[0], f + m[1] + 14, .42, 0, cara({ u, sep: 36, by: 50, ...dedos[k].cara })); }
    return g(x, y, s, rot, c + (o.encima || ''));
  }
  /* objeto con vida: silueta + cara + brazos y piernas */
  const vivo = (o, cuerpo) => { const { x = 540, y = 1000, s = 1, rot = 0, u = 0, c = '#888' } = o; let m = '';
    if (o.piernas) m += miembro(-44, o.piernas, -48, o.piernas + 92, o.cm || c, { pie: 'i' }) + miembro(44, o.piernas, 48, o.piernas + 92, o.cm || c, { pie: 'd' });
    for (const [k, b] of [[-1, o.izq], [1, o.der]]) if (b) m += miembro(k * (o.hombro || 110), b[2] ?? 30, k * b[0], b[1], o.cm || c, { cx: k * 30, cy: 20 });
    return (o.piernas ? sombra(x, y + (o.piernas + 112) * s, 120 * s) : '') + g(x, y, s, rot, m + cuerpo + g(o.cx || 0, o.cy || 0, o.ce || 1, 0, cara({ u, ...o.cara }))); };
  const nervio = o => vivo({ c: '#ffd23f', hombro: 74, ...o }, `<g stroke-linecap="round" fill="none"><path d="M-30 -130Q-70 -200 -40 -250M0 -140Q10 -220 0 -280M30 -130Q70 -200 44 -250" stroke="#8a6200" stroke-width="27"/><path d="M-30 -130Q-70 -200 -40 -250M0 -140Q10 -220 0 -280M30 -130Q70 -200 44 -250" stroke="#ffe27a" stroke-width="16"/></g>` + forma('M-86 -70C-86 -150 86 -150 86 -70L78 130C76 186 -76 186 -78 130Z', '#ffd23f'));
  /* tendón: una cuerda trenzada con las puntas amarradas */
  const tendon = o => vivo({ c: '#8fd6cf', hombro: 70, ...o }, forma('M-66 -214L-84 -262M-22 -214V-270M22 -214V-270M66 -214L84 -262', o.c || '#8fd6cf', { w: 20 }) + forma('M-78 -200H78C62 -100 62 100 78 210H-78C-62 100 -62 -100 -78 -200Z', o.c || '#8fd6cf') + `<g fill="none" stroke="${tono(o.c || '#8fd6cf', -.4)}" stroke-width="7" stroke-linecap="round" opacity=".55"><path d="M-64 -120Q0 -150 62 -176M-62 196Q0 170 64 140M-58 -150L-30 -176M30 196L60 176"/></g>` + caja(-88, -222, 176, 40, 14, '#e2b04a', { w: 5 }) + caja(-88, 184, 176, 40, 14, '#e2b04a', { w: 5 }));
  const reloj = o => vivo({ c: '#e84a5f', hombro: 150, ...o }, elipse(-96, -176, 46, 40, '#c9a227') + elipse(96, -176, 46, 40, '#c9a227') + elipse(0, 0, 176, 176, '#e84a5f') + elipse(0, 0, 140, 140, '#fff8ec', { w: 5 }) + [...Array(12)].map((_, i) => `<path d="M0 -126V-108" stroke="#1d1020" stroke-width="8" transform="rotate(${i * 30})"/>`).join(''));
  const laptop = o => vivo({ c: '#5b6b86', hombro: 190, ...o }, caja(-200, -170, 400, 280, 26, '#5b6b86') + caja(-176, -146, 352, 232, 14, '#a8dcf5', { w: 4 }) + forma('M-240 112H240L214 156H-214Z', '#8b9ab3'));
  const taza = o => vivo({ c: '#e8553d', hombro: 120, ...o }, `<path d="M118 -50C210 -60 210 90 112 84" fill="none" stroke="#7c2417" stroke-width="44"/><path d="M118 -50C210 -60 210 90 112 84" fill="none" stroke="#e8553d" stroke-width="28"/>` + forma('M-130 -130H130L112 120Q104 160 60 160H-60Q-104 160 -112 120Z', '#e8553d') + elipse(0, -130, 130, 30, '#4a2413'));
  const almohada = o => vivo({ c: '#dfe8f5', hombro: 210, ...o }, forma('M-250 -140Q0 -176 250 -140Q216 0 250 150Q0 186 -250 150Q-216 0 -250 -140Z', '#eef3fb') + '<path d="M-250 -140l44 44M250 -140l-44 44M-250 150l44 -44M250 150l-44 -44" stroke="#9aa9c2" stroke-width="7" stroke-linecap="round"/>');

  const corazon = o => vivo({ c: '#e8364f', hombro: 150, ...o }, '<path d="M-40 -150C-60 -210 -20 -240 -10 -270M40 -146C60 -200 110 -200 130 -230" fill="none" stroke="#7d1526" stroke-width="40" stroke-linecap="round"/><path d="M-40 -150C-60 -210 -20 -240 -10 -270M40 -146C60 -200 110 -200 130 -230" fill="none" stroke="#f58a9a" stroke-width="24" stroke-linecap="round"/>' + forma('M0 190C-190 70 -210 -60 -150 -130C-100 -184 -30 -160 0 -96C30 -160 100 -184 150 -130C210 -60 190 70 0 190Z', '#e8364f'));
  const celular = o => vivo({ c: '#2a2d3e', hombro: 140, ...o }, caja(-150, -260, 300, 520, 44, '#2a2d3e') + caja(-128, -232, 256, 464, 24, o.pantalla || '#7fd4ff', { w: 4 }) + '<rect x="-36" y="-250" width="72" height="12" rx="6" fill="#0c0d16"/>' + (o.corbata ? forma('M-22 100H22L12 132H-12ZM-12 132H12L30 222L0 250L-30 222Z', '#d8343f', { w: 5 }) : ''));
  const puma = (o = {}) => { const { x = 540, y = 1000, s = 1, rot = 0, u = 0 } = o, c = '#d9964a'; return g(x, y, s, rot,
    (o.cuerpo === false ? '' : tubo('M150 260C330 250 330 90 290 20', c, 44) + forma('M-150 90C-200 330 -150 420 0 420C150 420 200 330 150 90Z', c) + forma('M-76 170Q0 120 76 170Q90 380 0 400Q-90 380 -76 170Z', '#f6dcb4', { w: 4 }) + elipse(-90, 420, 62, 34, c) + elipse(90, 420, 62, 34, c)) +
    forma('M-190 -110L-196 -230L-90 -190ZM190 -110L196 -230L90 -190Z', c) + forma('M-200 -40C-210 -190 210 -190 200 -40C196 90 110 150 0 150C-110 150 -196 90 -200 -40Z', c) + forma('M-96 60C-96 6 96 6 96 60C96 120 60 142 0 142C-60 142 -96 120 -96 60Z', '#f6dcb4', { w: 4 }) + '<path d="M-26 22H26L0 50Z" fill="#3a1a1a"/><path d="M-100 60l-90 -14M-100 80l-90 14M100 60l90 -14M100 80l90 14" stroke="#3a1a1a" stroke-width="6" stroke-linecap="round"/>' +
    g(0, -44, 1.15, 0, cara({ u, sep: 72, by: 104, cejas: 1, ...o.cara })) + (o.corbata ? forma('M-30 158H30L18 196H-18ZM-18 196H18L42 318L0 356L-42 318Z', '#2f6fd6', { w: 6 }) + forma('M-70 146L-4 168L-60 212ZM70 146L4 168L60 212Z', '#fff', { w: 5 }) : '')); };
  const lechuza = o => vivo({ c: '#8a6242', hombro: 130, ...o }, forma('M-150 -150L-176 -250L-70 -200H70L176 -250L150 -150C190 60 130 210 0 210C-130 210 -190 60 -150 -150Z', '#8a6242') + forma('M-80 40Q0 0 80 40Q90 180 0 196Q-90 180 -80 40Z', '#e6c9a0', { w: 4 }) + elipse(-70, -70, 76, 80, '#f1dcb8', { w: 5 }) + elipse(70, -70, 76, 80, '#f1dcb8', { w: 5 }) + '<path d="M-18 -20H18L0 22Z" fill="#f2a32e" stroke="#7a4a10" stroke-width="5" stroke-linejoin="round"/>');
  /* recibo que sale de un sobre: texto y monto */
  const recibo = (x, y, s, rot, t, u = 0) => g(x, y, s, rot, caja(-150, -210, 300, 380, 10, '#fffdf4', { w: 5 }) + texto('RECIBO', 0, -150, 44, '#d8343f') + '<path d="M-120 -126H120M-120 20H120M-120 54H60" stroke="#c9c3b4" stroke-width="8"/>' + t.split('\n').map((l, i) => texto(l, 0, -70 + i * 50, 42, '#1d1020')).join('') + forma('M-190 60H190V260H-190Z', '#f2c14e') + '<path d="M-190 60L0 190L190 60" fill="none" stroke="#8a6200" stroke-width="8" stroke-linejoin="round"/>');
  const sirena = (x, y, s, u, on = true) => g(x, y, s, 0, (on ? `<g transform="rotate(${u * 320})"><path d="M0 0L-760 -240V240ZM0 0L760 -240V240Z" fill="#ff3b30" opacity=".28"/></g>` : '') + forma('M-80 50V-30A80 80 0 0 1 80 -30V50Z', on && Math.sin(u * 14) > 0 ? '#ff6a5e' : '#c4202b') + caja(-110, 46, 220, 44, 10, '#3a3f52'));
  /* ---- escenarios ---- */
  const ventana = (x, y, s = 1) => g(x, y, s, 0, caja(-130, -150, 260, 300, 8, '#f3ead9') + '<rect x="-110" y="-130" width="220" height="260" fill="#1a2359"/><circle cx="46" cy="-64" r="30" fill="#fff3c4"/><g fill="#fff"><circle cx="-70" cy="-90" r="4"/><circle cx="-30" cy="-30" r="3"/><circle cx="80" cy="10" r="4"/></g><path d="M-110 130L-50 40L0 100L50 30L110 130Z" fill="#0d1440"/><path d="M0 -130V130M-110 0H110" stroke="#f3ead9" stroke-width="14"/>');
  const lampara = (x, y) => `<path d="M${x} 0V${y}" stroke="#1b1320" stroke-width="8"/><path d="M${x - 130} ${y + 60}L${x - 470} 1920H${x + 470}L${x + 130} ${y + 60}Z" fill="url(#cono)"/>` + forma(`M${x - 130} ${y + 64}C${x - 120} ${y - 40} ${x + 120} ${y - 40} ${x + 130} ${y + 64}Z`, '#f2b632');
  const estante = (x, y) => caja(x, y, 300, 22, 6, '#6b3d22') + [['#d84b55', 20], ['#f0b93a', 92], ['#3fa38c', 164], ['#7c5bd6', 232]].map(([c, a]) => caja(x + a, y - 74, 52, 74, 10, c, { w: 4 }) + `<rect x="${x + a - 2}" y="${y - 84}" width="56" height="16" rx="5" fill="#f5ead6"/>`).join('');
  const cuadro = (x, y) => caja(x, y, 200, 160, 8, '#7a4a25') + `<rect x="${x + 18}" y="${y + 18}" width="164" height="124" fill="#9bd7ea"/><path d="M${x + 18} ${y + 142}l60 -70l40 40l26 -26l38 56z" fill="#3c8f5f"/>`;
  function fondo(t, u = 0) {
    const base = (a, b, piso, y = 1500) => `<rect x="-60" y="-60" width="1200" height="2040" fill="${a}"/><rect x="-60" y="-60" width="1200" height="2040" fill="url(#caida)"/>` + (b || '') + (piso ? `<rect x="-60" y="${y}" width="1200" height="520" fill="${piso}"/><rect x="-60" y="${y}" width="1200" height="520" fill="url(#caida2)"/><rect x="-60" y="${y - 20}" width="1200" height="24" fill="${tono(piso, .18)}"/>` : '');
    const rayas = c => [...Array(12)].map((_, i) => `<path d="M${i * 100 - 30} -60V1980" stroke="${c}" stroke-width="34" opacity=".25"/>`).join('');
    const ladrillo = c => [...Array(20)].map((_, i) => `<path d="M-60 ${i * 82}H1140${[...Array(7)].map((_, j) => `M${j * 190 + (i % 2) * 95 - 60} ${i * 82}v82`).join('')}" stroke="${c}" stroke-width="5" fill="none" opacity=".4"/>`).join('');
    const F = {
      cuarto: () => base('#2b2f74', rayas('#353a8a') + ventana(220, 620) + cuadro(760, 520), '#251a3f'),
      oficina: () => base('#1f5f6b', `<path d="M-60 1120H1140" stroke="#17474f" stroke-width="14"/>` + ventana(230, 640) + estante(700, 720) + lampara(560, 300), '#4a2d1e'),
      taller: () => base('#7b3b2a', ladrillo('#4f2318') + estante(70, 700) + estante(710, 760) + lampara(540, 280), '#3d2418'),
      teatro: () => base('#a31f33', [...Array(11)].map((_, i) => `<path d="M${i * 108 - 40} -60V1980" stroke="#6d1020" stroke-width="40" opacity=".55"/>`).join('') + lampara(540, -120), '#8a5527', 1480),
      consultorio: () => base('#2d8f86', cuadro(90, 560) + g(840, 640, 1, 0, caja(-120, -150, 240, 300, 12, '#f7fbfb') + '<path d="M0 -70V50M-60 -10H60" stroke="#e23d4b" stroke-width="44"/>') + lampara(540, 260), '#1d5b57'),
      playa: () => `<rect x="-60" y="-60" width="1200" height="2040" fill="#ff9a5a"/><rect x="-60" y="-60" width="1200" height="1100" fill="url(#caida)" opacity=".5"/><circle cx="780" cy="720" r="130" fill="#ffe08a"/><rect x="-60" y="980" width="1200" height="420" fill="#1c8fb0"/>` + [0, 1, 2].map(i => `<path d="M${-120 + vai(u, .25, 30, i)} ${1060 + i * 100}q60 -26 120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0t120 0" fill="none" stroke="#bdeaf2" stroke-width="10" opacity=".6"/>`).join('') + '<path d="M-60 1390Q500 1320 1140 1400V1980H-60Z" fill="#f0cb83"/>',
      tunel: () => base('#5a2a6e', `<circle cx="540" cy="1050" r="820" fill="#7a3b8e" opacity=".5"/><circle cx="540" cy="1050" r="560" fill="#9a52ab" opacity=".4"/>`),
      calle: () => base('#33406e', `<path d="M-60 1180V700H150V820H330V620H560V860H760V680H980V800H1140V1180Z" fill="#222b52"/>` + [...Array(14)].map((_, i) => `<rect x="${(i * 173) % 1000 + 20}" y="${860 + (i * 97) % 260}" width="34" height="44" fill="#ffd774" opacity=".7"/>`).join(''), '#3a3a46', 1380) };
    return (F[t] || F.oficina)();
  }
  /* ---- globo de diálogo y tarjeta de fuente ---- */
  function globo(t, x, y, u, t0 = .3, o = {}) { const p = pop(u, t0, .3); if (u < t0) return ''; const s = o.s || 58, ls = t.split('\n'), w = Math.max(...ls.map(a => a.length)) * s * .56 + 70, h = ls.length * s * 1.15 + 44, [cx, cy] = o.cola || [0, h / 2 + 60], c = o.color || '#fff';
    return g(x, y, p * (1 + vai(u, 1.2, .012)), vai(u, .8, 1.5), `<g filter="url(#som)"><path d="M${Math.max(-w / 2 + 40, Math.min(w / 2 - 70, cx - 20))} ${cy > 0 ? h / 2 - 8 : -h / 2 + 8}L${cx} ${cy}L${Math.max(-w / 2 + 80, Math.min(w / 2 - 30, cx + 24))} ${cy > 0 ? h / 2 - 8 : -h / 2 + 8}Z" fill="${c}"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(46, h / 2)}" fill="${c}"/></g>` + ls.map((a, i) => texto(a, 0, -h / 2 + 22 + s * .9 + i * s * 1.15, s, o.tinta || '#1d1020', { peso: 800 })).join('')); }
  function ficha(a, b, c, u, t0 = .4, y = 1440) { const p = suave(u, t0, .4); if (u < t0) return ''; return g(mz(-700, 70, p), y, 1, 0, `<rect width="720" height="172" rx="18" fill="#14141f" opacity=".94"/><rect width="12" height="172" rx="6" fill="#ff8a5c"/>` + texto(a.toUpperCase(), 40, 46, 26, '#ffb08f', { ancla: 'start', peso: 750 }) + texto(b, 40, 100, 44, '#fff', { ancla: 'start' }) + texto(c, 40, 146, 26, '#b9bccb', { ancla: 'start', peso: 500 })); }
  const zzz = (x, y, u) => [0, 1, 2].map(i => { const p = (u * .5 + i / 3) % 1; return texto('Z', x + p * 90 + vai(u, .6, 14, i), y - p * 220, 40 + p * 50, '#dfe7ff', { extra: `opacity="${Math.sin(p * 3.14)}"` }); }).join('');
  const arcos = (x, y, u, c = '#fff') => [0, 1].map(i => `<path d="M${x - 70 - i * 34} ${y - 50}q-34 50 0 100M${x + 70 + i * 34} ${y - 50}q34 50 0 100" fill="none" stroke="${c}" stroke-width="11" stroke-linecap="round" opacity="${.35 + .65 * Math.abs(Math.sin(u * 14 + i))}"/>`).join('');
  const DEFS = `<defs><linearGradient id="vol" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#14061e" stop-opacity=".34"/></linearGradient>
<linearGradient id="caida" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05030f" stop-opacity=".6"/><stop offset=".45" stop-color="#05030f" stop-opacity="0"/><stop offset="1" stop-color="#05030f" stop-opacity=".45"/></linearGradient>
<linearGradient id="caida2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>
<linearGradient id="cono" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".4"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></linearGradient>
<radialGradient id="vin" cx=".5" cy=".52" r=".75"><stop offset=".55" stop-color="#05030f" stop-opacity="0"/><stop offset="1" stop-color="#05030f" stop-opacity=".62"/></radialGradient>
<linearGradient id="techo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05030f" stop-opacity=".92"/><stop offset=".62" stop-color="#05030f" stop-opacity=".72"/><stop offset="1" stop-color="#05030f" stop-opacity="0"/></linearGradient>
<filter id="som" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-opacity=".4"/></filter></defs>`;
  return { li, mz, pop, suave, vai, tono, g, forma, caja, elipse, tubo, sombra, texto, cara, miembro, persona, mano, vivo, nervio, tendon, reloj, laptop, taza, almohada, corazon, celular, puma, lechuza, recibo, sirena, ventana, lampara, estante, cuadro, fondo, globo, ficha, zzz, arcos, DEFS };
})();
