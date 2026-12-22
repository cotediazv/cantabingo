// Dibuja los autos del Grand Prix desde el modelo 3D aprobado (public/gp-auto3d.js) para la tele, el GC y el celular (punto 31
// de Cote, 21 dic). Uso (con Playwright y Chromium): node scripts/gp-autos/gen.js /tmp/autos  y luego
// python3 scripts/gp-autos/fin.py /tmp/autos  (recorta, achica y deja los PNG en public/img/). Ver docs/gran-premio.md.
// Solo algunos colores o vistas: node gen.js /tmp/autos rojo,verde hoja
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2];
const only = process.argv[3] && process.argv[3] !== 'todos' ? process.argv[3].split(',') : null;
const vistas = process.argv[4] ? process.argv[4].split(',') : ['hoja', 'frente', 'lado', 'heroe'];
const COL = { rojo: '#ff0a12', celeste: '#00a6ff', verde: '#00d23c', amarillo: '#ffc400', morado: '#8a1fff' }; // los de GPAuto3D.COLORES (al máximo de saturación)
const save = (f, u) => fs.writeFileSync(path.join(OUT, f), Buffer.from(u.split(',')[1], 'base64'));
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1300 } });
  p.on('console', (m) => console.log('C', m.text())); p.on('pageerror', (e) => console.log('E', e.message));
  await p.goto('file://' + __dirname + '/g.html');
  await p.waitForFunction('window.listo', null, { timeout: 30000 }); // el rojo hecho en 3D (GLB) cargado
  for (const [n, c] of Object.entries(COL)) {
    if (only && !only.includes(n)) continue;
    // la hoja de la pista en HD (Cote, 21 dic: «tiene que verse como el conejo real compitiendo… en alta definición»): cuadros
    // de 320 px (43 px por unidad: el auto mide de punta a cola lo mismo en pantalla que el de antes en la hoja de 160 a 20 px por unidad), dibujados al cuádruple y
    // achicados; cámara a 50°, el auto con sus proporciones y el conejo 1,25 veces más grande para que se reconozca desde arriba
    if (vistas.includes('hoja')) save(`gp-auto-${n}-hoja.png`, await p.evaluate(([c]) => window.hoja(c, 320, 43, 50, 0, 0, 1.25, 0.12), [c]));
    if (vistas.includes('frente')) save(`gp-auto-${n}-frente.png`, await p.evaluate(([c]) => window.vista(c, 1040, 840, 0, 13, 24), [c]));
    if (vistas.includes('lado')) save(`gp-auto-${n}-lado.png`, await p.evaluate(([c]) => window.vista(c, 1120, 720, -62, 16, 24), [c]));
    if (vistas.includes('heroe')) save(`gp-auto-${n}-heroe.png`, await p.evaluate(([c]) => window.vista(c, 1600, 1260, 28, 15, 24), [c]));
    console.log('ok', n);
  }
  await b.close();
})();
