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
  const res = await p.evaluate(async ({ glb, PPU, lista }) => {
    const T = window.THREE;
    // tinte(): copia de public/gp-auto3d.js (gp-glb, ronda 4), con la misma tabla de pinturas
    const PINTURA = { rojo: [169, 33, 42], celeste: [4, 105, 158], verde: [70, 174, 60], amarillo: [182, 158, 26], morado: [65, 36, 146] };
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
      const pos = new Float32Array(TW * TH * 3); const tiene = new Uint8Array(TW * TH);
      for (let t = 0; t < nT; t++) {
        const a = [vid(t, 0), vid(t, 1), vid(t, 2)]; const u = a.map((k) => UV.getX(k) * TW - 0.5); const v = a.map((k) => UV.getY(k) * TH - 0.5);
        const d = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]); if (Math.abs(d) < 1e-9) continue;
        const x0 = Math.max(0, Math.floor(Math.min(u[0], u[1], u[2])) - 1), x1 = Math.min(TW - 1, Math.ceil(Math.max(u[0], u[1], u[2])) + 1);
        const y0 = Math.max(0, Math.floor(Math.min(v[0], v[1], v[2])) - 1), y1 = Math.min(TH - 1, Math.ceil(Math.max(v[0], v[1], v[2])) + 1);
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
          const l1 = ((xx - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (yy - v[0])) / d; const l2 = ((u[1] - u[0]) * (yy - v[0]) - (xx - u[0]) * (v[1] - v[0])) / d; const l0 = 1 - l1 - l2;
          const e = -0.6 / Math.sqrt(Math.abs(d)); if (l0 < e || l1 < e || l2 < e) continue;
          const o = yy * TW + xx; tiene[o] = 1;
          for (let q = 0; q < 3; q++) pos[o * 3 + q] = l0 * wp[3 * a[0] + q] + l1 * wp[3 * a[1] + q] + l2 * wp[3 * a[2] + q];
        }
      }
      // clase de la textura: 0 oscuro, 1 pintura (rojiza), 2 claro
      const c0 = new Uint8Array(TW * TH);
      for (let o = 0; o < TW * TH; o++) { const r = px[4 * o], gg = px[4 * o + 1], b = px[4 * o + 2]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
        c0[o] = mx < 70 ? 0 : (r > gg && r > b && (mx - mn) / mx > 0.35 ? 1 : 2); }
      let cl = c0;
      for (let pas = 0; pas < 2; pas++) { const c2 = new Uint8Array(cl);
        for (let yy = 0; yy < TH; yy++) for (let xx = 0; xx < TW; xx++) { const o = yy * TW + xx; if (!tiene[o]) continue; const k = [0, 0, 0];
          for (let dy = -2; dy <= 2; dy++) { const Y = yy + dy; if (Y < 0 || Y >= TH) continue; for (let dx = -2; dx <= 2; dx++) { const X = xx + dx; if (X < 0 || X >= TW) continue; const q = Y * TW + X; if (tiene[q]) k[cl[q]]++; } }
          c2[o] = k[0] >= k[1] && k[0] >= k[2] ? 0 : k[1] >= k[2] ? 1 : 2; }
        cl = c2; }
      const traje = (x, y, z) => y > 0.1 && y < 0.378 && Math.abs(x) < 0.2 && z > -0.19 && z < 0.095;
      const audif = (x, y, z) => Math.abs(x) > 0.14 && Math.hypot(y - 0.493, z + 0.095) < 0.062;
      const oreja = (x, y, z) => y > 0.6;
      const asiento = (x, y, z) => z > -0.3 && z < -0.1 && y > 0.15 && y < 0.36 && Math.abs(x) < 0.21;
      const casco = (x, y, z) => y >= 0.378;
      const volante = (x, y, z) => z > 0.08 && z < 0.33 && y > 0.12 && y < 0.34 && Math.abs(x) < 0.12;
      // islas oscuras chicas (puntos, rayas sueltas) fuera de la goma, el asiento, el volante y el visor: pasan a pintura
      { const vis = new Uint8Array(TW * TH); const q = new Int32Array(TW * TH); let islas = 0;
        for (let o0 = 0; o0 < TW * TH; o0++) { if (vis[o0] || !tiene[o0] || cl[o0] !== 0) continue; let n = 0, h = 0; q[n++] = o0; vis[o0] = 1;
          while (h < n) { const o = q[h++]; const xx = o % TW, yy = (o - xx) / TW;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = xx + dx, Y = yy + dy; if (X < 0 || Y < 0 || X >= TW || Y >= TH) continue; const r = Y * TW + X; if (!vis[r] && tiene[r] && cl[r] === 0) { vis[r] = 1; q[n++] = r; } } }
          if (n < 600) { let sx = 0, sy = 0, sz = 0; for (let i = 0; i < n; i++) { sx += pos[3 * q[i]]; sy += pos[3 * q[i] + 1]; sz += pos[3 * q[i] + 2]; } sx /= n; sy /= n; sz /= n;
            if (sy > 0.092 && !asiento(sx, sy, sz) && (!volante(sx, sy, sz) || n < 80) && !traje(sx, sy, sz) && !(casco(sx, sy, sz) && sz > -0.04)) { for (let i = 0; i < n; i++) cl[q[i]] = 1; islas++; } } }
        console.log('[limpia] islas oscuras: ' + islas); }
      // el blanco del traje: la mediana de lo claro dentro del traje
      const bl = []; for (let o = 0; o < TW * TH; o += 3) if (tiene[o] && cl[o] === 2 && traje(pos[3 * o], pos[3 * o + 1], pos[3 * o + 2])) bl.push(px[4 * o] + px[4 * o + 1] + px[4 * o + 2]);
      bl.sort((a, b) => a - b); const vb = Math.round((bl.length ? bl[bl.length >> 1] : 720) / 3); const BLANCO = [vb, vb, Math.min(255, vb + 3)];
      const ROJO = PINTURA.rojo; const GOMA = [30, 30, 34]; const OSCURO = [32, 32, 36];
      const cuenta = { pintura: 0, blanco: 0, oscuro: 0, goma: 0 };
      for (let o = 0; o < TW * TH; o++) { if (!tiene[o]) continue; const x = pos[3 * o], y = pos[3 * o + 1], z = pos[3 * o + 2]; let col = null; const k = cl[o];
        if (y < 0.092) { col = GOMA; cuenta.goma++; }
        else if (traje(x, y, z)) { col = k === 0 ? null : BLANCO; }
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
      for (let o = 0; o < TW * TH; o++) { const goma = tiene[o] && pos[3 * o + 1] < 0.092; const v = goma ? 150 : 80; rd.data[4 * o] = goma ? 70 : 255; rd.data[4 * o + 1] = v; rd.data[4 * o + 2] = 0; rd.data[4 * o + 3] = 255; }
      rx.putImageData(rd, 0, 0); const rt = mesh.material.map.clone(); if (T.Source) rt.source = new T.Source(rv); else rt.image = rv; rt.encoding = T.LinearEncoding; rt.needsUpdate = true; mesh.userData.rugosidad = rt; // en rojo, el barniz (la goma sin barniz)
      const t = mesh.material.map.clone(); if (T.Source) t.source = new T.Source(cv); else t.image = cv; t.needsUpdate = true;
      console.log('[limpia] ' + JSON.stringify(cuenta) + ' blanco ' + vb);
      return t;
    }
    const gl = await new Promise((ok, ko) => new T.GLTFLoader().load('http://x/' + glb, ok, null, ko));
    const sc = gl.scene; sc.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(sc); const mn = box.min, mx = box.max;
    const mallas = []; sc.traverse((o) => { if (o.isMesh) mallas.push([o, o.material]); });
    for (const m of mallas) if (m[1].map) { m[1] = m[1].clone(); m[1].map = limpiaTextura(m[0]); }
    const out = [];
    for (const [vista, cn] of lista) {
      // el barniz del juego (barniz() de gp-auto3d.js): la rugosidad de la textura y una capa de barniz encima
      for (const [o, mt] of mallas) o.material = new T.MeshPhysicalMaterial({ map: mt.map ? tinte(mt.map, cn) : null, color: mt.color ? mt.color.clone() : 0xffffff, roughnessMap: o.userData.rugosidad || null, clearcoatMap: o.userData.rugosidad || null, roughness: o.userData.rugosidad ? 1 : 0.3, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.16, envMapIntensity: 0.9 });
      let W, H, cam;
      if (vista === 'frente') { W = mx.x - mn.x; H = mx.y - mn.y; cam = new T.OrthographicCamera(mn.x, mx.x, mx.y, mn.y, 0.01, 100); cam.position.set(0, 0, mx.z + 10); cam.lookAt(0, 0, -100); }
      else if (vista === 'arriba') { W = mx.z - mn.z; H = mx.x - mn.x; cam = new T.OrthographicCamera(mn.z, mx.z, mx.x, mn.x, 0.01, 100); cam.position.set(0, mx.y + 10, 0); cam.up.set(1, 0, 0); cam.lookAt(0, -100, 0); }
      // de lado: cámara en -x mirando +x; la derecha de la pantalla es +z (la nariz)
      else { W = mx.z - mn.z; H = mx.y - mn.y; cam = new T.OrthographicCamera(mn.z, mx.z, mx.y, mn.y, 0.01, 100); cam.position.set(mn.x - 10, 0, 0); cam.up.set(0, 1, 0); cam.lookAt(100, 0, 0); }
      cam.updateProjectionMatrix();
      const pw = Math.round(W * PPU), ph = Math.round(H * PPU);
      const r = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
      r.setPixelRatio(1); r.setSize(pw, ph); r.setClearColor(0x000000, 0); r.outputEncoding = T.sRGBEncoding;
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.physicallyCorrectLights = true;
      const s = new T.Scene(); s.add(sc);
      s.add(new T.HemisphereLight(0xffffff, 0x3a3440, 1.6));
      const d1 = new T.DirectionalLight(0xffffff, 2.6); d1.position.set(vista === 'frente' ? 0.6 : -1, vista === 'arriba' ? 2.2 : 1.4, vista === 'frente' ? 1.2 : 0.7); s.add(d1);
      const d2 = new T.DirectionalLight(0xfff2ea, 1.0); d2.position.set(vista === 'frente' ? -1 : -0.4, 0.3, vista === 'frente' ? 0.4 : -1); s.add(d2);
      const d3 = new T.DirectionalLight(0xffffff, 0.8); d3.position.set(0, 1, 0); s.add(d3);
      // reflejos: un entorno de estudio simple
      const pm = new T.PMREMGenerator(r); const es = new T.Scene(); es.background = new T.Color(0x8a8a96);
      const lz = new T.Mesh(new T.PlaneGeometry(4, 1), new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })); lz.position.set(0, 3, 0); lz.rotation.x = Math.PI / 2; es.add(lz);
      s.environment = pm.fromScene(es, 0.04).texture;
      r.render(s, cam); out.push({ vista, cn, W, H, url: r.domElement.toDataURL('image/png') }); r.dispose();
    }
    return { out, min: [mn.x, mn.y, mn.z], max: [mx.x, mx.y, mx.z] };
  }, { glb, PPU, lista });
  for (const o of res.out) { fs.writeFileSync(`${outPre}-${o.vista}-${o.cn}.png`, Buffer.from(o.url.split(',')[1], 'base64')); delete o.url; }
  console.log(JSON.stringify(res)); await b.close();
})();
