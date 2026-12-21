// Jueves de enero 2027 en Kennedy cerrados (orden de Code 0, pedido de Cote, 21 dic): ese día no se paga; se cierran
// una sola vez al arrancar, sin las personas de esos turnos, y los demás días y locales no cambian
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { startServer, ADMIN } = require('../helpers');

const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); });

test('programación: los jueves de enero 2027 en Kennedy quedan cerrados y sin personas', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'krb-prog-')), 'programacion.json');
  const turno = { abierto: true, dj: 'Oscar', cantante: 'Fer', animador: 'Gonzalo', camH: 'Caro', editor: 'Meni', show: { tipo: 'doble', nombre: 'Marc Anthony' } };
  fs.writeFileSync(file, JSON.stringify({ dias: {
    '2027-01-07': { MK: turno }, '2027-01-14': { MK: turno }, '2027-01-21': { MK: turno }, '2027-01-28': { MK: turno },
    '2027-01-08': { MK: { abierto: true, dj: 'Fer' }, FRIDA: { abierto: true, dj: 'Nico' } },
  } }));
  const srv = await startServer({ env: { PROG_FILE: file } });
  srvs.push(srv);
  const j = (m, p, b, t) => fetch(srv.url + p, { method: m, headers: { 'Content-Type': 'application/json', 'x-prog': t || '' }, body: b ? JSON.stringify(b) : undefined });
  const tok = (await (await j('POST', '/api/prog/login', ADMIN)).json()).token;
  const d = await (await j('GET', '/api/prog/mes?m=2027-01', null, tok)).json();
  const dia = (f) => d.fechas.find((x) => x.fecha === f).locales;
  for (const f of ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28']) {
    assert.equal(dia(f).MK.abierto, false, f);
    assert.equal(dia(f).MK.dj, undefined); assert.equal(dia(f).MK.cantante, undefined); assert.equal(dia(f).MK.show, undefined);
  }
  assert.equal(dia('2027-01-08').MK.dj, 'Fer'); assert.equal(dia('2027-01-08').FRIDA.dj, 'Nico');
  // una nota de enero que todavía trae turnos esos jueves no los vuelve a abrir (consejo, 21 dic)
  await j('POST', '/api/prog/importar', { mes: '2027-01', entretencion: 'Jue 7\nMK: Oscar - Fer - Gonzalo\nVie 8\nMK: Priss' }, tok);
  const d1 = await (await j('GET', '/api/prog/mes?m=2027-01', null, tok)).json();
  assert.equal(d1.fechas.find((x) => x.fecha === '2027-01-07').locales.MK.abierto, false);
  assert.equal(d1.fechas.find((x) => x.fecha === '2027-01-08').locales.MK.dj, 'Priss'); // la nota sí se cargó
  // una sola vez: si Cote vuelve a abrir un jueves, al reiniciar no se cierra de nuevo
  await j('POST', '/api/prog/celda', { fecha: '2027-01-14', local: 'MK', celda: { abierto: true, dj: 'Oscar' } }, tok);
  await srv.stop(); srvs.pop();
  const srv2 = await startServer({ env: { PROG_FILE: file } });
  srvs.push(srv2);
  const tok2 = (await (await fetch(srv2.url + '/api/prog/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ADMIN) })).json()).token;
  const d2 = await (await fetch(srv2.url + '/api/prog/mes?m=2027-01', { headers: { 'x-prog': tok2 } })).json();
  assert.equal(d2.fechas.find((x) => x.fecha === '2027-01-14').locales.MK.dj, 'Oscar');
});
