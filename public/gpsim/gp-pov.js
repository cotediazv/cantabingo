// /gps: la vista a bordo v5 (Cote, 22 dic: la cámara dentro del auto digitalizado; imagen aprobada pov-v5.png). Baja el
// decodificador meshopt y los GLB livianos de public/img/gp/pov/ (el propio, con el piloto, a 2k; el rival a 1k) y arma
// window.GP_POV (gp3d.js lo lee en cada cuadro). El propio va sin la cabeza ni las orejas del conejo: fuera los triángulos
// sobre el corte de su color con z > −0,36, medidos con matrixWorld (el GLB va cuantizado: la escala está en el nodo).
// Lo que baja (consejo, 22 dic: 20 a 40 celulares en el wifi del local): el celular, solo el propio de SU color y los rivales
// de los otros colores; la tele del tablero (op.todos), los cinco propios y los cinco rivales. Los rivales, recién con el
// propio ya llegado (ronda 7). estado(): null mientras baja, false (la 2D) o true (la v5), lo que se le avisó a listo().
// No hay un tope de tiempo total: si la red va lenta, el celular sigue en 2D y pasa a la v5 apenas llega su GLB propio. Si la
// descarga no avanza en ESPERA_MS, listo(false) (la 2D), y si después llega, listo(true) igual. GP_POV aparece recién con el
// GLB propio listo (nunca a medias); los rivales se suman al llegar (mientras, el modelo de siempre de ese color).
(function (root) {
  var COLORES = ['rojo', 'celeste', 'verde', 'amarillo', 'morado'];
  var DIR = '/img/gp/pov/';
  var ESPERA_MS = 45000;
  var CAM = { mira: 30, fov: 104, near: 0.02, cortaZ: -0.36, expo: 0.8, llave: 3, env: 1, aspecto: 844 / 390 };
  // Cada GLB tiene su propia base (el alto del piso) y su propia cámara a bordo (Code 0, 22 dic). En unidades del GLB:
  // p: la cámara [x, y, z]; corte: sobre esa altura (y con z > cortaZ) se sacan los triángulos de la cabeza; vol: el centro del
  // aro del volante y su radio (el aro, los guantes y los antebrazos giran alrededor de la columna, EJE, hacia el piloto).
  var EJE = [0, 0.69, -0.72];
  // (ronda 6, encuadre parejo: cada cámara movida para que el borde de arriba del aro caiga donde el del rojo; el horizonte es el
  // mismo en los cinco, mira 30°. El aro del celeste es más ancho y queda más cerca: se ve un poco más grande)
  // (ronda 7, Code 0: verde, la cámara en [0, −0,025, 0,035], con el corte 2 cm bajo ella (−0,045; con −0,025 el cuello quedaba
  // cruzando la vista a la altura de la cámara); celeste, opción D: la cámara 2 cm más alta y 8 cm más atrás (−0,08; con −0,09 se veía la placa del pecho en la tele), el mismo lente y
  // la cabeza cortada sobre −0,07: su aro tipo yoke mide 1,77 veces el del rojo y por eso se ve más ancho. pecho: además, lo
  // que queda bajo la cámara al centro (|x| < 0,03, y > −0,3, z < −0,03: la placa KRB del pecho), que asomaba abajo en la tele)
  var POR_COLOR = {
    rojo: { base: 0.405, p: [0, -0.02, 0], corte: -0.015, vol: { c: [0, -0.15, 0.148], r: 0.09 } },
    celeste: { base: 0.4547, p: [0, 0.02, -0.08], corte: -0.07, vol: { c: [0, -0.14, 0.09], r: 0.11 }, pecho: { x: 0.03, y: -0.3, z: -0.03 } },
    verde: { base: 0.4166, p: [0, -0.025, 0.035], corte: -0.045, vol: { c: [0, -0.15, 0.175], r: 0.09 } },
    amarillo: { base: 0.4529, p: [0, -0.04, -0.02], corte: -0.02, vol: { c: [0, -0.147, 0.11], r: 0.09 } },
    morado: { base: 0.433, p: [0, -0.036, -0.044], corte: -0.04, vol: { c: [0, -0.155, 0.11], r: 0.09 } }
  };
  var REF = { rojo: '#ff0a12', celeste: '#00a6ff', verde: '#00d23c', amarillo: '#ffc400', morado: '#8a1fff' };
  function nombre(col) { // de '#hex' (o el nombre) al color de la tabla: el de tono más cercano
    if (POR_COLOR[col]) return col;
    var T = root.THREE; if (!T || !col) return 'rojo';
    var h0 = {}; new T.Color(col).getHSL(h0); var mej = 'rojo'; var dm = 9;
    for (var cn in REF) { var h1 = {}; new T.Color(REF[cn]).getHSL(h1); var d = Math.abs(h1.h - h0.h); d = Math.min(d, 1 - d); if (d < dm) { dm = d; mej = cn; } }
    return mej;
  }
  function sinCabeza(T, sc, yc, zc, pe) {
    var out = sc.clone(true); out.updateMatrixWorld(true); var v3 = new T.Vector3();
    out.traverse(function (o) {
      if (!o.isMesh || !o.geometry.index) return; var geo = o.geometry; var P = geo.attributes.position; var I = geo.index; var keep = []; var M = o.matrixWorld;
      var X = new Float32Array(P.count), Y = new Float32Array(P.count), Z = new Float32Array(P.count);
      for (var k = 0; k < P.count; k++) { v3.fromBufferAttribute(P, k).applyMatrix4(M); X[k] = v3.x; Y[k] = v3.y; Z[k] = v3.z; }
      for (var t = 0; t < I.count; t += 3) {
        var a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); var ym = (Y[a] + Y[b] + Y[c]) / 3; var zm = (Z[a] + Z[b] + Z[c]) / 3;
        if (ym > yc && zm > zc) continue;
        if (pe && zm > zc && zm < pe.z && ym > pe.y && Math.abs((X[a] + X[b] + X[c]) / 3) < pe.x) continue; // (el pecho y su placa, bajo la cámara)
        keep.push(a, b, c);
      }
      var g2 = geo.clone(); g2.setIndex(keep); o.geometry = g2;
    });
    out.userData.base = sc.userData.base; return out;
  }
  // El volante que gira (consejo, 22 dic: «el volante y los guantes del GLB no giran»): en el sombreador, cada vértice gira
  // alrededor de la columna con un peso: 1 en el aro y las manos, que baja por los antebrazos hasta 0 cerca de los codos; nada
  // delante del aro (las piernas, el capó) ni al centro del cuerpo. uVolG: el ángulo (el mismo de antes, vol.rotation.z).
  var VOL_GLSL = [
    'uniform float uVolG; uniform vec3 uVolC; uniform vec3 uVolA; uniform vec2 uVolR; uniform mat4 uVolM; uniform mat4 uVolMi;',
    'float volPeso(vec3 p) {',
    '  vec3 d = p - uVolC; float s = dot(d, uVolA); float r = length(d);',
    '  float aro = (1.0 - smoothstep(uVolR.x, uVolR.x + 0.03, r)) * smoothstep(-0.045, -0.02, s);',
    '  float brazo = (1.0 - smoothstep(uVolR.x + 0.03, uVolR.y, r)) * smoothstep(0.035, 0.07, abs(p.x)) * smoothstep(-0.01, 0.03, s);',
    '  return max(aro, brazo);',
    '}',
    'vec3 volGira(vec3 v, float a) { vec3 k = uVolA; float c = cos(a); float s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }'
  ].join('\n');
  function volante(T, sc, cn) {
    var D = POR_COLOR[cn].vol; var u = null;
    sc.updateMatrixWorld(true);
    sc.traverse(function (o) {
      if (!o.isMesh || u) return;
      var M = o.matrixWorld.clone(); var Mi = M.clone().invert();
      u = { uVolG: { value: 0 }, uVolC: { value: new T.Vector3().fromArray(D.c) }, uVolA: { value: new T.Vector3().fromArray(EJE).normalize() }, uVolR: { value: new T.Vector2(D.r + 0.02, D.r + 0.2) }, uVolM: { value: M }, uVolMi: { value: Mi } };
      var mt = o.material.clone(); o.material = mt;
      mt.onBeforeCompile = function (sh) {
        for (var k in u) sh.uniforms[k] = u[k];
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VOL_GLSL)
          .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  float volW = volPeso((uVolM * vec4(position, 1.0)).xyz) * uVolG; objectNormal = volGira(objectNormal, volW);')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n  { vec3 pw = (uVolM * vec4(transformed, 1.0)).xyz; pw = uVolC + volGira(pw - uVolC, volPeso(pw) * uVolG); transformed = (uVolMi * vec4(pw, 1.0)).xyz; }');
      };
      mt.customProgramCacheKey = function () { return 'gpVol-' + cn; };
    });
    return u;
  }
  var cola = []; var ok = null; var T0 = null; var dec = null; var pide = {}; var falla = {}; var esperan = {}; var ultimo = 0; var vigia = null;
  function avisar(bien) { if (ok === true || (ok === false && !bien)) return; ok = !!bien; cola.forEach(function (f) { try { f(ok); } catch (er) { if (root.console) console.error(er); } }); }
  function pov() { // GP_POV se crea con el primer propio listo, entero (nunca a medias)
    if (!root.GP_POV) root.GP_POV = { real: true, mira: CAM.mira, fov: CAM.fov, near: CAM.near, expo: CAM.expo, llave: CAM.llave, env: CAM.env, aspecto: CAM.aspecto, v5: true, glb: { yo: {}, riv: {} }, cams: {}, vol: {} };
    return root.GP_POV;
  }
  function llego(cn, cl, sc) {
    sc.userData.base = POR_COLOR[cn].base;
    if (cl === 'rival') { if (root.GP_POV) root.GP_POV.glb.riv[cn] = sc; else (esperan.riv = esperan.riv || {})[cn] = sc; return; }
    var yo = sinCabeza(T0, sc, POR_COLOR[cn].corte, CAM.cortaZ, POR_COLOR[cn].pecho); var vol = volante(T0, yo, cn); // (el original con la cabeza no queda en memoria)
    var P = pov(); P.vol[cn] = vol; P.cams[cn] = { p: POR_COLOR[cn].p }; P.glb.yo[cn] = yo;
    if (esperan.riv) { for (var k in esperan.riv) P.glb.riv[k] = esperan.riv[k]; esperan.riv = null; }
  }
  function vigilar() { // sin avanzar la descarga en ESPERA_MS: la 2D, no definitiva
    if (vigia) return;
    vigia = setInterval(function () { if (ok !== null) { clearInterval(vigia); vigia = null; return; } if (Date.now() - ultimo > ESPERA_MS) avisar(false); }, 1000);
  }
  function bajarUno(cn, cl, listo) {
    var k = cn + '-' + cl; if (listo) (esperan[k] = esperan[k] || []).push(listo); if (pide[k]) return; pide[k] = 1;
    var fin = function (b) { var e = esperan[k] || []; esperan[k] = []; e.forEach(function (f) { f(b); }); };
    var L = new T0.GLTFLoader(); L.setMeshoptDecoder(dec); ultimo = Date.now();
    L.load(DIR + 'auto-' + cn + '-' + cl + '.glb', function (g) { ultimo = Date.now(); try { llego(cn, cl, g.scene); fin(true); } catch (er) { falla[k] = 1; fin(false); } },
      function () { ultimo = Date.now(); }, function () { falla[k] = 1; fin(false); });
  }
  // op.todos: los cinco propios (la tele del tablero); op.propio(): el color del piloto ('#hex' o nombre; null si no se sabe)
  // listo(ok) puede llamarse dos veces: false (la descarga se detuvo) y después true (llegó igual)
  function cargar(T, listo, op) {
    op = op || {}; if (listo) { cola.push(listo); if (ok === true) { listo(true); return; } }
    if (T0) return; T0 = T;
    if (typeof document === 'undefined') { avisar(false); return; }
    function empezar() {
      if (!T.GLTFLoader || !root.MeshoptDecoder) { avisar(false); return; }
      dec = root.MeshoptDecoder; var rd = dec.ready && dec.ready.then ? dec.ready : null;
      var seguir = function () {
        ultimo = Date.now(); vigilar(); var t1 = Date.now();
        var elegir = function () { // el color del piloto (hasta 6 s; si no, el rojo, el del piloto en /gps)
          var c = op.propio ? op.propio() : null; if (!c && !op.todos && Date.now() - t1 < 6000) { setTimeout(elegir, 300); return; }
          var mios = op.todos ? COLORES.slice() : [nombre(c || 'rojo')]; var faltan = mios.length; var bien = 0; var riv = false;
          // ronda 7 (consejo, 22 dic: con 3 Mbps la v5 llegó a los 17,2 s en vez de 22,7 s): los rivales se piden recién cuando llega el
          // GLB propio (la tele, con el primero de sus cinco propios), así el propio baja solo y con todo el ancho de la red
          var rivales = function () { if (riv) return; riv = true; COLORES.forEach(function (cn) { if (op.todos || cn !== mios[0]) bajarUno(cn, 'rival'); }); }; // (el rival de su color no se ve: es él)
          mios.forEach(function (cn) { bajarUno(cn, 'propio', function (b) { if (b) { bien++; rivales(); } if (--faltan) return; avisar(bien > 0); }); });
        };
        elegir();
      };
      if (rd) rd.then(seguir, function () { avisar(false); }); else seguir();
    }
    function conDec() {
      if (root.MeshoptDecoder) { empezar(); return; }
      var s = document.createElement('script'); s.src = '/vendor/meshopt_decoder.js'; s.async = true; s.onload = empezar; s.onerror = function () { avisar(false); }; document.head.appendChild(s);
    }
    if (T.GLTFLoader) conDec();
    else { var s0 = document.createElement('script'); s0.src = '/vendor/GLTFLoader.js'; s0.async = true; s0.onload = conDec; s0.onerror = function () { avisar(false); }; document.head.appendChild(s0); }
  }
  // un propio que no se bajó (el piloto cambió de color): se pide y, al llegar, gp3d.js rearma el auto
  function pedir(col) { var cn = nombre(col); if (!T0 || !dec || (root.GP_POV && root.GP_POV.glb.yo[cn]) || falla[cn + '-propio']) return; bajarUno(cn, 'propio'); }
  root.GPPov = { cargar: cargar, pedir: pedir, estado: function () { return ok; }, nombre: nombre, CAM: CAM, POR_COLOR: POR_COLOR, EJE: EJE, COLORES: COLORES, sinCabeza: sinCabeza };
})(typeof window !== 'undefined' ? window : this);
