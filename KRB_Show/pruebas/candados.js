// Arma candados.txt para el Dell simulado con los grupos de luces.json, igual que lo hace krb_luces.ps1 al arrancar
// (una línea por grupo: id|tipo|direccion|canales k=v,...|fijos c=v,...|dimmer_pleno). Línea 1: cabezas de Seguir; línea 2: blanco cálido.
const fs = require('fs'), path = require('path');
module.exports = function escribirCandados(dir){
  const c = JSON.parse(fs.readFileSync(path.join(dir, 'luces.json'), 'utf8').replace(/^﻿/, ''));
  const kv = o => Object.entries(o || {}).map(([k, v]) => k + '=' + v).join(',');
  const b = (c.colores || {}).blanco_calido || { r: 255, g: 140, b: 60, w: 255 };
  const lineas = [((c.seguir || {}).grupos || []).join(','), [b.r, b.g, b.b, b.w].join(',')]
    .concat(c.grupos.map(g => [g.id, g.tipo, g.direccion, kv(g.canales), kv(g.fijos), g.dimmer_pleno ? 'True' : 'False'].join('|')));
  fs.writeFileSync(path.join(dir, 'candados.txt'), lineas.join('\n'));
  return lineas;
};
