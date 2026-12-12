// «La carrera de caballos» — VERSIÓN DE PRUEBA (pedido de Cote, 12 dic, por Duet: «Arma el juego»).
// Lo que definió Cote:
//   1) Cada persona que escanea el QR recibe 1.000 «herraduras» (fichas del juego, no plata).
//   2) El animador sube a 5 jinetes al escenario; cada uno corre su caballo virtual tocando su celular lo más rápido que
//      pueda, y en la pantalla se ve cómo avanza cada caballo.
//   3) Carreras eliminatorias: en cada carrera sale el último (5 → 4 → 3 → final de 2). Sin reloj: gana el primero que
//      da la vuelta al hipódromo y llega a la meta (Cote, 12 dic: «no habría que tener tiempo. Debería ser el primero que
//      llega a la meta el que gana»; la pista mide lo que dura más o menos un minuto tocando, que le gustó).
//   4) Antes de cada carrera, tiempo de apuestas: cada persona apuesta las herraduras que quiera a un caballo.
//   5) El pozo de cada carrera: 10 % para el jinete ganador y el 90 % se reparte entre los que le apostaron al ganador,
//      en proporción a lo que puso cada uno (sistema de hipódromo).
//   6) Lo del jinete se transforma sí o sí en ventaja para la carrera siguiente: 1.000 herraduras = medio cuerpo.
//   7) Turbo del público: cuando un caballo va último, los que le apostaron pueden salvarlo tocando su celular; si juntan
//      los toques suficientes, el caballo recibe un turbo corto.
//   8) Al final gana el jinete campeón y también la persona del público con más herraduras.
//   9) «La barra» (Cote, 12 dic): todos los que apoyan a un caballo (los que le apostaron y, si no apostaron, los que lo
//      eligen para alentar) tocan su celular desde las mesas, y eso le da potencia a su jinete: hasta un 25 % extra.
//  10) Se mide en vivo cuántos toques por segundo hace cada jinete (Cote: «podemos ver quién está haciendo el más rápido
//      en el momento»).
// Lo que Cote no definió queda en la configuración del panel (`cfg`), con valores por defecto (ver CFG).
const crypto = require('crypto');

// Los 5 equipos (Cote, 12 dic: autos de Fórmula 1 en vez de caballos; «el número uno… el número cinco. Cada equipo tiene
// su color, el rojo, el celeste, el verde, el amarillo y el morado»). En el código siguen llamándose `horse`.
const HORSES = [
  { name: 'N°1', color: '#e5413a' },
  { name: 'N°2', color: '#3fb8ea' },
  { name: 'N°3', color: '#2fb35a' },
  { name: 'N°4', color: '#f2c12e' },
  { name: 'N°5', color: '#9b5de5' },
];
const START = 1000; // herraduras por persona (Cote)
const RIDERS = 5; // jinetes (Cote)
const COUNT_MS = Number(process.env.CARRERA_COUNT_MS) || 4000; // cuenta regresiva 3, 2, 1, ¡YA! (más corta solo en las pruebas)
const MAX_RATE = 14; // toques por segundo como máximo (más que eso no es un dedo)
const WIN_MS = 2000; // ventana para medir la velocidad y la barra
const AVG_MS = 5000; // Cote: los toques por segundo de cada tarjeta son «el promedio de los últimos cinco segundos»
// Lo no definido por Cote, configurable en el panel
const CFG = {
  apuestaSeg: 45, // tiempo de apuestas (0 = sin reloj: cierra el animador al largar)
  topeSeg: 0, // tope de seguridad de cada carrera en segundos (0 = sin tope: gana el primero que llega a la meta)
  metaToques: 400, // la carrera completa en toques: tocando unas 6 veces por segundo dura alrededor de un minuto
  vueltas: 3, // vueltas a la pista en esa distancia (más vueltas = los autos se ven más rápidos)
  cuerpoToques: 10, // un cuerpo de caballo = 10 toques (la vuelta mide 40 cuerpos)
  barraPct: 25, // Cote: «la barra» da hasta un 25 % de potencia extra
  barraToques: 4, // toques por segundo POR PERSONA del equipo para llegar al máximo (Cote: con 10 o con 100 personas el máximo es el mismo)
  cuerposPorMil: 0.5, // Cote: «mil herraduras equivale a medio cuerpo»
  topeCuerpos: 3, // la ventaja no pasa de 3 cuerpos (con 150 personas apostando todo serían 7 cuerpos: la carrera ya estaría decidida)
  jinetePct: 10, // Cote: 10 % para el jinete ganador
  devolucionPct: 0, // lo que recupera quien le apostó a un caballo que no ganó
  turboToques: 40, // toques del público (sumando a todos los que le apostaron) para el turbo
  turboCuerpos: 1.5, // lo que avanza el caballo con el turbo
  turboSeg: 3, // en cuánto tiempo lo avanza
  turbosPorCarrera: 1, // turbos por caballo en cada carrera
};
const LIM = { apuestaSeg: [0, 300], topeSeg: [0, 600], metaToques: [Number(process.env.CARRERA_MIN_META) || 60, 2000] /* más corta solo en las pruebas */, barraPct: [0, 100], barraToques: [1, 20], vueltas: [1, 10], cuerpoToques: [1, 50], cuerposPorMil: [0, 5], topeCuerpos: [0, 20], jinetePct: [0, 100], devolucionPct: [0, 100], turboToques: [5, 1000], turboCuerpos: [0, 10], turboSeg: [1, 10], turbosPorCarrera: [0, 5] };

module.exports = function carrera({ placeOf = () => '', roscoBusy = () => false, app, db, save, requireAdmin, fail, setStage, festejo = () => {}, findPlayer, playersOf = () => ({}), notify = () => {}, venue = () => 'frida' }) {
  const blank = (cfg) => ({ rev: 1, gen: Date.now(), phase: 'lobby', race: 0, races: 0, riders: [], vols: {}, wallets: {}, bets: {}, carry: 0, betsUntil: 0, run: null, results: [], champion: null, best: null, cfg: { ...CFG, ...(cfg || {}) } });
  const g = () => (db.carrera ||= blank());
  const changed = () => { const s = g(); s.rev = (s.rev || 0) + 1; save(); notify(); };
  const cfgOf = (s) => ({ ...CFG, ...(s.cfg || {}) });
  const alive = (s) => s.riders.filter((r) => !r.out);
  const wallet = (s, token, name) => (s.wallets[token] ||= { name, coins: START, played: false, won: 0 });
  const isRider = (s, token) => s.riders.some((r) => r.token === token && !r.out);
  const nf = (n) => Math.round(n).toLocaleString('es-CL');

  // ---------- La carrera ----------
  // Distancia de cada caballo, en toques: ventaja + toques del jinete + turbos del público (cada turbo avanza de a poco)
  // (con la potencia de la barra ya sumada a cada toque del jinete)
  const distOf = (s, r, now) => {
    const run = s.run; if (!run) return r.adv || 0;
    const c = cfgOf(s);
    const t = run.fin ? Math.min(now, run.fin) : now;
    const turbo = (run.turbo[r.horse] || []).reduce((a, at) => a + c.turboCuerpos * c.cuerpoToques * Math.max(0, Math.min(1, (t - at) / (c.turboSeg * 1000))), 0);
    return (run.adv[r.horse] || 0) + (run.dist[r.token] || 0) + turbo;
  };
  // Toques por segundo en la ventana de los últimos 2 s (lista de [hora, toques])
  // Toques por segundo de una lista de [hora, toques] en una ventana (al partir, desde la largada)
  const rateOf = (list, now, win = WIN_MS, start = 0) => {
    if (!list) return 0;
    while (list.length && now - list[0][0] > AVG_MS) list.shift();
    const span = Math.max(1000, Math.min(win, start ? now - start : win));
    return list.reduce((a, x) => a + (now - x[0] <= span ? x[1] : 0), 0) / (span / 1000);
  };
  // Los que forman el equipo de un auto (los que le apostaron y los que lo eligieron para alentar)
  const teamOf = (run, horse) => Object.values(run.sup).filter((h) => h === horse).length;
  // La barra: % de potencia extra según el promedio de toques POR PERSONA del equipo (Cote: «el 25 % se lo entrega al
  // 100 % de quienes conforman el equipo… si hay menos personas, es mucho más relevante el aporte de cada una»)
  const barraOf = (s, horse, now) => {
    const c = cfgOf(s); const run = s.run; if (!run || !c.barraPct) return 0;
    const n = Math.max(1, teamOf(run, horse));
    return Math.min(c.barraPct, (c.barraPct * rateOf(run.sw[horse], now)) / (c.barraToques * n));
  };
  // La velocidad de cada auto en toques por segundo (para que las pantallas lo muevan parejo entre una lectura y otra)
  const velOf = (s, r, now) => {
    const run = s.run; const c = cfgOf(s); if (!run || run.done || r.out || now < run.start) return 0;
    const turbo = (run.turbo[r.horse] || []).some((at) => now >= at && now - at < c.turboSeg * 1000) ? (c.turboCuerpos * c.cuerpoToques) / c.turboSeg : 0;
    return rateOf(run.rw[r.token], now) * (1 + barraOf(s, r.horse, now) / 100) + turbo;
  };
  const standings = (s, now) => alive(s).map((r) => ({ r, d: distOf(s, r, now) })).sort((a, b) => (b.d - a.d) || ((s.run.reach[a.r.horse] || 0) - (s.run.reach[b.r.horse] || 0)));
  // El último: solo si hay uno claramente atrás (al partir van todos juntos) y la carrera ya lleva 3 s
  const lastOf = (s, now) => {
    const run = s.run; if (!run || run.done || now < run.start + 3000) return null;
    const st = standings(s, now); if (st.length < 2) return null;
    const a = st[st.length - 1]; const b = st[st.length - 2];
    return b.d - a.d >= 1 ? a.r.horse : null;
  };
  const say = (s, text, now) => { s.run.say = { at: now, text }; };
  // El relato: quién toma la punta, quién viene desde atrás, los turbos y los últimos 10 segundos
  const relato = (s, now) => {
    const run = s.run; if (!run || run.done || now < run.start) return;
    const st = standings(s, now); if (!st.length) return;
    const lead = st[0].r.horse; const last = st.length > 1 && st[st.length - 1].d < st[st.length - 2].d - 1 ? st[st.length - 1].r.horse : null;
    if (last != null) run.lastAt[last] = now;
    const sinceSay = now - ((run.say || {}).at || 0);
    const meta = cfgOf(s).metaToques;
    const laps = Math.max(1, Math.round(cfgOf(s).vueltas || 1));
    if (!run.saidFinal && st[0].d >= (laps > 1 ? (meta * (laps - 1)) / laps : meta * 0.8)) { run.saidFinal = true; say(s, laps > 1 ? `¡Última vuelta! ${HORSES[lead].name} adelante` : `¡Recta final! ${HORSES[lead].name} adelante`, now); return; }
    for (const x of st) { // la barra al máximo
      const h = x.r.horse; const max = cfgOf(s).barraPct;
      if (max && !run.saidBarra[h] && barraOf(s, h, now) >= max * 0.95 && sinceSay > 3000 && now > run.start + 4000) { run.saidBarra[h] = true; say(s, `¡La barra de ${HORSES[h].name} está a todo! +${Math.round(max)} %`, now); return; }
    }
    if (lead !== run.lead && now > run.start + 2000 && st[0].d - (st[1] ? st[1].d : 0) >= 0.5 && sinceSay > 2500) {
      const back = run.lastAt[lead] && now - run.lastAt[lead] < 9000;
      run.lead = lead; say(s, back ? `¡${HORSES[lead].name} viene desde atrás y toma la punta!` : `¡${HORSES[lead].name} toma la punta!`, now); return;
    }
    if (lead !== run.lead && now > run.start + 2000) return;
    if (run.lead == null) run.lead = lead;
    const second = st[1] && st[1].r.horse;
    if (second != null && run.lastAt[second] && now - run.lastAt[second] < 6000 && run.saidBack !== second && sinceSay > 3000) { run.saidBack = second; say(s, `¡${HORSES[second].name} viene desde atrás!`, now); }
  };

  // Termina la carrera: orden de llegada, reparto del pozo, ventaja del ganador y el eliminado
  const finish = (s, at) => {
    const run = s.run; if (!run || run.done) return;
    const c = cfgOf(s); const end = at || Date.now();
    run.done = true; run.fin = end;
    const st = standings(s, end);
    const order = st.map((x) => ({ horse: x.r.horse, name: x.r.name, d: Math.round(Math.min(x.d, c.metaToques) * 10) / 10 }));
    const win = st[0].r; const final = st.length <= 2;
    const out = st.length > 1 ? st[st.length - 1].r : null;
    // El pozo: lo apostado en esta carrera más lo que quedó de la anterior
    const bets = Object.entries(s.bets);
    const pot = s.carry + bets.reduce((a, [, b]) => a + b.amt, 0);
    const jin = Math.floor((pot * c.jinetePct) / 100);
    const share = pot - jin;
    const winners = bets.filter(([, b]) => b.horse === win.horse);
    const wsum = winners.reduce((a, [, b]) => a + b.amt, 0);
    const paid = [];
    if (wsum > 0) {
      let left = share;
      for (const [t, b] of winners) { const amt = Math.floor((share * b.amt) / wsum); left -= amt; paid.push({ t, amt }); }
      if (paid.length) paid.sort((a, b) => b.amt - a.amt)[0].amt += left; // lo que sobra al redondear, al que más apostó
      for (const p of paid) { const w = s.wallets[p.t]; w.coins += p.amt; w.won = p.amt; }
      s.carry = 0;
    } else s.carry = final ? 0 : share; // nadie le apostó al ganador: el 90 % pasa a la carrera siguiente
    // Los que le apostaron a otro caballo: la devolución, si se configuró
    for (const [t, b] of bets) if (b.horse !== win.horse && c.devolucionPct) { const back = Math.floor((b.amt * c.devolucionPct) / 100); s.wallets[t].coins += back; s.wallets[t].won = back; }
    // Lo del jinete se transforma sí o sí en ventaja (Cote: «mil herraduras equivale a medio cuerpo»), con tope
    const cuerpos = Math.min(c.topeCuerpos, (jin / 1000) * c.cuerposPorMil);
    for (const r of s.riders) r.adv = 0; // la ventaja vale para una carrera
    if (!final) win.adv = cuerpos * c.cuerpoToques;
    win.wins = (win.wins || 0) + 1;
    if (out) out.out = true;
    const top = paid.slice().sort((a, b) => b.amt - a.amt).slice(0, 5).map((p) => ({ name: s.wallets[p.t].name, amt: p.amt }));
    s.results.push({ race: s.race, order, winner: win.horse, out: out ? out.horse : null, pot, jinete: jin, cuerpos: final ? 0 : Math.round(cuerpos * 10) / 10, nWin: winners.length, share: wsum > 0 ? share : 0, carry: s.carry, top, final });
    say(s, `¡${HORSES[win.horse].name} gana la carrera!`, end);
    s.bets = {};
    if (final) {
      s.phase = 'done';
      s.champion = { horse: win.horse, name: win.name };
      const best = Object.values(s.wallets).filter((w) => w.played).sort((a, b) => b.coins - a.coins)[0];
      s.best = best ? { name: best.name, coins: best.coins } : null;
      festejo('final');
    } else { s.phase = 'result'; festejo(); }
    changed();
  };

  // Mientras corre: el relato y el final a la hora exacta (sin avisar a los celulares con cada cambio de posición)
  let runTimer = null;
  const runLoop = () => {
    clearInterval(runTimer); runTimer = null;
    const s = g(); if (s.phase !== 'race' || !s.run || s.run.done) return;
    runTimer = setInterval(() => {
      const st = g(); const now = Date.now();
      if (st.phase !== 'race' || !st.run || st.run.done) { clearInterval(runTimer); runTimer = null; return; }
      if (checkEnd(st, now)) { clearInterval(runTimer); runTimer = null; return; }
      relato(st, now);
    }, 250);
    if (runTimer.unref) runTimer.unref();
  };
  setTimeout(runLoop, 1000); // si el servidor se reinició en medio de una carrera
  // ¿Terminó? Cuando el primero llega a la meta (o, si se configuró, al llegar al tope de segundos)
  const checkEnd = (s, now) => {
    const run = s.run; if (s.phase !== 'race' || !run || run.done || now < run.start) return false;
    const c = cfgOf(s); let hit = false;
    for (const x of standings(s, now)) if (x.d >= c.metaToques && !run.reach[x.r.horse]) { run.reach[x.r.horse] = now; hit = true; } // quién llegó primero (desempate)
    if (hit || (c.topeSeg && now >= run.start + c.topeSeg * 1000)) { finish(s, now); return true; }
    return false;
  };
  const tick = (s) => { checkEnd(s, Date.now()); };

  // ---------- Lo que ven las pantallas, el panel y los celulares ----------
  const horseOf = (s, r, now, host) => {
    const c = cfgOf(s);
    const pool = Object.values(s.bets).filter((b) => b.horse === r.horse);
    const run = s.run && s.phase === 'race' ? s.run : null;
    return {
      horse: r.horse, hname: HORSES[r.horse].name, color: HORSES[r.horse].color, name: r.name, place: placeOf(r.name), out: !!r.out, wins: r.wins || 0,
      adv: Math.round(((run ? run.adv[r.horse] : r.adv) || 0) / c.cuerpoToques * 10) / 10, // ventaja en cuerpos
      pool: pool.reduce((a, b) => a + b.amt, 0), nb: pool.length,
      d: Math.round(distOf(s, r, now) * 10) / 10,
      turbo: run ? (run.turbo[r.horse] || []).some((at) => now >= at && now - at < c.turboSeg * 1000) : false,
      tps: run && !r.out ? Math.round(rateOf(run.rw[r.token], now, AVG_MS, run.start) * 10) / 10 : 0, // toques por segundo del piloto: promedio de los últimos 5 s
      v: run ? Math.round(velOf(s, r, now) * 100) / 100 : 0, // velocidad (toques por segundo, con la barra y el turbo)
      barra: run && !r.out ? Math.round(barraOf(s, r.horse, now)) : 0, // % de potencia extra que le da su barra
      sup: run ? teamOf(run, r.horse) : 0, // cuántos forman su equipo
      turbos: run ? (run.turbo[r.horse] || []).length : 0,
      tp: run ? run.tpool[r.horse] || 0 : 0,
      token: host ? r.token : undefined,
    };
  };
  const pub = (token, host) => {
    const s = g(); tick(s);
    const now = Date.now(); const c = cfgOf(s);
    const run = s.run && s.phase === 'race' ? s.run : null;
    const horses = s.riders.map((r) => horseOf(s, r, now, host));
    const pot = s.carry + Object.values(s.bets).reduce((a, b) => a + b.amt, 0);
    const lead = horses.filter((h) => !h.out).reduce((m, h) => Math.max(m, h.d), 0);
    const players = Object.entries(s.wallets).filter(([, w]) => w.played).sort((a, b) => b[1].coins - a[1].coins);
    const w = token ? s.wallets[token] : null;
    const bet = token ? s.bets[token] : null;
    const rider = token ? s.riders.find((r) => r.token === token) : null;
    const last = s.results[s.results.length - 1] || null;
    return {
      test: true, rev: s.rev, gen: s.gen, venue: venue(), phase: s.phase, race: s.race, races: s.races || Math.max(1, s.riders.length - 1), now,
      start: START, cfg: host ? c : { topeSeg: c.topeSeg, cuerposPorMil: c.cuerposPorMil, jinetePct: c.jinetePct, turboToques: c.turboToques, turboCuerpos: c.turboCuerpos, cuerpoToques: c.cuerpoToques, turbosPorCarrera: c.turbosPorCarrera, barraPct: c.barraPct, barraToques: c.barraToques, vueltas: c.vueltas },
      horses, pot, carry: s.carry, betsUntil: s.phase === 'bets' ? s.betsUntil : 0, betsOpen: s.phase === 'bets' && (!s.betsUntil || now < s.betsUntil),
      bettors: Object.keys(s.bets).length,
      run: run ? { start: run.start, fin: run.fin || 0, tope: c.topeSeg ? run.start + c.topeSeg * 1000 : 0, lead: Math.round(Math.min(lead, c.metaToques) * 10) / 10, last: lastOf(s, now), say: run.say || null } : null,
      meta: c.metaToques,
      last: last ? { ...last, order: last.order.map((o) => ({ ...o, hname: HORSES[o.horse].name, color: HORSES[o.horse].color, place: placeOf(o.name) })) } : null,
      champion: s.champion ? { ...s.champion, hname: HORSES[s.champion.horse].name, color: HORSES[s.champion.horse].color, place: placeOf(s.champion.name) } : null,
      best: s.best ? { ...s.best, place: placeOf(s.best.name) } : null,
      top: players.slice(0, 10).map(([, x]) => ({ name: x.name, coins: x.coins })),
      vols: host ? Object.values(s.vols) : Object.keys(s.vols).length,
      me: token ? {
        coins: w ? w.coins : START, won: w ? w.won : 0, played: !!(w && w.played), bet: bet || null,
        rider: rider ? { horse: rider.horse, out: !!rider.out, taps: run ? run.taps[rider.token] || 0 : 0 } : null,
        sup: run && run.sup[token] != null ? run.sup[token] : null, // el caballo que alienta en esta carrera
        vol: !!s.vols[token], pos: w && w.played ? players.findIndex(([t]) => t === token) + 1 : 0, of: players.length,
      } : null,
    };
  };

  app.get('/api/carrera', (req, res) => { res.set('Cache-Control', 'no-store'); res.json(pub(String(req.query.token || ''), false)); });
  app.get('/api/carrera/host', requireAdmin, (_req, res) => res.json(pub('', true)));

  // Quiero ser jinete (desde el celular, antes de sortear a los jinetes)
  app.post('/api/carrera/vol', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || '');
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Entra primero a la sala');
    if (s.phase !== 'lobby') return fail(res, 409, 'Los pilotos ya están elegidos');
    if (b.on === false) delete s.vols[token]; else s.vols[token] = pl.name;
    s.rev = (s.rev || 0) + 1; save(); // el panel lo ve en su lectura; no se avisa a todos los celulares

    return res.json({ ok: true, vol: !!s.vols[token] });
  });

  // Apostar: las herraduras que quiera a un caballo que sigue en carrera; mientras están abiertas se puede cambiar
  app.post('/api/carrera/bet', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || '');
    const pl = findPlayer(String(b.sid || ''), token);
    if (!pl) return fail(res, 403, 'Entra primero a la sala');
    if (s.phase !== 'bets' || (s.betsUntil && Date.now() >= s.betsUntil)) return fail(res, 409, 'Las apuestas están cerradas');
    if (isRider(s, token)) return fail(res, 409, 'Eres piloto: tu celular es tu control para correr');
    const horse = Number(b.horse); const r = alive(s).find((x) => x.horse === horse);
    if (!r) return fail(res, 400, 'Ese auto ya no corre');
    const w = wallet(s, token, pl.name);
    const prev = s.bets[token]; const have = w.coins + (prev ? prev.amt : 0);
    const amt = Math.floor(Number(b.amt));
    if (!(amt >= 1)) return fail(res, 400, 'Elige cuántas herraduras apuestas');
    if (amt > have) return fail(res, 400, `Tienes ${nf(have)} herraduras`);
    w.coins = have - amt; w.played = true; w.won = 0;
    s.bets[token] = { horse, amt };
    s.rev = (s.rev || 0) + 1; save(); // sin avisar a todos los celulares con cada apuesta
    return res.json({ ok: true, coins: w.coins, bet: s.bets[token] });
  });
  // Quitar la apuesta mientras están abiertas
  app.post('/api/carrera/unbet', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || '');
    if (!findPlayer(String(b.sid || ''), token)) return fail(res, 403, 'Entra primero a la sala');
    if (s.phase !== 'bets' || (s.betsUntil && Date.now() >= s.betsUntil)) return fail(res, 409, 'Las apuestas están cerradas');
    const prev = s.bets[token]; if (prev) { s.wallets[token].coins += prev.amt; delete s.bets[token]; s.rev++; save(); }
    return res.json({ ok: true, coins: s.wallets[token] ? s.wallets[token].coins : START });
  });

  // Toques: el jinete corre su caballo; el público que lo apoya le da potencia (la barra) y, si va último, el turbo.
  // El celular manda la cuenta total de toques de esta carrera (`n`), cada cuarto de segundo, no un aviso por toque.
  // Quien no apostó elige a qué caballo alienta (`horse`).
  app.post('/api/carrera/tap', (req, res) => {
    const b = req.body || {}; const s = g(); const token = String(b.token || ''); const now = Date.now();
    if (!findPlayer(String(b.sid || ''), token)) return fail(res, 403, 'Entra primero a la sala');
    tick(s);
    const run = s.run;
    if (s.phase !== 'race' || !run || run.done) return res.json({ ok: false, phase: s.phase });
    if (now < run.start) return res.json({ ok: false, wait: run.start - now });
    const cap = Math.ceil(((now - run.start) / 1000) * MAX_RATE) + 3;
    const n = Math.max(0, Math.floor(Number(b.n) || 0));
    const rider = alive(s).find((r) => r.token === token);
    if (rider) {
      const prev = run.taps[token] || 0; run.taps[token] = Math.max(prev, Math.min(n, cap));
      const delta = run.taps[token] - prev;
      if (delta) {
        run.dist[token] = (run.dist[token] || 0) + delta * (1 + barraOf(s, rider.horse, now) / 100); // la barra empuja cada toque
        (run.rw[token] ||= []).push([now, delta]);
        checkEnd(s, now);
      }
      return res.json({ ok: true, taps: run.taps[token] });
    }
    // La barra: alientan los que le apostaron a ese caballo y, si no apostaron, el caballo que eligen
    const c = cfgOf(s); const bet = run.bets[token];
    let horse = bet ? bet.horse : run.sup[token];
    if (!bet && b.horse != null && alive(s).some((r) => r.horse === Number(b.horse))) horse = Number(b.horse);
    if (horse == null) return res.json({ ok: false, pick: true });
    if (run.sup[token] !== horse) { run.sup[token] = horse; run.ttaps[token] = Math.max(run.ttaps[token] || 0, Math.min(n, cap)); return res.json({ ok: true, horse }); } // cambió de caballo: cuenta desde aquí
    const prev = run.ttaps[token] || 0; run.ttaps[token] = Math.max(prev, Math.min(n, cap));
    const delta = run.ttaps[token] - prev;
    if (delta) (run.sw[horse] ||= []).push([now, delta]);
    const out = { ok: true, horse, barra: Math.round(barraOf(s, horse, now)) };
    // Turbo: si ese caballo va último, los mismos toques juntan para el turbo
    const lastH = lastOf(s, now); out.last = lastH;
    if (lastH !== horse || (run.turbo[horse] || []).length >= c.turbosPorCarrera) return res.json(out);
    run.tpool[horse] = (run.tpool[horse] || 0) + delta;
    if (run.tpool[horse] >= c.turboToques) {
      run.tpool[horse] = 0;
      (run.turbo[horse] ||= []).push(now);
      say(s, `¡Turbo para ${HORSES[horse].name}! El público lo empuja`, now);
    }
    return res.json({ ...out, tp: run.tpool[horse] || 0, need: c.turboToques });
  });

  // ---------- El panel del animador ----------
  const drawRiders = (s, keep) => {
    const sess = playersOf();
    const taken = new Set(keep.map((r) => r.token));
    const pool = (list) => { const a = list.filter((t) => !taken.has(t)); for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const vols = pool(Object.keys(s.vols).filter((t) => sess[t]));
    const rest = pool(Object.keys(sess).filter((t) => !s.vols[t]));
    return [...vols, ...rest].map((t) => ({ token: t, name: sess[t].name }));
  };
  app.post('/api/carrera/host', requireAdmin, (req, res) => {
    const b = req.body || {}; const action = String(b.action || ''); let s = g(); const now = Date.now();
    if (roscoBusy()) return fail(res, 409, 'El Rosko está en juego: este juego se juega cuando termine la partida');
    tick(s);
    if (action === 'new') { db.carrera = blank(s.cfg); s = db.carrera; clearInterval(runTimer); runTimer = null; } else if (action === 'cfg') {
      if (s.phase === 'race') return fail(res, 409, 'Espera que termine la carrera');
      const nc = { ...cfgOf(s) };
      for (const [k, [lo, hi]] of Object.entries(LIM)) if (b.cfg && b.cfg[k] != null && b.cfg[k] !== '') { const v = Number(String(b.cfg[k]).replace(',', '.')); if (Number.isFinite(v)) nc[k] = Math.max(lo, Math.min(hi, v)); }
      s.cfg = nc;
    } else if (action === 'riders') { // sortear los 5 jinetes: primero entre los que pidieron ser jinete, después entre todos
      if (s.phase !== 'lobby') return fail(res, 409, 'Los pilotos ya corrieron: empieza un juego nuevo');
      const got = drawRiders(s, []).slice(0, RIDERS);
      if (got.length < 2) return fail(res, 409, 'Se necesitan al menos 2 personas en la sala para correr');
      s.riders = got.map((p, i) => ({ ...p, horse: i, out: false, adv: 0, wins: 0 }));
    } else if (action === 'swap') { // cambiar a un jinete (no subió o no quiere) por otro sorteado
      if (s.phase !== 'lobby') return fail(res, 409, 'Ya no se pueden cambiar los pilotos');
      const i = Number(b.horse); const r = s.riders.find((x) => x.horse === i);
      if (!r) return fail(res, 400, 'Ese auto no tiene piloto');
      const other = drawRiders(s, s.riders)[0];
      if (!other) return fail(res, 409, 'No hay más personas en la sala para sortear');
      delete s.vols[r.token]; r.token = other.token; r.name = other.name;
    } else if (action === 'open') { // abrir las apuestas de la carrera siguiente
      if (s.phase !== 'lobby' && s.phase !== 'result') return fail(res, 409, s.phase === 'done' ? 'El juego ya terminó: empieza uno nuevo' : 'Las apuestas ya están abiertas');
      if (s.riders.length < 2) return fail(res, 409, 'Primero sortea a los pilotos');
      if (s.phase === 'lobby') s.races = s.riders.length - 1;
      s.race += 1; s.phase = 'bets'; s.bets = {}; s.run = null;
      for (const w of Object.values(s.wallets)) w.won = 0;
      const c = cfgOf(s); s.betsUntil = c.apuestaSeg ? now + c.apuestaSeg * 1000 : 0;
    } else if (action === 'go') { // largar: se cierran las apuestas, cuenta regresiva y a correr hasta la meta
      if (s.phase !== 'bets') return fail(res, 409, 'Primero abre las apuestas');
      const start = now + COUNT_MS;
      s.betsUntil = 0;
      s.run = { start, fin: 0, taps: {}, dist: {}, rw: {}, ttaps: {}, sup: {}, sw: {}, tpool: {}, turbo: {}, reach: {}, lastAt: {}, saidBarra: {}, lead: null, adv: Object.fromEntries(alive(s).map((r) => [r.horse, r.adv || 0])), bets: JSON.parse(JSON.stringify(s.bets)), say: { at: start, text: '¡Y largaron!' }, done: false };
      for (const t of Object.keys(s.bets)) s.run.sup[t] = s.bets[t].horse; // los que apostaron alientan a su caballo
      s.phase = 'race';
      runLoop();
    } else if (action === 'stop') { // terminar la carrera ahora, con el orden de este momento (si alguien dejó de tocar)
      if (s.phase !== 'race' || !s.run || s.run.done) return fail(res, 409, 'No hay una carrera corriendo');
      if (now < s.run.start) return fail(res, 409, 'Espera que larguen');
      finish(s, now);
    } else return fail(res, 400, 'Acción desconocida');
    if (db.stage !== 'carrera') setStage('carrera'); // cualquier paso del juego lo pone en pantalla
    changed();
    return res.json(pub('', true));
  });

  return { HORSES, CFG, lastNow: () => { const s = g(); return s.phase === 'race' ? lastOf(s, Date.now()) : null; } };
};
