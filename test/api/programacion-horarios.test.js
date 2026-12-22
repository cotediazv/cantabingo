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
  assert.equal(h2.find((l) => l.local === 'MK').horarios, 'Horarios:\n- Viernes: 19:00 Música / 20:30 Previa / 21:00 Especial / 22:00 Karaoke\n- Sábado: 19:00 Música / 20:30 Previa / 21:00 Tributo / 22:00 Karaoke');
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

test('la Sala toma los horarios de la cartelera de Programación (Cote, 22 dic: «la cartelera es lo oficial»); tildes de enero', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-')), 'programacion.json');
  fs.writeFileSync(file, JSON.stringify({ dias: { '2027-01-08': { MK: { abierto: true, show: { tipo: 'otro', nombre: 'Especial Balada Italiana por Matias Fajardo' } } }, '2027-01-15': { MK: { abierto: true, show: { tipo: 'otro', nombre: 'Especial Salsa', artista: 'Miguel Angel Caballero' } } } } }));
  // la GLOSA dice otra cosa para el sábado (y no trae el viernes): manda la cartelera
  const ENEg = { pestana: 'ENERO27 MASTER TOTAL', cartelera: [{ dia: 'SABADO 9', show: 'JULIETA VENEGAS' }], horarios: [{ dia: 'SABADO', hora: '20:00', actividad: 'OTRA COSA' }, { dia: 'JUEVES', hora: '20:20', actividad: 'BINGO' }] };
  resp = { ...ENEg, meses: [ENEg] };
  const srv = await startServer({ env: { PROG_FILE: file, GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2027-01-07T15:00:00-03:00' } });
  srvs.push(srv);
  const c = await (await fetch(`${srv.url}/api/light/cartelera?local=kennedy`)).json();
  const dia = (d) => c.week.find((w) => w.date === d);
  assert.deepEqual(dia(8).hours.map((h) => `${h.time} ${h.label}`), ['19:00 MÚSICA', '20:30 PREVIA', '21:00 ESPECIAL', '22:00 KARAOKE']);
  assert.deepEqual(dia(9).hours.map((h) => `${h.time} ${h.label}`), ['19:00 MÚSICA', '20:30 PREVIA', '21:00 TRIBUTO', '22:00 KARAOKE']);
  const t = await (await fetch(`${srv.url}/api/light/cartelera?local=tobalaba`)).json();
  assert.deepEqual(t.week.find((w) => w.date === 8).hours.map((h) => h.time), ['18:30', '19:00', '19:30', '21:15', '22:30']);
  // tildes (Code 0, 22 dic)
  const p = (await (await fetch(`${srv.url}/api/prog/cartelera?m=2027-01`)).json()).locales.find((l) => l.local === 'MK').dias;
  assert.match(p.find((x) => x.fecha === '2027-01-08').cartelera, /Matías Fajardo/);
  assert.equal(p.find((x) => x.fecha === '2027-01-15').artista, 'Miguel Ángel Caballero');
});

test('horarios de la cartelera: días abreviados, varios días en una línea y «/» sin espacios; tildes en mayúsculas y al volver a pegar', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-')), 'programacion.json');
  fs.writeFileSync(file, JSON.stringify({ unaVez: { horariosEnero27: true }, horariosCartelera: { '2027-03': { MK: 'Horarios:\n- Vie: 19:00 Música/20:00 Previa\n- Sáb. 18:00 Música / 21:00 Show\n- Jueves y Domingo: 13:30 Música / 15:00 Karaoke' } }, dias: { '2027-01-08': { MK: { abierto: true, show: { tipo: 'otro', nombre: 'ESPECIAL POR MATIAS SOTO', persona: 'Matias Soto', artista: 'Matias Soto' } } }, '2026-12-04': { MK: { abierto: true, show: { tipo: 'otro', nombre: 'ESPECIAL POR MATIAS SOTO' } } } } }));
  const srv = await startServer({ env: { PROG_FILE: file, KRB_FECHA: '2027-03-03T15:00:00-03:00' } });
  srvs.push(srv);
  const c = await (await fetch(`${srv.url}/api/light/cartelera?local=kennedy`)).json();
  const h = (d) => (c.week.find((w) => w.date === d) || {}).hours.map((x) => `${x.time} ${x.label}`);
  assert.deepEqual(h(4), ['13:30 MÚSICA', '15:00 KARAOKE']); // jueves
  assert.deepEqual(h(5), ['19:00 MÚSICA', '20:00 PREVIA']); // vie abreviado, «/» sin espacios
  assert.deepEqual(h(6), ['18:00 MÚSICA', '21:00 SHOW']); // «Sáb.» abreviado
  assert.deepEqual(h(7), ['13:30 MÚSICA', '15:00 KARAOKE']); // domingo, en la misma línea que el jueves
  assert.equal(c.horasRespaldo, false);
  const dia = async (m, f) => (await (await fetch(`${srv.url}/api/prog/cartelera?m=${m}`)).json()).locales.find((l) => l.local === 'MK').dias.find((x) => x.fecha === f);
  assert.match((await dia('2027-01', '2027-01-08')).cartelera, /MATÍAS SOTO/);
  assert.match((await dia('2026-12', '2026-12-04')).cartelera, /MATIAS SOTO/); // otros meses no se tocan (consejo)
  const d = JSON.parse(fs.readFileSync(file, 'utf8')).dias['2027-01-08'].MK.show;
  assert.equal(d.persona, 'Matias Soto'); // a quién se paga, sin cambios
});

test('enero ya cargado con «Show (Tributo)» pasa a «21:00 Tributo» (Code 0, 22 dic)', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-')), 'programacion.json');
  fs.writeFileSync(file, JSON.stringify({ unaVez: { horariosEnero27: true }, horariosCartelera: { '2027-01': { MK: 'Horarios:\n- Sábado: 19:00 Música / 20:30 Previa / 21:00 Show (Tributo) / 22:00 Karaoke' } } }));
  const srv = await startServer({ env: { PROG_FILE: file, KRB_FECHA: '2027-01-05T15:00:00-03:00' } });
  srvs.push(srv);
  const mk = (await (await fetch(`${srv.url}/api/prog/cartelera?m=2027-01`)).json()).locales.find((l) => l.local === 'MK').horarios;
  assert.equal(mk, 'Horarios:\n- Sábado: 19:00 Música / 20:30 Previa / 21:00 Tributo / 22:00 Karaoke');
});

test('bandas de los tributos de Kennedy en enero 2027 (Code 0 por Cote, 22 dic)', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-')), 'programacion.json');
  fs.writeFileSync(file, JSON.stringify({ dias: { '2027-01-16': { MK: { abierto: true, show: { tipo: 'tributo', nombre: 'Creedence', persona: 'Pago X' } } }, '2027-01-09': { MK: { abierto: true, show: { tipo: 'tributo', nombre: 'Otro', artista: '', persona: 'Dana Sanchez' } } }, '2027-01-02': { MK: { abierto: true, show: { tipo: 'tributo', nombre: 'Aerosmith' } } } } }));
  const srv = await startServer({ env: { PROG_FILE: file, KRB_FECHA: '2027-01-05T15:00:00-03:00' } });
  srvs.push(srv);
  const dias = (await (await fetch(`${srv.url}/api/prog/cartelera?m=2027-01`)).json()).locales.find((l) => l.local === 'MK').dias;
  const d = (f) => dias.find((x) => x.fecha === f);
  assert.equal(d('2027-01-16').artista, 'Creedence Show');
  assert.equal(d('2027-01-16').cartelera, 'Tributo a Creedence'); // la cartelera pública no cambia
  assert.equal(d('2027-01-09').artista, ''); // si el tributo no es el de la lista, no se toca
  assert.equal(d('2027-01-02').artista, 'Crazy');
  await new Promise((r) => setTimeout(r, 600)); // el guardado espera 300 ms
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).dias['2027-01-09'].MK.show.persona, 'Danna Sánchez'); // «Danna» con dos N (Cote, 22 dic)
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).dias['2027-01-16'].MK.show.persona, 'Pago X'); // a quién se paga, igual
});

test('«Noche de Divas» no sale en ningún lado (Cote por Code 0, 22 dic)', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-')), 'programacion.json');
  fs.writeFileSync(file, JSON.stringify({ unaVez: { horariosEnero27: true, viernesFrida27: true }, horariosCartelera: { '2027-01': { FRIDA: 'Horarios:\n- Viernes «Noche de Divas»: 19:00 Música / 21:00 Dobles\n- Sábado «Canta y Gana»: 19:00 Música' } }, dias: { '2027-01-08': { FRIDA: { abierto: true, show: { tipo: 'otro', nombre: 'NOCHE DE DIVAS + Doble de Celia Cruz' } } }, '2027-01-15': { FRIDA: { abierto: true, show: { tipo: 'otro', nombre: 'Noche de Divas: Doble de Yuri' } } }, '2027-01-22': { FRIDA: { abierto: true, show: { tipo: 'otro', nombre: 'Noche de Divas', persona: 'Pago Y', monto: 1000 } } }, '2027-01-29': { FRIDA: { abierto: true, show: { tipo: 'otro', nombre: 'NOCHE DE DIVAS "ANA"' } } }, '2027-01-01': { FRIDA: { abierto: true, show: { tipo: 'doble', nombre: 'Noche de Divas' } } }, '2027-01-02': { FRIDA: { abierto: true, show: { tipo: 'otro', nombre: 'Noche de Divas', artista: 'Ana' } } }, '2027-01-03': { FRIDA: { abierto: true, show: { tipo: 'doble', nombre: 'Noche de Divas', artista: 'Bea' } } } } }));
  const srv = await startServer({ env: { PROG_FILE: file, KRB_FECHA: '2027-01-05T15:00:00-03:00' } });
  srvs.push(srv);
  const r = await (await fetch(`${srv.url}/api/prog/cartelera?m=2027-01`)).text();
  assert.doesNotMatch(r, /divas/i);
  const fr = JSON.parse(r).locales.find((l) => l.local === 'FRIDA');
  assert.equal(fr.horarios, 'Horarios:\n- Viernes: 19:00 Música / 21:00 Dobles\n- Sábado «Canta y Gana»: 19:00 Música');
  assert.equal(fr.dias.find((x) => x.fecha === '2027-01-08').cartelera, 'Doble de Celia Cruz');
  assert.equal(fr.dias.find((x) => x.fecha === '2027-01-15').cartelera, 'Doble de Yuri');
  assert.equal(fr.dias.find((x) => x.fecha === '2027-01-29').cartelera, 'ANA'); // sin «Noche de Divas» ni comillas
  assert.equal(fr.dias.find((x) => x.fecha === '2027-01-22').cartelera, 'Viernes');
  assert.equal(fr.dias.find((x) => x.fecha === '2027-01-01').cartelera, 'Viernes'); // también si se guardó como doble
  assert.equal(fr.dias.find((x) => x.fecha === '2027-01-02').cartelera, 'Ana'); // con artista, sale el artista sin marcas (consejo)
  assert.equal(fr.dias.find((x) => x.fecha === '2027-01-03').cartelera, 'Bea'); // también en un doble // se llamaba solo así: se ve «Viernes»
  await new Promise((r) => setTimeout(r, 600));
  const g = JSON.parse(fs.readFileSync(file, 'utf8')).dias['2027-01-22'].FRIDA.show; // y no se borra: sigue su pago
  assert.equal(g.persona, 'Pago Y'); assert.equal(g.monto, 1000); assert.ok(g.nombre);
  const sala = await (await fetch(`${srv.url}/api/light/cartelera?local=frida`)).text();
  assert.doesNotMatch(sala, /divas/i);
});

test('viernes de Frida en enero 2027: sin cierre ni «Karaoke y fiesta» (Cote por Code 0, 22 dic)', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-')), 'programacion.json');
  fs.writeFileSync(file, JSON.stringify({ unaVez: { horariosEnero27: true }, horariosCartelera: { '2027-01': { FRIDA: 'Horarios:\n- Viernes «Noche de Divas»: 19:00 Música / 19:30 Previa en vivo + karaoke / 21:00 Dobles / 22:00 Karaoke y Fiesta / 00:00 Cierre\n- Sábado «Canta y Gana»: 19:00 Música / 19:30 Previa en vivo / 20:00 Juegos y despecho / 22:00 Karaoke y Fiesta / 00:00 Cierre\n- Domingo «Tarde de juegos»: 13:30 Música' } } }));
  const srv = await startServer({ env: { PROG_FILE: file, KRB_FECHA: '2027-01-05T15:00:00-03:00' } });
  srvs.push(srv);
  const fr = (await (await fetch(`${srv.url}/api/prog/cartelera?m=2027-01`)).json()).locales.find((l) => l.local === 'FRIDA');
  assert.equal(fr.horarios, 'Horarios:\n- Viernes: 19:00 Música / 19:30 Previa en vivo / 20:00 Karaoke / 21:00 Dobles / 22:00 Karaoke interactivo\n- Sábado «Canta y Gana»: 19:00 Música / 19:30 Previa en vivo / 20:00 Juegos y despecho / 22:00 Karaoke interactivo\n- Domingo «Tarde de juegos»: 13:30 Música');
  const sala = await (await fetch(`${srv.url}/api/light/cartelera?local=frida`)).json();
  const vie = sala.week.find((w) => w.date === 8);
  assert.deepEqual(vie.hours.map((h) => `${h.time} ${h.label}`.toUpperCase()), ['19:00 MÚSICA', '19:30 PREVIA EN VIVO', '20:00 KARAOKE', '21:00 DOBLES', '22:00 KARAOKE INTERACTIVO']);
});

test('la fiesta no se anuncia: «0:30 Fiesta» no sale de Programación ni de la Sala (Cote por Code 0, 22 dic)', async () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-')), 'programacion.json');
  fs.writeFileSync(file, JSON.stringify({ unaVez: { horariosEnero27: true }, horariosCartelera: { '2027-03': { MK: 'Horarios:\n- Viernes: 19:00 Música y videos / 20:30 Previa / 22:00 Karaoke / 0:30 Fiesta' } } }));
  const srv = await startServer({ env: { PROG_FILE: file, KRB_FECHA: '2027-03-03T15:00:00-03:00' } });
  srvs.push(srv);
  const mk = (await (await fetch(`${srv.url}/api/prog/cartelera?m=2027-03`)).json()).locales.find((l) => l.local === 'MK');
  assert.equal(mk.horarios, 'Horarios:\n- Viernes: 19:00 Música y videos / 20:30 Previa / 22:00 Karaoke');
  const sala = await (await fetch(`${srv.url}/api/light/cartelera?local=kennedy`)).json();
  assert.deepEqual(sala.week.find((w) => w.date === 5).hours.map((h) => h.time), ['19:00', '20:30', '22:00']);
});
