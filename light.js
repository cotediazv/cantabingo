// Sala light: karaoke, show, lo que viene y cartelera de la semana en un local, al mismo tiempo que la
// sala principal y sin tocarla. Tiene su propio QR para entrar, su propio GC para OBS y su propio panel.
// Se guarda aparte (db.light), no junto a las salas del bingo: así nada de la sala principal cambia.
// Show, cartelera y horarios se leen de la GLOSA a través del GC Show de cada local (?modo=json).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const VENUES = { frida: 'Frida Kahlo', kennedy: 'Mercado Kennedy', tobalaba: 'Tobalaba' }; // el local se llama Mercado Kennedy (pedido de Cote, 21 nov)
// GC Show de cada local (Apps Script que lee la GLOSA)
const GLOSA = {
  kennedy: 'https://script.google.com/macros/s/AKfycbzgCkymn_Lu4m3l_kDr68B4fOmyCdIYi4W-vdHP3CrT5f_R7drx-Ryht6E-ltZf9BERNA/exec',
  frida: 'https://script.google.com/macros/s/AKfycby3oCPs4gFVUd3P7csLrQV3XEsefGMpLStZphoa76AnTRVlyExxbEpp2HAEnTbH5zwA/exec',
  tobalaba: 'https://script.google.com/macros/s/AKfycbz1zFsj6YR2i03dlYuLTD0Hj3HRjZ8VlyQU0S9uCp_B6qurdegC0lRlDyfM9AUk7rZ7pQ/exec',
};
const STAGES = ['info', 'karaoke', 'show', 'cartelera', 'qr', 'custom', 'none', 'fondo']; // fondo: el video horizontal del local en el GC (Kennedy, 27 nov) // custom: GC personalizable, con el texto que escribe el equipo (pedido de Cote, 21 nov) // info: la información que va cambiando (por defecto, pedido de Cote)
const TZ = 'America/Santiago';
const NIGHT_STARTS = 6; // la noche cambia a las 6 AM, igual que el karaoke
const DAYS = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
// La GLOSA se relee cada 2 minutos (antes 10; Cote, 13 dic: «quiero que los cambios que se hagan en la glosa lleguen al GC
// inmediatamente»). Lo que manda Programación (el atajo del iPhone) se relee al tiro: ver releer()
const GLOSA_MS = 2 * 60e3;

const { horasFijas, manda, pausa, sinActividad, nocheDe, nombreNoche, visible, OCULTO } = require('./cartelera-2027'); // nombreNoche: solo con la tabla de enero
module.exports = function light({ horasRespaldo = () => [], app, db, save, requireAdmin, requireLocal = requireAdmin, fail, karaoke, insta, aviso = () => {}, salaDe = () => false, salaManda = salaDe, fondoDe = () => '', fondoVid = () => '', alCambiar = () => {}, reloj = () => new Date(), progShow = () => null, cerradoDe = () => false, progHoras = () => null }) {
  // Una sala light por local (Kennedy, Frida y Tobalaba pueden estar abiertas a la vez)
  db.lights ||= {};
  if (db.light) { db.lights[db.light.venue] = db.light; db.light = null; } // salas guardadas antes de este cambio
  // Siempre activas (decisión de Cote): cada local tiene su sala light, con su QR fijo; no se crea ni se cierra
  for (const v of Object.keys(VENUES)) {
    if (!db.lights[v]) db.lights[v] = { id: `L${crypto.randomBytes(4).toString('hex')}`, venue: v, stage: 'info', players: {}, created: Date.now() };
  }
  // Una sola vez (19 nov, pedido de Cote): el GC que estaba en «Nada» pasa a la información que va cambiando, que es lo
  // que se ve por defecto; después «Nada» deja el GC vacío como siempre
  if (!db.lightInfoDefault) {
    for (const l of Object.values(db.lights)) if (l && l.stage === 'none') l.stage = 'info';
    db.lightInfoDefault = true;
  }
  // Una sola vez (19 nov, pedido de Cote): los tres locales parten con la información que va cambiando en el GC
  if (!db.lightInfoAll) {
    for (const l of Object.values(db.lights)) if (l) l.stage = 'info';
    db.lightInfoAll = true;
  }
  save();
  const clean = (v, max = 80) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
  const plain = (t) => clean(t, 40).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const byId = (sid) => Object.values(db.lights).find((l) => l && l.id === sid) || null;

  // ---------- Fecha de la noche (en Chile, con corte a las 6 AM) ----------
  const parts = (d) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(d).map((x) => [x.type, x.value]));
    return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute };
  };
  const night = (offsetDays = 0) => {
    const now = parts(reloj());
    const base = new Date(Date.UTC(now.y, now.m - 1, now.d + offsetDays - (now.h < NIGHT_STARTS ? 1 : 0)));
    return { y: base.getUTCFullYear(), m: base.getUTCMonth() + 1, d: base.getUTCDate(), dow: base.getUTCDay() };
  };
  const minutesNow = () => { const p = parts(reloj()); return (p.h < NIGHT_STARTS ? p.h + 24 : p.h) * 60 + p.min; };
  const toMin = (hora) => { const m = String(hora).match(/(\d{1,2})[:.](\d{2})/); if (!m) return null; const h = +m[1]; return (h < NIGHT_STARTS ? h + 24 : h) * 60 + +m[2]; };

  // ---------- GLOSA ----------
  const glosa = {}; // local -> { data, at, error }
  const leyendo = {}; // local -> lectura en curso (nunca dos a la vez por local)
  function readGlosa(venue) {
    const c = glosa[venue];
    if (c && Date.now() - c.at < GLOSA_MS) return Promise.resolve(c);
    if (!leyendo[venue]) { const q = leerGlosa(venue, c).finally(() => { if (leyendo[venue] === q) leyendo[venue] = null; }); leyendo[venue] = q; }
    return leyendo[venue];
  }
  async function leerGlosa(venue, c) {
    try {
      // GLOSA_TEST_URL solo se usa en pruebas locales (sin acceso a Google)
      const r = await fetch(`${process.env.GLOSA_TEST_URL || GLOSA[venue]}?modo=json`, { redirect: 'follow', signal: AbortSignal.timeout(15000) });
      const data = JSON.parse(await r.text());
      if (!data || data.error) throw new Error(clean(data && data.error, 200) || 'Respuesta vacía');
      glosa[venue] = { data, at: Date.now(), error: '' };
    } catch (err) {
      // Si falla, se sigue usando lo último bueno y se reintenta en un minuto
      glosa[venue] = { data: (c || {}).data || null, at: Date.now() - GLOSA_MS + 60e3, error: clean(err && err.message, 200) || 'No se pudo leer la GLOSA' };
    }
    return glosa[venue];
  }
  // Pestañas de la GLOSA que llegan: la del mes (pestana + cartelera) y, si el GC Show las manda, las de `meses`
  // ([{ pestana, cartelera }], la de este mes y la del siguiente). Sin `meses`, la cartelera de la semana no puede mostrar
  // los shows de los primeros días del mes siguiente (pedido de Cote, 27 nov: «la cartelera de la semana de Kennedy no
  // está cargando la información del jueves 3 de diciembre»)
  const tabsOf = (data) => (data ? [...(Array.isArray(data.meses) ? data.meses : []), { pestana: data.pestana, cartelera: data.cartelera }] : []);
  const tabFor = (data, m) => tabsOf(data).find((t) => t && monthOf(t) === m) || null;
  // Nombre del show como se escribe ahora en la GLOSA (pedido de Cote, 27 nov): entre paréntesis va a quién se le transfiere
  // (no se muestra) y entre comillas, la persona o el grupo que hace el tributo. Ej.: «GEORGE MICHAEL "RAFA DAMIÁN" (X)»
  // → «GEORGE MICHAEL (RAFA DAMIÁN)»; «PIANO MAN (X PROJECTS)» → «PIANO MAN». Se entrega con el artista entre paréntesis
  // porque así lo leen todas las pantallas y la página krbstage.cl (título arriba y «por <artista>»).
  const up = (x) => clean(x, 160).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const showName = (t) => {
    const raw = clean(t, 160).replace(/\([^()]*\)/g, ' ');
    const q = raw.match(/["“”«»]\s*([^"“”«»]+?)\s*["“”«»]/);
    const by = q ? clean(q[1], 60) : '';
    let title = clean((q ? raw.replace(q[0], ' ') : raw).replace(/["“”«»]/g, ' ').replace(/^[\s\-–—,:·]+|[\s\-–—,:·]+$/g, ''), 100);
    // si el artista ya va escrito al final del título, no se repite (ej. «ESPECIAL BALADA ITALIANA MATIAS FAJARDO "MATIAS FAJARDO"»)
    if (by && up(title).endsWith(` ${up(by)}`)) title = clean(title.slice(0, title.length - by.length).replace(/[\s\-–—,:·]+$/, ''), 100);
    return clean(title && by ? `${title} (${by})` : title || by, 120);
  };
  // Show de una fecha: en la cartelera el día se escribe como «SABADO 7» (vale el número del final)
  // «Tributo a» / «Doble de» (pedido de Cote, 27 nov: «Si sale, hay que decirlo»): la GLOSA guarda solo el nombre del
  // show («BON JOVI (…)»); el tipo lo sabe Programación (`progShow`). Si ese día y local es un tributo o un doble y el
  // nombre es el mismo que dice la GLOSA, se antepone; si la GLOSA ya lo dice o el show es otro, queda como está.
  const conTipo = (venue, n, name) => {
    if (!name || /\b(TRIBUTO|DOBLE)\b/.test(up(name))) return name;
    let s = null;
    try { s = progShow(venue, n); } catch (e) { s = null; }
    if (!s || (s.tipo !== 'tributo' && s.tipo !== 'doble') || !clean(s.nombre, 80)) return name;
    if (!up(name).startsWith(up(s.nombre))) return name;
    return `${s.tipo === 'doble' ? 'DOBLE DE' : s.banda ? 'BANDA TRIBUTO A' : 'TRIBUTO A'} ${name}`;
  };
  // «Noche de juegos» y «Tarde de juegos» (pedido de Cote, 28 nov, por Code 0: «antes hacíamos bingo. Pero ahora cambiémoslo
  // por noche de juegos»; Tobalaba viernes también; «los domingos de Frida se llaman Tarde de juegos»; «quiero que eso también
  // cambie en los GC, en todo»): en la cartelera, el show y los horarios, lo que diga «Bingo», «El Bingo de…» o «Los Juegos
  // de…» (venga de la GLOSA o de los horarios de respaldo) se muestra como NOCHE DE JUEGOS, o TARDE DE JUEGOS los domingos de
  // Frida. El nombre de la sala de juegos y los títulos dentro del bingo no cambian.
  const JUEGO_RE = /^(?:EL\s+)?BINGO(?:\s+DE\s+.+)?$|^LOS\s+JUEGOS\s+DE\s+.+$/;
  const conJuegos = (venue, dow, txt) => {
    if (!txt) return txt;
    const nombre = venue === 'frida' && dow === 0 ? 'TARDE DE JUEGOS' : 'NOCHE DE JUEGOS';
    return String(txt).split(/\s*\+\s*/).map((p) => (JUEGO_RE.test(up(p)) ? nombre : p)).join(' + ');
  };
  // Cartelera oficial de enero 2027 (Cote por Code 0, 22 dic: «Lo que está en la cartelera que te envié es lo oficial. El
  // resto, todo tiene que cambiar en base a eso»): el nombre de la noche es el de la cartelera (`nocheDe`), aunque la GLOSA
  // diga otro. De la GLOSA solo se toma el show del bloque que lo lleva: el especial de los viernes de Kennedy (sin «Especial»
  // en la GLOSA se le antepone; sin nada, «Especial» de la tabla; nunca el piano), el tributo de los sábados de Kennedy y el
  // doble de los viernes de Frida. Ej.: «KARAOKE NIGHT SHOW + ESPECIAL SALSA (MIGUEL ÁNGEL CABALLERO)», «NOCHE DE DIVAS + DOBLE
  // DE CELIA CRUZ (…)», «CANTA Y GANA», «TARDE DE JUEGOS», «VIERNES ENTRETENIDOS». El nombre de la noche nunca queda como un
  // bloque suelto («Show», «Especial», «Dobles»). sub: solo el show del bloque (el «A continuación» de ese bloque, agenda.js)
  const NOCHE_GEN = /^((NOCHE|TARDE) DE JUEGOS|KARAOKE|CANTA Y GANA|NOCHE DE DIVAS|VIERNES ENTRETENIDOS|JUEGOS|PIANO|FIESTA|MUSICA|PREVIA|CIERRE)\b/;
  const TIPO_RE = /^(BANDA TRIBUTO A|TRIBUTO A|DOBLE DE|ESPECIAL)\b/;
  // «Noche de Divas» es solo un dato interno: nunca sale en lo que se ve, ni de la tabla de enero ni escrita en la GLOSA (Cote,
  // 22 dic); los viernes de Frida se nombran solo por su doble
  const conNoche = (venue, n, show0) => {
    const show = String(show0 || '').split(/\s*\+\s*/).filter((p) => p && !OCULTO.test(p)).join(' + ');
    const no = nocheDe(venue, n);
    if (!no) return { show, sub: soloShow(show) };
    const partes = String(show || '').split(/\s*\+\s*/).map((p) => clean(p, 160)).filter(Boolean);
    let sub = '';
    if (no.bloque) sub = partes.find((p) => TIPO_RE.test(up(p))) || partes.find((p) => !NOCHE_GEN.test(up(p))) || '';
    if (no.bloque === 'Especial' && !TIPO_RE.test(up(sub))) sub = sub ? `ESPECIAL ${sub}` : 'ESPECIAL';
    const full = [visible(no.nombre), sub].filter(Boolean).join(' + ') || (/^(Show|Tributo)$/.test(no.bloque) ? 'TRIBUTO' : '');
    return { show: full, sub };
  };
  const nocheOf = (data, n, venue) => {
    if (sinActividad(venue, n) || pausa(venue, n)) return { show: '', sub: '' }; // en pausa (Cote, 22 dic) o enero 2027: día sin actividades en la tabla de Cote, sin show
    const t = tabFor(data, n.m);
    const row = t ? (t.cartelera || []).find((x) => Number((String(x.dia).match(/(\d+)\s*$/) || [])[1]) === n.d) : null;
    return conNoche(venue, n, row ? conJuegos(venue, n.dow, conTipo(venue, n, showName(row.show))) : '');
  };
  const showOf = (data, n, venue) => nocheOf(data, n, venue).show;
  // Mes de la pestaña leída, ej. «NOVIEMBRE26 MASTER TOTAL» → 11
  const MONTHS = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
  const monthOf = (data) => { const t = plain(data.pestana || ''); const i = MONTHS.findIndex((m) => t.startsWith(m)); return i + 1; };
  // Horarios de un día de la semana; con `n` (la fecha), los de la pestaña de su mes si llegó con sus propios horarios
  // (días del mes siguiente en la cartelera de la semana, pedido de Cote, 27 nov)
  const fromGlosa = (data, n) => {
    const t = n && (tabFor(data, n.m) || {}).horarios; // los de la pestaña de su mes, si trae alguno
    return Array.isArray(t) && t.length ? t : (data && Array.isArray(data.horarios) ? data.horarios : []);
  };
  // Horas del mes anterior (orden 9 de Code 0, pedido de Cote, 28 nov: Frida y Tobalaba quedaron sin horarios en la GLOSA;
  // «Usar las mismas horas del mes anterior»): si el GC Show entrega los horarios de esa pestaña TOTALMENTE vacíos, se usan
  // las de la cartelera pegada de noviembre (agenda.js); apenas la GLOSA vuelva a traer horarios, mandan los de la GLOSA
  // Si la cartelera trae horarios para ese mes (Programación de Code 3 o la tabla de enero 2027), no se usan las horas de respaldo
  // (consejo, 22 dic)
  const conCartelera = (venue, n) => { const f = n || night(0); try { return [0, 1, 2, 3, 4, 5, 6].some((d) => (progHoras(venue, f.y, f.m, d) || []).length) || !!horasFijas(venue, f); } catch (e) { return false; } };
  const sinHorarios = (data, n, venue) => !!data && !fromGlosa(data, n).length && !(venue && conCartelera(venue, n));
  // Fuentes de horarios, en orden (acordado con Code 3, 22 dic; Cote, 22 dic: «Lo que está en la cartelera es lo oficial»):
  // 1) la cartelera de Programación (`progHoras(venue, y, m, dow)` de Code 3, [{ time, label }] o null), en mayúsculas como los
  // de la GLOSA; 2) la tabla de enero 2027 (cartelera-2027.js); 3) la GLOSA (o las horas de respaldo si la GLOSA viene vacía)
  const horasDe = (venue, n, dow) => {
    if (!venue) return null;
    // los viernes de Frida de enero 2027: la tabla de Cote manda también sobre Programación (Cote por Code 0, 22 dic: sin cierre
    // y sin «Karaoke y fiesta»)
    if (manda(venue, n)) return horasFijas(venue, n);
    let p = null;
    try { p = progHoras(venue, n.y, n.m, dow); } catch (e) { p = null; }
    if (Array.isArray(p) && p.length) return p.filter((x) => x && x.time && x.label).map((x) => ({ time: clean(x.time, 10), label: clean(x.label, 60).toUpperCase() }));
    return horasFijas(venue, n); // enero 2027: los horarios de la cartelera mandan (Cote por Code 0, 21 dic)
  };
  // La fiesta no se anuncia (Cote por Code 0, 22 dic: «Prefiero que no se anuncie la fiesta»): ningún bloque del horario cuya
  // actividad diga «fiesta» se muestra en nada (Sala, pantallas, GC en vivo, «A continuación», cartelera, pv.html), venga de
  // Programación, de la tabla de enero, de la GLOSA o del respaldo (la GLOSA no se toca). «Karaoke y fiesta» pasa a «Karaoke
  // interactivo», como Cote lo dejó en el respaldo de Frida (22 dic)
  const sinFiestas = (hs) => hs
    .map((x) => (/^\s*karaoke y fiesta\s*$/i.test(x.label) ? { ...x, label: x.label === x.label.toUpperCase() ? 'KARAOKE INTERACTIVO' : 'Karaoke interactivo' } : x))
    .filter((x) => !/fiesta/i.test(x.label));
  const hoursOf = (data, dow, n, venue) => {
    let list = horasDe(venue, n || night(0), dow);
    if (list) { /* listo */ } else if (venue && sinHorarios(data, n, venue)) { try { list = horasRespaldo(venue, dow) || []; } catch (e) { list = []; } }
    else {
      list = fromGlosa(data, n)
        .filter((x) => plain(x.dia).replace(/S$/, '') === DAYS[dow].replace(/S$/, ''))
        .map((x) => ({ time: clean(x.hora, 10), label: clean(x.actividad, 60) }))
        .filter((x) => x.time && x.label);
    }
    return sinFiestas(list.map((x) => ({ ...x, label: conJuegos(venue, dow, x.label) }))); // «Noche/Tarde de juegos» (Cote, 28 nov)
  };
  // El show sin «Noche/Tarde de juegos» ni «Karaoke» (ej. «NOCHE DE JUEGOS + DOBLE DE GEORGE MICHAEL» → «DOBLE DE GEORGE
  // MICHAEL»): es lo que se anuncia como show en los juegos (orden de Code 0, pedido de Cote, 3 dic)
  const soloShow = (show) => clean(String(show || '').split(/\s*\+\s*/).filter((p) => !/^(NOCHE|TARDE) DE JUEGOS$|^KARAOKE$/.test(up(p))).join(' + '), 160);
  // Hoy en la cartelera de la GLOSA, al instante (sin esperar a Google): los bloques y el show de la noche en curso con lo
  // último leído; si está viejo, se relee por detrás. null si todavía no se ha podido leer nunca. Lo usa el «A continuación»
  // de los juegos y la vista «Show» (agenda.js), para que digan lo mismo que la sala light (Cote, 3 dic: «es necesario que
  // todos los juegos siempre vayan leyendo lo que viene en la cartelera, en el show»)
  // La Fiesta de las 00:30 de Kennedy (viernes y sábados) esa misma noche (Cote por Code 0, 22 dic: no se anuncia antes, pero esa
  // noche sí sale en el GC en vivo y el «A continuación»): si los horarios que mandan (la cartelera de Programación de Code 3)
  // no la traen, se toma de la tabla de enero (cartelera-2027.js) solo para la noche en curso; el orden de las fuentes no cambia
  const conFiestaNoche = (venue, n, hs) => hs; // ya no se agrega (Cote por Code 0, 22 dic: «Prefiero que no se anuncie la fiesta»)
  const hoyOf = (venue) => {
    const c = glosa[venue];
    if (!c || Date.now() - c.at >= GLOSA_MS) readGlosa(venue).catch(() => {});
    const data = c && c.data;
    const today = night(0);
    if (pausa(venue, today)) return { blocks: [], show: '', showSolo: '', showFoto: '', fijo: true }; // en pausa: nada (Cote, 22 dic)
    const fijas = horasDe(venue, today, today.dow);
    // enero 2027: la tabla de Cote manda aunque la GLOSA no se haya leído (y un día sin actividades queda vacío, sin caer
    // al texto pegado de noviembre: `fijo` le dice a agenda.js que use esto)
    if (!data && fijas) { const no = conNoche(venue, today, ''); return { blocks: conFiestaNoche(venue, today, fijas), show: no.show, showSolo: no.sub, showFoto: '', fijo: true }; }
    if (!data) return null;
    const { show, sub } = nocheOf(data, today, venue);
    return { blocks: conFiestaNoche(venue, today, hoursOf(data, today.dow, null, venue)), show, showSolo: sub, showFoto: fotoDe(venue, today, show).foto, fijo: !!fijas }; // la misma foto del GC (Cote, 14 dic: «tal cual sale en el GC. Sin círculo»)
  };
  // GC en vivo (aprobado por Cote, 14 dic): la foto de cada show sale de los flyers de Rodrigo (la recorta Code 2) y el GC la
  // elige por la fecha de la noche y el local. Archivos en public/gc-vivo/foto/ (la foto del GC, con el haz de luz ya
  // incluido) y public/gc-vivo/circ/ (la miniatura redonda de la pastilla «A continuación»), con el nombre
  // AAAA-MM-DD_<local>[_<show>].png; <local>: kennedy o mercado-kennedy, frida o frida-kahlo, tobalaba. Sin archivo, sin foto.
  const GCV_DIR = process.env.GC_VIVO_DIR || path.join(__dirname, 'public', 'gc-vivo'); // GC_VIVO_DIR: solo para las pruebas
  const GCV_ALIAS = { kennedy: ['kennedy', 'mercado-kennedy'], frida: ['frida', 'frida-kahlo'], tobalaba: ['tobalaba'] };
  let gcv = { at: 0, foto: [], circ: [] };
  // En las pruebas las fotos están en otra carpeta: se entregan desde ahí (en el sitio las entrega la carpeta public/)
  if (process.env.GC_VIVO_DIR) app.get('/gc-vivo/:d/:f', (req, res) => (/^(foto|circ)$/.test(req.params.d) ? res.sendFile(path.join(GCV_DIR, req.params.d, path.basename(req.params.f))) : res.sendStatus(404)));
  const gcvLs = (d) => {
    try {
      return fs.readdirSync(path.join(GCV_DIR, d)).filter((f) => /\.(png|webp|jpe?g)$/i.test(f)).sort()
        .map((f) => ({ f, v: Math.floor(fs.statSync(path.join(GCV_DIR, d, f)).mtimeMs / 1000) }));
    } catch (e) { return []; }
  };
  // Si el archivo trae el nombre del show (AAAA-MM-DD_<local>_<show>.png) y no calza con el show de ese día, no va la foto
  // (consejo, 21 dic: una foto de un show que cambió no debe salir con el show nuevo). Se compara sin tildes ni mayúsculas y
  // sin «tributo a / doble de / banda / especial» ni palabras chicas. Consejo, 22 dic: todas las palabras del archivo tienen
  // que estar, exactas (no basta con que una empiece con la otra: «juanes» no es «Juan Gabriel»), en el nombre del show sin el
  // intérprete («doble-de-luis-miguel» no calza con «Doble de Luis Fonsi (Luis Miguel Pérez)»)
  const GCV_CHICAS = new Set(['tributo', 'a', 'doble', 'de', 'del', 'banda', 'especial', 'el', 'la', 'los', 'las', 'the', 'y', 'e', 'en', 'and']);
  const gcvPal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && !GCV_CHICAS.has(w));
  const gcvCalza = (archivo, show) => {
    const f = gcvPal(archivo);
    if (!f.length) return true; // el archivo no trae nombre de show
    const sNom = gcvPal(String(show || '').replace(/\([^()]*\)|"[^"]*"/g, ' ')); // sin el intérprete
    // Tolerancia chica para un error de tipeo de la GLOSA entre «i» e «y» («GYPSY» por «GIPSY»; consejero de sistemas, ronda
    // 5): solo en palabras de 4 letras o más y con la palabra entera igual
    const iy = (w) => w.replace(/y/g, 'i');
    const sTol = sNom.map(iy);
    return f.every((w) => sNom.includes(w) || (w.length >= 4 && sTol.includes(iy(w))));
  };
  const gcvAvisado = new Set();
  const fotoDe = (venue, n, show) => {
    if (Date.now() - gcv.at > 60e3) gcv = { at: Date.now(), foto: gcvLs('foto'), circ: gcvLs('circ') };
    const fecha = `${n.y}-${String(n.m).padStart(2, '0')}-${String(n.d).padStart(2, '0')}`;
    const ok = (x) => (GCV_ALIAS[venue] || []).some((a) => x.f.startsWith(`${fecha}_${a}.`) || (x.f.startsWith(`${fecha}_${a}_`) && gcvCalza(x.f.slice(`${fecha}_${a}_`.length).replace(/\.[a-z]+$/i, ''), show)));
    const url = (d, x) => (x ? `/gc-vivo/${d}/${encodeURIComponent(x.f)}?v=${x.v}` : '');
    const foto = url('foto', gcv.foto.find(ok));
    // Hay foto de ese día y local, pero no calza con el show: aviso en el registro del servidor (una vez por show y archivo)
    if (!foto && show) {
      for (const x of gcv.foto) {
        const a = (GCV_ALIAS[venue] || []).find((y) => x.f.startsWith(`${fecha}_${y}_`));
        const k = `${x.f}|${show}`;
        if (a && !gcvAvisado.has(k)) { gcvAvisado.add(k); console.warn(`[gc-vivo] ${x.f} no calza con el show «${show}» (${venue} ${fecha}); revisar el nombre en la GLOSA o en el archivo`); }
      }
    }
    return { foto, circ: url('circ', gcv.circ.find(ok)) || foto };
  };
  // Noches sin show (Cote, 14 dic): la noche de juegos lleva a Gonzalo («en el GC de noche de juegos o tarde de juegos tiene
  // que aparecer el Gonzalo») y la de karaoke el micrófono («el GC del karaoke tiene que tener el microfonito también»).
  // Archivos foto/juegos.png y foto/karaoke.png (o juegos_<local>.png, karaoke_<local>.png para uno solo); los recorta Code 2
  const fotoNoche = (venue, show, n) => {
    const f = fotoDe(venue, n, show);
    if (f.foto || soloShow(show)) return f;
    const tipo = /JUEGOS/.test(up(show)) ? 'juegos' : /KARAOKE/.test(up(show)) ? 'karaoke' : '';
    if (!tipo) return f;
    const x = gcv.foto.find((y) => (GCV_ALIAS[venue] || []).some((a) => y.f.startsWith(`${tipo}_${a}.`))) || gcv.foto.find((y) => /^[^_]+\./.test(y.f) && y.f.startsWith(`${tipo}.`));
    const foto = x ? `/gc-vivo/foto/${encodeURIComponent(x.f)}?v=${x.v}` : '';
    return { foto, circ: foto };
  };
  // Lo que ven pantallas y celulares: show de hoy, lo que viene esta noche y la semana
  // La foto de un día de la semana o del mes: la del show; «Noche/Tarde de juegos (en <local>)» sin foto propia, la de Gonzalo
  const fotoDia = (venue, show, n) => fotoNoche(venue, /^(NOCHE|TARDE) DE JUEGOS( EN .*)?$/.test(up(show)) ? 'NOCHE DE JUEGOS' : show, n).foto;
  async function cartelera(venue) {
    const g = await readGlosa(venue);
    const data = g.data;
    const today = night(0);
    // Un día cerrado (Programación) no sale en la cartelera: ni «CERRADO», ni horarios, ni show (Cote por Duet, 19 dic: «te dije que
    // no dijera cerrado, que no saliera simplemente. El local funciona en la mañana. En la tarde. Pero no funciona en la noche»)
    const cerr = (n) => { if (sinActividad(venue, n) || pausa(venue, n)) return true; // en pausa: no se publica (Cote, 22 dic)
      try { return !!cerradoDe(venue, n); } catch (e) { return false; } };
    const hoyCerrado = cerr(today);
    const blocks = hoyCerrado ? [] : conFiestaNoche(venue, today, hoursOf(data, today.dow, null, venue));
    const nowMin = minutesNow();
    // «Cierre» queda en la lista de horarios, pero nunca se anuncia como «Ahora» ni «A continuación»; «Música» tampoco
    // como «A continuación» (igual que SILENT en agenda.js; consejo, 21 dic)
    const callado = (b, re) => re.test(plain(b.label));
    const next = blocks.find((b) => { const t = toMin(b.time); return t != null && t > nowMin && !callado(b, /^(CIERRE|MUSICA)\b/); }) || null;
    const lastIn = [...blocks].reverse().find((b) => { const t = toMin(b.time); return t != null && t <= nowMin; }) || null;
    const current = lastIn && !callado(lastIn, /^CIERRE\b/) ? lastIn : null;
    // La Fiesta de las 00:30 de los viernes y sábados de Kennedy no se anuncia antes (Cote y Code 2 por Code 0, 22 dic): no sale en
    // «Próximos shows» ni en los horarios de la información (GC light, pv, lv). Esa misma noche, el GC en vivo y el
    // «A continuación» sí la muestran cuando toca (current y next se calculan con todos los bloques)
    // Regla confirmada por Code 0 (22 dic): el horario del día y «Próximos shows» nunca la muestran, ni de día ni esa misma
    // noche (antes, ya empezada, salía en «Horarios de hoy»); solo «Ahora»/«A continuación» y el GC en vivo, esa noche
    const sinFiesta = (n, hs) => (venue === 'kennedy' && (n.dow === 5 || n.dow === 6) ? hs.filter((b) => !/^FIESTA\b/.test(plain(b.label))) : hs);
    // «Próximos shows» (Cote por Code 0, 22 dic; antes «Esta semana»): las PRÓXIMAS 2 SEMANAS, hoy y los 13 días siguientes
    // (14 días de calendario), con los días que tienen actividades. Antes (27 nov) eran los próximos seis días con actividades
    const week = [];
    for (let i = 0; i < 14; i++) {
      const n = night(i);
      // Solo el mes en curso, hasta que Cote diga (Cote por Duet, 19 dic: «Todavía no hay que mostrar enero»); antes (27 nov)
      // la semana seguía con los primeros días del mes siguiente
      if (n.m !== today.m && process.env.CARTELERA_MES_SIGUIENTE !== '1') break; // CARTELERA_MES_SIGUIENTE=1 (en Render) lo vuelve a mostrar
      if (cerr(n)) continue; // el día cerrado no sale (antes, 19 dic, salía «CERRADO»)
      const hours = sinFiesta(n, hoursOf(data, n.dow, n, venue));
      let show = showOf(data, n, venue);
      // Nunca un día sin nombre, con «Cierre» ni con un bloque suelto (consejero de sistemas, ronda 5): sin show y sin una
      // actividad principal (solo Música, Previa, Karaoke, Fiesta, Cierre o «Show»/«Especial»/«Dobles»), va el nombre oficial de
      // la noche (cartelera-2027.js, enero 2027); si solo hay Música y Cierre, el día no sale en «Próximos shows». Fuera de enero, un
      // día sin show con solo un bloque «Show» sigue saliendo con ese nombre (no hay nombre oficial de la noche)
      const hay = (re) => hours.some((b) => !re.test(plain(b.label)));
      if (!show && !hay(/^(MUSICA|PREVIA|KARAOKE|FIESTA|CIERRE|SHOW|TRIBUTO|ESPECIAL|DOBLES)$|^(MUSICA|PREVIA|KARAOKE|FIESTA|CIERRE)\b/)) show = nocheDe(venue, n) ? nombreNoche(venue, n.dow) : '';
      if (!show && !hay(/^(MUSICA|CIERRE)\b/)) continue;
      // solo y foto: el show sin «Noche de juegos +» y su foto del GC en vivo, para la semana como GC en la vertical (Cote, 14 dic)
      week.push({ day: DAYS[n.dow], date: n.d, month: n.m, today: i === 0, show, hours, solo: soloShow(show), foto: fotoDia(venue, show, n) });
    }
    // Cartelera del mes (lo que queda desde hoy), para la pantalla vertical de la sala light
    // el día con su tilde («SÁBADO 16», «MIÉRCOLES 13»), aunque la planilla lo escriba sin ella (consejo ronda 6: «Sabado» en la 4ª lámina)
    const tm = tabFor(data, today.m);
    const month = tm ? (tm.cartelera || []).map((r) => ({ day: clean(r.dia, 20).replace(/^S[AÁ]BADO\b/i, 'SÁBADO').replace(/^MI[EÉ]RCOLES\b/i, 'MIÉRCOLES'), date: Number((String(r.dia).match(/(\d+)\s*$/) || [])[1]) || 0, show: showName(r.show) })).map((r) => ({ ...r, show: conNoche(venue, { y: today.y, m: today.m, d: r.date }, conJuegos(venue, new Date(Date.UTC(today.y, today.m - 1, r.date || 1)).getUTCDay(), conTipo(venue, { y: today.y, m: today.m, d: r.date }, r.show))).show }))
      .filter((r) => r.date >= today.d && r.show && !cerr({ y: today.y, m: today.m, d: r.date })).sort((a, b) => a.date - b.date)
      .map((r) => ({ ...r, solo: soloShow(r.show), foto: fotoDia(venue, r.show, { y: today.y, m: today.m, d: r.date }) })) : []; // la cartelera del mes como una suma de GC (Cote, 14 dic)
    const showHoy = hoyCerrado ? '' : showOf(data, today, venue);
    // hoy: la fecha de la noche (va en la etiqueta del GC en vivo); foto y circ: la foto del show de hoy (GC en vivo)
    return { venue, name: VENUES[venue], show: showHoy, showSolo: soloShow(showHoy), hoy: { dow: today.dow, d: today.d, m: today.m }, ...fotoNoche(venue, showHoy, today), blocks: sinFiesta(today, blocks), current, next, week, month, at: g.at, error: g.error, horasRespaldo: sinHorarios(data, null, venue) };
  }

  // ---------- GC a mano: como mucho 3 minutos (Cote por Code 0, 22 dic: «tiene que durar máximo 3 minutos») ----------
  // Lo que se pone a mano en el GC de la sala light (panel del local, /cc o la consola) queda como mucho MANUAL_MS; después, o
  // antes si cambia el bloque del horario de esa noche, vuelve solo al GC automático (la información que va cambiando, y la
  // sala de juegos los días que hay). Lo hace el servidor (cada 5 s) y avisa a las pantallas. LIGHT_MANUAL_MS: solo pruebas
  const MANUAL_MS = Number(process.env.LIGHT_MANUAL_MS) > 0 ? Number(process.env.LIGHT_MANUAL_MS) : 3 * 60e3;
  // El bloque del horario en curso (hora de inicio y nombre), con lo último leído de la GLOSA (o la tabla de enero)
  const bloqueDe = (v) => {
    try {
      const today = night(0);
      const blocks = (sinActividad(v, today) || pausa(v, today) || cerradoDe(v, today)) ? [] : hoursOf((glosa[v] || {}).data || null, today.dow, null, v);
      const nowMin = minutesNow();
      const b = [...blocks].reverse().find((x) => { const t = toMin(x.time); return t != null && t <= nowMin; });
      return b ? `${b.time} ${b.label}` : '';
    } catch (e) { return ''; }
  };
  const ponManual = (v) => { db.lights[v].manual = { at: Date.now(), bloque: bloqueDe(v) }; };
  const restaManual = (l) => (l && l.manual ? Math.max(0, l.manual.at + MANUAL_MS - Date.now()) : 0);
  function vencerManual() {
    let cambio = false;
    for (const v of Object.keys(db.lights || {})) {
      const l = db.lights[v];
      if (!l || !l.manual) continue;
      if (Date.now() - l.manual.at < MANUAL_MS && bloqueDe(v) === l.manual.bloque) continue;
      l.manual = null; l.stage = 'info'; l.stageAt = 0; l.video = false;
      cambio = true;
    }
    if (cambio) { save(); aviso(); alCambiar(); }
  }
  setInterval(vencerManual, Math.min(5000, Math.max(250, MANUAL_MS / 4))).unref();

  // ---------- Estado ----------
  const respaldoHoras = (v) => { const d = (glosa[v] || {}).data; return sinHorarios(d, null, v); };
  const pub = (v) => {
    const l = db.lights[v];
    // fondo: con el botón «FONDO KENNEDY», el video horizontal del local en lugar del GC (pedido de Cote, 27 nov)
    // sala: hoy hay sala de juegos (no simulada) de este local; el GC Light muestra el GC de la sala de juegos toda la
    // noche, enganchado a su QR (pedido de Cote, 27 nov: «tener que cambiarlo en OBS es una lata»)
    return l ? { open: true, id: l.id, venue: v, name: VENUES[v], title: `Sala light · ${VENUES[v]}`, stage: l.stage, text: l.text || '', video: !!l.video, players: Object.keys(l.players).length, sala: !!salaManda(v), salaHoy: !!salaDe(v), fondo: fondoDe(v), fondoVideo: fondoVid(v), horasRespaldo: respaldoHoras(v), manualMs: restaManual(l) } : { open: false, venue: v, name: VENUES[v], sala: !!salaManda(v), salaHoy: !!salaDe(v), fondo: fondoDe(v) };
  };
  // Sin ?local= devuelve la lista de las salas light abiertas (y, por compatibilidad, la primera)
  app.get('/api/light', (req, res) => {
    if (VENUES[req.query.local]) return res.json(pub(req.query.local));
    const open = Object.keys(db.lights).filter((v) => db.lights[v]).map(pub);
    res.json({ ...(open[0] || { open: false }), lights: open });
  });
  app.get('/api/light/cartelera', async (req, res) => {
    // Pública (solo lectura): la página web krbstage.cl la usa para mostrar la cartelera de cada local
    res.set('Access-Control-Allow-Origin', '*');
    const v = VENUES[req.query.local] ? req.query.local : (Object.keys(db.lights).find((k) => db.lights[k]) || '');
    if (!v) return fail(res, 404, 'No hay una sala light abierta');
    res.json(await cartelera(v));
  });
  app.post('/api/light', requireLocal, (req, res) => {
    const venue = String((req.body || {}).venue || (req.body || {}).local || '');
    if (!VENUES[venue]) return fail(res, 400, 'Elige el local');
    if (db.lights[venue]) return res.json(pub(venue)); // ya estaba abierta: se entra a la misma
    db.lights[venue] = { id: `L${crypto.randomBytes(4).toString('hex')}`, venue, stage: 'info', players: {}, created: Date.now() };
    save();
    karaoke.refreshVenue(venue);
    res.json(pub(venue));
  });
  app.post('/api/light/stage', requireLocal, (req, res) => {
    const b = req.body || {};
    const v = String(b.local || '');
    const show = String(b.show || '');
    if (!db.lights[v]) return fail(res, 404, 'No hay una sala light abierta en este local');
    // «Sala de juegos» (días con sala de juegos en el local): el GC Light vuelve a mostrar la sala de juegos
    if (show === 'sala') { db.lights[v].stageAt = 0; db.lights[v].manual = null; save(); aviso(); alCambiar(); return res.json(pub(v)); }
    if (!STAGES.includes(show)) return fail(res, 400, 'Opción no válida');
    // Los días con sala de juegos, el botón que se toca manda en el GC (gana lo último que se tocó; ver salaManda en server.js)
    db.lights[v].stageAt = Date.now();
    // GC personalizable: el texto que se escribe en el panel (queda guardado para volver a usarlo)
    if (b.text != null) db.lights[v].text = clean(b.text, 120);
    if (show === 'custom' && !db.lights[v].text) return fail(res, 400, 'Escribe el texto del GC personalizable');
    db.lights[v].stage = show;
    if (show === 'info') db.lights[v].manual = null; // el automático no vence
    else ponManual(v); // a mano: como mucho 3 minutos (Cote por Code 0, 22 dic)
    db.lights[v].video = false; // cambiar el GC apaga el switch «Video cartelera» (pedido de Cote, 21 nov)
    save();
    if (show === 'karaoke' || show === 'qr') karaoke.refreshVenue(v);
    aviso(); // las pantallas cambian al instante
    alCambiar(); // y los celulares de la sala de juegos (pueden pedir canciones con el karaoke de la sala light en pantalla)
    res.json(pub(v));
  });
  // Switch «Video cartelera» (pedido de Cote, 21 nov): deja puesto en la pantalla vertical del local (versión completa y
  // liviana) el video de la cartelera que está subido, hasta que alguien cambie el GC desde la sala light
  app.post('/api/light/video', requireLocal, (req, res) => {
    const b = req.body || {};
    const v = String(b.local || '');
    if (!db.lights[v]) return fail(res, 404, 'No hay una sala light abierta en este local');
    db.lights[v].video = !!b.on;
    save();
    aviso();
    res.json(pub(v));
  });

  // ---------- Público: entrar desde el celular ----------
  app.get('/api/light/:id', (req, res) => {
    const l = byId(req.params.id);
    if (!l) return fail(res, 404, 'Esta sala ya terminó');
    res.json({ ...pub(l.venue), places: karaoke.placesFor(l.venue), insta: insta.handleOf(l.venue) });
  });
  app.post('/api/light/:id/join', (req, res) => {
    const l = byId(req.params.id);
    if (!l) return fail(res, 404, 'Esta sala ya terminó');
    const b = req.body || {};
    const token = typeof b.token === 'string' ? b.token : '';
    let pl = l.players[token];
    if (!pl) {
      const first = clean(b.name, 20).toLocaleUpperCase('es');
      const last = clean(b.surname, 25).toLocaleUpperCase('es');
      if (!first || !last) return fail(res, 400, 'Escribe tu nombre y tu apellido');
      const places = karaoke.placesFor(l.venue);
      const place = places.find((x) => x === String(b.place || '').trim()) || '';
      if (places.length && !place) return fail(res, 400, 'Elige el lugar donde estás');
      const t = crypto.randomBytes(9).toString('hex');
      pl = l.players[t] = { name: `${first} ${last}`, place };
      save();
      return res.json({ token: t, name: pl.name, place: pl.place });
    }
    res.json({ token, name: pl.name, place: pl.place });
  });

  // Para el karaoke: quién es el participante y de qué local es la sala; qué locales consultar en Google
  const last = {};
  // Releer la GLOSA de todos los locales ahora, sin esperar los 2 minutos (después de que Programación escribe en ella), y
  // avisar a las pantallas para que pidan la cartelera nueva. Si ya hay una lectura en curso, se lee otra al terminar.
  function releer() {
    return Promise.all(Object.keys(GLOSA).map((v) => {
      const antes = leyendo[v] || Promise.resolve();
      const q = antes.catch(() => {}).then(() => leerGlosa(v, glosa[v])).finally(() => { if (leyendo[v] === q) leyendo[v] = null; });
      leyendo[v] = q;
      return q;
    })).then(() => { aviso(); });
  }
  return {
    releer,
    pubOf: pub, // para la consola general
    carteleraOf: cartelera,
    // Show de cada día de un mes tal como lo dice la GLOSA (lo último leído; lo usa Programación, Cote 4 dic): { día: texto }
    async showsMes(venue, y, m) {
      if (!GLOSA[venue]) return null;
      const c = await readGlosa(venue);
      const t = c && c.data ? tabFor(c.data, m) : null;
      if (!t) return null;
      const o = {};
      for (const r of t.cartelera || []) { const d = Number((String(r.dia).match(/(\d+)\s*$/) || [])[1]); if (d && clean(r.show, 160)) o[d] = clean(r.show, 160); }
      return o;
    },
    // Horarios de un mes tal como los dice la GLOSA (Cote, 15 dic: «la página de programación del sitio se tiene que regir
    // siempre por mis horarios… si no se actualiza solo, hay que hacer que se actualice solo»): [{ dia, hora, actividad }]
    // de la pestaña de ese mes, con «Noche/Tarde de juegos» igual que en la Sala. null si la GLOSA no se ha podido leer o
    // esa pestaña no trae horarios propios (no se rellenan con los de otro mes ni con los de respaldo)
    async horariosMes(venue, y, m) {
      if (!GLOSA[venue]) return null;
      const c = await readGlosa(venue);
      if (!c || !c.data) return null;
      const t = tabFor(c.data, m);
      const lista = t && Array.isArray(t.horarios) && t.horarios.length ? t.horarios
        : (monthOf(c.data) === m && Array.isArray(c.data.horarios) ? c.data.horarios : []);
      const out = lista.map((x) => {
        const dow = DAYS.findIndex((d) => d.replace(/S$/, '') === plain(x.dia).replace(/S$/, ''));
        return { dia: plain(x.dia), hora: clean(x.hora, 10), actividad: conJuegos(venue, dow, clean(x.actividad, 60)) };
      }).filter((x) => x.dia && x.hora && x.actividad);
      return out.length ? out : null;
    },
    hoyOf, // bloques y show de hoy desde la GLOSA, para el «A continuación» de los juegos (agenda.js)
    findPlayer: (sid, token) => { const l = byId(sid); return l ? l.players[token] || null : null; },
    venueOf: (sid) => { const l = byId(sid); return l ? l.venue : ''; },
    // Mientras el karaoke o el QR con la lista están en pantalla, se lee la lista cada 3 s; si no, cada ~15 s
    pollVenues: () => Object.keys(db.lights).filter((v) => {
      const l = db.lights[v];
      if (!l) return false;
      if (l.stage === 'karaoke' || l.stage === 'qr' || Date.now() - (last[v] || 0) > 15000) { last[v] = Date.now(); return true; }
      return false;
    }),
  };
};
