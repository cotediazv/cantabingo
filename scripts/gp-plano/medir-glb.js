// Mide un auto GLB de la matriz aprobada (docs/entregas/gp-matriz/auto-N-color.glb, rama code0/gp-matriz) y lo «vectoriza»:
// la caja (largo, ancho, alto en las unidades del modelo) y el contorno de su silueta de lado, de frente y desde arriba.
// Uso: node scripts/gp-plano/medir-glb.js auto-1-rojo.glb > scripts/gp-plano/auto-medidas.json
// El GLB (12 MB) no va en esta rama; lo que se usa es el JSON que deja este script. Lo lee generar.js.
'use strict';
const fs = require('fs');

function leerGLB(file) {
  const buf = fs.readFileSync(file);
  const jl = buf.readUInt32LE(12); const J = JSON.parse(buf.slice(20, 20 + jl).toString()); const bin = buf.slice(20 + jl + 8);
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
  const trs = (n) => {
    if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0]; const [x, y, z, w] = n.rotation || [0, 0, 0, 1]; const s = n.scale || [1, 1, 1];
    const R = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1];
    for (let i = 0; i < 3; i++) { R[i] *= s[0]; R[4 + i] *= s[1]; R[8 + i] *= s[2]; } R[12] = t[0]; R[13] = t[1]; R[14] = t[2]; return R;
  };
  const P = []; const tris = [];
  const visit = (ni, M) => {
    const n = J.nodes[ni]; const W = mul(M, trs(n));
    if (n.mesh != null) {
      for (const p of J.meshes[n.mesh].primitives) {
        const acc = J.accessors[p.attributes.POSITION]; const bv = J.bufferViews[acc.bufferView]; const st = bv.byteStride || 12; const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
        const base = P.length;
        for (let i = 0; i < acc.count; i++) {
          const x = bin.readFloatLE(off + i * st); const y = bin.readFloatLE(off + i * st + 4); const z = bin.readFloatLE(off + i * st + 8);
          P.push([W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14]]);
        }
        if (p.indices != null) {
          const ia = J.accessors[p.indices]; const ib = J.bufferViews[ia.bufferView]; const io = (ib.byteOffset || 0) + (ia.byteOffset || 0);
          const rd = ia.componentType === 5125 ? (i) => bin.readUInt32LE(io + i * 4) : ia.componentType === 5123 ? (i) => bin.readUInt16LE(io + i * 2) : (i) => bin.readUInt8(io + i);
          for (let i = 0; i < ia.count; i++) tris.push(base + rd(i));
        }
      }
    }
    (n.children || []).forEach((c) => visit(c, W));
  };
  (J.scenes[J.scene || 0].nodes).forEach((n) => visit(n, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  return { P, tris, generator: J.asset && J.asset.generator };
}

// la silueta proyectada (u, v) como contorno: se pintan los triángulos en una grilla, se rellenan los huecos y se sigue el borde
function silueta(P, tris, fu, fv, res) {
  let u0 = Infinity; let u1 = -Infinity; let v0 = Infinity; let v1 = -Infinity;
  for (const p of P) { const u = fu(p); const v = fv(p); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const pad = 3; const nu = Math.ceil((u1 - u0) / res) + 2 * pad + 1; const nv = Math.ceil((v1 - v0) / res) + 2 * pad + 1;
  const G = new Uint8Array(nu * nv); const cu = (u) => (u - u0) / res + pad; const cv = (v) => (v - v0) / res + pad;
  const fill = (ax, ay, bx, by, cx, cy) => { // triángulo relleno en la grilla
    const minx = Math.max(0, Math.floor(Math.min(ax, bx, cx))); const maxx = Math.min(nu - 1, Math.ceil(Math.max(ax, bx, cx)));
    const miny = Math.max(0, Math.floor(Math.min(ay, by, cy))); const maxy = Math.min(nv - 1, Math.ceil(Math.max(ay, by, cy)));
    const d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5; const py = y + 0.5;
      if (Math.abs(d) < 1e-9) { G[y * nu + x] = 1; continue; }
      const w1 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / d; const w2 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / d; const w3 = 1 - w1 - w2;
      if (w1 >= -0.02 && w2 >= -0.02 && w3 >= -0.02) G[y * nu + x] = 1;
    }
  };
  if (tris.length) for (let i = 0; i < tris.length; i += 3) { const a = P[tris[i]]; const b = P[tris[i + 1]]; const c = P[tris[i + 2]]; fill(cu(fu(a)), cv(fv(a)), cu(fu(b)), cv(fv(b)), cu(fu(c)), cv(fv(c))); }
  else for (const p of P) G[Math.floor(cv(fv(p))) * nu + Math.floor(cu(fu(p)))] = 1;
  // el exterior (desde el borde) y todo lo demás es el auto: rellena los huecos
  const ext = new Uint8Array(nu * nv); const st = [0]; ext[0] = 1;
  while (st.length) { const k = st.pop(); const x = k % nu; const y = (k - x) / nu; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= nu || Y >= nv) return; const q = Y * nu + X; if (!ext[q] && !G[q]) { ext[q] = 1; st.push(q); } }); }
  const S = (x, y) => (x >= 0 && y >= 0 && x < nu && y < nv && !ext[y * nu + x] ? 1 : 0);
  // el borde, siguiendo los lados de las celdas (sentido horario en la grilla), desde la celda más abajo a la izquierda
  let sx = -1; let sy = -1; for (let y = 0; y < nv && sx < 0; y++) for (let x = 0; x < nu; x++) if (S(x, y)) { sx = x; sy = y; break; }
  const pts = []; let x = sx; let y = sy; let dir = 0; // dir: 0 derecha, 1 abajo(+v), 2 izquierda, 3 arriba; caminamos por las esquinas
  const DX = [1, 0, -1, 0]; const DY = [0, 1, 0, -1];
  // celdas a la izquierda/derecha del lado que se recorre: esquina (x, y), avanzando en dir, el lleno queda a la derecha
  const lleno = (cx, cy, d) => { // la celda a la derecha del paso desde la esquina (cx, cy) en dirección d
    if (d === 0) return S(cx, cy); if (d === 1) return S(cx - 1, cy); if (d === 2) return S(cx - 1, cy - 1); return S(cx, cy - 1);
  };
  const vacio = (cx, cy, d) => { if (d === 0) return !S(cx, cy - 1); if (d === 1) return !S(cx, cy); if (d === 2) return !S(cx - 1, cy); return !S(cx - 1, cy - 1); };
  let guard = 0;
  do {
    pts.push([x, y]);
    // prioriza girar a la izquierda, luego seguir, luego a la derecha
    const order = [(dir + 3) % 4, dir, (dir + 1) % 4, (dir + 2) % 4];
    let moved = false;
    for (const d of order) { if (lleno(x, y, d) && vacio(x, y, d)) { dir = d; x += DX[d]; y += DY[d]; moved = true; break; } }
    if (!moved) break;
  } while ((x !== sx || y !== sy) && ++guard < 200000);
  // Douglas-Peucker
  const dp = (a, eps) => {
    if (a.length < 3) return a; let mi = 0; let md = 0; const [x1, y1] = a[0]; const [x2, y2] = a[a.length - 1]; const L = Math.hypot(x2 - x1, y2 - y1) || 1;
    for (let i = 1; i < a.length - 1; i++) { const d = Math.abs((y2 - y1) * a[i][0] - (x2 - x1) * a[i][1] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; mi = i; } }
    if (md <= eps) return [a[0], a[a.length - 1]]; return dp(a.slice(0, mi + 1), eps).slice(0, -1).concat(dp(a.slice(mi), eps));
  };
  const half = Math.floor(pts.length / 2); const simp = dp(pts.slice(0, half + 1), 0.9).slice(0, -1).concat(dp(pts.slice(half).concat([pts[0]]), 0.9).slice(0, -1));
  const r4 = (n) => Math.round(n * 10000) / 10000;
  return simp.map(([gx, gy]) => [r4(u0 + (gx - pad) * res), r4(v0 + (gy - pad) * res)]);
}

const file = process.argv[2];
const { P, tris, generator } = leerGLB(file);
const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
for (const p of P) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
const r4 = (n) => Math.round(n * 10000) / 10000;
const res = 0.004;
// el modelo mira hacia +z y tiene y hacia arriba: de lado u = z (adelante), v = y; de frente u = x, v = y; desde arriba u = z, v = x
const out = {
  archivo: require('path').basename(file), generador: generator, vertices: P.length, triangulos: tris.length / 3,
  ejes: 'glTF: y arriba, el auto mira hacia +z (la nariz), x de lado',
  min: min.map(r4), max: max.map(r4), caja: { largo_z: r4(max[2] - min[2]), ancho_x: r4(max[0] - min[0]), alto_y: r4(max[1] - min[1]) },
  siluetas: {
    lado: silueta(P, tris, (p) => p[2], (p) => p[1], res), // [z, y]
    frente: silueta(P, tris, (p) => p[0], (p) => p[1], res), // [x, y]
    arriba: silueta(P, tris, (p) => p[2], (p) => p[0], res), // [z, x]
  },
};
process.stdout.write(JSON.stringify(out) + '\n');
