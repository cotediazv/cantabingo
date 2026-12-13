// Cabecera del modo OBS de krbstage.cl (?obs=1#pantallas-<local>): qué día de la cartelera muestra.
// Cote, 13 dic: el viernes 11 el GC de OBS de Tobalaba decía «Próximo: Viernes 4», porque la cartelera se había leído
// una semana antes y el día se elegía con la marca «today» de esa lectura. Ahora se elige por la fecha de hoy.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', '..', 'krbstage-web', 'index.html'), 'utf8');
const src = html.slice(html.indexOf('// INICIO progDia'), html.indexOf('// FIN progDia'));
const progDia = new Function(`${src}; return progDia;`)();
const dia = (y, m, d) => Date.UTC(y, m - 1, d);
const h = [{ time: '18:30', label: 'MÚSICA' }];

// La cartelera que se leyó el jueves 3 dic (con su marca «today» de ese día) y la del 11 dic
const vieja = [
  { day: 'JUEVES', date: 3, month: 12, today: true, show: '', hours: h },
  { day: 'VIERNES', date: 4, month: 12, today: false, show: 'ESPECIAL ROCK 90S (CARLOS CLEAVER)', hours: h },
  { day: 'VIERNES', date: 11, month: 12, today: false, show: 'ESPECIAL DIVAS LATINAS (NURYS FELIZOLA)', hours: h },
  { day: 'VIERNES', date: 18, month: 12, today: false, show: 'ROCK A LA CARTA (NANO)', hours: h },
];

test('web OBS: el viernes 11 muestra el viernes 11, aunque la cartelera se haya leído el jueves 3', () => {
  const r = progDia(vieja, dia(2026, 12, 11));
  assert.strictEqual(r.hoy, true);
  assert.strictEqual(r.d.date, 11);
});

test('web OBS: un día sin función muestra el próximo que viene, nunca uno que ya pasó', () => {
  const r = progDia(vieja, dia(2026, 12, 12));
  assert.strictEqual(r.hoy, false);
  assert.strictEqual(r.d.date, 18);
  assert.strictEqual(progDia(vieja.slice(0, 2), dia(2026, 12, 11)), null);
});

test('web OBS: cambio de año (diciembre → enero)', () => {
  const w = [{ day: 'VIERNES', date: 26, month: 12, hours: h }, { day: 'VIERNES', date: 2, month: 1, hours: h }];
  assert.strictEqual(progDia(w, dia(2026, 12, 28)).d.date, 2);
  assert.strictEqual(progDia(w, dia(2027, 1, 2)).hoy, true);
});

test('web OBS: la cartelera se vuelve a leer sola mientras la página está abierta', () => {
  assert.match(html, /relojVisor=setInterval\(/);
  assert.doesNotMatch(html, /dHoy=w\.find\(d=>d\.today\)/);
});
