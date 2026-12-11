// POST /.netlify/functions/send-notification
// Cuerpo: { targetUserIds: [uid], title, message, url }
// Envía una notificación push real (Android e iOS) a los móviles de esas personas con Firebase Cloud Messaging.
// Seguridad: solo puede enviarla alguien con sesión iniciada, y solo a personas de su mismo piso.
const { admin, json, caller, body, handler } = require('../lib/admin');

const MALOS = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

exports.handler = handler(async (event) => {
  // Abrir esta dirección en el navegador sirve para comprobar que la función y las credenciales funcionan
  if (event.httpMethod === 'GET') {
    const pid = process.env.FIREBASE_PROJECT_ID || '';
    const mail = process.env.FIREBASE_CLIENT_EMAIL || '';
    const key = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').replace(/^"|"$/g, '');
    const r = {
      proyecto: pid,
      correoDelProyecto: mail.endsWith('@' + pid + '.iam.gserviceaccount.com'),
      claveConFormato: key.includes('-----BEGIN PRIVATE KEY-----') && key.includes('-----END PRIVATE KEY-----'),
    };
    // 1) ¿Google acepta la clave? 2) ¿Firestore acepta la sesión?
    try {
      await admin.app().options.credential.getAccessToken();
      r.claveAceptada = true;
    } catch (e) {
      r.claveAceptada = false;
      r.errorClave = String((e && e.message) || e).slice(0, 300);
    }
    try {
      await admin.firestore().doc('pisos/_prueba').get();
      r.firestore = true;
    } catch (e) {
      r.firestore = false;
      r.errorFirestore = String((e && e.message) || e).slice(0, 300);
    }
    r.ok = r.claveAceptada && r.firestore;
    r.mensaje = r.ok
      ? 'La función de avisos funciona y conecta con Firebase.'
      : 'Las credenciales de Firebase en Netlify no son válidas: genera una clave nueva y cámbiala en Netlify.';
    return json(r.ok ? 200 : 500, r);
  }
  if (event.httpMethod !== 'POST') return json(405, { error: 'Usa POST' });
  const me = await caller(event);
  if (!me) return json(401, { error: 'Sin sesión', code: 'unauthenticated' });
  const b = body(event);
  if (!b) return json(400, { error: 'Cuerpo no válido' });
  const ids = Array.isArray(b.targetUserIds) ? [...new Set(b.targetUserIds.filter((x) => typeof x === 'string' && x && x.length <= 128))].slice(0, 30) : [];
  const title = String(b.title || 'PisoClaro').slice(0, 80);
  const message = String(b.message || '').slice(0, 300);
  const path = typeof b.url === 'string' && b.url.startsWith('/') && !b.url.startsWith('//') ? b.url : '/';
  if (!ids.length || !message) return json(400, { error: 'Faltan destinatarios o mensaje' });

  const db = admin.firestore();
  // Quien envía tiene que estar en un piso, y los destinatarios en ese mismo piso (o haber salido de él)
  const yo = await db.doc(`users/${me.uid}`).get();
  const pisoId = yo.exists ? yo.get('pisoId') : null;
  if (!pisoId) return json(403, { error: 'No estás en ningún piso', code: 'forbidden' });
  const piso = await db.doc(`pisos/${pisoId}`).get();
  const miembros = (piso.exists && piso.get('miembros')) || [];
  if (!miembros.includes(me.uid)) return json(403, { error: 'No eres miembro de ese piso', code: 'forbidden' });
  const permitidos = new Set([...miembros, ...((piso.get('salidos')) || [])]);
  const destino = ids.filter((u) => u !== me.uid && permitidos.has(u));
  if (!destino.length) return json(200, { sent: 0, failed: 0 });

  // Tokens de cada móvil (users/{uid}.fcmTokens)
  const snaps = await db.getAll(...destino.map((u) => db.doc(`users/${u}`)));
  const porToken = new Map();
  snaps.forEach((s) => {
    if (!s.exists) return;
    (s.get('fcmTokens') || []).forEach((t) => typeof t === 'string' && t && porToken.set(t, s.id));
  });
  const tokens = [...porToken.keys()];
  if (!tokens.length) return json(200, { sent: 0, failed: 0, tokens: 0 });

  const base = process.env.URL || `https://${(event.headers || {}).host || ''}`;
  const link = new URL(path, base).href;
  let sent = 0,
    failed = 0;
  const limpiar = new Map();
  for (let i = 0; i < tokens.length; i += 500) {
    const lote = tokens.slice(i, i + 500);
    const r = await admin.messaging().sendEachForMulticast({
      tokens: lote,
      notification: { title, body: message },
      data: { title, body: message, url: path },
      webpush: {
        headers: { Urgency: 'high', TTL: String(60 * 60 * 24 * 3) },
        notification: { icon: '/icons/icon-192.png?v=3', badge: '/icons/badge-96.png' },
        fcmOptions: { link },
      },
    });
    sent += r.successCount;
    failed += r.failureCount;
    r.responses.forEach((x, j) => {
      if (!x.success && x.error && MALOS.has(x.error.code)) {
        const uid = porToken.get(lote[j]);
        limpiar.set(uid, [...(limpiar.get(uid) || []), lote[j]]);
      }
    });
  }
  // Quita los tokens caducados (la app se desinstaló o se quitó el permiso)
  await Promise.all(
    [...limpiar].map(([uid, ts]) =>
      db.doc(`users/${uid}`).update({ fcmTokens: admin.firestore.FieldValue.arrayRemove(...ts) }).catch(() => {}),
    ),
  );
  return json(200, { sent, failed });
});
