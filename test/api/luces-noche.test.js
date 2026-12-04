// Una noche de juegos en Mercado Kennedy contra un Dell simulado (orden de Cote por Code 0, 4 dic: «Se ponen a trabajar
// todos» en las luces; regla 2, «el juego siempre tiene preferencia»). Se juega como en el local (sala, karaoke, bingo
// con ganador, El Rosko con ganador, karaoke, show, cierre) y se mira exactamente qué avisos le llegan al Dell, en qué
// orden y con qué datos. Fuera de los juegos no llega nada; al dejar cada juego llega `juego_fin` para que el Dell
// vuelva a lo último que se apretó. Con LUCES_GUARDAR=<archivo> deja la secuencia en JSON (para la prueba de Code 4).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const { startServer, sleep } = require('../helpers');

let srv; let dell; const llegan = []; let t0 = 0;
before(async () => {
  dell = http.createServer((q, s) => {
    if (q.url.startsWith('/api/momento?')) {
      const u = new URL(q.url, 'http://dell');
      llegan.push({ ms: Date.now() - t0, nombre: u.searchParams.get('nombre'), datos: Object.fromEntries([...u.searchParams].filter(([k]) => !['nombre', 'sala', 'id', 't'].includes(k))), sala: u.searchParams.get('sala'), id: Number(u.searchParams.get('id')), t: Number(u.searchParams.get('t')), auth: q.headers.authorization });
    }
    s.writeHead(200, { 'content-type': 'application/json' }); s.end('{}');
  });
  await new Promise((r) => dell.listen(0, r));
  srv = await startServer({ env: { LUCES_URL: `http://localhost:${dell.address().port}`, LUCES_CLAVE: 'clave-luces', MOMENTOS_ESPERA_MAX: '150' } });
});
after(async () => { await srv.stop(); dell.close(); });

const nombres = () => llegan.map((m) => m.nombre);
// espera a que el Dell haya recibido `n` avisos (se mandan sin esperar respuesta)
const hasta = async (n) => { for (let i = 0; i < 100 && llegan.length < n; i++) await sleep(20); return nombres(); };
const quieto = async () => { await sleep(300); return nombres(); }; // y que no llegue nada más
const stage = (show) => srv.admin.post('/api/stage', { show });

test('luces: la secuencia real de una noche en Mercado Kennedy (bingo, El Rosko, ganador) contra un Dell simulado', async () => {
  t0 = Date.now();
  // 1) Previa: se abre la sala (único aviso fuera de los juegos) y el GC pasa por karaoke y show: no llega nada más
  const { project, sid } = await srv.openRoom({ theme: 'kennedy' });
  assert.deepEqual(await hasta(1), ['sala_abierta']);
  await stage('karaoke'); await stage('show'); await stage('insta'); await stage('none');
  assert.deepEqual(await quieto(), ['sala_abierta'], 'Previa, karaoke y show no mandan nada a las luces');

  // 2) Bingo: 5 números (la primera fila de Ana), ganadora, el animador confirma y, 9 s después (aquí acortado), el premio
  const ana = await srv.join(sid, 'ana', 'pérez');
  const live = srv.sse(`/api/sessions/${sid}/events?token=${ana.token}`); await live.next();
  await stage('bingo');
  for (const v of ana.cards[0].cells.slice(0, 5)) await srv.admin.post(`/api/sessions/${sid}/host/draw`, { value: v });
  await live.next((m) => m.celebrate); await live.close();
  await srv.admin.post(`/api/sessions/${sid}/host/confirmwin`);
  const bingo = ['bingo_numero', 'bingo_numero', 'bingo_numero', 'bingo_numero', 'bingo_numero', 'bingo_ganador_aparece', 'bingo_ganador_confirmado', 'premio_entrega'];
  assert.deepEqual((await hasta(1 + bingo.length)).slice(1), bingo);

  // 3) Entre juegos, karaoke: el bingo terminó → juego_fin (el Dell vuelve a lo último que apretó el DJ); el show, nada
  await stage('karaoke');
  assert.deepEqual((await hasta(10)).slice(-1), ['juego_fin']);
  assert.deepEqual(llegan[9].datos, { juego: 'bingo' });
  await stage('show');
  assert.equal((await quieto()).length, 10, 'un segundo cambio fuera de los juegos no repite el aviso');

  // 4) El Rosko: rosko en pantalla, pregunta, una pasa, la otra concursante juega, y Ana completa su rosko → ganadora
  const w = await srv.admin.post('/api/wheels', { players: ['ana', 'beto'], letters: 'ABCDE', seconds: 60 });
  const act = (action, b = {}) => srv.admin.post(`/api/wheels/${w.id}/act`, { action, ...b });
  await act('show'); await act('start'); await act('hit'); await act('pass'); // Ana: A correcta, pasa en la B
  await act('start'); await act('miss'); // Beto: incorrecta en la A
  await act('start'); for (let i = 0; i < 4; i++) await act('hit'); // Ana: B, C, D y E → rosko completo
  const rosko = ['rosko_pantalla', 'rosko_pregunta', 'rosko_correcta', 'rosko_pasa', 'rosko_pregunta', 'rosko_incorrecta', 'rosko_pregunta', 'rosko_correcta', 'rosko_correcta', 'rosko_correcta', 'rosko_correcta', 'rosko_ganador', 'premio_entrega'];
  assert.deepEqual((await hasta(10 + rosko.length)).slice(10), rosko);

  // 5) Termina la noche de juegos: karaoke → juego_fin del Rosko; al cerrar la sala, sala_cerrada
  await stage('karaoke');
  await hasta(24);
  assert.deepEqual(llegan[23], { ...llegan[23], nombre: 'juego_fin', datos: { juego: 'rosko' } });
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  const todo = await hasta(25);
  assert.equal(todo[24], 'sala_cerrada');
  assert.equal((await quieto()).length, 25, 'nada más');

  // Cada aviso: con la clave en la cabecera (nunca en la dirección), sala=kennedy, id que sube de a uno y su hora
  for (const [i, m] of llegan.entries()) {
    assert.equal(m.auth, 'Bearer clave-luces'); assert.equal(m.sala, 'kennedy');
    assert.ok(m.t > 0); if (i) assert.equal(m.id, llegan[i - 1].id + 1);
  }
  if (process.env.LUCES_GUARDAR) {
    fs.writeFileSync(process.env.LUCES_GUARDAR, `${JSON.stringify({ que: 'Secuencia real de una noche en Mercado Kennedy, como la recibe el Dell (GET /api/momento). ms = milisegundos desde el comienzo de la prueba (la prueba corre más rápido que una noche real; el premio llega 9 s después del ganador en el local).', avisos: llegan.map(({ ms, nombre, datos }) => ({ ms, nombre, ...(Object.keys(datos).length ? { datos } : {}) })) }, null, 2)}\n`);
  }
  await srv.admin.del(`/api/projects/${project.id}`);
});

test('luces: una sala de otro local no manda nada al Dell', async () => {
  const antes = llegan.length;
  const { project, sid } = await srv.openRoom({ theme: 'frida' });
  await srv.admin.post(`/api/sessions/${sid}/host/draw`, {}); await stage('karaoke');
  await srv.admin.post(`/api/sessions/${sid}/host/close`);
  await srv.admin.del(`/api/projects/${project.id}`);
  assert.equal((await quieto()).length, antes);
});
