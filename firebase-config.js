// Configuración de la app web de Firebase (proyecto pisoclaro-v1).
// Estos valores son públicos por diseño: la seguridad la dan las reglas de Firestore.
window.PISOCLARO_FIREBASE = {
  apiKey: "AIzaSyAVixk2Ah1tso2wgQ0EiftCz72gsY1NNHQ",
  authDomain: "pisoclaro-v1.firebaseapp.com",
  projectId: "pisoclaro-v1",
  storageBucket: "pisoclaro-v1.firebasestorage.app",
  messagingSenderId: "531312912321",
  appId: "1:531312912321:web:39ec60827d8f4a8e4cf140",
  measurementId: "G-DRX4PH59XM",
  // Clave pública VAPID (Cloud Messaging › Certificados push web): para los avisos en el móvil
  vapidKey: "BJTBn-PS83R6y_VmISLcWQQWKTaJLKELHleIHwCtiV-GXZclOtTEKvA8LBqLtZl-Tgc9WORhbZlrch7uINRDNS0"
};
// Para probar en local con los emuladores: abre la app con ?emuladores
if (/[?&]emuladores\b/.test(location.search)) window.PISOCLARO_EMULATORS = true;
