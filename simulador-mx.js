// Sala simulada para los juegos de la sala mexicana (Cote, 31 dic). simulador.js no se toca (es el mismo archivo del motor
// de /gps, con su resumen fijo); este módulo aparte hace jugar a las mismas personas virtuales (db.sim.bots):
//   - Festival del Despecho: algunas se inscriben escribiendo una canción de despecho (de los ejemplos de
//     public/despecho-canciones.js). Las notas del 1 al 10 y la final las sigue votando simulador.js.
//   - La Hora de la Verdad: algunas se inscriben y todas votan «Le creo» o «No le creo».
// La Corona de Frida no necesita nada aparte: la Trivia del Rosko la contesta simulador.js como en El Rosko.
module.exports = function simuladorMx({ db, port, listaLargo = 30 }) {
  const EJ = require('./public/despecho-canciones.js').LISTA;
  const ejemplo = () => { const c = EJ[Math.floor(Math.random() * EJ.length)]; return { song: c.cancion, artist: c.artista }; };
  const base = `http://127.0.0.1:${port}`;
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chance = (p) => Math.random() < p;
  const done = new Set();
  const once = (k) => (done.has(k) ? false : (done.add(k), true));
  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const delay = (b, lo, hi) => rnd(lo, hi) * 1000 * (b.speed || 1);
  let faith = { key: '', p: 0.5 }; // cuánto le cree la sala a la persona del escenario (una vez por votación)

  const tick = () => {
    const m = db.sim;
    if (!m || !db.sessions[m.sid]) { if (done.size) { done.clear(); for (const t of timers) clearTimeout(t); timers.clear(); } return; }
    const sid = m.sid; const bots = m.bots || []; const stage = db.stage || 'bingo';
    // Festival del Despecho: inscripción con una canción de la lista
    const v = db.vote;
    if (stage === 'voto' && v && v.variante === 'despecho' && v.phase === 'voting' && v.signup) {
      for (const b of bots) {
        if (!once(`desp:${v.gen}:${b.token}`) || !chance(0.08)) continue;
        later(delay(b, 3, 30), () => post('/api/vote/join', { sid, token: b.token, ...ejemplo() }));
      }
    }
    // La Hora de la Verdad
    const vd = db.verdad;
    if (stage === 'verdad' && vd) {
      if (vd.signup && Date.now() < vd.signupUntil) {
        for (const b of bots) {
          if (!once(`vdjoin:${vd.gen}:${b.token}`) || !chance(0.06)) continue;
          later(delay(b, 3, 30), () => post('/api/verdad/join', { sid, token: b.token }));
        }
      }
      const c = vd.cur;
      if (c && c.open) {
        const key = `${vd.gen}:${c.id}:${c.round || 0}`;
        if (faith.key !== key) faith = { key, p: rnd(0.35, 0.75) };
        const who = (vd.players || []).find((p) => p.id === c.id);
        for (const b of bots) {
          if (!who || who.by === b.token || !chance(b.active || 0.9) || !once(`vdvoto:${key}:${b.token}`)) continue;
          later(delay(b, 1, 10), () => post('/api/verdad/vote', { sid, token: b.token, value: chance(faith.p) ? 'si' : 'no' }));
        }
      }
    }
  };
  setInterval(() => { try { tick(); } catch (err) { console.error('Sala simulada (sala mexicana):', err.message); } }, 1000).unref();
};
