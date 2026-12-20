/* Service worker de Residentado Médico.
   Dos trabajos: (1) que la app abra sin conexión, cacheando el cascarón, y
   (2) recordar la meta diaria con una notificación cuando el sistema
   despierta al worker (periodic background sync, en Android/Chrome).

   El estado que necesita (meta de hoy, hora elegida, si ya se avisó) se lee
   de IndexedDB porque un service worker no puede tocar localStorage: la
   página lo copia ahí cada vez que cambia. */
'use strict';

const CACHE = 'residentado-v4';
const CASCARON = [
  './',
  './index.html',
  './manifest.webmanifest',
  './lecturas/indice.json',
  './simulacros/indice.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-512-maskable.png',
  './assets/apple-touch-icon.png'
];

/* index.html carga css/ y js/ con ?v=<huella> (tools/version.py). Esos archivos no
   cambian nunca bajo la misma URL: se guardan una vez y se borran las versiones viejas. */
const RECURSO = /(?:css|js)\/[\w.-]+\.(?:css|js)\?v=\w+/g;
function precarga(html) {
  const actuales = (html.match(RECURSO) || []).map(r => new URL(r, self.registration.scope).href);
  return caches.open(CACHE).then(c =>
    Promise.all(actuales.map(u => c.match(u).then(hit => hit || c.add(u))))
      .then(() => c.keys())
      .then(ks => Promise.all(ks
        .filter(k => /\/(css|js)\/[^/]+\?v=/.test(k.url) && !actuales.includes(k.url))
        .map(k => c.delete(k))))
  ).catch(() => {});
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(CASCARON)).catch(() => {})
      .then(() => fetch('./index.html').then(r => r.text()).then(precarga).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* La pagina va por red primero para que las actualizaciones lleguen apenas
   se publican, y cae al cache sin conexión. Lo demás (iconos, manifiesto)
   va por cache primero: no cambia casi nunca. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* Los modulos de lecturas tambien van por red primero (para recibir
     modulos nuevos), con su propia clave de cache como respaldo offline. */
  if (url.pathname.includes('/lecturas/') || url.pathname.includes('/simulacros/')) {
    e.respondWith(
      fetch(req).then(res => {
        const copia = res.clone();
        caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    e.respondWith(
      fetch(req).then(res => {
        const copia = res.clone();
        const texto = res.clone();
        caches.open(CACHE).then(c => c.put('./index.html', copia)).catch(() => {});
        texto.text().then(precarga);
        return res;
      }).catch(() =>
        caches.match('./index.html').then(r => r || caches.match('./'))
      )
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copia = res.clone();
      caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
      return res;
    }))
  );
});

/* ---- IndexedDB minima (clave → valor) compartida con la página ---- */
function kvAbre() {
  return new Promise((ok, mal) => {
    const pet = indexedDB.open('rm_push', 1);
    pet.onupgradeneeded = () => pet.result.createObjectStore('kv');
    pet.onsuccess = () => ok(pet.result);
    pet.onerror = () => mal(pet.error);
  });
}
function kvLee(clave) {
  return kvAbre().then(db => new Promise((ok, mal) => {
    const pet = db.transaction('kv').objectStore('kv').get(clave);
    pet.onsuccess = () => { ok(pet.result); db.close(); };
    pet.onerror = () => { mal(pet.error); db.close(); };
  }));
}
function kvPon(clave, valor) {
  return kvAbre().then(db => new Promise((ok, mal) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(valor, clave);
    tx.oncomplete = () => { ok(); db.close(); };
    tx.onerror = () => { mal(tx.error); db.close(); };
  }));
}

function isoLocal(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/* Revisa si toca recordar la meta de hoy. Corre cuando el sistema despierta
   al worker; es tolerante a que el estado no exista todavía. */
function revisaRecordatorio() {
  return kvLee('estado').then(est => {
    if (!est || !est.activo) return;
    const hoy = isoLocal();
    if (est.notificado === hoy) return;                 /* ya se avisó hoy */
    if (est.dia === hoy && est.hechas >= est.meta) return; /* meta cumplida */
    if (new Date().getHours() < (est.hora == null ? 19 : est.hora)) return;
    const faltan = est.dia === hoy ? Math.max(0, est.meta - est.hechas) : est.meta;
    const cuerpo = (est.racha > 0
      ? 'Tu racha va en ' + est.racha + (est.racha === 1 ? ' día' : ' días') + ' y hoy aún no está asegurada. '
      : '') + 'Te faltan ' + faltan + ' preguntas para la meta de hoy.';
    return self.registration.showNotification('\u{1F525} No pierdas tu racha', {
      body: cuerpo,
      icon: './assets/icon-192.png',
      badge: './assets/icon-192.png',
      tag: 'meta-diaria',
      data: { url: './index.html' }
    }).then(() => kvPon('estado', Object.assign({}, est, { notificado: hoy })));
  }).catch(() => {});
}

self.addEventListener('periodicsync', e => {
  if (e.tag === 'recordatorio') e.waitUntil(revisaRecordatorio());
});
/* Tambien al recibir un mensaje de la página (sirve de prueba manual). */
self.addEventListener('message', e => {
  if (e.data && e.data.tipo === 'revisa') e.waitUntil && e.waitUntil(revisaRecordatorio());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
      for (const c of lista) { if ('focus' in c) return c.focus(); }
      return self.clients.openWindow('./index.html');
    })
  );
});
