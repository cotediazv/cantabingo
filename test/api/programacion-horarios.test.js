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
  h = await mk('2027-01');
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
  const h2 = (await (await fetch(`${srv2.url}/api/prog/cartelera?m=2027-01`)).json()).locales.find((l) => l.local === 'MK').horarios;
  assert.equal(h2, 'Horarios:\n- Jueves: 19:00 Música / 20:00 Previa / 20:20 Noche de juegos / 21:00 Doble / 22:00 Karaoke');
});
