// Mide la cara, la placa del pecho y el número del capó de cada auto (medir.html, en Chromium) y lo guarda en el GLB (extras de la escena, que
// GPAuto3D lee en scene.userData.gp). Uso, después de glb.js: node scripts/gp-autos/medir.js [rojo,celeste,...]
// Necesita playwright y @gltf-transform (ver glb.js). Los ajustes a mano de cada modelo, mirando las capturas (22 dic):
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const path = require('path');
const { chromium } = require('playwright');
(async () => {
const DIR = __dirname;
const AJUSTE = {
  rojo: { cz: 0.388 }, // el número del capó un poco más adelante: sin tocar el borde de la toma de aire
  celeste: { pdy: 0.03, dy: 0.4 }, // la placa más arriba (de frente la tapan el volante y las manos)
  verde: { px: -0.022, w: 0.95, cz: 0.4 }, // el pecho corrido y el visor más angosto: la placa del tamaño de los demás; el número del capó, delante de la toma de aire
  amarillo: { visor: { x0: -0.15, x1: 0.15, y0: 0.468, y1: 0.655 }, pdy: 0.014, dy: 0.6 }, // el visor alto
};
const nombres = (process.argv[2] || 'rojo').split(',');
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
const p = await b.newPage(); await p.goto('file://' + DIR + '/medir.html');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const n of nombres) {
  const f = path.join(DIR, '../../public/img/gp/auto-' + n + '.glb');
  const a = await p.evaluate(([u, o]) => window.analiza(u, o), ['../../public/img/gp/auto-' + n + '.glb', AJUSTE[n] || {}]);
  const d = await io.read(f);
  d.getRoot().listScenes()[0].setExtras({ gp: { focos: a.focos, cola: a.cola, visor: a.visor, pecho: a.pecho, capo: a.capo, ancho: a.ancho, alto: a.alto, z0: a.z0, z1: a.z1 } });
  await io.write(f, d); console.log(n, 'visor', a.visor.x0, a.visor.x1, a.visor.y0, a.visor.y1, 'capó', a.capo.p[660], a.capo.p[662], 'blancos', a.blancos);
}
await b.close();
})();
