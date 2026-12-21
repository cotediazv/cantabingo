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
  function conejo(T, op) {
    op = op || {}; var cCasco = op.casco || CONEJO_ROJO; var cTraje = op.traje || CONEJO_BLANCO;
    var p = new T.Group(); p.name = 'piloto';
    var rojo = new T.MeshPhysicalMaterial({ color: new T.Color(cCasco), metalness: 0.12, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.6 });
    var blanco = new T.MeshPhysicalMaterial({ color: new T.Color(cTraje), metalness: 0.05, roughness: 0.35, clearcoat: 0.5, envMapIntensity: 0.5 });
    var gris = new T.MeshPhysicalMaterial({ color: 0x34373f, metalness: 0.55, roughness: 0.3, clearcoat: 0.6 });
    var grisClaro = new T.MeshStandardMaterial({ color: 0x8b909a, metalness: 0.8, roughness: 0.25 });
    var visor = new T.MeshPhysicalMaterial({ color: 0x040507, metalness: 0.35, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 });
    var luz = new T.MeshStandardMaterial({ color: new T.Color(CONEJO_OJO), emissive: new T.Color(CONEJO_OJO), emissiveIntensity: 2.2, roughness: 0.3 });
    var orejaIn = new T.MeshStandardMaterial({ color: '#ffe1e8', metalness: 0.05, roughness: 0.45 });
    function pon(m, x, y, z) { m.position.set(x || 0, y || 0, z || 0); p.add(m); return m; }
    // cuerpo: traje blanco, cuello gris, hombros y guantes rojos, brazos hacia el borde de la cabina
    var torso = pon(new T.Mesh(new T.CapsuleGeometry(0.22, 0.26, 8, 20), blanco), -0.42, 1.52, 0); torso.scale.set(0.85, 1, 1.3);
    pon(new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.14, 20), gris), -0.4, 1.9, 0);
    [-1, 1].forEach(function (sd) {
      pon(new T.Mesh(new T.SphereGeometry(0.125, 24, 16), rojo), -0.42, 1.7, sd * 0.29);
      var br = pon(new T.Mesh(new T.CapsuleGeometry(0.065, 0.42, 6, 12), blanco), -0.2, 1.6, sd * 0.31); br.rotation.z = -1.92;
      pon(new T.Mesh(new T.SphereGeometry(0.085, 20, 14), rojo), 0.03, 1.51, sd * 0.31);
    });
    var tex = logoKRB(T);
    var placa = pon(new T.Mesh(new T.PlaneGeometry(0.24, 0.15), new T.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.4 })), -0.225, 1.64, 0);
    placa.rotation.y = Math.PI / 2; placa.rotation.x = -0.12; placa.name = 'logo';
    // cabeza: casco rojo con la pantalla negra, ojos y sonrisa cian y los audífonos
    var hc = new T.Group(); hc.position.set(-0.38, 2.12, 0); hc.name = 'cabeza'; p.add(hc);
    hc.add(new T.Mesh(new T.SphereGeometry(0.34, 48, 32), rojo));
    var vis = new T.Mesh(new T.SphereGeometry(0.347, 48, 24, -Math.PI / 3.4, Math.PI / 1.7, Math.PI * 0.3, Math.PI * 0.4), visor); vis.rotation.y = Math.PI; hc.add(vis);
    [-1, 1].forEach(function (sd) {
      var az = sd * 0.3; var el = 0.12; var r = 0.345;
      var ojo = new T.Mesh(new T.SphereGeometry(0.056, 18, 14), luz); ojo.scale.set(0.55, 1.12, 0.95); // ojos redondos y alegres (Cote, 21 dic: «quiero que los conejos vayan sonrientes, no enojados»)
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

  function crear(T, colorHex, op) {
    var color = puro(T, colorHex || COLORES.rojo);
    var g = new T.Group(); g.name = 'gp-auto';

    var pintura = new T.MeshPhysicalMaterial({ color: new T.Color(color), metalness: 0.08, roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.06, envMapIntensity: 0.3 }); // menos metal y menos reflejo blanco: el color no se lava (21 dic)
    var pinturaClara = new T.MeshPhysicalMaterial({ color: aclarar(T, color, 0.03), metalness: 0.08, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.06, envMapIntensity: 0.32 });
    var goma = new T.MeshPhysicalMaterial({ color: 0x060607, metalness: 0, roughness: 0.78, envMapIntensity: 0.5 });
    var carbono = new T.MeshPhysicalMaterial({ color: 0x15161b, metalness: 0.6, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    var cromo = new T.MeshStandardMaterial({ color: 0x7d838c, metalness: 1, roughness: 0.22 });
    var interior = new T.MeshStandardMaterial({ color: 0x101116, metalness: 0.2, roughness: 0.7 });
    var foco = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d6, emissiveIntensity: 2.2, roughness: 0.2 });
    var stop = new T.MeshStandardMaterial({ color: 0xff2a3a, emissive: 0xff1030, emissiveIntensity: 1.8, roughness: 0.3 });

    function add(mesh, x, y, z) { mesh.position.set(x || 0, y || 0, z || 0); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; }

    // 1) Parachoques de goma: un anillo grueso alrededor de toda la carrocería
    var ext = contorno(T, 4.2, 2.5, 1.0, 0.9);
    var hueco = contorno(T, 3.7, 2.0, 0.8, 0.7); ext.holes.push(hueco);
    add(losa(T, ext, 0.22, 0.13, goma, 8), 0, 0.2, 0);

    // 2) Bandeja inferior (carbono) que une el parachoques
    add(losa(T, contorno(T, 3.75, 2.05, 0.8, 0.7), 0.1, 0.06, carbono), 0, 0.22, 0);

    // 3) Carrocería: cuerpo redondeado, alargado, de pintura metalizada
    var cuerpo = add(losa(T, contorno(T, 3.55, 1.9, 0.92, 0.72), 0.36, 0.2, pintura, 10), 0, 0.42, 0);

    // 4) Capó: domo redondeado adelante, que baja hacia la trompa
    var capo = new T.Mesh(new T.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), pinturaClara);
    capo.scale.set(1.25, 0.42, 0.88); add(capo, 0.55, 0.92, 0);
    // pontones laterales: dos cápsulas que dan músculo a los costados
    [-1, 1].forEach(function (s) {
      var p = new T.Mesh(new T.CapsuleGeometry(0.3, 1.9, 10, 24), pintura);
      p.rotation.z = Math.PI / 2; p.scale.set(1, 1, 0.9); add(p, -0.15, 0.95, s * 0.72);
    });
    // cola: domo trasero donde va el motor
    var cola = new T.Mesh(new T.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), pintura);
    cola.scale.set(0.8, 0.5, 0.78); add(cola, -1.05, 0.92, 0);

    // 5) Cockpit: hueco oscuro con borde de goma
    var cabina = new T.Mesh(new T.CylinderGeometry(0.56, 0.5, 0.34, 40), interior); cabina.scale.set(1.25, 1, 1); add(cabina, -0.3, 1.18, 0);
    var aro = new T.Mesh(new T.TorusGeometry(0.58, 0.07, 14, 48), goma); aro.rotation.x = Math.PI / 2; aro.scale.set(1.25, 1, 1); add(aro, -0.3, 1.34, 0);
    // parabrisas ahumado
    var vidrio = new T.MeshPhysicalMaterial({ color: 0x0a0f18, metalness: 0.2, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.78, clearcoat: 1, envMapIntensity: 2 });
    var pb = new T.Mesh(new T.SphereGeometry(0.62, 32, 12, -Math.PI / 2.6, Math.PI / 1.3, 0, Math.PI / 2.4), vidrio);
    pb.scale.set(0.75, 0.62, 1.1); pb.rotation.y = 0; add(pb, 0.28, 1.3, 0);

    // 6) Piloto: el conejo oficial del Grand Prix (conejo(), más abajo), igual en todos los autos
    var pil = conejo(T, op && op.conejo); g.add(pil);

    // 7) Alerón trasero: dos soportes y un ala con placas laterales
    [-0.55, 0.55].forEach(function (z) { add(new T.Mesh(new T.BoxGeometry(0.1, 0.5, 0.07), carbono), -1.6, 1.32, z); });
    var ala = new T.Mesh(new T.CapsuleGeometry(0.12, 2.0, 6, 16), pintura); ala.rotation.x = Math.PI / 2; ala.scale.set(1.9, 1, 0.55); add(ala, -1.66, 1.6, 0);
    [-1.18, 1.18].forEach(function (z) {
      var pl = new T.Mesh(new T.BoxGeometry(0.62, 0.42, 0.06), carbono); add(pl, -1.66, 1.56, z);
    });

    // 8) Ruedas anchas que asoman a los lados, con llanta cromada
    var rG = new T.CylinderGeometry(0.42, 0.42, 0.46, 40, 1); rG.rotateX(Math.PI / 2);
    var rT = new T.TorusGeometry(0.36, 0.09, 12, 40);
    var llG = new T.CylinderGeometry(0.25, 0.25, 0.48, 6, 1); llG.rotateX(Math.PI / 2);
    [[1.12, 1], [1.12, -1], [-1.12, 1], [-1.12, -1]].forEach(function (w) {
      var rx = w[0]; var rz = w[1] * 1.3;
      add(new T.Mesh(rG, goma), rx, 0.42, rz);
      var bl = new T.Mesh(rT, goma); add(bl, rx, 0.42, rz + w[1] * 0.2);
      add(new T.Mesh(llG, cromo), rx, 0.42, rz + w[1] * 0.02);
    });

    // 9) Focos delanteros (dos ojos) y luces traseras
    [-0.5, 0.5].forEach(function (z) {
      var f = new T.Mesh(new T.CapsuleGeometry(0.1, 0.22, 6, 16), foco); f.rotation.x = Math.PI / 2; f.scale.set(1, 1, 0.8); add(f, 1.86, 0.78, z);
      var t = new T.Mesh(new T.CapsuleGeometry(0.07, 0.3, 6, 12), stop); t.rotation.x = Math.PI / 2; add(t, -1.86, 0.78, z * 0.9);
    });
    // escape cromado al centro de la cola
    var esc = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 0.3, 20), cromo); esc.rotation.z = Math.PI / 2; add(esc, -1.98, 0.55, 0);

    cuerpo.name = 'carroceria';
    return g;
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

  root.GPAuto3D = { crear: crear, entorno: entorno, conejo: conejo, COLORES: COLORES, CONEJO: { casco: CONEJO_ROJO, traje: CONEJO_BLANCO, ojo: CONEJO_OJO } };
})(typeof window !== 'undefined' ? window : this);
