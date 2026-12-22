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
(async () => {
const [,, inp, out, cut] = process.argv;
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
await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 38000 / tris0, error: +(process.env.ERR || 0.003) }));
// normalizar: de frente a +Z, 1 de largo (z), centrado en x y z, la goma abajo en y = 0
const P = prim.getAttribute('POSITION').getArray(); const mn = [9, 9, 9], mx = [-9, -9, -9];
for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
const s = 1 / (mx[2] - mn[2]); const c = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) P[i + k] = (P[i + k] - c[k]) * s;
prim.getAttribute('POSITION').setArray(P);
console.log('ancho', ((mx[0] - mn[0]) * s).toFixed(3), 'alto', ((mx[1] - mn[1]) * s).toFixed(3));
const mat = d.getRoot().listMaterials()[0]; const mrT = mat.getMetallicRoughnessTexture();
for (const t of d.getRoot().listTextures()) { const z = t === mrT ? 512 : 1024; const im = await sharp(t.getImage()).resize(z, z).webp({ quality: +(process.env.Q || 85) }).toBuffer(); t.setImage(im); }
await d.transform(prune(), dedup(), quantize());
await io.write(out, d);
console.log('tris', prim.getIndices().getCount() / 3);
})();
