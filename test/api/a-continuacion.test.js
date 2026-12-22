// «A continuación» y la vista «Show» de los juegos desde la cartelera de la GLOSA (orden de Code 0, pedido de Cote,
// 3 dic: en el bingo de Kennedy salía «A continuación · Stand up» del texto pegado de noviembre; «es necesario que todos
// los juegos siempre vayan leyendo lo que viene en la cartelera, en el show»). El texto pegado queda solo de respaldo.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer, sleep } = require('../helpers');

let resp = {};
const mock = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(resp)); });
const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); mock.close(); });
const horarios = [
  { dia: 'JUEVES', hora: '19:00', actividad: 'MÚSICA Y VIDEOS' }, { dia: 'JUEVES', hora: '20:00', actividad: 'PREVIA' },
  { dia: 'JUEVES', hora: '20:20', actividad: 'BINGO' }, { dia: 'JUEVES', hora: '21:00', actividad: 'SHOW' },
  { dia: 'JUEVES', hora: '22:00', actividad: 'KARAOKE' },
  { dia: 'VIERNES', hora: '19:00', actividad: 'MÚSICA Y VIDEOS' }, { dia: 'VIERNES', hora: '21:00', actividad: 'SHOW' },
];
const DIC = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios, cartelera: [
  { dia: 'JUEVES 3', show: 'BINGO + DOBLE DE GEORGE MICHAEL "RAFA DAMIÁN" (X)' },
  { dia: 'SABADO 5', show: 'INXS' },
] };
// Kennedy con el texto pegado de noviembre (el del «Stand Up» de los jueves)
const data = { projects: {}, sessions: {}, karaoke: { venue: 'kennedy' } };
const arrancar = async (fecha, env = {}) => {
  const srv = await startServer({ data, env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: fecha, ...env } });
  srvs.push(srv);
  return srv;
};

test('«A continuación» de los juegos: lee la cartelera de la GLOSA (show de hoy con su nombre corregido)', async () => {
  await new Promise((r) => mock.listen(0, r));
  resp = DIC;
  const srv = await arrancar('2026-12-03T20:30:00-03:00'); // jueves 3, en plena Noche de juegos
  await srv.ok('GET', '/api/light/cartelera?local=kennedy'); // que la GLOSA ya esté leída
  const a = await srv.ok('GET', '/api/agenda');
  assert.equal(a.venue, 'kennedy');
  assert.equal(a.source, 'glosa');
  assert.deepEqual(a.current, { time: '20:20', label: 'Noche de juegos', isShow: false, upcoming: false });
  assert.deepEqual(a.next, { time: '21:00', label: 'Doble de George Michael', isShow: true, upcoming: true, tipo: 'Doble de', artista: 'George Michael', interprete: 'Rafa Damián' }); // el intérprete sin «por» en los dobles (Cote, 22 dic); el artista aparte: va grande en la pastilla (Cote, 22 dic)
  assert.deepEqual(a.show, { kind: 'Por Rafa Damián', name: 'Doble de George Michael' });
  assert.deepEqual(a.blocks.map((b) => b.label), ['Música y Videos', 'Previa', 'Noche de juegos', 'Doble de George Michael', 'Karaoke']);
  assert.ok(!JSON.stringify(a).includes('Stand'), 'no queda nada del texto pegado de noviembre');
  // La pantalla liviana (show de la sala) recibe el show sin «Noche de juegos»
  const c = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.equal(c.show, 'NOCHE DE JUEGOS + DOBLE DE GEORGE MICHAEL (RAFA DAMIÁN)');
  assert.equal(c.showSolo, 'DOBLE DE GEORGE MICHAEL (RAFA DAMIÁN)');
});

test('«A continuación»: un día con horarios y sin show anuncia el bloque tal cual', async () => {
  resp = DIC;
  const srv = await arrancar('2026-12-04T20:00:00-03:00'); // viernes 4: la GLOSA no trae show ese día
  await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  const a = await srv.ok('GET', '/api/agenda');
  assert.equal(a.source, 'glosa');
  assert.equal(a.show, null);
  assert.deepEqual(a.next, { time: '21:00', label: 'Show', isShow: true, upcoming: true });
});

test('«A continuación»: sin GLOSA, el texto pegado queda de respaldo', async () => {
  const srv = await arrancar('2026-12-03T20:30:00-03:00', { GLOSA_TEST_URL: 'http://127.0.0.1:9/glosa' });
  await srv.ok('GET', '/api/light/cartelera?local=kennedy').catch(() => {});
  await sleep(100);
  const a = await srv.ok('GET', '/api/agenda');
  assert.equal(a.source, 'texto');
  assert.equal(a.next.time, '21:00'); // el horario del texto pegado de los jueves
});
