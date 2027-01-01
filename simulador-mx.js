// Sala simulada para los juegos de la sala mexicana (Cote, 31 dic). simulador.js no se toca (es el mismo archivo del motor
// de /gps, con su resumen fijo); este módulo aparte hace jugar a las mismas personas virtuales (db.sim.bots):
//   - Festival del Despecho: algunas se inscriben escribiendo una canción de despecho (de los ejemplos de
//     public/despecho-canciones.js). Las notas del 1 al 10 y la final las sigue votando simulador.js.
//   - La Hora de la Verdad: algunas se inscriben y, al final, todas votan por la persona del escenario a la que más le creen
//     (Cote, 1 ene; antes «Le creo» o «No le creo» por cada una).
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
  let faith = { key: '', w: [] }; // a quién le cree más la sala (pesos por persona, una vez por votación)

  const tick = () => {
    const m = db.sim;
    if (!m || !db.sessions[m.sid]) { if (done.size) { done.clear(); for (const t of timers) clearTimeout(t); timers.clear(); } return; }
    const sid = m.sid; const bots = m.bots || []; const stage = db.stage || 'bingo';
    // Festival del Despecho: inscripción con una canción de la lista
    const v = db.vote;
    if (stage === 'voto' && v && v.variante === 'despecho' && v.phase === 'voting' && v.signup) {
      for (const [k, b] of bots.entries()) { // siempre al menos 2 (mínimo de 2 participantes; Cote, 2 ene)
        if (!once(`desp:${v.gen}:${b.token}`) || !(k < 2 || chance(0.08))) continue;
        later(delay(b, 3, 30), () => post('/api/vote/join', { sid, token: b.token, ...ejemplo() }));
      }
    }
    // La Hora de la Verdad
    const vd = db.verdad;
    if (stage === 'verdad' && vd) {
      if (vd.signup && Date.now() < vd.signupUntil) {
        // al menos 3 se inscriben (suben 3: «Si son tres personas, y son tres preguntas»; Cote, 1 ene) y más o menos 1 de cada 16
        bots.forEach((b, k) => {
          if (!once(`vdjoin:${vd.gen}:${b.token}`) || !(k < 3 || chance(0.06))) return;
          later(delay(b, 3, 30), () => post('/api/verdad/join', { sid, token: b.token }));
        });
      }
      // La votación del final (Cote, 1 ene): cada una vota por la persona del escenario a la que más le cree
      const vt = vd.vote;
      if (vt && vt.open && (vt.among || []).length) {
        const key = `${vd.gen}:${vt.round || 1}`;
        if (faith.key !== key) faith = { key, w: vt.among.map(() => rnd(0.5, 1.5)) }; // a quién le cree más la sala (una vez por votación)
        const enEsc = new Set((vd.players || []).map((p) => p.by)); // las personas del escenario no votan
        const pick = () => { let r = Math.random() * faith.w.reduce((a, x) => a + x, 0); for (let k = 0; k < faith.w.length; k++) { r -= faith.w[k]; if (r <= 0) return vt.among[k]; } return vt.among[vt.among.length - 1]; };
        for (const b of bots) {
          if (enEsc.has(b.token) || !chance(b.active || 0.9) || !once(`vdvoto:${key}:${b.token}`)) continue;
          later(delay(b, 1, 10), () => post('/api/verdad/vote', { sid, token: b.token, value: pick() }));
        }
      }
    }
  };
  setInterval(() => { try { tick(); } catch (err) { console.error('Sala simulada (sala mexicana):', err.message); } }, 1000).unref();
};
