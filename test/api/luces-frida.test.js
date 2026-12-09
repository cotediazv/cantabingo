// Luces de Frida (orden de Cote por Code 0, 9 dic: «el sistema de luces de Kennedy se replica en Frida»): cada local con
// su computador de luces, su dirección y su clave (Kennedy: LUCES_URL y LUCES_CLAVE; Frida: LUCES_URL_FRIDA y
// LUCES_CLAVE_FRIDA, solo en Render). Se prueba que Frida funciona aparte y que Kennedy sigue igual.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');
const { startServer, sleep } = require('../helpers');

const K = 'clave-luces-kennedy'; const F = 'clave-luces-frida';
// un computador de luces simulado por local
const dellFalso = (clave, prefijo) => {
  const got = { logins: [], momentos: [] };
  const srv = http.createServer((q, s) => {
    let body = ''; q.on('data', (c) => { body += c; });
    q.on('end', () => {
      if (q.url === '/api/login' && q.method === 'POST') { got.logins.push(body); s.writeHead(body === clave ? 200 : 401, { 'content-type': 'application/json' }); s.end(JSON.stringify(body === clave ? { ok: true, tk: `${prefijo}${got.logins.length}` } : { ok: false })); return; }
      if (q.url.startsWith('/api/momento?')) { got.momentos.push({ url: q.url, auth: q.headers.authorization }); s.end('{}'); return; }
      s.writeHead(404); s.end();
    });
  });
  return { srv, got };
};
const listen = (m) => new Promise((r) => m.srv.listen(0, r)).then(() => `http://localhost:${m.srv.address().port}`);
const espera = async (f) => { for (let i = 0; i < 40 && !f(); i++) await sleep(50); };

let srv; let dk; let df; let sk; let sf;
before(async () => {
  dk = dellFalso(K, 'k'); df = dellFalso(F, 'f');
  srv = await startServer({ env: { LUCES_URL: await listen(dk), LUCES_CLAVE: K, LUCES_URL_FRIDA: await listen(df), LUCES_CLAVE_FRIDA: F } });
  await srv.admin.post('/api/staff/clave', { local: 'kennedy', clave: 'equipo-k' });
  await srv.admin.post('/api/staff/clave', { local: 'frida', clave: 'equipo-f' });
  sk = (await srv.ok('POST', '/api/staff/login', { local: 'kennedy', clave: 'equipo-k' })).token;
  sf = (await srv.ok('POST', '/api/staff/login', { local: 'frida', clave: 'equipo-f' })).token;
});
after(async () => { await srv.stop(); dk.srv.close(); df.srv.close(); });

test('luces Frida: los locales con luces, sin direcciones ni claves', async () => {
  const r = await srv.call('GET', '/api/luces/locales');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.locales, ['kennedy', 'frida']);
  assert.ok(!JSON.stringify(r.body).includes('localhost') && !JSON.stringify(r.body).includes('clave'));
});

test('luces Frida: el panel del DJ con su propia sesión, solo para el moderador y el equipo de Frida', async () => {
  assert.equal((await srv.call('GET', '/api/luces/dj?local=frida')).status, 401);
  assert.equal((await srv.call('GET', '/api/luces/dj?local=frida', undefined, { staff: sk })).status, 401); // el equipo de Kennedy no
  assert.equal((await srv.call('GET', '/api/luces/dj', undefined, { staff: sf })).status, 401); // el de Frida no entra a Kennedy
  assert.equal((await srv.call('GET', '/api/luces/dj?local=tobalaba', undefined, { admin: true })).status, 404);
  const f = await srv.call('GET', '/api/luces/dj?local=frida', undefined, { staff: sf });
  assert.equal(f.status, 200);
  assert.match(f.body.url, new RegExp(`^http://localhost:${df.srv.address().port}/dj#tk=f1$`));
  assert.deepEqual(df.got.logins, [F]); assert.equal(dk.got.logins.length, 0); // la clave de Frida va solo a Frida
  // Kennedy, como siempre (sin ?local=) y con su sesión aparte
  const k = await srv.call('GET', '/api/luces/dj', undefined, { staff: sk });
  assert.match(k.body.url, new RegExp(`^http://localhost:${dk.srv.address().port}/dj#tk=k1$`));
  assert.deepEqual(dk.got.logins, [K]);
  // cada sesión queda guardada aparte; ?nuevo=1 pide otra solo en ese local
  assert.match((await srv.admin.get('/api/luces/dj?local=frida')).url, /tk=f1$/);
  assert.match((await srv.admin.get('/api/luces/dj?local=frida&nuevo=1')).url, /tk=f2$/);
  assert.match((await srv.admin.get('/api/luces/dj')).url, /tk=k1$/);
  assert.equal(dk.got.logins.length, 1);
});

test('luces Frida: los momentos de los juegos van a las luces del local de la sala abierta', async () => {
  const roskoPregunta = async (theme) => {
    const { sid } = await srv.openRoom({ theme });
    const w = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
    await srv.admin.post(`/api/wheels/${w.id}/act`, { action: 'start' });
    return sid;
  };
  // sala de Frida: solo a Frida, con sala=frida y la clave de Frida
  let sid = await roskoPregunta('frida');
  await espera(() => df.got.momentos.some((m) => m.url.includes('nombre=rosko_pregunta')));
  const mf = df.got.momentos.find((m) => m.url.includes('nombre=rosko_pregunta'));
  assert.ok(mf, 'llega a Frida'); assert.match(mf.url, /&sala=frida&/); assert.equal(mf.auth, `Bearer ${F}`);
  assert.equal(dk.got.momentos.length, 0, 'no llega a Kennedy');
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  // sala de Kennedy: solo a Kennedy, igual que siempre
  const antesF = df.got.momentos.length;
  sid = await roskoPregunta('kennedy');
  await espera(() => dk.got.momentos.some((m) => m.url.includes('nombre=rosko_pregunta')));
  const mk = dk.got.momentos.find((m) => m.url.includes('nombre=rosko_pregunta'));
  assert.ok(mk, 'llega a Kennedy'); assert.match(mk.url, /&sala=kennedy&/); assert.equal(mk.auth, `Bearer ${K}`);
  await sleep(300); assert.equal(df.got.momentos.length, antesF, 'no llega a Frida');
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  // Tobalaba no tiene luces: a nadie
  const n = dk.got.momentos.length + df.got.momentos.length;
  sid = await roskoPregunta('tobalaba');
  await sleep(400);
  assert.equal(dk.got.momentos.length + df.got.momentos.length, n);
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
});

test('luces Frida: el aviso a las pantallas va firmado con la clave de Frida y dice sala frida', async () => {
  const ctrl = new AbortController();
  const r = await fetch(`${srv.url}/api/live`, { signal: ctrl.signal });
  const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
  const { sid } = await srv.openRoom({ theme: 'frida' });
  const w = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  await srv.admin.post(`/api/wheels/${w.id}/act`, { action: 'start' });
  let ev = null;
  for (let i = 0; i < 40 && !ev; i++) {
    const { value } = await reader.read(); buf += dec.decode(value, { stream: true });
    ev = buf.split('\n\n').map((b) => b.match(/^event: momento\ndata: (.*)$/m)).filter(Boolean).map((x) => JSON.parse(x[1])).find((x) => x.nombre === 'rosko_pregunta');
  }
  ctrl.abort();
  assert.ok(ev, 'llega el evento momento');
  assert.equal(ev.sala, 'frida');
  assert.equal(ev.url, `http://localhost:${df.srv.address().port}`);
  assert.equal(ev.firma, crypto.createHmac('sha256', F).update(`${ev.id}|rosko_pregunta`).digest('hex').slice(0, 32));
  assert.ok(!JSON.stringify(ev).includes(F) && !JSON.stringify(ev).includes(K));
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
});

test('luces Frida: el registro del Dell va aparte por local', async () => {
  const sube = (clave, body) => fetch(`${srv.url}/api/luces/registro`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${clave}` }, body: JSON.stringify(body) });
  assert.equal((await sube('otra', { noches: [] })).status, 401);
  assert.equal((await sube(F, { local: 'kennedy', noches: [] })).status, 401); // la clave de Frida no sirve para Kennedy
  assert.equal((await sube(F, { version: 'f-1', noches: [{ noche: '2026-12-13', texto: 'noche de Frida' }] })).status, 200);
  assert.equal((await sube(K, { version: 'k-0', noches: [] })).status, 200); // el Dell de Kennedy de hoy no manda «local»
  assert.equal((await sube(K, { local: 'kennedy', version: 'k-1', noches: [{ noche: '2026-12-11', texto: 'noche de Kennedy' }] })).status, 200); // la versión nueva de Code 4 sí
  assert.equal((await sube(K, { local: 'frida', noches: [] })).status, 401);
  const f = await srv.admin.get('/api/luces/registro?local=frida');
  assert.equal(f.version, 'f-1'); assert.equal(f.texto, 'noche de Frida'); assert.equal(f.local, 'frida');
  const k = await srv.admin.get('/api/luces/registro');
  assert.equal(k.version, 'k-1'); assert.equal(k.texto, 'noche de Kennedy');
  // enlaces de lectura distintos; el de Frida no lee Kennedy
  const kf = new URL(f.enlace).searchParams.get('k'); const kk = new URL(k.enlace).searchParams.get('k');
  assert.notEqual(kf, kk);
  assert.equal((await srv.call('GET', `/api/luces/registro?local=frida&k=${kf}`)).status, 200);
  assert.equal((await srv.call('GET', `/api/luces/registro?k=${kf}`)).status, 401);
  const txt = await (await fetch(f.enlace)).text();
  assert.match(txt, /Dell de Frida/); assert.match(txt, /noche de Frida/);
});

test('luces Frida: sin sus variables en Render, Frida no tiene luces y Kennedy sigue igual', async () => {
  const s2 = await startServer({ env: { LUCES_URL: `http://localhost:${dk.srv.address().port}`, LUCES_CLAVE: K } });
  try {
    assert.deepEqual((await s2.call('GET', '/api/luces/locales')).body.locales, ['kennedy']);
    const r = await s2.call('GET', '/api/luces/dj?local=frida', undefined, { admin: true });
    assert.equal(r.status, 503); assert.match(JSON.stringify(r.body), /LUCES_URL_FRIDA y LUCES_CLAVE_FRIDA/);
    assert.equal((await s2.call('GET', '/api/luces/dj', undefined, { admin: true })).status, 200);
  } finally { await s2.stop(); }
});

// Semáforo del Dell de Frida: latido con su clave, colores aparte y avisos en su horario (vie y sáb 18:30–00:30, dom 13–17)
test('luces Frida: semáforo y avisos por ntfy en el horario de Frida', async () => {
  const avisos = [];
  const ntfy = http.createServer((q, s) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { avisos.push({ url: q.url, body: b, title: q.headers.title }); s.end('{}'); }); });
  await new Promise((r) => ntfy.listen(0, r));
  // domingo 13 dic, 14:00 en Chile: horario de Frida, no de Kennedy
  const s3 = await startServer({ env: { LUCES_CLAVE: K, LUCES_CLAVE_FRIDA: F, NTFY_URL: `http://localhost:${ntfy.address().port}`, KRB_FECHA: '2026-12-13T14:00:00-03:00', DELL_SIN_MS: '2500', DELL_REVISA_MS: '300' } });
  try {
    await s3.admin.post('/api/staff/clave', { local: 'frida', clave: 'equipo-f' });
    const sf3 = (await s3.ok('POST', '/api/staff/login', { local: 'frida', clave: 'equipo-f' })).token;
    const latido = (b, k) => fetch(`${s3.url}/api/luces/latido`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${k}` }, body: JSON.stringify(b) });
    assert.equal((await latido({ local: 'kennedy', avisoTema: 'x' }, F)).status, 401); // dice Kennedy con la clave de Frida
    assert.equal((await latido({ local: 'frida', avisoTema: 'tema-frida-1', tunel: true, version: 'f2', cable: { ok: true } }, F)).status, 200);
    assert.equal((await latido({ avisoTema: 'tema-kennedy-1', tunel: true }, K)).status, 200);
    const f = (await s3.call('GET', '/api/luces/salud?local=frida', undefined, { staff: sf3 })).body;
    assert.equal(f.local, 'frida'); assert.equal(f.nombre, 'Frida'); assert.equal(f.horario, true); assert.equal(f.avisos, true);
    assert.equal(f.luces.latido, 'verde'); assert.equal(f.latido.version, 'f2'); assert.equal(f.latido.local, undefined);
    assert.ok(!JSON.stringify(f).includes('tema-frida-1'));
    const k = await s3.admin.get('/api/luces/salud');
    assert.equal(k.horario, false); // domingo en la tarde no es horario de Kennedy
    // los dos dejan de mandar: solo avisa Frida (en su horario), con su tema y su nombre
    await sleep(3500);
    const caidos = avisos.filter((a) => /no responde/.test(a.body));
    assert.equal(caidos.length, 1);
    assert.equal(caidos[0].url, '/tema-frida-1'); assert.equal(caidos[0].title, 'Dell de Frida');
    assert.match(caidos[0].body, /El Dell de Frida no responde/);
    // vuelve
    await latido({ tunel: true }, F); await sleep(200);
    assert.ok(avisos.some((a) => a.url === '/tema-frida-1' && /Frida volvió a responder/.test(a.body)));
  } finally { await s3.stop(); ntfy.close(); }
});

// Revisión independiente (9 dic): si Frida quedara con la misma clave que Kennedy, su latido caería en el semáforo de Kennedy.
// Con la clave repetida, Frida queda sin luces (aviso claro) y Kennedy sigue igual.
test('luces Frida: con la misma clave que Kennedy, Frida queda sin luces y Kennedy no se mezcla', async () => {
  const s4 = await startServer({ env: { LUCES_URL: `http://localhost:${dk.srv.address().port}`, LUCES_CLAVE: K, LUCES_URL_FRIDA: `http://localhost:${df.srv.address().port}`, LUCES_CLAVE_FRIDA: K } });
  try {
    assert.deepEqual((await s4.call('GET', '/api/luces/locales')).body.locales, ['kennedy']);
    const r = await s4.call('GET', '/api/luces/dj?local=frida', undefined, { admin: true });
    assert.equal(r.status, 503); assert.match(JSON.stringify(r.body), /propia clave/);
    const latido = (b) => fetch(`${s4.url}/api/luces/latido`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${K}` }, body: JSON.stringify(b) });
    assert.equal((await latido({ local: 'frida', tunel: true })).status, 401);
    assert.equal((await latido({ tunel: true, version: 'k9' })).status, 200);
    assert.equal((await s4.admin.get('/api/luces/salud')).latido.version, 'k9');
    assert.equal((await s4.admin.get('/api/luces/salud?local=frida')).recibido, 0);
  } finally { await s4.stop(); }
});
