// El Grand Prix en vivo con todos los arreglos de /gps (26 dic, Cote: «Todos los arreglos que hemos hecho tienen que quedar
// puestos en el Grand Prix»). Tres partes:
//   1) los archivos del motor nuevo que el vivo usa tal cual (los mismos de /gps, en la raíz y en public/);
//   2) las pruebas de /gps del motor y de la pantalla (física, choques, sonido, celular del piloto), corridas otra vez
//      sobre los archivos del juego en vivo (gps/ → la raíz, public/gpsim/ → public/; `window.__gps` → el Grand Prix);
//   3) lo propio del vivo: el sonido solo en el celular del piloto, sin barras rojas, el pedal a 45°, el giro corregido.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ROOT = path.join(__dirname, '..', '..');
const leer0 = fs.readFileSync; const lee = (f) => leer0(path.join(ROOT, f), 'utf8');
const sinCabecera = (t) => t.split('\n').filter((l) => !/^\/\/ (COPIA PARA \/gps|El motor nuevo del Grand Prix|El simulador con el motor nuevo|de \/gps llaman a|personas virtuales de \/gps llaman)/.test(l)).join('\n');

test('el vivo usa los mismos archivos del motor nuevo de /gps', () => {
  // gp3d.js: el de /gps, salvo el nombre escrito en el pasto (Cote, 27 dic: «Ya, las 500 millas»; /gps queda con «GRAND PRIX»)
  const LET0 = "x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText('GRAND PRIX', w / 2, h / 2 + 10, w * 0.96);";
  const g3 = lee('public/gp3d.js'); const i3 = g3.indexOf("x.fillStyle = 'rgba(255,255,255,.9)'; var gpTx = 'LAS 500 MILLAS';"); assert.ok(i3 > 0, 'en el pasto, «LAS 500 MILLAS»');
  // y salvo las cámaras de Las 500 Millas (Cote, 27 dic: frontales desde las esquinas, a bordo del 1.º, 2.º y 3.º, el dron de
  // cine; gp-camaras.test.js): las líneas de /gps que el vivo cambió son solo las del pasto y las de esas cámaras
  const vivo3 = new Set(g3.split('\n')); const solo = lee('public/gpsim/gp3d.js').split('\n').filter((l) => !vivo3.has(l));
  // (28 dic, Cote: «más fluida y más lineal»: la cámara de atrás sube, baja y cambia la mirada de a poco; carrera-suave.test.js)
  // (1 ene, Cote: «ese color azul que le sale… cuando el público les carga el turbo»: las dos llamadas a AUTO.turbo pasan el
  // turbo encendido, la llama azul; carrera-turbo-llama.test.js)
  assert.ok(solo.length <= 20, `public/gp3d.js es el de /gps salvo el pasto, las cámaras y la llama del turbo (${solo.length} líneas distintas)`);
  for (const l of solo) assert.match(l, /GRAND PRIX|abordo|seq = racing|leadQ|lead\.g\.visible|cam: n \}|camOk\(|ecam\.position\.set\(p\.x, p\.y, p\.z\)|if \(p\.sube\) vL\.copy\(OCL\.lp\)|if \(c\.cur && AUTO && AUTO\.turbo\) AUTO\.turbo\(c\.cur, /, `solo cambia lo de las cámaras y la llama del turbo: ${l.trim().slice(0, 80)}`);
  for (const f of ['gp-auto3d.js', 'gp-pov.js', 'gp-sonido.js', 'gp-publico.js', 'gp-desafios.js', 'gp-plano.js', 'gp-plano.json', 'gp.css']) {
    assert.equal(lee(`public/${f}`), lee(`public/gpsim/${f}`), `public/${f} es el de /gps`);
  }
  assert.equal(sinCabecera(lee('gp-sintap.js')), sinCabecera(lee('gps/gp-sintap.js')), 'gp-sintap.js es el de /gps');
  assert.equal(sinCabecera(lee('gp-fisica.js')), sinCabecera(lee('gps/gp-fisica.js')).replace("join(__dirname, '..', 'public', 'gpsim', 'gp-plano.json')", "join(__dirname, 'public', 'gp-plano.json')"), 'gp-fisica.js es el de /gps');
  // simulador.js es el de /gps, más la inscripción de pilotos del vivo (Cote, 26 dic: las personas virtuales se anotan mientras está abierta)
  const VOL0 = "        for (const b of m.bots) if (once(`crvol:${cr.gen}:${b.token}`) && chance(0.08)) later(delay(b, 1, 10), () => post('/api/carrera/vol', { sid, token: b.token }));";
  // (1 ene, Cote: «Saca ese sorteo» —ya no se sortea entre todos los de la sala—: con la inscripción abierta se inscriben
  // siempre al menos 5 personas virtuales, `crSeg`)
  const simV = sinCabecera(lee('simulador.js')).replace(/ {8}\/\/ Con la inscripción del Grand Prix en vivo[\s\S]*?crvol:\$\{cr\.gen\}:\$\{ik\}[^\n]*/, VOL0)
    .replace(/\n {2}\/\/ los 5 que se inscriben seguro[^\n]*\n {2}let crSegK[^\n]*\n {2}const crSeg = [^\n]*/, '');
  // y sin el turbo a pedido de las personas virtuales (Cote, 26 dic: en vivo el turbo es automático al llenarse la batería)
  const gpsSim = sinCabecera(lee('gps/simulador.js'));
  const TUR0 = gpsSim.slice(gpsSim.indexOf('    // El turbo (Grand Prix sin tap): con la batería de su equipo llena'), gpsSim.indexOf('    G.salio = !k0 && G.k0 > 0; G.k0 = k0;'));
  const simV2 = simV.replace('    // (el turbo ya no se pide: es automático al llenarse la batería del equipo; Cote, 26 dic)\n', () => TUR0);
  // y con la trivia de carreras del público en vez de los desafíos (Cote por Duet, 27 dic: «Aprobado»)
  const DES0 = gpsSim.slice(gpsSim.indexOf('    // Los desafíos del público (Grand Prix sin tap)'), gpsSim.indexOf("    if (stage === 'carrera' && cr && cr.team) {"));
  const simV3 = simV2.replace(simV2.slice(simV2.indexOf('    // La trivia de carreras del público (Cote, 26 dic; en vivo desde el 27 dic)'), simV2.indexOf("    if (stage === 'carrera' && cr && cr.team) {")), () => DES0);
  // y en El Festival y El objeto se inscriben siempre al menos 2 personas virtuales (mínimo 2 participantes; Cote, 2 ene)
  const MIN2 = [['        // se inscribe más o menos 1 de cada 12 (con 120 personas, unas 10; si son más que los cupos, hay sorteo), y siempre al\n        // menos 2: con 1 solo el concurso no avanza (Cote, 2 ene: «si es multijugador, no puede ser monojugador»)\n        for (const [k, b] of m.bots.entries()) {\n          if (!once(`join:${v.gen}:${b.token}`) || !(k < 2 || chance(0.08))) continue;',
    '        // se inscribe más o menos 1 de cada 12 (con 120 personas, unas 10; si son más que los cupos, hay sorteo)\n        for (const b of m.bots) {\n          if (!once(`join:${v.gen}:${b.token}`) || !chance(0.08)) continue;']];
  const simV4 = MIN2.reduce((t, [x, y]) => { assert.ok(t.includes(x), 'simulador.js: al menos 2 inscritos'); return t.replace(x, () => y); }, simV3);
  assert.equal(simV4, gpsSim, 'simulador.js es el de /gps (más la inscripción, sin el turbo a pedido, con la trivia y con al menos 2 inscritos en El Festival y El objeto)');
  const idx = lee('public/index.html');
  assert.match(idx, /<link rel="stylesheet" href="styles\.css">\n {2}<link rel="stylesheet" href="gp\.css">\n {2}<link rel="stylesheet" href="gp-vivo\.css">/, 'las hojas del Grand Prix nuevo');
  assert.match(idx, /<script src="gp-trivia\.js"><\/script>\n {2}<script src="gp-publico\.js"><\/script>\n {2}<script src="carrera-ui\.js"><\/script>/, 'la trivia del público (desde el 27 dic, en vez de los desafíos) y el público de las tribunas antes de carrera-ui.js');
  const ui = lee('public/carrera-ui.js');
  for (const m of ui.match(/'\/gpsim\/[^']+'|`\/gpsim\/[^`]+`|"\/gpsim\/[^"]+"/g) || []) assert.match(m, /\/gpsim\/img\//, `el vivo carga sus propios archivos, no los de /gps (salvo las imágenes): ${m}`);
  assert.match(ui, /add\('\/gp3d\.js'/); assert.match(ui, /'\/gp-pov\.js'/); assert.match(ui, /if \(!window\.GPSonido && document\.head\) \{ const el = document\.createElement\('script'\); el\.src = '\/gp-sonido\.js'/); assert.match(ui, /el\.src = '\/gp-plano\.js'/);
});

// Las pruebas de /gps que valen igual en vivo, corridas sobre los archivos del vivo
const DE_GPS = ['gps-ronda7-fisica', 'gps-ronda8-fisica', 'gps-sonido', 'gp-volante-lado', 'gps-volante-r7', 'gps-ronda7-memoria', 'gps-ronda7-parrilla', 'gps-tele-nitida', 'gps-ronda7-espejo', 'gps-espejo-borde', 'gps-ronda7-celular'];
const enVivo = (src) => src
  .replace(/(['"`])\.\.\/\.\.\/gps\//g, '$1../../')
  .replace(/'gps', '(carrera|gp-fisica|gp-sintap|simulador)\.js'/g, "'$1.js'")
  .replace(/public\/gpsim\/(?!img\/|gps\.css|gps-ui\.js)/g, 'public/') // (gps.css y gps-ui.js son solo de la página de prueba)
  .replace(/'public', 'gpsim', '(?!img'|gps\.css'|gps-ui\.js')/g, "'public', '")
  .replace(/\\\/gpsim\\\/(?!img)/g, '\\/') // (en las expresiones: «\/gpsim\/gp-sonido.js» → «\/gp-sonido.js»)
  .replace(/\n[^\n]*Durante el semáforo el acelerador está <b>trabado[^\n]*'las instrucciones'\);/, '') // (en vivo, la lámina con el texto de Cote del 26 dic)
  .replace(/sacude\\\(leadQ\\\.cho/g, 'sacude\\(abQ\\.cho').replace(/giroTele\\\(leadQ\\\.yaw/g, 'giroTele\\(abQ\\.yaw') // (27 dic: la toma a bordo puede ser del 1.º, el 2.º o el 3.º: abQ)
  .replace(/(test\(\s*)(['`])/g, '$1$2(en vivo) ');
// Las pruebas de /gps leen public/gpsim/carrera-ui.js, donde lo nuevo va con `window.__gps`; en vivo va con `gpV()` (todo el
// Grand Prix). Para esas pruebas, la pantalla del vivo se lee con `gpV()` escrito como `window.__gps` (lo mismo en el Grand Prix;
// el vivo además carga gp-sonido.js en todas sus páginas: lo revisa la prueba de abajo)
const UI_VIVO = path.join(ROOT, 'public', 'carrera-ui.js');
fs.readFileSync = function (f, o) { const r = leer0.apply(this, arguments); return path.resolve(String(f)) === UI_VIVO && typeof r === 'string' ? r.replace(/gpV\(\)/g, 'window.__gps').replace(/\(window\.__gps \? top : top \+ 28 \/\*[^*]*\*\/\)/, 'top') /* (en vivo las filas ▲/▼ van 28 px más abajo, bajo el «km/h»: consejo, 26 dic) */.replace('if (!window.GPSonido && document.head) {', 'if (window.__gps && !window.GPSonido && document.head) {') : r; };
for (const n of DE_GPS) {
  const f = path.join(__dirname, `${n}.test.js`); if (!fs.existsSync(f)) continue;
  const m = new Module(f, module); m.filename = f; m.paths = Module._nodeModulePaths(__dirname);
  m._compile(enVivo(fs.readFileSync(f, 'utf8')), f);
}

test('el sonido del piloto en su celular; el tablero de Las 500 Millas, solo el semáforo y los motores (27 dic); el GC no suena', () => {
  const ui = lee('public/carrera-ui.js');
  assert.match(ui, /const gpV = \(\) => !!window\.__gps \|\| lastModo === 'gp';/, 'los arreglos de /gps valen para todo el Grand Prix');
  // (27 dic, Cote: «Semáforo, motores y reforzar el audio que trae el onboard»: el tablero sí suena el semáforo y los motores; gp-camaras.test.js)
  assert.doesNotMatch(ui, /if \(gpV\(\)\) return null; \/\/ \(el Grand Prix no suena en el tablero/, 'los motores del tablero suenan en Las 500 Millas');
  assert.match(ui, /countdown\(\(\) => st0, box\.querySelector\('\[data-count\]'\), true\)/, 'el semáforo del tablero suena en Las 500 Millas');
  assert.match(ui, /elimShow\(box, st, !gpV\(\)\)/); assert.match(ui, /&& !gpV\(\)\) sfx\.play\('chime'\)/);
  assert.match(ui, /const gpsSonOn = \(\) => \{ if \(!gpV\(\)\) return; gpAudOn\(\); if \(window\.GPSonido && gpAC\) window\.GPSonido\.iniciar\(gpAC\); \};/, 'el sonido se enciende con el toque del piloto');
  assert.match(ui, /if \(gpV\(\) && window\.GPSonido\) window\.GPSonido\.cuadro\(/, 'el motor, los neumáticos y los choques en cada cuadro del piloto');
  assert.doesNotMatch(ui, /data-gpson|data-mudo|🔇/, 'sin botón de silencio');
});

test('celular del piloto en vivo: pedal a fondo a 45°, sin barras rojas, más agarre, retrovisor arriba, frena tras la meta', () => {
  const ui = lee('public/carrera-ui.js');
  assert.match(ui, /const GP_PEDAL = \{ frenoFondo: 0, neutroDesde: 22\.5, neutroHasta: 22\.5, aFondo: 45 \};/); // Cote, 26 dic: «90 freno al 100 / 67,5 neutro / 45 acelerador al 100»
  assert.match(ui, /const GP_GRIP = 0\.74;/);
  assert.match(ui, /if \(!gpV\(\) && now - \(S\.warn \|\| 0\) < 150/, 'las barras rojas de los costados no salen en el Grand Prix');
  assert.match(ui, /const GPS_FIN_FRENA_S = 3;/);
  assert.match(ui, /if \(gpV\(\)\) \{ x\.save\(\); x\.shadowColor = 'rgba\(0,0,0,\.85\)'; x\.shadowBlur = 6; gpsBarra\(x, W, txt, d3, gpsEspejoR\(W, H\)\); x\.restore\(\); gpsEspDraw\(x, W, H\); \}/, 'el retrovisor arriba, pegado al borde');
  assert.match(ui, /if \(gpV\(\)\) gpsFitNombres\(ol, key\);/, 'los nombres enteros en la torre');
  // lo de la página de prueba que no va en vivo (su tablero en un bloque, su podio, «Ganaste la final» con 3 carreras)
  // (desde el 27 dic, Cote: «se viera a pantalla completa la transmisión»: el tablero en vivo va a pantalla completa, tvRectFull;
  // la composición torre · transmisión · QR queda para /gps; lo prueba test/api/carrera-tablero-tv.test.js)
  assert.match(ui, /const tvRect = \(\) => \(tvFull\(\) \? tvRectFull\(\) : gpV\(\) \? gpsComp\(\) : tvRect0\(\)\);/, 'el tablero a pantalla completa (/gps: torre · transmisión · QR)');
  const css = lee('public/gp-vivo.css');
  assert.match(css, /#cr\.gps-comp \.cr-count \{ position: fixed; left: var\(--gps-tx\); top: var\(--gps-ty\);/, 'el semáforo dentro de la transmisión');
  assert.match(css, /#crg\.gpm \.cr-count\.luces \{ top: 33vh; height: 16vh; \}/, 'el semáforo del GC en el centro de la pista');
  assert.doesNotMatch(css, /gps-bar|html\.gps-on/, 'sin la barra de la página de prueba');
  assert.match(ui, /big\(res\.fin && !window\.__gps \? 'Ganaste la final · 1\.º' : 'Llegaste 1\.º'/);
});
