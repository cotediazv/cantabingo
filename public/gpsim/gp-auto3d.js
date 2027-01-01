// Grand Prix: el auto en 3D (three.js r149, public/vendor/three.min.js). Un autito chocador moderno de carrera
// (Cote, 20 dic: «autos hermosos… como autitos chocadores, pero modernos», colores fuertes como el GC, sin pasteles,
// sin líneas ni contorno blanco). ES5 para el Chrome antiguo de los decodificadores.
// Uso: var auto = GPAuto3D.crear(THREE, '#f0281e'); escena.add(auto);
//   El auto mira hacia +X, Y hacia arriba, mide ~4,6 de largo y ~3,0 de ancho (ruedas incluidas), apoyado en y = 0.
//   Para los reflejos de la pintura: escena.environment = GPAuto3D.entorno(THREE, renderer);
// Colores de los equipos (los del GC, más saturados): GPAuto3D.COLORES.rojo, .celeste, .verde, .amarillo, .morado
(function (root) {
  'use strict';

  var COLORES = { rojo: '#ff0a12', celeste: '#00a6ff', verde: '#00d23c', amarillo: '#ffc400', morado: '#8a1fff' }; // al máximo de saturación (Cote, 21 dic: «un rojo más potente… aquí hay unos rojos súper apagados»)

  // Contorno redondeado (vista de arriba): x adelante, y al lado. Adelante y atrás con curva amplia.
  function contorno(T, L, W, rf, rb) {
    var s = new T.Shape(); var hl = L / 2; var hw = W / 2;
    s.moveTo(-hl + rb, -hw);
    s.lineTo(hl - rf, -hw);
    s.quadraticCurveTo(hl, -hw, hl, -hw + rf);
    s.lineTo(hl, hw - rf);
    s.quadraticCurveTo(hl, hw, hl - rf, hw);
    s.lineTo(-hl + rb, hw);
    s.quadraticCurveTo(-hl, hw, -hl, hw - rb);
    s.lineTo(-hl, -hw + rb);
    s.quadraticCurveTo(-hl, -hw, -hl + rb, -hw);
    return s;
  }

  // Extrusión hacia arriba (Y) de un contorno, con bisel redondo
  function losa(T, shape, alto, bisel, mat, segs) {
    var g = new T.ExtrudeGeometry(shape, { depth: alto, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: segs || 6, curveSegments: 28 });
    g.rotateX(-Math.PI / 2); g.computeVertexNormals();
    return new T.Mesh(g, mat);
  }

  // El color del equipo al máximo de saturación (Cote, 21 dic): el mismo tono, saturación 100 % y luz entre 0,45 y 0,52, para
  // que el auto se vea del color puro aunque llegue el color más suave del GC (#e5413a, #3fb8ea…)
  function puro(T, hex) { var c = new T.Color(hex); var hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, 1, Math.max(0.45, Math.min(0.52, hsl.l))); return '#' + c.getHexString(); }
  function aclarar(T, hex, k) { var c = new T.Color(hex); var hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(0.92, hsl.l + k)); return c; }

  // El conejo oficial del Grand Prix (aprobado por Cote, 21 dic, con la imagen de referencia): un robotito ROJO, siempre rojo
  // (el color del equipo va en el auto). Casco rojo brillante con dos orejas largas rojas (por dentro blanco rosado), la cara
  // una pantalla negra brillante con dos ojos cian encendidos (#3ff0ff) y una sonrisa cian, audífonos gris oscuro a los lados,
  // traje blanco con hombros y guantes rojos y en el pecho una placa blanca con «KRB» rojo. Va en su propio grupo (`piloto`):
  // en la vista a bordo el del propio auto no se ve desde la cabina (gp3d.js).
  // El color del conejo es un parámetro (Code 0, 21 dic: por si Cote elige «todo del color del equipo»): conejo(T, { casco,
  // traje }) o GPAuto3D.crear(T, color, { conejo: { casco, traje } }); sin nada, el oficial (casco rojo y traje blanco).
  var CONEJO_ROJO = '#f2121b'; var CONEJO_BLANCO = '#f4f5f8'; var CONEJO_OJO = '#3ff0ff';
  var logoTex = null;
  function logoKRB(T) {
    if (logoTex || typeof document === 'undefined') return logoTex;
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; var x = cv.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 160);
    x.strokeStyle = CONEJO_ROJO; x.lineWidth = 10; x.strokeRect(9, 9, 238, 142);
    x.fillStyle = CONEJO_ROJO; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '900 92px Arial, Helvetica, sans-serif'; x.fillText('KRB', 128, 70);
    x.font = '800 36px Arial, Helvetica, sans-serif'; x.fillText('STAGE', 128, 126);
    logoTex = new T.CanvasTexture(cv); logoTex.anisotropy = 4;
    return logoTex;
  }
  // un brazo (cápsula de radio r) del punto a al punto b
  function entre(T, r, a, b, mat) {
    var d = new T.Vector3().subVectors(b, a); var m = new T.Mesh(new T.CapsuleGeometry(r, Math.max(0.01, d.length()), 8, 16), mat);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); m.position.addVectors(a, b).multiplyScalar(0.5); return m;
  }
  function conejo(T, op) {
    op = op || {}; var cCasco = op.casco || CONEJO_ROJO; var cTraje = op.traje || CONEJO_BLANCO;
    var p = new T.Group(); p.name = 'piloto';
    var rojo = new T.MeshPhysicalMaterial({ color: new T.Color(cCasco), metalness: 0.12, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.6 });
    var blanco = new T.MeshPhysicalMaterial({ color: new T.Color(cTraje), metalness: 0.05, roughness: 0.35, clearcoat: 0.5, envMapIntensity: 0.5 });
    var gris = new T.MeshPhysicalMaterial({ color: 0x34373f, metalness: 0.55, roughness: 0.3, clearcoat: 0.6 });
    var grisClaro = new T.MeshStandardMaterial({ color: 0x8b909a, metalness: 0.8, roughness: 0.25 });
    var visor = new T.MeshPhysicalMaterial({ color: 0x040507, metalness: 0.35, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 });
    var luz = new T.MeshStandardMaterial({ color: new T.Color(CONEJO_OJO), emissive: new T.Color(CONEJO_OJO), emissiveIntensity: 2.2, roughness: 0.3 });
    var orejaIn = new T.MeshStandardMaterial({ color: '#c3c7cf', metalness: 0.6, roughness: 0.3 }); // por dentro gris plateado, como la imagen de referencia
    function pon(m, x, y, z) { m.position.set(x || 0, y || 0, z || 0); p.add(m); return m; }
    // cuerpo: traje blanco de piloto con vivos rojos, cuello gris, hombros rojos y brazos gruesos de manga blanca con guantes
    // rojos grandes de robot (Cote, 21 dic: los brazos y guantes como la imagen), apoyados en el volante
    var torso = pon(new T.Mesh(new T.CapsuleGeometry(0.22, 0.26, 8, 20), blanco), -0.42, 1.52, 0); torso.scale.set(0.85, 1, 1.3);
    pon(new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.14, 20), gris), -0.4, 1.9, 0);
    var cuello = pon(new T.Mesh(new T.TorusGeometry(0.115, 0.028, 10, 28), rojo), -0.4, 1.83, 0); cuello.rotation.x = Math.PI / 2; cuello.scale.set(1, 1.25, 1);
    [-1, 1].forEach(function (sd) {
      var vivo = pon(new T.Mesh(new T.CapsuleGeometry(0.022, 0.3, 4, 10), rojo), -0.4, 1.5, sd * 0.27); vivo.scale.set(1, 1, 0.6); // el vivo rojo del costado del traje
      pon(new T.Mesh(new T.SphereGeometry(0.13, 24, 16), rojo), -0.42, 1.7, sd * 0.29);
      var hom = new T.Vector3(-0.4, 1.68, sd * 0.31); var mun = new T.Vector3(0.0, 1.47, sd * 0.19); // del hombro a la muñeca
      var br = entre(T, 0.085, hom, mun, blanco); p.add(br);
      var pu = new T.Mesh(new T.CylinderGeometry(0.098, 0.09, 0.08, 20), rojo); pu.position.copy(mun); pu.quaternion.copy(br.quaternion); p.add(pu); // el puño del guante
      var gu = pon(new T.Mesh(new T.SphereGeometry(0.11, 24, 16), rojo), 0.07, 1.43, sd * 0.155); gu.scale.set(1.1, 0.95, 1.05); // la mano, tomada del volante
      var pul = pon(new T.Mesh(new T.CapsuleGeometry(0.035, 0.07, 4, 10), rojo), 0.1, 1.52, sd * 0.12); pul.rotation.x = sd * 0.5; // el pulgar
    });
    var tex = logoKRB(T);
    var placa = pon(new T.Mesh(new T.PlaneGeometry(0.24, 0.15), new T.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.4 })), -0.225, 1.64, 0);
    placa.rotation.y = Math.PI / 2; placa.rotation.x = -0.12; placa.name = 'logo';
    // cabeza: casco rojo con la pantalla negra, ojos y sonrisa cian y los audífonos
    var hc = new T.Group(); hc.position.set(-0.38, 2.12, 0); hc.name = 'cabeza'; p.add(hc);
    hc.add(new T.Mesh(new T.SphereGeometry(0.34, 48, 32), rojo));
    var vis = new T.Mesh(new T.SphereGeometry(0.347, 48, 24, -Math.PI / 2.7, Math.PI / 1.35, Math.PI * 0.27, Math.PI * 0.48), visor); vis.rotation.y = Math.PI; hc.add(vis); // la pantalla negra grande de la cara
    [-1, 1].forEach(function (sd) {
      var az = sd * 0.32; var el = 0.12; var r = 0.348;
      var ojo = new T.Mesh(new T.SphereGeometry(0.068, 20, 16), luz); ojo.scale.set(0.5, 1.08, 1); // ojos redondos y alegres (Cote, 21 dic: «quiero que los conejos vayan sonrientes, no enojados»)
      ojo.position.set(r * Math.cos(el) * Math.cos(az), r * Math.sin(el), r * Math.cos(el) * Math.sin(az)); ojo.rotation.y = -az; ojo.name = 'ojo'; hc.add(ojo);
      var au = new T.Mesh(new T.CylinderGeometry(0.125, 0.125, 0.1, 28), gris); au.rotation.x = Math.PI / 2; au.position.set(-0.01, -0.02, sd * 0.32); hc.add(au);
      var ai = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.03, 24), grisClaro); ai.rotation.x = Math.PI / 2; ai.position.set(-0.01, -0.02, sd * 0.375); hc.add(ai);
    });
    var sg = new T.Group(); sg.position.set(0.336, -0.03, 0); sg.rotation.y = Math.PI / 2; hc.add(sg);
    var son = new T.Mesh(new T.TorusGeometry(0.092, 0.024, 10, 32, Math.PI * 0.7), luz); son.rotation.z = -Math.PI / 2 - Math.PI * 0.35; son.name = 'sonrisa'; sg.add(son); // la sonrisa, ancha y gruesa: se lee desde la tribuna
    // orejas largas rojas, por dentro blanco rosado, mirando hacia adelante
    [-1, 1].forEach(function (sd) {
      var ear = new T.Group();
      var e1 = new T.Mesh(new T.CapsuleGeometry(0.085, 0.5, 8, 18), rojo); e1.position.y = 0.33; e1.scale.set(0.6, 1, 1); ear.add(e1);
      var e2 = new T.Mesh(new T.CapsuleGeometry(0.05, 0.38, 6, 14), orejaIn); e2.position.set(0.034, 0.34, 0); e2.scale.set(0.45, 1, 1); ear.add(e2);
      ear.add(new T.Mesh(new T.CylinderGeometry(0.07, 0.08, 0.1, 18), gris));
      ear.position.set(-0.02, 0.26, sd * 0.14); ear.rotation.x = sd * 0.2; ear.rotation.z = -0.08; ear.name = 'oreja'; hc.add(ear);
    });
    p.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    return p;
  }

  // El autito chocador de la imagen de referencia (Cote, 21 dic: «Tiene que verse mucho mejor el auto en la pista, la vista
  // desde arriba»), visto desde arriba: carrocería brillante y redonda tipo auto deportivo, del color del equipo, con capó
  // largo, guardabarros marcados, dos focos delanteros alargados y una toma de aire; un ANILLO DE GOMA NEGRO grueso alrededor
  // de todo el auto y SIN RUEDAS A LA VISTA; la cabina abierta con el asiento negro, el volante y el conejo; un alerón chico
  // atrás. Sin sombra, halo ni contorno debajo (Cote, 21 dic: «ese reflejo abajo que no tiene ningún sentido»): solo el auto.
  // La carrocería es una superficie hecha a mano: la planta es una superelipse y la altura sale de cuerpoY(x, z).
  var CU = { af: 1.85, ab: 1.7, b: 1.02, nf: 2.4, nb: 3.0, y0: 0.3, cx: -0.45, ca: 0.8, cb: 0.6 };
  function ss(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function supD(x, z, A, B, n) { return Math.pow(Math.pow(Math.abs(x) / A, n) + Math.pow(Math.abs(z) / B, n), 1 / n); }
  function plantaD(x, z) { return x >= 0 ? supD(x, z, CU.af, CU.b, CU.nf) : supD(x, z, CU.ab, CU.b, CU.nb); }
  // la altura de la carrocería sobre el suelo en (x, z), sin el borde redondeado
  function techo(x, z) {
    var h = 0.8 + 0.44 * ss(1.85, 0.25, x) + 0.2 * ss(-0.25, -1.05, x) - 0.06 * ss(-1.35, -1.75, x);
    var az = Math.abs(z) / CU.b;
    h += 0.13 * Math.exp(-Math.pow((az - 0.64) / 0.18, 2)) * ss(-0.1, 0.5, x) * ss(1.9, 1.2, x); // los guardabarros de adelante
    h += 0.07 * Math.exp(-Math.pow((az - 0.7) / 0.2, 2)) * ss(-0.4, -0.9, x); // las caderas de atrás
    var dc = supD(x - CU.cx, z, CU.ca, CU.cb, 2.4); h -= 0.78 * (1 - ss(0.72, 1.04, dc)); // el hueco de la cabina
    return h;
  }
  function cuerpoY(x, z) { var d = Math.min(1, plantaD(x, z)); return CU.y0 + (techo(x, z) - CU.y0) * Math.pow(1 - Math.pow(d, 5), 0.42); }
  function carroceriaGeo(T) {
    var NT = 200; var NR = 70; var pos = []; var nor = []; var idx = []; var e = 0.002;
    for (var i = 0; i <= NT; i++) {
      var t = i / NT * Math.PI * 2; var c = Math.cos(t); var s = Math.sin(t);
      var nx = c >= 0 ? CU.nf : CU.nb; var A = c >= 0 ? CU.af : CU.ab;
      var px = A * (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 / nx); var pz = CU.b * (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), 2 / nx);
      for (var j = 0; j <= NR; j++) {
        var d = Math.sin(j / NR * Math.PI / 2); var x = px * d; var z = pz * d; var y = cuerpoY(x, z);
        pos.push(x, y, z);
        var n;
        if (d > 0.9995) { n = new T.Vector3(px, 0, pz).normalize(); }
        else {
          var gx = (cuerpoY(x + e, z) - cuerpoY(x - e, z)) / (2 * e); var gz = (cuerpoY(x, z + e) - cuerpoY(x, z - e)) / (2 * e);
          n = new T.Vector3(-gx, 1, -gz).normalize();
        }
        nor.push(n.x, n.y, n.z);
      }
    }
    for (i = 0; i < NT; i++) for (var k = 0; k < NR; k++) {
      var a = i * (NR + 1) + k; var b = a + NR + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    var g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    return g;
  }
  // el anillo de goma: un tubo grueso que sigue la planta, un poco por fuera de la carrocería
  function anilloGeo(T, sale, r) {
    var pts = []; var N = 96;
    for (var i = 0; i < N; i++) {
      var t = i / N * Math.PI * 2; var c = Math.cos(t); var s = Math.sin(t); var nx = c >= 0 ? CU.nf : CU.nb; var A = (c >= 0 ? CU.af : CU.ab) + sale;
      pts.push(new T.Vector3(A * (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 / nx), 0, (CU.b + sale) * (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), 2 / nx)));
    }
    var g = new T.TubeGeometry(new T.CatmullRomCurve3(pts, true, 'centripetal'), 220, r, 24, true);
    g.scale(1, 0.82, 1); return g;
  }
  // la almendra de un foco (vista de arriba): largo L hacia -x terminado en punta, ancho W, espesor h; acostada en el plano XZ
  function almendra(T, L, W, h) {
    var sh = new T.Shape(); sh.moveTo(L * 0.3, -W * 0.1);
    sh.bezierCurveTo(L * 0.34, W * 0.3, L * 0.15, W * 0.5, -L * 0.1, W * 0.45);
    sh.quadraticCurveTo(-L * 0.4, W * 0.38, -L * 0.7, W * 0.12);
    sh.quadraticCurveTo(-L * 0.4, -W * 0.25, -L * 0.05, -W * 0.45);
    sh.bezierCurveTo(L * 0.15, -W * 0.52, L * 0.27, -W * 0.4, L * 0.3, -W * 0.1);
    var g = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelThickness: h * 0.4, bevelSize: h * 0.3, bevelSegments: 3, curveSegments: 20 });
    g.rotateX(-Math.PI / 2); g.translate(0, -h * 0.5, 0); g.computeVertexNormals(); return g;
  }
  // pone una pieza apoyada sobre la carrocería en (x, z), un poco hundida (k)
  function sobre(m, x, z, k) { m.position.set(x, cuerpoY(x, z) - (k || 0), z); return m; }
  // pega una pieza a la carrocería en (x, z): su eje Y sigue la curva de la pintura y se gira yaw (radianes) sobre ese eje
  function pegar(T, m, x, z, yaw, k) {
    var e = 0.002; var gx = (cuerpoY(x + e, z) - cuerpoY(x - e, z)) / (2 * e); var gz = (cuerpoY(x, z + e) - cuerpoY(x, z - e)) / (2 * e);
    var n = new T.Vector3(-gx, 1, -gz).normalize(); var up = new T.Vector3(0, 1, 0);
    m.quaternion.setFromUnitVectors(up, n).multiply(new T.Quaternion().setFromAxisAngle(up, yaw || 0));
    m.position.set(x, cuerpoY(x, z), z).addScaledVector(n, -(k || 0)); return m;
  }

  // la turbina del público (ver crear(), 5 b): un grupo con su eje en X, mirando hacia -X (hacia atrás)
  function turboGrupo(T, negro, cromo) {
    var tu = new T.Group(); tu.name = 'turbo';
    var luzT = new T.MeshStandardMaterial({ color: 0x0b3a40, emissive: new T.Color(CONEJO_OJO), emissiveIntensity: 0.9, roughness: 0.4 });
    function pt(m, x) { m.position.x = x; m.castShadow = true; tu.add(m); return m; }
    var negro2 = negro.clone(); negro2.side = T.DoubleSide;
    var cas = pt(new T.Mesh(new T.CylinderGeometry(0.25, 0.29, 0.36, 40, 1, true), negro2), -0.02); cas.rotation.z = Math.PI / 2;
    var aro = pt(new T.Mesh(new T.TorusGeometry(0.255, 0.04, 14, 48), cromo), -0.2); aro.rotation.y = Math.PI / 2;
    var fon = pt(new T.Mesh(new T.CircleGeometry(0.25, 40), luzT), -0.04); fon.rotation.y = -Math.PI / 2; fon.name = 'turboLuz';
    var ani = pt(new T.Mesh(new T.TorusGeometry(0.205, 0.016, 10, 48), luzT), -0.19); ani.rotation.y = Math.PI / 2; ani.name = 'turboLuz';
    var asp = new T.Group(); asp.name = 'aspas'; asp.position.x = -0.12; tu.add(asp);
    for (var ai = 0; ai < 7; ai++) { var bl = new T.Mesh(new T.BoxGeometry(0.012, 0.19, 0.055), cromo); bl.position.y = 0.105; var bg0 = new T.Group(); bg0.rotation.x = ai / 7 * Math.PI * 2; bl.rotation.y = 0.45; bg0.add(bl); asp.add(bg0); }
    var nuc = pt(new T.Mesh(new T.SphereGeometry(0.065, 20, 14), luzT), -0.14); nuc.scale.x = 0.7; nuc.name = 'turboLuz';
    return tu;
  }

  function crear(T, colorHex, op) {
    var color = puro(T, colorHex || COLORES.rojo);
    // el auto hecho en 3D de ese color (el rojo, aprobado por Cote, 22 dic), si ya está cargado (cargarGLB); si no, el de siempre
    if (!(op && op.procedural)) { var cn = equipoGLB(T, color); if (cn) return crearGLB(T, cn, op); }
    var g = new T.Group(); g.name = 'carro';

    var pintura = new T.MeshPhysicalMaterial({ color: new T.Color(color), metalness: 0.1, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.38 });
    var goma = new T.MeshPhysicalMaterial({ color: 0x0b0b0d, metalness: 0, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.7 });
    var negro = new T.MeshPhysicalMaterial({ color: 0x0d0e12, metalness: 0.2, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 });
    var cuero = new T.MeshPhysicalMaterial({ color: 0x1b1c21, metalness: 0.05, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.7 });
    var cromo = new T.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.18 });
    var foco = new T.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xeaf6ff, emissiveIntensity: 1.9, roughness: 0.08, clearcoat: 1 });
    var vidrio = new T.MeshPhysicalMaterial({ color: 0xdfe8f2, metalness: 0.2, roughness: 0.05, clearcoat: 1, emissive: 0x9fb4cc, emissiveIntensity: 0.35, envMapIntensity: 1.4 });
    var stop = new T.MeshStandardMaterial({ color: 0xff2a3a, emissive: 0xff1030, emissiveIntensity: 1.6, roughness: 0.3 });

    function add(mesh, x, y, z) { if (x != null) mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; }

    // 1) El anillo de goma negro alrededor de todo el auto (tapa la base: no se ven ruedas)
    add(new T.Mesh(anilloGeo(T, 0.08, 0.28), goma), 0, 0.29, 0);
    add(new T.Mesh(anilloGeo(T, -0.06, 0.12), negro), 0, 0.5, 0); // el borde donde la carrocería se junta con la goma

    // 2) La carrocería redonda, de pintura brillante del color del equipo
    var cuerpo = add(new T.Mesh(carroceriaGeo(T), pintura), 0, 0, 0); cuerpo.name = 'carroceria';

    // 3) La cabina: el fondo oscuro, el asiento negro con respaldo alto y el volante
    var fondo = new T.Mesh(new T.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), negro); fondo.scale.set(CU.ca * 0.98, 0.08, CU.cb * 0.98); add(fondo, CU.cx, 0.62, 0);
    var asiento = new T.Mesh(new T.CapsuleGeometry(0.3, 0.42, 8, 20), cuero); asiento.rotation.x = Math.PI / 2; asiento.scale.set(1, 1, 0.55); add(asiento, CU.cx - 0.12, 0.86, 0);
    var resp = new T.Mesh(new T.CapsuleGeometry(0.3, 0.5, 8, 20), cuero); resp.rotation.x = Math.PI / 2; resp.rotation.y = 0.32; resp.scale.set(0.5, 1, 1.25); add(resp, CU.cx - 0.66, 1.2, 0);
    var vol = new T.Mesh(new T.TorusGeometry(0.17, 0.035, 10, 32), negro); add(vol, 0.08, 1.38, 0); vol.name = 'volante'; vol.rotation.set(0, Math.PI / 2, 0); vol.rotateX(-0.6);
    var col = new T.Mesh(new T.CylinderGeometry(0.03, 0.04, 0.4, 10), negro); col.rotation.z = 0.95; add(col, 0.22, 1.24, 0); col.name = 'volante';

    // 4) Capó: una toma de aire con su ranura negra y los dos focos delanteros alargados (como ojos), con su marco negro
    var tm = new T.Mesh(new T.SphereGeometry(1, 32, 16), pintura); tm.scale.set(0.34, 0.08, 0.2); add(pegar(T, tm, 0.85, 0, 0, 0.0));
    var tr0 = new T.Mesh(new T.SphereGeometry(1, 24, 12), negro); tr0.scale.set(0.05, 0.045, 0.13); add(pegar(T, tr0, 1.08, 0, 0, -0.02));
    [-1, 1].forEach(function (sd) {
      // el foco afilado de auto deportivo (como la imagen): una almendra con la punta hacia atrás y hacia afuera, marco negro,
      // vidrio claro y dos lupas encendidas adentro
      var fy = sd * 0.75; var fx = 1.5; var fz = sd * 0.56;
      var mf = new T.Mesh(almendra(T, 0.56, 0.17, 0.03), negro); if (sd < 0) mf.scale.z = -1; add(pegar(T, mf, fx, fz, fy, 0.012));
      var vi = new T.Mesh(almendra(T, 0.49, 0.125, 0.03), vidrio); if (sd < 0) vi.scale.z = -1; add(pegar(T, vi, fx + 0.01, fz, fy, -0.01));
      [0.08, -0.04].forEach(function (u, q) {
        var lu = new T.Mesh(new T.SphereGeometry(0.045 - q * 0.006, 20, 12), foco); lu.scale.set(1, 0.5, 1);
        add(pegar(T, lu, fx + 0.01 + u * Math.cos(fy), fz - u * Math.sin(fy), 0, -0.04));
      });
      // las luces traseras
      var tl = new T.Mesh(new T.SphereGeometry(1, 24, 12), stop); tl.scale.set(0.08, 0.05, 0.26); add(pegar(T, tl, -1.58, sd * 0.52, sd * 0.45, 0.0));
    });
    // la parrilla y la luz baja de adelante, en la trompa
    var parr = new T.Mesh(new T.CapsuleGeometry(0.07, 0.55, 6, 16), negro); parr.rotation.x = Math.PI / 2; add(parr, CU.af - 0.02, 0.62, 0);
    var led = new T.Mesh(new T.CapsuleGeometry(0.025, 0.36, 4, 10), foco); led.rotation.x = Math.PI / 2; add(led, CU.af + 0.03, 0.47, 0);

    // 5) Alerón chico atrás: dos soportes y el ala del color del equipo, con sus placas negras
    var yAla = cuerpoY(-1.42, 0) + 0.3;
    [-0.3, 0.3].forEach(function (z) { var so = new T.Mesh(new T.BoxGeometry(0.07, 0.4, 0.05), negro); add(so, -1.42, yAla - 0.2, z); });
    var ala = new T.Mesh(new T.CapsuleGeometry(0.05, 0.95, 6, 16), pintura); ala.rotation.x = Math.PI / 2; ala.scale.set(3.2, 1, 0.9); ala.rotation.z = 0.1; add(ala, -1.46, yAla, 0);
    [-0.55, 0.55].forEach(function (z) { var pl = new T.Mesh(new T.BoxGeometry(0.38, 0.2, 0.04), negro); add(pl, -1.47, yAla - 0.03, z); });

    // 5 b) El turbo del público (Cote por Code 0, 21 dic: «debajo, detrás del alerón, debería tener una especie de turbo circular
    // el cual le dirá la potencia de la gente cuando hace tap»): una turbina redonda mirando hacia atrás, bajo el alerón, con
    // su carcasa negra, el aro de cromo, las aspas y la luz cian del fondo y del núcleo. Se enciende y gira con la batería del
    // público: GPAuto3D.turbo(auto, nivel 0..1, ms)
    var tu = turboGrupo(T, negro, cromo); tu.position.set(-1.58, 1.02, 0); g.add(tu);
    turbo(g, 0.35, 0);

    // 6) Piloto: el conejo oficial del Grand Prix (conejo(), más arriba), igual en todos los autos, sentado en la cabina
    // (un poco más grande que antes, para que se lea desde arriba en la tele: 1,2 veces, crece desde el asiento)
    var pil = conejo(T, op && op.conejo); var PK = 1.2; pil.scale.setScalar(PK); pil.position.set(-0.42 * (1 - PK), 0.95 * (1 - PK), 0); g.add(pil);
    // 7) Las ruedas chicas (Cote, 22 dic: «Bajo la gomita deberían igual verse unas ruedas… No mucho, pero sí debería quedar
    // sobre el suelo un poquito»): el auto sube ALTO y queda apoyado en cuatro ruedas bajas, medio escondidas bajo la goma
    var a = new T.Group(); a.name = 'gp-auto'; g.position.y = ALTO; a.add(g);
    ruedasEn(T, a, [[1.05, 0.78], [1.05, -0.78], [-1.05, 0.78], [-1.05, -0.78]]);
    return a;
  }

  // Las ruedas chicas de autito chocador: radio RR, apoyadas en y = 0, eje en Z (el auto mira hacia +X). Cada una es un grupo
  // `rueda` que gira con GPAuto3D.ruedas(auto, distancia)
  var ALTO = 0.13; var RR = 0.2; var ruedaGeo = null;
  function ruedasEn(T, a, pos) {
    if (!ruedaGeo) {
      ruedaGeo = {
        goma: new T.CylinderGeometry(RR, RR, 0.16, 28).rotateX(Math.PI / 2),
        llanta: new T.CylinderGeometry(RR * 0.62, RR * 0.62, 0.17, 24).rotateX(Math.PI / 2),
        rayo: new T.BoxGeometry(RR * 1.1, 0.045, 0.175),
      };
      ruedaGeo.mGoma = new T.MeshPhysicalMaterial({ color: 0x101114, roughness: 0.6, metalness: 0, clearcoat: 0.2 });
      ruedaGeo.mLlanta = new T.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.85, roughness: 0.3 });
    }
    pos.forEach(function (p) {
      var r = new T.Group(); r.name = 'rueda'; r.position.set(p[0], RR, p[1]); a.add(r);
      r.add(new T.Mesh(ruedaGeo.goma, ruedaGeo.mGoma)); r.add(new T.Mesh(ruedaGeo.llanta, ruedaGeo.mLlanta));
      var ry = new T.Mesh(ruedaGeo.rayo, ruedaGeo.mGoma); r.add(ry); var ry2 = new T.Mesh(ruedaGeo.rayo, ruedaGeo.mGoma); ry2.rotation.z = Math.PI / 2; r.add(ry2); // la cruz oscura: se ve girar
    });
  }
  // gira las ruedas según la distancia recorrida (en unidades del modelo: el auto mide ~4,3 de largo)
  function ruedas(g, dist) { var ang = -(dist || 0) / RR; g.traverse(function (o) { if (o.name === 'rueda') o.rotation.z = ang % (Math.PI * 2); }); }

  // ---- Los autos hechos en 3D (GLB) ----
  // El auto de la matriz aprobada por Cote (docs/entregas/gp-matriz/auto-1-rojo; Cote, 22 dic: «quiero ver el avance que se
  // va logrando con el auto rojo»), en versión liviana: public/img/gp/auto-rojo.glb (38 mil triángulos, texturas de 1024, sin
  // compresión de malla: lo lee el GLTFLoader de public/vendor), el mismo para los cinco equipos con el color de cada uno.
  // GPAuto3D.cargarGLB(THREE, listo) lo baja una vez (y el GLTFLoader si falta); desde ahí crear(T, color) entrega el auto
  // de ese equipo, con la cara de pantalla y la placa KRB dibujadas por nosotros, las ruedas chicas y la turbina del
  // público. Si un GLB no carga, ese color queda con el modelo de siempre (el de crear(), de respaldo).
  // Ronda 4 (Code 0, 22 dic): UNA sola geometría, la del rojo (el más limpio), para los cinco; cada equipo cambia solo el color
  // (tinte(): la pintura roja de la textura pasa a la del equipo, con la misma luz y sombra). Mismo auto y mismo conejo, más
  // parejo y una sola bajada (~1,1 MB en vez de cinco)
  var BASE = 'rojo';
  var GLB = { rojo: null };
  var GLB_URL = { rojo: '/gpsim/img/auto-rojo.glb' }; /* (/gps, Code 0 22 dic: sin las manos de la cabina hecha a mano, que Cote rechazó) */ // /gps: el GLB liviano de gp-glb 68becf1 (1,2 MB) y las manos de WebXR Input Profiles (MIT, Amazon 2019; gpsim/img/mano-LICENCIA.txt), de gp-glb 33395f5
  // la pintura plana de cada equipo (la medida en la matriz aprobada de cada auto), en 0..255; el rojo es la referencia
  var PINTURA = { rojo: [169, 33, 42], celeste: [4, 105, 158], verde: [70, 174, 60], amarillo: [182, 158, 26], morado: [65, 36, 146] };
  // Los colores del juego (Cote, 22 dic: «los autos desde arriba se tienen que ver mucho más brillantes… son mucho más, más
  // fuertes los colores, más realistas»): pintura de auto de carrera bajo los focos, intensa y saturada, más viva que la
  // matriz (que se medía apagada). PINTURA.rojo sigue siendo el rojo que trae la textura del GLB (la referencia del tinte)
  var VIVO = { rojo: [196, 6, 14], celeste: [0, 104, 196], verde: [16, 162, 30], amarillo: [214, 162, 0], morado: [86, 22, 186] };
  var tintes = {};
  function tinte(T, map, cn) {
    if (!map || !map.image || !VIVO[cn] || typeof document === 'undefined') return map;
    if (tintes[cn]) return tintes[cn];
    var im = map.image; var W = im.width; var H = im.height; var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var x = cv.getContext('2d'); x.drawImage(im, 0, 0); var d; try { d = x.getImageData(0, 0, W, H); } catch (e) { return map; } // si el navegador no deja leer la imagen, queda roja
    // cada píxel rojizo = un gris (su mínimo) + un poco de rojo (lo que pasa del mínimo): el rojo pasa al color del equipo en la
    // misma cantidad y el gris se ajusta al del equipo en lo oscuro (la pintura) y queda igual en lo claro (los bordes rosados
    // de los focos y del traje pasan a un blanco teñido del equipo, no quedan rojos)
    var p = d.data; var C = VIVO[cn]; var R0 = PINTURA[BASE]; var r0n = Math.min(R0[0], R0[1], R0[2]); var cn0 = Math.min(C[0], C[1], C[2]);
    var cr = 1 / (R0[0] - r0n); var D0 = C[0] - cn0; var D1 = C[1] - cn0; var D2 = C[2] - cn0; var kb = cn0 / r0n;
    for (var i = 0; i < p.length; i += 4) {
      var r = p[i]; var g = p[i + 1]; var b = p[i + 2]; var mn = Math.min(g, b, r);
      if (r < g || r < b || r - mn < 12) continue; // solo lo rojizo (la pintura, el casco, las orejas, los guantes, los vivos del traje y sus bordes)
      var hh = (g - b) / (r - mn); if (hh > 0.5 || hh < -0.5) continue; // a menos de 30° del rojo
      var t = Math.max(0, Math.min(1, (mn - r0n) / (120 - r0n))); var base = mn * (kb * (1 - t) + t); var c = (r - mn) * cr;
      p[i] = Math.min(255, base + D0 * c); p[i + 1] = Math.min(255, base + D1 * c); p[i + 2] = Math.min(255, base + D2 * c);
    }
    x.putImageData(d, 0, 0);
    var t = map.clone(); if (T.Source) t.source = new T.Source(cv); else t.image = cv; t.needsUpdate = true; tintes[cn] = t; return t; // su propia imagen (el clon comparte la del rojo)
  }
  // Cada GLB viene normalizado (scripts/gp-autos/glb.js): mirando hacia +Z, con el conejo como en 1 de largo, centrado y con la goma abajo
  // en y = 0. En sus datos (extras de la escena, que el GLTFLoader deja en scene.userData.gp) trae dónde van la cara y la
  // placa del pecho, medidas sobre su superficie: visor { x0, x1, y0, y1, nx, z: profundidad en cada punto, fila por fila
  // de arriba hacia abajo } y pecho { nx, p: puntos x, y, z }, el capó (dónde va el número: { nx, up, p }), su ancho y alto y
  // dónde empieza y termina (z0, z1: medidos en el modelo, por si se vuelve a alargar con ALARGA en glb.js)
  // una malla que sigue la superficie (de arriba hacia abajo, como las filas de z), un poco por delante (sale)
  function cascara(T, m, sale) {
    var nx = m.nx; var ny = (m.p ? m.p.length / 3 : m.z.length) / nx; var pos = []; var uv = []; var idx = [];
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var u = i / (nx - 1); var v = 1 - j / (ny - 1); var q = (j * nx + i) * 3;
      if (m.p && m.d) pos.push(m.p[q] + m.d[0] * sale, m.p[q + 1] + m.d[1] * sale, m.p[q + 2] + m.d[2] * sale); // los focos y las luces de atrás: sale hacia afuera del auto
      else if (m.p && m.up) pos.push(m.p[q], m.p[q + 1] + sale, m.p[q + 2]); // sobre el capó: sale hacia arriba
      else if (m.p) pos.push(m.p[q], m.p[q + 1] + sale * 0.6, m.p[q + 2] + sale);
      else pos.push(m.x0 + (m.x1 - m.x0) * u, m.y0 + (m.y1 - m.y0) * v, m.z[j * nx + i] + sale);
      uv.push(u, v);
      if (i < nx - 1 && j < ny - 1) { var a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    }
    var g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    return g;
  }
  // la cara de la pantalla del visor (como la imagen aprobada): dos ojos cian redondos encendidos y una sonrisa cian, con su brillo
  var caraTex = null; var pechoTex = {};
  function caraKRB(T) {
    if (caraTex || typeof document === 'undefined') return caraTex;
    var W = 520; var H = 300; var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var x = cv.getContext('2d');
    x.clearRect(0, 0, W, H);
    // la pantalla negra brillante, encima del visor del modelo (tapa los reflejos sucios de su textura), con el borde suave
    var gp = x.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.5, W * 0.55); gp.addColorStop(0, '#15181f'); gp.addColorStop(1, '#030405');
    x.save(); x.translate(W / 2, H / 2); x.scale(1, (H * 0.47) / (W * 0.47)); x.beginPath(); x.arc(0, 0, W * 0.47, 0, Math.PI * 2); x.restore();
    x.fillStyle = gp; x.fill();
    var gb = x.createLinearGradient(0, 20, 0, 90); gb.addColorStop(0, 'rgba(255,255,255,0.16)'); gb.addColorStop(1, 'rgba(255,255,255,0)'); // el brillo de arriba
    x.save(); x.translate(W / 2, 62); x.scale(1, 0.22); x.beginPath(); x.arc(0, 0, W * 0.34, 0, Math.PI * 2); x.restore(); x.fillStyle = gb; x.fill();
    function ojo(cx) {
      var gr = x.createRadialGradient(cx, 118, 0, cx, 118, 62); gr.addColorStop(0, 'rgba(63,240,255,0.55)'); gr.addColorStop(1, 'rgba(63,240,255,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(cx, 118, 62, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#3ff0ff'; x.beginPath(); x.arc(cx, 118, 34, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#d8fdff'; x.beginPath(); x.arc(cx, 118, 17, 0, Math.PI * 2); x.fill();
    }
    ojo(W / 2 - 92); ojo(W / 2 + 92);
    x.lineCap = 'round'; x.strokeStyle = 'rgba(63,240,255,0.4)'; x.lineWidth = 26; x.beginPath(); x.arc(W / 2, 168, 44, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke();
    x.strokeStyle = '#3ff0ff'; x.lineWidth = 13; x.beginPath(); x.arc(W / 2, 168, 44, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke();
    caraTex = new T.CanvasTexture(cv); caraTex.anisotropy = 4;
    return caraTex;
  }
  // la placa del pecho: blanca, con el marco y «KRB» del color del equipo (como la imagen aprobada de los cinco)
  function pechoKRB(T, hex) {
    var tinta = hex || CONEJO_ROJO; if (pechoTex[tinta] || typeof document === 'undefined') return pechoTex[tinta] || null;
    var cv = document.createElement('canvas'); cv.width = 400; cv.height = 160; var x = cv.getContext('2d');
    x.clearRect(0, 0, 400, 160);
    function rr(a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
    rr(40, 10, 320, 140, 16); x.fillStyle = '#ffffff'; x.fill(); x.lineWidth = 12; x.strokeStyle = tinta; x.stroke();
    x.fillStyle = tinta; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 100px Arial, Helvetica, sans-serif'; x.fillText('KRB', 200, 86);
    var tx = new T.CanvasTexture(cv); tx.anisotropy = 4; pechoTex[tinta] = tx;
    return tx;
  }
  // el número del capó (como la imagen aprobada de los cinco): círculo blanco con el número negro grueso
  var NUMERO = { rojo: 1, celeste: 2, verde: 3, amarillo: 4, morado: 5 }; var numTex = {};
  function numeroKRB(T, n) {
    if (numTex[n] || typeof document === 'undefined') return numTex[n] || null;
    var S = 512; var cv = document.createElement('canvas'); cv.width = S; cv.height = S; var x = cv.getContext('2d');
    x.clearRect(0, 0, S, S);
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2); x.fill();
    x.lineWidth = S * 0.025; x.strokeStyle = 'rgba(0,0,0,0.35)'; x.stroke();
    x.fillStyle = '#0b0b0d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 ' + Math.round(S * 0.66) + 'px Arial, Helvetica, sans-serif'; x.fillText(String(n), S / 2, S * 0.53);
    var tx = new T.CanvasTexture(cv); tx.anisotropy = 8; numTex[n] = tx;
    return tx;
  }
  // Ronda 5 (Code 0, 22 dic): los focos delanteros dibujados encima, nítidos (los del modelo venían rotos), como los de la
  // imagen aprobada: una almendra con marco negro, vidrio blanco azulado y una tira de luz; y la luz trasera de cada costado,
  // un óvalo rojo anaranjado con brillo. lado: -1 / 1 (la almendra se da vuelta para el otro lado)
  var focoTex = {}; var colaTex = null;
  function focoKRB(T, lado) {
    if (focoTex[lado] || typeof document === 'undefined') return focoTex[lado] || null;
    var W = 512; var H = 352; var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var x = cv.getContext('2d');
    x.clearRect(0, 0, W, H); if (lado > 0) { x.translate(W, 0); x.scale(-1, 1); }
    function almendra(k) { x.beginPath(); x.moveTo(W * (0.06 + k), H * (0.62 - k * 0.3)); x.quadraticCurveTo(W * 0.4, H * (0.12 + k), W * (0.95 - k), H * (0.3 + k * 0.5)); x.quadraticCurveTo(W * 0.62, H * (0.86 - k), W * (0.06 + k), H * (0.62 - k * 0.3)); x.closePath(); }
    almendra(0); x.fillStyle = '#0b0c10'; x.fill();
    almendra(0.05); var g = x.createLinearGradient(0, H * 0.2, W, H * 0.8); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#e4f2ff'); g.addColorStop(1, '#9fc8ff'); x.fillStyle = g; x.fill();
    x.lineCap = 'round'; x.strokeStyle = 'rgba(120,230,255,0.9)'; x.lineWidth = H * 0.06; x.beginPath(); x.moveTo(W * 0.2, H * 0.6); x.quadraticCurveTo(W * 0.5, H * 0.38, W * 0.84, H * 0.36); x.stroke(); // la tira de luz
    x.fillStyle = 'rgba(255,255,255,0.95)'; x.beginPath(); x.arc(W * 0.42, H * 0.46, H * 0.09, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(W * 0.64, H * 0.42, H * 0.07, 0, Math.PI * 2); x.fill(); // las dos lupas
    var tx = new T.CanvasTexture(cv); tx.anisotropy = 8; focoTex[lado] = tx; return tx;
  }
  function colaKRB(T) {
    if (colaTex || typeof document === 'undefined') return colaTex;
    var W = 384; var H = 256; var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var x = cv.getContext('2d');
    x.clearRect(0, 0, W, H);
    x.save(); x.translate(W / 2, H / 2); x.scale(1, 0.62); x.beginPath(); x.arc(0, 0, W * 0.46, 0, Math.PI * 2); x.restore(); x.fillStyle = '#0b0c10'; x.fill();
    x.save(); x.translate(W / 2, H / 2); x.scale(1, 0.58); var g = x.createRadialGradient(0, 0, 4, 0, 0, W * 0.4); g.addColorStop(0, '#fff1c8'); g.addColorStop(0.3, '#ff7a1a'); g.addColorStop(1, '#d0141a');
    x.beginPath(); x.arc(0, 0, W * 0.4, 0, Math.PI * 2); x.fillStyle = g; x.fill(); x.restore();
    x.fillStyle = 'rgba(255,255,255,0.75)'; x.beginPath(); x.ellipse(W * 0.38, H * 0.38, W * 0.09, H * 0.05, -0.3, 0, Math.PI * 2); x.fill(); // el brillo
    colaTex = new T.CanvasTexture(cv); colaTex.anisotropy = 8; return colaTex;
  }
  var LUZ_COLA = true; // la luz trasera dibujada (false: el costado de atrás queda solo pintado del color del equipo)
  // baja el GLTFLoader (si falta) y los autos hechos en 3D; listo() se llama una sola vez, aunque falle (a los 12 s, igual)
  var glbEstado = 0; var glbEspera = [];
  function cargarGLB(T, listo) {
    if (glbEstado === 2 || typeof document === 'undefined') { if (listo) listo(); return; }
    if (listo) glbEspera.push(listo);
    if (glbEstado === 1) return; glbEstado = 1;
    function fin() { if (glbEstado === 2) return; glbEstado = 2; var e = glbEspera; glbEspera = []; e.forEach(function (f) { try { f(); } catch (er) { if (root.console) console.error(er); } }); }
    setTimeout(fin, 12000);
    function bajar() {
      if (!T.GLTFLoader) { fin(); return; }
      var nombres = Object.keys(GLB_URL); var faltan = nombres.length;
      nombres.forEach(function (n) {
        new T.GLTFLoader().load(GLB_URL[n], function (gl) { GLB[n] = gl; if (--faltan === 0) fin(); }, null, function () { if (--faltan === 0) fin(); });
      });
    }
    if (T.GLTFLoader) bajar();
    else { var s = document.createElement('script'); s.src = '/vendor/GLTFLoader.js'; s.async = true; s.onload = bajar; s.onerror = fin; document.head.appendChild(s); }
  }
  // el equipo de ese color: el de tono más cercano (a menos de 30°), si el GLB ya cargó
  function equipoGLB(T, color) {
    if (!GLB[BASE] || !GLB[BASE].scene) return null;
    var h0 = {}; new T.Color(color).getHSL(h0); var mejor = null; var dm = 30 / 360;
    for (var cn in PINTURA) {
      var h = {}; new T.Color(COLORES[cn]).getHSL(h);
      var d = Math.abs(h.h - h0.h); d = Math.min(d, 1 - d); if (d < dm) { dm = d; mejor = cn; }
    }
    return mejor;
  }
  function crearGLB(T, cn, op) {
    var a = new T.Group(); a.name = 'gp-auto'; a.userData.glb = cn;
    // el largo y la posición del anillo de goma del modelo de crear(): de x -2,06 a 2,21 (goma de radio 0,28)
    var L = 4.27; var k = L; var D = GLB[BASE].scene.userData.gp || {};
    var m = GLB[BASE].scene.clone(true); m.name = 'carro';
    m.traverse(function (o) {
      if (!o.isMesh) return; o.castShadow = false; o.receiveShadow = false;
      var mt = o.material; if (mt && !mt.userData.gp) o.material = barniz(T, mt, cn);
      if (o.material.userData.gpNodo) o.material.userData.gpNodo.set(o.scale.x, o.position.x, o.position.y, o.position.z); // (el GLB va cuantizado: el nodo lleva la escala y el centro)
      if (op && op.pov) o.geometry = soloSinCabeza(T, o, D); // (prueba POV: el GLB entero, sin la cabeza ni las orejas del conejo; la cámara va en sus ojos)
    });
    // la cara (ojos y sonrisa cian que brillan como pantalla: sin luz, siempre encendidos) y la placa KRB nítida del pecho
    function capa(geo, tex, nombre) { var c = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); c.name = nombre; c.renderOrder = 2; m.add(c); }
    if (D.visor && !(op && op.pov)) capa(cascara(T, D.visor, 0.004), caraKRB(T), 'cara');
    if (D.focos) D.focos.forEach(function (f, q) { capa(cascara(T, f, 0.018), focoKRB(T, q ? 1 : -1), 'foco'); });
    if (D.cola && LUZ_COLA) D.cola.forEach(function (f) { capa(cascara(T, f, 0.008), colaKRB(T), 'luzCola'); });
    if (D.capo && NUMERO[cn] && !(op && op.pov && root.GP_POV && root.GP_POV.sinNumero)) capa(cascara(T, D.capo, 0.006), numeroKRB(T, NUMERO[cn]), 'numero'); // la malla fina (21 x 21) y un poco más arriba: el círculo liso, sin que el capó lo corte en dientes
    if (D.pecho) { var tc = new T.Color(COLORES[cn]); var hl = {}; tc.getHSL(hl); tc.setHSL(hl.h, 1, cn === 'amarillo' ? 0.4 : 0.45); capa(cascara(T, D.pecho, 0.0035), pechoKRB(T, '#' + tc.getHexString()), 'pecho'); } // «KRB» del color del equipo (el amarillo, más oscuro para que se lea)
    var piv = new T.Group(); piv.add(m); m.rotation.y = Math.PI / 2; m.scale.setScalar(k); // +Z del modelo pasa a +X
    piv.position.set(0.075, ALTO, 0); a.add(piv);
    // dónde están los ojos del conejo (en las medidas de este grupo: x hacia adelante, y hacia arriba): el centro del visor,
    // un poco hacia adentro del casco. La cabina del juego pone ahí la cámara
    if (D.visor) { var zs = 0; D.visor.z.forEach(function (v) { zs += v; }); a.userData.ojo = { x: 0.075 + (zs / D.visor.z.length - 0.06) * k, y: ALTO + (D.visor.y0 + (D.visor.y1 - D.visor.y0) * 0.4) * k }; }
    // la turbina del público bajo el alerón, mirando hacia atrás
    var negro = new T.MeshPhysicalMaterial({ color: 0x0d0e12, metalness: 0.2, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 });
    var cromo = new T.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.18 });
    var z0 = D.z0 != null ? D.z0 : -0.5; var z1 = D.z1 != null ? D.z1 : 0.5;
    var tu = turboGrupo(T, negro, cromo); tu.position.set(z0 * k + TURBO_GLB.x + 0.075, TURBO_GLB.y + ALTO, 0); tu.scale.setScalar(TURBO_GLB.k); a.add(tu);
    turbo(a, 0.35, 0);
    if (op && op.sombra && sombraKRB(T)) { var so = new T.Mesh(new T.PlaneGeometry(((D.z1 || 0.5) - (D.z0 || -0.5)) * k * 1.12, (D.ancho || 0.573) * k * 1.25), new T.MeshBasicMaterial({ map: sombraKRB(T), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); so.rotation.x = -Math.PI / 2; so.position.set(0.075, 0.02, 0); so.name = 'sombra'; so.renderOrder = 1; a.add(so); }
    var rz = (D.ancho || 0.573) / 2 * k * 0.56; var fx = z1 * k * 0.47, bx = z0 * k * 0.47; ruedasEn(T, a, [[fx, rz], [fx, -rz], [bx, rz], [bx, -rz]]);
    return a;
  }
  // la malla sin la cabeza ni las orejas del conejo (una vez por GLB): fuera los triángulos de más arriba del borde de abajo del
  // visor, salvo el alerón (atrás). Ronda 5 (la vista a bordo como la del FF1600: la cámara va detrás de los ojos): también
  // sin el cuerpo, los brazos y el volante del conejo; desde la cámara se ven sus piernas y los guantes y el volante de gp3d.js
  var cortePov = null;
  function soloSinCabeza(T, o, D) { // fuera solo los triángulos de la cabeza (sobre el borde de abajo del visor, salvo el alerón de atrás)
    if (cortePov) return cortePov;
    var geo = o.geometry; o.updateMatrix(); var M = o.matrix; var v = new T.Vector3(); var P = geo.attributes.position; var I = geo.index; var keep = [];
    var yc = root.GP_POV && root.GP_POV.corte != null ? root.GP_POV.corte : (D.visor ? D.visor.y0 - 0.035 : 0.4);
    for (var t = 0; t < I.count; t += 3) {
      var a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); var cy = 0, cz = 0;
      [a, b, c].forEach(function (q) { v.fromBufferAttribute(P, q).applyMatrix4(M); cy += v.y / 3; cz += v.z / 3; });
      if (cy > yc && cz > -0.36) continue;
      keep.push(a, b, c);
    }
    var g2 = geo.clone(); g2.setIndex(keep); cortePov = g2; return g2;
  }
  // El cielo que se refleja en la laca (Cote, 22 dic): un gradiente dibujado (sin archivos), azul arriba, blanco en el horizonte
  // con dos franjas de luz de los focos y el suelo oscuro abajo; sirve como envMap para MeshPhysical y para MeshPhong
  var cieloTex = null;
  function cielo(T) {
    if (cieloTex || typeof document === 'undefined') return cieloTex;
    var W = 256; var H = 128; var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var x = cv.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3d7fd6'); g.addColorStop(0.32, '#8fc0ee'); g.addColorStop(0.48, '#f4f7fb'); g.addColorStop(0.52, '#6b6f78'); g.addColorStop(1, '#1b1c21');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(0, H * 0.12, W, H * 0.05); x.fillRect(W * 0.1, H * 0.24, W * 0.3, H * 0.04); x.fillRect(W * 0.6, H * 0.22, W * 0.25, H * 0.04); // las franjas de luz
    cieloTex = new T.CanvasTexture(cv); cieloTex.mapping = T.EquirectangularReflectionMapping; return cieloTex;
  }
  // La sombra de contacto (Cote, 22 dic): un plano con un gradiente radial bajo el auto, sin mapa de sombras. Solo si se pide
  // (op.sombra): las hojas PNG van sin nada debajo (Cote, 21 dic)
  var sombraTex = null;
  function sombraKRB(T) {
    if (sombraTex || typeof document === 'undefined') return sombraTex;
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; var x = cv.getContext('2d');
    var g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); sombraTex = new T.CanvasTexture(cv); return sombraTex;
  }
  var TURBO_GLB = { x: 0.11, y: 1.0, k: 0.8 }; // x: desde la cola del auto (z0 del GLB)
  // la pintura con barniz brillante, como la imagen aprobada (Cote, 22 dic): la rugosidad viene en su textura (lisa la pintura
  // y lo blanco, mate la goma y el asiento) y encima una capa de barniz. Los colores como el resto (sin gestión de color).
  // Una vez por GLB (los clones comparten el material)
  function barniz(T, mt, cn) {
    var bz = mt.userData.barniz || (mt.userData.barniz = {}); if (bz[cn]) return bz[cn];
    if (mt.map) mt.map.encoding = T.LinearEncoding;
    var nm = new T.MeshPhysicalMaterial({ map: tinte(T, mt.map, cn) || null, color: mt.color ? mt.color.clone() : 0xffffff, roughnessMap: mt.roughnessMap || null, roughness: mt.roughnessMap ? 0.8 : 0.24, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, envMap: cielo(T), envMapIntensity: 0.45 }); // laca (Cote, 22 dic): el barniz brillante con el cielo reflejado en el capó
    if (nm.map) nm.map.anisotropy = 8;
    nm.userData.gp = 1; nm.userData.cn = cn; buzo(T, nm, cn); bz[cn] = nm; return nm;
  }
  // ronda 6 (Code 0, 22 dic: «en la matriz son bandas limpias y continuas, de borde recto»): las franjas del buzo del conejo
  // se dibujan en el sombreador, punto por punto con la posición en el modelo (no en la textura): borde recto a cualquier
  // distancia. Van por afuera de cada brazo (hombro-codo-muñeca) y de cada pierna, a los costados del torso y en el puño de
  // la manga, solo sobre lo blanco del buzo y del color vivo del equipo. Sirve con la laca y con el Phong del juego (gp3d.js)
  var BUZO_GLSL = [
    'varying vec3 vGpP; uniform vec3 uGpBuzo;',
    '#define GP_FRANJA 0.011',
    // (ronda 7d, Code 0, 22 dic: «mejor menos franja que manchas»): el buzo blanco limpio y una sola franja del color, por el
    // costado de afuera de cada brazo, del hombro a la muñeca, más el puño de la manga. Sin las del torso ni las de las piernas:
    // con la malla irregular salían en trozos desde 3/4
    'float gpBanda(vec3 p, vec3 a, vec3 b, float w, out float d) { vec3 D = b - a; float t = dot(p - a, D) / dot(D, D); vec3 R = p - (a + t * D); d = (t < -0.03 || t > 1.03) ? 9.0 : length(R);',
    '  vec3 n = normalize(cross(D, vec3(1.0, 0.0, 0.0))); return (abs(dot(R, n)) < w && R.x > 0.5 * length(R)) ? 1.0 : 0.0; }',
    // (el buzo, blanco parejo: sin las líneas teñidas del color en las uniones de la textura)
    'bool gpCuerpo(vec3 q) { return q.y > 0.13 && q.y < 0.43 && abs(q.x) < 0.16 && q.z > -0.32 && q.z < 0.26; }',
    'float gpFranja(vec3 q) { vec3 p = vec3(abs(q.x), q.y, q.z); float ax = p.x;',
    '  if (q.y < 0.24 || q.y > 0.43 || ax > 0.16 || ax < 0.085 || q.z < -0.2 || q.z > 0.12) return 0.0;',
    '  if (q.z > 0.088 && q.z < 0.1 && q.y > 0.255) return 1.0;',
    '  float d0; float d1; float b0 = gpBanda(p, vec3(0.119, 0.325, -0.064), vec3(0.12, 0.275, -0.04), GP_FRANJA, d0);',
    '  float b1 = gpBanda(p, vec3(0.12, 0.275, -0.04), vec3(0.112, 0.272, 0.1), GP_FRANJA, d1);',
    '  float m = min(d0, d1); if (m > 0.05) return 0.0;',
    '  return m == d0 ? b0 : b1; }'
  ].join('\n');
  // /gps ronda 5 (Code 0, 22 dic: «en la transmisión los brazos siguen grises y metálicos; todos los autos con el material mate
  // nuevo»): el buzo blanco del conejo (y su franja) es tela: sin brillo especular ni el cielo reflejado del barniz (gpT = 1
  // en lo blanco del conejo, sobre la carrocería); la carrocería conserva su laca aprobada
  var GP_TELA = 'float gpT = 0.0; float gpB = 0.0; { vec3 cT = diffuseColor.rgb; float mT = min(min(cT.r, cT.g), cT.b); if (vGpP.y > 0.2 && mT > 0.3 && max(max(cT.r, cT.g), cT.b) - mT < 0.34) gpT = 1.0; if (gpT > 0.5 && mT > 0.7) gpB = 1.0; }';
  // /gps ronda 6 (Code 0, 22 dic: «en la transmisión los brazos todavía se ven grises y brillantes, con una banda oscura; el
  // material de la tele tiene que ser IDÉNTICO al de la cabina del celular»): UNA sola tela para todo el buzo del conejo, en
  // todas las vistas: las mangas y las piernas de la cabina (gp3d.js, celular y tele a bordo), sus franjas y la rodillera, y lo
  // blanco del conejo del GLB (por fuera, en la tele y los espejos). Blanco mate, sin brillo ni reflejo, y con una luz que va con
  // la cámara (no con el sol): no cambia con el rumbo del auto, así no sale gris ni con la banda oscura del lado sin sol
  var TELA = { blanco: CONEJO_BLANCO, piso: 0.88, luz: 0.14, dir: [0.3, 0.75, 0.6] };
  var TELA_GLSL = 'vec3 gpTela(vec3 c, vec3 n) { vec3 L = normalize(vec3(' + TELA.dir.join(', ') + ')); return c * min(1.0, ' + TELA.piso.toFixed(2) + ' + ' + TELA.luz.toFixed(2) + ' * max(dot(normalize(n), L), 0.0)); }';
  function tela(T, col, map) { // la tela de la cabina: col (blanco o el color del equipo) y, si va, su textura (la manga, con su franja)
    var m = new T.MeshLambertMaterial({ color: col || TELA.blanco, map: map || null }); m.userData.tela = 1;
    m.customProgramCacheKey = function () { return 'gpTela'; };
    m.onBeforeCompile = function (sh) { sh.fragmentShader = TELA_GLSL + '\n' + sh.fragmentShader.replace('#include <output_fragment>', 'outgoingLight = gpTela(diffuseColor.rgb, normal);\n#include <output_fragment>'); };
    return m;
  }
  function buzo(T, nm, cn, nodo) {
    var v = VIVO[cn]; if (!v) return; var col = new T.Vector3(v[0] / 255, v[1] / 255, v[2] / 255); var tc = new T.Color(TELA.blanco); var telaCol = new T.Vector3(tc.r, tc.g, tc.b);
    var nd = nm.userData.gpNodo = nodo || new T.Vector4(1, 0, 0, 0); // la escala y el centro del nodo del GLB: vGpP queda en las medidas del modelo (largo 1)
    nm.customProgramCacheKey = function () { return 'gpBuzo'; };
    // (ronda 7, Code 0, 22 dic: «las vetas blancas de las orejas de frente»: el interior gris de las orejas va sin barniz, mate;
    // con barniz reflejaba el horizonte blanco del cielo como una veta)
    nm.onBeforeCompile = function (sh) {
      sh.uniforms.uGpBuzo = { value: col }; sh.uniforms.uGpNodo = { value: nd };
      sh.vertexShader = 'varying vec3 vGpP; uniform vec4 uGpNodo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGpP = position * uGpNodo.x + uGpNodo.yzw;');
      sh.uniforms.uGpTela = { value: telaCol };
      sh.fragmentShader = BUZO_GLSL + '\nuniform vec3 uGpTela;\n' + TELA_GLSL + '\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + GP_TELA + '\nfloat gpS = 0.0; { vec3 c0 = diffuseColor.rgb; float mn = min(min(c0.r, c0.g), c0.b); if (mn > 0.3 && max(max(c0.r, c0.g), c0.b) - mn < 0.34) { gpS = gpFranja(vGpP); if (gpS < 0.5 && max(max(c0.r, c0.g), c0.b) - mn < 0.25 && gpCuerpo(vGpP)) diffuseColor.rgb = vec3(max(max(c0.r, c0.g), c0.b)); } }\nif (gpS > 0.5) diffuseColor.rgb = uGpBuzo;\nfloat gpO = 0.0; { vec3 c1 = diffuseColor.rgb; float m1 = min(min(c1.r, c1.g), c1.b); if (vGpP.y > 0.58 && m1 > 0.35 && max(max(c1.r, c1.g), c1.b) < 0.85 && max(max(c1.r, c1.g), c1.b) - m1 < 0.12) gpO = 1.0; }')
        .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength *= 1.0 - gpT;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (gpS > 0.5) totalEmissiveRadiance = emissive * uGpBuzo;')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nif (gpO > 0.5) material.clearcoat = 0.0;\n#endif')
        .replace('#include <output_fragment>', 'if (gpT > 0.5) outgoingLight = gpTela(gpS > 0.5 || gpB < 0.5 ? diffuseColor.rgb : uGpTela, normal); // (/gps ronda 6: la misma tela que la cabina)\n#include <output_fragment>');
    };
  }

  // El turbo del público: nivel 0..1 (la batería que cargan los toques; 1 = llena o turbo encendido) y la hora en ms para el
  // giro de las aspas. Sirve también con el modelo convertido a otros materiales (gp3d.js): busca las piezas por su nombre
  // La llama azul del turbo (Cote, 1 ene: «hay que agregarle a los autos ese color azul que le sale eh, cuando el público les
  // carga el turbo»; la del tráiler): mientras el turbo del público está encendido, una llama azul pegada atrás de la turbina
  // (núcleo celeste, azul al medio y azul oscuro afuera, que tiembla), un brillo azul que baña la cola del auto, una mancha
  // azul en el asfalto bajo la cola y una estela azul por el suelo. Liviana: solo sprites y planos aditivos con una textura
  // de 64 x 64 compartida (sin luces: no cambia los shaders de la escena), hechos la primera vez que ese auto recibe el
  // turbo; en el modo liviano, menos piezas. LLAMA.alto: a qué altura del auto sale la llama si no tiene turbina
  var LLAMA = { alto: 0.16, core: '#8fe6ff', mid: '#1a84ff', out: '#0a24ff', dia: '#bff4ff', halo: '#2a74ff', suelo: '#2a6cff' };
  var llamaTx = null; var estelaTx = null;
  function llamaTex(T) {
    if (llamaTx) return llamaTx;
    var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d');
    var gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.75)'); gr.addColorStop(0.65, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); llamaTx = new T.CanvasTexture(c); return llamaTx;
  }
  function estelaTex(T) { // la estela del suelo: fuerte pegada al auto (u = 0) y se apaga hacia atrás, con los bordes suaves
    if (estelaTx) return estelaTx;
    var c = document.createElement('canvas'); c.width = 64; c.height = 32; var x = c.getContext('2d');
    var gl = x.createLinearGradient(0, 0, 64, 0); gl.addColorStop(0, 'rgba(255,255,255,1)'); gl.addColorStop(0.35, 'rgba(255,255,255,.55)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gl; x.fillRect(0, 0, 64, 32);
    x.globalCompositeOperation = 'destination-in'; var gv = x.createLinearGradient(0, 0, 0, 32); gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(0.5, 'rgba(0,0,0,1)'); gv.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gv; x.fillRect(0, 0, 64, 32); estelaTx = new T.CanvasTexture(c); return estelaTx;
  }
  function llamaArma(T, g, lite) {
    // las medidas del auto en su propio grupo (sirve con este modelo y con el GLB de la transmisión, gp3d.js/gp-pov.js, que va
    // escalado adentro): la caja de sus piezas, con x hacia adelante
    var bb = new T.Box3(); var mb = new T.Box3(); var inv = new T.Matrix4(); var mm = new T.Matrix4(); var i;
    g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert();
    g.traverse(function (o) { if (!o.isMesh || !o.geometry || o.name === 'llamaPieza' || o.name === 'sombra') return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); mb.copy(o.geometry.boundingBox).applyMatrix4(mm.multiplyMatrices(inv, o.matrixWorld)); bb.union(mb); });
    if (bb.isEmpty()) bb.set(new T.Vector3(-2.1, 0, -1), new T.Vector3(2.2, 3, 1));
    // hacia adelante: en este modelo, +x; en la escena (gp3d.js, place), el grupo de cada auto mira hacia -z, así que si `g` no
    // es este modelo (el GLB de la transmisión va en un grupo propio) es -z deshecho el giro de `g`
    var F = g.name === 'gp-auto' ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, -1).applyQuaternion(g.quaternion.clone().invert());
    F.y = 0; if (Math.abs(F.x) >= Math.abs(F.z)) F.set(F.x > 0 ? 1 : -1, 0, 0); else F.set(0, 0, F.z > 0 ? 1 : -1);
    var sz = bb.getSize(new T.Vector3()); var ce = bb.getCenter(new T.Vector3());
    var L = Math.max(0.1, F.x ? sz.x : sz.z); var H = sz.y;
    var tu = g.getObjectByName('turbo');
    var grp = new T.Group(); grp.name = 'llamaTurbo'; grp.userData.lite = !!lite; grp.userData.L = L; grp.userData.suelo = bb.min.y;
    grp.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), F); // la llama sale hacia -x de su grupo: hacia atrás del auto
    var p0 = ce.clone().addScaledVector(F, -L * 0.48); p0.y = bb.min.y + H * LLAMA.alto; // sin turbina (el GLB de la transmisión): atrás, al medio, abajo
    if (tu) { p0.set(-0.12, 0, 0).applyMatrix4(mm.multiplyMatrices(inv, tu.matrixWorld)); } // la boca de la turbina
    grp.position.copy(p0);
    var tx = llamaTex(T);
    function sp(col, arr) { var s = new T.Sprite(new T.SpriteMaterial({ map: tx, color: new T.Color(col), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false })); s.renderOrder = 50; s.name = 'llamaPieza'; grp.add(s); if (arr) arr.push(s); return s; }
    var P = { core: [], mid: [], out: [], dia: [] }; var nC = lite ? 2 : 5; var nM = lite ? 4 : 10; var nO = lite ? 5 : 14; var nD = lite ? 0 : 3;
    for (i = 0; i < nC; i++) sp(LLAMA.core, P.core);
    for (i = 0; i < nM; i++) sp(LLAMA.mid, P.mid);
    for (i = 0; i < nO; i++) sp(LLAMA.out, P.out);
    for (i = 0; i < nD; i++) sp(LLAMA.dia, P.dia);
    P.halo = sp(LLAMA.halo); // el brillo que baña la cola del auto
    function plano(w, h, tex, col) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, color: new T.Color(col), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 49; m.name = 'llamaPieza'; grp.add(m); return m; }
    var Lg = L;
    P.suelo = plano(Lg * 0.9, Lg * 0.6, tx, LLAMA.suelo); // la luz azul en el asfalto, bajo la cola
    P.estela = plano(Lg * 1.6, Lg * 0.2, estelaTex(T), LLAMA.suelo); P.estela.geometry.translate(Lg * 0.8, 0, 0); P.estela.rotation.z = Math.PI; // la estela: desde la cola hacia atrás (-X)
    grp.userData.p = P; g.add(grp); return grp;
  }
  // on: el turbo encendido; ms: la hora (para el temblor); lite: el modo liviano (menos piezas)
  function llama(g, on, ms, lite) {
    var grp = g.userData.llama;
    if (!on) { if (grp) grp.visible = false; return; }
    var T = root.THREE; if (!T) return;
    if (!grp || grp.userData.lite !== !!lite) { if (grp) { g.remove(grp); grp.traverse(function (o) { if (o.material) o.material.dispose(); if (o.geometry && !o.isSprite) o.geometry.dispose(); }); } grp = g.userData.llama = llamaArma(T, g, lite); }
    grp.visible = true;
    var P = grp.userData.p; var L = grp.userData.L; var t = (ms || 0) / 1000;
    var fk = 0.5 + 0.5 * Math.sin(t * 53) * Math.sin(t * 31 + 1); var len = L * (1.35 + 0.3 * fk);
    var y0 = grp.position.y - grp.userData.suelo; // el suelo, en las medidas de la llama
    function pon(arr, d0, d1, s0, s1, a0, a1, jit) { var n = arr.length; arr.forEach(function (s, i) { var u = n > 1 ? i / (n - 1) : 0; var d = d0 + (d1 - d0) * u; var j = jit ? Math.sin(t * 40 + i * 1.7) * jit * u : 0; s.position.set(-d * len, j * L * 0.04, 0); var sc = (s0 + (s1 - s0) * u) * L; s.scale.set(sc, sc, 1); s.material.opacity = a0 + (a1 - a0) * u; }); }
    pon(P.core, 0, 0.25, 0.2, 0.08, 1, 0.45, 0); // (más fuerte que en el tráiler: aquí no hay luz ni resplandor de la cámara)
    pon(P.mid, 0.02, 0.62, 0.36, 0.15, 0.9, 0.2, 0.6);
    pon(P.out, 0.04, 1.0, 0.55, 0.24, 0.85, 0.0, 1.2);
    P.dia.forEach(function (s, i) { s.position.set(-(0.08 + i * 0.075) * len, 0, 0); var sc = L * (0.11 - i * 0.015) * (0.85 + 0.3 * fk); s.scale.set(sc * 1.4, sc, 1); s.material.opacity = 0.9 - i * 0.15; });
    var hs = L * (0.75 + 0.15 * fk); P.halo.position.set(L * 0.08, 0, 0); P.halo.scale.set(hs, hs, 1); P.halo.material.opacity = 0.75;
    P.suelo.position.set(L * 0.05, -y0 + L * 0.01, 0); P.suelo.material.opacity = 0.75 + 0.2 * fk;
    P.estela.position.set(-L * 0.02, -y0 + L * 0.012, 0); P.estela.scale.set(0.9 + 0.2 * fk, 1, 1); P.estela.material.opacity = 0.8;
  }
  function turbo(g, nivel, ms, on, lite) {
    llama(g, !!on, ms, lite);
    var n = Math.max(0, Math.min(1, nivel || 0));
    g.traverse(function (o) {
      if (o.name === 'turboLuz' && o.material && o.material.emissive) { o.material.emissiveIntensity = 0.12 + 2.4 * n; if (o.material.emissive.setRGB) { if (n >= 1) o.material.emissive.setRGB(0.75, 1, 1); else o.material.emissive.set(CONEJO_OJO); } }
      else if (o.name === 'aspas') { var u = o.userData; var dt = u.ms != null && ms != null ? Math.max(0, Math.min(0.2, (ms - u.ms) / 1000)) : 0; u.ms = ms; o.rotation.x = (o.rotation.x + dt * (1.5 + 30 * n * n)) % (Math.PI * 2); } // gira más rápido con más batería
    });
  }

  // Entorno de estudio para los reflejos (luces de caja suave sobre fondo oscuro), sin archivos externos
  function entorno(T, renderer) {
    var sc = new T.Scene(); sc.background = new T.Color(0x0b0c12);
    var box = new T.Mesh(new T.BoxGeometry(40, 20, 40), new T.MeshBasicMaterial({ color: 0x14151c, side: T.BackSide })); sc.add(box);
    function panel(w, h, x, y, z, rx, ry, c, k) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0); sc.add(m);
    }
    panel(18, 0.9, 0, 9.5, -2.2, Math.PI / 2, 0, 0xffffff, 1.6); panel(18, 0.5, 0, 9.5, 2.6, Math.PI / 2, 0, 0xffffff, 1.0);
    panel(10, 4, 14, 5, 0, 0, -Math.PI / 2, 0xffffff, 2.2);
    panel(10, 4, -14, 4, 4, 0, Math.PI / 2, 0xbfd4ff, 1.6);
    panel(30, 1.2, 0, 2, -19, 0, 0, 0xffe2c0, 2.0);
    panel(30, 1.2, 0, 2, 19, 0, Math.PI, 0xc8b6ff, 1.4);
    var pm = new T.PMREMGenerator(renderer);
    var tex = pm.fromScene(sc, 0.02).texture; pm.dispose();
    return tex;
  }

  root.GPAuto3D = { luzCola: function (v) { LUZ_COLA = !!v; }, numero: function (T, col) { var cn = equipoGLB(T, col); return cn ? NUMERO[cn] : 0; }, buzo: buzo, tela: tela, TELA: TELA, TELA_GLSL: TELA_GLSL, vivo: function (T, col) { var cn = equipoGLB(T, col); return cn ? VIVO[cn] : null; }, cielo: cielo, VIVO: VIVO, crear: crear, cargarGLB: cargarGLB, GLB_URL: GLB_URL, ruedas: ruedas, entorno: entorno, conejo: conejo, turbo: turbo, COLORES: COLORES, CONEJO: { casco: CONEJO_ROJO, traje: CONEJO_BLANCO, ojo: CONEJO_OJO } };
})(typeof window !== 'undefined' ? window : this);
