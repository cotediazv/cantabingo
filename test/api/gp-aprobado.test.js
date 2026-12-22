// Grand Prix: los colores y la laca que Cote aprobó el 22 dic («Sí»). Si cambia uno de estos valores, la prueba falla:
// el plano, el estadio y los PNG tienen que seguir usando los mismos (docs/gran-premio.md, «Cote, 22 dic: aprobado»).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const lee = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');

test('Grand Prix: colores, laca, cielo y luces aprobados por Cote (22 dic)', () => {
  const a = lee('public/gp-auto3d.js'); const g3 = lee('public/gp3d.js'); const gh = lee('scripts/gp-autos/g.html');
  assert.match(a, /var VIVO = \{ rojo: \[196, 6, 14\], celeste: \[0, 104, 196\], verde: \[16, 162, 30\], amarillo: \[214, 162, 0\], morado: \[86, 22, 186\] \};/, 'los colores vivos');
  assert.match(a, /roughness: mt\.roughnessMap \? 0\.8 : 0\.24, metalness: 0\.05, clearcoat: 1, clearcoatRoughness: 0\.08, envMap: cielo\(T\), envMapIntensity: 0\.45 \}/, 'la laca');
  assert.match(a, /g\.addColorStop\(0, '#3d7fd6'\); g\.addColorStop\(0\.32, '#8fc0ee'\); g\.addColorStop\(0\.48, '#f4f7fb'\); g\.addColorStop\(0\.52, '#6b6f78'\); g\.addColorStop\(1, '#1b1c21'\);/, 'el cielo reflejado');
  assert.match(gh, /new T\.HemisphereLight\('#ffffff', '#3a3a4a', 0\.4\)/, 'la luz de cielo de prueba');
  assert.match(gh, /new T\.DirectionalLight\('#ffffff', 1\.15\); k\.position\.set\(-3, 10, 4\);/, 'la luz principal de prueba');
  assert.match(gh, /new T\.DirectionalLight\('#dfe6ff', 0\.35\); f\.position\.set\(6, 4, -6\);/, 'el relleno de prueba');
  assert.match(gh, /GPAuto3D\.entorno\(T, R\)/, 'el entorno de prueba');
  assert.match(g3, /nm\.emissiveIntensity = 0\.5; nm\.shininess = 120; nm\.specular\.setHex\(0xb4b4b4\);/, 'el brillo en el juego');
  assert.match(g3, /nm\.reflectivity = 0\.14;/, 'el cielo reflejado en el juego');
});

test('Grand Prix ronda 6: a bordo, el autito chocador de cada monito con el encuadre aprobado y confeti solo con el festejo', () => {
  const g3 = lee('public/gp3d.js');
  // Cote, 22 dic: «El auto tiene que ser el mismo, el que tiene cada monito. Pero la vista tiene que ser esta.»
  assert.match(g3, /function cabinaAutito\(g, mesh, fM, vG\)/, 'la cabina del autito chocador (capó, costados, anillo de goma, espejos y piernas)');
  assert.doesNotMatch(g3, /function ff1600|FF\.nariz|la goma delantera con su llanta/, 'sin ruedas de fórmula a la vista');
  assert.match(g3, /new T\.TubeGeometry\(new T\.CatmullRomCurve3\(anillo, true\)/, 'el anillo de goma negro alrededor, como el de la pista');
  assert.match(g3, /var vG = new T\.MeshBasicMaterial\(\{ map: reflejo\(\), fog: false \}\)/, 'espejos de verdad: el vidrio con reflejo');
  assert.match(g3, /new T\.CylinderGeometry\(0\.12, 0\.2, E\.pie, 12\)/, 'el pie corto del espejo, pegado a la carrocería (ronda 7f)');
  assert.match(g3, /pin\.envMap = AUTO\.cielo\(T\); pin\.combine = T\.MixOperation; pin\.reflectivity = 0\.14;/, 'a bordo, el mismo cielo reflejado aprobado');
  assert.match(g3, /var vv = AUTO && AUTO\.vivo \? AUTO\.vivo\(T, col\) : null;/, 'a bordo, los mismos colores vivos aprobados');
  assert.match(g3, /confeti\.visible = !!S\.festejo;/, 'el confeti solo con el festejo');
  assert.match(g3, /cb\.visible = false;/, 'el borde en dientes de sierra del GLB no se ve a bordo');
  const a = lee('public/gp-auto3d.js');
  assert.match(a, /function buzo\(T, nm, cn, nodo\)/, 'las franjas del buzo en el sombreador, de borde recto');
  assert.match(g3, /AUTO\.buzo\(T, nm, mt\.userData\.cn, mt\.userData\.gpNodo\)/, 'también en el Phong del juego');
});

test('Grand Prix: la misma hora y la misma luz de noche en todas las vistas (Code 0, 22 dic)', () => {
  const c = lee('public/carrera-ui.js');
  assert.match(c, /const gpNoche = \(P\) => \(P\.noche \? P : Object\.assign\(\{\}, P, \{ noche: true \}\)\);/, 'la noche forzada');
  assert.match(c, /now, M, V, gpNoche\(PISTAS\[key\] \|\| PISTAS\.base\), key\);/, 'el celular, la vista a bordo y el tablero dibujan de noche');
  assert.match(c, /if \(st\.cfg && st\.cfg\.modo === 'gp'\) return 'noche';/, 'el tablero, de noche');
  // y la noche en el motor 3D es una sola: el mismo cielo, la misma niebla y las mismas luces
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /var night = !!P\.noche; var sky0 = night \? '#0b0f22' : '#c4d3e0';/, 'el cielo de noche');
  const fn = new Function(c.match(/const gpNoche = [^\n]+/)[0] + '; return gpNoche;')();
  assert.strictEqual(fn({ a: 1 }).noche, true); const n = { noche: true }; assert.strictEqual(fn(n), n);
});

test('Grand Prix ronda 6: manos de verdad (modelo con licencia MIT) con el puño cerrado en el aro', () => {
  const g3 = lee('public/gp3d.js'); const a = lee('public/gp-auto3d.js');
  assert.match(a, /manoD: '\/img\/gp\/mano-der\.glb', manoI: '\/img\/gp\/mano-izq\.glb'/, 'los dos modelos de mano');
  assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'public/img/gp/mano-der.glb')) && fs.existsSync(path.join(__dirname, '..', '..', 'public/img/gp/mano-izq.glb')), 'los archivos de las manos');
  assert.match(g3, /function manoGLB\(HM, sd, hg, gM, gl, gV, gC\)/, 'la mano del modelo en el aro');
  assert.match(g3, /rotation\.x -= MANO\.curl\[i\];/, 'los dedos se cierran');
  assert.match(g3, /if \(HM\) manoGLB\(HM, sd, hg, gH, gl, gV, gC\);/, 'con el guante del color del equipo');
  assert.match(g3, /var cG = new T\.Color\(cV\)\.multiplyScalar\(GUANTE\.tono\); car\.hands\.gV\.color\.copy\(cG\);/, 'el guante cambia con el equipo (más oscuro, de cuero)');
  assert.match(g3, /function sombraMano\(sm\)/, 'los nudillos marcados: las sombras suaves del guante');
  assert.match(g3, /gV\.vertexColors = true;/, 'las sombras en el color de cada punto');
  assert.match(lee('docs/gran-premio.md'), /WebXR Input Profiles[\s\S]{0,200}licencia MIT/, 'la licencia anotada');
});

test('Grand Prix ronda 7: costados redondos del autito (sin placas negras) y asfalto de noche iluminado', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /var MANO_LADO = \{ pw: 2\.3, borde: 0\.3, tina: 0\.55 \};/, 'los costados redondeados, el borde y la tina');
  assert.match(g3, /new T\.TubeGeometry\(new T\.CatmullRomCurve3\(pts\), 40, MANO_LADO\.borde, 14, false\), pin, ff\)/, 'el borde de arriba, del color del equipo');
  assert.match(g3, /var pared = mesh\(gw, tin, ff\);/, 'la tina gris oscura, abierta hacia afuera');
  assert.match(g3, /var GP_ASFALTO_NOCHE = 0\.55;/, 'el asfalto de noche');
  assert.match(g3, /asphM\.emissive\.setHex\(night \? 0xffffff : 0x000000\); asphM\.emissiveIntensity = night \? GP_ASFALTO_NOCHE : 0;/, 'con sus propios colores (los de la pista del tablero), sin pasarlos');
});

test('Grand Prix: la pantallita del volante muestra el lugar (no «[object Object]») cuando S.pos es un objeto', () => {
  const g3 = lee('public/gp3d.js');
  const m = g3.match(/var pos = 1; others\.forEach\(function \(q\) \{ if \(q\.d > S\.d\) pos\+\+; \}\);[^\n]*/);
  assert.ok(m, 'el cálculo del lugar');
  assert.doesNotMatch(m[0], /if \(S\.pos\) pos = S\.pos;/, 'sin usar S.pos tal cual');
  const lugar = (S, others) => new Function('S', 'others', m[0] + ' return pos;')(S, others);
  assert.equal(lugar({ d: 5, pos: { ultimo: 2 } }, [{ d: 9 }, { d: 1 }]), 2, 'S.pos objeto (el celular): se calcula con las distancias');
  assert.equal(String(lugar({ d: 5, pos: { ultimo: 2 } }, [])), '1');
  assert.equal(lugar({ d: 5, pos: 4 }, [{ d: 9 }]), 4, 'S.pos número: se usa');
});

test('Grand Prix ronda 7b: el anillo de goma asoma a los costados y el conejo limpio (orejas, muslo, borde del casco)', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /goma: \{ r: 0\.95, h: 3\.5, pts: \[\[4\.4, -3, 2\.3\]/, 'el anillo con su altura en cada punto (ronda 7f: grueso y a los costados)');
  assert.match(g3, /new T\.Vector3\(p\[0\], -p\[2\], -p\[1\]\)/, 'la altura de cada punto del anillo');
  const a3 = lee('public/gp-auto3d.js');
  assert.match(a3, /if \(gpO > 0\.5\) material\.clearcoat = 0\.0;/, 'el interior gris de las orejas, sin barniz');
  const lp = lee('scripts/gp-autos/limpia.py');
  assert.match(lp, /if k in PE and not casco0\[k\]:/, 'el borde del casco bajo la visera, del color (sin anillo gris)');
  assert.match(lp, /buzo = traje_ & ~casco0/, 'el borde del casco no es buzo');
  assert.match(lp, /rug = np\.where\(OG, 0\.75, rug\)/, 'el gris de las orejas, mate');
});

test('Grand Prix ronda 7c: los espejos de los costados muestran la pista de atrás (cámara chica, cada 3 cuadros, se apagan si va lento)', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /var ESP_RT = \[128, 64\]; var ESP_CADA = 3; var ESP_FPS = \[24, 28\];/, 'imagen de 128 x 64, cada 3 cuadros, se apaga bajo 24 cuadros por segundo');
  assert.match(g3, /espOn = !S\.sinLados && S\.cam !== 'atras' && f > 0 && \(espOn \? f >= ESP_FPS\[0\] : f >= ESP_FPS\[1\]\);/, 'con histéresis');
  assert.match(g3, /if \(espN\+\+ % ESP_CADA\) return;/, 'cada 3 cuadros');
  assert.match(g3, /e\.userData\.vidrio\.getWorldPosition\(vEsp\); me\.g\.worldToLocal\(vEsp\); c\.position\.copy\(vEsp\);/, 'la cámara en el vidrio de cada espejo');
  assert.doesNotMatch(g3, /var cs = \['#e94a5a'/, 'sin el dibujo de tribunas en el vidrio');
  const ui = lee('public/carrera-ui.js');
  assert.match(ui, /gp3dPerf\.lite \? \{ sinEspejos: true, sinLados: true \} : \{\}/, 'solo el modo liviano los apaga (el respaldo 2D no los tiene)');
  const a3 = lee('public/gp-auto3d.js');
  assert.match(a3, /'#define GP_FRANJA 0\.011',/, 'las franjas del buzo con su ancho');
  assert.match(a3, /d = \(t < -0\.03 \|\| t > 1\.03\) \? 9\.0 : length\(R\);/, 'cada franja solo a lo largo de su tramo (sin bloques en las puntas)');
  assert.match(lee('scripts/gp-autos/limpia.py'), /esP = esP \| casco0; esB = esB & ~casco0/, 'el casco entero del color junto al audífono');
});

test('Grand Prix ronda 7d: el buzo blanco limpio con una sola franja por brazo y los guantes de la cabina de cuero oscuro', () => {
  const a3 = lee('public/gp-auto3d.js');
  assert.match(a3, /if \(q\.y < 0\.24 \|\| q\.y > 0\.43 \|\| ax > 0\.16 \|\| ax < 0\.085 \|\| q\.z < -0\.2 \|\| q\.z > 0\.12\) return 0\.0;/, 'franjas solo en los brazos');
  assert.doesNotMatch(a3, /0\.096, 0\.158, 0\.16/, 'sin la franja de la pierna');
  assert.doesNotMatch(a3, /abs\(ax - 0\.078\) < 0\.007/, 'sin la franja del torso');
  assert.match(a3, /bool gpCuerpo\(vec3 q\)/, 'el buzo blanco parejo, sin líneas teñidas');
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /var GUANTE = \{ tono: 0\.45, puno: '#121317', costura: '#e2ddd0' \};/, 'el guante más oscuro, el puño negro y la costura clara');
  assert.match(g3, /new T\.TorusGeometry\(0\.0262, 0\.0019, 6, 36\)/, 'la costura del puño');
});

test('Grand Prix ronda 7e: las manos toman el aro a las 9 y a las 3 y la pierna va blanca limpia', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /curl: \[0\.4, 1\.2, 1\.1\][^;]*agarre: \[0\.01, -0\.035, 0\.012\][^;]*ft: \[-1, 0, 0\], nt: \[0, 0, -1\][^;]*giro: 0, ang: 0\.1,/, 'los dedos cruzan el aro por delante, a las 9 y a las 3');
  assert.match(g3, /var a = sd > 0 \? MANO\.ang : Math\.PI - MANO\.ang;/, 'la mano en el ángulo de MANO.ang');
  const lp = lee('scripts/gp-autos/limpia.py');
  assert.match(lp, /cadera = esP & claro & ~guante/, 'lo del color pegado al buzo, blanco');
  assert.match(lp, /if k in BORDE:\n        cambia = dentro & M\[sub\]/, 'en el borde oscuro del cuerpo, solo el color pasa a blanco');
});

test('Grand Prix ronda 7f: desde adentro se lee el autito chocador (capó corto, anillo de goma grueso, tina y espejos pegados)', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /capot: \[\[3\.6, 2\.2, 1\.85, 4\.2\][^\n]*\[8\.6, 1\.5, 2\.7, 4\.5\]\]/, 'el capó: un domo ancho que termina a 8,6');
  assert.match(g3, /\[0, 9\.45, 2\.75\]\] \}/, 'el anillo de goma justo delante del capó');
  assert.match(g3, /espejo: \{ d: 4\.6, s: 2\.2, h: 1\.05, w: 0\.95, al: 0\.5, pie: 0\.35 \}, numero: 5\.2, numEsc: 1\.6 \}/, 'los espejos pegados al borde y el número en el domo');
  assert.doesNotMatch(g3, /CylinderGeometry\(0\.035, 0\.045, 1\.5, 10\)/, 'sin los palitos largos de los espejos');
});

test('Grand Prix ronda 7g: el borde de la tina bajo y abierto hacia los lados, y los antebrazos con el buzo blanco y la franja', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /lados: \[\[-1\.6, 1\.7, 3\.9, 2\.3\], \[1, 2, 4\.1, 2\.35\], \[3, 2\.7, 4\.4, 2\.4\], \[4\.4, 3\.4, 4\.7, 2\.45\], \[5\.4, 4, 5, 2\.5\]\]/, 'el borde más bajo y abriéndose hacia adelante, sin converger al volante');
  assert.match(g3, /franjaGiro: 0\.8,/, 'la franja a la vista (su ancho, en la ronda 7k)');
  assert.match(g3, /x\.fillRect\(MANO\.franja\[0\] \* 4, 0, MANO\.franja\[1\] \* 4, 128\);/, 'la franja del color del equipo en la manga');
  assert.match(g3, /qF\.setFromAxisAngle\(vA, /, 'la manga gira para mostrar la franja');
});

test('Grand Prix ronda 7h: las dos manos quedan sobre el aro y giran con él, con cualquier giro del volante', () => {
  const g3 = lee('public/gp3d.js');
  // las dos manos cuelgan del aro (vol), en su borde (radio VOL_R), a las 9 y a las 3 (MANO.ang); los antebrazos se recalculan
  // en cada cuadro desde la muñeca de cada mano
  assert.match(g3, /hg\.position\.set\(VOL_R \* Math\.cos\(a\), VOL_R \* Math\.sin\(a\), 0\); hg\.rotation\.z = a; vol\.add\(hg\);/, 'cada mano en el borde del aro, dentro del aro');
  assert.match(g3, /me\.hands\.vol\.rotation\.z = giroVolante\(S\.steer\); brazos\(me\);/, 'el aro gira con las manos y los antebrazos las siguen');
  assert.doesNotMatch(g3, /vol\.rotation\.z = -\(S\.steer \|\| 0\) \* 1\.2/, 'sin el giro de 1,2 rad que dejaba una mano fuera del cuadro');
  const fn = g3.match(/function giroVolante\(st\) \{[^\n]*\}/); assert.ok(fn, 'giroVolante');
  const M = {}; ['ang', 'volGiro', 'volMax', 'volAlto'].forEach((k) => { const m = g3.match(new RegExp(k + ': ([0-9.]+)')); assert.ok(m, k); M[k] = Number(m[1]); });
  assert.deepEqual([M.volGiro, M.volMax, M.volAlto], [0.4, 0.4, 0.3], 'el giro, su tope y la altura del aro');
  const giroVolante = new Function('MANO', fn[0] + '; return giroVolante;')(M);
  const R = Number(g3.match(/var VOL_R = ([0-9.]+);/)[1]);
  for (let st = -3; st <= 3; st += 0.05) {
    const th = giroVolante(st); assert.ok(Math.abs(th) <= M.volMax + 1e-9, 'el giro con tope en ' + st);
    [-1, 1].forEach((sd) => {
      const a = (sd > 0 ? M.ang : Math.PI - M.ang) + th; const x = R * Math.cos(a); const y = R * Math.sin(a);
      assert.ok(Math.abs(Math.hypot(x, y) - R) < 1e-9, 'la mano sobre el aro');
      assert.ok(y > -R * 0.45, 'la mano que baja no pasa de las 4 (ni de las 8) y queda en el cuadro: ' + st);
      assert.ok(sd * x > 0, 'cada mano en su lado del aro: ' + st);
    });
  }
  assert.ok(giroVolante(1) < 0 && giroVolante(-1) > 0, 'a la derecha, el aro gira como el reloj; a la izquierda, al revés');
});

test('Grand Prix ronda 7i: cada antebrazo entra desde abajo de la pantalla hacia su mano, sin subir sobre la mano ni tocar la tina', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /vB\.set\(ar\.sd \* MANO\.codo\[0\] \* k, -MANO\.codo\[1\] \* k, -MANO\.codo\[2\] \* k\);/, 'el codo, abajo y cerca del cuerpo');
  assert.match(g3, /new T\.LatheGeometry\(MANO\.perfil\.map\(function \(q\) \{ return new T\.Vector2\(0\.021 \* q\[0\], q\[1\]\); \}\), 24\), wM, cab\)/, 'más ancho cerca del codo, con el buzo (wM: blanco con la franja; forma de la ronda 7k)');
  assert.match(g3, /L0 - MANO\.entra \* h\.sv/, 'el antebrazo entra en el puño negro del guante');
  assert.doesNotMatch(g3, /hombro: \[/, 'sin el hombro de antes, que llevaba el brazo hacia el borde de la tina');
  const num = (re) => { const m = g3.match(re); assert.ok(m, String(re)); return m.slice(1).map(Number); };
  const [cs, ch, cd] = num(/codo: \[([0-9.]+), ([0-9.]+), ([0-9.]+)\]/); const [grosor] = num(/grosor: ([0-9.]+),/); const [ancho] = num(/codoAncho: ([0-9.]+),/);
  const [ang] = num(/ang: ([0-9.]+),/); const [vMax] = num(/volMax: ([0-9.]+),/); const [vAlto] = num(/volAlto: ([0-9.]+),/);
  const [vd, vh, vr] = num(/var VOLANTE = \[([0-9.]+), ([0-9.]+), ([0-9.]+)\];/); const [mira] = num(/var MIRA = ([0-9.]+);/);
  const lados = JSON.parse(g3.match(/lados: (\[\[[^\n]*?\]\]),/)[1]); const tina = Math.min.apply(null, lados.map((l) => l[1]));
  const sv = vr / Number(g3.match(/var VOL_R = ([0-9.]+);/)[1]);
  const rotX = (p, t) => [p[0], p[1] * Math.cos(t) - p[2] * Math.sin(t), p[1] * Math.sin(t) + p[2] * Math.cos(t)];
  const cam = (p) => rotX(p, mira * Math.PI / 180); // de la cabina a la cámara (la cabina cuelga de la cámara sin su inclinación)
  const pant = (p) => { const c = cam(p); assert.ok(c[2] < 0, 'delante de la cámara'); return [c[0] / -c[2], c[1] / -c[2]]; };
  const rCodo = 0.021 * ancho * grosor * sv;
  for (let th = -vMax; th <= vMax + 1e-9; th += 0.02) {
    [-1, 1].forEach((sd) => {
      const a = (sd > 0 ? ang : Math.PI - ang) + th;
      const mu = rotX([vr * Math.cos(a), vr * Math.sin(a), 0], -0.42); mu[1] += -(vh - vAlto); mu[2] += -vd; // la muñeca, en el aro
      const co = [sd * cs, -ch, -cd]; // el codo
      const pm = pant(mu); const pc = pant(co);
      assert.ok(pc[1] < pm[1] - 0.2, 'el codo, siempre por debajo de la muñeca en la pantalla (giro ' + th.toFixed(2) + ')');
      assert.ok(Math.abs(co[0]) + rCodo < tina && Math.abs(mu[0]) < tina, 'el antebrazo no cruza la tina (giro ' + th.toFixed(2) + ')');
      assert.ok(sd * co[0] > 0, 'cada codo de su lado');
    });
  }
});

test('Grand Prix ronda 7j: antebrazos gruesos como el guante, que entran por abajo entre el centro y su lado, con el puño negro', () => {
  const g3 = lee('public/gp3d.js');
  const num = (re) => { const m = g3.match(re); assert.ok(m, String(re)); return m.slice(1).map(Number); };
  assert.match(g3, /var wM = new T\.MeshLambertMaterial\(\{ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: MANO\.mangaLuz \}\);/, 'el buzo con sombreado (poca luz propia), mate (ronda 7k)');
  assert.ok(num(/mangaLuz: ([0-9.]+),/)[0] <= 0.1, 'sin el blanco plano');
  assert.match(g3, /x\.fillStyle = GUANTE\.puno; x\.fillRect\(0, 0, 64, MANO\.puno\);/, 'el puño negro en la muñeca de la manga');
  assert.match(g3, /var tapa = mesh\(new T\.SphereGeometry\(0\.021, 20, 12\), gH, cab\);/, 'la punta redonda, con el negro del puño');
  const [cs, ch, cd] = num(/codo: \[([0-9.]+), ([0-9.]+), ([0-9.]+)\]/); const [grosor] = num(/grosor: ([0-9.]+),/); const [ancho] = num(/codoAncho: ([0-9.]+),/);
  const [ang] = num(/ang: ([0-9.]+),/); const [vMax] = num(/volMax: ([0-9.]+),/); const [vAlto] = num(/volAlto: ([0-9.]+),/);
  const [vd, vh, vr] = num(/var VOLANTE = \[([0-9.]+), ([0-9.]+), ([0-9.]+)\];/); const [mira] = num(/var MIRA = ([0-9.]+);/); const [lente] = num(/var LENTE_V = ([0-9.]+);/);
  const sv = vr / num(/var VOL_R = ([0-9.]+);/)[0]; const r0 = 0.021 * grosor * sv;
  const lados = JSON.parse(g3.match(/lados: (\[\[[^\n]*?\]\]),/)[1]); const tina = Math.min.apply(null, lados.map((l) => l[1]));
  const W = 1920; const H = 1080; const f = (H / 2) / Math.tan(lente / 2 * Math.PI / 180);
  const rotX = (p, t) => [p[0], p[1] * Math.cos(t) - p[2] * Math.sin(t), p[1] * Math.sin(t) + p[2] * Math.cos(t)];
  const pant = (p) => { const c = rotX(p, mira * Math.PI / 180); assert.ok(c[2] < 0); return [W / 2 + f * c[0] / -c[2], H / 2 - f * c[1] / -c[2], -c[2]]; };
  const MU = 0.38; // la muñeca (el puño del guante) queda ~0,38 más afuera que el aro (medido en las capturas a 1920 x 1080)
  for (let th = -vMax; th <= vMax + 1e-9; th += 0.02) {
    [-1, 1].forEach((sd) => {
      const a = (sd > 0 ? ang : Math.PI - ang) + th; const r = vr + MU;
      const mu = rotX([r * Math.cos(a), r * Math.sin(a), 0], -0.42); mu[1] += -(vh - vAlto); mu[2] += -vd;
      const co = [sd * cs, -ch, -cd]; const pm = pant(mu); const pc = pant(co);
      // ronda 7k (Code 0: «más angostos en la muñeca, donde entra el puño del guante»): en la muñeca misma, del ancho del puño
      // (≥ 75 px); justo antes del puño (a 0,8 del perfil), al menos tan ancho como el guante (≥ 130 px)
      const perfil = JSON.parse(g3.match(/perfil: (\[\[[^\n]*?\]\]),/)[1]); const rM = perfil[perfil.length - 1][0]; const r8 = perfil.find((q) => q[1] === 0.8)[0];
      assert.ok(2 * r0 * rM * f / pm[2] >= 75, 'en la muñeca, del ancho del puño (giro ' + th.toFixed(2) + ')');
      const p8 = pant([co[0] + 0.8 * (mu[0] - co[0]), co[1] + 0.8 * (mu[1] - co[1]), co[2] + 0.8 * (mu[2] - co[2])]);
      assert.ok(2 * r0 * r8 * f / p8[2] >= 130, 'el antebrazo, al menos tan ancho como el guante cerca de la muñeca (giro ' + th.toFixed(2) + ')');
      assert.ok(pc[1] > H && pc[1] > pm[1], 'el codo, fuera de cuadro por abajo y bajo la muñeca');
      const x = pm[0] + (H - pm[1]) / (pc[1] - pm[1]) * (pc[0] - pm[0]); // por dónde entra en el borde de abajo
      if (sd < 0) assert.ok(x >= 500 && x <= 750, 'el izquierdo entra entre x 500 y 750 (giro ' + th.toFixed(2) + '): ' + Math.round(x));
      else assert.ok(x >= 1150 && x <= 1400, 'el derecho entra entre x 1150 y 1400 (giro ' + th.toFixed(2) + '): ' + Math.round(x));
      assert.ok(cs + r0 * ancho < tina, 'la tina va por fuera del brazo');
    });
  }
});

test('Grand Prix ronda 7k: los antebrazos de tela (blanco mate, pliegues suaves, franja ancha) y angostos en la muñeca', () => {
  const g3 = lee('public/gp3d.js');
  assert.match(g3, /var wM = new T\.MeshLambertMaterial\(/, 'mate: sin brillo especular ni gris metálico');
  assert.doesNotMatch(g3, /var wM = phong\(/, 'sin el material con brillo');
  assert.match(g3, /pliegues: \[0\.3, 0\.72\], pliegue: 0\.16,/, 'dos pliegues suaves a lo largo');
  assert.match(g3, /MANO\.pliegues\.forEach\(function \(u\) \{ var g = x\.createLinearGradient\(/, 'los pliegues, sombras degradadas a lo largo (no anillos)');
  assert.match(g3, /franja: \[6\.75, 2\.5\],/, 'la franja del equipo, más ancha');
  assert.match(g3, /x\.fillStyle = '#' \+ c0; x\.fillRect\(MANO\.franja\[0\] \* 4, 0, MANO\.franja\[1\] \* 4, 128\);/, 'la franja a lo largo, del color del equipo');
  const perfil = JSON.parse(g3.match(/perfil: (\[\[[^\n]*?\]\]),/)[1]); const ancho = Number(g3.match(/codoAncho: ([0-9.]+),/)[1]);
  assert.equal(Math.max.apply(null, perfil.map((q) => q[0])), ancho, 'lo más ancho del perfil es MANO.codoAncho (la prueba de la tina lo usa)');
  assert.ok(perfil[perfil.length - 1][0] < 0.65 * perfil[0][0], 'mucho más angosto en la muñeca que en el codo');
  assert.ok(perfil.every((q, i) => i === 0 || q[1] > perfil[i - 1][1]), 'el perfil, del codo a la muñeca');
});
