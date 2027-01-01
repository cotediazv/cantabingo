// Flyers de enero 2027 para «Poner cartelera» (historias finales de la página «Aprobación de flyers»: Kennedy 9 fechas, Frida
// 4 viernes, Canta y Gana los sábados y Tarde de juegos los domingos; Tobalaba, las 4 historias finales que Cote cerró el 1 ene,
// 12:58: «Dale. Súbelas.») y GC en vivo de enero con los diseños aprobados (Cote por Duet, 31 dic y 1 ene): las tres líneas, la
// foto y el panel de cada show.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { startServer, sleep } = require('../helpers');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'public', 'flyers', '2027-01');
const KENNEDY = ['02_mercado-kennedy_tributo-a-aerosmith', '08_mercado-kennedy_especial-balada-italiana', '09_mercado-kennedy_tributo-a-julieta-venegas',
  '15_mercado-kennedy_especial-salsa', '16_mercado-kennedy_tributo-a-creedence', '22_mercado-kennedy_especial-90s', '23_mercado-kennedy_tributo-a-cranberries',
  '29_mercado-kennedy_especial-70s-y-onda-disco', '30_mercado-kennedy_tributo-a-gipsy-kings'];
const FRIDA = ['08_frida-kahlo_doble-de-marc-anthony', '15_frida-kahlo_doble-de-celia-cruz', '22_frida-kahlo_doble-de-thalia', '29_frida-kahlo_doble-de-selena',
  ...['02', '09', '16', '23', '30'].map((d) => `${d}_frida-kahlo_canta-y-gana`), ...['03', '10', '17', '24', '31'].map((d) => `${d}_frida-kahlo_tarde-de-juegos`)];
const TOBALABA = ['08_tobalaba_especial-rock-latino', '15_tobalaba_especial-rock-90s', '22_tobalaba_especial-pop-latino', '29_tobalaba_especial-hits-2000'];
const nombre = (x) => `2027-01-${x}_historia.jpg`;

test('flyers de enero: los de Kennedy, Frida y Tobalaba, con el nombre correcto, JPG 1080x1920', () => {
  const hay = fs.readdirSync(DIR);
  for (const x of [...KENNEDY, ...FRIDA, ...TOBALABA]) {
    const f = nombre(x);
    assert.ok(hay.includes(f), `falta ${f}`);
    const b = fs.readFileSync(path.join(DIR, f));
    assert.equal(b[0], 0xff); assert.equal(b[1], 0xd8); // JPG
    assert.ok(b.length < 700 * 1024, `${f} pesa ${b.length}`); // tal cual vienen (las de Tobalaba, unos 650 KB, sin retocar)
    // alto y ancho del JPG (marcador SOF)
    let i = 2, wh = null;
    while (i < b.length && !wh) { const m = b[i + 1]; const len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) wh = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + len; }
    assert.deepEqual(wh, [1080, 1920], f);
  }
  assert.equal(hay.filter((f) => /_mercado-kennedy_.+_historia\.jpg$/.test(f)).length, 9);
  assert.equal(hay.filter((f) => /_frida-kahlo_.+_historia\.jpg$/.test(f)).length, 14);
  assert.deepEqual(hay.filter((f) => /_tobalaba_/.test(f)), TOBALABA.map(nombre));
  assert.deepEqual(hay.filter((f) => !/^2027-01-\d{2}_(mercado-kennedy|frida-kahlo|tobalaba)_[a-z0-9-]+_historia\.jpg$/.test(f)), []);
});

test('GC en vivo de enero: fotos y piezas del diseño en el sitio', () => {
  const g = path.join(ROOT, 'public', 'gc-vivo');
  for (const f of ['foto/2027-01-22_frida_doble-de-thalia.png', 'foto/2027-01-08_tobalaba_especial-rock-latino.png', 'foto/2027-01-15_tobalaba_especial-rock-90s.png',
    'foto/2027-01-22_tobalaba_especial-pop-latino.png', 'foto/2027-01-29_tobalaba_especial-hits-2000.png', 'panel-kennedy.jpg', 'panel-frida.jpg', 'panel-frida-c.jpg',
    'panel-frida-m.jpg', 'panel-tobalaba.jpg', 'krb-gc.png', 'logo-tobalaba.png']) assert.ok(fs.existsSync(path.join(g, f)), `falta ${f}`);
  const png = fs.readFileSync(path.join(g, 'foto/2027-01-22_frida_doble-de-thalia.png'));
  assert.equal(png.toString('ascii', 1, 4), 'PNG'); assert.equal(png[25], 6); // PNG con transparencia (RGBA)
  assert.ok(png.length < 700 * 1024);
});

// La GLOSA sin pestaña de enero: manda la cartelera de enero cargada (ENE27); con otra cosa ese día, el GC no usa lo aprobado
let glosa = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios: [], cartelera: [] };
const mock = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(glosa)); });
const srvs = [];
after(async () => { for (const s of srvs) await s.stop(); mock.close(); });
const data = () => ({ projects: {}, sessions: {}, fondoAuto: { 'kennedy:ini': 'x', 'frida:ini': 'x', 'tobalaba:ini': 'x' } });
const cartelera = async (local, fecha, hora = '21:30') => {
  if (!mock.listening) await new Promise((r) => mock.listen(0, r));
  const s = await startServer({ data: data(), env: { KRB_FECHA: `${fecha}T${hora}:00-03:00`, GLOSA_TEST_URL: `http://localhost:${mock.address().port}/g` } });
  srvs.push(s);
  await sleep(300);
  const [c, fl] = [await s.ok('GET', `/api/light/cartelera?local=${local}`), await s.ok('GET', `/api/canal/flyers?local=${local}`)];
  await s.stop(); srvs.pop();
  return { c, fl };
};

test('GC en vivo de enero: Kennedy con las tres líneas aprobadas y su foto; «Poner cartelera» tiene sus 9 flyers', async () => {
  const { c, fl } = await cartelera('kennedy', '2027-01-09');
  assert.deepEqual(c.gc, { arriba: 'Tributo a', nombre: 'Julieta Venegas', abajo: 'por Dana Sánchez junto a Kararock Band' });
  assert.match(c.foto, /^\/gc-vivo\/foto\/2027-01-09_kennedy_tributo-a-julieta-venegas\.png\?v=\d+$/);
  const ene = fl.flyers.filter((x) => x.fecha.startsWith('2027-01'));
  assert.deepEqual(ene.map((x) => path.basename(x.url)), KENNEDY.map(nombre));
});

test('GC en vivo de enero: Frida, Tarde de juegos con los conejos y Thalía con su foto', async () => {
  let { c, fl } = await cartelera('frida', '2027-01-03', '15:00');
  assert.equal(c.gc.nombre, 'Tarde de juegos en Frida Kahlo'); assert.equal(c.gc.panel, 'm');
  assert.equal(c.gc.lista, 'El Bingo · El Rosko · El Festival · Las 500 Millas · ¿Quién quiere ser ganador?');
  assert.equal(fl.flyers.filter((x) => x.fecha.startsWith('2027-01')).length, 14);
  ({ c } = await cartelera('frida', '2027-01-22'));
  assert.deepEqual(c.gc, { arriba: 'Doble de', nombre: 'Thalía', abajo: 'por Fresia Casas' });
  assert.match(c.foto, /^\/gc-vivo\/foto\/2027-01-22_frida_doble-de-thalia\.png\?v=\d+$/);
  ({ c } = await cartelera('frida', '2027-01-02'));
  assert.deepEqual(c.gc, { arriba: '', nombre: 'Canta y Gana', abajo: 'La lotería del despecho', panel: 'c' });
});

test('GC en vivo de enero: Tobalaba con los títulos, las fotos nuevas y «Muchos premios»; sus 4 flyers de enero', async () => {
  const { c, fl } = await cartelera('tobalaba', '2027-01-15', '23:00');
  assert.deepEqual(c.gc, { arriba: 'Noche de juegos XL +', nombre: 'Especial rock 90{s}', abajo: 'Muchos premios' });
  assert.match(c.foto, /^\/gc-vivo\/foto\/2027-01-15_tobalaba_especial-rock-90s\.png\?v=\d+$/);
  assert.deepEqual(fl.flyers.filter((x) => x.fecha.startsWith('2027-01')).map((x) => path.basename(x.url)), TOBALABA.map(nombre));
});

test('GC en vivo de enero: si la cartelera cambia el show de ese día, no se usan las líneas aprobadas', async () => {
  glosa = { pestana: 'ENERO27 MASTER TOTAL', horarios: [], cartelera: [{ dia: 'SABADO 9', show: 'TRIBUTO A SODA STEREO "X"' }] };
  const { c } = await cartelera('kennedy', '2027-01-09');
  glosa = { pestana: 'DICIEMBRE26 MASTER TOTAL', horarios: [], cartelera: [] };
  assert.match(c.show, /SODA STEREO/);
  assert.equal(c.gc, null);
});
