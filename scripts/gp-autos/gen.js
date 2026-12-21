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
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1300 } });
  p.on('console', (m) => console.log('C', m.text())); p.on('pageerror', (e) => console.log('E', e.message));
  await p.goto('file://' + __dirname + '/g.html');
  for (const [n, c] of Object.entries(COL)) {
    if (only && !only.includes(n)) continue;
    // la hoja de la pista en HD (Cote, 21 dic: «tiene que verse como el conejo real compitiendo… en alta definición»): se dibuja
    // al doble (cuadros de 640, 80 px por unidad) y fin.py la baja a cuadros de 320; cámara de estadio a 42°, el auto angostado
    // un 20 % y el conejo 1,7 veces más grande, con las orejas casi paradas, para que se reconozca desde la tribuna
    if (vistas.includes('hoja')) save(`gp-auto-${n}-hoja.png`, await p.evaluate(([c]) => window.hoja(c, 640, 80, 42, 12, 0.8, 1.7, 0.2), [c]));
    if (vistas.includes('frente')) save(`gp-auto-${n}-frente.png`, await p.evaluate(([c]) => window.vista(c, 1040, 840, 0, 13, 24, 0, 0), [c]));
    if (vistas.includes('lado')) save(`gp-auto-${n}-lado.png`, await p.evaluate(([c]) => window.vista(c, 1120, 720, -62, 16, 24, 0, 0), [c]));
    if (vistas.includes('heroe')) save(`gp-auto-${n}-heroe.png`, await p.evaluate(([c]) => window.vista(c, 1600, 1260, 28, 15, 24, 0, 0), [c]));
    console.log('ok', n);
  }
  await b.close();
})();
