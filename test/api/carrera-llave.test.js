// El QR del animador (Cote, 26 dic: «si tenemos 4 confirmados y necesito 5, yo poder con el QR agregar a alguien
// manualmente»): carreraLlave(token) deja a esa persona de piloto directo, sin sorteo y ya confirmada, en el primer lugar
// libre. Se prueba el módulo directo (el QR que la llama está en la rama claude/inscripciones).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');
const express = require('express');

test('carreraLlave: entra directo como piloto confirmado en el primer lugar libre; con 5, no', () => {
  const app = express();
  const players = { a: { name: 'ANA' }, b: { name: 'BETO' }, c: { name: 'CATA' }, d: { name: 'DANI' }, e: { name: 'ELI' }, f: { name: 'FELI' } };
  const db = {};
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'llave-'));
  const api = require('../../carrera.js')({ dir, app, db, save: () => {}, requireAdmin: (q, r, n) => n(), fail: (res, c, m) => res.status(c).json({ error: m }), setStage: () => {}, findPlayer: (sid, t) => players[t], playersOf: () => players, momento: () => {} });
  assert.equal(typeof api.carreraLlave, 'function');
  assert.equal(app.locals.carreraLlave, api.carreraLlave, 'también en app.locals, para la entrada del QR');
  assert.ok(api.carreraLlave('zz').error, 'quien no está en la sala, no');
  const tokens = ['a', 'b', 'c', 'd'];
  db.carrera.riders = tokens.map((t, i) => ({ token: t, name: players[t].name, horse: i, out: false, adv: 0, wins: 0, pts: 0, ok: true }));
  const r = api.carreraLlave('e');
  assert.deepEqual(r, { ok: true, horse: 4 }, 'entra en el primer lugar libre');
  const e = db.carrera.riders.find((x) => x.token === 'e');
  assert.equal(e.ok, true, 'ya confirmado'); assert.equal(e.name, 'ELI');
  assert.equal(db.carrera.riders.length, 5);
  assert.deepEqual(api.carreraLlave('e'), { ok: true, horse: 4 }, 'si ya es piloto, queda igual');
  assert.ok(api.carreraLlave('f').error, 'con 5 pilotos ya no entra nadie');
  db.carrera.phase = 'race';
  assert.ok(api.carreraLlave('f').error, 'con la carrera empezada, no');
});
