// Sesión del animador (pedido de Cote, 25 nov, 26.1): el moderador pone una clave en el Centro de control; con ella el
// animador entra por /animador y maneja los juegos (recibe una sesión que sirve para los paneles).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

test('animador: sin clave no entra; con la clave del Centro de control sí, y maneja los paneles', async () => {
  let r = await srv.call('POST', '/api/animador/login', { clave: 'abcd' });
  assert.equal(r.status, 503);
  assert.equal((await srv.admin.get('/api/animador/clave')).hay, false);
  r = await srv.call('POST', '/api/animador/clave', { clave: 'abcd' }); // solo el moderador la pone
  assert.equal(r.status, 401);
  await srv.admin.post('/api/animador/clave', { clave: 'mesa-larga' });
  assert.equal((await srv.admin.get('/api/animador/clave')).hay, true);
  r = await srv.call('POST', '/api/animador/login', { clave: 'otra' });
  assert.equal(r.status, 401);
  const { token } = await srv.ok('POST', '/api/animador/login', { clave: 'mesa-larga' });
  const me = await srv.call('GET', '/api/me', undefined, { headers: { 'x-admin': token } });
  assert.equal(me.body.admin, true);
  const page = await fetch(`${srv.url}/animador`);
  const html = await page.text();
  assert.match(html, /manifest-animador\.webmanifest/);
  assert.match(html, /animador-ui\.js/);
});

// QR de la sala en el teléfono del animador (Cote, 26 dic): un componente común (app.js) que pone un QR chico abajo del
// panel, con «Agrandar imagen», solo en el modo animador y solo en El Rosko, ¿Quién quiere ser ganador?, El Festival,
// El objeto más extraño y el Grand Prix (por la dirección del panel, sin tocar carrera-ui.js); el bingo no lo lleva.
test('animador: QR de la sala abajo del panel en los 5 juegos, que se agranda; no en el bingo', async () => {
  const js = await (await fetch(`${srv.url}/app.js`)).text();
  assert.match(js, /window\.qrSala = /);
  const vm = require('vm');
  const m = js.match(/ {2}const GAMES = \[([\s\S]*?)\n {2}\];/);
  assert.ok(m, 'la lista de juegos del QR');
  const GAMES = vm.runInNewContext(`[${m[1]}]`);
  const gameOf = (hash) => { const g = GAMES.find(([re]) => re.test(hash)); return g ? g[1] : ''; };
  assert.equal(gameOf('#/ruedactl/abc'), 'El Rosko');
  assert.equal(gameOf('#/sorteoctl'), 'El Rosko');
  assert.equal(gameOf('#/sorteoctl/desafio'), '¿Quién quiere ser ganador?');
  assert.equal(gameOf('#/desafioctl'), '¿Quién quiere ser ganador?');
  assert.equal(gameOf('#/votoctl/festival'), 'El Festival');
  assert.equal(gameOf('#/votoctl/objeto'), 'El objeto más extraño');
  assert.equal(gameOf('#/carreractl'), 'Grand Prix');
  for (const h of ['#/juegos', '#/bingo', '#/anfitrion/x', '#/control', '#/enpiectl']) assert.equal(gameOf(h), '', h);
  assert.match(js, /Escanea el código QR con tu celular/);
  assert.match(js, /🔍 Agrandar imagen/);
  assert.match(js, /#\/jugar`/); // el QR entra a la sala
  // la imagen del QR de la sala sale del servidor
  const q = await fetch(`${srv.url}/api/qr?text=${encodeURIComponent(`${srv.url}/#/jugar`)}`);
  assert.equal(q.status, 200);
  assert.match(q.headers.get('content-type'), /image/);
  // el texto del celular para inscribirse está en un solo lugar
  assert.equal((js.match(/window\.INSC_TXT = /g) || []).length, 1);
  const raffleUi = await (await fetch(`${srv.url}/raffle-ui.js`)).text();
  assert.doesNotMatch(raffleUi, /Inscribirme/);
});
