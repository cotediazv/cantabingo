// ARMA EL SIMULADOR DE UN EVENTO (Luces de Eventos KRB, Code 4). Una sola fuente:
//  - el programa del evento es su programa.js (EVENTO, PREVIA, BLOQUES, PISTAS);
//  - la forma de armar cada escena (colores, lineasDe, programaTxt) se copia tal cual de ../panel/panel.html;
//  - el motor es motor.js (copia linea por linea del de ../motor/krb_eventos.ps1) y los equipos salen del luces.json del evento.
// Uso: node simulador/armar.js [carpeta del evento]   -> escribe <carpeta del evento>/simulador/index.html
//      (sin carpeta: el evento mas reciente de ../eventos). Despues de cambiar el programa, luces.json, el panel o el motor, volver a armar.
const fs = require('fs'), path = require('path');
const BASE = path.join(__dirname, '..');
function eventoPorDefecto(){
  const d = path.join(BASE, 'eventos');
  const l = fs.readdirSync(d).filter(x => fs.existsSync(path.join(d, x, 'luces.json'))).sort();
  if (!l.length) throw new Error('no hay eventos en ' + d);
  return path.join(d, l[l.length - 1]);
}
const carpeta = ev => path.resolve(ev || eventoPorDefecto());
// El programa del evento + el codigo del panel que arma las escenas, envueltos para usarlos fuera del panel
function programa(ev){
  const html = fs.readFileSync(path.join(BASE, 'panel', 'panel.html'), 'utf8');
  const ini = html.indexOf('const PASO_MIN'), fin = html.indexOf('/* ---------- poner un momento');
  const pi = html.indexOf('function programaTxt(){'), pf = html.indexOf('\n}', pi);
  if (ini < 0 || fin < ini || pi < 0 || pf < 0) throw new Error('no se encontro el armado de escenas en panel.html');
  const prog = fs.readFileSync(path.join(carpeta(ev), 'programa.js'), 'utf8').replace(/^﻿/, '');
  return 'const SHOW = (function(){\n"use strict";\nconst $ = id => (typeof document !== "undefined" ? document.getElementById(id) : null);\n' +
    prog + '\n' + html.slice(ini, fin) + '\n' + html.slice(pi, pf + 2) + '\n' +
    'return { EVENTO, ORDEN, PISTAS, BASE: typeof BASE !== "undefined" ? BASE : null, COL, lineasDe, conParte, cuesDe, cuentaDe, programaTxt, porN, PARTES: typeof PARTES !== "undefined" ? PARTES : {}, GRILLA: typeof GRILLA !== "undefined" ? GRILLA : {}, MARCAS_CARGADAS: typeof MARCAS_CARGADAS !== "undefined" ? MARCAS_CARGADAS : {}, nCan, ponerConf(c){ conf = c; G = {}; c.grupos.forEach(g => G[g.id] = g); } };\n})();\n';
}
function conf(ev){ return fs.readFileSync(path.join(carpeta(ev), 'luces.json'), 'utf8').replace(/^﻿/, ''); }
function armar(ev){
  const t = fs.readFileSync(path.join(__dirname, 'plantilla.html'), 'utf8');
  const motor = fs.readFileSync(path.join(__dirname, 'motor.js'), 'utf8');
  return t.replace('/*MOTOR*/', () => motor).replace('/*PROGRAMA*/', () => programa(ev)).replace('/*CONF*/', () => JSON.stringify(JSON.parse(conf(ev))));
}
const salida = ev => path.join(carpeta(ev), 'simulador', 'index.html');
module.exports = { programa, conf, armar, salida, carpeta, eventoPorDefecto };
if (require.main === module){ const ev = process.argv[2]; const f = salida(ev); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, armar(ev)); console.log('armado: ' + path.relative(process.cwd(), f)); }
