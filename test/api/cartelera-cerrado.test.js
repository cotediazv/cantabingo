// Día cerrado en la cartelera (Cote por Duet, 19 dic: «Desde el momento que dice cerrado, no hay que mostrar esa información,
// pues. Hay que arreglarlo porque si pone cartelera va a empezar a mostrar como que el local estuviera abierto»): el 24 y el 25
// de diciembre (cerrados en Programación) no salen en la cartelera, en todos los locales. Cote por Duet, 19 dic (después): «te dije
// que no dijera cerrado, que no saliera simplemente»: ya no salen como «CERRADO».
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startServer } = require('../helpers');

let resp = {};
const mock = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(resp)); });
let srv;
after(async () => { if (srv) await srv.stop(); mock.close(); });
const horarios = [{ dia: 'JUEVES', hora: '19:00', actividad: 'Música y videos' }, { dia: 'VIERNES', hora: '19:00', actividad: 'Música y videos' }, { dia: 'SABADO', hora: '21:00', actividad: 'Show' }];

test('el 24 y el 25 de diciembre no salen: ni en la semana (ni «CERRADO») ni en la cartelera del mes', async () => {
  await new Promise((r) => mock.listen(0, r));
  resp = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios, cartelera: [{ dia: 'JUEVES 24', show: 'SHOW DE NAVIDAD' }, { dia: 'SABADO 26', show: 'DOBLE DE LUIS MIGUEL' }] };
  srv = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2026-12-22T15:00:00-03:00' } });
  // dos veces: recién arrancado (programacion.json todavía sin guardar) y después de que Programación guarda sus datos (300 ms
  // después de arrancar); antes fallaba solo a veces, según cuál de los dos casos tocaba (el jueves 24 salía en Tobalaba y Frida)
  for (const espera of [0, 1500]) for (const v of ['kennedy', 'tobalaba', 'frida']) {
    if (espera && v === 'kennedy') await new Promise((r) => setTimeout(r, espera));
    const c = await srv.ok('GET', `/api/light/cartelera?local=${v}`);
    const dia = (n) => c.week.find((d) => d.date === n && d.month === 12);
    assert.ok(!dia(24) && !dia(25), `${v}: el 24 y el 25 no salen en la semana`);
    assert.ok(!c.week.some((d) => d.cerrado || /CERRADO/.test(d.show)), `${v}: nada dice CERRADO`);
    assert.ok(!c.month.some((m) => m.date === 24 || m.date === 25), `${v}: el 24 y el 25 no salen en la cartelera del mes`);
    const d26 = dia(26); assert.ok(d26 && !d26.cerrado && d26.hours.length, `${v}: el 26 sigue normal`);
  }
  const k = await srv.ok('GET', '/api/light/cartelera?local=kennedy');
  assert.ok(!k.week.some((d) => d.date === 24 && d.month === 12)); // aunque la GLOSA traiga show y horarios ese día
});

// Cote por Duet, 19 dic: «En la info general, cuando dice, por ejemplo, el show de hoy, debería aparecer el GC con el artista,
// con la foto»: en la rotación de «Información», el «Show de hoy» sale con el GC en vivo del show (gvHTML), como en «Show»
test('Información: el «Show de hoy» sale con el GC del show (artista y foto)', () => {
  const ui = require('fs').readFileSync(require('path').join(__dirname, '../../public/light-ui.js'), 'utf8');
  const i = ui.indexOf("} else if (stage === 'info') {"); const f = ui.indexOf("} else if (stage === 'cartelera') {");
  assert.ok(i > 0 && f > i);
  assert.match(ui.slice(i, f), /if \(title === '⭐ Show de hoy' && t2on\(\)\) \{\s+\/\/[^\n]*\n[^\n]*\n\s+box\.innerHTML = gvHTML\(c, st\.venue\);/);
});

// Cote por Duet, 19 dic: «Todavía no hay que mostrar enero»: la semana se queda en el mes en curso (con
// CARTELERA_MES_SIGUIENTE=1 vuelve a seguir con el mes siguiente, como desde el 27 nov)
test('la cartelera de la semana no muestra enero todavía', async () => {
  resp = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios, cartelera: [{ dia: 'SABADO 26', show: 'DOBLE DE LUIS MIGUEL' }] };
  const s2 = await startServer({ env: { GLOSA_TEST_URL: `http://localhost:${mock.address().port}/glosa`, KRB_FECHA: '2026-12-26T15:00:00-03:00' } });
  try {
    const c = await s2.ok('GET', '/api/light/cartelera?local=kennedy');
    assert.ok(c.week.length > 0); assert.ok(c.week.every((d) => d.month === 12), JSON.stringify(c.week.map((d) => [d.date, d.month])));
  } finally { await s2.stop(); }
});
