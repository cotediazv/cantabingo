// Horarios de la cartelera de Programación desde la GLOSA (Cote, 15 dic: los de enero eran los de noviembre; «la página de
// programación del sitio se tiene que regir siempre por mis horarios… si no se actualiza solo, hay que hacer que se
// actualice solo»). Mandan los de la pestaña del mes en la GLOSA; un mes sin horarios toma los del último mes que tenga.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer, ADMIN } = require('../helpers');

let resp = {};
const mock = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(resp)); });
const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); mock.close(); });

const NOVIEMBRE = `Horarios:
- Jueves: 19:00 Música / 20:00 Previa / 20:30 Bingo / 21:00 Stand Up / Karaoke 22:00 / 00:30 fiesta`;
const DIC = { pestana: 'DICIEMBRE26 MASTER TOTAL', cartelera: [], horarios: [
  { dia: 'JUEVES', hora: '19:00', actividad: 'MÚSICA Y VIDEOS' }, { dia: 'JUEVES', hora: '20:00', actividad: 'PREVIA' },
  { dia: 'JUEVES', hora: '20:20', actividad: 'BINGO' }, { dia: 'JUEVES', hora: '21:00', actividad: 'SHOW' },
  { dia: 'SABADO', hora: '21:00', actividad: 'SHOW' }] };
const ENE = { pestana: 'ENERO27 MASTER TOTAL', cartelera: [], horarios: [
  { dia: 'JUEVES', hora: '19:00', actividad: 'Música' }, { dia: 'JUEVES', hora: '20:00', actividad: 'Previa' },
  { dia: 'JUEVES', hora: '20:20', actividad: 'Noche de juegos' }, { dia: 'JUEVES', hora: '21:00', actividad: 'Doble' },
  { dia: 'JUEVES', hora: '22:00', actividad: 'Karaoke' }] };

test('programación: los horarios de la cartelera salen solos de la GLOSA, mes a mes', async () => {
  await new Promise((r) => mock.listen(0, r));
  resp = { ...DIC, meses: [DIC, { ...ENE, horarios: [] }] }; // enero todavía sin horarios en la GLOSA
  const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2026-12-15T15:00:00-03:00' } });
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  // la nota trae los horarios viejos de noviembre
  await j('POST', '/api/prog/horarios', { MK: NOVIEMBRE }, tok);
  const mk = async (mes) => (await (await fetch(`${srv.url}/api/prog/cartelera?m=${mes}`)).json()).locales.find((l) => l.local === 'MK').horarios;
  // diciembre: los de la GLOSA, con «Noche de juegos» en vez de «Bingo» (como en la Sala)
  let h = await mk('2026-12');
  assert.match(h, /- Jueves: 19:00 Música y videos \/ 20:00 Previa \/ 20:20 Noche de juegos \/ 21:00 Show/);
  assert.match(h, /- Sábado: 21:00 Show/);
  assert.doesNotMatch(h, /Stand Up|20:30/);
  // enero sin horarios propios en la GLOSA: los del último mes que tiene (diciembre), no los de noviembre de la nota
  h = await mk('2027-02');
  assert.match(h, /20:20 Noche de juegos/);
  assert.doesNotMatch(h, /Stand Up/);
  const d = await (await j('GET', '/api/prog/mes?m=2027-01', null, tok)).json();
  assert.equal(typeof d.fuente.MK, 'string');
  // la nota de noviembre sigue guardada aparte, para los locales sin horarios en la GLOSA
  assert.match(d.horariosNota.MK, /Stand Up/);
  // el archivo de la cartelera de diciembre lleva los horarios de la GLOSA
  const a = await (await j('GET', '/api/prog/archivos?m=2026-12', null, tok)).json();
  assert.match(a.cartelera, /MERCADO KENNEDY DICIEMBRE\nHorarios:\n- Jueves: 19:00 Música y videos/);
  // Cote escribe los de enero en la GLOSA: Programación los toma sola (sin pegar nada) apenas la lee
  resp = { ...DIC, meses: [DIC, ENE] };
  const srv2 = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2026-12-15T15:00:00-03:00' } });
  srvs.push(srv2);
  const h2 = (await (await fetch(`${srv2.url}/api/prog/cartelera?m=2027-01`)).json()).locales;
  // enero: manda la cartelera oficial de Cote (22 dic), aunque la GLOSA diga otra cosa
  assert.equal(h2.find((l) => l.local === 'MK').horarios, 'Horarios:\n- Viernes: 19:00 Música / 20:30 Previa / 21:00 Especial / 22:00 Karaoke\n- Sábado: 19:00 Música / 20:30 Previa / 21:00 Show (Tributo) / 22:00 Karaoke');
  assert.match(h2.find((l) => l.local === 'TOB').horarios, /19:30 Noche de juegos XL \/ 21:15 Karaoke \/ 22:30 Cierre/);
  assert.match(h2.find((l) => l.local === 'FRIDA').horarios, /Domingo «Tarde de juegos»: 13:30 Música \/ 14:15 Juegos de Frida \/ 16:15 Cierre/);
  // febrero, sin cartelera propia: los de la GLOSA de enero
  const f2 = (await (await fetch(`${srv2.url}/api/prog/cartelera?m=2027-02`)).json()).locales.find((l) => l.local === 'MK').horarios;
  assert.equal(f2, 'Horarios:\n- Jueves: 19:00 Música / 20:00 Previa / 20:20 Noche de juegos / 21:00 Doble / 22:00 Karaoke');
});

test('programación: la nota de la cartelera de un mes manda en los horarios de ese mes; Tobalaba sin «Noche de juegos» repetido', async () => {
  resp = { ...DIC, meses: [DIC] };
  const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2026-12-15T15:00:00-03:00' } });
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  await j('POST', '/api/prog/importar', { mes: '2027-03', cartelera: '03 CARTELERA MARZO 2027\n\nTOBALABA MARZO\n"Viernes entretenidos"\n- 18:30 Música / 19:30 Noche de juegos XL\n\nTOBALABA MARZO\nVier 05 - NOCHE DE JUEGOS XL Full premios\nRegistros en: x' }, tok);
  const c = (await (await fetch(`${srv.url}/api/prog/cartelera?m=2027-03`)).json()).locales.find((l) => l.local === 'TOB');
  assert.equal(c.horarios, '"Viernes entretenidos"\n- 18:30 Música / 19:30 Noche de juegos XL');
  assert.equal(c.dias[0].cartelera, 'NOCHE DE JUEGOS XL Full premios');
  // diciembre sigue con los de la GLOSA (la nota de marzo no los cambia)
  const dic = (await (await fetch(`${srv.url}/api/prog/cartelera?m=2026-12`)).json()).locales.find((l) => l.local === 'MK').horarios;
  assert.match(dic, /20:20 Noche de juegos/);
});

test('programación: el atajo guarda los horarios de la cartelera con la primera nota y aunque no cambien', async () => {
  const recibidos = [];
  const glosa = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); if (req.method === 'POST') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { recibidos.push(b); res.end(JSON.stringify({ ok: true, version: 16, nota: true })); }); return; } res.end(JSON.stringify({ ok: true, version: 15, filas: [] })); });
  await new Promise((r) => glosa.listen(0, r));
  resp = { ...DIC, meses: [DIC] };
  const srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, PROG_GLOSA_TEST_URL: `http://localhost:${glosa.address().port}/script`, KRB_FECHA: '2026-12-15T15:00:00-03:00' } });
  srvs.push(srv);
  try {
    const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
    const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
    await j('POST', '/api/prog/glosa/base', { mes: '2027-02' }, tok); // febrero ya está en la GLOSA: la primera nota es solo punto de partida
    const k = (await (await j('GET', '/api/prog/atajo', null, tok)).json()).url.split('k=')[1];
    const nota = '02 CARTELERA FEBRERO 2027\n\nMERCADO KENNEDY FEBRERO\nHorarios:\n- Viernes: 19:00 Música / 21:00 Especial\n\nKENNEDY FEBRERO\nVie 5 - Especial X\nRegistros en: x\n';
    assert.match(await (await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: nota })).text(), /punto de partida/);
    const mk = async () => (await (await fetch(`${srv.url}/api/prog/cartelera?m=2027-02`)).json()).locales.find((l) => l.local === 'MK').horarios;
    assert.equal(await mk(), 'Horarios:\n- Viernes: 19:00 Música / 21:00 Especial');
    // la misma nota otra vez: sigue mandando la cartelera
    await fetch(srv.url + `/api/prog/notas?k=${k}`, { method: 'POST', body: nota });
    assert.equal(await mk(), 'Horarios:\n- Viernes: 19:00 Música / 21:00 Especial');
  } finally { glosa.close(); }
});
