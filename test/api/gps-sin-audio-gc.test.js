// /gps: el tablero y el GC no suenan nunca (Cote, 22 dic: «En el GC hay ruido, hay sonido. No debería haber sonido.»).
// El sonido (motor, chirridos, golpes) va solo en el celular del piloto. Mientras se ve #/gps-gc o #/gps-tablero no
// existe AudioContext (nadie lo puede crear) ni la voz; al salir de esa vista vuelve todo, y el piloto sí suena.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ui = fs.readFileSync(path.join(__dirname, '../../public/gpsim/gps-ui.js'), 'utf8');
const son = fs.readFileSync(path.join(__dirname, '../../public/gpsim/gp-sonido.js'), 'utf8');

const montar = () => {
  let creados = 0; let hablo = 0;
  function AC() { creados++; }
  const win = { AudioContext: AC, webkitAudioContext: AC, innerWidth: 1920, innerHeight: 1080, speechSynthesis: { speak: () => { hablo++; }, cancel: () => {} } };
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, remove() {}, appendChild() {}, querySelector: () => null, setAttribute() {} });
  const doc = { body: Object.assign(el(), { appendChild() {} }), documentElement: el(), head: null, createElement: el, querySelector: () => null, addEventListener() {} };
  const views = { carreraFull: async () => () => {}, carreraGC: async () => () => {} };
  const ctx = { window: win, document: doc, location: { search: '', hash: '' }, navigator: { maxTouchPoints: 0 }, views, app: { innerHTML: '' },
    api: async () => ({ etapa: 'carrera', venue: 'kennedy' }), esc: (s) => String(s), setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, console };
  win.window = win; ctx.self = win;
  vm.createContext(ctx);
  try { vm.runInContext(ui, ctx); } catch (e) { /* lo que no se pudo simular no importa: se mira gpsSinAudio */ }
  return { ctx, win, views, creados: () => creados, hablo: () => hablo, AC };
};

test('gps: tablero y GC sin AudioContext ni voz; al salir vuelve', async () => {
  const m = montar();
  assert.equal(typeof m.win.gpsSinAudio, 'function', 'gps-ui.js expone gpsSinAudio');
  for (const v of ['gps-gc', 'gps-tablero']) {
    assert.equal(typeof m.views[v], 'function', v);
    const salir = await m.views[v]();
    assert.equal(m.win.__gpsSinAudio, true, `${v}: sin audio`);
    assert.equal(m.win.AudioContext, undefined, `${v}: no hay AudioContext`);
    assert.equal(m.win.webkitAudioContext, undefined, `${v}: no hay webkitAudioContext`);
    m.win.speechSynthesis.speak('hola');
    assert.equal(m.hablo(), 0, `${v}: no habla`);
    assert.equal(typeof salir, 'function', `${v}: la vista devuelve su salida`);
    salir();
    assert.equal(m.win.AudioContext, m.AC, `${v}: al salir vuelve el AudioContext (para el piloto)`);
  }
  assert.equal(m.creados(), 0, 'nadie creó un AudioContext');
});

test('gps: gp-sonido no arranca ni suena con __gpsSinAudio', () => {
  assert.match(son, /iniciar = \(ac\) => \{\s*if \(MUDO \|\| window\.__gpsSinAudio\)/);
  assert.match(son, /if \(MUDO \|\| window\.__gpsSinAudio \|\| !d \|\| !d\.S\) return;/);
});
