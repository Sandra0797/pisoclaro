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
  // iPhone exige mostrar siempre una notificación por cada aviso recibido.
  // Android (Chrome) agrupa 2 o más avisos de la misma web bajo un resumen con su propio icono
  // (dos cuadrados), que la web no puede cambiar. Para que siempre se vea el icono de PisoClaro,
  // mantenemos UNA sola notificación (misma etiqueta) que acumula los avisos: el último arriba
  // y «+ N avisos más» debajo. Al tocarla se abre Inicio, donde están todos.
  e.waitUntil((async () => {
    let previos = [];
    try { previos = await self.registration.getNotifications(); } catch (_) {}
    let lista = [];
    for (const v of previos) {
      const dv = v.data || {};
      lista = lista.concat(dv.lista || [{ t: v.title, b: v.body }]);
      v.close();
    }
    lista = [{ t: title, b: body }].concat(lista).slice(0, 20);
    const mas = lista.length - 1;
    await self.registration.showNotification(title, {
      body: mas ? `${body}\n+ ${mas} ${mas === 1 ? 'aviso más' : 'avisos más'} de PisoClaro` : body,
      icon: '/icons/icon-192.png?v=3',
      // Android pinta este icono en la barra de estado solo con la silueta (blanco sobre transparente)
      badge: '/icons/badge-96.png',
      tag: 'pisoclaro',
      renotify: true,
      data: { url: mas ? '/' : url, lista },
    });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if (new URL(c.url).origin === self.location.origin && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
