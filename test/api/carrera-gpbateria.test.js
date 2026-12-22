// Grand Prix, 20 dic (Cote por Duet): «No alcanza a cargar el público» (en la carrera 1 la potencia del público quedó en
// +0 % toda la carrera); «yo lo haría que los autos anduvieran al 70% de la velocidad y cuando le llega una batería, anda más
// rápido»; «pasamos a quién dio más baterías… el equipo que dio más batería 200 puntos, el segundo 100 puntos».
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const setup = async (srv, extra = {}) => {
  const { sid } = await srv.openRoom({ theme: 'kennedy', count: 30 });
  const ps = []; for (const n of ['ANA', 'BETO', 'CATA', 'DANI', 'ELI', 'FELI', 'GABI', 'HUGO', 'IRMA', 'JUAN', 'KIKE', 'LALO']) ps.push(await srv.join(sid, n, 'PRUEBA'));
  const conns = ps.map((p) => srv.sse(`/api/sessions/${sid}/events?token=${p.token}`)); await Promise.all(conns.map((c) => c.next()));
  const host = (action, x = {}) => srv.admin.post('/api/carrera/host', { action, ...x });
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', gpBatCarga: 2, gpBatSeg: 3, ...extra } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  const pil = st.horses.map((h) => h.token); const pub = ps.filter((p) => !pil.includes(p.token));
  return { sid, host, st, pil, pub, conns };
};
const go = async (host) => { await host('open'); const st = await host('go', { forzar: 1 }); await wait(Math.max(0, st.run.start - st.now) + 50); };
const teams = async (srv, sid, pub) => { const t = {}; for (const p of pub) { const r = await srv.ok('POST', '/api/carrera/tap', { sid, token: p.token, n: 0 }); (t[r.horse] ||= []).push(p); } return t; };

// (Quitada el 22 dic con el Grand Prix sin tap —Cote por Code 0: «el TAP es algo que deberíamos quitar»—: «Grand Prix, carrera 1: los toques del público cargan la batería de su piloto y con la batería llena anda al 100 % (sin batería, al 70 %)». La reemplazan las pruebas de test/api/carrera-gpsintap.test.js: fases, clasificación, turbo y desafíos.)
// (Quitada el 22 dic con el Grand Prix sin tap —Cote por Code 0: «el TAP es algo que deberíamos quitar»—: «Grand Prix: batería llena → 100 % de inmediato y solo → dura 2 s → vuelve al 70 % (Cote, 20 dic: «yo pedí que fuera inmediato y durara 2 segundos»)». La reemplazan las pruebas de test/api/carrera-gpsintap.test.js: fases, clasificación, turbo y desafíos.)
// (Quitada el 22 dic con el Grand Prix sin tap —Cote por Code 0: «el TAP es algo que deberíamos quitar»—: «Grand Prix: si la cuenta de toques de una persona vuelve a cero (se reinició su celular o la sala simulada), sus toques siguen contando». La reemplazan las pruebas de test/api/carrera-gpsintap.test.js: fases, clasificación, turbo y desafíos.)
// (Quitada el 22 dic con el Grand Prix sin tap —Cote por Code 0: «el TAP es algo que deberíamos quitar»—: «Grand Prix: ranking de baterías al final de la carrera (1.º +200, 2.º +100, sumados al marcador) y el podio queda fijo hasta el paso del animador». La reemplazan las pruebas de test/api/carrera-gpsintap.test.js: fases, clasificación, turbo y desafíos.)
