// Renderiza el GLB aprobado (el rojo limpio de gp-glb: traje blanco parejo, limpia.py) con fondo transparente y cámara
// ortográfica (sin perspectiva: medidas reales). Cada equipo se pinta como en el juego: tinte() de public/gp-auto3d.js
// (lo rojizo de la textura pasa a la pintura del equipo con la misma luz) y el barniz del juego (barniz()). El GLB no se toca.
// uso: GLB_DIR=<carpeta con auto-rojo.glb, three.min.js y GLTFLoader.js> node render.js <glb> <prefijo-salida> <px por unidad> <vista>:<equipo>[,...]
//   vista: lado | frente | arriba · equipo: rojo | celeste | verde | amarillo | morado → <prefijo>-<vista>-<equipo>.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [glb, outPre, ppuArg, trabajos] = process.argv.slice(2); const PPU = +(ppuArg || 3000);
const dir = path.resolve(process.env.GLB_DIR || '.');
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 400, height: 400 } });
  p.on('pageerror', (e) => console.log('[err]', e.message)); p.on('console', (m) => { if (/^\[/.test(m.text())) console.log(m.text()); });
  await p.route('http://x/**', (r) => { const f = path.join(dir, new URL(r.request().url()).pathname); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); });
  await p.route('http://x/', (r) => r.fulfill({ body: '<!doctype html><body style="margin:0"></body>', contentType: 'text/html' }));
  await p.goto('http://x/');
  await p.addScriptTag({ url: 'http://x/three.min.js' }); await p.addScriptTag({ url: 'http://x/GLTFLoader.js' });
  const lista = trabajos.split(',').map((t) => t.split(':'));
  const res = await p.evaluate(async ({ glb, PPU, lista, KARR, KPOS }) => {
    const T = window.THREE;
    // tinte(): como el de public/gp-auto3d.js (gp-glb b6ecfe6), pero con PINTURA = los VIVO de b6ecfe6 como base y destino (la
    // textura se repinta antes con el rojo VIVO; el juego parte del rojo de la textura del GLB, 169,33,42)
    // la pintura de cada equipo: VIVO de gp-auto3d.js (rama claude/gp-glb, b6ecfe6), aprobado por Cote (22 dic: «¿te gustan así
    // los colores?» «Sí»); valen para todo el Grand Prix. Sin gestión de color, como el juego (textura y salida lineales)
    const PINTURA = { rojo: [196, 6, 14], celeste: [0, 104, 196], verde: [16, 162, 30], amarillo: [214, 162, 0], morado: [86, 22, 186] };
    // cielo() y entorno() de gp-auto3d.js (b6ecfe6), copiados tal cual
    const cieloTex = (() => { const W = 256, H = 128; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3d7fd6'); g.addColorStop(0.32, '#8fc0ee'); g.addColorStop(0.48, '#f4f7fb'); g.addColorStop(0.52, '#6b6f78'); g.addColorStop(1, '#1b1c21');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(0, H * 0.12, W, H * 0.05); x.fillRect(W * 0.1, H * 0.24, W * 0.3, H * 0.04); x.fillRect(W * 0.6, H * 0.22, W * 0.25, H * 0.04);
      const t = new T.CanvasTexture(cv); t.mapping = T.EquirectangularReflectionMapping; return t; })();
    const entorno = (renderer, sinTecho) => { const sc = new T.Scene(); sc.background = new T.Color(0x0b0c12);
      sc.add(new T.Mesh(new T.BoxGeometry(40, 20, 40), new T.MeshBasicMaterial({ color: 0x14151c, side: T.BackSide })));
      const panel = (w, h, x, y, z, rx, ry, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); sc.add(m); };
      if (!sinTecho) { panel(18, 0.9, 0, 9.5, -2.2, Math.PI / 2, 0, 0xffffff, 1.6); panel(18, 0.5, 0, 9.5, 2.6, Math.PI / 2, 0, 0xffffff, 1.0); } // desde arriba, el capó y el alerón espejarían de lleno los paneles del techo (manchas blancas): sin ellos
      panel(10, 4, 14, 5, 0, 0, -Math.PI / 2, 0xffffff, 2.2); panel(10, 4, -14, 4, 4, 0, Math.PI / 2, 0xbfd4ff, 1.6);
      panel(30, 1.2, 0, 2, -19, 0, 0, 0xffe2c0, 2.0); panel(30, 1.2, 0, 2, 19, 0, Math.PI, 0xc8b6ff, 1.4);
      const pm = new T.PMREMGenerator(renderer); const tex = pm.fromScene(sc, 0.02).texture; pm.dispose(); return tex; };
    const lin = (c) => c.map((v) => (v / 255).toFixed(4)).join(', ');
    const luces = (m, vista) => { const nTope = vista === 'arriba' ? '0.5' : '2.0'; const nzMin = vista === 'lado' ? '2.0' : '-2.0'; /* de lado el foco delantero se ve de canto (una mancha irregular): no se pinta; de lado queda el foco trasero */ m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw; varying vec3 vNw;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvPw = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vPw; varying vec3 vNw; vec3 colorLuz = vec3(-1.0);
bool elip(vec2 p, vec2 c, vec2 ab, float ang) { vec2 d = p - c; float cs = cos(ang), sn = sin(ang); vec2 q = vec2(d.x * cs + d.y * sn, -d.x * sn + d.y * cs) / ab; return dot(q, q) < 1.0; }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 P = vPw; vec3 N = normalize(vNw); float ax = abs(P.x);
  bool fd = P.z > 0.28 && N.y < ${nTope} && N.z > ${nzMin} && elip(vec2(ax, P.y), vec2(0.128, 0.177), vec2(0.046, 0.014), -0.349);
  bool em = P.z > 0.28 && N.z > 0.3 && P.y > 0.19 && P.y < 0.221 && abs(P.x + 0.002) < 0.021 * (P.y - 0.19) / 0.031;
  bool ft = P.z < -0.29 && abs(N.x) > 0.45 && ax > 0.14 && pow(abs(P.z + 0.357) / 0.056, 2.5) + pow(abs(P.y - 0.16) / 0.049, 2.5) < 1.0;
  if (P.y < 0.092) diffuseColor.rgb = vec3(${lin([30, 30, 34])}); else if (fd || em) colorLuz = vec3(${lin([226, 230, 236])}); else if (ft) colorLuz = vec3(${lin([150, 154, 163])}); }`)
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (colorLuz.r >= 0.0) gl_FragColor.rgb = colorLuz; // los focos, el emblema y el foco trasero: un color plano parejo, sin sombras');
    }; m.customProgramCacheKey = () => 'luces' + nTope; };
    // el número del capó (numeroKRB() de gp-auto3d.js): círculo blanco con el número negro grueso, sin luz (nítido)
    const NUMERO = { rojo: 1, celeste: 2, verde: 3, amarillo: 4, morado: 5 };
    const numeroKRB = (n) => { const S = 512; const cv = document.createElement('canvas'); cv.width = S; cv.height = S; const x = cv.getContext('2d');
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2); x.fill(); x.lineWidth = S * 0.025; x.strokeStyle = 'rgba(0,0,0,0.35)'; x.stroke();
      x.fillStyle = '#0b0b0d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 ' + Math.round(S * 0.66) + 'px Arial, Helvetica, sans-serif'; x.fillText(String(n), S / 2, S * 0.53);
      const tx = new T.CanvasTexture(cv); tx.anisotropy = 8; tx.encoding = T.LinearEncoding; return tx; };
    // cascara() de gp-auto3d.js: una malla que sigue el capó (los puntos de scene.userData.gp.capo), un poco más arriba
    const cascara = (m, sale) => { const nx = m.nx; const ny = m.p.length / 3 / nx; const pos = [], uv = [], idx = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = (j * nx + i) * 3; pos.push(m.p[q], m.p[q + 1] + sale, m.p[q + 2]); uv.push(i / (nx - 1), 1 - j / (ny - 1));
        if (i < nx - 1 && j < ny - 1) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); } }
      const g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g; };
    function tinte(map, cn) {
      if (cn === 'rojo') return map;
      const im = map.image; const W = im.width, H = im.height; const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const x = cv.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, W, H); const p = d.data;
      const C = PINTURA[cn], R0 = PINTURA.rojo; const r0n = Math.min(R0[0], R0[1], R0[2]); const cn0 = Math.min(C[0], C[1], C[2]);
      const cr = 1 / (R0[0] - r0n); const D0 = C[0] - cn0, D1 = C[1] - cn0, D2 = C[2] - cn0; const kb = cn0 / r0n;
      for (let i = 0; i < p.length; i += 4) {
        const r = p[i], g = p[i + 1], bb = p[i + 2]; const mn = Math.min(g, bb, r);
        if (r < g || r < bb || r - mn < 12) continue;
        const hh = (g - bb) / (r - mn); if (hh > 0.5 || hh < -0.5) continue;
        const t = Math.max(0, Math.min(1, (mn - r0n) / (120 - r0n))); const base = mn * (kb * (1 - t) + t); const c = (r - mn) * cr;
        p[i] = Math.min(255, base + D0 * c); p[i + 1] = Math.min(255, base + D1 * c); p[i + 2] = Math.min(255, base + D2 * c);
      }
      x.putImageData(d, 0, 0); const t = map.clone(); if (T.Source) t.source = new T.Source(cv); else t.image = cv; t.needsUpdate = true; return t; // su propia imagen (el clon comparte la del rojo)
    }
    // Pintura limpia para el plano (el GLB no se toca): la textura se repinta por zonas del modelo. Cada texel sabe dónde
    // está en el auto (se dibuja cada triángulo en el espacio de la textura) y su clase (oscuro, pintura o claro, con un
    // filtro de mayoría de 5 × 5). Por zonas: la goma, negra pareja; el traje, blanco parejo; los audífonos y el interior de
    // las orejas, claros; el asiento y el volante, oscuros; todo lo demás claro (parches del capó, la nariz, la cola, el foco
    // trasero, el borde del casco) pasa a la pintura roja plana del rojo aprobado, que tinte() lleva al color del equipo.
    // Lo oscuro (visor, asiento, volante, juntas) queda como está.
    function limpiaTextura(mesh) {
      const im = mesh.material.map.image; const TW = im.width, TH = im.height;
      const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
      const id = cx.getImageData(0, 0, TW, TH); const px = id.data;
      const g = mesh.geometry; const P = g.attributes.position, UV = g.attributes.uv; const ix = g.index;
      const M = mesh.matrixWorld; const v3 = new T.Vector3();
      const nV = P.count; const wp = new Float32Array(nV * 3);
      for (let i = 0; i < nV; i++) { v3.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(M); wp[3 * i] = v3.x; wp[3 * i + 1] = v3.y; wp[3 * i + 2] = v3.z; }
      const nT = ix ? ix.count / 3 : nV / 3; const vid = (t, j) => (ix ? ix.getX(3 * t + j) : 3 * t + j);
      const pos = new Float32Array(TW * TH * 3); const nor = new Float32Array(TW * TH * 3); const tiene = new Uint8Array(TW * TH);
      for (let t = 0; t < nT; t++) {
        const a = [vid(t, 0), vid(t, 1), vid(t, 2)]; const u = a.map((k) => UV.getX(k) * TW - 0.5); const v = a.map((k) => UV.getY(k) * TH - 0.5);
        const d = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]); if (Math.abs(d) < 1e-9) continue;
        const e1 = [0, 1, 2].map((q) => wp[3 * a[1] + q] - wp[3 * a[0] + q]); const e2 = [0, 1, 2].map((q) => wp[3 * a[2] + q] - wp[3 * a[0] + q]);
        const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const fl = Math.hypot(fn[0], fn[1], fn[2]) || 1;
        const x0 = Math.max(0, Math.floor(Math.min(u[0], u[1], u[2])) - 1), x1 = Math.min(TW - 1, Math.ceil(Math.max(u[0], u[1], u[2])) + 1);
        const y0 = Math.max(0, Math.floor(Math.min(v[0], v[1], v[2])) - 1), y1 = Math.min(TH - 1, Math.ceil(Math.max(v[0], v[1], v[2])) + 1);
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
          const l1 = ((xx - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (yy - v[0])) / d; const l2 = ((u[1] - u[0]) * (yy - v[0]) - (xx - u[0]) * (v[1] - v[0])) / d; const l0 = 1 - l1 - l2;
          const e = -0.6 / Math.sqrt(Math.abs(d)); if (l0 < e || l1 < e || l2 < e) continue;
          const o = yy * TW + xx; tiene[o] = 1;
          for (let q = 0; q < 3; q++) { pos[o * 3 + q] = l0 * wp[3 * a[0] + q] + l1 * wp[3 * a[1] + q] + l2 * wp[3 * a[2] + q]; nor[o * 3 + q] = fn[q] / fl; }
        }
      }
      // clase de la textura: 0 oscuro, 1 pintura (rojiza), 2 claro
      const c0 = new Uint8Array(TW * TH);
      for (let o = 0; o < TW * TH; o++) { const r = px[4 * o], gg = px[4 * o + 1], b = px[4 * o + 2]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
        c0[o] = mx < 70 ? 0 : (r > gg && r > b && (mx - mn) / mx > 0.35 ? 1 : 2); }
      let cl = c0;
      for (let pas = 0; pas < 3; pas++) { const c2 = new Uint8Array(cl);
        for (let yy = 0; yy < TH; yy++) for (let xx = 0; xx < TW; xx++) { const o = yy * TW + xx; if (!tiene[o]) continue; const k = [0, 0, 0];
          for (let dy = -3; dy <= 3; dy++) { const Y = yy + dy; if (Y < 0 || Y >= TH) continue; for (let dx = -3; dx <= 3; dx++) { const X = xx + dx; if (X < 0 || X >= TW) continue; const q = Y * TW + X; if (tiene[q]) k[cl[q]]++; } }
          c2[o] = k[0] >= k[1] && k[0] >= k[2] ? 0 : k[1] >= k[2] ? 1 : 2; }
        cl = c2; }
      const traje = (x, y, z) => y > 0.1 && y < 0.378 && Math.abs(x) < 0.2 && z > -0.19 && z < 0.095;
      const audif = (x, y, z) => Math.abs(x) > 0.14 && Math.hypot(y - 0.493, z + 0.095) < 0.062;
      const oreja = (x, y, z) => y > 0.6;
      const asiento = (x, y, z) => z > -0.29 && z < -0.1 && y > 0.15 && y < 0.36 && Math.abs(x) < 0.15; // solo el asiento: el borde de la carrocería detrás queda fuera
      // el visor (las medidas del GLB: x de −0,13 a 0,13, y de 0,425 a 0,575): todo lo de adentro, oscuro
      const visor = (x, y, z) => z > -0.07 && Math.pow(Math.abs(x) / 0.131, 4) + Math.pow(Math.abs(y - 0.5) / 0.076, 4) < 1;
      // los focos delanteros, el emblema del capó y el foco trasero: un color plano parejo (medidos en las vistas de frente y de lado)
      const elipse = (u, v, cu, cv, a, b, ang) => { const c = Math.cos(ang), s0 = Math.sin(ang); const du = u - cu, dv = v - cv; const p = (du * c + dv * s0) / a, q = (-du * s0 + dv * c) / b; return p * p + q * q < 1; };
      const focoDel = (x, y, z, n) => z > 0.28 && n[1] < 0.5 && elipse(Math.abs(x), y, 0.128, 0.177, 0.046, 0.014, (-20 * Math.PI) / 180); // solo la cara que mira adelante
      const emblema = (x, y, z, n) => z > 0.28 && n[2] > 0.3 && y > 0.19 && y < 0.221 && Math.abs(x + 0.002) < (0.021 * (y - 0.19)) / 0.031;
      const focoTras = (x, y, z, n) => z < -0.29 && Math.abs(n[0]) > 0.45 && Math.abs(x) > 0.14 && Math.pow(Math.abs(z + 0.357) / 0.056, 2.5) + Math.pow(Math.abs(y - 0.16) / 0.049, 2.5) < 1;
      const casco = (x, y, z) => y >= 0.378;
      const volante = (x, y, z) => z > 0.08 && z < 0.33 && y > 0.12 && y < 0.34 && Math.abs(x) < 0.12;
      // islas oscuras chicas (puntos, rayas sueltas) fuera de la goma, el asiento, el volante y el visor: pasan a pintura
      { const vis = new Uint8Array(TW * TH); const q = new Int32Array(TW * TH); let islas = 0;
        for (let o0 = 0; o0 < TW * TH; o0++) { if (vis[o0] || !tiene[o0] || cl[o0] !== 0) continue; let n = 0, h = 0; q[n++] = o0; vis[o0] = 1;
          while (h < n) { const o = q[h++]; const xx = o % TW, yy = (o - xx) / TW;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = xx + dx, Y = yy + dy; if (X < 0 || Y < 0 || X >= TW || Y >= TH) continue; const r = Y * TW + X; if (!vis[r] && tiene[r] && cl[r] === 0) { vis[r] = 1; q[n++] = r; } } }
          if (n < 2500) { let sx = 0, sy = 0, sz = 0; for (let i = 0; i < n; i++) { sx += pos[3 * q[i]]; sy += pos[3 * q[i] + 1]; sz += pos[3 * q[i] + 2]; } sx /= n; sy /= n; sz /= n;
            if (sy > 0.092 && !asiento(sx, sy, sz) && (!volante(sx, sy, sz) || n < 80) && !traje(sx, sy, sz) && !(casco(sx, sy, sz) && sz > -0.04)) { for (let i = 0; i < n; i++) cl[q[i]] = 1; islas++; } } }
        console.log('[limpia] islas oscuras: ' + islas); }
      // el blanco del traje: la mediana de lo claro dentro del traje
      const bl = []; for (let o = 0; o < TW * TH; o += 3) if (tiene[o] && cl[o] === 2 && traje(pos[3 * o], pos[3 * o + 1], pos[3 * o + 2])) bl.push(px[4 * o] + px[4 * o + 1] + px[4 * o + 2]);
      bl.sort((a, b) => a - b); const vb = Math.round((bl.length ? bl[bl.length >> 1] : 720) / 3); const BLANCO = [vb, vb, Math.min(255, vb + 3)];
      const ROJO = PINTURA.rojo; const GOMA = [30, 30, 34]; const OSCURO = [32, 32, 36]; const VISOR = [16, 16, 20]; const LUZ = [218, 221, 227]; const LUZ_TRAS = [150, 154, 163];
      const cuenta = { pintura: 0, blanco: 0, oscuro: 0, goma: 0 };
      for (let o = 0; o < TW * TH; o++) { if (!tiene[o]) continue; const x = pos[3 * o], y = pos[3 * o + 1], z = pos[3 * o + 2]; const nn = [nor[3 * o], nor[3 * o + 1], nor[3 * o + 2]]; let col = null; const k = cl[o];
        if (y < 0.092) { col = GOMA; cuenta.goma++; }
        else if (visor(x, y, z)) { col = c0[o] === 0 ? null : VISOR; }
        else if (focoDel(x, y, z, nn) || emblema(x, y, z, nn) || focoTras(x, y, z, nn)) { col = ROJO; } // pintura debajo: el foco lo pinta luces() por píxel
        else if (traje(x, y, z)) { col = k === 0 && (asiento(x, y, z) || volante(x, y, z)) ? null : BLANCO; } // el traje entero blanco (lo oscuro, solo el asiento y el volante que caen en su caja)
        else if (audif(x, y, z) || oreja(x, y, z)) { col = k === 0 ? null : k === 1 ? ROJO : BLANCO; }
        else if (asiento(x, y, z) || volante(x, y, z)) { col = k === 1 ? ROJO : k === 2 ? OSCURO : null; }
        else if (casco(x, y, z)) { col = k === 0 && z > -0.04 ? null : ROJO; } // en el casco, lo oscuro solo en el visor (adelante)
        else { col = k === 0 ? null : ROJO; }
        if (col === null) { if (c0[o] !== 0) col = OSCURO; else { cuenta.oscuro++; continue; } }
        if (col === ROJO) cuenta.pintura++; else if (col === BLANCO) cuenta.blanco++;
        px[4 * o] = col[0]; px[4 * o + 1] = col[1]; px[4 * o + 2] = col[2]; }
      // los texeles sin triángulo (bordes de las islas) toman el color del vecino, para que no sangre al filtrar
      let hecho = new Uint8Array(tiene);
      for (let pas = 0; pas < 4; pas++) { const h2 = new Uint8Array(hecho);
        for (let yy = 0; yy < TH; yy++) for (let xx = 0; xx < TW; xx++) { const o = yy * TW + xx; if (hecho[o]) continue;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = xx + dx, Y = yy + dy; if (X < 0 || Y < 0 || X >= TW || Y >= TH) continue; const q = Y * TW + X; if (hecho[q]) { px[4 * o] = px[4 * q]; px[4 * o + 1] = px[4 * q + 1]; px[4 * o + 2] = px[4 * q + 2]; h2[o] = 1; break; } } }
        hecho = h2; }
      cx.putImageData(id, 0, 0);
      // rugosidad pareja (la de la textura también trae los parches): pintura y traje lisos con barniz, la goma mate
      const rv = document.createElement('canvas'); rv.width = TW; rv.height = TH; const rx = rv.getContext('2d'); const rd = rx.createImageData(TW, TH);
      for (let o = 0; o < TW * TH; o++) { const goma = tiene[o] && pos[3 * o + 1] < 0.092; const v = goma ? 150 : 61; /* pintura y traje: rugosidad 0,24 (61/255), como barniz() del juego */ rd.data[4 * o] = goma ? 70 : 255; rd.data[4 * o + 1] = v; rd.data[4 * o + 2] = 0; rd.data[4 * o + 3] = 255; }
      rx.putImageData(rd, 0, 0); const rt = mesh.material.map.clone(); if (T.Source) rt.source = new T.Source(rv); else rt.image = rv; rt.encoding = T.LinearEncoding; rt.needsUpdate = true; mesh.userData.rugosidad = rt; // en rojo, el barniz (la goma sin barniz)
      const t = mesh.material.map.clone(); if (T.Source) t.source = new T.Source(cv); else t.image = cv; t.needsUpdate = true;
      console.log('[limpia] ' + JSON.stringify(cuenta) + ' blanco ' + vb);
      return t;
    }
    const gl = await new Promise((ok, ko) => new T.GLTFLoader().load('http://x/' + glb, ok, null, ko));
    const sc = gl.scene; sc.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(sc); const mn = box.min, mx = box.max;
    const mallas = []; sc.traverse((o) => { if (o.isMesh) mallas.push([o, o.material]); });
    const D = (gl.scene.userData && gl.scene.userData.gp) || null; let numero = null;
    if (D && D.capo) { numero = new T.Mesh(cascara(D.capo, 0.006), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false })); numero.renderOrder = 2; sc.add(numero); }
    for (const m of mallas) if (m[1].map) { m[1] = m[1].clone(); m[1].map = limpiaTextura(m[0]); }
    const out = [];
    for (const [vista, cn] of lista) {
      // pintura de laca (Cote, 22 dic: «mucho más brillantes, mucho más como son en la realidad»; «más fuertes los colores»):
      // el color plano del equipo (el de la matriz aprobada, PINTURA) con barniz liso; brillo y reflejos del cielo en el barniz
      // la laca aprobada (barniz() de gp-auto3d.js, b6ecfe6): rugosidad 0,24, barniz 1 con rugosidad 0,08, el cielo reflejado a 0,45
      for (const [o, mt] of mallas) { if (mt.map) mt.map.encoding = T.LinearEncoding; o.material = new T.MeshPhysicalMaterial({ map: mt.map ? tinte(mt.map, cn) : null, color: 0xffffff, roughnessMap: o.userData.rugosidad || null, clearcoatMap: o.userData.rugosidad || null, roughness: 1, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, envMap: cieloTex, envMapIntensity: 0.45 }); }
      // los focos, el emblema y el foco trasero: se pintan por píxel en el sombreador (la textura comparte texeles entre partes
      // del modelo y por texel quedaban manchas); mismas zonas que arriba, con la posición y la normal de cada píxel
      for (const [o] of mallas) luces(o.material, vista);
      if (numero) { numero.material.map = numeroKRB(NUMERO[cn]); numero.visible = vista !== 'lado'; } // de lado el círculo se vería de canto
      let W, H, cam;
      if (vista === 'frente') { W = mx.x - mn.x; H = mx.y - mn.y; cam = new T.OrthographicCamera(mn.x, mx.x, mx.y, mn.y, 0.01, 100); cam.position.set(0, 0, mx.z + 10); cam.lookAt(0, 0, -100); }
      else if (vista === 'arriba') { W = mx.z - mn.z; H = mx.x - mn.x; cam = new T.OrthographicCamera(mn.z, mx.z, mx.x, mn.x, 0.01, 100); cam.position.set(0, mx.y + 10, 0); cam.up.set(1, 0, 0); cam.lookAt(0, -100, 0); }
      // de lado: cámara en -x mirando +x; la derecha de la pantalla es +z (la nariz)
      else { W = mx.z - mn.z; H = mx.y - mn.y; cam = new T.OrthographicCamera(mn.z, mx.z, mx.y, mn.y, 0.01, 100); cam.position.set(mn.x - 10, 0, 0); cam.up.set(0, 1, 0); cam.lookAt(100, 0, 0); }
      cam.updateProjectionMatrix();
      const pw = Math.round(W * PPU), ph = Math.round(H * PPU);
      const r = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
      r.setPixelRatio(1); r.setSize(pw, ph); r.setClearColor(0x000000, 0);
      // como el juego (scripts/gp-autos/g.html y gp-auto3d.js de b6ecfe6): sin curva de tono ni gestión de color, el entorno de
      // estudio y las tres luces aprobadas (Cote, 22 dic)
      r.outputEncoding = T.LinearEncoding; r.toneMapping = T.NoToneMapping; r.physicallyCorrectLights = false;
      const s = new T.Scene(); s.add(sc); s.environment = entorno(r, vista === 'arriba');
      s.add(new T.HemisphereLight('#ffffff', '#3a3a4a', 0.4));
      // desde arriba (Code 1, 22 dic, para igualar el dron del juego sin quemar): la principal más baja, (−7, 5, 3), y a 1,15 × 1,33, así su brillo no rebota de lleno a la cámara
      const k = new T.DirectionalLight('#ffffff', 1.15 * (vista === 'arriba' ? KARR : 1)); if (vista === 'arriba') k.position.set(KPOS[0], KPOS[1], KPOS[2]); else k.position.set(-3, 10, 4); s.add(k); // desde arriba la luz principal da de lleno en el capó: se baja para que no se queme (como el dron del juego)
      const f = new T.DirectionalLight('#dfe6ff', 0.35); f.position.set(6, 4, -6); s.add(f);
      r.render(s, cam); out.push({ vista, cn, W, H, url: r.domElement.toDataURL('image/png') }); r.dispose();
    }
    return { out, min: [mn.x, mn.y, mn.z], max: [mx.x, mx.y, mx.z] };
  }, { glb, PPU, lista, KARR: +(process.env.KARR || 1.33), KPOS: (process.env.KPOS || '-7,5,3').split(',').map(Number) });
  for (const o of res.out) { fs.writeFileSync(`${outPre}-${o.vista}-${o.cn}.png`, Buffer.from(o.url.split(',')[1], 'base64')); delete o.url; }
  console.log(JSON.stringify(res)); await b.close();
})();
