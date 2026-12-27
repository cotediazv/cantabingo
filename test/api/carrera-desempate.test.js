// Las 500 Millas, el desempate del público (Cote, 27 dic): «si hay empate, hay una carrera final donde participan los que
// quedaron primero»; «desempatan haciendo una carrera con un monito. Al igual que compiten en el escenario»; «Un sorteo elige
// a los cinco que corren»; «En el escenario… una práctica, una clasificación y una carrera»; y el préstamo del celular: «yo a
// través de mi celular escaneo el QR y le presto mi teléfono».
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ env: { CARRERA_COUNT_MS: '150', CARRERA_MIN_META: '10', CARRERA_TRIVIA_MS: '300' } }); });
after(async () => { await srv.stop(); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const host = (action, extra = {}) => srv.admin.post('/api/carrera/host', { action, ...extra });
const OPEN = { sid: '', conns: [] };
const closeAll = async () => { for (const c of OPEN.conns) await c.close(); OPEN.conns = []; if (OPEN.sid) await srv.admin.post(`/api/sessions/${OPEN.sid}/host/close`); OPEN.sid = ''; };

// Las 500 Millas completas con N personas del público conectadas, hasta el podio final (la tabla de antes: solo la final da
// puntos, así el público del equipo campeón empata)
const hastaElPodio = async (n) => {
  const { sid } = await srv.openRoom({ theme: 'frida', count: 80 }); OPEN.sid = sid;
  const people = [];
  for (let i = 0; i < n + 5; i++) people.push(await srv.join(sid, `PERSONA${i}`, 'APELLIDO LARGO'));
  for (const p of people) { const c = srv.sse(`/api/sessions/${sid}/events?token=${p.token}`); await c.next(); OPEN.conns.push(c); }
  await host('new'); await host('cfg', { cfg: { apuestaSeg: 0, modo: 'gp', metaToques: 2000, tabla: '0 / 0 / 400,250,100' } });
  let st = await host('riders'); for (const h of st.horses) st = await host('confirm', { horse: h.horse });
  for (let k = 0; k < 3; k++) { await host('open'); const r = await host('go', { forzar: 1, sinClas: 1 }); await wait(Math.max(0, r.run.start - r.now) + 80); st = await host('stop'); }
  assert.equal(st.phase, 'done'); assert.equal(st.reveal, 'podio');
  return { sid, people, st };
};

test('Con 5 o menos empatados: corren todos en el escenario (práctica, clasificación y carrera) y el ganador es el del público', async () => {
  try {
    const { sid } = await hastaElPodio(7);
    let st = await host('publico');
    const tied = st.dsp;
    assert.ok(tied && tied.tied >= 2 && tied.tied <= 5, `hay empate de 2 a 5 (${tied && tied.tied})`);
    assert.equal(st.phase, 'lobby'); assert.equal(st.horses.length, tied.tied, 'corren todos los empatados');
    assert.equal(st.drawRoll, null, 'sin sorteo');
    assert.ok(st.horses.every((h) => /^PERSONA\d+ APELLIDO LARGO$/.test(h.name)), 'con su nombre completo');
    assert.ok(st.dsp.key, 'el panel tiene la clave de los QR de cada auto');
    assert.equal(st.races, 1); assert.equal(st.first, 1);
    const ph = await srv.ok('GET', '/api/carrera'); assert.ok(ph.dsp && ph.dsp.key === undefined, 'las pantallas lo saben, sin la clave');
    assert.deepEqual(ph.dsp.names, st.horses.map((h) => h.name));
    // «ya se quita lo de los equipos. Ahí ya son personas participando por su premio» (Cote, 27 dic): cada auto lleva el nombre de la persona
    assert.deepEqual(ph.horses.map((h) => h.hname), ph.dsp.names, 'el tablero, el GC y los celulares: el nombre, no «Equipo Rojo»');
    assert.ok(ph.pilots.every((p) => !/^Equipo /.test(p.hname)));
    const racer = st.horses[0].token;
    const pr = await srv.ok('GET', `/api/carrera?token=${racer}`); assert.equal(pr.me.rider.horse, 0, 'su celular es el de un piloto (el volante)');
    // El préstamo del celular: otro teléfono escanea el QR del auto 1 (pide nombre y apellido: entra a la sala) y maneja ese auto
    const otro = await srv.join(sid, 'COTE', 'PRESTADO');
    assert.equal((await srv.call('POST', '/api/llave', { sid, token: otro.token, llave: `${st.dsp.key}h9` })).status, 409, 'un auto que no corre, no');
    assert.equal((await srv.call('POST', '/api/llave', { sid, token: otro.token, llave: 'abcdefh0' })).status, 409, 'un código viejo, no');
    await srv.ok('POST', '/api/llave', { sid, token: otro.token, llave: `${st.dsp.key}h0` });
    assert.equal((await srv.ok('GET', `/api/carrera?token=${otro.token}`)).me.rider.horse, 0, 'el celular prestado maneja el auto');
    assert.equal((await srv.ok('GET', `/api/carrera?token=${racer}`)).me.rider, null, 'el celular que no funcionaba ya no');
    st = await srv.admin.get('/api/carrera/host');
    assert.equal(st.horses[0].name, ph.dsp.names[0], 'el auto sigue con el nombre de la persona empatada');
    // la llave general de Las 500 Millas no agrega pilotos al desempate
    const otro2 = await srv.join(sid, 'ALGUIEN', 'MÁS'); const gen = await srv.admin.get('/api/llave?juego=carrera');
    assert.equal((await srv.call('POST', '/api/llave', { sid, token: otro2.token, llave: gen.code })).status, 409, 'el QR general no agrega pilotos');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'despausa' })).status, 409, 'sin trivia en el desempate');
    // Práctica, clasificación y carrera, con el motor de los pilotos
    st = await host('open'); assert.equal(st.phase, 'bets'); assert.equal(st.gp.next, 'practica');
    assert.equal(st.inTeams, 0, 'sin equipos del público');
    st = await host('practica', { forzar: 1 }); assert.equal(st.gp.fase, 'practica');
    await wait(250); st = await host('practicastop'); assert.equal(st.gp.next, 'clas');
    st = await host('clasif', { forzar: 1 }); await wait(250); st = await host('clasifstop'); assert.equal(st.phase, 'bets');
    st = await host('pista'); st = await host('go', { forzar: 1 }); assert.equal(st.phase, 'race');
    // el celular prestado maneja de verdad
    await wait(Math.max(0, st.run.start - st.now) + 50);
    const dr = await srv.ok('POST', '/api/carrera/drive', { sid, token: otro.token, th: 1, br: 0, sen: 1 }); assert.equal(dr.ok, true, 'el celular prestado acelera');
    const fans = (await srv.ok('GET', `/api/carrera?token=${(await srv.admin.get('/api/carrera/host')).horses[1].token}`)); assert.ok(fans.me.rider);
    st = await host('stop');
    // Vuelve el juego terminado con el ganador del público
    assert.equal(st.phase, 'done'); assert.equal(st.reveal, 'publico'); assert.equal(st.dsp, null);
    assert.ok(st.champion, 'el piloto campeón sigue');
    assert.ok(ph.dsp.names.includes(st.best.name), 'gana una de las personas empatadas');
    assert.match(st.best.why, new RegExp(`^Empate en 400 puntos entre ${tied.tied} personas: ganó la carrera de desempate`));
    if (st.best.name === ph.dsp.names[0]) assert.notEqual(st.best.name, 'COTE PRESTADO', 'el premio es de la persona empatada, no del celular prestado');
    const win = await srv.ok('GET', '/api/carrera'); assert.equal(win.best.name, st.best.name, 'el tablero lo muestra');
    assert.equal((await srv.admin.call('POST', '/api/carrera/host', { action: 'publico' })).status, 409, 'ya está en pantalla');
  } finally { await closeAll(); }
});

test('Con más de 5 empatados: la tómbola elige a 5', async () => {
  try {
    await hastaElPodio(40);
    const st = await host('publico');
    assert.ok(st.dsp.tied > 5, `más de 5 empatados (${st.dsp.tied})`);
    assert.equal(st.horses.length, 5, 'corren 5');
    assert.ok(st.drawRoll && st.drawRoll.picks.length === 5 && st.drawRoll.pool.length === st.dsp.of, 'la tómbola en pantalla');
    assert.equal(st.drawRoll.t, 'Sorteo del desempate');
    assert.deepEqual(st.drawRoll.picks, st.horses.map((h) => h.name));
    await host('open'); await host('practica', { forzar: 1 }); await host('practicastop'); await host('clasif', { forzar: 1 }); await host('clasifstop');
    const r = await host('go', { forzar: 1 }); await wait(Math.max(0, r.run.start - r.now) + 50);
    const end = await host('stop');
    assert.equal(end.reveal, 'publico'); assert.match(end.best.why, /ganó la carrera de desempate \(corrieron 5, por sorteo entre las \d+ empatadas\)/);
  } finally { await closeAll(); }
});

test('Sin celulares conectados también corren todos: el QR de cada uno ya abierto y la carrera larga igual (Cote, 27 dic)', async () => {
  try {
    await hastaElPodio(7);
    for (const c of OPEN.conns) await c.close(); OPEN.conns = []; await wait(400); // nadie con la sala abierta en el celular
    let st = await host('publico');
    assert.ok(st.dsp && st.dsp.tied >= 2, 'hay carrera de desempate, aunque nadie esté conectado');
    assert.equal(st.horses.length, Math.min(5, st.dsp.tied), 'corren todos los empatados');
    assert.ok(st.horses.every((h) => st.dsp.on[h.horse] === 0), 'el panel sabe que no tienen el celular conectado (su QR sale abierto)');
    st = await host('open'); st = await host('practica'); assert.equal(st.gp.fase, 'practica', 'sin volantes conectados, la práctica parte igual');
    await host('practicastop'); await host('clasif'); await wait(150); await host('clasifstop');
    const r = await host('go'); assert.equal(r.phase, 'race', 'y la carrera también (los autos sin celular quedan quietos)');
    await wait(Math.max(0, r.run.start - r.now) + 50);
    const end = await host('stop'); assert.equal(end.reveal, 'publico');
    assert.doesNotMatch(end.best.why, /conectad/);
  } finally { await closeAll(); }
});

test('Las pantallas: el panel, el celular y /cc conocen el desempate', () => {
  const fs = require('fs'); const path = require('path');
  const ui = fs.readFileSync(path.join(__dirname, '../../public/carrera-ui.js'), 'utf8');
  assert.match(ui, /if \(st\.dsp\) return 'Desempate del público';/, 'el nombre de la carrera');
  assert.match(ui, /<button class="primary big paso" data-cr="open">▶ Abrir el desempate<\/button>/, 'el botón verde');
  assert.match(ui, /window\.readAloud\('Desempate del público', dspHow\(st\)\)/, 'las instrucciones');
  assert.match(ui, /#\/jugar\?llave=\$\{st\.dsp\.key\}h\$\{h\.horse\}/, 'el QR de cada auto');
  assert.match(ui, /📱 Prestar celular/);
  assert.match(ui, /dspQrOpen === h\.horse \|\| dspOff\(st, h\)/, 'sin celular conectado, el QR ya abierto');
  const cc = fs.readFileSync(path.join(__dirname, '../../public/cc.html'), 'utf8');
  assert.match(cc, /if \(st\.dsp\.on\[dh\.horse\]\) continue;/, '/cc: el QR de quien no tiene celular conectado');
  assert.match(cc, /btn\('▶ Abrir el desempate', 'crAct', d\('x', 'open'\), 'big primary paso'\)/, '/cc');
});
