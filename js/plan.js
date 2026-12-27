/* ===================== PLAN DIARIO, VIDEOS Y KPIS =====================
   El centro de la app: que toca cada dia, de lunes a domingo, hasta el examen.
   De lunes a sabado hay temas de areas distintas, mezclados ("chocolateados");
   cada tema trae video y resumen, y el dia cierra con un examen que mezcla
   todo. El domingo es de simulacro y revision de KPIs.

   Todo vive en STATS.plan, asi que viaja con el respaldo y con la nube:
     fecha/horas/ini   configuracion; prov=true si la fecha es la provisional
     dias   {fecha: [especialidades]}   el reparto ya mezclado
     hechos {fecha: {paso: 1 | [aciertos, total]}}
     notas  [{f, nom, ok, n}]           examenes completos y simulacros

   Se carga antes que app.js: aqui solo se definen cosas, nada corre hasta
   que arrancaApp() llama a agInicia(). */
const AG_EXAMEN='2027-07-04';          /* provisional: julio de 2027, falta la fecha oficial */
const AG_DOW=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const AG_FASES=[
  {n:'Base',q:'Primera vuelta a todos los temas: video, resumen y preguntas del día.'},
  {n:'Refuerzo',q:'Los temas vuelven a salir y el examen diario mezcla más de lo ya visto.'},
  {n:'Recta final',q:'Exámenes más largos, con las respuestas al final como en la sala.'}];
/* Especialidades que tienen resumen propio en la app. */
const AG_MOD={'Neonatología':'neonatologia','Dermatología':'dermatologia','Hematología':'hematologia',
  'Psiquiatría':'psiquiatria','Urología':'urologia','Otorrinolaringología':'otorrinolaringologia',
  'Oftalmología':'oftalmologia','Reumatología':'reumatologia','Nefrología':'nefrologia',
  'Cirugía de Tórax y Cardiovascular':'cirugia-torax-cv','Epidemiología':'epidemiologia',
  'Estadística':'estadistica','Gestión en Salud':'gestion-en-salud','Infectología':'infectologia',
  'Salud Comunitaria':'salud-comunitaria','Gastroenterología':'gastroenterologia','Inmunología':'inmunologia'};
/* Grupos de videos que no son de una especialidad: salen solo en la videoteca. */
const VID_EXTRA=['Tutorías','Jornada Residente 0'];
let AGLEC=null;                 /* resumen del plan que se esta leyendo */
let agSem=0;                    /* semana que se mira, contada desde la actual */
let agAbierto='';               /* dia desplegado en la vista semanal */

/* ---- fechas ---- */
function agFecha(iso){const[a,m,d]=iso.split('-').map(Number);return new Date(a,m-1,d);}
function agDow(iso){return agFecha(iso).getDay();}
function agLunes(iso){return isoMas(iso,-((agDow(iso)+6)%7));}
function agEntre(a,b){return Math.round((agFecha(b)-agFecha(a))/DIA);}
function agTxt(iso,o){return agFecha(iso).toLocaleDateString('es-PE',o||{day:'numeric',month:'short'});}

/* ---- reparto de temas ---- */
function agUnidades(){
  const out=[];
  for(const a of AREAS)for(const sp in BANK[a]){
    const n=BANK[a][sp].length;if(n<8)continue;
    const s=STATS.bySp[sp],acc=s&&s.seen>=10?s.ok/s.seen:.6;
    /* Pesa lo que mas preguntan, suavizado para que un tema enorme no se coma
       el calendario, y sube si la precision es baja. */
    out.push({sp,a,w:Math.pow(n,.6)*(1.65-acc)});
  }
  return out;
}
function agArea(sp){for(const a of AREAS)if(BANK[a][sp])return a;return'';}
/* Reparte los temas en los dias dados. Cada tema sale varias veces, separado
   en el tiempo, y se evita juntar en un dia dos temas de la misma area. */
function agReparte(fechas,porDia){
  const N=fechas.length*porDia,us=agUnidades();
  if(!N||!us.length)return{};
  const tot=us.reduce((s,u)=>s+u.w,0);
  us.forEach(u=>{const v=N*u.w/tot;u.k=Math.floor(v);u.r=v-u.k;});
  if(N>=us.length)us.forEach(u=>{if(!u.k){u.k=1;u.r=0;}});
  let dif=N-us.reduce((s,u)=>s+u.k,0);
  const porResto=us.slice().sort((x,y)=>y.r-x.r);
  for(let i=0;dif>0;i=(i+1)%us.length){porResto[i].k++;dif--;}
  while(dif<0){const g=us.reduce((m,u)=>u.k>m.k?u:m);g.k--;dif++;}
  const cola=[];
  us.forEach(u=>{const desfase=Math.random();
    for(let j=0;j<u.k;j++)cola.push({sp:u.sp,a:u.a,p:(j+(desfase+Math.random()*.5)%1)/u.k});});
  cola.sort((x,y)=>x.p-y.p);
  agAcomoda(cola,porDia);
  const dias={};
  fechas.forEach((f,i)=>{dias[f]=cola.slice(i*porDia,(i+1)*porDia).map(c=>c.sp);});
  return dias;
}
function agChoca(c,i,porDia){
  const d=Math.floor(i/porDia);
  for(let j=Math.max(0,(d-2)*porDia);j<Math.min(c.length,(d+3)*porDia);j++){
    if(j===i)continue;
    if(c[j].sp===c[i].sp)return true;
    if(Math.floor(j/porDia)===d&&c[j].a===c[i].a)return true;
  }
  return false;
}
function agAcomoda(c,porDia){
  for(let v=0;v<6;v++)for(let i=0;i<c.length;i++){
    if(!agChoca(c,i,porDia))continue;
    for(let s=1;s<60;s++){
      let hecho=false;
      for(const j of [i+s,i-s]){
        if(j<0||j>=c.length)continue;
        [c[i],c[j]]=[c[j],c[i]];
        if(!agChoca(c,i,porDia)&&!agChoca(c,j,porDia)){hecho=true;break;}
        [c[i],c[j]]=[c[j],c[i]];
      }
      if(hecho)break;
    }
  }
}
function agPorDia(h){return h>=6?3:h>=4?2:1;}
/* Dias con temas: lunes a sabado, menos la vispera del examen. */
function agLaborables(desde,examen){
  const out=[];
  for(let f=desde;f<isoMas(examen,-1);f=isoMas(f,1))if(agDow(f)!==0)out.push(f);
  return out;
}
function agCrea(fecha,horas,prov){
  const hoy=isoLocal(),v=STATS.plan;
  const p={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),t:Date.now(),
    fecha,horas,prov:!!prov,ini:hoy,dias:{},hechos:{},notas:[]};
  let desde=hoy;
  if(v&&v.dias){                 /* rehacer: lo pasado y lo empezado hoy se conserva */
    p.id=v.id;p.ini=v.ini;p.hechos=v.hechos||{};p.notas=v.notas||[];if(v.sims)p.sims=v.sims;
    for(const f in v.dias)if(f<hoy)p.dias[f]=v.dias[f];
    if(v.hechos&&v.hechos[hoy]&&v.dias[hoy]){p.dias[hoy]=v.dias[hoy];desde=isoMas(hoy,1);}
  }
  Object.assign(p.dias,agReparte(agLaborables(desde,fecha),agPorDia(horas)));
  STATS.plan=p;saveStats();
}
function agPlan(){
  if(!TOTAL)return null;
  const p=STATS.plan;
  if(p&&p.dias&&p.fecha)return p;
  /* Primer uso: respeta la fecha que ya se hubiera elegido en el plan antiguo. */
  let v={};try{v=JSON.parse(localStorage.getItem('rm_plan_v1'))||{};}catch(e){}
  const suya=v.fecha&&v.fecha>isoMas(isoLocal(),7)?v.fecha:'';
  const def=AG_EXAMEN>isoMas(isoLocal(),7)?AG_EXAMEN:isoMas(isoLocal(),180);
  agCrea(suya||def,+v.horas||4,!suya);
  return STATS.plan;
}
/* Chocolatear: rebaraja los dias que faltan de esa semana y que nadie empezo. */
function agMezcla(lunes){
  const p=agPlan(),hoy=isoLocal(),fs=[];
  for(let i=0;i<6;i++){const f=isoMas(lunes,i);
    if(f>=hoy&&p.dias[f]&&!Object.keys(p.hechos[f]||{}).length)fs.push(f);}
  if(fs.length<2)return toast('\u{1F500}','Esta semana ya no tiene días libres para mezclar','Plan');
  const porDia=p.dias[fs[0]].length;
  const antes=JSON.stringify(fs.map(f=>p.dias[f]));
  let c;
  for(let v=0;v<8;v++){
    c=shuffle(fs.flatMap(f=>p.dias[f])).map(sp=>({sp,a:agArea(sp)}));
    agAcomoda(c,porDia);
    if(JSON.stringify(fs.map((f,i)=>c.slice(i*porDia,(i+1)*porDia).map(x=>x.sp)))!==antes)break;
  }
  let k=0;fs.forEach(f=>{const n=p.dias[f].length;p.dias[f]=c.slice(k,k+n).map(x=>x.sp);k+=n;});
  p.t=Date.now();saveStats();agPinta();
  toast('\u{1F500}','Temas chocolateados','Semana');
}

/* ---- que toca un dia ---- */
function agFase(iso){
  const p=STATS.plan,x=agEntre(p.ini,iso)/Math.max(1,agEntre(p.ini,p.fecha));
  return x<.55?0:x<.85?1:2;
}
function agDomingos(){
  const p=STATS.plan,out=[];
  for(let f=isoMas(agLunes(p.ini),6);f<p.fecha;f=isoMas(f,7))if(f>=p.ini)out.push(f);
  return out;
}
/* El primer domingo es un diagnostico; los ultimos, los examenes oficiales
   completos; en medio, simulacros de academia sin repetir. */
function agSimDe(iso){
  const p=STATS.plan,ds=agDomingos(),i=ds.indexOf(iso),of=OFICIALES.slice(0,3).reverse();
  if(i<0)return null;
  if(i===0)return{tipo:'diag',nom:'Examen de diagnóstico',sub:'50 preguntas de todas las áreas: marca tu punto de partida'};
  const o=of[i-(ds.length-of.length)];
  if(o&&ds.length>of.length+1)return{tipo:'of',y:o.y,p:o.p,nom:'Examen oficial '+o.y+(o.p?' · Prueba '+o.p:''),sub:o.n+' preguntas · 2 horas con reloj'};
  if(!Array.isArray(SIMS)||!SIMS.length)return{tipo:'nada',nom:'Simulacro completo',sub:'Se carga cuando haya conexión'};
  if(!p.sims){p.sims=shuffle(SIMS.filter(s=>s.n>=98).map(s=>s.id));saveStats();}
  const id=p.sims[(i-1)%p.sims.length],s=SIMS.find(x=>x.id===id)||SIMS[0];
  return{tipo:'sim',id:s.id,nom:s.nombre,sub:s.n+' preguntas · 2 horas con reloj'};
}
function agVuelta(iso,sp){                /* que numero de vez es, y de cuantas */
  const fs=Object.keys(STATS.plan.dias).filter(f=>STATS.plan.dias[f].includes(sp)).sort();
  return{j:Math.max(0,fs.indexOf(iso)),k:Math.max(1,fs.length)};
}
function agTramo(iso,sp){                 /* lecturas del modulo que tocan ese dia */
  const id=AG_MOD[sp],m=id&&(VM_INDICE||[]).find(x=>x.id===id);
  if(!m)return null;
  const{j,k}=agVuelta(iso,sp),per=Math.max(1,Math.ceil(m.n/k)),ini=(j*per)%m.n;
  return{id,ini,fin:Math.min(ini+per,m.n)};
}
function agPregN(iso){
  const t=(STATS.plan.dias[iso]||[]).length,f=agFase(iso);
  return f===2?{t:8,mix:Math.max(10,50-8*t),n:Math.max(50,8*t+10)}:f===1?{t:10,mix:20,n:10*t+20}:{t:10,mix:10,n:10*t+10};
}
function agPasos(iso){
  const p=STATS.plan,h=p.hechos[iso]||{},out=[];
  const pon=(k,o)=>out.push(Object.assign({k,hecho:h[k]},o));
  if(iso>=p.fecha||iso<p.ini)return out;
  if(agDow(iso)===0){
    const s=agSimDe(iso);
    if(s)pon('sim',{ico:'\u{1F4DD}',t:s.nom,sub:s.sub,acc:'sim',btn:'Rendir'});
    if(fijToca(iso))pon('fx',{ico:'\u{26A1}',t:'Las Fijas: repaso mixto',sub:FIJ_N+' tarjetas de todos los temas, primero las que no sabías',acc:'fijas',btn:'Repasar'});
    pon('kpi',{ico:'\u{1F4CA}',t:'Revisa tus KPIs',sub:'Mira qué subió, qué bajó y qué reforzar',acc:'kpi',btn:'Ver'});
    return out;
  }
  for(const sp of p.dias[iso]||[]){
    const vs=(STATS.vids||{})[sp]||[],v=vs[agVuelta(iso,sp).j%vs.length];
    pon('v:'+sp,{sp,ico:'\u{1F3AC}',t:'Video de clase',acc:'video',btn:'Ver',
      sub:v?vidNom(v):'Busca la clase o agrega tu enlace'});
    pon('r:'+sp,{sp,ico:'\u{1F4D6}',t:'Resumen',acc:'resumen',btn:'Leer',
      sub:agTramo(iso,sp)?'':'12 claves de exámenes reales'});
    if(fijToca(iso)&&FIJ_SP[sp])pon('f:'+sp,{sp,ico:'\u{26A1}',t:'Las Fijas',sub:Math.min(FIJ_N,FIJ_SP[sp])+' tarjetas rápidas · '+fijTxt(sp),acc:'fijas',btn:'Repasar'});
  }
  if((p.dias[iso]||[]).length){
    const n=agPregN(iso);
    pon('ex',{ico:'\u{1F4DD}',t:'Examen del día',sub:n.n+' preguntas mezcladas: temas de hoy y repaso',acc:'examen',btn:'Rendir'});
  }else pon('rp',{ico:'\u{1F319}',t:'Repaso ligero y descanso',sub:'20 preguntas y a dormir temprano',acc:'ligero',btn:'Repasar'});
  return out;
}
function agAvance(iso){const s=agPasos(iso);return{h:s.filter(x=>x.hecho).length,n:s.length};}

/* ---- marcar ---- */
function agMarca(iso,k,v){
  const p=STATS.plan;if(!p)return;
  const h=p.hechos[iso]||(p.hechos[iso]={});
  if(v)h[k]=v;else{delete h[k];if(!Object.keys(h).length)delete p.hechos[iso];}
  p.t=Date.now();saveStats();
  const a=agAvance(iso);
  if(v&&a.n&&a.h===a.n){burst(50);toast('\u{1F389}','Día completo: hiciste todo lo que tocaba','Plan');}
}
/* La llama finish(): anota el examen del plan y guarda las notas. */
function agFin(ok,n){
  if(!S)return;
  const resp=S.ans.filter(a=>a!==null).length,valido=resp>=n/2;
  if(S.plan&&STATS.plan&&valido)agMarca(S.plan.f,S.plan.k,[ok,n]);
  const nom=S.oficial?String(S.oficial):(S.plan&&S.plan.nom)||'';
  if(nom&&valido&&STATS.plan){
    STATS.plan.notas.push({f:isoLocal(),nom:/^\d{4}/.test(nom)?'Examen '+nom:nom,ok,n});
    STATS.plan.notas=STATS.plan.notas.slice(-60);STATS.plan.t=Date.now();saveStats();
  }
}

/* ---- examen del dia, simulacro y practica ---- */
function agToma(pool,n,ya){
  /* primero lo no visto, luego lo vencido y lo fallado, al final lo demas */
  const ahora=Date.now();
  const val=q=>{const s=STATS.srs[q.id];return(!s?0:s.d<=ahora?1:s.k/s.n<.5?2:3)+Math.random()*.8;};
  const out=pool.filter(q=>!ya.has(q.id)).map(q=>({q,v:val(q)})).sort((a,b)=>a.v-b.v).slice(0,Math.max(0,n)).map(x=>x.q);
  out.forEach(q=>ya.add(q.id));return out;
}
function agPool(iso){
  const p=STATS.plan,c=agPregN(iso),ya=new Set(),hoy=p.dias[iso]||[];
  let out=[];
  for(const sp of hoy)out=out.concat(agToma(ALL.filter(q=>q.sp===sp),c.t,ya));
  const ahora=Date.now();
  const venc=ALL.filter(q=>{const s=STATS.srs[q.id];return s&&s.d<=ahora;});
  out=out.concat(agToma(venc,c.n-out.length,ya));
  if(out.length<c.n){
    const vistos=new Set(Object.keys(p.dias).filter(f=>f<iso).flatMap(f=>p.dias[f]));
    const base=ALL.filter(q=>vistos.has(q.sp));
    out=out.concat(agToma(base.length?base:ALL,c.n-out.length,ya));
  }
  if(out.length<c.n)out=out.concat(agToma(ALL,c.n-out.length,ya));
  return shuffle(out);
}
function agArranca(pool,oficial,plan,modo){
  if(!pool||!pool.length)return toast('\u{26A0}\u{FE0F}','No se pudo cargar. Revisa tu conexión.','Plan');
  const antes=S,m=cfg.mode;
  if(modo)cfg.mode=modo;
  startQuiz(pool,true,oficial);
  cfg.mode=m;
  if(S!==antes&&plan){S.plan=plan;sesionGuarda();}
  window.scrollTo(0,0);
}
async function agSimulacro(iso){
  const s=agSimDe(iso);if(!s)return;
  const plan={f:iso,k:'sim'};
  if(s.tipo==='diag'){
    const ya=new Set();let pool=[];
    for(const a of AREAS)pool=pool.concat(agToma(ALL.filter(q=>q.area===a),Math.max(3,Math.round(50*ACOUNT[a]/TOTAL)),ya));
    return agArranca(shuffle(pool).slice(0,50),undefined,Object.assign(plan,{nom:'Diagnóstico'}),'exam');
  }
  if(s.tipo==='of'){
    const pool=ALL.filter(q=>q.y===s.y&&(q.p||'')===(s.p||'')).sort((a,b)=>a.n-b.n);
    return agArranca(pool,{limite:7200,oficial:s.y+(s.p?' · Prueba '+s.p:'')},plan);
  }
  const meta=(SIMS||[]).find(x=>x.id===s.id);
  agArranca(meta&&await simPool(meta.id,meta),{limite:7200,oficial:s.nom,sim:true},plan);
}
function agPractica(sp){agArranca(shuffle(agToma(ALL.filter(q=>q.sp===sp),20,new Set())),undefined,null,'practice');}

/* ---- resumen ---- */
async function agResumen(iso,sp){
  const t=agTramo(iso,sp);
  AGLEC={iso,sp,t};
  if(t){
    try{await vmAbre(t.id,t.ini);}
    catch(e){AGLEC=null;toast('\u{26A0}\u{FE0F}','No se pudo cargar el resumen. Revisa tu conexión.','Plan');}
    return;
  }
  /* Sin modulo propio: las claves salen tal cual de examenes reales. */
  const{j,k}=agVuelta(iso,sp);
  const qs=ALL.filter(q=>q.sp===sp&&q.q.length<=340&&q.o.some(o=>o[0]===q.c&&o[1].length>2&&
    !/anteriores|ninguna|todas|^\W*[a-e]\s*[y,]\s*[a-e]\b|s[oó]lo/i.test(o[1]))).sort((a,b)=>b.y-a.y||a.id-b.id);
  const bloques=Math.max(1,Math.ceil(qs.length/12)),b=j%bloques;
  const x=qs.slice(b*12,b*12+12).map((q,i)=>'**'+(i+1)+'.** '+q.q.replace(/\s+/g,' ')+(q.y?' ('+q.y+')':'')+
    '\n> **'+q.o.find(o=>o[0]===q.c)[1].replace(/\s+/g,' ')+'**').join('\n\n');
  bibMuestra({t:sp+': claves de exámenes reales',x:'Así lo han preguntado. Lee la pregunta, piensa tu respuesta y recién mira el recuadro.\n\n'+x,
    v:0,prev:[],guardar(){}},'Banco oficial',b+1,bloques);
}
/* La llama bibMuestra(): boton para seguir o cerrar el resumen del dia. */
function agLectura(lec){
  const b=document.getElementById('bibPlan'),g=AGLEC;
  b.hidden=!g;if(!g)return;
  const queda=g.t&&lec.mod===g.t.id&&lec.idx>=g.t.ini&&lec.idx<g.t.fin-1;
  b.innerHTML=queda?'Siguiente del día ('+(lec.idx-g.t.ini+2)+' de '+(g.t.fin-g.t.ini)+') &rarr;':'&#9989; Terminé el resumen de hoy';
  b.onclick=()=>{
    if(queda)return vmAbre(lec.mod,lec.idx+1);
    if(g.t){const pr=vmProg(VM_INDICE.find(m=>m.id===g.t.id));
      for(let i=g.t.ini;i<g.t.fin;i++)pr.v[i]=Math.max(1,pr.v[i]||0);vmGuarda();}
    AGLEC=null;agMarca(g.iso,'r:'+g.sp,1);agPinta();show('home');window.scrollTo(0,0);
  };
}

/* ---- videos ----
   Los enlaces de las clases son de cada estudiante: nunca van en el codigo,
   que es publico. Llegan en la parte #videos= de un enlace privado (esa parte
   no viaja a ningun servidor) o se agregan a mano. */
function vidRef(url){
  let m=/^https:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{20,60})/.exec(url);
  if(m)return'd:'+m[1];
  m=/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  return m?'y:'+m[1]:'';
}
const vidOk=r=>typeof r==='string'&&/^(d:[\w-]{20,60}|y:[\w-]{11})(\|[^|<>"]{1,60})?$/.test(r);
const vidId=r=>r.slice(2).split('|')[0],vidNom=r=>r.split('|')[1]||'Mi video';
const vidVer=r=>r[0]==='d'?'https://drive.google.com/file/d/'+vidId(r)+'/view':'https://www.youtube.com/watch?v='+vidId(r);
const vidMarco=r=>r[0]==='d'?'https://drive.google.com/file/d/'+vidId(r)+'/preview':'https://www.youtube-nocookie.com/embed/'+vidId(r);
function vidImporta(txt){
  const m=/(?:#videos=)?([\w-]{40,})\s*$/.exec(String(txt||'').trim());
  let d=null;
  try{
    const b=atob(m[1].replace(/-/g,'+').replace(/_/g,'/'));
    d=JSON.parse(new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0))));
  }catch(e){}
  if(!d||typeof d!=='object')return 0;
  const vs=STATS.vids||(STATS.vids={});let n=0;
  /* Un paquete nuevo reemplaza al anterior (_q son sus videos viejos), pero
     conserva los enlaces que agrego el estudiante. */
  const viejos=new Set(Array.isArray(d._q)?d._q:[]),vistos=new Set();
  for(const sp in vs){vs[sp]=vs[sp].filter(r=>!viejos.has(vidId(r))&&!r.includes('|'));if(!vs[sp].length)delete vs[sp];}
  for(const sp of AREAS.flatMap(a=>Object.keys(BANK[a])).concat(VID_EXTRA)){
    const l=Array.isArray(d[sp])?d[sp].map(r=>/^[dy]:/.test(r)?r:'d:'+r).filter(vidOk).slice(0,120):[];
    if(!l.length)continue;
    const ids=new Set(l.map(vidId));
    vs[sp]=l.concat((vs[sp]||[]).filter(r=>!ids.has(vidId(r))));l.forEach(r=>vistos.add(vidId(r)));
  }
  n=vistos.size;
  if(n){STATS.vidv=+d._v||1;saveStats();}
  return n;
}
function vidPintaInfo(){
  const v=STATS.vids||{},sps=Object.keys(v).filter(k=>v[k].length);
  document.getElementById('vidInfo').innerHTML=sps.length
    ?'<b>'+new Set(sps.flatMap(k=>v[k]).map(vidId)).size+'</b> videos: <b>'+sps.filter(k=>!VID_EXTRA.includes(k)).length+'</b> especialidades, tutorías y jornadas. Los ves en Practicar.'
    :'Aún no hay videos en este equipo. Mientras tanto, cada tema te abre su búsqueda en YouTube.';
  document.getElementById('vidQuita').style.display=sps.length?'':'none';
}
/* La lista de clases viaja con la app cifrada (assets/clases.json, AES-GCM). Sin
   la clave no se puede leer; la clave llega en un enlace #clave=... o a mano. */
const VID_VER=3,CLALS='rm_clases_k';      /* subir VID_VER al cambiar assets/clases.json */
async function claDescifra(ruta,clave){
  const r=await fetch(ruta);
  if(!r.ok)throw new Error('red');
  const p=await r.json(),de=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)),cs=crypto.subtle;
  const base=await cs.importKey('raw',new TextEncoder().encode(clave.trim().toLowerCase()),'PBKDF2',false,['deriveKey']);
  const k=await cs.deriveKey({name:'PBKDF2',salt:de(p.s),iterations:p.n,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
  return cs.decrypt({name:'AES-GCM',iv:de(p.iv)},k,de(p.d));
}
async function vidAbre(clave){
  const n=vidImporta(new TextDecoder().decode(await claDescifra('assets/clases.json?v='+VID_VER,clave)));
  if(n)try{localStorage.setItem(CLALS,clave.trim());}catch(e){}   /* para recibir solo las listas nuevas */
  return n;
}
/* Acepta el enlace con clave, la clave sola o el enlace largo #videos=. */
async function vidCargaTxt(txt){
  txt=String(txt||'').trim();
  const m=/^(?:.*#clave=)?([a-z0-9]{10,24})$/i.exec(txt);
  let n=0,falla='Esa clave no es correcta. Cópiala completa.';
  if(m){try{n=await vidAbre(m[1]);}catch(e){if(e&&(e.message==='red'||e instanceof TypeError))falla='Sin conexión: toca el enlace otra vez cuando tengas señal';}}
  else n=vidImporta(txt);
  const f=n&&m?await fijCarga().then(()=>1,()=>0):0;
  toast(n?'\u{1F3AC}':'\u{26A0}\u{FE0F}',n?n+' videos'+(f?' y Las Fijas':'')+' listos en tu plan':falla,'Clases');
  agPinta();return n;
}
function vidDeHash(){
  const h=location.hash;
  if(!/^#(clave|videos)=/.test(h))return;
  history.replaceState(null,'',location.pathname+location.search);
  vidCargaTxt(h);
}
async function agVideo(iso,sp,parte){
  const l=(STATS.vids||{})[sp]||[],{j}=agVuelta(iso,sp);
  const i=parte==null?(l.length?j%l.length:0):parte,r=l[i];
  let tema='';
  const t=agTramo(iso,sp);
  if(t)try{tema=(await vmLecturas(t.id))[t.ini].t.replace(/\s*\(\d+\/\d+\)/,'');}catch(e){}
  const yt='https://www.youtube.com/results?search_query='+encodeURIComponent((tema?tema+' ':'')+sp.replace(' · ',' ')+' residentado médico');
  document.getElementById('vidTit').textContent=sp;
  const c=document.getElementById('vidCuerpo');
  c.innerHTML=
    (l.length>1?'<div class="chips vpart">'+l.map((_,x)=>'<button class="chip'+(x===i?' sel':'')+'" data-p="'+x+'">'+esc(vidNom(l[x]))+'</button>').join('')+'</div>':'')+
    (r?'<div class="vmarco"><iframe src="'+vidMarco(r)+'" allow="fullscreen; encrypted-media" allowfullscreen title="Video de '+esc(sp)+'"></iframe></div>'
      :'<div class="agtxt">Aún no tienes un video guardado de este tema. Búscalo en YouTube o pega tu enlace de Drive o YouTube.</div>')+
    '<div class="aiacts">'+(r?'<a class="vlink" href="'+vidVer(r)+'" target="_blank" rel="noopener">Abrir aparte</a>':'')+
    '<a class="vlink" href="'+yt+'" target="_blank" rel="noopener">\u{1F50E} Buscar '+(tema?'«'+esc(tema)+'» ':'la clase ')+'en YouTube</a></div>'+
    '<details class="howto"'+(r?'':' open')+'><summary>Agregar otro enlace</summary><div class="vadd">'+
    '<input type="url" id="vidUno" placeholder="Enlace de Drive o YouTube" autocomplete="off"><button class="xbtn" id="vidUnoOk">Guardar</button></div>'+
    '<div class="fhint" id="vidUnoMsg"></div></details>'+
    '<button class="start" id="vidVisto">&#9989; Ya lo vi</button>';
  document.getElementById('vidModal').hidden=false;
  c.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>agVideo(iso,sp,+b.dataset.p));
  document.getElementById('vidVisto').onclick=()=>{vidCierra();if(iso){agMarca(iso,'v:'+sp,1);agPinta();}};
  document.getElementById('vidUnoOk').onclick=()=>{
    const ref=vidRef(document.getElementById('vidUno').value.trim());
    if(!ref)return document.getElementById('vidUnoMsg').textContent='Ese enlace no es de Drive ni de YouTube. Cópialo completo, con https://';
    const vs=STATS.vids||(STATS.vids={});
    vs[sp]=(vs[sp]||[]).filter(x=>vidId(x)!==vidId(ref)).concat(ref);saveStats();agPinta();vidPintaInfo();
    agVideo(iso,sp,vs[sp].length-1);
  };
}
function vidCierra(){document.getElementById('vidModal').hidden=true;document.getElementById('vidCuerpo').innerHTML='';}

/* ---- pantallas ---- */
function irTab(t){
  document.querySelectorAll('#home .tab').forEach(x=>{x.hidden=x.id!=='tab-'+t;});
  document.querySelectorAll('#tabbar button').forEach(b=>{
    const on=b.dataset.tab===t;b.classList.toggle('on',on);
    if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  window.scrollTo(0,0);
}
function agFila(iso,s){
  const nota=Array.isArray(s.hecho)?' · '+s.hecho[0]+'/'+s.hecho[1]+' ('+Math.round(s.hecho[0]/s.hecho[1]*100)+'%)':'';
  const d=' data-iso="'+iso+'"'+(s.sp?' data-sp="'+esc(s.sp)+'"':'');
  return'<div class="paso'+(s.hecho?' ok':'')+'">'+
    '<button class="pchk" data-ag="chk" data-k="'+esc(s.k)+'"'+d+' aria-pressed="'+(s.hecho?'true':'false')+'" aria-label="Marcar '+esc(s.t+(s.sp?' de '+s.sp:''))+'">'+(s.hecho?'\u2713':'')+'</button>'+
    '<span class="pico">'+s.ico+'</span><span class="ptx"><b>'+esc(s.t)+'</b>'+
    '<small'+(s.acc==='resumen'&&!s.sub?' data-sub="'+esc(s.sp)+'"'+' data-iso="'+iso+'">Cargando temas…':'>'+esc(s.sub+nota))+'</small></span>'+
    '<button class="pbtn" data-ag="'+s.acc+'"'+d+'>'+(s.hecho?'Repetir':s.btn)+'</button></div>';
}
function agDiaHTML(iso){
  const ps=agPasos(iso);if(!ps.length)return'';
  let h='',sp='';
  for(const s of ps){
    if(s.sp&&s.sp!==sp){
      if(sp)h+='</div>';
      sp=s.sp;const v=agVuelta(iso,sp);
      h+='<div class="tema"><div class="temat"><b>'+esc(sp)+'</b><span>'+esc(agArea(sp))+' · vez '+(v.j+1)+' de '+v.k+'</span></div>';
    }else if(!s.sp){if(sp){h+='</div>';sp='';}h+='<div class="tema solo">'+agFila(iso,s)+'</div>';continue;}
    h+=agFila(iso,s);
  }
  return h+(sp?'</div>':'');
}
function agSubtemas(){                    /* nombres de las lecturas, cuando llegan */
  document.querySelectorAll('[data-sub]').forEach(async el=>{
    const sp=el.dataset.sub,t=agTramo(el.dataset.iso,sp);
    if(!t){el.textContent='12 claves de exámenes reales';return;}
    try{const ls=(await vmLecturas(t.id)).slice(t.ini,t.fin).map(l=>l.t);
      el.textContent=[...new Set(ls.map(x=>x.replace(/\s*\(\d+\/\d+\)/,'')))].join(' · ');}
    catch(e){el.textContent=t.fin-t.ini>1?'Lecturas '+(t.ini+1)+' a '+t.fin:'Lectura '+(t.ini+1);}
  });
}
function agAtraso(){
  const p=STATS.plan,hoy=isoLocal(),out=[];
  for(let f=isoMas(hoy,-1),i=0;i<14&&f>=p.ini;i++,f=isoMas(f,-1)){const a=agAvance(f);if(a.n&&a.h<a.n)out.push(f);}
  return out;
}
function agPintaHoy(){
  const p=STATS.plan,hoy=isoLocal(),box=document.getElementById('agHoy'),dias=agEntre(hoy,p.fecha);
  if(dias<=0){
    box.innerHTML='<div class="hoyc"><div class="hoyt serif">'+(dias===0?'Hoy es el examen. Confía en lo que estudiaste.':'El examen ya pasó')+
      '</div><div class="agtxt">'+(dias===0?'Llega temprano y lee cada pregunta hasta el final.':'Pon la fecha del siguiente en la pestaña Semana y armo un plan nuevo.')+'</div></div>';
    return;
  }
  const ps=agPasos(hoy),a=agAvance(hoy),sig=ps.find(s=>!s.hecho),atr=agAtraso();
  const temas=(p.dias[hoy]||[]).join(' + ')||(agDow(hoy)===0?'Simulacro y KPIs':'Descanso');
  box.innerHTML='<div class="hoyc"><div class="hoyl"><div class="hoyd">'+esc(AG_DOW[agDow(hoy)]+' '+agTxt(hoy,{day:'numeric',month:'long'}))+'</div>'+
    '<div class="hoyt serif">'+esc(temas)+'</div></div>'+
    '<div class="hoyx"><b>'+dias+'</b><span>'+(dias===1?'día':'días')+' para el examen</span></div>'+
    '<div class="hoyb"><i style="width:'+(a.n?a.h/a.n*100:0)+'%"></i></div><div class="hoys">'+a.h+' de '+a.n+' pasos hechos · Fase '+AG_FASES[agFase(hoy)].n+'</div>'+
    (sig?'<button class="start" data-ag="'+sig.acc+'" data-iso="'+hoy+'"'+(sig.sp?' data-sp="'+esc(sig.sp)+'"':'')+'>'+sig.ico+' '+(a.h?'Sigue: ':'Empieza: ')+esc(sig.t+(sig.sp?' de '+sig.sp:''))+' &rarr;</button>'
        :'<div class="hoyok">\u{1F389} Terminaste lo de hoy. Mañana: '+esc((p.dias[isoMas(hoy,1)]||[]).join(' + ')||(agDow(isoMas(hoy,1))===0?'simulacro':'descanso'))+'.</div>')+
    '</div>'+
    (atr.length?'<button class="atraso" data-ag="atraso" data-iso="'+atr[0]+'">\u{23F3} '+(atr.length===1?'Te quedó 1 día pendiente':'Te quedaron '+atr.length+' días pendientes')+'. Ponte al día &rarr;</button>':'')+
    agDiaHTML(hoy);
}
function agPintaSemana(){
  const p=STATS.plan,hoy=isoLocal(),l0=agLunes(p.ini),lh=agLunes(hoy);
  const tot=Math.floor(agEntre(l0,agLunes(p.fecha))/7)+1,act=Math.floor(agEntre(l0,lh)/7);
  const w=Math.max(0,Math.min(tot-1,act+agSem));agSem=w-act;
  const lun=isoMas(l0,w*7),dom=isoMas(lun,6);
  let h='<div class="semcab"><button class="xbtn" data-ag="sem" data-d="-1"'+(w<=0?' disabled':'')+' aria-label="Semana anterior">&larr;</button>'+
    '<div><b>Semana '+(w+1)+' de '+tot+'</b><span>'+agTxt(lun)+' al '+agTxt(dom)+' · '+AG_FASES[agFase(lun<p.ini?p.ini:lun>=p.fecha?isoMas(p.fecha,-1):lun)].n+'</span></div>'+
    '<button class="xbtn" data-ag="sem" data-d="1"'+(w>=tot-1?' disabled':'')+' aria-label="Semana siguiente">&rarr;</button></div>'+
    '<button class="mezcla" data-ag="mezcla" data-iso="'+lun+'">\u{1F500} Chocolatear los temas de esta semana</button>';
  for(let i=0;i<7;i++){
    const f=isoMas(lun,i),a=agAvance(f),ab=agAbierto===f;
    const tt=f===p.fecha?'\u{1F3AF} Examen':f<p.ini||f>p.fecha?'—':agDow(f)===0?((agSimDe(f)||{}).nom||'Simulacro'):(p.dias[f]||[]).join(' + ')||'Repaso ligero y descanso';
    h+='<div class="dia'+(f===hoy?' hoy':'')+(a.n&&a.h===a.n?' ok':'')+(!a.n&&f!==p.fecha?' vacio':'')+'"><button class="diab" data-ag="abre" data-iso="'+f+'" aria-expanded="'+(ab?'true':'false')+'"'+(a.n?'':' disabled')+'>'+
      '<span class="diaf"><b>'+AG_DOW[agDow(f)].slice(0,3)+'</b><small>'+agTxt(f,{day:'numeric'})+'</small></span>'+
      '<span class="diat">'+esc(tt)+(f===hoy?' <em>hoy</em>':'')+'</span>'+
      '<span class="dian">'+(a.n?(a.h===a.n?'\u2713':a.h+'/'+a.n):'')+'</span></button>'+(ab?'<div class="diac">'+agDiaHTML(f)+'</div>':'')+'</div>';
  }
  /* la ruta completa, por fases */
  const D=agEntre(p.ini,p.fecha),cortes=[0,Math.ceil(D*.55),Math.ceil(D*.85),D];
  h+='<div class="shead"><span class="en">&#10022;</span><h2 class="serif">Tu ruta al examen</h2><span class="rule"></span></div>';
  AG_FASES.forEach((f,i)=>{const x=isoMas(p.ini,cortes[i]),y=isoMas(p.ini,cortes[i+1]-1),on=hoy>=x&&hoy<=y;
    h+='<div class="ruta'+(on?' on':'')+'"><b>'+f.n+(on?' · estás aquí':'')+'</b><span>'+agTxt(x)+' al '+agTxt(y,{day:'numeric',month:'short',year:'numeric'})+'</span><p>'+f.q+'</p></div>';});
  document.getElementById('agSemana').innerHTML=h;
}

/* ---- KPIs ---- */
function agVentana(desde,dias){          /* respuestas en una ventana de dias */
  let n=0,ok=0;
  for(let i=0;i<dias;i++){const d=STATS.dias[isoMas(desde,-i)];if(d){n+=d.n;ok+=d.ok;}}
  return{n,ok,p:n?Math.round(ok/n*100):null};
}
function agDatos(){
  const p=STATS.plan,hoy=isoLocal(),ayer=isoMas(hoy,-1);
  let due=0,hec=0;
  for(let f=p.ini;f<=hoy&&f<p.fecha;f=isoMas(f,1)){
    const a=agAvance(f);hec+=a.h;due+=f<hoy?a.n:a.h;   /* hoy solo cuenta lo ya hecho */
  }
  let cub=0,peso=0,suma=0;const sps=[];
  for(const a of AREAS)for(const sp in BANK[a]){
    const s=STATS.bySp[sp],n=BANK[a][sp].length;
    if(s&&s.seen>=10){cub+=n;peso+=n;suma+=n*s.ok/s.seen;}
    if(s&&s.seen>=5)sps.push({sp,p:Math.round(s.ok/s.seen*100),n:s.seen});
  }
  return{hoy,ayer,dias:agEntre(hoy,p.fecha),due,hec,cump:due?Math.round(hec/due*100):null,
    cob:Math.round(cub/TOTAL*100),nota:cub/TOTAL>=.3?Math.round(suma/peso*100):null,
    s1:agVentana(hoy,7),s0:agVentana(isoMas(hoy,-7),7),sps:sps.sort((a,b)=>a.p-b.p),
    sin:TOTAL-Object.keys(STATS.srs).length,notas:p.notas||[]};
}
function agPintaKpis(){
  const d=agDatos(),meta=metaDiaria()*7,ult=d.notas[d.notas.length-1];
  const est=(v,b,m)=>v==null?['','Sin datos']:v>=b?['bien','\u25B2 Bien']:v>=m?['medio','\u25CF Regular']:['mal','\u25BC Reforzar'];
  const delta=d.s1.p!=null&&d.s0.p!=null?d.s1.p-d.s0.p:null;
  const til=(l,v,s,e)=>'<div class="kpi"><div class="kl">'+l+'</div><div class="kn">'+v+'</div><div class="ks">'+s+'</div>'+(e?'<div class="ke '+e[0]+'">'+e[1]+'</div>':'')+'</div>';
  const pc=v=>v==null?'—':v+'%';
  let h='<div class="shead"><span class="en">&#10022;</span><h2 class="serif">Tus KPIs</h2><span class="rule"></span></div><div class="kpis">'+
    til('Nota estimada',pc(d.nota),d.nota==null?'Responde 10 preguntas en más temas: llevas cubierto '+d.cob+'% y necesito 30%':'según tu acierto en cada tema y lo que más preguntan',est(d.nota,70,55))+
    til('Cumplimiento del plan',pc(d.cump),d.due?d.hec+' de '+d.due+' pasos que tocaban':'empieza hoy',est(d.cump,85,60))+
    til('Temario cubierto',d.cob+'%','temas con 10 o más respuestas')+
    til('Acierto en 7 días',pc(d.s1.p),delta==null?'aún sin semana para comparar':(delta>0?'subió '+delta:delta<0?'bajó '+(-delta):'igual')+(delta?' puntos':'')+' frente a la semana anterior',est(d.s1.p,70,55))+
    til('Preguntas en 7 días',nf(d.s1.n),'meta: '+nf(meta),est(Math.round(d.s1.n/meta*100),100,60))+
    til('Último simulacro',ult?Math.round(ult.ok/ult.n*100)+'%':'—',ult?esc(ult.nom):'el primero es este domingo',ult?est(Math.round(ult.ok/ult.n*100),70,55):null)+
    til('Para ver todo el banco',nf(Math.ceil(d.sin/Math.max(1,d.dias))),'preguntas nuevas al día; faltan '+nf(d.sin))+
    til('Racha',rachaViva()+(rachaViva()===1?' día':' días'),'tu récord: '+(STATS.rachaMax||0))+'</div>';
  /* preguntas por dia: una sola serie, con la meta como linea */
  const ds=[];for(let i=13;i>=0;i--){const f=isoMas(d.hoy,-i),x=STATS.dias[f]||{n:0,ok:0};ds.push({f,n:x.n,ok:x.ok});}
  const m=metaDiaria(),mx=Math.max(m*1.25,...ds.map(x=>x.n));
  h+='<figure class="graf"><figcaption><b>Preguntas por día</b><span>últimos 14 días · línea: tu meta de '+m+'</span></figcaption>'+
    '<div class="gbar"><i class="gmeta" style="bottom:'+(m/mx*100)+'%"></i>'+ds.map(x=>{
      const t=agTxt(x.f)+': '+x.n+' preguntas'+(x.n?', '+Math.round(x.ok/x.n*100)+'% de acierto':'');
      return'<button class="gcol" data-tip="'+t+'" aria-label="'+t+'"><i style="height:'+(x.n/mx*100)+'%"></i></button>';}).join('')+'</div>'+
    '<div class="geje">'+ds.map((x,i)=>'<span>'+(i%2?'':agTxt(x.f,{day:'numeric'}))+'</span>').join('')+'</div><div class="gtip" aria-live="polite">Toca una barra para ver el detalle</div>'+
    '<details class="howto"><summary>Ver como tabla</summary><div class="leccuerpo"><div class="ltab"><table><thead><tr><th>Día</th><th>Preguntas</th><th>Acierto</th></tr></thead><tbody>'+
    ds.map(x=>'<tr><td>'+agTxt(x.f)+'</td><td>'+x.n+'</td><td>'+(x.n?Math.round(x.ok/x.n*100)+'%':'—')+'</td></tr>').join('')+'</tbody></table></div></div></details></figure>';
  const fila=x=>'<div class="kdom"><span class="domn">'+esc(x.sp)+'</span><span class="domb"><i style="width:'+x.p+'%"></i></span><span class="domv">'+x.p+'%</span><button class="pbtn" data-ag="practica" data-sp="'+esc(x.sp)+'">Practicar</button>'+
    (x.p<70&&((STATS.vids||{})[x.sp]||[]).length?'<button class="pbtn vrep" data-ag="video" data-iso="" data-sp="'+esc(x.sp)+'">\u{1F3AC} Ver clase</button>':'')+'</div>';
  const flojos=d.sps.filter(x=>x.p<70).slice(0,6),fuertes=d.sps.filter(x=>x.p>=70).slice(-3).reverse();
  h+='<figure class="graf"><figcaption><b>Refuerza primero</b><span>acierto por tema, desde 5 respuestas</span></figcaption>'+
    (flojos.length?flojos.map(fila).join(''):'<div class="agtxt">'+(d.sps.length?'Ningún tema por debajo de 70%.':'Haz el examen de hoy y aquí verás tus temas más flojos.')+'</div>')+
    (fuertes.length?'<figcaption style="margin-top:16px"><b>Ya dominas</b></figcaption>'+fuertes.map(fila).join(''):'')+'</figure>';
  if(d.notas.length)h+='<figure class="graf"><figcaption><b>Simulacros y exámenes completos</b><span>del más reciente al más antiguo</span></figcaption>'+
    d.notas.slice(-8).reverse().map(x=>{const v=Math.round(x.ok/x.n*100);
      return'<div class="kdom nt"><span class="domn">'+esc(x.nom)+'<small>'+agTxt(x.f)+' · '+x.ok+'/'+x.n+'</small></span><span class="domb"><i style="width:'+v+'%"></i></span><span class="domv">'+v+'%</span></div>';}).join('')+'</figure>';
  if(STATS.fijd){const x=fijCuenta();
    h+='<figure class="graf"><figcaption><b>Las Fijas</b><span>tarjetas que ya sabías la última vez</span></figcaption><div class="kdom"><span class="domn">'+nf(x.ok)+' de '+nf(x.n)+'</span><span class="domb"><i style="width:'+x.p+'%"></i></span><span class="domv">'+x.p+'%</span><button class="pbtn" data-ag="fijas" data-iso="" data-sp="">Repasar</button></div></figure>';}
  document.getElementById('agKpis').innerHTML=h;
}
function agPinta(){
  if(!document.getElementById('agHoy')||!agPlan())return;
  agPintaHoy();agPintaSemana();agPintaKpis();agSubtemas();vidPintaInfo();vidLista();fijPinta();
  const p=STATS.plan;
  document.getElementById('planFecha').value=p.fecha;
  document.getElementById('planHoras').value=String(p.horas>=6?6:p.horas>=4?4:2);
  document.getElementById('planFechaNota').textContent=p.prov?'Fecha provisional: cámbiala cuando CONAREME publique la oficial.':'';
}

/* ---- videoteca: todos los videos, por tema ---- */
function vidLista(){
  const v=STATS.vids||{},sel=document.getElementById('vlSel'),el=document.getElementById('vlBox');
  const sps=AREAS.flatMap(a=>Object.keys(BANK[a])).concat(VID_EXTRA).filter(k=>(v[k]||[]).length);
  if(!sps.length){sel.hidden=true;el.innerHTML='<div class="agtxt">Tus videos aparecen aquí cuando abres tu enlace de clases o escribes tu clave en la pestaña Más.</div>';return;}
  const act=sps.includes(sel.value)?sel.value:sps[0];
  sel.hidden=false;
  sel.innerHTML=sps.map(k=>'<option value="'+esc(k)+'"'+(k===act?' selected':'')+'>'+esc(k)+' ('+v[k].length+')</option>').join('');
  el.innerHTML=v[act].map((r,i)=>'<button class="vfila" data-ag="vlista" data-sp="'+esc(act)+'" data-i="'+i+'"><span>\u{25B6}</span>'+esc(vidNom(r))+'</button>').join('');
}

/* ---- Las Fijas: tarjetas de pregunta corta y respuesta ----
   El contenido viaja cifrado (assets/fijas.json) con la misma clave de los videos.
   STATS.fij guarda un digito por tarjeta: 0 sin ver, 1 no la sabia, 2 la supo una
   vez, 3 la supo dos o mas. El orden de las tarjetas no debe cambiar. */
const FIJ_VER=1,FIJ_N=20;
const FIJ_SP=/*FIJ_SP*/{'Anestesiología':63,'Cardiología':295,'Cirugía General':444,'Cirugía Pediátrica':82,'Cirugía de Tórax y Cardiovascular':107,'Dermatología':55,'Endocrinología':148,'Gastroenterología':267,'Ginecología':331,'Hematología':250,'Infectología':537,'Nefrología':172,'Neonatología':434,'Neumología':261,'Neurocirugía':135,'Neurología':230,'Oftalmología':100,'Otorrinolaringología':217,'Pediatría':677,'Psiquiatría':106,'Reumatología':111,'Traumatología':262,'Urología':126};
let FIJ=null,FJ=null,fijSel='';
const fijToca=iso=>!!STATS.fijd&&iso>=STATS.fijd;
const fijDe=sp=>((STATS.fij||{})[sp]||'').padEnd(FIJ_SP[sp]||0,'0');
function fijCuenta(sp){
  let ok=0,n=0;
  for(const k of sp?[sp]:Object.keys(FIJ_SP)){n+=FIJ_SP[k];for(const c of fijDe(k))if(c>'1')ok++;}
  return{ok,n,p:n?Math.round(ok/n*100):0};
}
function fijTxt(sp){const x=fijCuenta(sp);return'sabes '+nf(x.ok)+' de '+nf(x.n);}
async function fijCarga(){
  if(FIJ)return FIJ;
  let k='';try{k=localStorage.getItem(CLALS)||'';}catch(e){}
  if(!k)throw new Error('clave');
  const z=await claDescifra('assets/fijas.json?v='+FIJ_VER,k);
  FIJ=JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  if(!STATS.fijd){STATS.fijd=isoLocal();saveStats();agPinta();}
  return FIJ;
}
function fijElige(sp){                    /* no sabidas y nuevas primero; luego las menos firmes */
  const out=[];
  for(const k of sp?[sp]:Object.keys(FIJ_SP)){const s=fijDe(k);
    for(let i=0;i<FIJ_SP[k];i++)out.push({sp:k,i,v:{1:0,0:1,2:2,3:3}[s[i]]+(sp?i/1e4:Math.random()*.9)});}
  return out.sort((a,b)=>a.v-b.v).slice(0,FIJ_N);
}
async function fijAbre(iso,sp){
  try{await fijCarga();}
  catch(e){
    if(e&&e.message==='clave'){irTab('mas');return toast('\u{1F511}','Escribe tu clave de clases o abre tu enlace para ver Las Fijas','Las Fijas');}
    return toast('\u{26A0}\u{FE0F}','No se pudieron abrir Las Fijas. Revisa tu conexión.','Las Fijas');
  }
  const l=fijElige(sp);
  FJ={iso,sp,cola:l,n:l.length,hechas:0,ok:0,ve:false};
  document.getElementById('fijModal').hidden=false;fijCarta();
}
function fijCarta(){
  const el=document.getElementById('fijCuerpo'),c=FJ.cola[0];
  document.getElementById('fijTit').textContent='Las Fijas'+(FJ.sp?' · '+FJ.sp:' · Mixto');
  if(!c){
    if(FJ.iso)agMarca(FJ.iso,FJ.sp?'f:'+FJ.sp:'fx',1);
    el.innerHTML='<div class="fijc"><div class="fijq serif">Sabías '+FJ.ok+' de '+FJ.n+' a la primera</div><div class="agtxt">'+
      (FJ.ok<FJ.n?'Las que fallaste vuelven primero en tu próximo repaso.':'Todas a la primera. Sigue así.')+'</div></div>'+
      '<div class="fijb"><button class="nbtn" id="fijFin">Terminar</button><button class="start" id="fijMas">Otras '+FIJ_N+' tarjetas</button></div>';
    document.getElementById('fijFin').onclick=fijCierra;
    document.getElementById('fijMas').onclick=()=>fijAbre(FJ.iso,FJ.sp);
    agPinta();return;
  }
  const[q,r]=FIJ[c.sp][c.i];
  el.innerHTML='<div class="hoyb"><i style="width:'+FJ.hechas/FJ.n*100+'%"></i></div><div class="fijs"><span>'+esc(c.sp)+'</span><span>'+(c.rep?'Otra vez':'Quedan '+(FJ.n-FJ.hechas))+'</span></div>'+
    '<div class="fijc"><div class="fijq">'+esc(q)+'</div>'+(FJ.ve?'<div class="fijr">'+esc(r).replace(/\n/g,'<br>')+'</div>':'')+'</div>'+
    (FJ.ve?'<div class="fijb"><button class="nbtn" id="fijNo">No la sabía</button><button class="start" id="fijSi">La sabía</button></div>'
      :'<button class="start" id="fijVer">Ver respuesta</button>');
  if(!FJ.ve){document.getElementById('fijVer').onclick=()=>{FJ.ve=true;fijCarta();};voz(q);return;}
  voz(r);
  document.getElementById('fijNo').onclick=()=>fijNota(0);
  document.getElementById('fijSi').onclick=()=>fijNota(1);
}
function fijNota(si){
  const c=FJ.cola.shift(),m=STATS.fij||(STATS.fij={}),s=fijDe(c.sp);
  /* la que fallo hoy se repite al final y queda como no sabida hasta otro dia */
  if(!c.rep){m[c.sp]=s.slice(0,c.i)+(si?(s[c.i]>='2'?'3':'2'):'1')+s.slice(c.i+1);saveStats();if(si)FJ.ok++;}
  if(si)FJ.hechas++;else{c.rep=1;FJ.cola.push(c);}
  FJ.ve=false;fijCarta();
}
function fijCierra(){vozCalla();document.getElementById('fijModal').hidden=true;FJ=null;agPinta();}
function fijPinta(){
  const sel=document.getElementById('fijSel');
  sel.innerHTML='<option value="">Todos los temas mezclados</option>'+Object.keys(FIJ_SP).sort((a,b)=>a.localeCompare(b,'es')).map(k=>'<option value="'+esc(k)+'"'+(k===fijSel?' selected':'')+'>'+esc(k)+' ('+FIJ_SP[k]+')</option>').join('');
  const x=fijCuenta(fijSel);
  document.getElementById('fijInfo').innerHTML=STATS.fijd?'Ya sabes <b>'+nf(x.ok)+'</b> de <b>'+nf(x.n)+'</b> tarjetas ('+x.p+'%).':'Se abren con tu enlace de clases o tu clave (pestaña Más).';
}

/* Fusion con la copia de la nube: gana el plan con mas avance (uno recien
   creado en otro equipo no pisa al que ya se usa) y lo hecho se une. */
function agFusiona(r,a,b){
  const x=a.plan,y=b.plan,cu=p=>p?Object.values(p.hechos||{}).reduce((s,h)=>s+Object.keys(h).length,0):-1;
  if(x||y){
    const g=!y?x:!x?y:x.id===y.id?((y.t||0)>(x.t||0)?y:x):(cu(y)>cu(x)||(cu(y)===cu(x)&&(y.t||0)<(x.t||0))?y:x);
    const o=g===x?y:x,p=Object.assign({},g);
    if(o&&o.id===g.id){
      p.hechos={};
      for(const f of new Set([...Object.keys(o.hechos||{}),...Object.keys(g.hechos||{})]))
        p.hechos[f]=Object.assign({},(o.hechos||{})[f],(g.hechos||{})[f]);
      const ya={};p.notas=[].concat(x.notas||[],y.notas||[]).filter(n=>{const k=n.f+n.nom+n.ok;return ya[k]?false:(ya[k]=1);})
        .sort((m,n)=>m.f<n.f?-1:m.f>n.f?1:0).slice(-60);
    }
    r.plan=p;
  }
  const v={},va=a.vidv||0,vb=b.vidv||0;    /* la lista mas nueva manda; iguales se unen */
  for(const o of [va>=vb?a.vids:null,vb>=va?b.vids:null])for(const sp in o||{})v[sp]=[...new Set([].concat(v[sp]||[],o[sp]))].filter(vidOk);
  if(Object.keys(v).length){r.vids=v;r.vidv=Math.max(va,vb);}
  const f={},fa=a.fij||{},fb=b.fij||{};    /* tarjetas: vale el mejor resultado de cada una */
  for(const sp of new Set([...Object.keys(fa),...Object.keys(fb)])){
    const m=fa[sp]||'',n=fb[sp]||'';let s='';
    for(let i=0;i<Math.max(m.length,n.length);i++)s+=(m[i]||'0')>(n[i]||'0')?m[i]:n[i]||'0';
    f[sp]=s;
  }
  r.fij=f;const fd=[a.fijd,b.fijd].filter(Boolean).sort()[0];if(fd)r.fijd=fd;
}

/* ---- arranque ---- */
function agInicia(){
  const g=id=>document.getElementById(id);
  document.querySelectorAll('#tabbar button').forEach(b=>b.onclick=()=>{if(b.dataset.tab==='hoy'||b.dataset.tab==='kpis')agPinta();irTab(b.dataset.tab);});
  g('home').addEventListener('click',e=>{
    const c=e.target.closest('.gcol');
    if(c){c.closest('figure').querySelector('.gtip').textContent=c.dataset.tip;return;}
    const b=e.target.closest('[data-ag]');if(!b)return;
    const{ag,iso,sp}=b.dataset;
    if(ag==='chk'){agMarca(iso,b.dataset.k,b.getAttribute('aria-pressed')==='true'?0:1);agPinta();}
    else if(ag==='video')agVideo(iso,sp);
    else if(ag==='vlista')agVideo('',sp,+b.dataset.i);
    else if(ag==='fijas')fijAbre(iso,sp||'');
    else if(ag==='resumen')agResumen(iso,sp);
    else if(ag==='examen')agArranca(agPool(iso),undefined,{f:iso,k:'ex'},agFase(iso)===2?'exam':'practice');
    else if(ag==='ligero')agArranca(adaptivePool(20),undefined,{f:iso,k:'rp'},'practice');
    else if(ag==='sim')agSimulacro(iso);
    else if(ag==='kpi'){agMarca(iso,'kpi',1);agPinta();irTab('kpis');}
    else if(ag==='practica')agPractica(sp);
    else if(ag==='mezcla')agMezcla(iso);
    else if(ag==='sem'){agSem+=+b.dataset.d;agAbierto='';agPinta();}
    else if(ag==='abre'){agAbierto=agAbierto===iso?'':iso;agPintaSemana();agSubtemas();}
    else if(ag==='atraso'){agSem=Math.round(agEntre(agLunes(isoLocal()),agLunes(iso))/7);agAbierto=iso;agPinta();irTab('semana');}
  });
  g('home').addEventListener('pointerover',e=>{const c=e.target.closest('.gcol');if(c)c.closest('figure').querySelector('.gtip').textContent=c.dataset.tip;});
  g('planFecha').min=isoMas(isoLocal(),7);
  g('planGen').onclick=()=>{
    const f=g('planFecha').value,p=agPlan();
    if(!f||f<isoMas(isoLocal(),7))return toast('\u{26A0}\u{FE0F}','Elige una fecha de examen al menos una semana adelante','Plan');
    agCrea(f,+g('planHoras').value,p.prov&&f===p.fecha);
    agSem=0;agPinta();toast('\u{1F4C5}','Plan listo: '+agEntre(isoLocal(),f)+' días hasta el examen','Plan');irTab('semana');
  };
  g('vidCierra').onclick=vidCierra;
  g('vidModal').onclick=e=>{if(e.target===e.currentTarget)vidCierra();};
  addEventListener('keydown',e=>{if(e.key==='Escape'){if(!g('vidModal').hidden)vidCierra();if(!g('fijModal').hidden)fijCierra();}});
  g('fijCierra').onclick=fijCierra;
  g('vlSel').onchange=vidLista;
  g('fijSel').onchange=()=>{fijSel=g('fijSel').value;fijPinta();};
  g('fijIr').onclick=()=>fijAbre('',g('fijSel').value);
  g('vidCarga').onclick=async()=>{if(await vidCargaTxt(g('vidPega').value))g('vidPega').value='';};
  g('vidQuita').onclick=()=>{if(confirm('¿Quitar los videos y Las Fijas de este equipo? Tu avance se conserva.')){STATS.vids={};delete STATS.fijd;FIJ=null;try{localStorage.removeItem(CLALS);}catch(e){}saveStats();agPinta();}};
  addEventListener('hashchange',vidDeHash);
  /* si la app queda abierta de un dia para otro, al volver muestra el dia nuevo */
  let visto=isoLocal();
  addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&isoLocal()!==visto){visto=isoLocal();agSem=0;agPinta();}});
  agAbierto=isoLocal();
  agPinta();irTab('hoy');vidDeHash();
  /* si ya abrio las clases en este equipo, recibe sola la lista nueva */
  let k='';try{k=localStorage.getItem(CLALS)||'';}catch(e){}
  if(k&&(STATS.vidv||0)<VID_VER)vidAbre(k).then(()=>agPinta()).catch(()=>{});
  if(k)setTimeout(()=>fijCarga().catch(()=>{}),1500);   /* quedan a mano sin conexion */
  /* deja a mano los resumenes de los proximos 7 dias, para leerlos sin red */
  setTimeout(()=>{
    const p=STATS.plan;if(!p)return;const ids=new Set();
    for(let i=0;i<7;i++)for(const sp of p.dias[isoMas(isoLocal(),i)]||[])if(AG_MOD[sp])ids.add(AG_MOD[sp]);
    ids.forEach(id=>vmLecturas(id).catch(()=>{}));
  },4000);
}
