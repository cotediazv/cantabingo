// /gpt: la trivia de carreras en el celular del público (Cote, 26 dic: «crea una página con los nuevos juegos para que yo lo
// apruebe y luego de eso se lo agregamos»; «trivia con preguntas y respuestas con cuatro alternativas y que tenga 4 segundos
// para responder»; «Trivia con cosas de carrera»). Copia de /gpp (gp-trivia.js, gpt/, public/gptsim/): una correcta cuenta
// como un desafío completado (50 puntos y carga de batería; con 3, turbo); una incorrecta o sin respuesta a tiempo, 0.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');
const { PREGUNTAS } = require('../../gpt/trivia.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = path.join(__dirname, '../..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// Etapas cortas; el público virtual no responde (así cuenta solo lo que manda Cote); la pregunta dura 600 ms en vez de 4 s
const ENV = { GPT_PUBLICO: '2', GPT_PAUSA_MS: '300', GPT_SIM_TRIVIA: '0', GPT_TRIVIA_MS: '600', CARRERA_COUNT_MS: '150', CARRERA_PRACT_MS: '400',
  CARRERA_CLAS_MAX_MS: '600', CARRERA_CLAS_TOPE_MS: '400', CARRERA_DES_CICLO_MS: '700', CARRERA_DES_ANTES_MS: '100' };

test('las preguntas: unas 40, con 4 alternativas distintas y cortas', () => {
  assert.ok(PREGUNTAS.length >= 40, `${PREGUNTAS.length} preguntas`);
  const vistas = new Set();
  for (const q of PREGUNTAS) {
    assert.ok(!vistas.has(q.p), `sin repetir: ${q.p}`); vistas.add(q.p);
    const alts = [q.ok, ...q.malas]; assert.equal(alts.length, 4, q.p); assert.equal(new Set(alts).size, 4, `alternativas distintas: ${q.p}`);
    assert.ok(q.p.length <= 60, `pregunta corta: ${q.p}`); for (const a of alts) assert.ok(a.length <= 24, `alternativa corta: ${a}`);
  }
});

test('/gpt: correcta = 50 puntos y batería; incorrecta o tarde = 0; con 3 correctas, turbo; sin repetir preguntas', async () => {
  const srv = await startServer({ env: { ...ENV, CARRERA_MODO: 'gp' } });
  try {
    const pag = await srv.call('GET', '/gpt'); assert.equal(pag.status, 200);
    assert.match(String(pag.body), /gptsim\/gp-trivia\.js/); assert.match(String(pag.body), /gptsim\/carrera-ui\.js/); assert.doesNotMatch(String(pag.body), /gpsim\/gp-desafios\.js/);
    assert.equal((await srv.call('POST', '/gpt/api/gpt/start', {})).status, 401, 'sin la clave: 401');
    const e = await srv.admin.post('/gpt/api/gpt/start'); const { sid, token } = e;
    const get = () => srv.admin.get('/gpt/api/carrera/host');
    const yo = async () => (await srv.ok('GET', `/gpt/api/carrera?token=${token}`)).me;
    let x = e; for (let i = 0; i < 200 && x.etapa !== 'carrera'; i++) { await wait(100); x = await srv.admin.get('/gpt/api/gpt'); }
    assert.equal(x.etapa, 'carrera', 'llega sola a la carrera');
    const h = (await yo()).team; assert.ok(h != null, 'Cote tiene equipo');
    assert.equal((await get()).gp.bat[h] || 0, 0, 'parte la carrera sin batería (nadie respondió en la práctica)');
    const qs = [];
    // espera la próxima pregunta y responde (alt: 'bien', 'mal' o null = no responde a tiempo)
    const juega = async (prevN, como) => {
      let st = await get();
      for (let i = 0; i < 100 && !(st.gp.des && st.gp.des.n > prevN && st.now >= st.gp.des.at); i++) { await wait(40); st = await get(); }
      const d = st.gp.des; assert.ok(d && d.n > prevN, 'sale una pregunta nueva');
      assert.equal(d.tipo, 'trivia'); assert.equal(d.dur, 600); assert.equal(d.alts.length, 4); assert.equal(d.ok, undefined, 'la correcta no se manda a las pantallas');
      const q = PREGUNTAS.find((p) => p.p === d.q); assert.ok(q, 'una pregunta de gpt/trivia.js'); qs.push(d.q);
      const ok = d.alts.indexOf(q.ok); let r = null;
      if (como) {
        const alt = como === 'bien' ? ok : (ok + 1) % 4;
        const r0 = await srv.ok('POST', '/gpt/api/carrera/des', { sid, token, n: d.n, alt });
        // (fiesta, 26 dic) antes de que terminen los 4 s: solo «recibida», sin el resultado ni la correcta
        assert.equal(r0.ok, true); assert.equal(r0.pts, undefined, 'sin resultado antes del fin'); assert.equal(r0.bien, undefined, 'sin la correcta antes del fin');
        for (let i = 0; i < 60 && st.now < d.at + d.dur; i++) { await wait(40); st = await get(); }
        r = await srv.ok('POST', '/gpt/api/carrera/des', { sid, token, n: d.n, alt }); // al terminar el tiempo, el celular vuelve a preguntar
        assert.equal(r.ya, 1, 'la misma respuesta, no otra');
      }
      for (let i = 0; i < 60; i++) { await wait(50); st = await get(); if (st.gp.desR && st.gp.desR.n === d.n) break; }
      if (!como) r = await srv.ok('POST', '/gpt/api/carrera/des', { sid, token, n: d.n, alt: ok }); // después de los 4 s (aquí 600 ms + 1 s de margen)
      await wait(400); // el tick del turbo
      return { n: d.n, r, ok, st: await get() };
    };
    let j = await juega(0, 'bien');
    assert.equal(j.r.pts, 100); assert.equal(j.r.bien, j.ok, 'el servidor dice cuál era la correcta');
    assert.equal((await yo()).pts, 50, 'correcta: 50 puntos'); assert.equal(j.st.gp.bat[h], 33, 'correcta: un tercio de la batería');
    // (fiesta, 26 dic) respondió a tiempo y vuelve a preguntar después del cierre (mala señal): igual recibe su resultado
    assert.ok(j.st.gp.desR && j.st.gp.desR.n === j.n, 'la pregunta ya cerró');
    const tarde = await srv.ok('POST', '/gpt/api/carrera/des', { sid, token, n: j.n, alt: j.ok });
    assert.equal(tarde.ya, 1); assert.equal(tarde.pts, 100, 'su resultado después del cierre'); assert.equal(tarde.bien, j.ok, 'y la correcta');
    assert.equal((await yo()).pts, 50, 'preguntar de nuevo no suma otra vez');
    j = await juega(j.n, 'mal');
    assert.equal(j.r.pts, 0); assert.equal(j.r.bien, j.ok);
    assert.equal((await yo()).pts, 50, 'incorrecta: 0 puntos'); assert.equal(j.st.gp.bat[h], 33, 'incorrecta: no carga');
    j = await juega(j.n, null);
    assert.equal(j.r.ok, false, 'la respuesta tarde no se acepta');
    assert.equal((await yo()).pts, 50, 'tarde: 0 puntos'); assert.equal(j.st.gp.bat[h], 33, 'tarde: no carga');
    j = await juega(j.n, 'bien'); assert.equal(j.st.gp.bat[h], 67, '2 correctas: dos tercios');
    assert.ok(!(j.st.gp.tev || []).some((ev) => ev.h === h && ev.k === 'turbo'), 'con 2 no hay turbo');
    j = await juega(j.n, 'bien');
    assert.ok((j.st.gp.tev || []).some((ev) => ev.h === h && ev.k === 'turbo'), 'con la 3.ª correcta, el turbo sale solo');
    assert.equal(j.st.gp.bat[h], 0, 'y la batería vuelve a 0');
    assert.equal((await yo()).pts, 150, '3 correctas: 150 puntos');
    assert.equal(new Set(qs).size, qs.length, 'sin repetir preguntas en la partida');
    const vivo = await srv.admin.get('/api/carrera/host'); assert.notEqual(vivo.sid, sid, 'la sala de verdad no cambia');
  } finally { await srv.stop(); }
});

test('/gpt usa sus propias copias y no toca /gps', () => {
  const g = lee('gp-trivia.js');
  assert.match(g, /require\('\.\/gpt\/carrera\.js'\)/); assert.match(g, /require\('\.\/gpt\/simulador\.js'\)/);
  assert.match(lee('server.js'), /require\('\.\/gp-trivia\.js'\)\(\{ app,/);
  const cj = lee('gpt/carrera.js'); assert.match(cj, /const GP_DES_LLENA = 3;/); assert.match(cj, /const GP_DES_PTS = 50;/); assert.match(cj, /Number\(process\.env\.GPT_TRIVIA_MS\) \|\| 10000/); // 10 s (Cote, 27 dic: «démosle 10 segundos a las preguntas»; antes 6 y 4)
  // (27 dic) la trivia pasó al juego en vivo y a /gpp (test/api/carrera-trivia.test.js); /gps sigue sin ella
  assert.doesNotMatch(lee('gps/carrera.js'), /trivia/i);
});
