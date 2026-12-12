// =====================================================
// sw.js — Service worker: guarda la app en el celular
// para que abra rápido y funcione SIN internet.
// Si cambias algún archivo, sube la VERSION para que se actualice.
// =====================================================
const VERSION = 'mi-rutina-v2';
const ARCHIVOS = [
  './', './index.html', './manifest.json', './css/estilos.css',
  './js/app.js', './js/db.js', './js/auth.js', './js/alertas.js', './js/mascota.js', './js/graficas.js', './js/temporizador.js', './js/resumen.js',
  './js/vistas/login.js', './js/vistas/inicio.js', './js/vistas/dinero.js', './js/vistas/gym.js', './js/vistas/salud.js',
  './js/vistas/habitos.js', './js/vistas/stats.js', './js/vistas/ajustes.js',
  './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero busca en internet (para tener lo último); si no hay señal, usa la copia guardada
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(r => {
        const copia = r.clone();
        caches.open(VERSION).then(c => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// Al tocar la notificación, abre la app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(ventanas =>
    ventanas.length ? ventanas[0].focus() : self.clients.openWindow('./index.html')
  ));
});
