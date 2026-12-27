// El conejo se ubica desde el celular en horizontal (Cote, 27 dic: «yo poder tomar el monito, agrandarlo, achicarlo, tomarlo
// con el dedo y desplazarlo por la pantalla»; «al lado derecho, botón como de que se ponga de costado…»; «Una fuente en OBS.
// Superpuesto a las otras»): el celular manda dónde está, su tamaño y hacia dónde mira, y la pantalla lo recibe al tiro.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

test('conejo: la ubicación y hacia dónde mira llegan a la pantalla y quedan para la que se abre después', async () => {
  assert.deepEqual(await srv.ok('GET', '/api/conejo/lugar'), { lugar: null });
  const vivo = srv.sse('/api/conejo/vivo');
  await vivo.next();
  // sin la clave del animador no se mueve
  assert.equal((await srv.call('POST', '/api/conejo/lugar', { x: 0.2, y: 1, e: 0.5, m: 'der' })).status, 401);
  const r = await srv.admin.post('/api/conejo/lugar', { x: 0.25, y: 0.95, e: 0.5, m: 'der' });
  assert.deepEqual(r.lugar, { s: 'lugar', x: 0.25, y: 0.95, e: 0.5, m: 'der' });
  const m = await vivo.next((d) => d.s === 'lugar');
  assert.deepEqual(m, { s: 'lugar', x: 0.25, y: 0.95, e: 0.5, m: 'der' });
  // solo cambia lo que viene; fuera de rango se ajusta; una mirada desconocida no cambia la anterior
  const r2 = await srv.admin.post('/api/conejo/lugar', { x: 9, e: -1, m: 'cualquiera' });
  assert.deepEqual(r2.lugar, { s: 'lugar', x: 1.2, y: 0.95, e: 0.1, m: 'der' });
  for (const mira of ['izq', 'arriba', 'abajo', 'centro']) assert.equal((await srv.admin.post('/api/conejo/lugar', { m: mira })).lugar.m, mira);
  await vivo.close();
  // una pantalla que se abre después (o se recarga, o OBS) recibe la ubicación al conectarse
  const otra = srv.sse('/api/conejo/vivo');
  const l = await otra.next((d) => d.s === 'lugar');
  assert.equal(l.x, 1.2); assert.equal(l.m, 'centro');
  await otra.close();
});

test('conejo: celular en horizontal y pantalla con la ubicación (páginas)', () => {
  const pub = path.join(__dirname, '..', '..', 'public');
  const cel = fs.readFileSync(path.join(pub, 'conejo-prueba', 'index.html'), 'utf8');
  const pan = fs.readFileSync(path.join(pub, 'conejo-pantalla', 'index.html'), 'utf8');
  // micrófono que queda encendido con un toque, pegado a la izquierda; los 5 botones de mirar a la derecha
  assert.match(cel, /id="micBtn"/);
  assert.match(cel, /#micBtn \{ position: absolute; left: 0;/);
  for (const m of ['der', 'izq', 'arriba', 'abajo', 'centro']) assert.match(cel, new RegExp(`data-m="${m}"`));
  // dedos con eventos táctiles (iPhone antiguos no tienen pointer events)
  assert.match(cel, /addEventListener\('touchmove'/);
  assert.match(cel, /\/api\/conejo\/lugar/);
  // la pantalla usa la ubicación y la guarda; las dos dibujan la pose con el mismo archivo
  assert.match(pan, /d\.s === 'lugar'/);
  assert.match(pan, /localStorage\.setItem\('conejo-lugar'/);
  assert.match(cel, /conejo-pantalla\/pose\.js/);
  assert.match(pan, /src="pose\.js"/);
});
