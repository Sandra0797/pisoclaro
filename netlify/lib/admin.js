// Firebase Admin para las Netlify Functions de PisoClaro.
// Credenciales: variables de entorno de Netlify FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL y FIREBASE_PRIVATE_KEY.
const admin = require('firebase-admin');

if (!admin.apps.length) {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  // En las pruebas locales con emuladores no hace falta clave
  if (process.env.FIRESTORE_EMULATOR_HOST) admin.initializeApp({ projectId: projectId || 'pisoclaro-v1' });
  else
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        // Netlify guarda los saltos de línea como «\n» literales: los convertimos en saltos reales
        privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').replace(/^"|"$/g, ''),
      }),
    });
}

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
});

// Comprueba la sesión de Firebase de quien llama (cabecera Authorization: Bearer <idToken>)
async function caller(event) {
  const h = event.headers || {};
  const m = /^Bearer (.+)$/.exec(h.authorization || h.Authorization || '');
  if (!m) return null;
  try {
    return await admin.auth().verifyIdToken(m[1]);
  } catch (_) {
    return null;
  }
}

function body(event) {
  try {
    return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString() : event.body || '{}');
  } catch (_) {
    return null;
  }
}

module.exports = { admin, json, caller, body };
