// ARMA EL SIMULADOR (Code 4, 6 dic). Una sola fuente: el programa de luces se copia tal cual de ../show.html (colores, escenas,
// lineasDe, PISTAS y programaTxt), el motor es motor.js (copia de krb_show.ps1) y los equipos salen de ../luces.json.
// Uso: node simulador/armar.js   -> escribe simulador/index.html (despues de cambiar show.html o luces.json, volver a armar)
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..');

// El codigo del programa de show.html, envuelto para usarlo fuera del panel
function programa(){
  const html = fs.readFileSync(path.join(DIR, 'show.html'), 'utf8');
  const ini = html.indexOf('const PASO_MIN'), fin = html.indexOf('/* ---------- poner un momento');
  const pi = html.indexOf('function programaTxt(){'), pf = html.indexOf('\n}', pi);
  if (ini < 0 || fin < ini || pi < 0 || pf < 0) throw new Error('no se encontro el programa en show.html');
  return 'const SHOW = (function(){\n"use strict";\nconst $ = id => (typeof document !== "undefined" ? document.getElementById(id) : null);\n' +
    html.slice(ini, fin) + '\n' + html.slice(pi, pf + 2) + '\n' +
    'return { ORDEN, PISTAS, COL, lineasDe, programaTxt, porN, ponerConf(c){ conf = c; G = {}; c.grupos.forEach(g => G[g.id] = g); } };\n})();\n';
}
function conf(){ return fs.readFileSync(path.join(DIR, 'luces.json'), 'utf8').replace(/^﻿/, ''); }
function armar(){
  const t = fs.readFileSync(path.join(__dirname, 'plantilla.html'), 'utf8');
  const motor = fs.readFileSync(path.join(__dirname, 'motor.js'), 'utf8');
  return t.replace('/*MOTOR*/', () => motor).replace('/*PROGRAMA*/', () => programa()).replace('/*CONF*/', () => JSON.stringify(JSON.parse(conf())));
}
module.exports = { programa, conf, armar };
if (require.main === module){ fs.writeFileSync(path.join(__dirname, 'index.html'), armar()); console.log('simulador/index.html armado'); }
