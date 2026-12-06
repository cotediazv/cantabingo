// Arma candados.txt para el Dell simulado con los grupos de luces.json, igual que lo hace krb_luces.ps1 al arrancar
// (una línea por grupo: id|tipo|direccion|canales k=v,...|fijos c=v,...|dimmer_pleno). Línea 1: cabezas de Seguir; línea 2: blanco cálido.
const fs = require('fs'), path = require('path');
// 7.o campo (modelos de los equipos, igual que krb_eventos.ps1): off del estrobo, canales de salto, lampara y verde de la rueda
function extra(g){ const ch = g.canales || {}, x = [];
  if (g.estrobo_valores && g.estrobo_valores.off != null) x.push('off=' + g.estrobo_valores.off);
  const sl = ['rueda', 'gobo', 'prisma', 'prisma_giro'].filter(k => ch[k]).map(k => ch[k]); if (sl.length) x.push('salto=' + sl.join(','));
  if (g.lampara && g.lampara.canal) x.push('lamp=' + [g.lampara.canal, g.lampara.on, g.lampara.off].join(':'));
  if (g.rueda_verde && ch.rueda) x.push('verde=' + [ch.rueda, g.rueda_verde.desde, g.rueda_verde.hasta, g.rueda_verde.cambio].join(':'));
  return x.join(';'); }
module.exports = function escribirCandados(dir){
  const c = JSON.parse(fs.readFileSync(path.join(dir, 'luces.json'), 'utf8').replace(/^﻿/, ''));
  const kv = o => Object.entries(o || {}).map(([k, v]) => k + '=' + v).join(',');
  const b = (c.colores || {}).blanco_calido || { r: 255, g: 140, b: 60, w: 255 };
  const lineas = [((c.seguir || {}).grupos || []).join(','), [b.r, b.g, b.b, b.w].join(',')]
    .concat(c.grupos.map(g => [g.id, g.tipo, g.direccion, kv(g.canales), kv(g.fijos), g.dimmer_pleno ? 'True' : 'False', extra(g)].join('|')));
  fs.writeFileSync(path.join(dir, 'candados.txt'), lineas.join('\n'));
  return lineas;
};
