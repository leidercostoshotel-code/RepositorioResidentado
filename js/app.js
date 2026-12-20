/* El banco ya no es una constante del archivo: llega de la nube cuando la
   licencia lo autoriza, y solo entonces se arma todo lo que depende de el.
   Mientras BANK siga viniendo incrustado arriba sirve de respaldo, para no
   dejar sin app a nadie durante la mudanza; el dia que se ejecute
   tools/quitar-banco.py ese respaldo desaparece y sin licencia no hay nada. */
let AREAS=[], ALL=[], TOTAL=0, ACOUNT={};

function allQs(){const out=[];for(const a of AREAS){for(const sp in BANK[a]){for(const q of BANK[a][sp]){out.push({...q,area:a,sp});}}}return out;}
function montaBanco(b){
  BANK=b;
  AREAS=Object.keys(BANK);
  ALL=allQs();
  TOTAL=ALL.length;
  PORID=null;              /* el indice por id se rehace con el banco nuevo */
  ACOUNT=areaCounts();
}

const LS='rm_conareme_v1';
function loadStats(){try{return JSON.parse(localStorage.getItem(LS))||null}catch(e){return null}}
function blankStats(){return{lifeSeen:0,lifeOk:0,bestStreak:0,bySp:{},xp:0,badges:[],exams:0,perfect:0,
  srs:{},dias:{},meta:20,rachaDias:0,rachaMax:0,ultimoCompleto:null}}
let STATS=Object.assign(blankStats(),loadStats()||{});
if(!Array.isArray(STATS.badges))STATS.badges=[];
if(typeof STATS.xp!=='number')STATS.xp=0;
if(!STATS.srs||typeof STATS.srs!=='object')STATS.srs={};
if(!STATS.dias||typeof STATS.dias!=='object')STATS.dias={};
function saveStats(){try{localStorage.setItem(LS,JSON.stringify(STATS))}catch(e){}}

/* ===================== META DIARIA Y RACHA =====================
   Las fechas se calculan en hora LOCAL, nunca UTC: en Peru (UTC-5) usar UTC
   partiria el dia a las 7 de la noche y rompería rachas legitimas. */
function isoLocal(d){
  d=d||new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function isoMas(iso,dias){
  const[a,m,d]=iso.split('-').map(Number);
  return isoLocal(new Date(a,m-1,d+dias));
}
const METAS=[10,20,30,50];
function metaDiaria(){return METAS.includes(STATS.meta)?STATS.meta:20;}

/* La racha solo sigue viva si el ultimo dia completado fue hoy o ayer:
   si fue anterior, ya se rompio aunque el contador guardado diga otra cosa. */
function rachaViva(){
  if(!STATS.ultimoCompleto)return 0;
  const h=isoLocal();
  if(STATS.ultimoCompleto===h||STATS.ultimoCompleto===isoMas(h,-1))return STATS.rachaDias||0;
  return 0;
}
/* Registra la respuesta en el dia de hoy y cierra la meta si se alcanza. */
function marcarDia(correcto){
  /* Toque háptico en el celular: corto si acierta, doble si falla. */
  if(navigator.vibrate)try{navigator.vibrate(correcto?12:[45,40,45]);}catch(e){}
  const h=isoLocal();
  const d=STATS.dias[h]||(STATS.dias[h]={n:0,ok:0});
  d.n++;if(correcto)d.ok++;
  if(d.n>=metaDiaria()&&STATS.ultimoCompleto!==h){
    STATS.rachaDias=(STATS.ultimoCompleto===isoMas(h,-1))?(STATS.rachaDias||0)+1:1;
    STATS.ultimoCompleto=h;
    STATS.rachaMax=Math.max(STATS.rachaMax||0,STATS.rachaDias);
    return true;                 /* meta recien alcanzada */
  }
  return false;
}
/* Poda dias mas viejos que el calendario para que localStorage no crezca solo. */
function podarDias(){
  const corte=isoMas(isoLocal(),-400);
  for(const k in STATS.dias)if(k<corte)delete STATS.dias[k];
}

/* ===================== REPETICION ESPACIADA =====================
   Variante comprimida de SM-2: los intervalos se topan en 60 dias porque
   estudiar para un examen con fecha no gana nada agendando mas alla.
   Estado por pregunta: n vistas, k aciertos, d proxima revision (ms),
   i intervalo en dias, e factor de facilidad, t ultima vez vista. */
const DIA=86400000;
const IVL_TOPE=60;
function srsUpdate(id,correcto){
  const s=STATS.srs[id]||(STATS.srs[id]={n:0,k:0,d:0,i:0,e:2.5,t:0});
  s.n++;
  if(correcto){
    s.k++;
    s.e=Math.min(2.8,+(s.e+0.1).toFixed(2));
    s.i = s.i===0 ? 1 : s.i===1 ? 3 : Math.min(IVL_TOPE,Math.round(s.i*s.e));
  }else{
    s.e=Math.max(1.3,+(s.e-0.25).toFixed(2));
    s.i=0;                      /* vuelve a la cola de inmediato */
  }
  s.t=Date.now();
  s.d=s.t+s.i*DIA;
  return s;
}
/* Cuatro estados para el tablero de memoria del inicio. */
function srsEstado(){
  const ahora=Date.now();
  let repasar=0,aprendiendo=0,dominadas=0;
  for(const id in STATS.srs){
    const s=STATS.srs[id];
    if(s.d<=ahora)repasar++;
    else if(s.i>=21)dominadas++;
    else aprendiendo++;
  }
  return{repasar,aprendiendo,dominadas,sinVer:TOTAL-Object.keys(STATS.srs).length};
}
function fmtDias(d){
  if(d<=0)return'ahora';
  if(d===1)return'mañana';
  if(d<30)return'en '+d+' días';
  const m=Math.round(d/30);return'en '+m+(m===1?' mes':' meses');
}
/* Que tan floja esta una especialidad: 1 = nunca acierta, 0 = siempre. */
function spDebilidad(sp){
  const st=STATS.bySp[sp];
  if(!st||st.seen<3)return .55;          /* sin datos: prioridad media-alta */
  return 1-(st.ok/st.seen);
}
/* Arma la seleccion de la sesion inteligente. Reserva un 30% para preguntas
   nuevas para que una mochila grande de repasos no congele el avance. */
function adaptivePool(n){
  const ahora=Date.now();
  const vencidas=[],debiles=[],nuevas=[],futuras=[];
  for(const q of ALL){
    const s=STATS.srs[q.id];
    if(!s){nuevas.push(q);continue;}
    if(s.d<=ahora)vencidas.push(q);
    else if(s.n>=2&&s.k/s.n<0.5)debiles.push(q);
    else futuras.push(q);
  }
  vencidas.sort((a,b)=>STATS.srs[a.id].d-STATS.srs[b.id].d);      /* la mas atrasada primero */
  debiles.sort((a,b)=>STATS.srs[a.id].k/STATS.srs[a.id].n-STATS.srs[b.id].k/STATS.srs[b.id].n);
  /* las nuevas se ordenan por debilidad de la especialidad, con ruido para
     que dos sesiones seguidas no traigan exactamente las mismas */
  nuevas.forEach(q=>q._w=spDebilidad(q.sp)+Math.random()*0.35);
  nuevas.sort((a,b)=>b._w-a._w);
  futuras.sort((a,b)=>STATS.srs[a.id].d-STATS.srs[b.id].d);

  const cupoNuevas=Math.min(nuevas.length,Math.round(n*0.3));
  let sel=vencidas.slice(0,n-cupoNuevas);
  if(sel.length<n-cupoNuevas)sel=sel.concat(debiles.slice(0,n-cupoNuevas-sel.length));
  sel=sel.concat(nuevas.slice(0,n-sel.length));
  if(sel.length<n)sel=sel.concat(futuras.slice(0,n-sel.length));
  return shuffle(sel);
}

/* ===================== NIVELES ===================== */
const LEVELS=[
  {xp:0,     n:'Estudiante',          m:'\u{1F393}'},
  {xp:150,   n:'Interno',             m:'\u{1FA7A}'},
  {xp:400,   n:'Serumista',           m:'\u{1F691}'},
  {xp:800,   n:'Postulante',          m:'\u{1F4DA}'},
  {xp:1400,  n:'Residente R1',        m:'\u{1F9E5}'},
  {xp:2300,  n:'Residente R2',        m:'\u{1F52C}'},
  {xp:3500,  n:'Residente R3',        m:'\u{1F489}'},
  {xp:5200,  n:'Jefe de Residentes',  m:'\u{1F396}'},
  {xp:7500,  n:'Médico Asistente',    m:'\u{1F3E5}'},
  {xp:10500, n:'Especialista',        m:'\u{1F451}'}
];
function levelOf(xp){
  let i=0;for(let k=0;k<LEVELS.length;k++)if(xp>=LEVELS[k].xp)i=k;
  const cur=LEVELS[i],nxt=LEVELS[i+1]||null;
  const base=cur.xp,top=nxt?nxt.xp:cur.xp;
  const pct=nxt?Math.round((xp-base)/(top-base)*100):100;
  return{idx:i,num:i+1,name:cur.n,medal:cur.m,pct,next:nxt,toNext:nxt?top-xp:0};
}
function renderLevel(){
  const L=levelOf(STATS.xp);
  document.getElementById('lvMedal').textContent=L.medal;
  document.getElementById('lvName').textContent=L.name;
  document.getElementById('lvTag').textContent='Nivel '+L.num;
  document.getElementById('lvFill').style.width=L.pct+'%';
  document.getElementById('lvSub').textContent=L.next
    ? nf(STATS.xp)+' XP · faltan '+nf(L.toNext)+' para '+L.next.n
    : nf(STATS.xp)+' XP · nivel máximo alcanzado';
}

/* ===================== LOGROS ===================== */
const BADGES=[
  {id:'first',  i:'\u{1F423}', t:'Primer paso',      d:'Responde 1 pregunta',        f:s=>s.lifeSeen>=1},
  {id:'ten',    i:'\u{1F340}', t:'Calentando',       d:'25 preguntas resueltas',     f:s=>s.lifeSeen>=25},
  {id:'cien',   i:'\u{1F4AF}', t:'Centenario',       d:'100 preguntas resueltas',    f:s=>s.lifeSeen>=100},
  {id:'quin',   i:'\u{1F5FF}', t:'Maratonista',      d:'500 preguntas resueltas',    f:s=>s.lifeSeen>=500},
  {id:'mil',    i:'\u{1F30B}', t:'Imparable',        d:'1000 preguntas resueltas',   f:s=>s.lifeSeen>=1000},
  {id:'st10',   i:'\u{1F525}', t:'En racha',         d:'10 aciertos seguidos',       f:s=>s.bestStreak>=10},
  {id:'st25',   i:'\u{26A1}',  t:'Racha eléctrica',  d:'25 aciertos seguidos',       f:s=>s.bestStreak>=25},
  {id:'st50',   i:'\u{2604}',  t:'Racha estelar',    d:'50 aciertos seguidos',       f:s=>s.bestStreak>=50},
  {id:'acc70',  i:'\u{1F3AF}', t:'Puntería',         d:'70% global (min. 50 preg.)', f:s=>s.lifeSeen>=50&&s.lifeOk/s.lifeSeen>=.70},
  {id:'acc85',  i:'\u{1F3C6}', t:'Elite',            d:'85% global (min. 100 preg.)',f:s=>s.lifeSeen>=100&&s.lifeOk/s.lifeSeen>=.85},
  {id:'perf',   i:'\u{2B50}',  t:'Simulacro perfecto',d:'100% en un simulacro',      f:s=>s.perfect>=1},
  {id:'ex10',   i:'\u{1F396}', t:'Constancia',       d:'10 simulacros completados',  f:s=>s.exams>=10},
  {id:'d3',     i:'\u{1F331}', t:'Semilla',          d:'3 días seguidos con la meta',f:s=>(s.rachaMax||0)>=3},
  {id:'d7',     i:'\u{1F4C5}', t:'Semana completa',  d:'7 días seguidos con la meta',f:s=>(s.rachaMax||0)>=7},
  {id:'d30',    i:'\u{1F5D3}', t:'Mes de disciplina',d:'30 días seguidos con la meta',f:s=>(s.rachaMax||0)>=30},
  {id:'d100',   i:'\u{1F48E}', t:'Cien días',        d:'100 días seguidos con la meta',f:s=>(s.rachaMax||0)>=100}
];
function checkBadges(){
  const nuevos=[];
  for(const b of BADGES){
    if(!STATS.badges.includes(b.id)&&b.f(STATS)){STATS.badges.push(b.id);nuevos.push(b);}
  }
  if(nuevos.length){saveStats();nuevos.forEach((b,i)=>setTimeout(()=>toast(b.i,b.t),i*2600));}
  return nuevos;
}
function renderBadges(){
  const g=document.getElementById('badgeGrid');g.innerHTML='';
  for(const b of BADGES){
    const got=STATS.badges.includes(b.id);
    const el=document.createElement('div');
    el.className='badge '+(got?'got':'locked');
    el.innerHTML='<span class="bi">'+(got?b.i:'\u{1F512}')+'</span><div class="bt">'+b.t+'</div><div class="bs">'+b.d+'</div>';
    g.appendChild(el);
  }
  document.getElementById('badgeCount').textContent=STATS.badges.length+'/'+BADGES.length;
}
let toastT=null;
function toast(ico,txt){
  const el=document.getElementById('toast');
  document.getElementById('toastIco').textContent=ico;
  document.getElementById('toastTxt').textContent=txt;
  el.classList.add('on');
  clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),2400);
}
function burst(n){
  const box=document.getElementById('burst');
  const cols=['#d4af37','#e3c766','#3fb883','#7ea8e0','#f2e2a8'];
  const cx=window.innerWidth/2,cy=window.innerHeight*0.42;
  for(let i=0;i<n;i++){
    const p=document.createElement('b');
    const a=Math.random()*Math.PI*2,d=90+Math.random()*190;
    p.style.left=cx+'px';p.style.top=cy+'px';
    p.style.background=cols[i%cols.length];
    p.style.setProperty('--dx',Math.cos(a)*d+'px');
    p.style.setProperty('--dy',(Math.sin(a)*d+140)+'px');
    p.style.setProperty('--rot',(Math.random()*720-360)+'deg');
    p.style.animationDelay=(Math.random()*.12)+'s';
    box.appendChild(p);setTimeout(()=>p.remove(),1400);
  }
}

let cfg={area:'all',sp:'all',year:'all',count:20,mode:'practice',order:'random',kind:'smart'};

const nf=n=>n.toLocaleString('es-PE');
/* El tiempo total del resultado tambien admite horas: un examen completo dura
   dos, y "120:00" no se lee como dos horas. */
const fmtTime=s=>{
  const h=Math.floor(s/3600),m=Math.floor(s/60)%60,ss=s%60,dd=n=>String(n).padStart(2,'0');
  return h? h+':'+dd(m)+':'+dd(ss) : Math.floor(s/60)+':'+dd(ss);
};
const fmtClock=s=>{
  const dd=n=>String(n).padStart(2,'0'),h=Math.floor(s/3600);
  return h? h+':'+dd(Math.floor(s/60)%60)+':'+dd(s%60)
          : dd(Math.floor(s/60))+':'+dd(s%60);
};


function areaCounts(){const m={};for(const a of AREAS){let c=0;for(const sp in BANK[a])c+=BANK[a][sp].length;m[a]=c;}return m;}


function renderAreaChips(){
  const box=document.getElementById('areaChips');box.innerHTML='';
  const mk=(val,label)=>{const b=document.createElement('button');b.className='chip'+(cfg.area===val?' sel':'');b.textContent=label;b.onclick=()=>{cfg.area=val;cfg.sp='all';renderAreaChips();renderSpSelect();updateAvail();};box.appendChild(b);};
  mk('all','Todas las áreas');
  for(const a of AREAS)mk(a,a);
}
function renderSpSelect(){
  const s=document.getElementById('spSelect');s.innerHTML='';
  const add=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;s.appendChild(o);};
  if(cfg.area==='all'){add('all','Todas las especialidades');}
  else{
    add('all','Todas — '+cfg.area);
    for(const sp in BANK[cfg.area])add(sp,sp+'  ('+BANK[cfg.area][sp].length+')');
  }
  s.value=cfg.sp;
  s.onchange=()=>{cfg.sp=s.value;updateAvail();};
}
/* Los rangos del selector de anios se escriben solos a partir del banco.
   Estaban puestos a mano y al entrar el examen 2025 empezaron a mentir: los
   filtros si lo incluian (son por "mayor o igual"), pero la etiqueta seguia
   diciendo 2024. Asi no vuelve a pasar el proximo anio. */
function pintaAnios(){
  let max=0,min=Infinity;
  for(const q of ALL){if(!q.y)continue;if(q.y>max)max=q.y;if(q.y<min)min=q.y;}
  if(!max)return;
  document.getElementById('rangoAnios').textContent=min+'–'+max;
  const textos={all:'Todos los años ('+min+'-'+max+')',
                '2020':'Recientes · 2020-'+max,
                '2015':'Últimos '+(max-2014)+' · 2015-'+max};
  for(const o of document.getElementById('yearSelect').options)
    if(textos[o.value])o.textContent=textos[o.value];
}
function poolFor(){
  let pool=ALL;
  if(cfg.area!=='all')pool=pool.filter(q=>q.area===cfg.area);
  if(cfg.sp!=='all')pool=pool.filter(q=>q.sp===cfg.sp);
  if(cfg.year!=='all'){
    const y=+cfg.year;
    if(y===2020)pool=pool.filter(q=>q.y>=2020);
    else if(y===2015)pool=pool.filter(q=>q.y>=2015);
    else if(y===2010)pool=pool.filter(q=>q.y>=2010&&q.y<=2019);
    else if(y===2000)pool=pool.filter(q=>q.y>=2000&&q.y<=2009);
  }
  return pool;
}
/* Un examen completo es un año cuyas preguntas estan numeradas de 1 a N sin
   huecos ni repetidos: solo asi se puede rendir en su orden original. De los
   26 años del banco lo cumple 2025; los demas son compilaciones parciales,
   con numeros salteados y repetidos, y presentarlos como "el examen" seria
   mentir. La deteccion es automatica: el dia que entre otro completo aparece
   solo en la lista. */
let OFICIALES=[];
function examenesCompletos(){
  /* Desde 2026 un mismo año trae dos pruebas (A y B), cada una numerada
     1..100: se agrupa por año y prueba para ofrecerlas por separado. */
  const porClave={};
  for(const q of ALL){if(!q.y)continue;const k=q.y+'|'+(q.p||'');(porClave[k]||(porClave[k]=[])).push(q);}
  const out=[];
  for(const k in porClave){
    const qs=porClave[k];
    if(qs.length<50)continue;
    const ns=qs.map(q=>q.n).sort((a,b)=>a-b);
    if(ns.every((n,i)=>n===i+1)){
      const[y,p]=k.split('|');
      out.push({y:+y,p,n:qs.length});
    }
  }
  return out.sort((a,b)=>b.y-a.y||(a.p<b.p?-1:a.p>b.p?1:0));
}
const fmtDur=min=>{
  const h=Math.floor(min/60),m=min%60;
  return (h?h+' h':'')+(h&&m?' ':'')+(m?m+' min':'');
};
function pintaOficiales(){
  OFICIALES=examenesCompletos();
  const btn=document.querySelector('#kindSeg button[data-kind="oficial"]');
  const s=document.getElementById('oficialSelect');
  s.innerHTML='';
  if(!OFICIALES.length){btn.style.display='none';return;}
  btn.style.display='';
  for(const e of OFICIALES){
    const o=document.createElement('option');
    o.value=e.y+'|'+(e.p||'');
    o.textContent='Examen '+e.y+(e.p?' · Prueba '+e.p:'')+' · '+e.n+' preguntas';
    s.appendChild(o);
  }
  /* Simulacros de academia: mismo reloj y entrega, pero no tocan las
     estadisticas del banco oficial. */
  if(Array.isArray(SIMS)&&SIMS.length){
    /* Un grupo por academia (el nombre trae "Academia · Simulacro N · Parte X"). */
    const grupos={};
    for(const x of SIMS){
      const [acad,...resto]=x.nombre.split(' · ');
      let og=grupos[acad];
      if(!og){og=grupos[acad]=document.createElement('optgroup');og.label='Simulacros '+acad;s.appendChild(og);}
      const o=document.createElement('option');
      o.value='sim|'+x.id;
      o.textContent=resto.join(' · ')+' · '+x.n+' preguntas';
      og.appendChild(o);
    }
  }
  s.onchange=updateAvail;
  document.getElementById('oficialTime').onchange=updateAvail;
}

const KIND_HINT={
  smart:'El sistema elige las preguntas: primero lo vencido, luego tus áreas débiles, y 30% nuevas.',
  free:'Tu eliges área, especialidad, años y orden. No alimenta la agenda de repasos con prioridad.',
  casos:'Solo historias de pacientes: las viñetas clínicas reales de exámenes pasados, para entrenar el razonamiento diagnóstico.',
  oficial:'El examen entero, en su orden original y con reloj. Las explicaciones salen recién al entregar.'
};
/* Una pregunta cuenta como caso clinico si relata a un paciente: viñeta
   larga con datos de la persona, no un enunciado teorico de una linea. */
const CASO_RE=/paciente|varon|varón|mujer|gestante|niño|niña|lactante|neonato|recién nacido|recien nacido|adolescente|anciano|adulto mayor|acude|ingresa|es traído|es llevad|consulta por|años de edad|años que|años,|años con|meses de edad|días de nacido/i;
function esCaso(q){return q.q.length>=110&&CASO_RE.test(q.q);}
function setKind(k){
  cfg.kind=k;
  document.querySelectorAll('#kindSeg button').forEach(x=>x.classList.toggle('on',x.dataset.kind===k));
  document.getElementById('kindHint').textContent=KIND_HINT[k];
  /* Los casos clinicos reusan los filtros de la practica libre: area,
     especialidad y años valen igual, solo cambia el colador de viñetas. */
  document.getElementById('freeBox').style.display=(k==='free'||k==='casos')?'':'none';
  document.getElementById('oficialBox').style.display=k==='oficial'?'':'none';
  /* En el examen completo no se elige cuantas preguntas ni cuando ves la
     explicacion: son las del examen y salen al final, como en la sala. */
  document.getElementById('cuantasBox').style.display=k==='oficial'?'none':'';
  document.getElementById('startBtn').textContent=
    k==='oficial'?'Rendir el examen →':k==='casos'?'Iniciar casos clínicos →':'Iniciar simulacro →';
  updateAvail();
}
document.querySelectorAll('#kindSeg button').forEach(b=>b.onclick=()=>setKind(b.dataset.kind));

function updateAvail(){
  const el=document.getElementById('availNum');
  if(cfg.kind==='oficial'){
    const val=String(document.getElementById('oficialSelect').value);
    const min=+document.getElementById('oficialTime').value;
    if(val.startsWith('sim|')){
      const x=(SIMS||[]).find(z=>'sim|'+z.id===val);
      el.textContent=x?(x.n+' preguntas'+(min?' en '+fmtDur(min):', sin límite de tiempo')):'—';
      return;
    }
    const[ys,ps]=val.split('|');
    const e=OFICIALES.find(x=>x.y===+ys&&(x.p||'')===(ps||''));
    el.textContent=e?(e.n+' preguntas'+(min?' en '+fmtDur(min):', sin límite de tiempo')):'—';
    return;
  }
  if(cfg.kind==='smart'){
    const e=srsEstado();
    const n=cfg.count>0?cfg.count:20;
    const rep=Math.min(e.repasar,Math.max(0,n-Math.round(n*0.3)));
    el.innerHTML=rep
      ? nf(rep)+' de repaso + '+nf(n-rep)+' nuevas'
      : nf(n)+' preguntas nuevas de tus áreas más flojas';
  }else if(cfg.kind==='casos'){
    el.textContent=nf(poolFor().filter(esCaso).length)+' casos clínicos';
  }else{
    el.textContent=nf(poolFor().length)+' preguntas';
  }
}

function renderAreaGrid(){
  const g=document.getElementById('areaGrid');g.innerHTML='';
  for(const a of AREAS){
    const nsp=Object.keys(BANK[a]).length;
    const st=aggAreaStats(a);
    const card=document.createElement('button');card.className='acard';
    card.innerHTML='<div class="an">'+a+'</div>'+
      '<div class="am">'+ACOUNT[a]+' preguntas &middot; '+nsp+' especialidades</div>'+
      '<div class="abar"><i style="width:'+st.pct+'%"></i></div>'+
      '<div class="aacc"><span>'+(st.seen? st.seen+' resueltas':'Sin intentos')+'</span><b>'+(st.seen? st.pct+'%':'&mdash;')+'</b></div>';
    card.onclick=()=>{cfg.area=a;cfg.sp='all';renderAreaChips();renderSpSelect();updateAvail();document.getElementById('spSelect').scrollIntoView({behavior:'smooth',block:'center'});};
    g.appendChild(card);
  }
}
function aggAreaStats(a){let seen=0,ok=0;for(const sp in BANK[a]){const s=STATS.bySp[sp];if(s){seen+=s.seen;ok+=s.ok;}}return{seen,ok,pct:seen?Math.round(ok/seen*100):0};}

function renderLifetime(){
  document.getElementById('lfSeen').textContent=nf(STATS.lifeSeen);
  const acc=STATS.lifeSeen?Math.round(STATS.lifeOk/STATS.lifeSeen*100):null;
  document.getElementById('lfAcc').textContent=acc===null?'—':acc+'%';
  document.getElementById('lfAccSub').textContent=STATS.lifeSeen?nf(STATS.lifeOk)+' de '+nf(STATS.lifeSeen)+' correctas':'aún sin datos';
  document.getElementById('lfStreak').textContent=STATS.bestStreak;
  let best=null;for(const sp in STATS.bySp){const s=STATS.bySp[sp];if(s.seen>=5){const p=s.ok/s.seen;if(!best||p>best.p)best={sp,p,seen:s.seen};}}
  document.getElementById('lfBest').textContent=best?best.sp:'—';
  document.getElementById('lfBestSub').textContent=best?Math.round(best.p*100)+'% en '+best.seen+' preguntas':'resuelve >=5 para ver';
  renderLevel();renderBadges();renderMemoria();renderDia();renderHeat();updateAvail();
  if(document.getElementById('bkInfo'))bkResumen();
}

/* Anillo de meta diaria, racha y selector de meta. */
function renderDia(){
  const meta=metaDiaria(),hoy=STATS.dias[isoLocal()]||{n:0,ok:0};
  const hechas=Math.min(hoy.n,meta),pct=meta?hechas/meta:0;
  const CIRC=201;
  document.getElementById('metaArc').style.strokeDashoffset=CIRC*(1-pct);
  document.getElementById('metaNum').textContent=hoy.n;
  document.getElementById('metaOf').textContent='/'+meta;
  document.getElementById('metaRing').classList.toggle('done',hoy.n>=meta);

  const racha=rachaViva();
  const fb=document.getElementById('fireBox');
  fb.classList.toggle('off',!racha);
  fb.querySelector('.fn').textContent=racha;
  fb.querySelector('.fl').textContent=racha===1?'día seguido':'días seguidos';

  const t=document.getElementById('dayTitle'),s=document.getElementById('daySub');
  if(hoy.n>=meta){
    t.textContent='\u{1F525} Meta de hoy cumplida';
    s.innerHTML='Llevas <b>'+hoy.n+'</b> preguntas hoy, '+hoy.ok+' correctas. '+
      (racha>1?'Tu racha va en <b>'+racha+' días</b>: vuelve mañana para no cortarla.'
              :'Mañana sumas el segundo día.');
  }else if(hoy.n){
    t.textContent='Vas '+hechas+' de '+meta;
    s.innerHTML='Te faltan <b>'+(meta-hechas)+'</b> '+((meta-hechas)===1?'pregunta':'preguntas')+' para cerrar el día'+
      (racha?' y mantener tu racha de <b>'+racha+'</b>.':'.');
  }else{
    t.textContent=racha?'Tu racha está en juego':'Empieza tu meta de hoy';
    s.innerHTML=racha
      ? 'Llevas <b>'+racha+'</b> '+(racha===1?'día':'días')+' seguidos. Resuelve <b>'+meta+'</b> preguntas hoy para no perderla.'
      : 'Resuelve <b>'+meta+'</b> preguntas para encender tu racha.';
  }

  const sel=document.getElementById('metaSel');
  sel.querySelectorAll('button').forEach(b=>b.remove());
  METAS.forEach(m=>{
    const b=document.createElement('button');
    b.textContent=m;b.className=m===meta?'on':'';
    b.onclick=()=>{STATS.meta=m;saveStats();renderDia();};
    sel.appendChild(b);
  });
}

/* Calendario de actividad: 13 semanas, una columna por semana, lunes arriba. */
function renderHeat(){
  const box=document.getElementById('heatGrid');box.innerHTML='';
  const hoy=new Date(),hoyIso=isoLocal(hoy);
  /* retrocede hasta el lunes de la semana actual, luego 12 semanas mas */
  const diaSem=(hoy.getDay()+6)%7;                    /* 0 = lunes */
  const inicio=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()-diaSem-12*7);
  const meta=metaDiaria();
  let activos=0;
  for(let sem=0;sem<13;sem++){
    const col=document.createElement('div');col.className='heatcol';
    for(let d=0;d<7;d++){
      const f=new Date(inicio.getFullYear(),inicio.getMonth(),inicio.getDate()+sem*7+d);
      const iso=isoLocal(f);
      const reg=STATS.dias[iso];
      const cel=document.createElement('div');cel.className='heatd';
      if(iso>hoyIso){cel.style.visibility='hidden';}
      else if(reg&&reg.n){
        activos++;
        const r=reg.n/meta;
        cel.classList.add(r>=1?'l4':r>=.66?'l3':r>=.33?'l2':'l1');
        cel.title=iso+': '+reg.n+' preguntas, '+reg.ok+' correctas';
      }else{cel.title=iso+': sin actividad';}
      if(iso===hoyIso)cel.classList.add('hoy');
      col.appendChild(cel);
    }
    box.appendChild(col);
  }
  document.getElementById('heatNote').textContent=activos
    ? activos+' '+(activos===1?'día activo':'días activos')+' en 13 semanas · mejor racha: '+(STATS.rachaMax||0)
    : 'Últimas 13 semanas';
}

/* Tablero de memoria: cuantas preguntas tocan hoy, cuantas se estan afianzando,
   cuantas ya estan dominadas y cuantas no has visto nunca. */
function renderMemoria(){
  const e=srsEstado();
  document.getElementById('mDue').textContent=nf(e.repasar);
  document.getElementById('mLrn').textContent=nf(e.aprendiendo);
  document.getElementById('mDom').textContent=nf(e.dominadas);
  document.getElementById('mNew').textContent=nf(e.sinVer);
  const bar=document.getElementById('memBar');
  const pct=v=>(v/TOTAL*100).toFixed(2)+'%';
  bar.innerHTML=
    '<i style="width:'+pct(e.dominadas)+';background:var(--ok)" title="Dominadas"></i>'+
    '<i style="width:'+pct(e.aprendiendo)+';background:#7ea8e0" title="Aprendiendo"></i>'+
    '<i style="width:'+pct(e.repasar)+';background:var(--gold)" title="Por repasar"></i>';
  const vistas=TOTAL-e.sinVer;
  const n=document.getElementById('mNote');
  if(!vistas){
    n.textContent='Empieza una sesión inteligente para que el sistema aprenda que te cuesta.';
  }else if(e.repasar){
    n.innerHTML='Tienes <b>'+nf(e.repasar)+'</b> '+(e.repasar===1?'pregunta':'preguntas')+
      ' esperando repaso. La sesión inteligente empieza por ahí.';
  }else{
    n.innerHTML='Repaso al día. La próxima sesión traerá preguntas nuevas de tus áreas más flojas. '+
      'Llevas <b>'+nf(vistas)+'</b> de '+nf(TOTAL)+' preguntas trabajadas.';
  }
}

const MODE_HINT={
  practice:'Te explico cada pregunta apenas la marcas.',
  exam:'Como el examen real: todo se explica al terminar.'
};
function setMode(m){
  cfg.mode=m;
  document.querySelectorAll('#modeSeg button').forEach(x=>x.classList.toggle('on',x.dataset.mode===m));
  document.getElementById('modeHint').textContent=MODE_HINT[m];
}
document.querySelectorAll('#modeSeg button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));

/* Interruptor dentro del simulacro: cambia cuando se ve la retroalimentacion
   sin perder el avance ni las respuestas ya marcadas. */
function paintFbToggle(){
  const b=document.getElementById('fbToggle');
  /* En el examen oficial no se ofrece: cambiar a explicacion inmediata a
     mitad de camino desvirtua la prueba. */
  b.style.display=(S&&S.oficial)?'none':'';
  const instant=S&&S.mode==='practice';
  b.classList.toggle('later',!instant);
  b.querySelector('.fbi').textContent=instant?'\u{1F4A1}':'\u{1F512}';
  b.querySelector('.fbl').textContent=instant?'Al instante':'Al final';
  b.title=instant
    ?'Ahora ves la explicación al marcar. Toca para guardarla hasta el final.'
    :'Ahora las explicaciones salen al terminar. Toca para verlas al instante.';
}
document.getElementById('fbToggle').onclick=()=>{
  S.mode=S.mode==='practice'?'exam':'practice';
  setMode(S.mode);
  paintFbToggle();
  renderQ();
  toast(S.mode==='practice'?'\u{1F4A1}':'\u{1F512}',
        S.mode==='practice'?'Retroalimentación al instante':'Retroalimentación al final');
};
document.querySelectorAll('#orderSeg button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#orderSeg button').forEach(x=>x.classList.remove('on'));b.classList.add('on');cfg.order=b.dataset.order;});
document.getElementById('yearSelect').onchange=e=>{cfg.year=e.target.value;updateAvail();};
document.getElementById('countSelect').onchange=e=>{cfg.count=+e.target.value;updateAvail();};

/* ===================== MOTOR DE RETROALIMENTACION ===================== */
const OK_MSG=[
  ['\u{1F389}','Excelente','Respuesta correcta. Ese es el razonamiento que buscabas.'],
  ['\u{2705}','Muy bien','Respuesta correcta. Identificaste la clave del caso.'],
  ['\u{1F44F}','Impecable','Respuesta correcta. Dominas este concepto.'],
  ['\u{1F9E0}','Perfecto','Respuesta correcta. Buen criterio clínico.'],
  ['\u{1F31F}','Correcto','Bien resuelto. Sigue con ese ritmo.'],
  ['\u{1F4AA}','Así se hace','Respuesta correcta. Vas construyendo dominio.']
];
const OK_STREAK=[
  ['\u{1F525}','Racha encendida','Van {n} seguidas sin fallar. No la sueltes.'],
  ['\u{26A1}','Imparable','{n} correctas al hilo. Estás en zona de examen.'],
  ['\u{1F680}','En modo residente','{n} seguidas. Este es el nivel que necesitas el día D.']
];
const BAD_MSG=[
  ['\u{26A0}','Cuidado, tuviste un error','Revisa el razonamiento antes de seguir: aquí es donde se gana el puntaje.'],
  ['\u{1F6D1}','Ojo con esta','Fallaste esta pregunta. Analízala ahora y no la vuelves a fallar.'],
  ['\u{1F50E}','Error detectado','No pasa nada: cada error corregido vale más que un acierto de suerte.'],
  ['\u{1F4DD}','Anota esta','Te equivocaste. Marcala mentalmente, suele repetirse en el examen.'],
  ['\u{1F9ED}','Te desviaste','La opción correcta era otra. Ubica que dato del enunciado te llevo por mal camino.']
];
const BAD_STREAK=['\u{1F6A8}','Alto ahí','Llevas {n} errores seguidos. Baja el ritmo y lee el enunciado dos veces.'];

/* Pistas clinicas de alto rendimiento: se activan por palabra clave del enunciado o de la clave. */
const PISTAS=[
 {k:['pulso paradojico'],t:'El <b>pulso paradójico</b> (caída >10 mmHg de la presión sistólica en inspiración) orienta a taponamiento cardiaco, pericarditis constrictiva o crisis asmática severa.'},
 {k:['taponamiento'],t:'<b>Tríada de Beck</b> del taponamiento cardiaco: hipotensión, ingurgitación yugular y ruidos cardiacos apagados.'},
 {k:['digoxina','digitalico'],t:'La <b>digoxina</b> inhibe la Na+/K+-ATPasa: sube el Na+ intracelular, disminuye el intercambio Na+/Ca2+ y aumenta el Ca2+ citosólico (inotropismo positivo).'},
 {k:['clonidina'],t:'La <b>clonidina</b> es agonista alfa-2 adrenérgico central: reduce el tono simpático. Su retiro brusco causa hipertensión de rebote.'},
 {k:['atenolol','metoprolol','bisoprolol'],t:'<b>Atenolol, metoprolol y bisoprolol</b> son betabloqueadores cardioselectivos beta-1 a dosis convencionales; propranolol, nadolol y timolol son no selectivos.'},
 {k:['diuretico de asa','diureticos del asa','furosemida'],t:'Los <b>diuréticos de asa</b> inhiben el cotransportador Na-K-2Cl en la rama ascendente gruesa del asa de Henle. Efectos: hipokalemia, hipomagnesemia y ototoxicidad.'},
 {k:['enalapril','captopril','inhibidor de la enzima convertidora'],t:'Los <b>IECA</b> inhiben la enzima convertidora de angiotensina. La tos seca se debe a acumulación de bradicinina; contraindicados en embarazo y estenosis bilateral de arteria renal.'},
 {k:['losartan','valsartan','receptor at1','receptores at'],t:'Los <b>ARA II</b> bloquean selectivamente el receptor AT1 de angiotensina II; no producen tos porque no afectan la bradicinina.'},
 {k:['oxido nitrico','oxido nitroso'],t:'El <b>óxido nítrico</b> endotelial activa la guanilato ciclasa, eleva el GMPc y produce relajación del músculo liso vascular: vasodilatación.'},
 {k:['prostaciclina'],t:'La <b>prostaciclina (PGI2)</b> endotelial es vasodilatadora e inhibe la agregación plaquetaria; el tromboxano A2 plaquetario hace exactamente lo contrario.'},
 {k:['tromboxano'],t:'El <b>tromboxano A2</b> es vasoconstrictor y proagregante; la aspirina lo bloquea inhibiendo irreversiblemente la COX-1 plaquetaria.'},
 {k:['warfarina','cumarinico'],t:'La <b>warfarina</b> inhibe la vitamina K epoxido reductasa (factores II, VII, IX, X, proteínas C y S). Se controla con INR.'},
 {k:['heparina'],t:'La <b>heparina no fraccionada</b> potencia a la antitrombina III y se controla con TTPa; su antídoto es el sulfato de protamina.'},
 {k:['aspirina','acido acetilsalicilico'],t:'La <b>aspirina</b> inhibe irreversiblemente la COX-1 plaquetaria; el efecto antiagregante dura toda la vida de la plaqueta (7-10 días).'},
 {k:['onda t picuda','hiperkalemia','hiperpotasemia'],t:'La <b>hiperkalemia</b> da ondas T picudas, luego ensanchamiento del QRS y ritmo sinusoidal. Tratamiento urgente: gluconato de calcio, insulina + glucosa, beta-2 inhalados.'},
 {k:['hipokalemia','hipopotasemia'],t:'La <b>hipokalemia</b> produce aplanamiento de la onda T y aparición de onda U.'},
 {k:['hiponatremia'],t:'En <b>hiponatremia</b> lo primero es evaluar la osmolaridad plasmática y el estado del volumen extracelular. La corrección debe ser lenta por riesgo de mielinolisis pontina.'},
 {k:['cetoacidosis'],t:'La <b>cetoacidosis diabética</b> cursa con hiperglucemia, acidosis metabólica con anión gap elevado y cetonemia. Tratamiento: hidratación, insulina y reposición de potasio.'},
 {k:['hemoglobina glicosilada','hba1c'],t:'La <b>HbA1c</b> refleja el control glucémico de los últimos 2-3 meses; un valor mayor o igual a 6.5% es criterio diagnóstico de diabetes.'},
 {k:['tsh'],t:'Recuerda la lógica tiroidea: <b>TSH alta con T4 libre baja</b> es hipotiroidismo primario; TSH baja con T4 libre alta es hipertiroidismo primario.'},
 {k:['cushing'],t:'El <b>sindrome de Cushing</b> se tamiza con cortisol libre urinario de 24 h, cortisol salival nocturno o supresión con 1 mg de dexametasona.'},
 {k:['addison','insuficiencia suprarrenal'],t:'La <b>insuficiencia suprarrenal primaria</b> da hiperpigmentación, hiponatremia, hiperkalemia e hipotensión. Se confirma con cortisol basal y test de ACTH.'},
 {k:['curb'],t:'El <b>CURB-65</b> (confusión, urea, frecuencia respiratoria, presión arterial, edad mayor o igual a 65) define la necesidad de hospitalización en neumonía comunitaria.'},
 {k:['criterios de light','derrame pleural'],t:'Los <b>criterios de Light</b> distinguen exudado de trasudado usando las relaciones de proteínas y LDH entre liquido pleural y suero.'},
 {k:['baciloscopia','tuberculosis'],t:'En <b>tuberculosis pulmonar</b>, el diagnóstico inicial es baciloscopia de esputo; el esquema sensible estandar usa isoniacida, rifampicina, pirazinamida y etambutol.'},
 {k:['mcburney','blumberg','rovsing','apendicitis'],t:'La <b>apendicitis aguda</b> es un diagnóstico clínico: dolor migratorio a fosa iliaca derecha, McBurney positivo, Blumberg y Rovsing.'},
 {k:['murphy','colecistitis'],t:'El <b>signo de Murphy</b> (interrupción inspiratoria por dolor a la palpación subcostal derecha) orienta a colecistitis aguda; se confirma con ecografía.'},
 {k:['pancreatitis','lipasa','amilasa'],t:'En <b>pancreatitis aguda</b>, la lipasa es más específica que la amilasa; la gravedad se estima con criterios de Ranson o APACHE II.'},
 {k:['preeclampsia'],t:'<b>Preeclampsia</b>: presión arterial mayor o igual a 140/90 después de las 20 semanas más proteinuria o criterios de severidad (daño de órgano blanco).'},
 {k:['eclampsia','sulfato de magnesio'],t:'El <b>sulfato de magnesio</b> es el farmaco de elección para prevenir y tratar convulsiones en eclampsia. Vigila reflejo rotuliano, diuresis y frecuencia respiratoria.'},
 {k:['leopold'],t:'Las <b>maniobras de Leopold</b> determinan situación, presentación, posición y grado de encajamiento del feto.'},
 {k:['apgar'],t:'El <b>test de Apgar</b> evalua frecuencia cardiaca, esfuerzo respiratorio, tono muscular, irritabilidad refleja y color al minuto y a los 5 minutos.'},
 {k:['kernig','brudzinski','meningitis'],t:'Signos meningeos de <b>Kernig y Brudzinski</b>; ante sospecha de meningitis bacteriana no retrases el antibiotico esperando la punción lumbar.'},
 {k:['glasgow'],t:'La <b>escala de Glasgow</b> suma respuesta ocular (4), verbal (5) y motora (6); 8 o menos indica indicación de protección de via aerea.'},
 {k:['qsofa','sepsis','shock septico'],t:'El <b>qSOFA</b> usa frecuencia respiratoria mayor o igual a 22, alteración del sensorio y presión sistólica menor o igual a 100 mmHg como marcador de mal pronóstico en sepsis.'},
 {k:['ferropenica','ferritina'],t:'La <b>anemia ferropénica</b> es microcítica e hipocrómica, con ferritina baja y capacidad total de fijación de hierro elevada.'},
 {k:['megaloblastica','vitamina b12','acido folico'],t:'La <b>anemia megaloblástica</b> es macrocítica; el deficit de B12 agrega compromiso neurológico, el de folato no.'},
 {k:['sindrome nefrotico'],t:'<b>Sindrome nefrótico</b>: proteinuria mayor a 3.5 g/24 h, hipoalbuminemia, edema e hiperlipidemia. El nefrítico se define por hematuria, HTA y oliguria.'},
 {k:['sindrome nefritico'],t:'<b>Sindrome nefrítico</b>: hematuria con cilindros hematicos, hipertensión, edema y oliguria.'},
 {k:['fena','prerrenal'],t:'En falla renal aguda, una <b>FeNa menor a 1%</b> orienta a causa prerrenal; mayor a 2% sugiere necrosis tubular aguda.'},
 {k:['aminoglucosido','gentamicina','amikacina'],t:'Los <b>aminoglucosidos</b> son nefrotoxicos y ototoxicos; requieren ajuste por función renal.'},
 {k:['incidencia','prevalencia'],t:'<b>Incidencia</b> son casos nuevos en un periodo; <b>prevalencia</b> son casos totales existentes en un momento dado.'},
 {k:['sensibilidad','especificidad'],t:'La <b>sensibilidad</b> detecta enfermos (útil para descartar cuando es negativa); la <b>especificidad</b> identifica sanos (útil para confirmar cuando es positiva).'},
 {k:['valor predictivo'],t:'Los <b>valores predictivos</b> dependen de la prevalencia; la sensibilidad y la especificidad no.'},
 {k:['casos y controles','odds ratio'],t:'Los estudios de <b>casos y controles</b> son retrospectivos y su medida de asociación es el odds ratio.'},
 {k:['cohorte','riesgo relativo'],t:'Los estudios de <b>cohorte</b> son longitudinales y permiten calcular incidencia y riesgo relativo.'},
 {k:['sesgo'],t:'Los <b>sesgos</b> son errores sistemáticos: de selección, de información y de confusión. El azar produce error aleatorio, no sesgo.'},
 {k:['ensayo clinico','aleatorizado'],t:'El <b>ensayo clínico aleatorizado</b> es el diseño con mayor fuerza de evidencia para evaluar intervenciones.'}
];
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function pistasFor(q){
  const hay=norm(q.q+' '+q.o.map(o=>o[1]).join(' '));
  const out=[];
  for(const p of PISTAS){
    if(p.k.some(k=>hay.includes(k))){out.push(p.t);if(out.length===2)break;}
  }
  return out;
}
const pick=a=>a[Math.floor(Math.random()*a.length)];
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

function buildFeedback(q,marcada,correcto,streak,errStreak,xpGanado){
  const el=document.getElementById('fbk');
  const corrOpt=q.o.find(o=>o[0]===q.c);
  const yourOpt=q.o.find(o=>o[0]===marcada);
  let ico,tit,sub;
  if(correcto){
    if(streak>=3&&Math.random()<.6){const m=pick(OK_STREAK);ico=m[0];tit=m[1];sub=m[2].replace('{n}',streak);}
    else{const m=pick(OK_MSG);ico=m[0];tit=m[1];sub=m[2];}
  }else{
    if(errStreak>=3){ico=BAD_STREAK[0];tit=BAD_STREAK[1];sub=BAD_STREAK[2].replace('{n}',errStreak);}
    else{const m=pick(BAD_MSG);ico=m[0];tit=m[1];sub=m[2];}
  }
  el.className='fbk show '+(correcto?'good':'miss');
  document.getElementById('fbkIco').textContent=ico;
  document.getElementById('fbkTitle').textContent=tit;
  document.getElementById('fbkSub').textContent=sub;
  document.getElementById('fbkXp').textContent='+'+xpGanado+' XP';

  let h='';
  h+='<div class="fbk-row"><span class="fbk-lab">Clave</span><span class="fbk-val ok"><b>'+q.c+'.</b> '+esc(corrOpt?corrOpt[1]:'')+'</span></div>';
  if(!correcto){
    h+='<div class="fbk-row"><span class="fbk-lab">Marcaste</span><span class="fbk-val bad"><b>'+marcada+'.</b> '+esc(yourOpt?yourOpt[1]:'')+'</span></div>';
  }

  h+='<div class="fbk-block"><h4>\u{1F4A1} Por que</h4><p>';
  if(q.e){
    /* Pregunta generada de una lectura: trae su propia explicacion,
       fundamentada en el texto que el estudiante pego. */
    h+=esc(q.e);
  }else if(q.area==='Simulacro de academia'){
    h+=(correcto?'Elegiste <b>'+q.c+'</b>, la clave':'La clave es <b>'+q.c+'</b>')+' que publicó la academia para <b>'+esc(q.sp)+'</b>.'+
       (correcto?'':' Tu opción <b>'+marcada+'</b> no coincide: repasa el dato del enunciado que la descarta.')+
       ' Para una explicación detallada, usa el Tutor IA.';
  }else if(correcto){
    h+='Elegiste <b>'+q.c+'</b>, que es la clave oficial de esta pregunta del examen de '+esc(String(q.y||'año no registrado'))+
       ' en <b>'+esc(q.sp)+'</b>. El enunciado apuntaba a este concepto; conservalo como patron de reconocimiento.';
  }else{
    h+='La clave oficial es <b>'+q.c+'</b>. Tu opción <b>'+marcada+'</b> es un distractor típico: suele elegirse cuando se pasa por alto un dato del enunciado. '+
       'Vuelve a leer la pregunta y subraya el termino que hace única a la respuesta correcta.';
  }
  h+='</p>';
  const desc=q.o.filter(o=>o[0]!==q.c);
  if(desc.length){
    h+='<div class="fbk-disc" style="margin-top:10px">'+
       desc.map(o=>'<span><i>'+o[0]+'.</i>'+esc(o[1])+'</span>').join('')+'</div>';
  }
  h+='</div>';

  const ps=pistasFor(q);
  if(ps.length){
    h+='<div class="fbk-block"><h4>\u{1F4DA} Dato de repaso</h4>'+ps.map(t=>'<p>'+t+'</p>').join('')+'</div>';
  }

  const st=STATS.bySp[q.sp];
  if(st&&st.seen>=4){
    const p=Math.round(st.ok/st.seen*100);
    h+='<div class="fbk-block"><h4>\u{1F4C8} Tu historial en '+esc(q.sp)+'</h4><p>Llevas <b>'+st.ok+' de '+st.seen+'</b> correctas ('+p+'%). '+
       (p>=75?'Es una de tus áreas fuertes, mantenla con repasos cortos.'
             :p>=50?'Vas nivelado. Un bloque enfocado en esta especialidad te subiría rápido el puntaje.'
                   :'Esta es una de tus áreas débiles: vale la pena dedicarle un simulacro completo.')+'</p></div>';
  }

  const sr=S&&S.srs&&S.srs[S.i];
  if(sr){
    h+='<div class="fbk-block"><h4>\u{1F501} Próxima revisión</h4><p>'+
       (sr.i===0
         ? 'Esta pregunta vuelve <b>en tu próxima sesión</b>: mientras falles, insiste.'
         : 'La vuelves a ver <b>'+fmtDias(sr.i)+'</b>. Si aciertas otra vez, el intervalo se alarga solo.')+
       ' <span style="color:var(--ink-mut)">La has visto '+sr.n+' '+(sr.n===1?'vez':'veces')+
       ', con '+sr.k+' '+(sr.k===1?'acierto':'aciertos')+'.</span></p></div>';
  }

  document.getElementById('fbkBody').innerHTML=h;
  document.getElementById('fbkNext').textContent=(S&&S.i===S.qs.length-1)?'Finalizar ✓':'Siguiente →';

  const ao=document.getElementById('aiOut');
  const ab=document.getElementById('aiAsk');
  ao.className='aiout';ao.innerHTML='';
  ab.disabled=false;ab.innerHTML='✨ Explicame por que';

  const cache=S&&S.aiCache&&S.aiCache[S.i];
  if(cache){
    paintAi(ao,cache);
    ab.disabled=true;ab.innerHTML='✅ Explicado';
  }else if(aiApagado&&aiReady()){
    /* la IA quedo en pausa: se avisa una vez por pregunta sin pedir nada */
    paintLocal(ao,aiApagado,ab);
  }else if(autoExplica(correcto)){
    runAi(q,marcada,ab,ao,S.i);
  }
}

let S=null;
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

/* ===================== SESION EN CURSO =====================
   El simulacro se guarda en cada respuesta y en cada salto. Antes vivia solo
   en memoria: una llamada entrante, una recarga o cerrar la pestaña sin querer
   borraba cien preguntas y tocaba empezar de cero.

   No se guardan las preguntas completas sino sus id: el banco ya esta en la
   pagina, y guardar los enunciados multiplicaria por veinte el tamaño. */
const SESLS='rm_sesion_v1';
let PORID=null;
function porId(id){
  if(!PORID){PORID=new Map();for(const q of ALL)PORID.set(q.id,q);}
  return PORID.get(id);
}
function sesionGuarda(){
  if(!S||S.lectura)return;   /* las preguntas de lectura no estan en el banco: no se puede retomar */
  /* El tiempo se recalcula aqui y no se toma de S.elapsed: ese solo se
     refresca cada medio segundo, y con reloj en cuenta regresiva guardar un
     valor viejo regala tiempo al retomar. */
  S.elapsed=Math.floor((Date.now()-S.t0)/1000);
  try{
    localStorage.setItem(SESLS,JSON.stringify({v:1,t:Date.now(),
      ids:S.qs.map(q=>q.id),i:S.i,ans:S.ans,flag:S.flag,
      ok:S.ok,bad:S.bad,streak:S.streak,maxStreak:S.maxStreak,errStreak:S.errStreak,
      xp:S.xp,elapsed:S.elapsed,mode:S.mode,prev:S.prev,smart:S.smart,meta:S.meta||{},
      limite:S.limite||0,oficial:S.oficial||0}));
  }catch(e){}
}
function sesionBorra(){try{localStorage.removeItem(SESLS);}catch(e){}}
function sesionLee(){
  try{
    const d=JSON.parse(localStorage.getItem(SESLS));
    if(!d||d.v!==1||!Array.isArray(d.ids)||!d.ids.length||!Array.isArray(d.ans))return null;
    return d;
  }catch(e){return null;}
}
function haceCuanto(t){
  const m=Math.round((Date.now()-t)/60000);
  if(m<1)return'hace un momento';
  if(m<60)return'hace '+m+' min';
  const h=Math.round(m/60);
  if(h<24)return'hace '+h+' h';
  const d=Math.round(h/24);
  return'hace '+d+(d>1?' días':' día');
}
function resumePinta(){
  const d=sesionLee(),box=document.getElementById('resumeBox');
  if(!d){box.hidden=true;return;}
  const resp=d.ans.filter(a=>a!==null).length;
  const queda=d.limite?Math.max(0,d.limite-(d.elapsed||0)):0;
  document.getElementById('resumeSub').textContent=
    (d.oficial?'Examen '+d.oficial+' · ':'')+
    resp+' de '+d.ids.length+' respondidas · '+haceCuanto(d.t)+
    (d.limite?' · quedan '+fmtClock(queda):'');
  box.hidden=false;
}
function sesionRetoma(d){
  const qs=d.ids.map(porId);
  /* Si el banco cambio y falta alguna pregunta no se retoma a medias: los
     indices de respuestas dejarian de corresponder con las preguntas. */
  if(qs.some(q=>!q))return false;
  S={qs,i:Math.min(Math.max(0,d.i|0),qs.length-1),ans:d.ans,
     flag:Array.isArray(d.flag)&&d.flag.length===qs.length?d.flag:new Array(qs.length).fill(false),
     ok:d.ok||0,bad:d.bad||0,streak:d.streak||0,maxStreak:d.maxStreak||0,errStreak:d.errStreak||0,
     xp:d.xp||0,elapsed:d.elapsed||0,mode:d.mode==='exam'?'exam':'practice',
     prev:d.prev||{},smart:!!d.smart,meta:d.meta||{},
     limite:d.limite||0,oficial:d.oficial||0,
     t0:Date.now()-(d.elapsed||0)*1000};   /* el cronometro sigue donde iba */
  arrancaPantalla();
  return true;
}
/* Comun al simulacro nuevo y al retomado. */
function arrancaPantalla(){
  show('quiz');
  document.getElementById('qTot').textContent=S.qs.length;
  paintFbToggle();gridCierra();
  if(timer)clearInterval(timer);
  timer=setInterval(tic,500);
  tic();
  renderQ();
}
/* Con limite el reloj cuenta hacia atras y entrega solo al llegar a cero.
   Sin limite cuenta hacia adelante, como siempre. */
function tic(){
  if(!S)return;
  S.elapsed=Math.floor((Date.now()-S.t0)/1000);
  const el=document.getElementById('lkTime');
  if(!S.limite){el.textContent=fmtClock(S.elapsed);return;}
  const queda=Math.max(0,S.limite-S.elapsed);
  el.textContent=fmtClock(queda);
  el.classList.toggle('poco',queda<=300);
  if(queda===0){
    clearInterval(timer);timer=null;
    el.classList.remove('poco');
    alert('Se acabó el tiempo.\n\nSe entrega el examen con lo que tengas respondido.');
    finish(true);
  }
}

/* ===================== NAVEGADOR DE PREGUNTAS ===================== */
function gridAbierto(){return !document.getElementById('qgrid').hidden;}
function gridCierra(){
  document.getElementById('qgrid').hidden=true;
  document.getElementById('qposBtn').setAttribute('aria-expanded','false');
}
function gridAbre(){
  document.getElementById('qgrid').hidden=false;
  document.getElementById('qposBtn').setAttribute('aria-expanded','true');
  gridPinta();
}
function gridPinta(){
  if(!S||!gridAbierto())return;   /* no se repinta lo que nadie ve */
  const g=document.getElementById('qgg'),frag=document.createDocumentFragment();
  S.qs.forEach((q,i)=>{
    const b=document.createElement('button'),a=S.ans[i];
    b.className='gc';b.textContent=i+1;
    /* En practica ya viste el resultado, asi que la cuadricula lo muestra;
       en modo examen solo se sabe si esta respondida o en blanco. */
    if(a!==null)b.classList.add(S.mode==='practice'?(a===q.c?'ok':'bad'):'done');
    if(S.flag[i])b.classList.add('mark');
    if(i===S.i)b.classList.add('now');
    b.setAttribute('aria-label','Pregunta '+(i+1)+(a!==null?', respondida':', sin responder')+(S.flag[i]?', marcada':''));
    b.onclick=()=>{S.i=i;renderQ();gridCierra();window.scrollTo({top:0,behavior:'smooth'});};
    frag.appendChild(b);
  });
  g.innerHTML='';g.appendChild(frag);
  const sin=S.ans.filter(a=>a===null).length,mk=S.flag.filter(Boolean).length;
  const marcadas=mk?' · '+mk+(mk>1?' marcadas':' marcada'):'';
  document.getElementById('qgCount').textContent=
    (sin?sin+(sin>1?' sin responder':' sin responder'):'Todas respondidas')+marcadas;
}
function pintaMarca(){
  const b=document.getElementById('markBtn'),on=!!(S&&S.flag[S.i]);
  b.setAttribute('aria-pressed',on?'true':'false');
  b.innerHTML=on?'&#9873; Marcada':'&#9873; Marcar';
}
document.getElementById('qposBtn').onclick=()=>{gridAbierto()?gridCierra():gridAbre();};
document.getElementById('qgFinish').onclick=()=>finish();
document.getElementById('markBtn').onclick=()=>{
  if(!S)return;
  S.flag[S.i]=!S.flag[S.i];
  pintaMarca();gridPinta();sesionGuarda();
};
document.getElementById('resumeGo').onclick=()=>{
  const d=sesionLee();
  if(d&&sesionRetoma(d)){window.scrollTo(0,0);return;}
  sesionBorra();resumePinta();
  toast('\u{26A0}\u{FE0F}','Ese simulacro ya no se puede retomar');
};
document.getElementById('resumeDrop').onclick=()=>{
  if(!confirm('Descartar el simulacro sin terminar?\n\nLo que ya respondiste sigue contando en tus estadísticas, pero no podrás retomarlo.'))return;
  sesionBorra();resumePinta();
};

/* yaOrdenado: la sesion inteligente entrega el pool ya seleccionado y barajado,
   no debe reordenarse ni recortarse otra vez. */
function startQuiz(pool,yaOrdenado,oficial){
  const esLectura=!!(oficial&&oficial.lectura);
  const esSim=!!(oficial&&oficial.sim);
  /* Empezar uno nuevo descarta el que estuviera a medias: se avisa antes,
     porque perderlo sin querer es justo lo que este guardado viene a evitar.
     Las sesiones de lectura no se guardan ni descartan nada. */
  const pend=(esLectura||esSim)?null:sesionLee();
  if(pend){
    const resp=pend.ans.filter(a=>a!==null).length;
    if(!confirm('Tienes un simulacro sin terminar ('+resp+' de '+pend.ids.length+' respondidas).\n\n'+
                'Si empiezas uno nuevo, ese se descarta. Continuar?'))return;
  }
  let qs=pool.slice();
  if(!yaOrdenado){
    if(cfg.order==='random')qs=shuffle(qs);
    else qs.sort((a,b)=>(a.y-b.y)||(a.sp<b.sp?-1:1)||(a.n-b.n));
    if(cfg.count>0)qs=qs.slice(0,cfg.count);
  }
  /* historial previo de cada pregunta, para poder rotularla como nueva o repaso */
  const prev={};
  qs.forEach((q,i)=>{const s=STATS.srs[q.id];prev[i]=s?{n:s.n,k:s.k}:null;});
  S={qs,i:0,ans:new Array(qs.length).fill(null),flag:new Array(qs.length).fill(false),
     ok:0,bad:0,streak:0,maxStreak:0,errStreak:0,xp:0,
     t0:Date.now(),elapsed:0,mode:esLectura?'practice':(oficial?'exam':cfg.mode),prev,smart:!!yaOrdenado,
     /* los simulacros de academia usan modo examen pero comparten el
        aislamiento de estadisticas de las lecturas: no son banco oficial */
     limite:(oficial&&oficial.limite)||0,oficial:(oficial&&oficial.oficial)||0,lectura:esLectura||esSim};
  arrancaPantalla();
}

function renderQ(){
  const q=S.qs[S.i];const a=S.ans[S.i];
  document.getElementById('qNow').textContent=S.i+1;
  document.getElementById('pFill').style.width=((S.i)/(S.qs.length)*100)+'%';
  document.getElementById('tSp').textContent=q.sp;
  document.getElementById('tAr').textContent=q.area;
  document.getElementById('tYr').textContent=q.y?('Examen '+q.y):(S.lectura?(S.oficial?'Simulacro de academia':'Generada por IA'):'Año no registrado');
  const pv=S.prev&&S.prev[S.i],tag=document.getElementById('tSrs');
  if(!S.smart||S.lectura){tag.style.display='none';}
  else{
    tag.style.display='';
    if(!pv){tag.className='tag nuevo';tag.textContent='✦ Nueva';}
    else{tag.className='tag repaso';tag.textContent='↻ Repaso '+pv.n+'ª · '+pv.k+'/'+pv.n;}
  }
  document.getElementById('qText').textContent=q.q;
  const box=document.getElementById('opts');box.innerHTML='';
  const answered=a!==null;
  q.o.forEach(([lt,txt])=>{
    const b=document.createElement('button');b.className='opt';
    b.innerHTML='<span class="lt">'+lt+'</span><span class="ot">'+escapeHtml(txt)+'</span><span class="mk"></span>';
    if(answered){
      b.disabled=true;
      if(S.mode==='practice'){
        if(lt===q.c){b.classList.add('correct');b.querySelector('.mk').textContent='Correcta';}
        else if(lt===a){b.classList.add('wrong');b.querySelector('.mk').textContent='Tu respuesta';}
      }else{
        if(lt===a){b.classList.add('sel-exam');}
      }
    }else{
      b.onclick=()=>answer(lt);
    }
    box.appendChild(b);
  });
  const fb=document.getElementById('fbk');
  if(answered&&S.mode==='practice'){
    const m=(S.meta&&S.meta[S.i])||{streak:0,errStreak:0,xp:0};
    buildFeedback(q,a,a===q.c,m.streak,m.errStreak,m.xp);
  }else{
    fb.className='fbk';
  }
  document.getElementById('prevBtn').disabled=S.i===0;
  const nb=document.getElementById('nextBtn');
  nb.textContent=(S.i===S.qs.length-1)?'Finalizar \u2713':'Siguiente \u2192';
  document.getElementById('atajoUlt').textContent=q.o.length;
  pintaMarca();gridPinta();updateLive();
  /* Guardar aqui cubre todo: responder, saltar, marcar y cambiar de modo
     pasan por renderQ, asi que no hay camino que se quede sin persistir. */
  sesionGuarda();
  if(a===null)vozPregunta();   /* el altavoz lee la pregunta nueva, nunca las ya respondidas */
}
function escapeHtml(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

function answer(lt){
  if(S.ans[S.i]!==null)return;
  const q=S.qs[S.i];S.ans[S.i]=lt;
  const correct=lt===q.c;

  let xp;
  if(correct){
    S.ok++;S.streak++;S.errStreak=0;S.maxStreak=Math.max(S.maxStreak,S.streak);
    xp=10+Math.min(15,Math.max(0,S.streak-1)*2);
  }else{
    S.bad++;S.streak=0;S.errStreak++;
    xp=2;
  }
  S.xp+=xp;S.lastXp=xp;
  (S.meta||(S.meta={}))[S.i]={streak:S.streak,errStreak:S.errStreak,xp};

  /* Las preguntas generadas de una lectura no existen en el banco: cuentan
     para la meta del dia y el XP, pero no tocan la memoria de repasos ni
     las estadisticas por especialidad, que son del examen real. */
  if(!S.lectura){
    const st=STATS.bySp[q.sp]||(STATS.bySp[q.sp]={seen:0,ok:0});
    st.seen++;if(correct)st.ok++;STATS.lifeSeen++;if(correct)STATS.lifeOk++;
    S.srs=S.srs||{};S.srs[S.i]=srsUpdate(q.id,correct);
  }
  if(marcarDia(correct)){
    burst(40);
    toast('\u{1F525}','Meta diaria cumplida · racha de '+STATS.rachaDias);
  }
  STATS.xp+=xp;
  STATS.bestStreak=Math.max(STATS.bestStreak,S.maxStreak);saveStats();
  checkBadges();

  vozVeredicto(q,lt,correct);
  if(correct&&S.streak>0&&S.streak%5===0)burst(26);
  else if(correct&&S.mode==='practice')burst(10);

  if(S.mode==='practice'){renderQ();}
  else{
    if(S.i<S.qs.length-1){S.i++;renderQ();}else renderQ();
  }
}
function updateLive(){
  document.getElementById('lkOk').textContent=S.ok;
  document.getElementById('lkBad').textContent=S.bad;
  document.getElementById('lkXp').textContent='+'+S.xp;
  const c=document.getElementById('lkCombo');
  if(S.streak>=3){c.style.display='';document.getElementById('lkComboN').textContent=S.streak;
    c.classList.remove('pulse');void c.offsetWidth;c.classList.add('pulse');}
  else c.style.display='none';
}
document.getElementById('nextBtn').onclick=()=>{
  if(S.i===S.qs.length-1){finish();}
  else{S.i++;renderQ();}
};
document.getElementById('prevBtn').onclick=()=>{if(S.i>0){S.i--;renderQ();}};
document.getElementById('exitBtn').onclick=()=>{
  if(!confirm('Salir del simulacro?\n\nQueda guardado: puedes retomarlo desde Inicio, en la pregunta donde lo dejaste.'))return;
  if(timer)clearInterval(timer);
  sesionGuarda();gridCierra();
  renderLifetime();renderAreaGrid();resumePinta();show('home');window.scrollTo(0,0);
};

let timer=null;
function finish(porTiempo){
  /* Entregar con preguntas en blanco tiene que ser una decision, no un
     descuido: en un examen de verdad tambien se avisa. Salvo que sea el reloj
     el que entrega, que ahi ya no hay nada que decidir. */
  const sin=S.ans.filter(a=>a===null).length;
  if(sin&&!porTiempo){
    const entregar=confirm('Te faltan '+sin+(sin>1?' preguntas':' pregunta')+' por responder.\n\n'+
      'Aceptar: entregar así.\nCancelar: ir a la primera sin responder.');
    if(!entregar){
      const j=S.ans.indexOf(null);
      if(j>=0){S.i=j;renderQ();}
      gridCierra();window.scrollTo({top:0,behavior:'smooth'});
      return;
    }
  }
  gridCierra();if(!S.lectura)sesionBorra();
  if(timer)clearInterval(timer);
  S.elapsed=Math.floor((Date.now()-S.t0)/1000);
  const n=S.qs.length,ok=S.ans.filter((a,i)=>a===S.qs[i].c).length;
  STATS.exams=(STATS.exams||0)+1;
  if(n>=10&&ok===n){STATS.perfect=(STATS.perfect||0)+1;burst(50);}
  const bonus=Math.round(ok/Math.max(1,n)*25);
  STATS.xp+=bonus;S.bonus=bonus;
  saveStats();checkBadges();
  renderResults();show('results');window.scrollTo(0,0);
  vozResultados(n,ok,Math.round(ok/n*100),document.getElementById('rVerd').textContent);
}

function renderResults(){
  const n=S.qs.length,ok=S.ans.filter((a,i)=>a===S.qs[i].c).length;
  const acc=n?Math.round(ok/n*100):0;
  document.getElementById('rScore').textContent=ok;
  document.getElementById('rOf').textContent='/'+n;
  document.getElementById('rAcc').textContent=acc+'%';
  document.getElementById('rOk').textContent=ok;
  document.getElementById('rBad').textContent=n-ok;
  document.getElementById('rTime').textContent=fmtTime(S.elapsed);
  document.getElementById('rStreak').textContent=S.maxStreak;
  let verd='Sigue practicando';
  if(acc>=90)verd='Rendimiento excelente';else if(acc>=75)verd='Buen dominio';else if(acc>=60)verd='Vas por buen camino';else if(acc>=40)verd='Necesita refuerzo';
  document.getElementById('rVerd').textContent=verd;
  const accEl=document.getElementById('rAcc').parentNode;
  accEl.innerHTML='Precisión <b id="rAcc">'+acc+'%</b> &middot; <b style="color:var(--gold-soft)">+'+((S.xp||0)+(S.bonus||0))+' XP</b>';
  const bySp={};
  S.qs.forEach((q,i)=>{const b=bySp[q.sp]||(bySp[q.sp]={n:0,ok:0});b.n++;if(S.ans[i]===q.c)b.ok++;});
  const rows=Object.entries(bySp).sort((a,b)=>b[1].n-a[1].n);
  const bd=document.getElementById('bdList');bd.innerHTML='';
  rows.forEach(([sp,b])=>{
    const p=Math.round(b.ok/b.n*100);
    const col=p>=70?'var(--ok)':p>=45?'var(--gold)':'var(--bad)';
    const el=document.createElement('div');el.className='bdrow';
    el.innerHTML='<span class="bn">'+sp+'</span><span class="bt"><i style="width:'+p+'%;background:'+col+'"></i></span><span class="bv">'+b.ok+'/'+b.n+' &middot; '+p+'%</span>';
    bd.appendChild(el);
  });
  renderReview(reviewWrongOnly);
}
let reviewWrongOnly=false;
function renderReview(wrongOnly){
  const list=document.getElementById('reviewList');list.innerHTML='';
  S.qs.forEach((q,i)=>{
    const a=S.ans[i];const correct=a===q.c;
    if(wrongOnly&&correct)return;
    const item=document.createElement('div');item.className='rvitem';
    const yourOpt=q.o.find(o=>o[0]===a);
    const corrOpt=q.o.find(o=>o[0]===q.c);
    const yourTxt=a?(a+'. '+(yourOpt?yourOpt[1]:'')):'Sin responder';
    const corrTxt=q.c+'. '+(corrOpt?corrOpt[1]:'');
    let html='<div class="rvq"><span class="rvi '+(correct?'ok':'bad')+'">'+(correct?'\u2713':'\u2717')+'</span><div class="rvt">'+escapeHtml(q.q)+'</div></div>';
    html+='<div class="rvans">';
    if(!correct)html+='<div class="ln"><span class="ll">Tu resp.</span><span class="yr">'+escapeHtml(yourTxt)+'</span></div>';
    html+='<div class="ln"><span class="ll">Correcta</span><span class="cr">'+escapeHtml(corrTxt)+'</span></div>';
    html+='<div class="ln"><span class="ll">Fuente</span><span style="color:var(--ink-dim)">'+q.sp+' &middot; '+(q.y?('Examen '+q.y):'año no registrado')+'</span></div>';
    html+='</div>';
    html+='<div class="fbk-act" style="padding:0 16px 14px"><button class="mini ai rv-ai" data-i="'+i+'">&#10024; Explicame por que</button></div>';
    html+='<div class="aiout" style="margin:0 16px 14px"></div>';
    item.innerHTML=html;
    list.appendChild(item);
  });
  if(!list.children.length)list.innerHTML='<div style="color:var(--ink-mut);padding:16px 0;font-size:14px">No hay preguntas falladas. Excelente.</div>';
  list.querySelectorAll('.rv-ai').forEach(b=>{
    const i=+b.dataset.i;
    const out=b.closest('.rvitem').querySelector('.aiout');
    /* si ya se explico durante el simulacro, se reutiliza sin volver a pedirla */
    if(S.aiCache&&S.aiCache[i]){paintAi(out,S.aiCache[i]);b.disabled=true;b.innerHTML='✅ Explicado';}
    b.onclick=function(){runAi(S.qs[i],S.ans[i],this,out,i);};
  });
}
document.getElementById('filterWrong').onclick=function(){reviewWrongOnly=!reviewWrongOnly;this.classList.toggle('sel',reviewWrongOnly);this.textContent=reviewWrongOnly?'Ver todas':'Solo falladas';renderReview(reviewWrongOnly);};

document.getElementById('retryWrong').onclick=()=>{
  const wrong=S.qs.filter((q,i)=>S.ans[i]!==q.c);
  if(!wrong.length){alert('No tienes preguntas falladas para repetir.');return;}
  setMode('practice');
  reviewWrongOnly=false;
  /* conserva el caracter efimero al repetir falladas de una lectura */
  startQuiz(wrong,false,S.lectura?{lectura:true}:undefined);window.scrollTo(0,0);
};
document.getElementById('newQuiz').onclick=()=>{renderLifetime();renderAreaGrid();resumePinta();show('home');window.scrollTo(0,0);};
document.getElementById('homeBtn').onclick=()=>{renderLifetime();renderAreaGrid();resumePinta();show('home');window.scrollTo(0,0);};

document.getElementById('startBtn').onclick=()=>{
  if(cfg.kind==='oficial'){
    const val=String(document.getElementById('oficialSelect').value);
    const min=+document.getElementById('oficialTime').value;
    if(val.startsWith('sim|')){
      const id=val.slice(4);
      const x=(SIMS||[]).find(z=>z.id===id);
      if(!x){alert('Ese simulacro ya no está disponible.');return;}
      simPool(id,x).then(pool=>{
        if(!pool||!pool.length)return alert('No se pudo cargar el simulacro. Revisa tu conexión.');
        startQuiz(pool,true,{limite:min*60,oficial:x.nombre,sim:true});
        window.scrollTo(0,0);
      });
      return;
    }
    const[ys,ps]=val.split('|');
    const y=+ys,p=ps||'';
    const pool=ALL.filter(q=>q.y===y&&(q.p||'')===p).sort((a,b)=>a.n-b.n);
    if(!pool.length){alert('Ese examen ya no está en el banco.');return;}
    startQuiz(pool,true,{limite:min*60,oficial:y+(p?' · Prueba '+p:'')});
    window.scrollTo(0,0);
    return;
  }
  if(cfg.kind==='smart'){
    const n=cfg.count>0?cfg.count:40;
    const pool=adaptivePool(n);
    if(!pool.length){alert('No quedan preguntas disponibles.');return;}
    startQuiz(pool,true);
  }else{
    let pool=poolFor();
    if(cfg.kind==='casos')pool=pool.filter(esCaso);
    if(pool.length<1){alert('No hay preguntas con esa selección. Ajusta los filtros.');return;}
    startQuiz(pool);
  }
  window.scrollTo(0,0);
};

function show(id){vozCalla();document.querySelectorAll('.screen').forEach(s=>s.classList.remove('on'));document.getElementById(id).classList.add('on');}

/* ===================== APP INSTALABLE Y RECORDATORIOS =====================
   La pagina se registra como PWA: service worker para abrir sin conexion,
   manifiesto para instalarse, insignia con los repasos vencidos y un
   recordatorio diario de la meta. El estado que el service worker necesita
   para avisar con la app cerrada se copia a IndexedDB, porque el worker no
   puede leer localStorage. */
const NOTILS='rm_noti_v1';
let NOTI={activo:false,hora:19,notificado:''};
try{Object.assign(NOTI,JSON.parse(localStorage.getItem(NOTILS))||{});}catch(e){}
function notiGuarda(){try{localStorage.setItem(NOTILS,JSON.stringify(NOTI));}catch(e){}}

let swReg=null,pwaEvt=null;
if('serviceWorker'in navigator&&(location.protocol==='https:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))){
  navigator.serviceWorker.register('sw.js').then(r=>{swReg=r;pwaPinta();}).catch(()=>{});
}

/* IndexedDB clave→valor, el mismo almacen que abre el service worker. */
function idbPon(clave,valor){
  return new Promise((ok,mal)=>{
    let pet;try{pet=indexedDB.open('rm_push',1);}catch(e){return mal(e);}
    pet.onupgradeneeded=()=>pet.result.createObjectStore('kv');
    pet.onerror=()=>mal(pet.error);
    pet.onsuccess=()=>{
      const db=pet.result,tx=db.transaction('kv','readwrite');
      tx.objectStore('kv').put(valor,clave);
      tx.oncomplete=()=>{ok();db.close();};
      tx.onerror=()=>{mal(tx.error);db.close();};
    };
  });
}
function notiPermiso(){return('Notification'in window)&&Notification.permission==='granted';}
function notiEstadoSync(){
  const hoy=isoLocal(),d=STATS.dias[hoy]||{n:0};
  idbPon('estado',{activo:!!NOTI.activo&&notiPermiso(),hora:NOTI.hora,notificado:NOTI.notificado,
    dia:hoy,hechas:d.n,meta:metaDiaria(),racha:rachaViva()}).catch(()=>{});
}
function badgePinta(){
  if(!('setAppBadge'in navigator))return;
  try{const r=srsEstado().repasar;r>0?navigator.setAppBadge(Math.min(r,99)):navigator.clearAppBadge();}catch(e){}
}
/* Cada guardado de progreso refresca el espejo del worker y la insignia.
   La nube añade su propio envoltorio mas abajo; los dos conviven. */
const guardaBase=saveStats;
saveStats=function(){guardaBase();notiEstadoSync();badgePinta();};

function esPWA(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}
function esIOS(){return/iPhone|iPad|iPod/i.test(navigator.userAgent);}
const HORA_TXT={7:'7:00 a. m.',12:'12:00 m.',17:'5:00 p. m.',19:'7:00 p. m.',20:'8:00 p. m.',21:'9:00 p. m.'};
function horaTxt(h){return HORA_TXT[h]||h+':00';}

function pwaStat(cls,txt){
  const el=document.getElementById('pwaStat');
  el.style.display='';el.className='aistat'+(cls?' '+cls:'');
  document.getElementById('pwaStatTxt').textContent=txt;
}
function pwaPinta(){
  const el=document.getElementById('pwaInfo');if(!el)return;
  const inst=esPWA()?'App instalada ✓'
    :esIOS()?'En iPhone/iPad: toca <b>Compartir</b> y luego <b>«Añadir a pantalla de inicio»</b>.'
    :pwaEvt?'Lista para instalarse con el botón.'
    :'Instalable desde el menú del navegador (⋮ &rarr; Instalar app).';
  const noti=!('Notification'in window)?'Recordatorios: este navegador no los soporta.'
    :(NOTI.activo&&notiPermiso())?'Recordatorio activo a las <b>'+horaTxt(NOTI.hora)+'</b>.'
    :'Recordatorio diario: desactivado.';
  el.innerHTML=inst+' · '+noti+' · Sin conexión: '+(swReg?'lista ✓':'se activa al abrir la app desde su dirección web.');
  const b=document.getElementById('notiActiva');
  b.innerHTML=(NOTI.activo&&notiPermiso())?'\u{1F515} Desactivar recordatorio':'\u{1F514} Activar recordatorio diario';
  const encendido=NOTI.activo&&notiPermiso();
  document.getElementById('notiHoraBox').style.display=encendido?'':'none';
  document.getElementById('notiPrueba').style.display=encendido?'':'none';
}

document.getElementById('pwaInstalar').onclick=async()=>{
  if(!pwaEvt)return;
  pwaEvt.prompt();
  const r=await pwaEvt.userChoice.catch(()=>null);
  if(r&&r.outcome==='accepted'){pwaEvt=null;document.getElementById('pwaInstalar').style.display='none';}
  pwaPinta();
};
addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();pwaEvt=e;
  const b=document.getElementById('pwaInstalar');if(b)b.style.display='';
  pwaPinta();
});
addEventListener('appinstalled',()=>{
  pwaEvt=null;
  const b=document.getElementById('pwaInstalar');if(b)b.style.display='none';
  pwaStat('ok','App instalada. Búscala en tu pantalla de inicio.');
  toast('\u{1F4F2}','App instalada');pwaPinta();
});

function notiMuestra(titulo,cuerpo){
  const op={body:cuerpo,icon:'assets/icon-192.png',badge:'assets/icon-192.png',tag:'meta-diaria'};
  if(swReg&&swReg.showNotification)return swReg.showNotification(titulo,op).catch(()=>{});
  try{new Notification(titulo,op);}catch(e){}
}
/* El temporizador en pagina cubre donde no hay periodic sync (iPhone,
   escritorio): avisa a la hora elegida mientras la app este abierta,
   aunque sea en otra pestaña. */
let notiT=null;
function notiRevisa(){
  if(!NOTI.activo||!notiPermiso())return;
  const hoy=isoLocal();
  if(NOTI.notificado===hoy)return;
  if(new Date().getHours()<NOTI.hora)return;
  const d=STATS.dias[hoy]||{n:0};
  if(d.n>=metaDiaria())return;
  const racha=rachaViva();
  notiMuestra('\u{1F525} No pierdas tu racha',
    (racha>0?'Tu racha va en '+racha+(racha===1?' día':' días')+' y hoy aún no está asegurada. ':'')+
    'Te faltan '+(metaDiaria()-d.n)+' preguntas para la meta de hoy.');
  NOTI.notificado=hoy;notiGuarda();notiEstadoSync();
}
function notiPrograma(){
  clearTimeout(notiT);
  if(!NOTI.activo||!notiPermiso())return;
  const ahora=new Date(),obj=new Date();
  obj.setHours(NOTI.hora,0,0,0);
  if(obj<=ahora)return notiRevisa();
  notiT=setTimeout(notiRevisa,Math.min(obj-ahora,2147000000));
}
async function notiPeriodic(){
  try{
    const reg=await navigator.serviceWorker.ready;
    if('periodicSync'in reg)await reg.periodicSync.register('recordatorio',{minInterval:4*3600*1000});
  }catch(e){/* sin soporte o sin permiso: el temporizador en pagina cubre */}
}
document.getElementById('notiActiva').onclick=async()=>{
  if(!('Notification'in window))return pwaStat('err','Este navegador no soporta notificaciones.');
  if(NOTI.activo&&notiPermiso()){
    NOTI.activo=false;notiGuarda();notiEstadoSync();clearTimeout(notiT);pwaPinta();
    return pwaStat('','Recordatorio desactivado.');
  }
  const p=await Notification.requestPermission();
  if(p!=='granted')return pwaStat('err','El navegador bloqueó las notificaciones. Actívalas en los ajustes del sitio (candado junto a la dirección) y vuelve a intentar.');
  NOTI.activo=true;notiGuarda();notiEstadoSync();notiPeriodic();notiPrograma();pwaPinta();
  pwaStat('ok',esPWA()||!esIOS()
    ?'Listo: te aviso a las '+horaTxt(NOTI.hora)+' si aún no cumples tu meta. En Android con la app instalada, incluso cerrada.'
    :'Listo. En iPhone instala primero la app (Compartir → Añadir a pantalla de inicio) para que lleguen mejor.');
};
document.getElementById('notiHora').onchange=function(){
  NOTI.hora=+this.value;NOTI.notificado='';notiGuarda();notiEstadoSync();notiPrograma();pwaPinta();
  pwaStat('ok','Recordatorio movido a las '+horaTxt(NOTI.hora)+'.');
};
document.getElementById('notiPrueba').onclick=()=>{
  if(!notiPermiso())return pwaStat('err','Primero activa las notificaciones.');
  notiMuestra('\u{1F514} Así se verá tu recordatorio','Te avisaré a las '+horaTxt(NOTI.hora)+' si aún no cumples la meta del día.');
  pwaStat('ok','Notificación de prueba enviada.');
};
addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'){notiPrograma();badgePinta();}
});
function pwaInicia(){
  const sel=document.getElementById('notiHora');
  if(![...sel.options].some(o=>o.value===String(NOTI.hora)))NOTI.hora=19;
  sel.value=String(NOTI.hora);
  pwaPinta();notiEstadoSync();notiPrograma();badgePinta();
  if(NOTI.activo&&notiPermiso())notiPeriodic();
}

/* ===================== PREGUNTAS DESDE TUS LECTURAS =====================
   El estudiante pega un texto (guia, capitulo, apuntes) y el modelo redacta
   preguntas de opcion multiple respondibles SOLO con ese texto, cada una con
   su explicacion. Usa el mismo transporte y configuracion del Tutor con IA.
   Las preguntas son efimeras: no entran al banco ni a la memoria de repasos. */
const LEC_SYSTEM='Eres un redactor experto de preguntas del Examen Nacional de Residentado Médico del Perú (CONAREME). '+
  'Recibirás un texto de estudio. Redacta preguntas de opción múltiple respondibles EXCLUSIVAMENTE con la información de ese texto, sin inventar datos externos; si el texto no da para todas, redacta solo las que sí se sustenten. '+
  'Devuelve SOLO un arreglo JSON válido, sin texto adicional ni markdown, con este formato exacto: '+
  '[{"q":"enunciado","o":["opción A","opción B","opción C","opción D"],"c":"A","e":"explicación breve: por qué la clave es correcta y por qué fallan las demás, citando el dato del texto"}] '+
  'Reglas: 4 opciones por pregunta, una sola correcta ("c" es su letra), distractores plausibles del mismo tema, español formal médico, y reparte las claves entre A, B, C y D.';

function lecStat(cls,txt){
  const el=document.getElementById('lecStat');
  el.style.display='';el.className='aistat'+(cls?' '+cls:'');
  document.getElementById('lecStatTxt').textContent=txt;
}
function lecValida(d){
  if(!Array.isArray(d))return null;
  const ok=[];
  for(const it of d){
    if(!it||typeof it.q!=='string'||!it.q.trim())continue;
    if(!Array.isArray(it.o)||it.o.length!==4||it.o.some(o=>typeof o!=='string'||!o.trim()))continue;
    if(!'ABCD'.includes(it.c))continue;
    ok.push({q:it.q.trim(),o:it.o.map(s=>s.trim()),c:it.c,e:typeof it.e==='string'?it.e.trim():''});
  }
  return ok.length?ok:null;
}
function lecPool(items){
  const base='lec'+Date.now();
  return items.map((it,i)=>({id:base+'-'+i,n:i+1,y:0,q:it.q,
    o:it.o.map((t,j)=>['ABCD'[j],t]),c:it.c,e:it.e,area:'Tus lecturas',sp:'Tu lectura'}));
}
document.getElementById('lecTexto').oninput=function(){
  document.getElementById('lecLargo').textContent=nf(this.value.length);
};
document.getElementById('lecGen').onclick=async()=>{
  const txt=document.getElementById('lecTexto').value.trim();
  const n=+document.getElementById('lecN').value||5;
  const estilo=document.getElementById('lecDif').value;
  if(txt.length<300)return lecStat('err','El texto es muy corto ('+txt.length+' caracteres). Pega al menos unas 10 líneas para que las preguntas valgan la pena.');
  if(!aiReady())return lecStat('err','Primero conecta el Tutor con IA (sección 12): esta función usa esa misma configuración.');
  const btn=document.getElementById('lecGen');
  btn.disabled=true;btn.textContent='Leyendo tu texto...';
  lecStat('','La IA está leyendo tu texto y redactando '+n+' preguntas. Suele tardar menos de un minuto...');
  try{
    const pedido='Texto de estudio:\n"""\n'+txt.slice(0,16000)+'\n"""\n\n'+
      'Redacta exactamente '+n+' preguntas'+
      (estilo==='clinica'
        ?' en formato de caso clínico breve (viñeta de paciente realista) que obligue a aplicar el texto'
        :' sobre los conceptos más importantes del texto')+
      '. Recuerda: devuelve SOLO el arreglo JSON.';
    const out=await aiPedir({model:AI.model,max_tokens:700+n*350,system:LEC_SYSTEM,
      messages:[{role:'user',content:pedido}]});
    let d=null;
    try{d=JSON.parse(out.replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,''));}
    catch(e){const m=out.match(/\[[\s\S]*\]/);if(m)try{d=JSON.parse(m[0]);}catch(e2){}}
    const items=lecValida(d);
    if(!items)throw new Error('El modelo no devolvió preguntas en el formato esperado. Vuelve a intentarlo.');
    lecStat('ok',items.length+' preguntas generadas de tu lectura. ¡A resolver!');
    startQuiz(lecPool(items),true,{lectura:true});
    window.scrollTo(0,0);
  }catch(e){
    lecStat('err',(e&&e.message)||'No se pudo generar. Revisa tu conexión y la configuración del tutor.');
  }finally{
    btn.disabled=false;btn.innerHTML='Generar preguntas de mi lectura →';
  }
};

/* ===================== LECTURA EN VOZ ALTA =====================
   Usa la sintesis de voz del propio navegador (sin internet ni costo).
   Con el altavoz encendido: lee cada pregunta con sus alternativas y, al
   responder, confirma o corrige y lee la explicacion; las explicaciones
   del tutor IA tambien se leen al llegar. Los textos largos se trocean
   por oraciones porque Chrome corta los parrafos muy largos. */
const VOZLS='rm_voz_v1';
let VOZ={on:false,vel:1};
try{Object.assign(VOZ,JSON.parse(localStorage.getItem(VOZLS))||{});}catch(e){}
function vozGuarda(){try{localStorage.setItem(VOZLS,JSON.stringify(VOZ));}catch(e){}}
function vozSoporta(){return 'speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;}
let vozElegida;
function vozVoz(){
  if(vozElegida!==undefined)return vozElegida;
  const pref=['es-PE','es-MX','es-US','es-419','es-CO','es-ES','es'];
  const vs=speechSynthesis.getVoices().filter(v=>/^es/i.test(v.lang));
  vs.sort((a,b)=>{
    const ia=pref.findIndex(p=>a.lang.replace('_','-').startsWith(p));
    const ib=pref.findIndex(p=>b.lang.replace('_','-').startsWith(p));
    return (ia<0?99:ia)-(ib<0?99:ib);
  });
  vozElegida=vs[0]||null;
  return vozElegida;
}
if(vozSoporta())speechSynthesis.onvoiceschanged=()=>{vozElegida=undefined;};
function vozCalla(){if(vozSoporta())try{speechSynthesis.cancel();}catch(e){}}
function voz(texto,fuerza){
  if((!VOZ.on&&!fuerza)||!vozSoporta()||!texto)return;
  vozCalla();
  const plano=String(texto).replace(/<[^>]+>/g,' ').replace(/\*\*/g,'').replace(/^[-*#]+\s*/gm,'').replace(/\s+/g,' ').trim();
  if(!plano)return;
  const oraciones=plano.match(/[^.;:!?]+[.;:!?]*\s*/g)||[plano];
  const trozos=[];let cur='';
  for(const o of oraciones){
    if((cur+o).length>200){if(cur)trozos.push(cur);cur=o;}
    else cur+=o;
  }
  if(cur)trozos.push(cur);
  for(const t of trozos){
    const u=new SpeechSynthesisUtterance(t.trim());
    const v=vozVoz();
    if(v)u.voice=v;
    u.lang=(v&&v.lang)||'es-ES';
    u.rate=VOZ.vel||1;
    speechSynthesis.speak(u);
  }
}
function vozPregunta(){
  if(!VOZ.on||!S)return;
  const q=S.qs[S.i];
  voz('Pregunta '+(S.i+1)+'. '+q.q+' . '+q.o.map(o=>'Opción '+o[0]+'. '+o[1]).join('. '));
}
/* Veredicto hablado al responder: confirma la clave y lee la explicacion
   local (la del texto de lectura si existe, o el dato de repaso del banco). */
function vozVeredicto(q,marcada,correcto){
  if(!VOZ.on||!S||S.mode!=='practice')return;
  const corrOpt=q.o.find(o=>o[0]===q.c);
  let habla=correcto
    ?'¡Correcto! La respuesta es la '+q.c+'. '+(corrOpt?corrOpt[1]:'')+'. '
    :'Incorrecto. Marcaste la '+marcada+'. La respuesta correcta es la '+q.c+'. '+(corrOpt?corrOpt[1]:'')+'. ';
  if(q.e)habla+=q.e;
  else{
    const ps=pistasFor(q);
    if(ps.length)habla+=ps[0];
  }
  voz(habla);
}
function vozPintaBtn(){
  for(const id of ['vozBtn','vozBtnHome']){
    const b=document.getElementById(id);if(!b)continue;
    b.innerHTML=VOZ.on?'\u{1F50A}':'\u{1F507}';
    b.classList.toggle('on',VOZ.on);
    b.title=VOZ.on?'Lectura en voz alta: activada (toca para apagar)':'Activar lectura en voz alta';
  }
}
function vozToggle(){
  if(!vozSoporta())return toast('\u{1F507}','Este navegador no soporta lectura en voz alta');
  VOZ.on=!VOZ.on;vozGuarda();vozPintaBtn();
  if(VOZ.on){
    if(S&&S.ans[S.i]===null)vozPregunta();
    else voz('Lectura en voz alta activada. Te leeré las preguntas, las respuestas y las lecturas.');
  }else vozCalla();
}
document.getElementById('vozBtn').onclick=vozToggle;
document.getElementById('vozBtnHome').onclick=vozToggle;
/* Resultados hablados al terminar un simulacro. */
function vozResultados(n,ok,pct,frase){
  if(!VOZ.on)return;
  voz('Simulacro terminado. '+frase+'. Obtuviste '+ok+' de '+n+' correctas: '+pct+' por ciento.');
}
document.getElementById('bibOir').onclick=()=>{
  if(!vozSoporta())return toast('\u{1F507}','Este navegador no soporta lectura en voz alta');
  if(BIB_ACTUAL)voz(BIB_ACTUAL.t+'. '+mdPlano(BIB_ACTUAL.x),true);
};

/* ===================== LECTURAS GUIADAS =====================
   Biblioteca personal: el estudiante pega un capitulo (p. ej. de su
   Villamemo), la app lo parte en lecturas cortas y las guarda SOLO en este
   navegador. Al estudiar se presenta una lectura al azar (prioriza las
   menos vistas); tras leerla, la IA redacta preguntas solo sobre ese texto,
   y en cada repaso se le exige variar: recibe los enunciados ya usados en
   esa lectura para no repetirlos. */
const BIBLS='rm_biblio_v1';
let BIB={ls:[]};
try{Object.assign(BIB,JSON.parse(localStorage.getItem(BIBLS))||{});}catch(e){}
if(!Array.isArray(BIB.ls))BIB.ls=[];
function bibGuarda(){try{localStorage.setItem(BIBLS,JSON.stringify(BIB));}catch(e){
  lecStat('err','La biblioteca ya no cabe en el navegador. Vacíala o guarda capítulos más cortos.');}}

function bibEsTitulo(s){
  const x=s.trim();
  if(x.length<4||x.length>90)return false;
  if(/^[IVXL]+[\.\)]\s*\S/.test(x))return true;
  if(/^\d{1,2}\\?[\.\)]\s*\S/.test(x)&&x.replace(/[^a-zñáéíóú]/g,'')==='')return true;
  const letras=x.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g,'');
  return letras.length>=5&&x===x.toUpperCase()&&/[A-ZÁÉÍÓÚÑ]{4}/.test(letras);
}
/* Parte el texto en lecturas de ~1200-2500 caracteres cortando en titulos
   o, si no hay, en limites de parrafo. */
function bibParte(texto){
  const out=[];
  let tit='',parrafos=[],len=0;
  const cierra=()=>{
    const x=parrafos.join('\n').trim();
    if(x.length>=250)out.push({t:tit||('Lectura '+(out.length+1)),x});
    tit='';parrafos=[];len=0;
  };
  for(const cruda of texto.split(/\r?\n/)){
    const s=cruda.trim();
    if(!s)continue;
    if(/^(imagen escaneada|villamedic|villa medic|mejores m[eé]dicos|p[aá]gina \d+)\.?$/i.test(s))continue;
    if(/^[\W\d]{6,}$/.test(s))continue;   /* basura de OCR: solo signos/numeros */
    if(bibEsTitulo(s)){
      if(len>650)cierra();
      if(!parrafos.length&&!tit){tit=s;continue;}
      parrafos.push('## '+s);len+=s.length;continue;
    }
    parrafos.push(s);len+=s.length;
    if(len>=2500)cierra();
  }
  cierra();
  return out;
}
function bibPinta(){
  const el=document.getElementById('bibInfo');if(!el)return;
  const n=BIB.ls.length;
  const vistas=BIB.ls.filter(l=>l.v>0).length;
  el.innerHTML=n
    ? '<b>'+nf(n)+'</b> lecturas en tu biblioteca · <b>'+nf(vistas)+'</b> ya estudiadas · '+
      nf(BIB.ls.reduce((s,l)=>s+l.x.length,0))+' caracteres'
    : 'Tu biblioteca está vacía. Pega arriba un capítulo y tócale «Guardar».';
  document.getElementById('bibVaciar').style.display=n?'':'none';
}
document.getElementById('bibGuardar').onclick=()=>{
  const txt=document.getElementById('lecTexto').value.trim();
  if(txt.length<500)return lecStat('err','Pega primero un texto largo (un capítulo entero funciona mejor).');
  const nuevas=bibParte(txt);
  if(!nuevas.length)return lecStat('err','No pude armar lecturas con ese texto. ¿Está completo?');
  const base=Date.now();
  nuevas.forEach((l,i)=>BIB.ls.push({id:base+'-'+i,t:l.t.slice(0,90),x:l.x,v:0,prev:[]}));
  bibGuarda();bibPinta();
  document.getElementById('lecTexto').value='';
  document.getElementById('lecLargo').textContent='0';
  lecStat('ok','Guardadas '+nuevas.length+' lecturas. Toca «Estudiar una lectura al azar» cuando quieras.');
  toast('\u{1F4DA}',nuevas.length+' lecturas guardadas');
};
document.getElementById('bibVaciar').onclick=()=>{
  if(!confirm('¿Vaciar tu biblioteca de lecturas ('+BIB.ls.length+')? Esto no toca tu progreso ni el banco.'))return;
  BIB.ls=[];bibGuarda();bibPinta();
  lecStat('','Biblioteca vaciada.');
};

let BIB_ACTUAL=null;
/* Pinta la pantalla de lectura para cualquier lectura (de la biblioteca
   personal o de un modulo Villamemo incluido en la app). */
/* Markdown mínimo de las lecturas: ## sección, - viñeta, > dato clave, | tabla |, **negrita**.
   Los textos pegados por el usuario (sin marcas) se ven como párrafos normales. */
function mdInline(t){return esc(t).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');}
function mdPlano(x){return String(x||'').replace(/^#+\s*/gm,'').replace(/^>\s*/gm,'').replace(/^-\s+/gm,'').replace(/\*\*/g,'').replace(/\|/g,' ').replace(/^\s*[-:\s]+$/gm,'');}
function mdLectura(x){
  const L=String(x||'').split('\n');let out='',i=0;
  while(i<L.length){
    const l=L[i].trim();
    if(!l){i++;continue;}
    if(/^#{2,3}\s/.test(l)){out+='<h3 class="lsec">'+mdInline(l.replace(/^#+\s*/,''))+'</h3>';i++;continue;}
    if(/^[-•✓]\s/.test(l)){
      out+='<ul class="lul">';
      while(i<L.length&&/^[-•✓]\s/.test(L[i].trim())){out+='<li>'+mdInline(L[i].trim().replace(/^[-•✓]\s+/,''))+'</li>';i++;}
      out+='</ul>';continue;
    }
    if(l.startsWith('>')){
      const b=[];while(i<L.length&&L[i].trim().startsWith('>')){b.push(L[i].trim().replace(/^>\s?/,''));i++;}
      out+='<div class="lkey">'+b.map(mdInline).join('<br>')+'</div>';continue;
    }
    if(l.startsWith('|')){
      const filas=[];while(i<L.length&&L[i].trim().startsWith('|')){filas.push(L[i].trim());i++;}
      const celdas=r=>r.replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
      const datos=filas.filter(r=>!/^\|[\s:\-|]+\|$/.test(r)).map(celdas);
      if(datos.length){
        out+='<div class="ltab"><table><thead><tr>'+datos[0].map(c=>'<th>'+mdInline(c)+'</th>').join('')+'</tr></thead><tbody>'+
          datos.slice(1).map(r=>'<tr>'+r.map(c=>'<td>'+mdInline(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
      }
      continue;
    }
    out+='<p>'+mdInline(l)+'</p>';i++;
  }
  return out;
}
function bibMuestra(lec,fuente,pos,total){
  BIB_ACTUAL=lec;
  document.getElementById('bibTitulo').textContent=lec.t;
  document.getElementById('bibFuente').textContent=fuente;
  document.getElementById('bibMeta').innerHTML='Lectura <b>'+pos+'</b> / '+total;
  document.getElementById('bibVeces').textContent=lec.v?('Estudiada '+lec.v+(lec.v===1?' vez':' veces')):'Nueva';
  document.getElementById('bibCuerpo').innerHTML=mdLectura(lec.x);
  const nav=document.getElementById('bibNav');nav.hidden=!lec.mod;
  if(lec.mod){document.getElementById('bibPrev').disabled=lec.idx<=0;document.getElementById('bibNext').disabled=lec.idx>=lec.total-1;}
  const st=document.getElementById('bibStat');st.style.display='none';
  const b=document.getElementById('bibListo');b.disabled=false;
  b.innerHTML='✅ Ya la leí — hazme preguntas →';
  show('lectura');window.scrollTo(0,0);
  /* con el altavoz activado, la lectura se narra sola al abrirse */
  if(VOZ.on)voz(lec.t+'. '+mdPlano(lec.x));
}
document.getElementById('bibEstudiar').onclick=()=>{
  if(!BIB.ls.length)return lecStat('err','Tu biblioteca está vacía: pega arriba un capítulo y guárdalo primero.');
  if(!aiReady())return lecStat('err','Conecta primero el Tutor con IA (sección 12): las preguntas de cada lectura las redacta la IA.');
  /* al azar entre las menos estudiadas, para rotar toda la biblioteca */
  const minV=Math.min(...BIB.ls.map(l=>l.v||0));
  const cand=BIB.ls.filter(l=>(l.v||0)===minV);
  const lec=cand[Math.floor(Math.random()*cand.length)];
  bibMuestra(lec,'Tu biblioteca',BIB.ls.indexOf(lec)+1,BIB.ls.length);
};

/* ---- Modulos Villamemo incluidos en la app ---- */
const VMLS='rm_vm_v1';
let VM={prog:{}};
try{Object.assign(VM,JSON.parse(localStorage.getItem(VMLS))||{});}catch(e){}
if(!VM.prog||typeof VM.prog!=='object')VM.prog={};
function vmGuarda(){try{localStorage.setItem(VMLS,JSON.stringify(VM));}catch(e){}}
let VM_INDICE=null;const VM_CACHE={};
async function vmCarga(){
  try{
    const r=await fetch('lecturas/indice.json');
    if(!r.ok)return;
    VM_INDICE=await r.json();
    if(!Array.isArray(VM_INDICE)||!VM_INDICE.length)return;
    const s=document.getElementById('vmModulo');s.innerHTML='';
    for(const m of VM_INDICE){
      const o=document.createElement('option');
      o.value=m.id;o.textContent=m.nombre+' · '+m.n+' lecturas';
      s.appendChild(o);
    }
    s.onchange=vmPinta;
    document.getElementById('vmBox').style.display='';
    vmPinta();
  }catch(e){/* sin red y sin cache: el bloque queda oculto y la app sigue */}
}
function vmProg(m){
  /* el progreso se guarda por posicion; si el modulo se reestructura (ver), se reinicia */
  let prog=VM.prog[m.id];
  if(!prog||(prog.ver||1)!==(m.ver||1))prog=VM.prog[m.id]={v:{},prev:{},ver:m.ver||1,ult:-1};
  return prog;
}
async function vmLecturas(id){
  if(VM_CACHE[id])return VM_CACHE[id];
  const r=await fetch('lecturas/'+id+'.json');
  if(!r.ok)throw new Error('No se pudo cargar el módulo. Revisa tu conexión.');
  return VM_CACHE[id]=await r.json();
}
function vmPinta(){
  const id=document.getElementById('vmModulo').value;
  const m=(VM_INDICE||[]).find(x=>x.id===id);if(!m)return;
  const prog=vmProg(m);
  const vistas=Object.values(prog.v||{}).filter(n=>n>0).length;
  document.getElementById('vmInfo').textContent=
    vistas?('Llevas '+vistas+' de '+m.n+' lecturas estudiadas en este módulo.')
          :('Módulo nuevo: '+m.n+' lecturas te esperan.');
  const sel=document.getElementById('vmTema');
  if(sel.dataset.mod===id)return;
  sel.dataset.mod=id;sel.innerHTML='<option value="">Cargando temas…</option>';
  vmLecturas(id).then(ls=>{
    if(sel.dataset.mod!==id)return;
    const sig=Math.min((prog.ult??-1)+1,ls.length-1);
    sel.innerHTML=ls.map((l,i)=>'<option value="'+i+'"'+(i===sig?' selected':'')+'>'+(i+1)+'. '+esc(l.t)+((prog.v[i]||0)>0?'  ✓':'')+'</option>').join('');
  }).catch(()=>{sel.innerHTML='<option value="">Sin conexión: no se pudo cargar</option>';});
}
async function vmAbre(id,i){
  const m=(VM_INDICE||[]).find(x=>x.id===id);if(!m)return;
  const ls=await vmLecturas(id);
  i=Math.max(0,Math.min(ls.length-1,i));
  const prog=vmProg(m);prog.ult=i;vmGuarda();
  const lec={t:ls[i].t,x:ls[i].x,v:prog.v[i]||0,prev:(prog.prev&&prog.prev[i])||[],mod:id,idx:i,total:ls.length,
    guardar(){
      prog.v[i]=this.v;
      (prog.prev||(prog.prev={}))[i]=this.prev;
      vmGuarda();document.getElementById('vmTema').dataset.mod='';vmPinta();
    }};
  bibMuestra(lec,m.nombre,i+1,ls.length);
}
async function vmBoton(btn,elegir){
  const id=document.getElementById('vmModulo').value;
  const m=(VM_INDICE||[]).find(x=>x.id===id);if(!m)return;
  btn.disabled=true;
  try{const ls=await vmLecturas(id);await vmAbre(id,elegir(ls,vmProg(m)));}
  catch(e){lecStat('err',(e&&e.message)||'No se pudo cargar el módulo.');}
  finally{btn.disabled=false;}
}
document.getElementById('vmLeer').onclick=function(){
  const t=document.getElementById('vmTema').value;
  vmBoton(this,(ls,prog)=>t!==''?+t:Math.min((prog.ult??-1)+1,ls.length-1));
};
document.getElementById('vmEstudiar').onclick=function(){
  vmBoton(this,(ls,prog)=>{
    const minV=Math.min(...ls.map((_,i)=>prog.v[i]||0));
    const c=ls.map((_,i)=>i).filter(i=>(prog.v[i]||0)===minV);
    return c[Math.floor(Math.random()*c.length)];
  });
};
document.getElementById('bibPrev').onclick=()=>{const l=BIB_ACTUAL;if(l&&l.mod)vmAbre(l.mod,l.idx-1);};
document.getElementById('bibNext').onclick=()=>{const l=BIB_ACTUAL;if(l&&l.mod)vmAbre(l.mod,l.idx+1);};
function bibStat(cls,txt){
  const el=document.getElementById('bibStat');
  el.style.display='';el.className='aistat'+(cls?' '+cls:'');
  document.getElementById('bibStatTxt').textContent=txt;
}
document.getElementById('bibSalir').onclick=()=>{show('home');};
document.getElementById('bibListo').onclick=async()=>{
  const lec=BIB_ACTUAL;if(!lec)return;
  if(!aiReady())return bibStat('err','Las preguntas las redacta el Tutor con IA: conéctalo en la sección 12. Mientras tanto puedes seguir leyendo.');
  const btn=document.getElementById('bibListo');
  btn.disabled=true;btn.textContent='Escribiendo tus preguntas...';
  const n=3+Math.floor(Math.random()*3);          /* 3 a 5, al azar */
  const estilo=Math.random()<0.5?'clinica':'directa';
  bibStat('','La IA está redactando '+n+' preguntas nuevas sobre esta lectura...');
  try{
    let pedido='Texto de estudio:\n"""\n'+lec.x.slice(0,16000)+'\n"""\n\n'+
      'Redacta exactamente '+n+' preguntas'+
      (estilo==='clinica'
        ?' en formato de caso clínico breve que obligue a aplicar el texto'
        :' sobre los conceptos más importantes del texto')+'.';
    if(lec.prev&&lec.prev.length){
      pedido+='\n\nYa se usaron antes estas preguntas sobre este mismo texto; redacta preguntas DIFERENTES, '+
        'sobre otros datos o con otro enfoque:\n'+lec.prev.slice(-10).map(s=>'- '+s).join('\n');
    }
    pedido+='\n\nRecuerda: devuelve SOLO el arreglo JSON.';
    const out=await aiPedir({model:AI.model,max_tokens:700+n*350,system:LEC_SYSTEM,
      messages:[{role:'user',content:pedido}]});
    let d=null;
    try{d=JSON.parse(out.replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,''));}
    catch(e){const m=out.match(/\[[\s\S]*\]/);if(m)try{d=JSON.parse(m[0]);}catch(e2){}}
    const items=lecValida(d);
    if(!items)throw new Error('El modelo no devolvió preguntas válidas. Vuelve a intentarlo.');
    lec.v=(lec.v||0)+1;
    lec.prev=(lec.prev||[]).concat(items.map(q=>q.q.slice(0,140))).slice(-15);
    if(lec.guardar)lec.guardar();          /* lectura de un modulo incluido */
    else{bibGuarda();bibPinta();}          /* lectura de la biblioteca personal */
    startQuiz(lecPool(items),true,{lectura:true});
    window.scrollTo(0,0);
  }catch(e){
    bibStat('err',(e&&e.message)||'No se pudo generar. Revisa la conexión del tutor.');
    btn.disabled=false;btn.innerHTML='✅ Ya la leí — hazme preguntas →';
  }
};

/* ===================== SIMULACROS DE ACADEMIA =====================
   Examenes de practica de las academias (extraidos del Drive del usuario
   con sus claves verificadas). Se rinden con reloj como un examen completo,
   pero no tocan las estadisticas del banco oficial. */
let SIMS=null;const SIM_CACHE={};
async function simCarga(){
  try{
    const r=await fetch('simulacros/indice.json');
    if(!r.ok)return;
    SIMS=await r.json();
    if(Array.isArray(SIMS)&&SIMS.length)pintaOficiales();
  }catch(e){/* sin red y sin cache: el grupo simplemente no aparece */}
}
async function simPool(id,meta){
  try{
    let d=SIM_CACHE[id];
    if(!d){
      const r=await fetch('simulacros/'+id+'.json');
      if(!r.ok)return null;
      d=SIM_CACHE[id]=await r.json();
    }
    const LET='ABCDE';
    return d.map((p,i)=>({id:'sim-'+id+'-'+i,n:i+1,y:0,q:p.q,
      o:p.o.map((t,j)=>[LET[j],t]),c:p.c,e:p.e||'',
      area:'Simulacro de academia',sp:meta.nombre}));
  }catch(e){return null;}
}

/* ===================== PLAN DE ESTUDIOS =====================
   Un plan semanal hasta la fecha del examen. No inventa contenido: ordena
   las areas por su peso real en el banco y por la precision del estudiante,
   y reparte fases de cimientos, integracion y recta final. Se guarda la
   fecha y las horas para regenerarlo al volver. */
const PLANLS='rm_plan_v1';
let PLAN={fecha:'',horas:4};
try{Object.assign(PLAN,JSON.parse(localStorage.getItem(PLANLS))||{});}catch(e){}
function planGuarda(){try{localStorage.setItem(PLANLS,JSON.stringify(PLAN));}catch(e){}}

function planOrden(){
  return AREAS.map(a=>{
    const st=aggAreaStats(a);
    const peso=(ACOUNT[a]||0)/(TOTAL||1);
    /* Sin datos suficientes se asume 60%: ni regala el area ni la condena. */
    const acc=st.seen>=10?st.pct:60;
    return{a,peso,acc,score:peso*(1.65-acc/100)};
  }).sort((x,y)=>y.score-x.score);
}
function planDebiles(a){
  const sps=Object.keys(BANK[a]||{});
  const con=sps.map(sp=>{const s=STATS.bySp[sp];
    return{sp,seen:s?s.seen:0,acc:s&&s.seen?s.ok/s.seen:null,n:BANK[a][sp].length};});
  const flojas=con.filter(x=>x.seen>=3&&x.acc!==null).sort((x,y)=>x.acc-y.acc).slice(0,3);
  if(flojas.length)return flojas.map(x=>x.sp);
  return con.sort((x,y)=>y.n-x.n).slice(0,3).map(x=>x.sp);
}
function planRango(ini,fin){
  const f=d=>d.toLocaleDateString('es-PE',{day:'numeric',month:'short'});
  return f(ini)+' – '+f(fin);
}
function planArma(avisa){
  const fv=document.getElementById('planFecha').value;
  const horas=+document.getElementById('planHoras').value||4;
  const out=document.getElementById('planOut');
  if(!fv){if(avisa)out.innerHTML='<div class="plnota">Elige primero la fecha de tu examen.</div>';return;}
  const[a,m,d]=fv.split('-').map(Number);
  const examen=new Date(a,m-1,d);
  const hoy=new Date();hoy.setHours(0,0,0,0);
  const dias=Math.round((examen-hoy)/DIA);
  if(dias<1){out.innerHTML='<div class="plnota">Esa fecha ya pasó o es hoy. Elige una fecha futura.</div>';return;}
  PLAN.fecha=fv;PLAN.horas=horas;planGuarda();

  const semanas=Math.max(1,Math.ceil(dias/7));
  const porDia=Math.min(150,Math.max(metaDiaria(),horas*15));
  /* Reparto de fases: cimientos (estudio por area), integracion (simulacros
     mixtos) y recta final (repaso y descanso). Con poco tiempo se comprime. */
  const recta=semanas>=2?1:0;
  const integ=semanas>=6?Math.max(1,Math.round((semanas-recta)*0.3)):(semanas>=3?1:0);
  const cim=semanas-integ-recta;
  const orden=planOrden();

  /* Las semanas de cimientos se reparten proporcionales a la necesidad de
     cada area, con el metodo del mayor resto para que sumen exacto. */
  let reparto=[];
  if(cim>0){
    const tot=orden.reduce((s,x)=>s+x.score,0)||1;
    const crudos=orden.map(x=>({a:x.a,v:cim*x.score/tot}));
    reparto=crudos.map(x=>({a:x.a,n:Math.floor(x.v),r:x.v%1}));
    let falta=cim-reparto.reduce((s,x)=>s+x.n,0);
    reparto.sort((x,y)=>y.r-x.r);
    if(reparto.length)for(let i=0;falta>0;i=(i+1)%reparto.length){if(reparto[i].n<cim){reparto[i].n++;falta--;}}
    reparto=reparto.filter(x=>x.n>0);
    /* Devuelve el orden por prioridad: lo mas debil primero. */
    reparto.sort((x,y)=>orden.findIndex(o=>o.a===x.a)-orden.findIndex(o=>o.a===y.a));
  }
  const colaAreas=[];
  for(const r of reparto)for(let i=0;i<r.n;i++)colaAreas.push(r.a);

  let html='<div class="plcab">'+
    '<span class="pld">\u{1F4C5} '+dias+(dias===1?' día':' días')+' para el examen</span>'+
    '<span class="pld">\u{1F4DA} '+semanas+(semanas===1?' semana':' semanas')+' de plan</span>'+
    '<span class="pld">\u{270D} ~'+porDia+' preguntas/día</span></div>';

  let si=0;
  const semanaCard=(titulo,fechas,cuerpo,botones)=>
    '<div class="plsem"><h4>'+titulo+'</h4><div class="plf">'+fechas+'</div>'+cuerpo+
    (botones?'<div class="plbtns">'+botones+'</div>':'')+'</div>';
  const fechasDe=i=>{
    const ini=new Date(hoy.getTime()+i*7*DIA);
    let fin=new Date(ini.getTime()+6*DIA);
    if(fin>examen)fin=examen;
    return planRango(ini,fin);
  };

  if(cim>0){
    html+='<div class="plfase">Fase 1 · Cimientos por área<span class="rule"></span></div>';
    for(let i=0;i<cim;i++,si++){
      const area=colaAreas[i]||orden[i%orden.length].a;
      const deb=planDebiles(area);
      const st=aggAreaStats(area);
      html+=semanaCard('Semana '+(si+1)+' · '+esc(area),fechasDe(si),
        '<ul>'+
        '<li>Diario: una sesión <b>Inteligente</b> (primero tus repasos vencidos) hasta llegar a ~<b>'+porDia+'</b> preguntas.</li>'+
        '<li>3 días: <b>práctica libre de '+esc(area)+'</b>, con foco en '+deb.map(esc).join(', ')+'.</li>'+
        '<li>1 día: <b>casos clínicos</b> del área, para armar el razonamiento diagnóstico.</li>'+
        '<li>Fin de semana: revisa tus falladas y estudia la teoría con las <b>fuentes confiables</b> del área (sección 07).</li>'+
        (st.seen?'<li>Vas <b>'+st.pct+'%</b> de precisión en '+esc(area)+' ('+nf(st.seen)+' respondidas): el plan le dio '+(reparto.find(r=>r.a===area)||{n:1}).n+' semana(s) por eso.</li>':'')+
        '</ul>',
        '<button data-plan-practica="'+esc(area)+'">Practicar '+esc(area)+' →</button>'+
        '<button data-plan-casos="'+esc(area)+'">Casos clínicos →</button>');
    }
  }
  if(integ>0){
    html+='<div class="plfase">Fase 2 · Integración y simulacros<span class="rule"></span></div>';
    for(let i=0;i<integ;i++,si++){
      html+=semanaCard('Semana '+(si+1)+' · Simulacros mixtos',fechasDe(si),
        '<ul>'+
        '<li>Diario: sesión <b>Inteligente</b> corta para no dejar vencer repasos.</li>'+
        '<li>3 días: simulacros mixtos de <b>50–100 preguntas</b> de todas las áreas.</li>'+
        '<li>1 día: un <b>examen completo oficial</b> cronometrado, en horario parecido al real.</li>'+
        '<li>Después de cada simulacro, repite tus <b>falladas</b> y anota el porqué de cada error.</li>'+
        '</ul>',
        '<button data-plan-kind="smart">Sesión inteligente →</button>'+
        '<button data-plan-kind="oficial">Examen completo →</button>');
    }
  }
  if(recta>0){
    html+='<div class="plfase">Fase 3 · Recta final<span class="rule"></span></div>';
    html+=semanaCard('Semana '+(si+1)+' · Repaso y descanso',fechasDe(si),
      '<ul>'+
      '<li>Solo <b>repasos vencidos</b> (sesiones Inteligentes cortas): nada de temas nuevos.</li>'+
      '<li>Al inicio de la semana, un último <b>examen completo</b> de ensayo; ninguno en los 2 días finales.</li>'+
      '<li>Últimos 2 días: repaso ligero de apuntes, tus falladas más repetidas y <b>dormir 7–8 horas</b>.</li>'+
      '<li>La víspera: prepara documentos y ruta al local, cena ligero y acuéstate temprano.</li>'+
      '</ul>',
      '<button data-plan-kind="smart">Repasos vencidos →</button>');
  }
  html+='<div class="plnota">El plan usa el método con más respaldo en la evidencia: <b>práctica activa con preguntas</b> '+
    '(testing effect) y <b>repetición espaciada</b>, por encima de releer o subrayar. Regenera el plan cada semana: '+
    'se reacomoda solo con tu precisión más reciente.</div>';
  out.innerHTML=html;
  if(avisa)toast('\u{1F4C5}','Plan de estudios listo');
}
document.getElementById('planGen').onclick=()=>planArma(true);
/* Los botones del plan preconfiguran el simulador y llevan a la seccion. */
document.getElementById('planOut').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const irCfg=()=>document.getElementById('kindSeg').closest('.panel')
    .previousElementSibling.scrollIntoView({behavior:'smooth'});
  if(b.dataset.planPractica){
    setKind('free');cfg.area=b.dataset.planPractica;cfg.sp='all';
    renderAreaChips();renderSpSelect();updateAvail();irCfg();
  }else if(b.dataset.planCasos){
    setKind('casos');cfg.area=b.dataset.planCasos;cfg.sp='all';
    renderAreaChips();renderSpSelect();updateAvail();irCfg();
  }else if(b.dataset.planKind){
    setKind(b.dataset.planKind);irCfg();
  }
});
function planInicia(){
  const f=document.getElementById('planFecha');
  const hoy=new Date();hoy.setHours(0,0,0,0);
  f.min=isoMas(isoLocal(),1);
  if(PLAN.fecha)f.value=PLAN.fecha;
  if(PLAN.horas)document.getElementById('planHoras').value=String(PLAN.horas);
  f.onchange=()=>planArma(false);
  document.getElementById('planHoras').onchange=()=>{if(f.value)planArma(false);};
  if(PLAN.fecha&&PLAN.fecha>isoLocal())planArma(false);
  fuentesPinta();
}

/* ===================== FUENTES CONFIABLES =====================
   Bibliografia academica de referencia y portales de organismos oficiales.
   Solo enlaces a portadas institucionales: los documentos cambian de URL,
   las instituciones no. */
const FUENTES=[
 {t:'Para todo el examen',ico:'⭐',gr:[
   {g:'Oficiales del proceso',it:[
     '<a href="https://www.conareme.org.pe" target="_blank" rel="noopener">CONAREME</a> — convocatoria, cronograma, temario y resultados oficiales del Residentado.',
     '<a href="https://www.gob.pe/minsa" target="_blank" rel="noopener">MINSA</a> — normas técnicas de salud y guías de práctica clínica vigentes del Perú.',
     '<a href="https://bvs.minsa.gob.pe" target="_blank" rel="noopener">BVS MINSA</a> — biblioteca virtual con los documentos normativos en texto completo.']},
   {g:'Evidencia y consulta',it:[
     '<a href="https://pubmed.ncbi.nlm.nih.gov" target="_blank" rel="noopener">PubMed</a> — buscador de literatura biomédica (NIH, EE.UU.).',
     '<a href="https://www.cochranelibrary.com" target="_blank" rel="noopener">Cochrane Library</a> — revisiones sistemáticas, el mayor nivel de evidencia.',
     '<a href="https://www.who.int/es" target="_blank" rel="noopener">OMS</a> y <a href="https://www.paho.org/es" target="_blank" rel="noopener">OPS</a> — lineamientos internacionales y material técnico en español.',
     '<a href="https://www.nice.org.uk" target="_blank" rel="noopener">NICE</a> (Reino Unido) — guías clínicas de referencia mundial.']}]},
 {t:'Clínicas',ico:'\u{1FA7A}',gr:[
   {g:'Libros de referencia',it:[
     '<b>Harrison</b>. Principios de Medicina Interna — el texto base de medicina interna.',
     '<b>Farreras-Rozman</b>. Medicina Interna — referencia clásica en español.',
     '<b>Manual Washington</b> de Terapéutica Médica — manejo práctico y dosis.']},
   {g:'Guías y portales',it:[
     'Guías de práctica clínica del <a href="https://www.gob.pe/minsa" target="_blank" rel="noopener">MINSA</a> y del IETSI (<a href="https://www.essalud.gob.pe" target="_blank" rel="noopener">EsSalud</a>).',
     '<a href="https://www.cdc.gov" target="_blank" rel="noopener">CDC (EE.UU.)</a> — infectología, vacunas y manejo de brotes.',
     'Guías por especialidad: ADA (diabetes), GOLD (EPOC), AHA/ACC (cardiología), KDIGO (nefrología) — búscalas siempre en su edición del año en curso.']}]},
 {t:'Cirugía',ico:'\u{1F52A}',gr:[
   {g:'Libros de referencia',it:[
     '<b>Schwartz</b>. Principios de Cirugía — el texto más usado para el examen.',
     '<b>Sabiston</b>. Tratado de Cirugía — referencia complementaria.',
     '<b>ATLS</b> (Colegio Americano de Cirujanos) — manejo inicial del trauma, muy preguntado.']},
   {g:'Guías y portales',it:[
     'Guías de trauma y emergencias quirúrgicas de la <a href="https://www.facs.org" target="_blank" rel="noopener">ACS</a>.',
     'Normas MINSA de manejo quirúrgico y listas de verificación de cirugía segura (<a href="https://bvs.minsa.gob.pe" target="_blank" rel="noopener">BVS MINSA</a>, OMS).']}]},
 {t:'Gineco-Obstetricia',ico:'\u{1F930}',gr:[
   {g:'Libros de referencia',it:[
     '<b>Williams</b>. Obstetricia — la referencia obstétrica por excelencia.',
     '<b>Berek y Novak</b>. Ginecología — texto base de ginecología.']},
   {g:'Guías y portales',it:[
     'Normas de salud materna y neonatal del <a href="https://www.gob.pe/minsa" target="_blank" rel="noopener">MINSA</a> (claves rojas, azul y amarilla; ITS; planificación familiar).',
     '<a href="https://www.acog.org" target="_blank" rel="noopener">ACOG</a> — boletines de práctica de referencia internacional.',
     '<a href="https://www.who.int/es" target="_blank" rel="noopener">OMS</a> — recomendaciones de atención del embarazo y parto.']}]},
 {t:'Pediatría',ico:'\u{1F476}',gr:[
   {g:'Libros de referencia',it:[
     '<b>Nelson</b>. Tratado de Pediatría — el texto base pediátrico.']},
   {g:'Guías y portales',it:[
     'Normas MINSA muy preguntadas: <b>CRED</b>, <b>inmunizaciones</b> (esquema nacional vigente), <b>anemia infantil</b> y desnutrición (<a href="https://bvs.minsa.gob.pe" target="_blank" rel="noopener">BVS MINSA</a>).',
     '<b>AIEPI</b> (OPS/OMS) — atención integrada de enfermedades prevalentes de la infancia.',
     '<a href="https://www.aap.org" target="_blank" rel="noopener">AAP</a> — Academia Americana de Pediatría.']}]},
 {t:'Salud Pública',ico:'\u{1F30E}',gr:[
   {g:'Fuentes peruanas (las más preguntadas)',it:[
     '<a href="https://www.dge.gob.pe" target="_blank" rel="noopener">CDC Perú</a> (Centro Nacional de Epidemiología) — vigilancia, definiciones de caso y boletines.',
     '<a href="https://www.inei.gob.pe" target="_blank" rel="noopener">INEI / ENDES</a> — indicadores demográficos y de salud del país.',
     '<a href="https://www.gob.pe/ins" target="_blank" rel="noopener">INS</a> — Instituto Nacional de Salud y su revista (RPMESP).',
     'Normas y programas del <a href="https://www.gob.pe/minsa" target="_blank" rel="noopener">MINSA</a>: aseguramiento (SIS), redes integradas, TBC, VIH, metaxénicas.']},
   {g:'Internacionales',it:[
     '<a href="https://www.paho.org/es" target="_blank" rel="noopener">OPS</a> y <a href="https://www.who.int/es" target="_blank" rel="noopener">OMS</a> — epidemiología, RSI y salud internacional.']}]},
 {t:'Ciencias Básicas',ico:'\u{1F9EC}',gr:[
   {g:'Libros de referencia',it:[
     '<b>Guyton y Hall</b>. Tratado de Fisiología Médica.',
     '<b>Robbins y Cotran</b>. Patología Estructural y Funcional.',
     '<b>Katzung</b>. Farmacología Básica y Clínica (o <b>Goodman &amp; Gilman</b>).',
     '<b>Murray</b>. Microbiología Médica.',
     '<b>Moore</b>. Anatomía con Orientación Clínica.']},
   {g:'Consulta rápida',it:[
     '<a href="https://medlineplus.gov/spanish/" target="_blank" rel="noopener">MedlinePlus en español</a> (NIH) — repaso rápido y confiable de conceptos.']}]}
];
function fuentesPinta(){
  const box=document.getElementById('fuentesBox');
  if(!box||box.childElementCount)return;
  box.innerHTML=FUENTES.map(f=>
    '<details class="fnt"><summary><span class="fico">'+f.ico+'</span>'+esc(f.t)+
    '<span class="fn-n">'+f.gr.reduce((s,g)=>s+g.it.length,0)+' fuentes</span></summary><div class="fbody">'+
    f.gr.map(g=>'<div class="fgrp">'+esc(g.g)+'</div><ul>'+g.it.map(i=>'<li>'+i+'</li>').join('')+'</ul>').join('')+
    '</div></details>').join('');
}

/* ===================== TUTOR IA ===================== */
const AILS='rm_ai_v1';
let AI={mode:'proxy',url:'',key:'',model:'claude-haiku-4-5',auto:'wrong'};
try{Object.assign(AI,JSON.parse(localStorage.getItem(AILS))||{});}catch(e){}

const AUTO_HINT={
  wrong:'Sale sola cuando te equivocas. En las que aciertas queda el botón por si quieres profundizar.',
  always:'Sale sola en todas las preguntas. Consume más saldo: una petición por pregunta.',
  manual:'Solo aparece cuando tocas el botón. Es la opción que menos gasta.'
};

function aiReady(){return AI.mode==='proxy'?!!AI.url:!!AI.key;}
function aiPaintCfg(){
  document.getElementById('aiProxyUrl').value=AI.url||'';
  document.getElementById('aiKey').value=AI.key||'';
  document.getElementById('aiModel').value=AI.model||'claude-haiku-4-5';
  document.querySelectorAll('#aiAutoSeg button').forEach(b=>b.classList.toggle('on',b.dataset.auto===AI.auto));
  document.getElementById('aiAutoHint').textContent=AUTO_HINT[AI.auto]||AUTO_HINT.wrong;
  document.querySelectorAll('#aiModeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.aimode===AI.mode));
  document.getElementById('aiProxyBox').style.display=AI.mode==='proxy'?'':'none';
  document.getElementById('aiDirectBox').style.display=AI.mode==='direct'?'':'none';
  const auto=AI.auto==='always'?'automática en todas'
            :AI.auto==='wrong'?'automática al fallar':'manual';
  if(aiApagado){
    const info=AI_FALLO[aiApagado]||AI_FALLO.otro;
    aiStat('err',info.t+'. Trabajando en modo local; toca "Guardar y probar" para reintentar.');
  }else{
    aiStat(aiReady()?'ok':'',aiReady()
      ? 'Tutor IA activo · '+(AI.mode==='proxy'?'via servidor propio':'clave personal')+' · '+AI.model+' · '+auto
      : 'Sin configurar — el modo local sigue funcionando.');
  }
}
function aiStat(cls,txt){
  const el=document.getElementById('aiStat');
  el.className='aistat'+(cls?' '+cls:'');
  document.getElementById('aiStatTxt').textContent=txt;
}
function aiSaveCfg(){
  AI.url=document.getElementById('aiProxyUrl').value.trim();
  AI.key=document.getElementById('aiKey').value.trim();
  AI.model=document.getElementById('aiModel').value;
  try{localStorage.setItem(AILS,JSON.stringify(AI));}catch(e){}
}

/* El formato es estricto porque la interfaz lo interpreta para maquetarlo:
   cada etiqueta abre su propio bloque y cada distractor va en su renglon. */
const AI_SYSTEM='Eres un tutor médico peruano que prepara postulantes al examen de residentado (CONAREME). '+
  'Explicas preguntas de opción multiple ya respondidas. Responde SIEMPRE en espanol, en máximo 200 palabras, '+
  'con este formato exacto y en este orden:\n\n'+
  '**Por que es correcta:** una o dos frases sobre la opción clave.\n\n'+
  '**Por que fallan las otras:**\n'+
  'A) motivo brevisimo\n'+
  'B) motivo brevisimo\n\n'+
  '**Para recordar:** una regla nemotécnica, criterio diagnóstico o dato de alto rendimiento.\n\n'+
  'Reglas de formato, importantes porque la aplicación interpreta tu respuesta:\n'+
  '- Cada una de las tres etiquetas va al inicio de su propia línea.\n'+
  '- Bajo "Por que fallan las otras" escribe UNA LÍNEA POR DISTRACTOR, empezando por su letra '+
  'seguida de un parentesis. No juntes varios distractores en un mismo párrafo.\n'+
  '- Omite la alternativa correcta de esa lista.\n'+
  '- No uses encabezados con almohadilla, ni listas anidadas, ni tablas.\n\n'+
  'No inventes datos que no puedas sostener. Si la clave oficial parece discutible o la pregunta está mal transcrita, dilo en una línea.';

function aiPrompt(q,marcada){
  return 'Especialidad: '+q.sp+' ('+q.area+'). Examen de residentado '+(q.y||'sin año')+'.\n\n'+
    'Pregunta: '+q.q+'\n\n'+
    'Alternativas:\n'+q.o.map(o=>o[0]+') '+o[1]).join('\n')+'\n\n'+
    'Clave oficial: '+q.c+'\n'+
    'El estudiante marco: '+(marcada||'no respondió')+(marcada&&marcada!==q.c?' (incorrecta)':marcada?' (correcta)':'')+'\n\n'+
    'Explica siguiendo el formato indicado.';
}

/* Clasifica el fallo para decidir si se apaga la IA o solo se salta esta pregunta.
   'saldo', 'clave' y 'permiso' son permanentes: no tiene sentido reintentar
   pregunta tras pregunta. 'limite' y 'caida' son pasajeros. Estos codigos son
   identificadores internos, no texto para nadie: van sin tilde porque asi
   estan las claves de AI_FALLO. */
function aiError(status,msg,forzar){
  let code=forzar||'otro';
  const m=(msg||'').toLowerCase();
  if(!forzar){
    if(/credit|balance|billing|insufficient|saldo|fondos/.test(m))code='saldo';
    else if(status===400&&/credit|balance/.test(m))code='saldo';
    else if(status===401)code='clave';
    else if(status===403)code='permiso';
    else if(status===429)code='limite';
    else if(status>=500)code='caida';
  }
  const e=new Error(msg||('HTTP '+status));
  e.code=code;e.status=status;
  return e;
}
const AI_FALLO={
  saldo:{t:'Se agoto el saldo de la API',
         d:'Recarga en platform.claude.com para volver a tener explicaciones con IA.'},
  clave:{t:'La clave no es válida',
         d:'Revisala en Inicio, sección Tutor con IA.'},
  permiso:{t:'La clave no tiene permiso',
         d:'Verifica el estado de tu cuenta en platform.claude.com.'},
  limite:{t:'Demasiadas consultas seguidas',
         d:'Espera un momento y vuelve a tocar el botón.'},
  caida:{t:'El servicio no responde',
         d:'Es temporal. Intenta de nuevo en un rato.'},
  refusal:{t:'El modelo no respondió esta pregunta',
         d:'Ocurre en temas que sus filtros restringen.'},
  otro:{t:'No se pudo obtener la explicación',d:''}
};
/* Se apaga sola para el resto de la sesion cuando el error es permanente.
   Se limpia al recargar la pagina o al probar la conexion de nuevo. */
let aiApagado=null;

/* Transporte comun a todo lo que habla con el modelo: el tutor y el
   generador de preguntas de lecturas usan la misma configuracion. */
async function aiPedir(body){
  let res;
  if(AI.mode==='proxy'){
    /* La funcion cobra en dolares por cada explicacion, asi que exige lo mismo
       que la puerta: sesion y licencia en este aparato. Sin token no llega. */
    const cab={'content-type':'application/json'};
    try{
      const api=await fbCargar();
      const u=api.auth.currentUser;
      if(u)cab.authorization='Bearer '+(await u.getIdToken());
    }catch(e){}
    res=await fetch(AI.url,{method:'POST',headers:cab,
      body:JSON.stringify(Object.assign({aparato:aparatoId()},body))});
  }else{
    res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{
      'content-type':'application/json',
      'x-api-key':AI.key,
      'anthropic-version':'2023-06-01',
      'anthropic-dangerous-direct-browser-access':'true'
    },body:JSON.stringify(body)});
  }
  if(!res.ok){
    let d='';try{d=(await res.json()).error?.message||'';}catch(e){}
    throw aiError(res.status,d);
  }
  const data=await res.json();
  if(data.stop_reason==='refusal')throw aiError(0,'El modelo declinó responder esta pregunta.','refusal');
  const txt=(data.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('\n').trim();
  if(!txt)throw new Error('Respuesta vacía del modelo.');
  return txt;
}
async function aiExplain(q,marcada){
  if(!aiReady())throw aiError(0,'Tutor no configurado','otro');
  const body={model:AI.model,max_tokens:900,system:AI_SYSTEM,
    messages:[{role:'user',content:aiPrompt(q,marcada)}]};
  if(AI.model!=='claude-haiku-4-5')body.output_config={effort:'low'};
  return aiPedir(body);
}

/* markdown minimo y seguro: **negrita**, parrafos y vinetas */
function mdLite(s){
  const inline=t=>t.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  let out='',lista=false,parr=[];
  const cerrar=()=>{if(parr.length){out+='<p>'+inline(parr.join('<br>'))+'</p>';parr=[];}};
  for(const cruda of esc(s).split('\n')){
    const l=cruda.trim();
    const vin=l.match(/^[-*]\s+(.*)$/);
    if(vin){cerrar();if(!lista){out+='<ul>';lista=true;}out+='<li>'+inline(vin[1])+'</li>';continue;}
    if(lista){out+='</ul>';lista=false;}
    if(!l){cerrar();continue;}
    parr.push(l);
  }
  if(lista)out+='</ul>';
  cerrar();
  return out||'<p></p>';
}

/* Aviso de que la IA quedo en pausa y el simulacro sigue con el banco local. */
function paintLocal(out,code,btn,pie){
  const info=AI_FALLO[code]||AI_FALLO.otro;
  out.className='aiout show local';
  out.innerHTML='<div class="aihead">\u{1F4D6} Modo local</div>'+
    '<div class="aibody"><p><b>'+esc(info.t)+'.</b> '+esc(info.d)+'</p>'+
    '<p style="color:var(--ink-dim)">El análisis de arriba sigue completo: la clave, las opciones '+
    'descartadas y el dato de repaso salen del banco local y no dependen de internet.</p></div>'+
    (pie?'<div class="aifoot">'+esc(pie)+'</div>':'');
  if(btn){btn.disabled=true;btn.innerHTML='\u{1F4D6} Modo local';}
}

/* El modelo devuelve tres bloques fijos. Se separan para maquetarlos; si no
   se reconoce la estructura, se cae al render plano de siempre. */
/* Las etiquetas llegan como "**Por que es correcta:**", asi que hay asteriscos
   antes del texto y tambien despues de los dos puntos: se consumen ambos. */
const RE_OK=/^\s*(?:[-*]\s+)?\*{0,2}\s*por\s+qu[eé]\s+es\s+correcta\s*\*{0,2}\s*:?\s*\*{0,2}\s*/i;
const RE_NO=/^\s*(?:[-*]\s+)?\*{0,2}\s*por\s+qu[eé]\s+fallan[^:*]*\*{0,2}\s*:?\s*\*{0,2}\s*/i;
const RE_MEM=/^\s*(?:[-*]\s+)?\*{0,2}\s*para\s+recordar\s*\*{0,2}\s*:?\s*\*{0,2}\s*/i;
const RE_DIST=/^\**\s*\(?([A-Ea-e])\)?\s*[)\.:–-]\s*(.+)$/;

function aiSecciones(txt){
  const s={ok:[],no:[],mem:[],libre:[]};
  let cur='libre',visto=false;
  for(const cruda of String(txt).split('\n')){
    const l=cruda.trim();
    if(!l)continue;
    let m;
    if((m=l.match(RE_OK))){cur='ok';visto=true;const r=l.slice(m[0].length).trim();if(r)s.ok.push(r);continue;}
    if((m=l.match(RE_NO))){cur='no';visto=true;const r=l.slice(m[0].length).trim();if(r)s.no.push(r);continue;}
    if((m=l.match(RE_MEM))){cur='mem';visto=true;const r=l.slice(m[0].length).trim();if(r)s.mem.push(r);continue;}
    /* se quita la vineta de markdown: el modelo a veces escribe "- A) motivo" */
    s[cur].push(l.replace(/^[-*•]\s+/,''));
  }
  return visto?s:null;
}

/* Si el modelo mete varios distractores en un mismo renglon
   ("A) uno. B) dos. D) tres"), se separan para que cada uno tenga el suyo. */
function partirDistractores(l){
  const partes=l.split(/\s+(?=\(?[A-E]\)\s*[^\s])/);
  return partes.length>1?partes.map(x=>x.trim()).filter(Boolean):[l];
}

/* Negritas del modelo, ya escapado. Los asteriscos que queden sin pareja se
   descartan: uno huerfano abriria una negrita que se cierra parrafos despues. */
function inl(t){
  return esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*+/g,'');
}

function paintAi(out,txt){
  const s=aiSecciones(txt);
  let cuerpo;
  if(s){
    let h='';
    if(s.libre.length)h+='<div class="aisec">'+s.libre.map(p=>'<p>'+inl(p)+'</p>').join('')+'</div>';
    if(s.ok.length){
      h+='<div class="aisec ok"><h5><i>&#10003;</i>Por que es correcta</h5>'+
         s.ok.map(p=>'<p>'+inl(p)+'</p>').join('')+'</div>';
    }
    if(s.no.length){
      /* cada distractor que empiece por su letra se vuelve un renglon propio */
      const items=[],sueltos=[];
      for(const cruda of s.no){
        for(const l of partirDistractores(cruda)){
          const m=l.match(RE_DIST);
          if(m)items.push('<li><b>'+esc(m[1].toUpperCase())+'</b><span>'+inl(m[2])+'</span></li>');
          else sueltos.push('<p>'+inl(l)+'</p>');
        }
      }
      h+='<div class="aisec no"><h5><i>&#10007;</i>Por que fallan las otras</h5>'+
         sueltos.join('')+(items.length?'<ul class="aidist">'+items.join('')+'</ul>':'')+'</div>';
    }
    if(s.mem.length){
      h+='<div class="aimem"><h5>\u{1F4A1} Para recordar</h5>'+
         s.mem.map(p=>'<p>'+inl(p)+'</p>').join('')+'</div>';
    }
    cuerpo=h;
  }else{
    cuerpo=mdLite(txt);   /* el modelo no siguió el formato: render plano */
  }
  out.className='aiout show';
  out.innerHTML='<div class="aihead">✨ Tutor IA · '+esc(AI.model)+'</div>'+
    '<div class="aibody">'+cuerpo+'</div>'+
    '<div class="aifoot">Generado por IA — contrasta siempre con tu fuente oficial de estudio.</div>';
}

/* clave: indice de la pregunta en el simulacro, para no repetir la peticion
   al navegar hacia atras. null en la revision final (cada item ya es unico). */
async function runAi(q,marcada,btn,out,clave){
  if(!aiReady()){
    out.className='aiout show';
    out.innerHTML='<div class="aihead">Tutor IA</div><div class="aierr">Aún no configuras el tutor. '+
      'Ve al inicio, sección <b>Tutor con IA</b>, y elige servidor propio (Firebase) o tu clave personal.</div>';
    return;
  }
  if(clave!=null&&S&&S.aiCache&&S.aiCache[clave]){
    paintAi(out,S.aiCache[clave]);
    if(btn){btn.disabled=true;btn.innerHTML='✅ Explicado';}
    return;
  }
  /* ya sabemos que la IA no va a responder: no gastamos otra peticion */
  if(aiApagado){paintLocal(out,aiApagado,btn);return;}
  const old=btn?btn.innerHTML:'';
  if(btn){btn.disabled=true;btn.innerHTML='<span class="dots"><i></i><i></i><i></i></span> Pensando';}
  out.className='aiout show';
  out.innerHTML='<div class="aihead">Tutor IA · '+esc(AI.model)+'</div>'+
    '<div class="aibody" style="color:var(--ink-dim)"><span class="dots"><i></i><i></i><i></i></span> Analizando la pregunta…</div>';
  try{
    const txt=await aiExplain(q,marcada);
    if(clave!=null&&S)(S.aiCache||(S.aiCache={}))[clave]=txt;
    paintAi(out,txt);
    /* Solo se lee en voz alta la explicacion recien llegada, nunca la
       cacheada al navegar de vuelta, y solo si sigue siendo la pregunta
       en pantalla. */
    if(VOZ.on&&S&&clave===S.i)voz(txt);
    if(btn){btn.innerHTML='✅ Explicado';}
  }catch(err){
    const code=err.code||'otro';
    const info=AI_FALLO[code]||AI_FALLO.otro;
    const permanente=code==='saldo'||code==='clave'||code==='permiso';
    if(permanente){
      aiApagado=code;aiPaintCfg();
      paintLocal(out,code,btn,'La IA queda en pausa hasta que recargues la página o vuelvas a probar la conexión en Inicio.');
    }else{
      paintLocal(out,code,null);
      if(btn){btn.disabled=false;btn.innerHTML=old;}
    }
  }
}

/* Decide si la explicacion sale sola, sin que el usuario toque el boton. */
function autoExplica(correcto){
  if(!aiReady()||aiApagado)return false;
  if(AI.auto==='always')return true;
  if(AI.auto==='wrong')return !correcto;
  return false;
}

document.querySelectorAll('#aiModeSeg button').forEach(b=>b.onclick=()=>{
  AI.mode=b.dataset.aimode;aiPaintCfg();
});
document.querySelectorAll('#aiAutoSeg button').forEach(b=>b.onclick=()=>{
  AI.auto=b.dataset.auto;aiSaveCfg();aiPaintCfg();
});
document.getElementById('aiSave').onclick=async function(){
  aiSaveCfg();
  aiApagado=null;   /* reintento limpio: quiza ya recargaron saldo */
  if(!aiReady()){aiStat('err',AI.mode==='proxy'?'Falta la URL de la función.':'Falta la API key.');return;}
  aiStat('','Probando conexión…');
  this.disabled=true;
  try{
    await aiExplain({q:'Prueba de conexión.',o:[['A','Opción A'],['B','Opción B']],c:'A',sp:'General',area:'General',y:2024},'A');
    aiPaintCfg();
    aiStat('ok','Conexión correcta. Tutor IA activo con '+AI.model+'.');
  }catch(e){
    const code=e.code||'otro';
    if(code==='saldo'||code==='clave'||code==='permiso')aiApagado=code;
    const info=AI_FALLO[code]||AI_FALLO.otro;
    aiStat('err',info.t+'. '+info.d+' El modo local sigue funcionando.');
  }
  this.disabled=false;
};
document.getElementById('aiClear').onclick=()=>{
  AI={mode:AI.mode,url:'',key:'',model:'claude-haiku-4-5',auto:AI.auto};
  try{localStorage.removeItem(AILS);}catch(e){}
  aiPaintCfg();
};
document.getElementById('aiModel').onchange=e=>{AI.model=e.target.value;aiSaveCfg();aiPaintCfg();};

document.getElementById('aiAsk').onclick=function(){
  runAi(S.qs[S.i],S.ans[S.i],this,document.getElementById('aiOut'),S.i);
};
document.getElementById('fbkNext').onclick=()=>{
  if(S.i===S.qs.length-1)finish();else{S.i++;renderQ();window.scrollTo({top:0,behavior:'smooth'});}
};

document.addEventListener('keydown',e=>{
  if(!document.getElementById('quiz').classList.contains('on')||!S)return;
  /* Con el navegador abierto las teclas no responden preguntas: se estaria
     contestando algo que no se ve. Solo se puede cerrar. */
  if(gridAbierto()){if(e.key==='Escape')gridCierra();return;}
  const q=S.qs[S.i];
  const map={'1':0,'2':1,'3':2,'4':3,'5':4,'a':0,'b':1,'c':2,'d':3,'e':4};
  const k=e.key.toLowerCase();
  if(k in map && S.ans[S.i]===null){const o=q.o[map[k]];if(o)answer(o[0]);}
  else if(k==='m'){S.flag[S.i]=!S.flag[S.i];pintaMarca();sesionGuarda();}
  else if(e.key==='ArrowRight'||e.key==='Enter'){if(S.i===S.qs.length-1)finish();else{S.i++;renderQ();}}
  else if(e.key==='ArrowLeft'){if(S.i>0){S.i--;renderQ();}}
  else if(e.key==='Escape')gridAbre();
});

/* Se pinta cuando ya hay banco, no al cargar el archivo: sin preguntas no hay
   areas que listar ni rangos de años que calcular. */
function arrancaApp(){
  /* El contador va aqui y no en la carga del archivo: cuando el banco llega
     de la nube, al cargar todavia vale cero y el encabezado se quedaba
     diciendo "0 preguntas verificadas" con la app llena de preguntas. */
  document.getElementById('totalCount').textContent=nf(TOTAL)+' preguntas verificadas';
  podarDias();renderAreaChips();renderSpSelect();pintaAnios();pintaOficiales();
  renderAreaGrid();renderLifetime();aiPaintCfg();setKind(cfg.kind);resumePinta();
  planInicia();pwaInicia();bibPinta();vmCarga();simCarga();vozPintaBtn();
  show('home');
}

/* ===================== RESPALDO DE PROGRESO =====================
   Un archivo JSON con todo el estado: memoria de repasos, dias, XP y logros.
   No incluye la clave de la API: esa se queda solo en el navegador. */
const BK_VERSION=1;
function bkResumen(){
  const vistas=Object.keys(STATS.srs||{}).length;
  const dias=Object.keys(STATS.dias||{}).length;
  document.getElementById('bkInfo').innerHTML=
    '<b>'+nf(STATS.lifeSeen||0)+'</b> respuestas · <b>'+nf(vistas)+'</b> preguntas con memoria · '+
    '<b>'+nf(dias)+'</b> días registrados · <b>'+nf(STATS.xp||0)+'</b> XP · '+
    (STATS.badges||[]).length+' logros';
}
function bkStat(cls,txt){
  const el=document.getElementById('bkStat');
  el.style.display='';el.className='aistat'+(cls?' '+cls:'');
  document.getElementById('bkStatTxt').textContent=txt;
}
document.getElementById('bkExport').onclick=()=>{
  const datos={app:'residentado-conareme',version:BK_VERSION,fecha:new Date().toISOString(),stats:STATS};
  const blob=new Blob([JSON.stringify(datos,null,1)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='residentado-respaldo-'+isoLocal()+'.json';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  bkStat('ok','Respaldo descargado. Guardalo fuera del equipo si puedes.');
};
document.getElementById('bkImport').onclick=()=>document.getElementById('bkFile').click();
document.getElementById('bkFile').onchange=function(){
  const f=this.files&&this.files[0];
  this.value='';
  if(!f)return;
  const fr=new FileReader();
  fr.onload=()=>{
    let d;
    try{d=JSON.parse(fr.result);}catch(e){return bkStat('err','El archivo no es un respaldo válido.');}
    if(!d||d.app!=='residentado-conareme'||!d.stats||typeof d.stats!=='object')
      return bkStat('err','El archivo no corresponde a esta aplicación.');
    const n=d.stats;
    if(typeof n.lifeSeen!=='number')return bkStat('err','El respaldo está incompleto.');
    const resumen=nf(n.lifeSeen)+' respuestas, '+Object.keys(n.srs||{}).length+' preguntas con memoria y '+
      nf(n.xp||0)+' XP, del '+String(d.fecha||'').slice(0,10);
    if(!confirm('Vas a reemplazar tu progreso actual por el del respaldo:\n\n'+resumen+
                '\n\nEsto no se puede deshacer. Continuar?'))return bkStat('','Restauración cancelada.');
    STATS=Object.assign(blankStats(),n);
    if(!Array.isArray(STATS.badges))STATS.badges=[];
    if(!STATS.srs||typeof STATS.srs!=='object')STATS.srs={};
    if(!STATS.dias||typeof STATS.dias!=='object')STATS.dias={};
    saveStats();podarDias();renderLifetime();bkResumen();
    bkStat('ok','Progreso restaurado.');
    toast('\u{2705}','Progreso restaurado');
  };
  fr.onerror=()=>bkStat('err','No se pudo leer el archivo.');
  fr.readAsText(f);
};
bkResumen();

/* ===================== CUENTA EN LA NUBE =====================
   Firebase Auth + Firestore para que el progreso siga al estudiante entre
   el celular y la computadora. Es opcional: sin cuenta, todo vive en
   localStorage y la app no pierde ni una funcion.

   El SDK se carga bajo demanda con import() dinamico y nunca en el arranque.
   Son cientos de kilobytes que no deben retrasar la primera pantalla ni
   hacen falta sin conexion; si la descarga falla, la app ni se entera.

   La apiKey de Firebase NO es un secreto, a diferencia de la de Anthropic:
   identifica al proyecto, no autoriza nada. Quien protege los datos son las
   reglas de Firestore (firebase/firestore.rules), donde cada usuario solo
   alcanza su propio documento. */
const FB_CFG={
  apiKey:"AIzaSyBZi7BCSBoDtfVTGRwzDgN0RZZp8ITt7_c",
  authDomain:"examen-residentado.firebaseapp.com",
  projectId:"examen-residentado",
  storageBucket:"examen-residentado.firebasestorage.app",
  messagingSenderId:"355283213921",
  appId:"1:355283213921:web:674e381dbaba01ea9e5420"
};
const FB_SDK='https://www.gstatic.com/firebasejs/12.17.1/';

const NUBELS='rm_nube_v1';
let NUBE={activo:false,correo:'',ultima:0};
try{Object.assign(NUBE,JSON.parse(localStorage.getItem(NUBELS))||{});}catch(e){}
function nubePrefs(){try{localStorage.setItem(NUBELS,JSON.stringify(NUBE));}catch(e){}}

let fbApi=null,fbCarga=null;
function fbCargar(){
  if(fbApi)return Promise.resolve(fbApi);
  if(fbCarga)return fbCarga;
  fbCarga=Promise.all([
    import(FB_SDK+'firebase-app.js'),
    import(FB_SDK+'firebase-auth.js'),
    /* La variante "lite" de Firestore pesa mucho menos y alcanza de sobra
       para leer y escribir un documento: el trabajo sin red ya lo resuelve
       localStorage. Si el CDN no la sirviera, cae a la completa. */
    import(FB_SDK+'firebase-firestore-lite.js').catch(()=>import(FB_SDK+'firebase-firestore.js'))
  ]).then(([a,au,fs])=>{
    const app=a.initializeApp(FB_CFG);
    /* getAuth() guardaria la sesion en IndexedDB primero, y en el celular
       eso se rompe: cuando Android congela la pestaña (una videollamada de
       fondo basta) cierra el almacen a media operacion y Firebase falla con
       "Database is closing". Los navegadores incrustados de otras apps y el
       modo incognito dan problemas parecidos.

       Se pide localStorage primero, que es lo que ya usa toda la app y
       aguanta ese trato. IndexedDB queda de respaldo y la memoria como
       ultimo recurso: en ese caso la sesion dura lo que dure la pestaña,
       pero se entra igual.

       initializeAuth no trae resolvedor de popup por omision, a diferencia
       de getAuth: hay que pasarlo o signInWithPopup no funcionaria. */
    const auth=au.initializeAuth(app,{
      persistence:[au.browserLocalPersistence,au.indexedDBLocalPersistence,au.inMemoryPersistence],
      popupRedirectResolver:au.browserPopupRedirectResolver
    });
    fbApi={au,fs,auth,db:fs.getFirestore(app)};
    return fbApi;
  }).catch(e=>{fbCarga=null;throw e;});
  return fbCarga;
}

/* Fusion de dos progresos: el de este equipo y el que estaba en la nube.
   No puede perder nada ni inflar cifras, asi que va por partes:

   - La memoria de cada pregunta (lo que de verdad importa para el repaso
     espaciado) se resuelve una por una: gana el repaso mas reciente.
   - Los contadores de por vida toman el mayor de los dos. Sumarlos
     duplicaria en cada sincronizacion; el maximo nunca infla ni retrocede,
     aunque se quede corto si se estudio en dos equipos a la vez. */
function fusionar(a,b){
  if(!b||typeof b!=='object')return a;
  const r=Object.assign(blankStats(),a);
  ['lifeSeen','lifeOk','bestStreak','xp','exams','perfect','rachaMax']
    .forEach(k=>{r[k]=Math.max(Number(a[k])||0,Number(b[k])||0);});
  r.badges=[...new Set([].concat(a.badges||[],b.badges||[]))];

  r.bySp={};
  for(const sp of new Set([].concat(Object.keys(a.bySp||{}),Object.keys(b.bySp||{})))){
    const x=(a.bySp||{})[sp]||{},y=(b.bySp||{})[sp]||{};
    r.bySp[sp]={seen:Math.max(x.seen||0,y.seen||0),ok:Math.max(x.ok||0,y.ok||0)};
  }
  r.srs={};
  for(const id of new Set([].concat(Object.keys(a.srs||{}),Object.keys(b.srs||{})))){
    const x=(a.srs||{})[id],y=(b.srs||{})[id];
    r.srs[id]=!x?y:!y?x:((y.t||0)>(x.t||0)?y:x);
  }
  r.dias={};
  for(const d of new Set([].concat(Object.keys(a.dias||{}),Object.keys(b.dias||{})))){
    const x=(a.dias||{})[d]||{},y=(b.dias||{})[d]||{};
    r.dias[d]={n:Math.max(x.n||0,y.n||0),ok:Math.max(x.ok||0,y.ok||0)};
  }
  /* La racha la define el ultimo dia completado; si coinciden, la mas larga. */
  const ua=a.ultimoCompleto||'',ub=b.ultimoCompleto||'';
  if(ub>ua){r.ultimoCompleto=ub;r.rachaDias=b.rachaDias||0;}
  else if(ua>ub){r.ultimoCompleto=ua;r.rachaDias=a.rachaDias||0;}
  else{r.ultimoCompleto=ua||null;r.rachaDias=Math.max(a.rachaDias||0,b.rachaDias||0);}
  r.rachaMax=Math.max(r.rachaMax,r.rachaDias);
  r.meta=METAS.includes(a.meta)?a.meta:(METAS.includes(b.meta)?b.meta:20);
  return r;
}

const NUBE_FALLO={
  'auth/unauthorized-domain':'Este dominio no está autorizado en Firebase. Agrégalo en Authentication → Settings → Authorized domains.',
  'auth/operation-not-allowed':'Ese método de ingreso no está habilitado en Firebase. Actívalo en Authentication → Método de acceso.',
  'auth/network-request-failed':'Sin conexión con Firebase. Tu progreso local está intacto.',
  'auth/popup-blocked':'El navegador bloqueo la ventana de Google. Permite las ventanas emergentes de este sitio.',
  /* Correo y contraseña. Firebase ya no distingue "no existe" de "clave
     mala" (devuelve invalid-credential para ambos) y esta bien: decirlo
     seria filtrar que correos tienen cuenta. */
  'auth/invalid-email':'Ese correo no tiene un formato válido.',
  'auth/missing-password':'Escribe tu contraseña.',
  'auth/weak-password':'La contraseña necesita al menos 6 caracteres.',
  'auth/email-already-in-use':'Ese correo ya tiene cuenta. Usa "Entrar" en vez de "Crear cuenta".',
  'auth/invalid-credential':'Correo o contraseña incorrectos. Si nunca creaste la cuenta, toca "Crear cuenta".',
  'auth/wrong-password':'Correo o contraseña incorrectos.',
  'auth/user-not-found':'No hay ninguna cuenta con ese correo. Toca "Crear cuenta".',
  'auth/too-many-requests':'Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.',
  'permission-denied':'Firestore rechazo la operación. Revisa que las reglas de firebase/firestore.rules esten publicadas.',
  'unavailable':'Firestore no responde ahora. Se reintenta solo más adelante.',
  /* El navegador cerro el almacen donde vive la sesion. Pasa cuando el
     celular congela la pestaña (una videollamada de fondo basta), en modo
     incognito, o dentro del navegador de otra app. Van en minusculas
     porque se comparan contra el mensaje del error en minusculas. */
  'database is closing':'El navegador cerró el almacenamiento de la sesión. Suele pasar si el celular dejó la página en segundo plano. Vuelve a tocar el botón con la app en primer plano.',
  'indexeddb':'El navegador no dejó guardar la sesión. Si estás en modo incógnito o abriste la app desde otra app, ábrela en Chrome o Safari normal.',
  'web-storage':'El navegador tiene bloqueado el almacenamiento. Permite las cookies y los datos de sitio, o sal del modo incógnito.'
};
function nubeStat(cls,txt){
  const el=document.getElementById('nbStat');
  el.className='aistat'+(cls?' '+cls:'');
  document.getElementById('nbStatTxt').textContent=txt;
}
/* Se busca en el codigo Y en el texto del error: los fallos de
   almacenamiento del navegador llegan sin codigo, solo con mensaje. */
function nubeMsg(e){
  const code=(e&&e.code)||'',texto=(e&&e.message)||'';
  const heno=(code+' '+texto).toLowerCase();
  for(const k in NUBE_FALLO)if(heno.indexOf(k)>=0)return NUBE_FALLO[k];
  return 'No se pudo conectar con la nube ('+(code||texto||'error desconocido')+'). Tu progreso local está intacto.';
}
function fechaCorta(ms){
  try{return new Date(ms).toLocaleString('es-PE',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});}
  catch(e){return new Date(ms).toISOString().slice(0,16).replace('T',' ');}
}
function nubeUsuario(){return fbApi&&fbApi.auth&&fbApi.auth.currentUser||null;}
function nubePinta(){
  const u=nubeUsuario();
  document.getElementById('nbFuera').style.display=u?'none':'';
  document.getElementById('nbDentro').style.display=u?'':'none';
  document.getElementById('nbInfo').innerHTML=u
    ? 'Sesión de <b>'+esc(u.email||u.displayName||'tu cuenta')+'</b> · '+
      (NUBE.ultima?'última sincronización el <b>'+esc(fechaCorta(NUBE.ultima))+'</b>':'aún sin sincronizar')
    : (NUBE.correo
        ? 'Última cuenta usada: <b>'+esc(NUBE.correo)+'</b>. Entra otra vez para seguir sincronizando.'
        : 'Sin cuenta. Tu progreso vive solo en este navegador.');
}

/* Hasta no haber fusionado una vez en esta sesion no se escribe nada en la
   nube: subir lo local sin haber leido lo remoto pisaria el avance de otro
   equipo. */
/* nubeUid arranca en undefined, no en null: asi el primer aviso de "sin
   sesion" si se procesa y puede corregir la marca de localStorage. */
let nubeListo=false,nubeT=null,nubeEspera=null,nubeVigilando=false,nubeUid,nubeRedirigiendo=false;

function nubeRef(){
  const u=nubeUsuario();
  return u?fbApi.fs.doc(fbApi.db,'usuarios',u.uid):null;
}
async function nubeSincroniza(manual){
  if(!nubeUsuario())return;
  /* Nunca se mezcla a mitad de un simulacro: cambiar STATS bajo los pies de
     la sesion en curso descuadraria los contadores en pantalla. */
  if(S){
    if(manual)nubeStat('','Sincronizo apenas termines el simulacro.');
    clearTimeout(nubeEspera);nubeEspera=setTimeout(()=>nubeSincroniza(),20000);
    return;
  }
  if(manual)nubeStat('','Sincronizando...');
  let remoto=null;
  try{
    const s=await fbApi.fs.getDoc(nubeRef());
    if(s.exists&&s.exists())remoto=s.data();
  }catch(e){return nubeStat('err',nubeMsg(e));}

  if(remoto&&remoto.stats&&typeof remoto.stats==='object'){
    STATS=fusionar(STATS,remoto.stats);
    try{localStorage.setItem(LS,JSON.stringify(STATS));}catch(e){}
    podarDias();renderLifetime();renderAreaGrid();bkResumen();
  }
  nubeListo=true;
  try{
    await fbApi.fs.setDoc(nubeRef(),{version:BK_VERSION,guardado:Date.now(),stats:STATS});
  }catch(e){return nubeStat('err',nubeMsg(e));}
  NUBE.ultima=Date.now();nubePrefs();nubePinta();
  nubeStat('ok','Progreso sincronizado con tu cuenta.');
}
async function nubeEmpuja(){
  if(!nubeListo||!nubeUsuario())return;
  try{
    await fbApi.fs.setDoc(nubeRef(),{version:BK_VERSION,guardado:Date.now(),stats:STATS});
    NUBE.ultima=Date.now();nubePrefs();nubePinta();
  }catch(e){nubeStat('err',nubeMsg(e));}
}
/* Se escribe con retraso y agrupado: una peticion por respuesta gastaria
   cien escrituras en un simulacro de cien preguntas. */
function nubeProgramaEmpuje(){
  if(!nubeListo||!nubeUsuario())return;
  clearTimeout(nubeT);
  nubeT=setTimeout(()=>{nubeT=null;nubeEmpuja();},8000);
}
addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'&&nubeT){clearTimeout(nubeT);nubeT=null;nubeEmpuja();}
});

/* El enganche se hace aqui y no dentro de saveStats() para que el modulo de
   progreso no dependa de Firebase: si algun dia se quita la nube, se borra
   esta seccion entera y nada mas. */
const guardaLocal=saveStats;
saveStats=function(){guardaLocal();nubeProgramaEmpuje();};

/* ===================== BORRAR HISTORIAL =====================
   Para empezar de cero: borra el progreso local y el simulacro guardado a
   medias y, si hay sesion en la nube, pisa tambien la copia remota con el
   estado vacio. Sin ese paso la siguiente sincronizacion fusionaria el
   historial viejo de vuelta (la fusion toma el maximo de cada contador). */
document.getElementById('bkBorrar').onclick=async()=>{
  const vistas=Object.keys(STATS.srs||{}).length;
  const u=nubeUsuario();
  let msj='Vas a borrar TODO tu historial para empezar de cero:\n\n'+
    '• '+nf(STATS.lifeSeen||0)+' respuestas y '+nf(vistas)+' preguntas con memoria\n'+
    '• '+nf(STATS.xp||0)+' XP, '+(STATS.badges||[]).length+' logros, tus rachas y días registrados\n\n';
  if(u){
    msj+='También se borrará la copia guardada en tu cuenta ('+(u.email||'nube')+').\n\n';
  }else if(NUBE.correo){
    msj+='OJO: no tienes la sesión iniciada. La copia en la nube de '+NUBE.correo+
      ' NO se borrará, y si vuelves a entrar ese historial reaparecerá. '+
      'Si también quieres borrarla, entra primero a tu cuenta.\n\n';
  }
  msj+='Esto no se puede deshacer. Si tienes dudas, descarga antes un respaldo.\n\n¿Borrar historial?';
  if(!confirm(msj))return bkStat('','Borrado cancelado. Tu progreso sigue intacto.');
  if(!confirm('Última confirmación: tu historial se borra por completo. ¿Continuar?'))
    return bkStat('','Borrado cancelado. Tu progreso sigue intacto.');

  STATS=blankStats();
  saveStats();
  sesionBorra();                /* el simulacro a medias tambien es historial */
  renderLifetime();renderAreaGrid();resumePinta();bkResumen();

  if(u){
    bkStat('','Borrando la copia de tu cuenta...');
    try{
      await fbApi.fs.setDoc(nubeRef(),{version:BK_VERSION,guardado:Date.now(),stats:STATS});
      nubeListo=true;
      NUBE.ultima=Date.now();nubePrefs();nubePinta();
      bkStat('ok','Historial borrado en este navegador y en tu cuenta. Empiezas de cero.');
    }catch(e){
      bkStat('err','Lo local quedó en cero, pero la nube no respondió: '+nubeMsg(e)+
        ' Usa "Sincronizar ahora" cuando vuelva la conexión.');
    }
  }else{
    bkStat('ok','Historial borrado. Empiezas de cero.');
  }
  toast('\u{1F9F9}','Historial borrado');
};

function nubeVigila(api){
  if(nubeVigilando)return;
  nubeVigilando=true;
  api.au.onAuthStateChanged(api.auth,u=>{
    /* Firebase puede avisar varias veces del mismo estado (al restaurar la
       sesion, al renovar el token). Sin este filtro se sincronizaria de mas
       y un aviso de error recien mostrado se borraria solo. */
    const uid=u?u.uid:null;
    if(uid===nubeUid)return;
    const salio=!!nubeUid;
    nubeUid=uid;
    if(u){
      NUBE.activo=true;NUBE.correo=u.email||'';nubePrefs();
      nubePinta();nubeStat('','Cuenta conectada. Sincronizando...');
      nubeSincroniza();
    }else{
      nubeListo=false;
      /* Si se esta yendo a Google por redireccion, la marca tiene que
         sobrevivir: irse de la pagina dispara este aviso de "sin sesión", y
         borrarla ahi dejaba el ingreso muerto al volver. */
      if(!nubeRedirigiendo){NUBE.activo=false;nubePrefs();}
      nubePinta();
      /* Solo habla cuando de verdad se cerro una sesion. Si nunca la hubo,
         deja el mensaje que ya estaba en pantalla: suele ser el motivo por
         el que el ingreso fallo, y eso importa mas que repetir el estado. */
      if(salio)nubeStat('','Sesión cerrada. Tu progreso sigue en este navegador.');
    }
  });
  /* Regreso del ingreso por redireccion, en los moviles donde no abre el
     popup. Si fallo, el motivo se muestra: antes se perdia en silencio y el
     usuario volvia a una pantalla que no decia nada. */
  api.au.getRedirectResult(api.auth).catch(e=>{
    NUBE.activo=false;nubePrefs();
    nubeStat('err',navegadorIncrustado()?AVISO_INCRUSTADO:nubeMsg(e));
  });
}

/* Los navegadores incrustados dentro de otras apps (WhatsApp, Instagram,
   Facebook) no pueden completar el ingreso: Google los rechaza por politica,
   no por un fallo de la app. Es el motivo tipico de que funcione en la
   computadora y no en el celular, porque en el celular el enlace suele
   abrirse desde un chat. */
function navegadorIncrustado(){
  const u=navigator.userAgent||'';
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Twitter|; wv\)/i.test(u);
}
const AVISO_INCRUSTADO='Abriste la app desde otra aplicación (WhatsApp, Instagram...) y Google no permite iniciar sesión ahí. '+
  'Toca el menu de tres puntos y elige "Abrir en Chrome" o "Abrir en Safari", y vuelve a intentarlo.';

document.getElementById('nbEntrar').onclick=async()=>{
  nubeStat('','Abriendo el ingreso de Google...');
  let api;
  try{api=await fbCargar();}
  catch(e){return nubeStat('err','No se pudo cargar Firebase. Revisa tu conexión; tu progreso local está intacto.');}
  nubeVigila(api);
  const prov=new api.au.GoogleAuthProvider();
  try{
    await api.au.signInWithPopup(api.auth,prov);
  }catch(e){
    const c=(e&&e.code)||'';
    if(/popup-closed-by-user|cancelled-popup-request/.test(c))
      return nubeStat('',navegadorIncrustado()?AVISO_INCRUSTADO:'Cancelaste el ingreso.');
    if(/popup-blocked|operation-not-supported/.test(c)){
      try{
        /* La redireccion recarga la pagina entera al volver. Hay que dejar
           marcado que se estaba entrando: sin esta marca el SDK no se carga
           de vuelta, nadie recoge la sesion y el ingreso se pierde en
           silencio. Es justo lo que pasa en los moviles, donde el popup
           casi nunca abre. */
        nubeRedirigiendo=true;
        NUBE.activo=true;nubePrefs();
        return await api.au.signInWithRedirect(api.auth,prov);
      }catch(e2){nubeRedirigiendo=false;NUBE.activo=false;nubePrefs();}
    }
    nubeStat('err',navegadorIncrustado()?AVISO_INCRUSTADO:nubeMsg(e));
  }
};
/* Ingreso con correo y contraseña. A diferencia del de Google no abre
   ventana emergente ni sale de la pagina, asi que funciona tambien en los
   navegadores incrustados de otras apps, donde Google se niega. */
async function nubeCorreo(accion){
  const correo=document.getElementById('nbMail').value.trim();
  const clave=document.getElementById('nbPass').value;
  if(!correo)return nubeStat('err','Escribe tu correo.');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo))
    return nubeStat('err','Ese correo no tiene un formato válido.');
  if(accion!=='reset'&&clave.length<6)
    return nubeStat('err','La contraseña necesita al menos 6 caracteres.');

  nubeStat('',accion==='crear'?'Creando tu cuenta...'
            :accion==='reset'?'Enviando el correo...':'Entrando...');
  let api;
  try{api=await fbCargar();}
  catch(e){return nubeStat('err','No se pudo cargar Firebase. Revisa tu conexión; tu progreso local está intacto.');}
  nubeVigila(api);
  try{
    if(accion==='reset'){
      await api.au.sendPasswordResetEmail(api.auth,correo);
      return nubeStat('ok','Te envié un correo para restablecer la contraseña. Revisa también la carpeta de spam.');
    }
    if(accion==='crear')await api.au.createUserWithEmailAndPassword(api.auth,correo,clave);
    else await api.au.signInWithEmailAndPassword(api.auth,correo,clave);
    document.getElementById('nbPass').value='';   /* no dejarla escrita en pantalla */
  }catch(e){nubeStat('err',nubeMsg(e));}
}
document.getElementById('nbForm').onsubmit=e=>{e.preventDefault();nubeCorreo('entrar');};
document.getElementById('nbMailNew').onclick=()=>nubeCorreo('crear');
document.getElementById('nbReset').onclick=()=>nubeCorreo('reset');

document.getElementById('nbSync').onclick=()=>nubeSincroniza(true);
document.getElementById('nbSalir').onclick=async()=>{
  if(!fbApi)return;
  if(!confirm('Cerrar sesión? Tu progreso queda guardado en este navegador y en la nube.'))return;
  if(nubeT){clearTimeout(nubeT);nubeT=null;await nubeEmpuja();}
  try{
    await fbApi.au.signOut(fbApi.auth);
    NUBE.ultima=0;nubePrefs();
    nubeStat('','Sesión cerrada. Tu progreso sigue en este navegador.');
  }catch(e){nubeStat('err',nubeMsg(e));}
};

nubePinta();
if(NUBE.activo){
  /* Ya uso la nube en este equipo: se restaura la sesion en segundo plano,
     cuando el navegador este libre, para no retrasar la primera pantalla. */
  const arranca=()=>fbCargar().then(nubeVigila)
    .catch(()=>nubeStat('','Sin conexión con la nube; sigues estudiando con lo local.'));
  'requestIdleCallback' in window?requestIdleCallback(arranca,{timeout:4000}):setTimeout(arranca,1500);
}

/* ===================== APP INSTALABLE / SIN RED =====================
   El service worker solo se registra al servirse por http(s): con file://
   el navegador lo rechaza, y en local no aporta nada. */
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
  addEventListener('load',()=>{
    navigator.serviceWorker.register('sw.js').then(reg=>{
      /* Si llega una version nueva, se avisa en vez de recargar de golpe:
         recargar a mitad de un simulacro perderia la sesion en curso. */
      reg.addEventListener('updatefound',()=>{
        const sw=reg.installing;
        if(!sw)return;
        sw.addEventListener('statechange',()=>{
          if(sw.state==='installed'&&navigator.serviceWorker.controller){
            toast('\u{1F195}','Nueva versión lista · recarga cuando termines');
          }
        });
      });
    }).catch(()=>{});
  });
}

/* Aviso de conexion: la retroalimentacion local no depende de la red, pero
   el tutor de IA si, y conviene que se entienda la diferencia. */
function pintaRed(){
  const off=!navigator.onLine;
  document.body.classList.toggle('sinred',off);
  const b=document.getElementById('netBar');
  if(b)b.textContent=off
    ? 'Sin conexión · sigues estudiando con el banco local; el tutor IA vuelve al recuperar señal'
    : '';
}
addEventListener('online',()=>{pintaRed();toast('\u{1F4F6}','Conexión recuperada');});
addEventListener('offline',pintaRed);
pintaRed();

/* ===================== LA PUERTA =====================
   El banco de preguntas se entrega desde la nube y solo a quien tiene
   licencia activa, desde un unico aparato. Aqui vive todo lo que decide si
   se abre o no.

   Por que el aparato lo comprueba una funcion y no las reglas de Firestore:
   en una lectura las reglas no ven ningun dato que mande el cliente, asi que
   no hay forma de compararlo con el registrado. La funcion si lo recibe.

   El banco baja una sola vez y se guarda con su version; en los arranques
   siguientes se manda esa version y la nube responde "sin cambios". Eso
   evita bajar mas de un mega cada vez que se abre la app, pero la licencia
   se comprueba igual en cada arranque: caducar o soltar un aparato tiene
   efecto la proxima vez que se abre. */

const FN_BASE='https://us-central1-examen-residentado.cloudfunctions.net';
const APLS='rm_aparato_v1', BCLS='rm_banco_v1';

/* Identificador del aparato. Es un numero al azar guardado en este
   navegador, no una huella del equipo: no se rastrea a nadie, solo sirve
   para que la licencia sepa que ya esta en uso. Borrar los datos del sitio
   lo cambia, y entonces hay que liberar el aparato desde la consola: es el
   precio de no espiar al usuario, y es el correcto. */
function aparatoId(){
  let a='';
  try{a=localStorage.getItem(APLS)||'';}catch(e){}
  if(a.length>=16)return a;
  const b=new Uint8Array(16);
  (self.crypto||{}).getRandomValues?crypto.getRandomValues(b):b.forEach((_,i)=>b[i]=Math.random()*256);
  a=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  try{localStorage.setItem(APLS,a);}catch(e){}
  return a;
}
function bancoCache(){
  try{
    const d=JSON.parse(localStorage.getItem(BCLS));
    return d&&d.version&&d.bank?d:null;
  }catch(e){return null;}
}
function bancoGuarda(version,bank){
  try{localStorage.setItem(BCLS,JSON.stringify({version,bank}));}
  catch(e){/* si no cabe, se baja de nuevo la proxima vez */}
}
function bancoOlvida(){try{localStorage.removeItem(BCLS);}catch(e){}}

function pStat(cls,txt){
  const el=document.getElementById('pStat');
  el.hidden=!txt;
  el.className='aistat'+(cls?' '+cls:'');
  document.getElementById('pStatTxt').textContent=txt||'';
}
function pVista(estado,sub){
  document.getElementById('pSub').textContent=sub;
  document.getElementById('pForm').hidden=estado!=='entrar';
  document.getElementById('pCuenta').hidden=estado!=='cuenta';
}

/* Pide el banco. Devuelve el banco, o lanza un error con .motivo para poder
   decirle al estudiante exactamente que le pasa. */
async function pidoBanco(api){
  const u=api.auth.currentUser;
  const token=await u.getIdToken();
  const cache=bancoCache();
  const r=await fetch(FN_BASE+'/banco',{
    method:'POST',
    headers:{'content-type':'application/json','authorization':'Bearer '+token},
    body:JSON.stringify({aparato:aparatoId(),version:cache?cache.version:''})
  });
  const d=await r.json().catch(()=>({}));
  if(!r.ok){
    const e=new Error((d.error&&d.error.message)||'No se pudo comprobar tu acceso.');
    e.motivo=(d.error&&d.error.motivo)||'';
    throw e;
  }
  if(d.sinCambios&&cache)return cache.bank;
  if(!d.bank)throw new Error('La nube no devolvió las preguntas.');
  bancoGuarda(d.version,d.bank);
  return d.bank;
}

/* Firebase restaura la sesion guardada de forma asincrona: hasta que no
   termina, currentUser es null. Preguntar antes de tiempo mostraba el
   formulario de entrada a alguien que ya estaba dentro. */
function esperaSesion(api){
  return new Promise(res=>{
    let listo=false,off=null;
    off=api.au.onAuthStateChanged(api.auth,u=>{
      if(listo)return;
      listo=true;
      if(off)off();
      res(u);
    });
    if(listo&&off)off();
  });
}

let puertaOcupada=false;
async function puertaEntra(){
  if(puertaOcupada)return;
  puertaOcupada=true;
  pStat('','Comprobando…');
  try{
    const api=await fbCargar();
    await esperaSesion(api);
    if(!api.auth.currentUser){
      pVista('entrar','Entra con tu cuenta para acceder al banco de preguntas.');
      pStat('','');
      return;
    }
    document.getElementById('pQuien').textContent=api.auth.currentUser.email||'—';
    pVista('cuenta','Comprobando tu acceso…');
    const bank=await pidoBanco(api);
    montaBanco(bank);
    arrancaApp();
    pStat('','');
  }catch(e){
    /* Sin conexion y con el banco todavia dentro del archivo, se sigue
       entrando: es la etapa de mudanza. Cuando el banco ya no este, BANK
       sera null y aqui se queda. */
    if(BANK&&Object.keys(BANK).length){
      montaBanco(BANK);
      arrancaApp();
      return;
    }
    const cache=bancoCache();
    if(cache&&/network|failed to fetch|offline/i.test(e.message||'')){
      /* Sin red pero con el banco ya bajado antes: se deja estudiar. La
         licencia se revisa igual apenas vuelva la conexion. */
      montaBanco(cache.bank);
      arrancaApp();
      return;
    }
    if(e.motivo==='otro_aparato'||e.motivo==='vencida'||e.motivo==='sin_licencia'||e.motivo==='suspendida'){
      bancoOlvida();
    }
    document.getElementById('pReenviar').hidden=e.motivo!=='sin_correo';
    pVista(fbApi&&fbApi.auth&&fbApi.auth.currentUser?'cuenta':'entrar','No se pudo abrir tu acceso.');
    pStat('err',e.motivo?e.message:nubeMsg(e));
  }finally{
    puertaOcupada=false;
  }
}

async function puertaCorreo(accion){
  const correo=document.getElementById('pMail').value.trim();
  const clave=document.getElementById('pPass').value;
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo))return pStat('err','Ese correo no tiene un formato válido.');
  if(accion!=='reset'&&clave.length<6)return pStat('err','La contraseña necesita al menos 6 caracteres.');
  try{
    pStat('','Conectando…');
    const api=await fbCargar();
    if(accion==='reset'){
      await api.au.sendPasswordResetEmail(api.auth,correo);
      return pStat('ok','Te envié un correo para restablecer la contraseña. Revisa también la carpeta de spam.');
    }
    if(accion==='crear'){
      await api.au.createUserWithEmailAndPassword(api.auth,correo,clave);
      /* La nube exige correo verificado, y Firebase no manda el aviso solo.
         Sin esto, quien crea la cuenta con correo y contraseña se queda
         fuera para siempre sin entender por que. */
      try{await api.au.sendEmailVerification(api.auth.currentUser);}catch(e){}
      document.getElementById('pPass').value='';
      pVista('cuenta','Falta un paso.');
      document.getElementById('pQuien').textContent=correo;
      document.getElementById('pReenviar').hidden=false;
      return pStat('ok','Te envié un correo para confirmar tu cuenta. Ábrelo, toca el enlace y vuelve aquí a tocar "Reintentar".');
    }
    await api.au.signInWithEmailAndPassword(api.auth,correo,clave);
    document.getElementById('pPass').value='';
    await puertaEntra();
  }catch(e){pStat('err',nubeMsg(e));}
}

async function puertaGoogle(){
  try{
    pStat('','Abriendo Google…');
    const api=await fbCargar();
    const prov=new api.au.GoogleAuthProvider();
    try{await api.au.signInWithPopup(api.auth,prov);}
    catch(e){
      const c=(e&&e.code)||'';
      if(/popup-blocked|operation-not-supported|popup-closed/.test(c)){
        return api.au.signInWithRedirect(api.auth,prov);
      }
      throw e;
    }
    await puertaEntra();
  }catch(e){pStat('err',nubeMsg(e));}
}

document.getElementById('pEntrar').onclick=()=>puertaCorreo('entrar');
document.getElementById('pCrear').onclick=()=>puertaCorreo('crear');
document.getElementById('pOlvide').onclick=()=>puertaCorreo('reset');
document.getElementById('pGoogle').onclick=()=>puertaGoogle();
document.getElementById('pReintentar').onclick=async()=>{
  /* El token guardado sigue diciendo "sin verificar" aunque la persona ya
     haya tocado el enlace del correo: hay que pedir uno nuevo. */
  try{
    const api=await fbCargar();
    if(api.auth.currentUser){
      await api.auth.currentUser.reload();
      await api.auth.currentUser.getIdToken(true);
    }
  }catch(e){}
  puertaEntra();
};
document.getElementById('pReenviar').onclick=async()=>{
  try{
    const api=await fbCargar();
    if(!api.auth.currentUser)return pStat('err','Vuelve a entrar con tu correo.');
    await api.au.sendEmailVerification(api.auth.currentUser);
    pStat('ok','Te lo reenvié. Revisa también la carpeta de spam.');
  }catch(e){pStat('err',nubeMsg(e));}
};
document.getElementById('pSalir').onclick=async()=>{
  try{
    const api=await fbCargar();
    await api.au.signOut(api.auth);
    bancoOlvida();
    location.reload();
  }catch(e){pStat('err',nubeMsg(e));}
};
document.getElementById('pPass').addEventListener('keydown',e=>{
  if(e.key==='Enter')puertaCorreo('entrar');
});

puertaEntra();
