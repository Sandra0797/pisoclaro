// POST /.netlify/functions/claim-member
// Cuerpo: { code, memberId }
// Un invitado que entra con el código del piso se queda con un «miembro sin cuenta» que había añadido
// quien administra. Devuelve un token para iniciar sesión como ese miembro: así hereda todos sus gastos,
// pagos, días fuera y saldo sin copiar ni duplicar nada.
const { admin, json, caller, body, handler } = require('../lib/admin');

exports.handler = handler(async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Usa POST' });
  const me = await caller(event);
  if (!me) return json(401, { error: 'Sin sesión', code: 'unauthenticated' });
  const b = body(event);
  const code = String((b && b.code) || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const memberId = String((b && b.memberId) || '');
  if (code.length !== 6 || !/^sc[A-Za-z0-9]{10,60}$/.test(memberId)) return json(400, { error: 'Datos no válidos' });

  const db = admin.firestore();
  const FV = admin.firestore.FieldValue;
  try {
    await db.runTransaction(async (tx) => {
      const cRef = db.doc(`codes/${code}`);
      const c = await tx.get(cRef);
      if (!c.exists) throw Object.assign(new Error('Código no válido'), { status: 404, code: 'no-code' });
      const pRef = db.doc(`pisos/${c.get('pisoId')}`);
      const p = await tx.get(pRef);
      const sc = (p.exists && p.get('sinCuenta')) || {};
      if (!sc[memberId] || !(p.get('miembros') || []).includes(memberId))
        throw Object.assign(new Error('Ese perfil ya no está libre'), { status: 409, code: 'claimed' });
      const uRef = db.doc(`users/${memberId}`);
      const u = await tx.get(uRef);
      if (u.exists) throw Object.assign(new Error('Ese perfil ya no está libre'), { status: 409, code: 'claimed' });
      const info = (p.get('info') || {})[memberId] || {};
      tx.update(pRef, { [`sinCuenta.${memberId}`]: FV.delete(), [`info.${memberId}.inv`]: true });
      tx.update(cRef, { [`sc.${memberId}`]: FV.delete() });
      tx.set(uRef, {
        nombre: info.nombre || sc[memberId],
        apellidos: info.apellidos || '',
        email: '',
        tel: '',
        foto: '',
        pisoId: pRef.id,
        pisos: [pRef.id],
        ocultas: [],
        isGuest: true,
        createdAt: FV.serverTimestamp(),
      });
    });
  } catch (e) {
    if (e.status) return json(e.status, { error: e.message, code: e.code });
    console.error(e);
    return json(500, { error: 'No se ha podido completar' });
  }
  const token = await admin.auth().createCustomToken(memberId, { guest: true });
  // La sesión anónima temporal ya no hace falta
  if (me.firebase && me.firebase.sign_in_provider === 'anonymous' && me.uid !== memberId) {
    await db.doc(`users/${me.uid}`).delete().catch(() => {});
    await admin.auth().deleteUser(me.uid).catch(() => {});
  }
  return json(200, { token });
});
