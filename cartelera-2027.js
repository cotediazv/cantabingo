// Horarios de la cartelera de enero 2027 (Cote por Code 0, 21 dic): mandan en el GC en vivo, el «A continuación» y todo
// lo que muestre la hora de cada actividad, por sobre los horarios de la GLOSA. Un día sin horarios aquí (ej. el jueves
// en Kennedy, el viernes 1 en los tres locales) queda sin actividades. Fuera de enero 2027 no cambia nada (null).
const H = (t) => t.split(' · ').map((x) => { const m = x.match(/^(.*) (\d{1,2}:\d{2})$/); return { time: m[2], label: m[1] }; });
const KEN_VIE = H('Música 19:00 · Previa 20:30 · Especial 21:00 · Karaoke 22:00 · Fiesta 00:30');
const KEN_SAB = H('Música 19:00 · Previa 20:30 · Tributo 21:00 · Karaoke 22:00 · Fiesta 00:30'); // «Tributo» (Code 0, 22 dic: «Tributo, show es lo mismo»)
const TOB_VIE = H('Música 18:30 · Previa 19:00 · Noche de Juegos XL 19:30 · Karaoke 21:15 · Cierre 22:30');
// Viernes de Frida (Cote por Code 0, 22 dic): sin cierre; «Karaoke y fiesta» no aparece nunca en nada que se vea
const FRI_VIE = H('Música 19:00 · Previa en vivo 19:30 · Karaoke 20:00 · Dobles 21:00 · Karaoke interactivo 22:00');
const FRI_SAB = H('Música 19:00 · Previa en vivo 19:30 · Juegos y despecho 20:00 · Karaoke interactivo 22:00'); // sin «Karaoke y fiesta» ni cierre (Cote por Code 0, 22 dic)
const FRI_DOM = H('Música 13:30 · Juegos de Frida 14:15 · Cierre 16:15');
// por local: día del mes → bloques
const ENERO_2027 = {
  kennedy: { 2: KEN_SAB, 8: KEN_VIE, 9: KEN_SAB, 15: KEN_VIE, 16: KEN_SAB, 22: KEN_VIE, 23: KEN_SAB, 29: KEN_VIE, 30: KEN_SAB },
  tobalaba: { 8: TOB_VIE, 15: TOB_VIE, 22: TOB_VIE, 29: TOB_VIE },
  frida: { 2: FRI_SAB, 3: FRI_DOM, 8: FRI_VIE, 9: FRI_SAB, 10: FRI_DOM, 15: FRI_VIE, 16: FRI_SAB, 17: FRI_DOM, 22: FRI_VIE, 23: FRI_SAB, 24: FRI_DOM, 29: FRI_VIE, 30: FRI_SAB, 31: FRI_DOM },
};
// n: la fecha de la noche { y, m, d }. Devuelve los bloques (copia) o null si esa fecha no es de enero 2027
const horasFijas = (venue, n) => {
  if (!n || n.y !== 2027 || n.m !== 1 || !ENERO_2027[venue]) return null;
  return (ENERO_2027[venue][n.d] || []).map((b) => ({ ...b, fijo: true })); // fijo: escrito como lo escribió Cote (sin cambiar mayúsculas)
};
// Días en que esta tabla manda también sobre la cartelera de Programación (orden directa de Cote por Code 0, 22 dic, para los
// viernes de Frida): local → días de la semana (0 = domingo)
const MANDA = { frida: [5] };
const manda = (venue, n) => { if (!horasFijas(venue, n)) return false; const dow = new Date(Date.UTC(n.y, n.m - 1, n.d)).getUTCDay(); return (MANDA[venue] || []).includes(dow); };
// Un día de enero 2027 sin actividades en la tabla (jueves en Kennedy, viernes 1): se trata como cerrado en todo
const sinActividad = (venue, n) => { const h = horasFijas(venue, n); return !!h && !h.length; };
// En pausa (Cote por Code 0, 22 dic): desde enero 2027, «Canta y gana» (sábados de Frida), «Tarde de juegos» (domingos de
// Frida) y los shows de Tobalaba (Noche de juegos XL) no se publican en nada que se vea (cartelera, GC en vivo, «A continuación»,
// Próximos shows, light-v, pv.html). Un solo filtro: local → días de la semana (0 = domingo). Diciembre no cambia
const PAUSA = { frida: [6] }; // 26 dic (Cote por Duet): salen de la pausa la Tarde de juegos de Frida y Tobalaba; sigue «Canta y Gana» hasta que se apruebe // KRB_SIN_PAUSA=1 la apaga, solo en las pruebas de lo demás
const pausa = (venue, n) => process.env.KRB_SIN_PAUSA !== '1' && !!n && n.y * 12 + n.m >= 2027 * 12 + 1 && (PAUSA[venue] || []).includes(new Date(Date.UTC(n.y, n.m - 1, n.d)).getUTCDay());
// Nombre oficial de cada noche (Cote por Code 0, 22 dic: «Lo que está en la cartelera que te envié es lo oficial. El resto,
// todo tiene que cambiar en base a eso»), por local y día de la semana (0 = domingo). Manda sobre el nombre que traiga la
// GLOSA. Los sábados de Kennedy no tienen nombre propio: la noche es el tributo de la GLOSA («Show (Tributo)»).
const NOCHE = {
  kennedy: { 5: 'KARAOKE NIGHT SHOW' },
  frida: { 5: 'NOCHE DE DIVAS', 6: 'CANTA Y GANA', 0: 'TARDE DE JUEGOS' },
  tobalaba: { 5: 'VIERNES ENTRETENIDOS' },
};
// El bloque donde va el show de la GLOSA esa noche: «Especial» (viernes de Kennedy), «Show» (sábados de Kennedy, el tributo)
// y «Dobles» (viernes de Frida). Las demás noches (Canta y Gana, Tarde de juegos, Viernes entretenidos) no llevan show.
const SLOT_RE = /^(Especial|Show|Tributo|Dobles)$/;
// { nombre, bloque } de una noche de enero 2027 con actividades; null fuera de enero 2027 o en un día sin actividades
const nocheDe = (venue, n) => {
  const h = horasFijas(venue, n);
  if (!h || !h.length) return null;
  const dow = new Date(Date.UTC(n.y, n.m - 1, n.d)).getUTCDay();
  return { nombre: (NOCHE[venue] || {})[dow] || '', bloque: (h.find((b) => SLOT_RE.test(b.label)) || {}).label || '' };
};
// Nombres de noche que son solo un dato interno y NUNCA se muestran (Cote, 22 dic: «Noche de Divas» no aparece en nada que se
// vea; los viernes de Frida se nombran solo por su doble, «Doble de Celia Cruz» y el intérprete)
const OCULTO = /^\s*NOCHE DE DIVAS\s*$/i;
const visible = (nombre) => (OCULTO.test(String(nombre || '')) ? '' : nombre || '');
// El nombre oficial de la noche de ese día de la semana (cualquier mes), para un día sin show (consejero de sistemas, ronda 5);
// sin los nombres internos
const nombreNoche = (venue, dow) => visible((NOCHE[venue] || {})[dow] || '');
module.exports = { horasFijas, manda, pausa, PAUSA, sinActividad, nocheDe, nombreNoche, visible, OCULTO, ENERO_2027, NOCHE };
