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

  function crear(T, colorHex, op) {
    var color = puro(T, colorHex || COLORES.rojo);
    var g = new T.Group(); g.name = 'gp-auto';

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
    var tu = new T.Group(); tu.name = 'turbo'; tu.position.set(-1.58, 1.02, 0); g.add(tu);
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
    turbo(g, 0.35, 0);

    // 6) Piloto: el conejo oficial del Grand Prix (conejo(), más arriba), igual en todos los autos, sentado en la cabina
    // (un poco más grande que antes, para que se lea desde arriba en la tele: 1,2 veces, crece desde el asiento)
    var pil = conejo(T, op && op.conejo); var PK = 1.2; pil.scale.setScalar(PK); pil.position.set(-0.42 * (1 - PK), 0.95 * (1 - PK), 0); g.add(pil);
    return g;
  }

  // El turbo del público: nivel 0..1 (la batería que cargan los toques; 1 = llena o turbo encendido) y la hora en ms para el
  // giro de las aspas. Sirve también con el modelo convertido a otros materiales (gp3d.js): busca las piezas por su nombre
  function turbo(g, nivel, ms) {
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

  root.GPAuto3D = { crear: crear, entorno: entorno, conejo: conejo, turbo: turbo, COLORES: COLORES, CONEJO: { casco: CONEJO_ROJO, traje: CONEJO_BLANCO, ojo: CONEJO_OJO } };
})(typeof window !== 'undefined' ? window : this);
