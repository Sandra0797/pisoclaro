// Service worker de PisoClaro: guarda la app para abrirla al instante y sin conexión,
// y recibe los avisos push (firebase-messaging-sw.js).
// Los datos (Firestore) no pasan por aquí: los gestiona el SDK de Firebase.
importScripts('/firebase-messaging-sw.js');
const CACHE = 'pisoclaro-v29';
const SHELL = ['/', '/index.html', '/app.js', '/firebase-config.js', '/firebase-messaging-sw.js', '/manifest.json', '/icons/icon-192.png?v=3', '/icons/icon-512.png?v=3', '/icons/apple-touch-icon.png?v=3', '/icons/badge-96.png', '/favicon.ico?v=3', '/icons/favicon-32.png?v=3', '/icons/icon.svg?v=3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Primero la red (para recibir siempre la última versión); si no hay conexión, la copia guardada
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/__/') || u.pathname.startsWith('/.netlify/')) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('/index.html'))));
});
