// «Ya cantaron» bloquea la planilla del local (Sala.gs toma el bloqueo en cada lectura). Orden de Cote por Code 0 (28 nov):
// pedidos que llegaron al formulario y no a la lista («Lock timeout» en Kennedy y Frida). El servidor guarda la lectura
// 15 s, la comparte entre todos los paneles y nunca lanza dos a la vez por local; un «Ya cantó» la renueva.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer, sleep } = require('../helpers');

const LIST = [{ hora: '21:50', nombre: 'Ana Pérez', cancion: 'Gracias a la vida - Violeta Parra', id: 'P1' }, { hora: '21:55', nombre: 'Luis Soto', cancion: 'No me ames - Marc Anthony', id: 'P2' }];
const cuenta = { cantados: 0, cantado: 0, vuelo: 0, maxVuelo: 0 };
let mock; let srv; let staff;
before(async () => {
  mock = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'GET') return res.end(req.url.startsWith('/glosa') ? '{}' : JSON.stringify(LIST));
    let b = ''; req.on('data', (d) => { b += d; });
    req.on('end', () => {
      const j = JSON.parse(b || '{}');
      if (j.accion === 'cantados') {
        cuenta.cantados++; cuenta.vuelo++; cuenta.maxVuelo = Math.max(cuenta.maxVuelo, cuenta.vuelo);
        return setTimeout(() => { cuenta.vuelo--; res.end(JSON.stringify({ ok: true, lista: [{ fila: 2, clave: '21:50:00 Ana Pérez Gracias a la vida', at: Date.now() }] })); }, 400);
      }
      if (j.accion === 'cantado') cuenta.cantado++;
      res.end(JSON.stringify({ ok: true }));
    });
  });
  await new Promise((r) => mock.listen(0, r));
  const mu = `http://localhost:${mock.address().port}`;
  const urls = Object.fromEntries(['frida', 'kennedy', 'tobalaba'].map((v) => [v, { exec: `${mu}/exec`, form: '' }]));
  srv = await startServer({ env: { KARAOKE_CLAVE: 'clave-k', GLOSA_TEST_URL: `${mu}/glosa` }, data: { projects: {}, sessions: {}, karaoke: { venue: 'kennedy', urls, tobalabaExec16nov: true, phoneDefault: true } } });
  await srv.admin.post('/api/staff/clave', { local: 'kennedy', clave: 'equipo-k' });
  staff = (await srv.ok('POST', '/api/staff/login', { local: 'kennedy', clave: 'equipo-k' })).token;
});
after(async () => { await srv.stop(); await new Promise((r) => mock.close(r)); });

test('karaoke: «Ya cantaron» con 3 paneles a la vez sale una sola vez a la planilla y se comparte 15 s', async () => {
  const leer = () => srv.ok('GET', '/api/karaoke/cantados?local=kennedy', undefined, { staff });
  // 3 paneles piden a la vez: una sola lectura a la planilla, nunca dos en curso
  const r = await Promise.all([leer(), leer(), leer()]);
  assert.equal(cuenta.cantados, 1);
  assert.equal(cuenta.maxVuelo, 1);
  for (const x of r) assert.equal(x.list[0].text, 'Ana Pérez Gracias a la vida');
  // como lo hacía el panel antes (cada 3 s por panel): durante 9 s, 3 paneles → sin pedidos nuevos a la planilla
  for (let i = 0; i < 3; i++) { await Promise.all([leer(), leer(), leer()]); await sleep(3000); }
  assert.equal(cuenta.cantados, 1, 'dentro de los 15 s se usa la lectura guardada');
});

test('karaoke: un «Ya cantó» renueva «Ya cantaron» (una lectura nueva, también una sola)', async () => {
  await srv.admin.post('/api/light/stage', { local: 'kennedy', show: 'karaoke' }); // la lista se lee cada 3 s
  let cola;
  for (let i = 0; i < 20; i++) { cola = await srv.ok('GET', '/api/karaoke/cola?local=kennedy', undefined, { staff }); if (cola.edit && cola.list.length) break; await sleep(300); }
  assert.ok(cola.edit, 'la lista trae los ID y hay clave: el panel tiene botones');
  const antes = cuenta.cantados;
  await srv.ok('POST', '/api/karaoke/accion', { local: 'kennedy', accion: 'cantado', id: 'P1' }, { staff });
  assert.equal(cuenta.cantado, 1);
  await Promise.all([1, 2, 3].map(() => srv.ok('GET', '/api/karaoke/cantados?local=kennedy', undefined, { staff })));
  assert.equal(cuenta.cantados, antes + 1);
  assert.equal(cuenta.maxVuelo, 1);
});
