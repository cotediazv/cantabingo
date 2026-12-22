// Programación de cada local: los bloques de la noche (música, previa, bingo, show, karaoke…) y el
// show de cada fecha. Sirve para anunciar en pantalla «A continuación…» y para la vista «Show».
// Se escribe en el mismo formato de la cartelera mensual, así basta con pegarla cada mes:
//   Jueves: 19:00 Música / 20:00 Previa / 20:30 Bingo / 21:00 Stand Up / Karaoke 22:00 / 00:30 fiesta
//   Jue 5 - Stand Up: ALEX ORTIZ
const TZ = 'America/Santiago';
const NIGHT_STARTS = 6; // la «noche» cambia a las 6 AM, igual que en el sistema de karaoke
const VENUES = { frida: 'Frida Kahlo', kennedy: 'Mercado Kennedy', tobalaba: 'Tobalaba' }; // el local se llama Mercado Kennedy (pedido de Cote, 21 nov)

const DEFAULTS = {
  month: '2026-11',
  kennedy: `Jueves: 19:00 Música / 20:00 Previa / 20:30 Bingo / 21:00 Stand Up / Karaoke 22:00 / 00:30 fiesta
Viernes: 19:00 Música / 20:30 Previa / Piano 21:15 / Karaoke 22:15 / 00:30 fiesta
Sábado: 19:00 Música / 20:30 Previa / Show 21:00 / Karaoke 22:00 / 00:30 fiesta
Jue 5 - Stand Up: ALEX ORTIZ
Vie 6 - KARAOKE NIGHT SHOW + Piano Man
Sáb 7 - Banda Tributo a Joe Cocker
Jue 12 - Stand Up: KURT CARRERA
Vie 13 - KARAOKE NIGHT SHOW + Piano Man
Sáb 14 - Banda Tributo a Maná
Jue 19 - Stand Up: GONZALO TRUJILLO
Vie 20 - KARAOKE NIGHT SHOW + Piano Man
Sáb 21 - Especial Caribe Tropical
Jue 26 - Stand Up: DAVID PEREZ
Vie 27 - KARAOKE NIGHT SHOW + Piano Man
Sáb 28 - Banda Tributo a Bon Jovi`,
  tobalaba: `Viernes: 18:30 Música / 19:00 Previa / 19:30 Bingo / 20:15 Show / 21:15 Karaoke / 22:30 Cierre
Vier 06 - Especial Salsa (Miguel Angel Caballero)
Vier 13 - Especial 80's (Marcelo Durán)
Vier 20 - Especial México (Verónica Yañez)
Vier 27 - Especial Balada Italiana (Matias Fajardo)`,
  frida: `Viernes: 19:00 Música / 19:30 Previa en vivo / 20:00 Karaoke / 21:00 Dobles / 22:00 Karaoke interactivo
Sábado: 19:00 Música / 19:30 Previa en vivo + karaoke / 21:00 Dobles / 22:00 Karaoke interactivo
Domingo: 13:30 Música / 14:00 Bingo / 16:00 Cierre
Dom 1 - El Bingo de Frida
Vie 6 - Doble de Lucero
Sáb 7 - Doble de Pedro Fernández
Dom 8 - El Bingo de Frida
Vie 13 - Doble de Selena
Sáb 14 - Doble de Marco Antonio Solís
Dom 15 - El Bingo de Frida
Vie 20 - Doble de Shakira
Sáb 21 - Doble de Cristian Castro
Dom 22 - El Bingo de Frida
Vie 27 - Especial Caribe Tropical
Sáb 28 - Doble de Ricky Martin
Dom 29 - El Bingo de Frida`,
};

const plain = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const DAYS = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
const dayIndex = (word) => DAYS.findIndex((d) => plain(word).startsWith(d));

// Convierte el texto de la cartelera en { blocks: {día: [{min, time, label}]}, shows: {díaDelMes: texto} }
function parse(text) {
  const blocks = {};
  const shows = {};
  for (const raw of String(text || '').split('\n')) {
    const line = raw.replace(/["“”]/g, '').trim();
    if (!line) continue;
    const show = line.match(/^([A-Za-zÁÉÍÓÚáéíóúñ]+)\.?\s+(\d{1,2})\s*[-–:]\s*(.+)$/);
    if (show && dayIndex(show[1]) >= 0) { shows[Number(show[2])] = show[3].trim(); continue; }
    const sched = line.match(/^([A-Za-zÁÉÍÓÚáéíóúñ]+)\s*:\s*(.+)$/);
    if (!sched || dayIndex(sched[1]) < 0) continue;
    const list = [];
    for (const part of sched[2].split('/')) {
      const m = part.match(/(\d{1,2})[:.](\d{2})/);
      if (!m) continue;
      const label = part.replace(m[0], '').replace(/\s+/g, ' ').trim();
      const h = Number(m[1]);
      // Las horas de la madrugada (00:30) pertenecen a la misma noche: se ordenan después de las 23:59
      list.push({ min: (h < NIGHT_STARTS ? h + 24 : h) * 60 + Number(m[2]), time: `${String(h).padStart(2, '0')}:${m[2]}`, label: label.charAt(0).toUpperCase() + label.slice(1) });
    }
    if (list.length) blocks[dayIndex(sched[1])] = list.sort((a, b) => a.min - b.min);
  }
  return { blocks, shows };
}

// «Stand Up: KURT CARRERA» -> tipo chico arriba + nombre grande, con las mismas reglas del GC del show
function splitShow(text) {
  const t = String(text || '').replace(/^bingo\s*\+\s*/i, '').replace(/\s*\+\s*karaoke.*$/i, '').trim();
  if (!t) return null;
  const paren = t.match(/^(.+?)\s*\((.+)\)\s*$/);
  if (paren) return { kind: `Por ${paren[2].trim()}`, name: paren[1].trim() };
  const pre = t.match(/^(banda tributo a|tributo a|doble de|especial|stand up)\s*:?\s+(.+)$/i);
  if (pre) return { kind: pre[1].replace(/^./, (c) => c.toUpperCase()), name: pre[2].trim() };
  return { kind: '', name: t };
}
const isShowBlock = (label) => /show|stand up|dobles?|piano|especial|tributo/.test(plain(label)); // «Especial» y «Tributo» de Kennedy (cartelera de enero 2027; consejo, 22 dic)
const SILENT = /cierre|musica/; // bloques que no se anuncian como «a continuación»

// Mayúsculas de la GLOSA a como se escribe en las pantallas: «DOBLE DE GEORGE MICHAEL» → «Doble de George Michael»,
// «MÚSICA Y VIDEOS» → «Música y Videos» (las palabras chicas en minúscula, salvo la primera)
const MENOR = new Set(['de', 'del', 'y', 'e', 'a', 'la', 'el', 'los', 'las', 'en', 'con', 'o', 'u', 'al']);
const cap = (t) => String(t || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('es').split(' ')
  .map((w, i) => (i > 0 && MENOR.has(w) ? w : w.replace(/^([(«"“'-]?)(\p{L})/u, (m, a, b) => a + b.toLocaleUpperCase('es')))).join(' ')
  .replace(/\b(Noche|Tarde) de Juegos\b/g, '$1 de juegos') // como se llama la sala: «Noche de juegos» (Cote, 28 nov)
  .replace(/\bXl\b/g, 'XL'); // «Noche de juegos XL» de Tobalaba (cartelera de Programación en mayúsculas, 22 dic)
const toMin = (hora) => { const m = String(hora || '').match(/(\d{1,2})[:.](\d{2})/); if (!m) return null; const h = Number(m[1]); return { min: (h < NIGHT_STARTS ? h + 24 : h) * 60 + Number(m[2]), time: `${String(h).padStart(2, '0')}:${m[2]}` }; };

// glosaHoy(local): bloques y show de hoy desde la cartelera de la GLOSA (light.js), o null si nunca se pudo leer.
// Orden de Code 0 (pedido de Cote, 3 dic, en el bingo de Kennedy salía «A continuación · Stand up» del texto pegado de
// noviembre): «es necesario que todos los juegos siempre vayan leyendo lo que viene en la cartelera, en el show». El
// «A continuación» y la vista «Show» leen la misma cartelera que la sala light; el texto pegado queda solo de respaldo,
// cuando la GLOSA no se ha podido leer o no trae nada para hoy.
module.exports = function agenda({ app, db, save, requireAdmin, fail, currentVenue, glosaHoy = () => null, reloj = () => new Date() }) {
  db.agenda ||= {};
  db.agenda.notice = db.agenda.notice !== false; // el anuncio «A continuación» parte activado
  db.agenda.month ||= DEFAULTS.month;
  db.agenda.text ||= {};
  for (const v of Object.keys(VENUES)) if (db.agenda.text[v] == null) db.agenda.text[v] = DEFAULTS[v];
  // Horarios de respaldo de Frida (Cote por Code 0, 22 dic): «Karaoke y fiesta» no aparece nunca en nada que se vea y los
  // viernes y sábados van sin cierre. El texto ya guardado en los datos se corrige una vez, solo en esas dos líneas
  if (typeof db.agenda.text.frida === 'string') {
    db.agenda.text.frida = db.agenda.text.frida
      .replace(/^Viernes: 19:00 Música \/ 19:30 Previa en vivo \+ karaoke \/ 21:00 Dobles \/ 22:00 Karaoke y Fiesta \/ 00:00 Cierre$/m, 'Viernes: 19:00 Música / 19:30 Previa en vivo / 20:00 Karaoke / 21:00 Dobles / 22:00 Karaoke interactivo')
      .replace(/^(S[aá]bado: .*?)\s*\/\s*22:00 Karaoke y Fiesta(\s*\/\s*00:00 Cierre)?\s*$/im, '$1 / 22:00 Karaoke interactivo');
  }

  // Fecha y hora de Chile de la «noche» en curso
  function nightNow() {
    const now = process.env.AGENDA_NOW ? new Date(process.env.AGENDA_NOW) : reloj();
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
    const hour = Number(parts.hour);
    const local = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
    if (hour < NIGHT_STARTS) local.setUTCDate(local.getUTCDate() - 1); // antes de las 6 AM todavía es la noche anterior
    return { weekday: local.getUTCDay(), day: local.getUTCDate(), month: `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}`, min: (hour < NIGHT_STARTS ? hour + 24 : hour) * 60 + Number(parts.minute) };
  }

  function state() {
    const venue = currentVenue();
    const n = nightNow();
    let g = null;
    try { g = glosaHoy(venue); } catch (e) { g = null; }
    let today;
    let show;
    let source;
    let foto = '';
    if (g && ((g.blocks || []).length || g.show || g.fijo)) {
      // Desde la GLOSA, con los nombres ya corregidos (Noche de juegos, Doble de…, sin lo de los paréntesis). Enero 2027
      // (`fijo`): los horarios de Cote, escritos como él los escribió; un día sin actividades queda vacío
      today = (g.blocks || []).map((b) => { const t = toMin(b.time); return t && b.label ? { ...t, label: b.fijo ? b.label : cap(b.label) } : null; })
        .filter(Boolean).sort((a, b) => a.min - b.min);
      show = splitShow(cap(g.showSolo || ''));
      foto = g.showFoto || '';
      source = g.fijo ? 'tabla' : 'glosa';
    } else {
      const { blocks, shows } = parse(db.agenda.text[venue]);
      // la fiesta no se anuncia; «Karaoke y fiesta» es «Karaoke interactivo» (Cote por Code 0, 22 dic), como en light.js
      today = (blocks[n.weekday] || []).map((b) => (/^\s*karaoke y fiesta\s*$/i.test(b.label) ? { ...b, label: 'Karaoke interactivo' } : b)).filter((b) => !/fiesta/i.test(b.label));
      show = n.month === db.agenda.month ? splitShow(shows[n.day]) : null;
      source = 'texto';
    }
    const withShow = today.map((b) => {
      const s = isShowBlock(b.label) && show ? show : null;
      // «Stand up: KURT CARRERA», «Doble de Selena», «Especial Salsa»…
      const title = !s ? b.label : /^por /i.test(s.kind) && /^especial\b/i.test(s.name) ? `${s.name} por ${s.kind.slice(4)}` /* «Especial Balada Italiana por Matias Fajardo» (Cote por Code 2, 21 dic: son los cantantes) */ : !s.kind || /^por /i.test(s.kind) ? s.name : /^stand up$/i.test(s.kind) ? `${s.kind}: ${s.name}` : `${s.kind} ${s.name}`;
      // Si hay artista, el artista es el título grande (Cote, 22 dic: «Doble de Celia Cruz en grande. Siempre el artista: si hay
      // un artista, ese artista es el que manda»): tipo y artista aparte para la pastilla «A continuación» («Doble de» chico
      // arriba y «Celia Cruz» grande)
      const ta = s ? (s.name.match(/^(banda tributo a|tributo a|doble de)\s+(.+)$/i) || (/^(banda tributo a|tributo a|doble de)$/i.test(s.kind) ? [null, s.kind, s.name] : null)) : null;
      // el intérprete bajo el artista (Cote, 22 dic): en los dobles solo su nombre; en los tributos, «por …»
      const quien = s && ta && /^por /i.test(s.kind) ? s.kind.slice(4).trim() : '';
      return { time: b.time, min: b.min, label: title, isShow: isShowBlock(b.label), tipo: ta ? ta[1] : '', artista: ta ? ta[2] : '', interprete: quien ? (/^doble/i.test(ta[1]) ? quien : `por ${quien}`) : '' };
    });
    // «Cierre» nunca es «Ahora» (igual que la cartelera de light.js; abogado del diablo del consejo, 21 dic): pasada la hora
    // del cierre no hay nada «ahora»
    const lastIn = [...withShow].reverse().find((b) => b.min <= n.min) || null;
    const current = lastIn && !/^cierre\b/.test(plain(lastIn.label)) ? lastIn : null;
    const next = withShow.find((b) => b.min > n.min && !SILENT.test(plain(b.label))) || null;
    const strip = (b) => (b ? { time: b.time, label: b.label, isShow: b.isShow, upcoming: b.min > n.min, ...(b.artista ? { tipo: b.tipo, artista: b.artista, ...(b.interprete ? { interprete: b.interprete } : {}) } : {}) } : null);
    // Fecha de la noche en curso, como «VIERNES 20/11/26»
    const date = `${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][n.weekday]} ${String(n.day).padStart(2, '0')}/${n.month.slice(5)}/${n.month.slice(2, 4)}`;
    // showFoto: la miniatura del show de hoy (GC en vivo, 14 dic), para la pastilla «A continuación» cuando lo que viene es el show
    // La Fiesta de las 00:30 de Kennedy (viernes y sábados) no sale en el horario del día, ni de día ni esa noche; sí en
    // «Ahora» y «A continuación» cuando llega su momento (Code 0, 22 dic; igual que la cartelera de light.js)
    const oculta = (b) => venue === 'kennedy' && (n.weekday === 5 || n.weekday === 6) && /^fiesta\b/.test(plain(b.label));
    return { venue, name: VENUES[venue], date, source, notice: db.agenda.notice, show: show && /^doble de\s/i.test(show.name) && /^por /i.test(show.kind) ? { ...show, kind: show.kind.slice(4).trim() } : show /* en los dobles, solo el intérprete, sin «por» (Cote, 22 dic) */, showFoto: foto, current: strip(current), next: strip(next), blocks: withShow.filter((b) => !oculta(b)).map(strip) };
  }

  app.get('/api/agenda', (_req, res) => res.json(state()));
  app.get('/api/agenda/config', requireAdmin, (_req, res) => res.json({ ...state(), month: db.agenda.month, text: db.agenda.text, venues: VENUES }));
  app.post('/api/agenda/config', requireAdmin, (req, res) => {
    const b = req.body || {};
    if (b.notice != null) db.agenda.notice = !!b.notice;
    if (b.month != null) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(b.month))) return fail(res, 400, 'El mes debe escribirse como 2026-11');
      db.agenda.month = String(b.month);
    }
    for (const v of Object.keys(VENUES)) {
      if ((b.text || {})[v] == null) continue;
      const text = String(b.text[v]).slice(0, 6000);
      if (text.trim() && !Object.keys(parse(text).blocks).length) return fail(res, 400, `No reconocí ningún horario en la programación de ${VENUES[v]}. Ejemplo: «Jueves: 19:00 Música / 20:30 Bingo / 21:00 Show»`);
      db.agenda.text[v] = text;
    }
    save();
    res.json({ ...state(), month: db.agenda.month, text: db.agenda.text, venues: VENUES });
  });

  // Horas de respaldo para la sala light (orden 9 de Code 0, pedido de Cote, 28 nov: «Usar las mismas horas del mes
  // anterior»): las de la cartelera pegada de ese local para un día de la semana (0 = domingo), sin el «Cierre»
  // En Tobalaba, «Bingo» se dice como lo entregaba la GLOSA el 19 nov (Code 0, 28 nov)
  const RENOMBRA = { tobalaba: { BINGO: 'LOS JUEGOS DE TOBALABA' } };
  const horasDe = (venue, dow) => (parse(db.agenda.text[venue]).blocks[dow] || [])
    .filter((b) => !/^cierre\b/i.test(b.label))
    .map((b) => ({ time: b.time, label: (RENOMBRA[venue] || {})[b.label.toUpperCase()] || b.label.toUpperCase() }));
  return { state, horasDe };
};
