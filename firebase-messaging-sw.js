// Avisos push de PisoClaro (Firebase Cloud Messaging).
// Lo carga sw.js (un único service worker para toda la app), así que la caché y los avisos conviven.
// Recibe los avisos aunque la app esté cerrada y, al tocar uno, abre (o enfoca) PisoClaro.
self.addEventListener('push', (e) => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (_) { p = { notification: { body: e.data && e.data.text() } }; }
  const n = p.notification || {}, d = p.data || {};
  const title = n.title || d.title || 'PisoClaro';
  const body = n.body || d.body || '';
  const url = d.url || (p.fcmOptions && p.fcmOptions.link) || n.click_action || '/';
  // iPhone exige mostrar siempre una notificación por cada aviso recibido
  e.waitUntil(self.registration.showNotification(title, {
    body,
    icon: '/icons/icon-192.png',
    // Android pinta este icono en la barra de estado solo con la silueta (blanco sobre transparente)
    badge: '/icons/badge-96.png',
    tag: d.tag || undefined,
    data: { url },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if (new URL(c.url).origin === self.location.origin && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
