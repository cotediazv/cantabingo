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

// Escena fija de un local (?obs=1&local=kennedy; Cote, 15 dic): el hueco de la cámara se abre desde la primera hora
// de hoy en la cartelera hasta la 1:00; el resto del tiempo muestra la pantalla horizontal del local
const enEvento = new Function(`${src}; return enEvento;`)();
const jue = [{ day: 'JUEVES', date: 17, month: 12, show: 'NOCHE DE JUEGOS', hours: [{ time: '20:00', label: 'PREVIA' }, { time: '19:00', label: 'MÚSICA Y VIDEOS' }, { time: '22:00', label: 'KARAOKE' }] }];
const hm = (h, m) => h * 60 + m;

test('web OBS escena fija: cámara desde la primera hora del día hasta la 1:00', () => {
  const d17 = dia(2026, 12, 17);
  assert.strictEqual(enEvento(jue, d17, hm(18, 59)), false);
  assert.strictEqual(enEvento(jue, d17, hm(19, 0)), true);
  assert.strictEqual(enEvento(jue, d17, hm(23, 30)), true);
  assert.strictEqual(enEvento(jue, d17, hm(24, 59)), true); // 00:59 (cuenta la noche del jueves)
  assert.strictEqual(enEvento(jue, d17, hm(25, 0)), false); // 01:00 vuelve la pantalla del local
  assert.strictEqual(enEvento(jue, dia(2026, 12, 16), hm(20, 0)), false); // día sin función
});

test('web OBS escena fija: el cambio va solo con ?local= y se puede probar con ?prueba=semana|evento', () => {
  assert.match(html, /const OBS_FIJO=MODO_OBS&&/);
  assert.match(html, /visor\.classList\.toggle\('obs-semana',!ev\)/);
  assert.match(html, /prueba=\(semana\|evento\)/);
});

test('web OBS escena de Kennedy: fuegos dorados, logo de Mercado Kennedy y hora de Chile', () => {
  assert.match(html, /if\(OBS_FIJO==='kennedy'\)\{obsFuegos\(/);
  assert.match(html, /<img class="vt-logo" src="logo-kennedy\.png"/);
  assert.match(html, /timeZone:'America\/Santiago',hour:'2-digit',minute:'2-digit'/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'krbstage-web', 'logo-kennedy.png')));
});

test('web OBS escena fija: la franja rota los shows que vienen con su GC (de las páginas Meni y Vero)', () => {
  assert.match(html, /fetch\(`flyers\/gc\/\$\{n\}\.html`/);
  assert.match(html, /if\(OBS_FIJO\)\{obsHora\(\);obsRota\(\)\}/);
  assert.match(html, /src="logo-kennedy\.png"/); // relativo: sirve en krbstage.cl y en la copia de prueba
});
