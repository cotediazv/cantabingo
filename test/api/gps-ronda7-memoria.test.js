// /gps ronda 7 (memoria, texturas y descarga; Code 0, 22 dic): revisa el código y los GLB, sin navegador.
//  1) dispose() de gp3d.js suelta las copias de los autos, el entorno PMREM, el mapa de sombra de povKey y el contexto WebGL;
//  2) en los 10 GLB de public/img/gp/pov/, el brillo (emisivo) y el metálico/rugosidad a 1k o menos; el color, 2k en el
//     propio y 1k en el rival; siguen con meshopt y WebP;
//  3) sin la rama vieja de la cabina (AUTO.crear({ pov: true })) y sin el comentario que se tragaba main, mirror, left y right.
// (La descarga, los rivales después del propio: gps-ronda6.test.js y gps-pov-red.test.js.)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const lee = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('/gps ronda 7: dispose() suelta los autos, el entorno, la sombra y el contexto WebGL', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  const i = g3.indexOf('dispose: function () {'); assert.ok(i > 0);
  const d = g3.slice(i, g3.indexOf('punto: function', i));
  assert.match(d, /keep\.forEach/);
  assert.match(d, /\[me\]\.concat\(rivals\)\.forEach/, 'las copias de los autos (povAuto y las de siempre)');
  assert.match(d, /if \(mt\[t\] && mt\[t\]\.isTexture\) suelta\(mt\[t\]\)/, 'con sus texturas');
  assert.match(d, /if \(scene\.environment\) \{ suelta\(scene\.environment\); scene\.environment = null; \}/, 'el entorno PMREM');
  assert.match(d, /povKey\.shadow\.map\.dispose\(\)/, 'el mapa de sombra de povKey');
  assert.ok(d.indexOf('R.dispose()') < d.indexOf('R.forceContextLoss()'), 'y al final, el contexto');
  assert.match(d, /cv\.addEventListener\('webglcontextlost', function \(e\) \{ e\.stopImmediatePropagation\(\); \}, true\)/, 'no es «sin WebGL»');
});

test('/gps ronda 7: sin la cabina vieja ni comentarios que se traguen código', () => {
  const g3 = lee('public/gpsim/gp3d.js');
  assert.doesNotMatch(g3, /AUTO\.crear\(T, col, \{ pov: true \}\)/);
  assert.doesNotMatch(g3, /manos del conejo en el volante/);
  const l = g3.split('\n').find((x) => x.includes('main: [0, 0, GW, GH]'));
  assert.ok(l, 'main está'); const c = l.indexOf('//');
  assert.ok(c < 0 || c > l.indexOf('trackM: TRACK_M'), 'main, mirror, left, right y trackM fuera de un comentario //');
});

// el ancho y el alto de una imagen WebP (VP8, VP8L o VP8X)
const webpTam = (b) => {
  const k = b.toString('ascii', 12, 16);
  if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (k === 'VP8L') { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
  if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  throw new Error(`WebP desconocido: ${k}`);
};

test('/gps ronda 7: las texturas de los GLB a bordo (emisivo y metálico/rugosidad a 1k; el color igual)', () => {
  const dir = path.join(ROOT, 'public/img/gp/pov');
  const glbs = fs.readdirSync(dir).filter((f) => f.endsWith('.glb')); assert.equal(glbs.length, 10);
  glbs.forEach((f) => {
    const b = fs.readFileSync(path.join(dir, f)); const jl = b.readUInt32LE(12); const j = JSON.parse(b.toString('utf8', 20, 20 + jl));
    const bin = 20 + jl + 8; // el trozo binario, después del JSON
    assert.ok(j.extensionsUsed.includes('EXT_meshopt_compression') && j.extensionsUsed.includes('EXT_texture_webp'), `${f}: meshopt y WebP`);
    const tam = (ti) => { const img = j.images[j.textures[ti].extensions.EXT_texture_webp.source]; const v = j.bufferViews[img.bufferView]; assert.equal(img.mimeType, 'image/webp'); return webpTam(b.subarray(bin + (v.byteOffset || 0), bin + (v.byteOffset || 0) + v.byteLength)); };
    const propio = /-propio\.glb$/.test(f);
    j.materials.forEach((m) => {
      const pb = m.pbrMetallicRoughness || {};
      if (pb.baseColorTexture) assert.deepEqual(tam(pb.baseColorTexture.index), propio ? [2048, 2048] : [1024, 1024], `${f}: el color`);
      if (pb.metallicRoughnessTexture) tam(pb.metallicRoughnessTexture.index).forEach((n) => assert.ok(n <= 1024, `${f}: metálico/rugosidad ${n}`));
      if (m.emissiveTexture) tam(m.emissiveTexture.index).forEach((n) => assert.ok(n <= 1024, `${f}: emisivo ${n}`));
    });
  });
});
