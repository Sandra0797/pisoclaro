// POST /.netlify/functions/delete-piso
// Cuerpo: { pisoId }
// La última persona de un piso sale y el piso se borra entero: gastos, días fuera, pagos, recordatorios,
// actividad, compañeros anteriores y el código de invitación. No se puede recuperar.
// Seguridad: solo si quien llama es miembro y no queda nadie más (los miembros sin cuenta no cuentan).
const { admin, json, caller, body, handler } = require('../lib/admin');

exports.handler = handler(async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Usa POST' });
  const me = await caller(event);
  if (!me) return json(401, { error: 'Sin sesión', code: 'unauthenticated' });
  const b = body(event);
  const pisoId = String((b && b.pisoId) || '');
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(pisoId)) return json(400, { error: 'Datos no válidos' });

  const db = admin.firestore();
  const pRef = db.doc(`pisos/${pisoId}`);
  const p = await pRef.get();
  if (!p.exists) return json(404, { error: 'El piso no existe', code: 'not-found' });
  const miembros = p.get('miembros') || [];
  const sc = p.get('sinCuenta') || {};
  if (!miembros.includes(me.uid)) return json(403, { error: 'No eres miembro de ese piso', code: 'forbidden' });
  if (miembros.some((u) => u !== me.uid && !sc[u]))
    return json(409, { error: 'Aún quedan personas en el piso', code: 'not-last' });

  try {
    const code = p.get('code');
    await db.recursiveDelete(pRef);
    if (code) await db.doc(`codes/${code}`).delete().catch(() => {});
    await db.doc(`users/${me.uid}`).set({ pisoId: null, pisos: admin.firestore.FieldValue.arrayRemove(pisoId) }, { merge: true });
  } catch (e) {
    console.error(e);
    return json(500, { error: 'No se ha podido borrar el piso' });
  }
  return json(200, { ok: true });
});
