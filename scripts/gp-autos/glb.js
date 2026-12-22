// Arma la versión liviana de un auto del Grand Prix desde la matriz aprobada (docs/entregas/gp-matriz/auto-N-color.glb, ~290 mil
// triángulos y texturas de 4096) → public/img/gp/auto-<color>.glb: ~40 a 70 mil triángulos (meshoptimizer, sin romper las costuras de
// la textura), textura de color de 1024 y la de metal/rugosidad de 512 en webp, cuantizada (KHR_mesh_quantization: el GLTFLoader la lee
// sin decodificador) y normalizada: mirando hacia +Z, 1 de largo, centrada y con la goma abajo en y = 0. Luego medir.js.
// Herramientas (no van en package.json): npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
// en una carpeta aparte y NODE_PATH a su node_modules. Uso: node scripts/gp-autos/glb.js entrada.glb salida.glb [cortar]
// (cortar: la pieza rara bajo la cola del verde). Ver docs/gran-premio.md.
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { weld, simplify, quantize, prune, dedup } = require('@gltf-transform/functions');
const { MeshoptSimplifier } = require('meshoptimizer');
const sharp = require('sharp');
const fs = require('fs'); const os = require('os'); const path = require('path'); const { execFileSync } = require('child_process');
(async () => {
const [,, inp, out, cut] = process.argv;
// el matiz de la pintura del equipo (grados) para limpiar la textura; sin él, la textura va tal cual
const matiz = process.env.MATIZ != null ? +process.env.MATIZ : null;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const d = await io.read(inp);
await d.transform(weld());
const prim = d.getRoot().listMeshes()[0].listPrimitives()[0];
if (cut) { // la pieza rara bajo la cola del verde (un enganche con dos rueditas)
  const P = prim.getAttribute('POSITION').getArray(); const I = prim.getIndices().getArray(); const keep = [];
  for (let t = 0; t < I.length; t += 3) {
    let cx = 0, cy = 0, cz = 0; for (const v of [I[t], I[t + 1], I[t + 2]]) { cx += P[3 * v] / 3; cy += P[3 * v + 1] / 3; cz += P[3 * v + 2] / 3; }
    if (cz < -0.412 && Math.abs(cx) < 0.13 && cy < -0.34) continue;
    keep.push(I[t], I[t + 1], I[t + 2]);
  }
  console.log('cortados', (I.length - keep.length) / 3);
  prim.getIndices().setArray(new Uint32Array(keep));
}
await MeshoptSimplifier.ready;
const tris0 = prim.getIndices().getCount() / 3;
await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: +(process.env.TRIS || 38000) / tris0, error: +(process.env.ERR || 0.003) }));
// normales torcidas: algunos pedacitos diminutos traen la normal al revés y se ven como puntos negros (el capó del amarillo);
// donde la normal del vértice no se parece a la de sus triángulos, se usa la de sus triángulos
{ const Pn = prim.getAttribute('POSITION').getArray(); const Na = prim.getAttribute('NORMAL'); const Nn = Na.getArray(); const In = prim.getIndices().getArray();
  const acc = new Float64Array(Pn.length);
  for (let t = 0; t < In.length; t += 3) {
    const a = In[t] * 3, b = In[t + 1] * 3, c = In[t + 2] * 3;
    const e1 = [Pn[b] - Pn[a], Pn[b + 1] - Pn[a + 1], Pn[b + 2] - Pn[a + 2]], e2 = [Pn[c] - Pn[a], Pn[c + 1] - Pn[a + 1], Pn[c + 2] - Pn[a + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) acc[v + k] += n[k];
  }
  let malas = 0;
  for (let v = 0; v < Nn.length; v += 3) {
    const L = Math.hypot(acc[v], acc[v + 1], acc[v + 2]); if (!L) continue;
    const dot = (acc[v] * Nn[v] + acc[v + 1] * Nn[v + 1] + acc[v + 2] * Nn[v + 2]) / L;
    if (dot < 0.3) { for (let k = 0; k < 3; k++) Nn[v + k] = acc[v + k] / L; malas++; }
  }
  // normales suavizadas (Code 0, 22 dic: con el barniz, los bultitos que deja la simplificación se veían como manchas en el
  // capó y los costados): cada normal se promedia con las de sus vecinos que miran casi igual (los cantos vivos quedan).
  // SUAVE = cuántas vueltas (0 = nada)
  const vueltas = +(process.env.SUAVE || 12); /* (ronda 5: 12 vueltas; la carrocería se veía facetada) */ const kp = (v) => Math.round(Pn[v] * 4000) + ',' + Math.round(Pn[v + 1] * 4000) + ',' + Math.round(Pn[v + 2] * 4000);
  const grupo = new Map(); const gid = new Int32Array(Nn.length / 3);
  for (let v = 0; v < Nn.length; v += 3) { const k = kp(v); if (!grupo.has(k)) grupo.set(k, grupo.size); gid[v / 3] = grupo.get(k); }
  const vec = Array.from({ length: grupo.size }, () => new Set());
  for (let t = 0; t < In.length; t += 3) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== j) vec[gid[In[t + i]]].add(In[t + j]);
  const miembros = Array.from({ length: grupo.size }, () => []); for (let v = 0; v < gid.length; v++) miembros[gid[v]].push(v);
  for (let r = 0; r < vueltas; r++) {
    const N2 = Float32Array.from(Nn);
    for (let v = 0; v < gid.length; v++) {
      const a = [Nn[3 * v], Nn[3 * v + 1], Nn[3 * v + 2]]; const s2 = a.slice();
      for (const w of vec[gid[v]]) { const d = a[0] * Nn[3 * w] + a[1] * Nn[3 * w + 1] + a[2] * Nn[3 * w + 2]; if (d > 0.8) for (let k = 0; k < 3; k++) s2[k] += Nn[3 * w + k]; }
      for (const w of miembros[gid[v]]) { if (w === v) continue; const d = a[0] * Nn[3 * w] + a[1] * Nn[3 * w + 1] + a[2] * Nn[3 * w + 2]; if (d > 0.8) for (let k = 0; k < 3; k++) s2[k] += Nn[3 * w + k]; }
      const L = Math.hypot(s2[0], s2[1], s2[2]) || 1; for (let k = 0; k < 3; k++) N2[3 * v + k] = s2[k] / L;
    }
    Nn.set(N2);
  }
  Na.setArray(Nn); console.log('normales arregladas', malas, 'suavizadas', vueltas); }
// normalizar: de frente a +Z, 1 de largo (z), centrado en x y z, la goma abajo en y = 0
const P = prim.getAttribute('POSITION').getArray(); const mn = [9, 9, 9], mx = [-9, -9, -9];
for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
const s = 1 / (mx[2] - mn[2]); const c = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) P[i + k] = (P[i + k] - c[k]) * s;
prim.getAttribute('POSITION').setArray(P);
console.log('ancho', ((mx[0] - mn[0]) * s).toFixed(3), 'alto', ((mx[1] - mn[1]) * s).toFixed(3));
const mat = d.getRoot().listMaterials()[0]; const mrT = mat.getMetallicRoughnessTexture();
const colT = mat.getBaseColorTexture();
let mrNueva = null;
for (const t of d.getRoot().listTextures().sort((a, b) => (a === colT ? -1 : b === colT ? 1 : 0))) {
  const z = t === mrT ? +(process.env.MR || 512) : 1024; let src = t.getImage();
  if (t === colT && matiz != null) { // la textura de color limpia: sin el negro de entre los pedazos en los bordes ni manchas (limpia.py)
    const tmp = path.join(os.tmpdir(), 'gp-limpia-' + process.pid); fs.mkdirSync(tmp, { recursive: true });
    await sharp(src).png().toFile(path.join(tmp, 'a.png'));
    const A = prim.getAttribute('TEXCOORD_0'); const uv = []; const el = []; for (let i = 0; i < A.getCount(); i++) { A.getElement(i, el); uv.push(+el[0].toFixed(5), +el[1].toFixed(5)); }
    const Ix = prim.getIndices().getArray(); const Q = prim.getAttribute('POSITION').getArray(); const f = []; const pe = [];
    const vy0 = process.env.VISOR_Y0 ? +process.env.VISOR_Y0 : null;
    for (let t = 0; t < Ix.length; t += 3) { // el capó por arriba (delante del volante): ahí toda mancha se pinta
      const v = [0, 1, 2].map((k) => [Q[3 * Ix[t + k]], Q[3 * Ix[t + k] + 1], Q[3 * Ix[t + k] + 2]]);
      const c = [0, 1, 2].map((k) => (v[0][k] + v[1][k] + v[2][k]) / 3);
      const e1 = [0, 1, 2].map((k) => v[1][k] - v[0][k]); const e2 = [0, 1, 2].map((k) => v[2][k] - v[0][k]);
      const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      if (c[2] > 0.24 && Math.abs(c[0]) < 0.27 && c[1] < 0.3 && c[1] > 0.15 && ny > 0.25 * Math.hypot(nx, ny, nz)) f.push([t / 3, Math.hypot(nx, ny, nz) / 2]);
      // el pecho del conejo, bajo el visor (VISOR_Y0: su borde de abajo, medido con medir.js): ahí quedaban restos del logo borroso
      if (vy0 != null && Math.abs(c[0]) < 0.115 && c[1] > vy0 - 0.2 && c[1] < vy0 - 0.015 && c[2] < 0.09 && nz > 0.2 * Math.hypot(nx, ny, nz)) pe.push(t / 3);
    }
    fs.writeFileSync(path.join(tmp, 'm.json'), JSON.stringify({ uv, i: Array.from(Ix), f, pe, q: Array.from(Q, (x) => +x.toFixed(5)) }));
    execFileSync('python3', [path.join(__dirname, 'limpia.py'), path.join(tmp, 'a.png'), path.join(tmp, 'm.json'), path.join(tmp, 'b.png'), String(matiz), String(z)], { stdio: 'inherit' });
    src = fs.readFileSync(path.join(tmp, 'b.png')); mrNueva = fs.readFileSync(path.join(tmp, 'b-mr.png')); if (process.env.GUARDA) fs.cpSync(tmp, process.env.GUARDA, { recursive: true }); fs.rmSync(tmp, { recursive: true });
  }
  if (t === mrT && mrNueva) src = mrNueva;
  const im = await sharp(src).resize(z, z).webp({ quality: +(t === mrT ? process.env.QMR || process.env.Q || 85 : process.env.Q || 85) }).toBuffer(); t.setImage(im);
}
// ALARGA = trompa,cola,ancho: alarga la trompa y la cola y ensancha la carrocería sin tocar al conejo. Desde el 22 dic va
// apagado ('0,0,1'): Cote decidió que el auto no se deforma; el auto y el conejo se agrandan juntos, en proporción, hasta que el
// ancho calza con el carril (la escala la pone el plano maestro, GP_PLANO.auto.escalaGLB, en gp3d.js). Antes: '0.1,0.08,1.36'
const [EF, ER, SX] = (process.env.ALARGA || '0,0,1').split(',').map(Number);
const ZF = 0.24, ZB = -0.26, XA = 0.2;
const P2 = prim.getAttribute('POSITION').getArray();
for (let i = 0; i < P2.length; i += 3) {
  const x = P2[i], y = P2[i + 1], z = P2[i + 2];
  const wz = Math.max(0, Math.min(1, (0.42 - y) / 0.04)); // el casco y las orejas no se mueven
  let z2 = z; if (z > ZF) z2 = ZF + (z - ZF) * (1 + EF / (0.5 - ZF)); else if (z < ZB) z2 = ZB + (z - ZB) * (1 + ER / (0.5 + ZB));
  P2[i + 2] = z + (z2 - z) * wz;
  const wx = Math.max(0, Math.min(1, (0.3 - y) / 0.08)); // abajo, la carrocería y la goma; arriba (el conejo), nada
  if (Math.abs(x) > XA) P2[i] = x + (Math.sign(x) * (XA + (Math.abs(x) - XA) * SX) - x) * wx;
}
prim.getAttribute('POSITION').setArray(P2);
{ const mn2 = [9, 9, 9], mx2 = [-9, -9, -9]; for (let i = 0; i < P2.length; i += 3) for (let k = 0; k < 3; k++) { mn2[k] = Math.min(mn2[k], P2[i + k]); mx2[k] = Math.max(mx2[k], P2[i + k]); }
  console.log('alargado: largo', (mx2[2] - mn2[2]).toFixed(3), 'de', mn2[2].toFixed(3), 'a', mx2[2].toFixed(3), 'ancho', (mx2[0] - mn2[0]).toFixed(3)); }
await d.transform(prune(), dedup(), quantize({ quantizeNormal: 8 })); // normales en 1 byte (ya vienen suavizadas): ~4 bytes menos por vértice
await io.write(out, d);
console.log('tris', prim.getIndices().getCount() / 3);
})();
