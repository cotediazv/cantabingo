// El conejo que habla en la pantalla (Cote por Code 0, 24 dic): el celular manda solo el movimiento de la boca y la pantalla
// lo recibe por su propio canal. Un solo celular a la vez; nada se guarda en los datos.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

test('conejo: la boca llega a la pantalla, un celular a la vez, y calla solo', async () => {
  const vivo = srv.sse('/api/conejo/vivo');
  const inicio = await vivo.next();
  assert.equal(inicio.h, 0);
  let r = await srv.admin.post('/api/conejo/boca', { id: 'cel1', conejo: 'rojo', habla: true, nivel: 0.7, ancho: 0.4 });
  assert.equal(r.pantallas, 1);
  const m = await vivo.next((x) => x.h === 1);
  assert.deepEqual(m, { h: 1, n: 0.7, a: 0.4, c: 'rojo' });
  // otro celular mientras el primero habla: no puede
  r = await srv.admin.call('POST', '/api/conejo/boca', { id: 'cel2', habla: true, nivel: 0.5 });
  assert.equal(r.status, 409);
  // valores fuera de rango y conejo desconocido
  await espera(60);
  await srv.admin.post('/api/conejo/boca', { id: 'cel1', conejo: 'nada', habla: true, nivel: 9, ancho: -3 });
  const m2 = await vivo.next((x) => x.n === 1);
  assert.equal(m2.c, 'rojo'); assert.equal(m2.a, 0);
  // sin datos por 1,2 s: la pantalla da por terminado el habla
  const calla = await vivo.next((x) => x.h === 0, 3000);
  assert.equal(calla.n, 0);
  // sin celular: error
  assert.equal((await srv.admin.call('POST', '/api/conejo/boca', { habla: true })).status, 400);
  // sin la clave del animador, nadie hace hablar al conejo (consejo, 24 dic)
  assert.equal((await srv.call('POST', '/api/conejo/boca', { id: 'x9', habla: true, nivel: 0.5 })).status, 401);
  await vivo.close();
  // nada queda guardado en los datos
  await espera(300);
  let datos = ''; try { datos = fs.readFileSync(srv.dataFile, 'utf8'); } catch { /* sin datos guardados */ }
  assert.ok(!/conejo/i.test(datos));
});

test('conejo: al soltar el botón, otro celular puede tomar la pantalla', async () => {
  await srv.admin.post('/api/conejo/boca', { id: 'a1', habla: true, nivel: 0.2 });
  assert.equal((await srv.admin.call('POST', '/api/conejo/boca', { id: 'b1', habla: true })).status, 409);
  await srv.admin.post('/api/conejo/boca', { id: 'a1', habla: false });
  const r = await srv.admin.call('POST', '/api/conejo/boca', { id: 'b1', habla: true, nivel: 0.3 });
  assert.equal(r.status, 200);
});

// Ubicar al conejo desde el celular en horizontal (Cote por Duet, 27 dic: «tomar el monito, agrandarlo, achicarlo… y
// desplazarlo»; «costado derecho, costado izquierdo, que mire para abajo, que mire para arriba, que mire para el centro»)
test('conejo: la pose llega a las pantallas, con clave y dentro de rango', async () => {
  const vivo = srv.sse('/api/conejo/vivo');
  await vivo.next();
  assert.equal((await srv.call('POST', '/api/conejo/pose', { x: 0.2, y: 0.9, a: 0.5, m: 'izq', v: 1 })).status, 401);
  const r = await srv.admin.post('/api/conejo/pose', { x: 0.2, y: 0.9, a: 0.5, m: 'izq', v: 1 });
  assert.equal(r.pantallas, 1);
  const m = await vivo.next((x) => x.p);
  assert.deepEqual(m.p, { x: 0.2, y: 0.9, a: 0.5, m: 'izq', v: 1 });
  await srv.admin.post('/api/conejo/pose', { x: 7, y: -2, a: 9, m: 'loco' });
  const m2 = await vivo.next((x) => x.p && x.p.x === 1);
  assert.deepEqual(m2.p, { x: 1, y: 0, a: 1.2, m: 'centro', v: 0 });
  await vivo.close();
  // una pantalla que se abre después recibe la última pose al conectarse
  const otra = srv.sse('/api/conejo/vivo');
  const p = await otra.next((x) => x.p);
  assert.equal(p.p.a, 1.2);
  await otra.close();
});
