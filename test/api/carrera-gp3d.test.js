// Grand Prix: la vista a bordo en 3D (Cote, 20 dic, probando el Grand Prix: «la vista tiene que ser mucho mejor. Desde el
// celular. Mucho mejor.» / «yo te pedí que fuera como parecido a iRacing. Y se parece más a un juego de los años 70 o 80.» /
// «el auto de adentro pareciera que estuviera volando… Tiene que ir mucho más ras de suelo. Y tiene que ser mucho más chico en
// la visualización.» / «se tiene que ver las tribunas»). La vista corre en el navegador con WebGL; aquí se revisa el código.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');
const SUPERADO = 'reemplazado por el Grand Prix nuevo de /gps en vivo (26 dic, Cote: «Todos los arreglos… en el Grand Prix»): lo prueban test/api/gps-*.test.js (el mismo motor) y test/api/gp-vivo-nuevo.test.js'; // (antes probaba el Grand Prix viejo)

const PUB = path.join(__dirname, '../../public');
const g3 = fs.readFileSync(path.join(PUB, 'gp3d.js'), 'utf8');
const ui = fs.readFileSync(path.join(PUB, 'carrera-ui.js'), 'utf8');

test('three.js va dentro del repositorio (sin red) y solo se carga con el Grand Prix, no en todas las páginas', () => {
  const three = fs.readFileSync(path.join(PUB, 'vendor/three.min.js'), 'utf8');
  assert.match(three.slice(0, 400), /Three\.js Authors/);
  acorn.parse(three, { ecmaVersion: 2019, sourceType: 'script' }); // el Chrome antiguo de los decodificadores no lo carga, pero igual cumple
  for (const f of fs.readdirSync(PUB).filter((x) => x.endsWith('.html'))) assert.doesNotMatch(fs.readFileSync(path.join(PUB, f), 'utf8'), /three\.min\.js|gp3d\.js/, f);
  assert.match(ui, /add\('\/vendor\/three\.min\.js', then3\)/); assert.match(ui, /add\('\/gp3d\.js', make\)/);
  assert.match(ui, /gp3dLoad\(\); \/\/ la vista 3D se arma ahora, antes de la largada/); // el celular del piloto
  assert.match(ui, /if \(s0 && s0\.cfg && s0\.cfg\.modo === 'gp'\) gp3dLoad\(\);/); // el recuadro a bordo de la pantalla grande
});

test('sin WebGL queda la vista de antes; con 3D, el espejo de verdad (y los de los costados)', { skip: SUPERADO }, () => {
  assert.match(ui, /const d3 = gp3dDraw\(x, W, H, S, others, hs, color, now, M, V, null, true\); if \(!d3\) gpScene\(x,/); // el video
  assert.match(ui, /const d3 = gp3dDraw\(ctx, W, H, S, others, hs, color, now, M, V, null, true\); if \(!d3\) gpScene\(ctx,/); // pantalla completa
  assert.match(ui, /catch \(e\) \{ gp3dSt = -1; \}/); assert.match(ui, /webglcontextlost/);
  assert.match(ui, /const mw = W \* 0\.25; const mh = mw \/ 5;/); // desde el 21 dic, solo el espejo del medio (consejo: sin los de los costados)
});

// Desde el 20 dic (decisión 5 de Cote): adentro de un autito chocador competitivo, capot plano, ruedas afuera, sin halo y
// vista más amplia (antes: el halo con su pilar de 5 cm y 42° de alto)
test('la cámara a bordo: a ras de suelo, vista amplia (52° de alto), autito chocador sin halo, capot plano y ruedas afuera', { skip: SUPERADO }, () => {
  assert.match(g3, /var EYE = 0\.80;/); assert.match(g3, /new T\.PerspectiveCamera\(LENTE_V, GW \/ GH/); assert.match(g3, /cam\.fov = 52;/);
  assert.doesNotMatch(g3, /\[G\.halo, haloM\]/); // sin halo
  assert.match(g3, /box\(1\.4, 0\.1, 1\.5, 0, 0\.6, -0\.95\)/); // el capot plano
  assert.match(g3, /\[1\.08, -1\.08\]\.forEach/); // las ruedas de adelante, salidas hacia afuera
  assert.match(g3, /w\.rotation\.y = -\(S\.steer \|\| 0\) \* 0\.12;/); assert.match(g3, /me\.sw\.rotation\.z = -\(S\.steer \|\| 0\) \* 0\.5;/);
  assert.match(g3, /var fv = Math\.min\(8 \+ 6 \* u, 0\.45 \* fps\);/); assert.match(g3, /var noise = 0\.007 \* kz \* u \* u \* nz1;/); assert.doesNotMatch(g3, /19 \* ts/); assert.match(g3, /-\(0\.3 \* bank \+ 1 \* D2R \* kk\)/); // el temblor y el horizonte
});

test('la pista: 1042 m por vuelta (el indicador y lo que se ve van iguales), 4 carriles de 8,675 m (el ancho del tablero, plano v5), peralte, todo armado antes de largar', () => {
  assert.match(g3, /var EM = escena\(o\); var EQ = EM\.equipos \|\| EQUIPOS; var TRACK_M = o\.trackM \|\| EM\.vuelta;/); assert.match(ui, /const GP_PISTA_M = 1042;/);
  assert.match(g3, /var HW = 8\.5;/); // autos chicos en una pista amplia (Cote, 21 dic) assert.match(g3, /var BANK_C = 15 \* Math\.PI \/ 180;/);
  assert.match(g3, /scene\.fog = new T\.Fog\(FOG, 450, 2200\)/);
  assert.match(g3, /R\.compile\(scene, cam\);/); // los shaders, antes de la largada
  assert.match(g3, /new T\.InstancedMesh\(pg, null, nP\)/); // la gente de las tribunas, en una sola llamada
  assert.match(g3, /nextPost = acc0 \+ 7 \* EH \* \(0\.7 \+ 0\.6 \* rP\(\)\)/); // los postes cada 7 m ±30 % (sin efecto rueda de carreta)
});

test('adelantar se nota: el rival al lado, «¡Pasaste a …!», «P3 → P2», los segundos y el empujón de la batería', () => {
  // desde el 21 dic (consejo): quién pasó a quién sale del orden del servidor (el mismo de la tele), un aviso a la vez arriba
  assert.match(ui, /gpAviso\(bt, `¡Pasaste a \$\{nmOf\(won\[0\]\)\}! · \$\{r\.ord\.indexOf\(me\) \+ 1\}\.º`/); assert.match(ui, /`Te pasó \$\{nmOf\(lost\[0\]\)\}/);
  assert.match(ui, /if \(Math\.abs\(dz\) < 5 && Math\.abs\(dl\) < 0\.75/); // al lado: a menos de 5 m, en el carril vecino
  assert.match(ui, /'⚡ ¡TURBO! Tu público llenó la batería'/); // automático otra vez (Cote, 26 dic: «se le aplica inmediatamente al piloto»)
  assert.match(g3, /kick \* 0\.05/);
  // la pantalla grande puede cambiar de piloto con un corte limpio y usar la cámara de atrás
  assert.match(g3, /if \(id !== dyn\.id\) \{ dyn = \{ t: 0, pitch: 0, fwd: 0, id: id \}; latS = \{\}; \}/); assert.match(g3, /S\.cam === 'atras'/);
});
test('consejo, 20 dic: la nariz apunta a donde va, un celular lento queda sin espejos o sin 3D, el eliminado sale del video y el piloto ve su resultado', { skip: SUPERADO }, () => {
  assert.match(g3, /place\(me, fMe, latM, dyn\.yw, 0\);/); assert.match(g3, /S\.cam !== 'atras' && !S\.sinEspejos/);
  assert.match(ui, /gp3dPerf\.n > 90 && gp3dPerf\.a > 45/);
  assert.match(ui, /big\('Quedaste fuera'/); assert.match(ui, /big\(res\.fin \? '¡CAMPEÓN!' : '¡GANASTE!'/); assert.match(ui, /big\(`Llegaste \$\{res\.pl\}\.º`/); // desde el 21 dic, grande y sin volante
  assert.match(ui, /puntos\$\{me\.pos && me\.of > 1 \? ` · puesto \$\{me\.pos\} de \$\{me\.of\}` : ''\}<\/div>/);
  assert.match(ui, /if \(t - lastFrame < \(window\.obsstudio \|\| \/tablero-v\|vertical\/\.test\(location\.hash\)( \|\| estOk\(\))? \? 24 : 12\)\)/); assert.match(ui, /gpHlLibre\(box, card\)/);
});
test('dique 2, 20 dic: en el Grand Prix el celular del público muestra la batería de su piloto, no la estrella', () => {
  assert.match(ui, /⚡ Batería de tu piloto <b data-mybat>/); assert.match(ui, /bt0\.textContent = `\$\{Math\.round\(r\.sp \* 100\)\}\u00a0%`/); assert.match(ui, /pst\.cfg\.modo === 'gp' \? '' : `⭐/);
});
