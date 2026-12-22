// /gps: la vista a bordo v5 (Cote, 22 dic: la cámara dentro del auto digitalizado; imagen aprobada pov-v5.png). Baja el
// decodificador meshopt y los GLB livianos de public/img/gp/pov/ (el propio, con el piloto, a 2k; el rival a 1k) y arma
// window.GP_POV antes de crear la vista 3D (gp3d.js lo lee al crearse). El propio va sin la cabeza ni las orejas del conejo:
// fuera los triángulos sobre y −0,015 con z > −0,36, medidos con matrixWorld (el GLB va cuantizado: la escala está en el nodo).
// Si no hay decodificador o no baja el GLB rojo, GPPov.cargar llama a listo(false) y el celular queda en la vista 2D.
(function (root) {
  var COLORES = ['rojo', 'celeste', 'verde', 'amarillo', 'morado'];
  var DIR = '/img/gp/pov/';
  var CAM = { p: [0, -0.02, 0], mira: 30, fov: 104, near: 0.02, corte: -0.015, cortaZ: -0.36, expo: 0.8, llave: 3, env: 1 };
  // cada GLB tiene su propia base (el alto del piso) y su propia cámara a bordo (Code 0, 22 dic). p: [x, y, z] en unidades del
  // GLB; corte: sobre esa altura (y con z > cortaZ) se sacan los triángulos de la cabeza
  var POR_COLOR = {
    rojo: { base: 0.405, p: [0, -0.02, 0], corte: -0.015 },
    celeste: { base: 0.4547, p: [0, 0.01, 0], corte: 0 },
    verde: { base: 0.4166, p: [0, -0.035, 0.05], corte: -0.025 },
    amarillo: { base: 0.4529, p: [0, -0.03, -0.02], corte: -0.02 },
    morado: { base: 0.433, p: [0, -0.036, -0.044], corte: -0.04 }
  };
  var estado = 0; var espera = []; var ok = false;
  function sinCabeza(T, sc, yc, zc) {
    var out = sc.clone(true); out.updateMatrixWorld(true); var v3 = new T.Vector3();
    out.traverse(function (o) {
      if (!o.isMesh || !o.geometry.index) return; var geo = o.geometry; var P = geo.attributes.position; var I = geo.index; var keep = []; var M = o.matrixWorld;
      var Y = new Float32Array(P.count), Z = new Float32Array(P.count);
      for (var k = 0; k < P.count; k++) { v3.fromBufferAttribute(P, k).applyMatrix4(M); Y[k] = v3.y; Z[k] = v3.z; }
      for (var t = 0; t < I.count; t += 3) {
        var a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2);
        if ((Y[a] + Y[b] + Y[c]) / 3 > yc && (Z[a] + Z[b] + Z[c]) / 3 > zc) continue;
        keep.push(a, b, c);
      }
      var g2 = geo.clone(); g2.setIndex(keep); o.geometry = g2;
    });
    out.userData.base = sc.userData.base; return out;
  }
  function fin(bien) {
    if (estado === 2) return; estado = 2; ok = !!bien;
    var e = espera; espera = []; e.forEach(function (f) { try { f(ok); } catch (er) { if (root.console) console.error(er); } });
  }
  function cargar(T, listo) {
    if (estado === 2) { if (listo) listo(ok); return; }
    if (listo) espera.push(listo);
    if (estado === 1) return; estado = 1;
    setTimeout(function () { fin(false); }, 25000);
    function bajar() {
      if (!T || !T.GLTFLoader || !root.MeshoptDecoder) { fin(false); return; }
      var dec = root.MeshoptDecoder; var listoDec = dec.ready && dec.ready.then ? dec.ready : null;
      function seguir() {
        var G = { propio: {}, rival: {} }; var faltan = COLORES.length * 2;
        function uno() {
          if (--faltan) return;
          if (!G.propio.rojo || !G.rival.rojo) { fin(false); return; }
          var P = { real: true, p: CAM.p, mira: CAM.mira, fov: CAM.fov, near: CAM.near, expo: CAM.expo, llave: CAM.llave, env: CAM.env, v5: true, glb: { yo: {}, riv: {} }, cams: {} };
          COLORES.forEach(function (c) {
            var pr = G.propio[c] || null; var rv = G.rival[c] || null;
            if (pr) { P.glb.yo[c] = sinCabeza(T, pr, POR_COLOR[c].corte, CAM.cortaZ); P.cams[c] = { p: POR_COLOR[c].p }; }
            P.glb.riv[c] = rv || pr || null;
          });
          root.GP_POV = P; fin(true);
        }
        COLORES.forEach(function (c) {
          ['propio', 'rival'].forEach(function (cl) {
            var L = new T.GLTFLoader(); L.setMeshoptDecoder(dec);
            L.load(DIR + 'auto-' + c + '-' + cl + '.glb', function (g) { g.scene.userData.base = POR_COLOR[c].base; G[cl][c] = g.scene; uno(); }, null, function () { uno(); });
          });
        });
      }
      if (listoDec) listoDec.then(seguir, function () { fin(false); }); else seguir();
    }
    function conDec() {
      if (root.MeshoptDecoder) { bajar(); return; }
      var s = document.createElement('script'); s.src = '/vendor/meshopt_decoder.js'; s.async = true; s.onload = bajar; s.onerror = function () { fin(false); }; document.head.appendChild(s);
    }
    if (typeof document === 'undefined') { fin(false); return; }
    if (T && T.GLTFLoader) conDec();
    else { var s0 = document.createElement('script'); s0.src = '/vendor/GLTFLoader.js'; s0.async = true; s0.onload = conDec; s0.onerror = function () { fin(false); }; document.head.appendChild(s0); }
  }
  root.GPPov = { cargar: cargar, CAM: CAM, POR_COLOR: POR_COLOR, COLORES: COLORES, sinCabeza: sinCabeza };
})(typeof window !== 'undefined' ? window : this);
