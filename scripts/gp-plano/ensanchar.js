// /gps (Cote, 22 dic: «Siento que la pista está un poco angosta»): ensancha el asfalto del plano maestro v5 K = 1,4 veces
// (34,7 m → 48,58 m), con la MISMA línea central (la misma forma del circuito, la misma vuelta de 1.042 m y la misma meta).
// Lo de adentro de la pista (carriles, parrilla) crece ×K; lo de afuera del asfalto (pianos, apron, barrera, pits, boxes,
// muro, reja, letreros, tribunas y cámaras de afuera) se corre lo mismo que se corrió su borde (±6,94 m). El auto no cambia.
// Uso (una sola vez; sobre el plano v5 de 34,7 m hace ×1,4 y ×1,15; sobre el de ×1,4, solo ×1,15): node scripts/gp-plano/ensanchar.js
// Deja public/gpsim/gp-plano.json y los mismos datos dentro de public/gpsim/gp-plano.js.
const fs = require('fs'); const path = require('path');
const K = 1.4;
// /gps ronda 8 (Cote, 22 dic: «La pista debería ser aún un poquito más ancha, porque cuesta pasar a los autos. Pero un poquito
// más»): otro 15 % sobre la de ×1,4 (48,58 → 55,867 m; ×1,61 sobre la de 34,7 m), con la misma cuenta: ensanchar(ensanchar(v5, K), K2)
const K2 = 1.15;
const DICHO = { [K]: 'Siento que la pista está un poco angosta', [K2]: 'La pista debería ser aún un poquito más ancha, porque cuesta pasar a los autos. Pero un poquito más' };
const JSONF = path.join(__dirname, '..', '..', 'public', 'gpsim', 'gp-plano.json');
const JSF = path.join(__dirname, '..', '..', 'public', 'gpsim', 'gp-plano.js');
// el plano ensanchado (pura cuenta: no escribe nada; la prueba gps-ronda4 la usa para revisar que no cambió nada más)
const ensanchar = (p0, K = 1.4) => {
const p = JSON.parse(JSON.stringify(p0));
const HW0 = p.pista.medioAncho; const HW1 = HW0 * K; const DH = HW1 - HW0;
const r3 = (x) => Math.round(x * 1000) / 1000;
const g = (o) => r3(Math.abs(o) <= HW0 + 1e-9 ? o * K : o + Math.sign(o) * DH); // el «off» nuevo: adentro ×K, afuera corrido
const plano = require(JSF).crear(p0); // la línea central no cambia: punto(f, off) del plano de antes sirve
const tan = (deg) => Math.tan((deg * Math.PI) / 180);
const bi = p.alturas.bordeInterior;
const altoExt = { [p.alturas.bordeExterior.curvasYLados]: r3(bi + 2 * HW1 * tan(p.peralte.curvas)), [p.alturas.bordeExterior.rectaPlana]: r3(bi + 2 * HW1 * tan(p.peralte.rectaLarga)) };
const apoyo = (v) => (altoExt[v] != null ? altoExt[v] : v);
// pista
Object.assign(p.pista, { ancho: r3(2 * HW1), medioAncho: r3(HW1), anchoCarril: r3((2 * HW1) / p.pista.carriles), lineasCarriles: p.pista.lineasCarriles.map((x) => r3(x * K)), centrosCarriles: p.pista.centrosCarriles.map((x) => r3(x * K)) });
p.pista.nota += ` · ensanchada ×${K} (Cote, 22 dic: «${DICHO[K]}»): ${r3(2 * HW0)} → ${r3(2 * HW1)} m con la misma línea central; el auto no cambia`;
p.alturas.bordeExterior.curvasYLados = apoyo(p.alturas.bordeExterior.curvasYLados); p.alturas.bordeExterior.rectaPlana = apoyo(p.alturas.bordeExterior.rectaPlana);
for (const k of ['muroExterior', 'reja', 'letreros']) { const a = p[k].apoyo; a.curvasYLados = apoyo(a.curvasYLados); a.rectaPlana = apoyo(a.rectaPlana); }
p.tribunas.tramos.forEach((t) => { t.apoyo = apoyo(t.apoyo); });
// lo de los bordes hacia afuera / hacia adentro
for (const k of ['pianos', 'barreraInterior', 'apron', 'lineaBlanca']) { p[k].desde = g(p[k].desde); if (p[k].hasta != null) p[k].hasta = g(p[k].hasta); }
p.barreraInterior.amortiguadores.forEach((a) => { a.off = a.off.map(g); });
p.muroExterior.desde = g(p.muroExterior.desde); p.reja.distancia = g(p.reja.distancia); p.letreros.distancia = g(p.letreros.distancia); p.tribunas.desde = g(p.tribunas.desde);
// la parrilla (en la recta de la meta: y = meta.y + lateral)
p.parrilla.puestos.forEach((q) => { q.lateral = g(q.lateral); q.y = r3(p.meta.y + q.lateral); }); // (x no cambia: a lo largo de la recta)
// los pits y los boxes
const P = p.pits;
for (const k of ['apron', 'muroPits', 'viaRapida', 'zonaTrabajo', 'garajes']) if (P[k] && P[k].off) P[k].off = P[k].off.map(g);
P.viaRapida.centroOff = g(P.viaRapida.centroOff); P.lineaBlanca.off = g(P.lineaBlanca.off);
const c0 = HW0 * 2 / p.pista.carriles; const c1 = p.pista.anchoCarril; const wv = P.viaRapida.ancho; // el ancho de la calle en las rampas: del carril 1 a la vía rápida
const wMap = (w) => (Math.abs(wv - c0) < 1e-9 ? w : r3(c1 + ((w - c0) * (wv - c1)) / (wv - c0)));
P.rampa.anchoAlSepararse = r3(c1);
P.trazadoNodos = P.trazadoNodos.map(([m, off, w]) => [m, g(off), wMap(w)]);
P.trazado = P.trazado.map(([m, off]) => { const o = g(off); const pt = plano.punto(plano.fraccion(m), o); return [m, o, r3(pt.x), r3(pt.y)]; });
P.pastoDisponible = r3(p.ovalo.lineaCentral.semiY - HW1);
p.boxes.forEach((b) => { b.off = b.off.map(g); b.cajaParada.off = b.cajaParada.off.map(g); b.porton.off = g(b.porton.off); b.y = r3(p.ovalo.lineaCentral.semiY + (b.off[0] + b.off[1]) / 2); });
// el óvalo: bordes y lienzo (el tablero de 1600 x 900, ya con la pista ancha: carrera-ui.js geoFor)
const lc = p.ovalo.lineaCentral;
p.ovalo.bordeInterior = { semiX: r3(lc.semiX - HW1), semiY: r3(lc.semiY - HW1), radio: r3(lc.radio - HW1) };
p.ovalo.bordeExterior = { semiX: r3(lc.semiX + HW1), semiY: r3(lc.semiY + HW1), radio: r3(lc.radio + HW1) };
p.ovalo.largoTotal = r3(2 * p.ovalo.bordeExterior.semiX); p.ovalo.anchoTotal = r3(2 * p.ovalo.bordeExterior.semiY);
{ const L = p.ovalo.lienzo; const T = L.T; const ax = L.W / 2 - L.mx - T / 2; const ay = L.H / 2 - L.my - T / 2; const rc = L.R - T / 2;
  const s = Math.min((L.W / 2 - L.mx) / (ax + (K * T) / 2), (L.H / 2 - L.my) / (ay + (K * T) / 2));
  p.ovalo.lienzo = Object.assign({}, L, { mx: r3(L.W / 2 - s * (ax + (K * T) / 2)), my: r3(L.H / 2 - s * (ay + (K * T) / 2)), T: r3(K * T * s), R: r3(s * (rc + (K * T) / 2)), escalaAncho: L.escalaAncho ? r3(L.escalaAncho * K) : K, achica: r3(s) });
  p.ovalo.metrosPorPixel = Math.round((p.ovalo.metrosPorPixel / s) * 1e6) / 1e6; p.ovalo.vueltaPx = r3(p.ovalo.vueltaPx * s); }
// las cámaras de afuera (con off): el mismo punto de la vuelta, corridas como su borde
p.camaras.forEach((c) => {
  if (c.off != null && c.x != null) { let best = 0; let bd = 1e9; for (let i = 0; i < 3600; i++) { const q = plano.punto(i / 3600, c.off); const d = Math.hypot(q.x - c.x, q.y - c.y); if (d < bd) { bd = d; best = i / 3600; } } c.off = g(c.off); const q = plano.punto(best, c.off); c.x = r3(q.x); c.y = r3(q.y); }
  if (c.apoyo != null) { c.apoyo = apoyo(c.apoyo); if (c.alto != null) c.altoAbsoluto = r3(c.apoyo + c.alto); }
});
// la escena de gp3d.js
Object.assign(p.escena, { medioAncho: r3(HW1), medioAnchoAbordo: r3(HW1), carril: r3(c1), pitsVia: g(p.escena.pitsVia) });
p.version = `${p.version} · pista ×${K} (${K === 1.4 ? '48,58' : String(r3(2 * HW1)).replace('.', ',')} m)`;
return p;
};
module.exports = { ensanchar, K, K2 };
if (require.main === module) {
const p0 = JSON.parse(fs.readFileSync(JSONF, 'utf8'));
if (p0.pista.ancho > 50) { console.log('el plano ya está ensanchado:', p0.pista.ancho); process.exit(0); }
const p = p0.pista.ancho > 40 ? ensanchar(p0, K2) : ensanchar(ensanchar(p0, K), K2);
fs.writeFileSync(JSONF, JSON.stringify(p, null, 1) + '\n');
const js = fs.readFileSync(JSF, 'utf8').replace(/^ {2}var DATOS = .*;$/m, () => `  var DATOS = ${JSON.stringify(p)};`);
fs.writeFileSync(JSF, js);
console.log('listo:', p.pista.ancho, 'm', p.ovalo.lienzo);
}
