// Luces por local (orden de Cote por Code 0, 9 dic: «el sistema de luces de Kennedy se replica en Frida»). Cada local con
// luces tiene su propio computador de luces (Dell/notebook de Code 4), su túnel y su clave, que van SOLO en Render, nunca en
// este repositorio: Mercado Kennedy usa las de siempre (LUCES_URL y LUCES_CLAVE) y Frida, LUCES_URL_FRIDA y LUCES_CLAVE_FRIDA.
// Un local sin sus dos variables no tiene luces (no se le manda nada ni aparece su pestaña «Luces»).
const crypto = require('crypto');

const LOCALES = ['kennedy', 'frida'];
const NOMBRE = { kennedy: 'Kennedy', frida: 'Frida' };

// { url, key } del local, o null si en Render no están sus dos variables
function cfg(local) {
  if (!LOCALES.includes(local)) return null;
  const suf = local === 'kennedy' ? '' : `_${local.toUpperCase()}`;
  const url = String(process.env[`LUCES_URL${suf}`] || '').replace(/\/$/, '');
  const key = clave(local);
  return url && key ? { url, key } : null;
}
// Solo la clave (el latido y el registro del Dell llegan con la clave aunque falte la dirección)
const claveEnv = (local) => String(process.env[local === 'kennedy' ? 'LUCES_CLAVE' : `LUCES_CLAVE_${local.toUpperCase()}`] || '');
// Cada local con su propia clave: si la de otro local es igual a la de Kennedy, ese local queda sin luces (si no, su latido y
// su registro caerían en los de Kennedy). Lo dice el aviso del panel y el registro de Render.
const repetida = (local) => local !== 'kennedy' && !!claveEnv(local) && claveEnv(local) === claveEnv('kennedy');
const clave = (local) => (LOCALES.includes(local) && !repetida(local) ? claveEnv(local) : '');
const igual = (a, b) => !!a && !!b && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
// Qué local es el dueño de la clave que llega en «Authorization: Bearer …» (o '' si no es de ninguno). Si el Dell dice su
// local (campo «local» del cuerpo), la clave tiene que ser la de ese local; si no lo dice, vale el local de la clave.
function deClave(req) {
  const got = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const dice = req.body && typeof req.body === 'object' && req.body.local !== undefined ? String(req.body.local) : null;
  if (dice !== null) return LOCALES.includes(dice) && igual(got, clave(dice)) ? dice : '';
  return LOCALES.find((v) => igual(got, clave(v))) || '';
}
// El local que se pide en ?local= (sin él, Kennedy, como siempre)
const pedido = (req) => { const v = String((req.query || {}).local || 'kennedy'); return LOCALES.includes(v) ? v : ''; };
// Locales con las luces puestas en Render (sin direcciones ni claves)
const activos = () => LOCALES.filter((v) => cfg(v));

for (const v of LOCALES) if (repetida(v)) console.log(`Luces: LUCES_CLAVE_${v.toUpperCase()} es igual a LUCES_CLAVE; ${NOMBRE[v]} queda sin luces hasta que tenga su propia clave`);

module.exports = { LOCALES, NOMBRE, cfg, clave, deClave, pedido, activos, repetida };
