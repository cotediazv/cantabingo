// Programación KRB (Code 3, pedido de Cote, 23 nov): plataforma aparte, solo para Cote, para armar la cartelera y los
// turnos de cada mes marcando alternativas, y sacar los 3 archivos de siempre (Cartelera, Turnos Entretención, Turnos
// Cámaras y Editores) y el bloque de la hoja TURNOS de la GLOSA, que se envía a la GLOSA con un script.
// Es independiente de los juegos: su propia página (/programacion), su propia clave (PROG_USER y PROG_PASS en Render;
// mientras no estén, sirve la del moderador) y sus propios datos (programacion.json, junto a los datos de la sala).
// Los montos y los nombres del equipo se guardan solo en los datos, nunca en este repositorio (es público).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');

const LOCALES = ['MK', 'TOB', 'FRIDA'];
const NOMBRE_LOCAL = { MK: 'Mercado Kennedy', TOB: 'Tobalaba', FRIDA: 'Frida Kahlo' };
const INSTAGRAM = { MK: 'www.instagram.com/krbstage', TOB: 'www.instagram.com/krbstage3', FRIDA: 'www.instagram.com/krbstage4' };
// Qué días abre cada local (0 = domingo … 6 = sábado)
const ABRE = { MK: [4, 5, 6], TOB: [5], FRIDA: [5, 6, 0] };
const CERRADOS = ['24-12', '25-12', '31-12', '1-1']; // los mismos de llenarMes
const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const MES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const titulo = (s) => s.charAt(0) + s.slice(1).toLowerCase();
// Tipos de show y cómo se escriben en la cartelera y en la GLOSA (criterios de los nombres de show)
const TIPOS = {
  standup: 'Stand Up', piano: 'Piano Man', tributo: 'Tributo', doble: 'Doble', bingo: 'Noche o tarde de juegos', otro: 'Especial u otro',
};
const ROLES = ['dj', 'extra', 'cantante', 'cantantex', 'animador', 'animadorx', 'camH', 'camHx', 'camV', 'camVx', 'editor', 'editorx'];
// Turnos extra (la persona entre paréntesis): Cote los paga de su bolsillo y el monto se ve caso a caso, siempre a mano
// (Cote, 28 nov: «que siempre pide el monto a mano»; «Nunca pasa» que un extra no se pague)
const EXTRAS = ['extra', 'cantantex', 'animadorx', 'camHx', 'camVx', 'editorx'];
const XKEYS = ['cantantex', 'animadorx', 'camHx', 'camVx', 'editorx'];
// Los pasos del asistente para prellenar el mes, en el orden que pidió Cote (23 nov)
const PASOS = [
  { id: 'Oscar', nombre: 'Oscar', tipo: 'fijo' }, { id: 'Fer', nombre: 'Fer', tipo: 'fijo' },
  { id: 'mati', nombre: 'Matías', tipo: 'viernes' }, { id: 'dispPriss', nombre: 'Priss', tipo: 'disp' }, { id: 'dispKony', nombre: 'Kony', tipo: 'disp' },
];
const AREA = { dj: 'dj', extra: 'ent', cantante: 'ent', cantantex: 'ent', animador: 'ent', animadorx: 'ent', editorx: 'edi', camH: 'camH', camHx: 'camH', camV: 'camV', camVx: 'camV', editor: 'edi' };
const SIN_PAGO = ['COTE']; // Cote, 23 nov: «todo lo que sea Cote no se anota»
const ROL_TARIFA = { dj: 'ent', extra: 'ent', cantante: 'ent', cantantex: 'ent', animador: 'ent', animadorx: 'ent', editorx: 'edi', camH: 'cam', camHx: 'cam', camV: 'cam', camVx: 'cam', editor: 'edi' };

const pad = (n) => String(n).padStart(2, '0');
const plain = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
const clean = (s, n = 80) => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const parse = (f) => { const [y, m, d] = f.split('-').map(Number); return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
const addDays = (f, n) => { const x = parse(f); const t = new Date(Date.UTC(x.y, x.m - 1, x.d + n)); return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
// Semana de lunes a domingo (para separar con una línea en blanco)
const semana = (f) => { const x = parse(f); return addDays(f, -((x.wd + 6) % 7)); };
const cerradoFijo = (f) => { const x = parse(f); return CERRADOS.includes(`${x.d}-${x.m}`); };

module.exports = function programacion({ app, dir, glosaShows = null, glosaHorarios = null, alEnviarGlosa = () => {} }) {
  const FILE = process.env.PROG_FILE || path.join(dir, 'programacion.json');
  let P = {};
  try { P = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* primera vez */ }
  // Foto del último envío de cada mes: la de la GLOSA de verdad o, con la «GLOSA de prueba» activa, la de la copia
  function fotosGlosa() { if (P.glosa.prueba && P.glosa.prueba.activa && P.glosa.prueba.url) return (P.glosa.prueba.enviado ||= {}); return (P.glosa.enviado ||= {}); }
  P.ajustes ||= {}; P.dias ||= {}; P.personas ||= []; P.tarifas ||= []; P.horarios ||= {}; P.glosa ||= {}; P.asist ||= {};
  P.horariosGlosa ||= {}; // 'AAAA-MM' -> { MK, TOB, FRIDA }: los horarios de cada mes como los dice la GLOSA (15 dic)
  P.horariosCartelera ||= {}; // 'AAAA-MM' -> { MK, TOB, FRIDA }: los de la nota de la cartelera de ese mes, que mandan (22 dic)
  // Semana tipo (criterio de noviembre que dijo Cote, 23 nov): con qué se prellena cada día y local. Cote la confirma o
  // la cambia al empezar cada mes. Solo nombres cortos; los montos nunca van aquí.
  P.plantilla ||= {
    '4|MK': { dj: 'Oscar', cantante: 'Fer', animador: 'Gonzalo', camH: 'Caro', camHx: 'Fer', camV: 'Liza', editor: 'Meni' },
    '5|MK': { dj: 'Fer', camV: 'Guille', camNota: '22:30', editor: 'Meni' },
    '5|TOB': { dj: 'Oscar', cantante: 'Andrés', animador: 'Gonzalo', camH: 'Andrés', camV: 'Vero', editor: 'Vero' },
    '5|FRIDA': { dj: 'Nico', camH: 'Caro', camV: 'Guille', camNota: '21 a 22', editor: 'Vero' },
    '6|MK': { dj: 'Oscar', cantante: 'Fer', camV: 'Guille', editor: 'Meni' },
    '6|FRIDA': { dj: 'Nico', camH: 'Caro', camV: 'Vero', editor: 'Meni' },
    '0|FRIDA': { dj: 'Nico', cantante: 'Gonzalo', camH: 'Guille', camV: 'Liza', editor: 'Meni' },
  };
  if (!P.glosa.clave) P.glosa.clave = crypto.randomBytes(12).toString('hex');
  // Una sola vez (orden de Code 0, pedido de Cote, 21 dic): los jueves de enero 2027 en Kennedy van cerrados y ese día no
  // se paga. Se cierran el 7, 14, 21 y 28 en Mercado Kennedy, sin las personas de esos turnos (la GLOSA ya quedó en cero)
  P.unaVez ||= {}; P.cierresFijos ||= [];
  // Una sola vez (orden de Code 0, regla de Cote, 22 dic: «Lo que está en la cartelera que te envié es lo oficial. El resto,
  // todo tiene que cambiar en base a eso»): los horarios de enero 2027 de la cartelera oficial de Cote, con el sábado de
  // Kennedy; la fiesta de las 00:30 de Kennedy se hace, pero no se anuncia
  // Tildes de los nombres (Code 0, 22 dic: «salvo las tildes: Matías y Miguel Ángel, sí corrígelas»). Se corrigen al partir y
  // después de cada nota, para que pegar de nuevo la nota sin tildes no las borre; respeta las mayúsculas
  const TILDES = [[/\bMatias\b/gi, 'Matías'], [/\bMiguel Angel\b/gi, 'Miguel Ángel']];
  function ponerTildes() {
    for (const [f, d] of Object.entries(P.dias)) {
      if (!f.startsWith('2027-01')) continue; // solo los shows de enero 2027, la orden de Code 0
      for (const c of Object.values(d || {})) {
        if (!c || !c.show) continue;
        for (const k of ['nombre', 'artista']) { // `persona` (a quién se paga) no se toca; el pago compara sin tildes
          if (typeof c.show[k] !== 'string') continue;
          for (const [re, bien] of TILDES) c.show[k] = c.show[k].replace(re, (m) => (m === m.toUpperCase() ? bien.toUpperCase() : bien));
        }
      }
    }
  }
  ponerTildes();
  // Bandas de los tributos de Kennedy en enero 2027 (Code 0 por Cote, 22 dic: «para que el GC y las pantallas digan lo
  // mismo que los flyers»). Solo si el tributo es ese y no tiene banda escrita; se pone una vez al partir y en las celdas que reescribe cada nota
  const BANDAS_ENE27 = { '2027-01-02': ['Aerosmith', 'Crazy'], '2027-01-09': ['Julieta Venegas', 'Danna Sánchez & Kararock Band'], '2027-01-16': ['Creedence', 'Creedence Show'], '2027-01-23': ['Cranberries', 'Frutos Rojos'], '2027-01-30': ['Gipsy Kings', 'Calle Flamenca'] };
  // `solo`: las celdas que acaba de escribir una nota (así, si Cote la borra a mano en la página, no se vuelve a escribir)
  function ponerBandas(solo) {
    for (const [f, [tributo, banda]] of Object.entries(BANDAS_ENE27)) {
      if (solo && !solo.has(`${f}|MK`)) continue;
      const sh = ((P.dias[f] || {}).MK || {}).show;
      if (sh && sh.tipo === 'tributo' && plain(sh.nombre) === plain(tributo) && !sh.artista) sh.artista = banda;
    }
  }
  if (!P.unaVez.bandasEnero27) { ponerBandas(); P.unaVez.bandasEnero27 = true; }
  // «Danna» con dos N (Cote por Code 0, 22 dic), también en a quién se paga si figura «Dana Sánchez»
  if (!P.unaVez.dannaEnero27) {
    const sh = ((P.dias['2027-01-09'] || {}).MK || {}).show;
    if (sh) for (const k of ['nombre', 'artista', 'persona']) if (typeof sh[k] === 'string') sh[k] = sh[k].replace(/\bDana S[aá]nchez\b/gi, 'Danna Sánchez');
    P.unaVez.dannaEnero27 = true;
  }
  if (!P.unaVez.horariosEnero27) {
    P.horariosCartelera['2027-01'] = {
      MK: 'Horarios:\n- Viernes: 19:00 Música / 20:30 Previa / 21:00 Especial / 22:00 Karaoke\n- Sábado: 19:00 Música / 20:30 Previa / 21:00 Tributo / 22:00 Karaoke',
      TOB: '"Viernes entretenidos"\n- 18:30 Música / 19:00 Previa / 19:30 Noche de juegos XL / 21:15 Karaoke / 22:30 Cierre',
      FRIDA: 'Horarios:\n- Viernes: 19:00 Música / 19:30 Previa en vivo / 20:00 Karaoke / 21:00 Dobles / 22:00 Karaoke interactivo\n- Sábado «Canta y Gana»: 19:00 Música / 19:30 Previa en vivo / 20:00 Juegos y despecho / 22:00 Karaoke interactivo\n- Domingo «Tarde de juegos»: 13:30 Música / 14:15 Juegos de Frida / 16:15 Cierre',
    };
    P.unaVez.horariosEnero27 = true;
  }
  // «Noche de Divas» no se pone en ningún lado (Cote por Code 0, 22 dic: los viernes de Frida se nombran por su doble o solo
  // «Viernes»): se quita de todo lo que sale de Programación (horarios, shows) y, una vez, de lo ya guardado
  const sinDivas = (t) => (typeof t === 'string' ? t
    .replace(/^([ \t]*)(?:[«"“][ \t]*noche de divas[ \t]*[»"”]|noche de divas)[ \t]*[+:\-–]?[ \t]*/gim, '$1') // «Noche de Divas: Doble de Yuri» → «Doble de Yuri»
    .replace(/[ \t]*(?:[«"“][ \t]*noche de divas[ \t]*[»"”]|noche de divas)[ \t]*(\+[ \t]*)?/gi, ' ')
    .replace(/ +:/g, ':').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]*\+[ \t]*$/gm, '').replace(/^ +| +$/gm, '').trim() : t);
  // Lo que se ve nunca dice «Noche de Divas»; si un show se llamaba solo así, sale «Viernes» (Code 0, 22 dic: «o solo "Viernes"»)
  // y si después de quitarlo queda solo el artista entre comillas o paréntesis, sale el artista sin marcas (consejo)
  const sinMarcasSolo = (t) => { const m = String(t).match(/^\s*["“«(]\s*([^"”»()]+?)\s*["”»)]\s*$/); return m ? m[1] : t; };
  const verDivas = (t) => (/noche de divas/i.test(t || '') ? (sinMarcasSolo(sinDivas(t)) || 'Viernes') : t);
  // Un show que se llama solo «Noche de Divas» y no tiene artista: lo visible dice «Viernes» (si tiene artista, sale el artista)
  const soloDivas = (s) => Boolean(s && /noche de divas/i.test(s.nombre || '') && !sinDivas(s.nombre) && !sinDivas(s.artista || ''));
  // La fiesta no se anuncia (Cote por Code 0, 22 dic: «Prefiero que no se anuncie la fiesta»): en lo que sale de Programación,
  // los bloques cuya actividad es «Fiesta» (por ejemplo «0:30 Fiesta») no se muestran; la GLOSA no se toca
  const esFiesta = (x) => /^\s*(?:\d{1,2}[:.]\d{2}\s+)?fiesta\s*(?:\d{1,2}[:.]\d{2})?\s*$/i.test(x);
  const sinFiesta = (t) => (typeof t === 'string' ? t.split('\n').map((linea) => {
    if (!/fiesta/i.test(linea)) return linea;
    const i = linea.search(/\d{1,2}[:.]\d{2}/);
    if (i < 0) return linea;
    const partes = linea.slice(i).split(/\s*\/\s*/).filter((x) => !esFiesta(x));
    return partes.length ? linea.slice(0, i) + partes.join(' / ') : linea.slice(0, i).replace(/[:\s]+$/, '');
  }).join('\n') : t);
  // Show «Noche de Divas» con artista (cualquier tipo, también doble): lo visible es solo el artista, sin marcas
  const divasArtista = (s) => (s && /noche de divas/i.test(s.nombre || '') && !sinDivas(s.nombre) && sinDivas(s.artista || '') ? sinMarcasSolo(sinDivas(s.artista)) : '');
  const showsSinDivas = (solo) => {
    for (const [f, d] of Object.entries(P.dias)) for (const [l, c] of Object.entries(d || {})) {
      if (solo && !solo.has(`${f}|${l}`)) continue;
      if (!c || !c.show) continue;
      for (const k of ['nombre', 'artista']) {
        if (!/noche de divas/i.test(c.show[k] || '')) continue;
        const t = sinMarcasSolo(sinDivas(c.show[k]));
        // Si el show se llamaba solo así, no se borra sin avisar (consejo): queda como estaba y se avisa para que Cote ponga el doble
        if (t || k === 'artista') c.show[k] = t; else console.warn(`Programación: el show del ${f} en ${l} se llama solo «Noche de Divas»; falta el nombre del doble`);
      }
    }
  };
  if (!P.unaVez.sinDivas) {
    for (const grupo of [P.horariosCartelera, P.horariosGlosa]) for (const mes of Object.values(grupo)) for (const l of Object.keys(mes)) mes[l] = sinDivas(mes[l]);
    for (const l of Object.keys(P.horarios)) P.horarios[l] = sinDivas(P.horarios[l]);
    showsSinDivas();
    P.unaVez.sinDivas = true;
  }
  // Viernes y sábados de Frida corregidos (Cote por Code 0, 22 dic: sin cierre y nunca «Karaoke y fiesta», «nos podemos meter en un
  // problema»): enero ya estaba cargado en el sitio
  if (!P.unaVez.viernesFrida27) {
    const fr = (P.horariosCartelera['2027-01'] || {}).FRIDA;
    if (fr) P.horariosCartelera['2027-01'].FRIDA = fr.split('\n').map((x) => (/^\s*-\s*s[aá]bado\b/i.test(x) ? x.replace(/\s*\/\s*22:00 Karaoke y Fiesta\s*\/\s*00:00 Cierre\s*$/i, ' / 22:00 Karaoke interactivo') : x)).map((x) => (/^\s*-\s*viernes\b/i.test(x) ? '- Viernes: 19:00 Música / 19:30 Previa en vivo / 20:00 Karaoke / 21:00 Dobles / 22:00 Karaoke interactivo' : x)).join('\n');
    P.unaVez.viernesFrida27 = true;
  }
  // Una vez (Code 0, 22 dic: «Tributo, show es lo mismo… Déjalo como "21:00 Tributo"»): enero ya se había cargado en el sitio
  if (!P.unaVez.tributoEnero27) {
    const mk = (P.horariosCartelera['2027-01'] || {}).MK;
    if (mk) P.horariosCartelera['2027-01'].MK = mk.replace('21:00 Show (Tributo)', '21:00 Tributo');
    P.unaVez.tributoEnero27 = true;
  }
  if (!P.unaVez.juevesMkEnero27) {
    for (const f of ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28']) { P.dias[f] ||= {}; P.dias[f].MK = { abierto: false }; (P.cierresFijos ||= []).push(`${f}|MK`); }
    P.unaVez.juevesMkEnero27 = true;
  }
  let timer = null; let pendiente = false;
  const save = () => {
    clearTimeout(timer); pendiente = true;
    timer = setTimeout(() => {
      pendiente = false;
      fs.writeFile(`${FILE}.tmp`, JSON.stringify(P), (err) => { if (!err) fs.rename(`${FILE}.tmp`, FILE, () => {}); });
    }, 300);
  };
  // Si el servidor se apaga (por ejemplo, al publicar) con un cambio recién hecho, se guarda antes de cerrar
  process.on('exit', () => {
    if (!pendiente) return;
    try { fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(P)); fs.renameSync(`${FILE}.tmp`, FILE); } catch (e) { console.error('Programación: no se pudo guardar al salir', e.message); }
  });
  save();

  // ---------- Acceso (clave propia) ----------
  const USER = process.env.PROG_PASS ? (process.env.PROG_USER || 'cote') : (process.env.ADMIN_USER || '');
  const PASS = process.env.PROG_PASS || process.env.ADMIN_PASS || '';
  const READY = Boolean(USER && PASS);
  const KEY = crypto.createHash('sha256').update(`programacion:${USER}:${PASS}`).digest();
  const sha = (v) => crypto.createHash('sha256').update(String(v ?? '')).digest();
  const sign = (exp) => crypto.createHmac('sha256', KEY).update(String(exp)).digest('hex');
  const valid = (t) => {
    if (!READY || typeof t !== 'string') return false;
    const [exp, sig] = t.split('.');
    return Number(exp) > Date.now() && Boolean(sig) && crypto.timingSafeEqual(sha(sig), sha(sign(exp)));
  };
  const fail = (res, code, error) => res.status(code).json({ error });
  const auth = (req, res, next) => (valid(req.get('x-prog')) ? next() : fail(res, 401, 'Entra con tu clave'));
  const tries = {};

  const page = (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(__dirname, 'public', 'programacion.html'));
  app.get('/programacion', page);
  // Con su propia dirección (por ejemplo programacion.krbstage.cl) abre directo la plataforma
  app.get('/', (req, res, next) => (/^(programacion|cartelera|turnos)\./i.test(req.hostname || '') ? page(req, res) : next()));

  app.post('/api/prog/login', (req, res) => {
    if (!READY) return fail(res, 503, 'Falta configurar la clave en el servidor');
    const a = (tries[req.ip] ||= { n: 0, until: 0 });
    if (Date.now() < a.until) return fail(res, 429, 'Demasiados intentos. Espera 10 minutos.');
    const b = req.body || {};
    const ok = crypto.timingSafeEqual(sha(b.user), sha(USER)) & crypto.timingSafeEqual(sha(b.pass), sha(PASS));
    if (!ok) { if (++a.n >= 8) { a.n = 0; a.until = Date.now() + 10 * 60e3; } return fail(res, 401, 'Usuario o clave incorrectos'); }
    delete tries[req.ip];
    const exp = Date.now() + 30 * 24 * 3600e3;
    res.json({ token: `${exp}.${sign(exp)}` });
  });

  // ---------- Personas y tarifas ----------
  const codigoDe = (nombre) => {
    const p = P.personas.find((x) => plain(x.nombre) === plain(nombre));
    return p ? p.codigo : plain(nombre);
  };
  const persona = (nombre, rol) => {
    nombre = clean(nombre, 40);
    if (!nombre) return;
    let p = P.personas.find((x) => plain(x.nombre) === plain(nombre));
    if (!p) { p = { nombre, codigo: plain(nombre), roles: [] }; P.personas.push(p); }
    if (rol && !p.roles.includes(rol)) p.roles.push(rol);
  };
  // La tarifa más específica: día de la semana, local y persona (o «todos»)
  function tarifa(codigo, rol, local, wd) {
    let best = null; let score = -1;
    for (const t of P.tarifas) {
      if (t.rol !== rol) continue;
      if (t.persona !== codigo && t.persona !== '*') continue;
      if (t.local !== local && t.local !== '*') continue;
      if (String(t.dia) !== String(wd) && t.dia !== '*') continue;
      // Gana la más específica en día y local; con el mismo día y local, la de la persona. Así una regla general como
      // «Todos · Cámara · Kennedy · Viernes» (el karaoke, Cote, 23 nov) vale para todos, salvo quien tenga una propia de ese mismo día y local
      const s = (t.dia !== '*' ? 4 : 0) + (t.local === local ? 2 : 0) + (t.persona === codigo ? 1 : 0);
      if (s >= score) { score = s; best = t; }
    }
    return best ? Number(best.monto) || 0 : null;
  }
  // Solo una tarifa propia de esa persona, en ese local y ese día de la semana (para los turnos extra)
  function tarifaExacta(codigo, rol, local, wd) {
    const t = P.tarifas.find((x) => x.rol === rol && x.persona === codigo && x.local === local && String(x.dia) === String(wd));
    return t ? Number(t.monto) || 0 : null;
  }

  // ---------- Celdas (un local en una fecha) ----------
  // Días que no se trabaja (Cote, 23 nov): se marcan por mes en «Prellenar» (A.cerrados); si el mes aún no los tiene
  // marcados, valen los de siempre (24 y 25 de diciembre, 31 de diciembre y 1 de enero)
  const cerrado = (f) => { const a = P.asist[f.slice(0, 7)]; return a && Array.isArray(a.cerrados) ? a.cerrados.includes(f) : cerradoFijo(f); };
  const abreDefault = (f, local) => !cerrado(f) && ABRE[local].includes(parse(f).wd);
  const celda = (f, local) => ((P.dias[f] || {})[local]) || {};
  const abierto = (f, local) => { const c = celda(f, local); return typeof c.abierto === 'boolean' ? c.abierto : abreDefault(f, local); };
  const limpiaShow = (s) => {
    s = s || {};
    const tipo = TIPOS[s.tipo] ? s.tipo : '';
    if (!tipo) return null;
    const o = { tipo, nombre: clean(s.nombre, 80), artista: clean(s.artista, 60), banda: Boolean(s.banda) };
    // Para la contadora (Cote, 23 nov): a nombre de quién se paga el show y su monto (variable, show por show)
    const per = clean(s.persona, 60); if (per) o.persona = per;
    if (s.monto !== '' && s.monto != null && Number.isFinite(Number(s.monto))) o.monto = Math.max(0, Math.round(Number(s.monto)));
    return o;
  };
  function limpiaCelda(c) {
    c = c || {};
    const o = {};
    if (typeof c.abierto === 'boolean') o.abierto = c.abierto;
    const sh = limpiaShow(c.show);
    if (sh) o.show = sh;
    // Nombres limpios (Cote, 23 nov: «Caro», no «Caro (Guille)»; «Claudia», no «Claudia 1.5»). En cámaras, el nombre
    // entre paréntesis es un turno extra de un turno que normalmente hace otra persona: queda aparte (camHx, camVx)
    for (const r of ROLES) {
      if (XKEYS.includes(r)) continue; // van más abajo
      let v = clean(c[r], 60).replace(/\s*[x×*]?\s*\d+(?:[.,]\d+)?\s*$/i, '');
      const x = v.match(/^(.+?)\s*\(([^)]*)\)\s*(.*)$/);
      if (x) {
        v = `${x[1]} ${x[3]}`.trim().replace(/\s*[x×*]?\s*\d+(?:[.,]\d+)?\s*$/i, '');
        const p = clean(x[2], 40);
        if (p && !/\d/.test(p)) { if (XKEYS.includes(`${r}x`) && !c[`${r}x`]) o[`${r}x`] = p; else if (r === 'dj' && !c.extra) o.extra = p; }
      }
      v = clean(v, 40);
      // Una nota pegada como persona («‼️ Jue 24 y Vier 25 Cerrado») no se guarda (Cote, 1 dic); se limpia también al arrancar
      if (/cerrad|^[^\p{L}]/iu.test(v)) v = '';
      if (v) o[r] = v;
    }
    for (const k of XKEYS) { const v = clean(c[k], 40).replace(/\s*\(.*$/, '').replace(/\s*[x×*]?\s*\d+(?:[.,]\d+)?\s*$/i, ''); if (v && o[k.slice(0, -1)]) o[k] = v; }
    for (const k of ['showPor', 'camNota']) { const v = clean(c[k], 40); if (v) o[k] = v; }
    if (c.montos && typeof c.montos === 'object') {
      const m = {};
      for (const r of ROLES) if (c.montos[r] !== '' && c.montos[r] != null && Number.isFinite(Number(c.montos[r]))) m[r] = Math.max(0, Math.round(Number(c.montos[r])));
      if (Object.keys(m).length) o.montos = m;
    }
    return o;
  }
  const setCelda = (f, local, c) => {
    P.dias[f] ||= {};
    P.dias[f][local] = limpiaCelda(c);
    for (const r of ROLES) if (P.dias[f][local][r]) persona(P.dias[f][local][r], ROL_TARIFA[r]);
  };
  // Una vez al abrir: limpia los nombres que ya estaban guardados con agregados y saca esas «personas» de la lista
  {
    const sucio = (n) => /[()]|\d/.test(String(n || ''));
    let n = 0;
    for (const [f, d] of Object.entries(P.dias)) for (const l of Object.keys(d)) {
      const antes = JSON.stringify(d[l]);
      setCelda(f, l, d[l]);
      if (JSON.stringify(P.dias[f][l]) !== antes) n++;
    }
    const antes = P.personas.length;
    P.personas = P.personas.filter((p) => !sucio(p.nombre));
    if (n || antes !== P.personas.length) console.log(`Programación: nombres limpiados en ${n} días y ${antes - P.personas.length} personas`);
  }

  // ---------- Fechas de un mes ----------
  // Jueves a domingo del mes, solo los días del mes (Cote, 23 nov: sin los días de cortesía del mes anterior)
  function fechasMes(y, m) {
    const out = [];
    const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (let d = 1; d <= ultimo; d++) { const f = ymd(y, m, d); if ([4, 5, 6, 0].includes(parse(f).wd)) out.push({ fecha: f, cortesia: false }); }
    return out;
  }
  const mesDe = (q) => {
    const x = String(q || '').match(/^(\d{4})-(\d{1,2})$/);
    if (x && +x[2] >= 1 && +x[2] <= 12) return { y: +x[1], m: +x[2] };
    const now = new Date(Date.now() - 3 * 3600e3);
    return { y: now.getUTCFullYear(), m: now.getUTCMonth() + 1 };
  };

  // ---------- Cómo se escribe cada show ----------
  // «El Bingo de…» pasó a ser «Los juegos de» + el local (Cote, 23 nov)
  const JUEGOS_DE = { MK: 'Mercado Kennedy', TOB: 'Tobalaba', FRIDA: 'Frida' };
  // Desde el 28 nov (Cote): «Noche de juegos» en Mercado Kennedy y Tobalaba; en Frida, los domingos a las 2 de la tarde, «Tarde de juegos»
  const losJuegos = (local) => (local === 'FRIDA' ? 'Tarde de juegos' : 'Noche de juegos');
  function showGlosa(s, local) { return soloDivas(s) ? 'Viernes' : divasArtista(s) || verDivas(showGlosa0(s, local)); }
  function showGlosa0(s, local) {
    if (!s) return '';
    if (s.tipo === 'standup') return `Stand Up: ${plain(s.nombre) ? s.nombre.toUpperCase() : ''}`.trim();
    if (s.tipo === 'piano') return 'Piano Man';
    if (s.tipo === 'bingo') return losJuegos(local);
    // En la GLOSA el artista va entre comillas (Cote, 24 nov: su script del GC lo muestra; lo que va entre paréntesis
    // es la cuenta a transferir y no sale en pantalla)
    return [s.nombre, s.artista ? `"${s.artista}"` : ''].filter(Boolean).join(' ');
  }
  // En la GLOSA el show lleva entre paréntesis el nombre de la persona a quien se le paga (Cote, 23 nov)
  // En Tobalaba, el nombre entre paréntesis del especial ya es la persona a quien se le paga (Cote, 24 nov): no se repite
  const showGlosaPago = (s, local) => {
    const per = s && s.persona && plain(s.persona) !== plain(s.artista || '') ? s.persona : '';
    return [showGlosa(s, local), per ? `(${per})` : ''].filter(Boolean).join(' ');
  };
  function showCartelera(s, local) { return soloDivas(s) ? 'Viernes' : divasArtista(s) || verDivas(showCartelera0(s, local)); }
  function showCartelera0(s, local) {
    if (!s) return '';
    let t;
    if (s.tipo === 'standup') t = `Stand Up: ${(s.nombre || '').toUpperCase()}`;
    else if (s.tipo === 'piano') t = 'KARAOKE NIGHT SHOW + Piano Man';
    else if (s.tipo === 'tributo') t = `${s.banda ? 'Banda Tributo a' : 'Tributo a'} ${s.nombre}`;
    else if (s.tipo === 'doble') t = `Doble de ${s.nombre}`;
    else if (s.tipo === 'bingo') t = losJuegos(local);
    else t = [s.nombre, s.artista ? `(${s.artista})` : ''].filter(Boolean).join(' ');
    // Tobalaba: «Noche de juegos +» delante del show del viernes (Cote, 28 nov; antes «BINGO +»); sin «+ Karaoke» (24 nov)
    // sin repetir si el show ya empieza con «Noche de juegos» (Code 0, 22 dic: «Noche de juegos + NOCHE DE JUEGOS XL»)
    return local === 'TOB' && !/^\s*noche de juegos/i.test(t) ? `Noche de juegos + ${t}` : t;
  }
  // «Noche de juegos + Doble de …» no es interno: se paga lo que va después del «+» (Cote, 1 dic)
  const interno = (s) => Boolean(s) && (s.tipo === 'bingo' || (/bingo|juego/i.test(`${s.nombre || ''}`) && !/\+/.test(`${s.nombre || ''}`)));
  const showVacio = (s) => !s || (!['piano', 'bingo'].includes(s.tipo) && !clean(s.nombre));

  // ---------- Los 3 archivos y el bloque de TURNOS ----------
  const DIA_TURNO = { 4: 'Jue', 5: 'Vier', 6: 'Sab', 0: 'Dom' };
  const DIA_CART = { 4: 'Jue', 5: 'Vie', 6: 'Sáb', 0: 'Dom' };
  const etiquetaTurno = (f, cortesia) => { const x = parse(f); return cortesia ? `(${DIA_TURNO[x.wd]} ${x.d} ${MES_CORTO[x.m - 1]})` : `${DIA_TURNO[x.wd]} ${pad(x.d)}`; };
  const ETQ = { MK: 'MK', TOB: 'Tob', FRIDA: 'Frida' };
  const etqCam = (local, wd) => (local === 'MK' && wd === 5 ? 'MK Karaoke' : ETQ[local]);
  const etqEdi = (local, wd) => (local === 'MK' && wd === 5 ? 'MK Karaoke' : local === 'FRIDA' && wd === 0 ? 'Frida Tarde de juegos' : ETQ[local]);
  const ORDEN_ENT = { 4: ['MK', 'FRIDA', 'TOB'], 5: ['MK', 'FRIDA', 'TOB'], 6: ['MK', 'FRIDA', 'TOB'], 0: ['MK', 'FRIDA', 'TOB'] };
  const ORDEN_CAM = { 4: ['MK', 'FRIDA', 'TOB'], 5: ['FRIDA', 'MK', 'TOB'], 6: ['MK', 'FRIDA', 'TOB'], 0: ['FRIDA', 'MK', 'TOB'] };
  const ORDEN_EDI = { 4: ['MK', 'FRIDA', 'TOB'], 5: ['MK', 'FRIDA', 'TOB'], 6: ['FRIDA', 'MK', 'TOB'], 0: ['FRIDA', 'MK', 'TOB'] };
  // Junta las líneas por día y separa las semanas con una línea en blanco
  function porDias(fechas, linea) {
    const out = []; let sem = null;
    for (const { fecha, cortesia } of fechas) {
      const ls = linea(fecha, cortesia);
      if (!ls.length) continue;
      const s = semana(fecha);
      if (sem && s !== sem) out.push('');
      sem = s;
      out.push(etiquetaTurno(fecha, cortesia), ...ls);
    }
    return out;
  }
  const lineaEnt = (f) => {
    const wd = parse(f).wd;
    return ORDEN_ENT[wd].filter((l) => abierto(f, l)).map((l) => {
      const c = celda(f, l);
      const dj = c.dj ? c.dj + (c.extra ? ` (${c.extra})` : '') : '';
      const ns = [dj, c.cantante && c.cantante + (c.cantantex ? ` (${c.cantantex})` : ''), c.animador && c.animador + (c.animadorx ? ` (${c.animadorx})` : '')].filter(Boolean);
      if (!ns.length) return '';
      return `${ETQ[l]}: ${ns.join(' - ')}${c.showPor ? ` (${c.showPor} Show)` : ''}`;
    }).filter(Boolean);
  };
  const lineaCam = (f) => {
    const wd = parse(f).wd;
    return ORDEN_CAM[wd].filter((l) => abierto(f, l)).map((l) => {
      const c = celda(f, l);
      const ns = [c.camH && c.camH + (c.camHx ? ` (${c.camHx})` : ''), c.camV && c.camV + (c.camVx ? ` (${c.camVx})` : '')].filter(Boolean);
      return ns.length ? `${etqCam(l, wd)}: ${ns.join(' - ')}${c.camNota ? ` (${c.camNota})` : ''}` : '';
    }).filter(Boolean);
  };
  const lineaEdi = (f) => {
    const wd = parse(f).wd;
    return ORDEN_EDI[wd].filter((l) => abierto(f, l)).map((l) => { const c = celda(f, l); return c.editor ? `${etqEdi(l, wd)}: ${c.editor}${c.editorx ? ` (${c.editorx})` : ''}` : ''; }).filter(Boolean);
  };
  // Quién se paga en una celda y cuánto (en el orden del bloque de TURNOS)
  function pagos(f, l) {
    const c = celda(f, l); const wd = parse(f).wd;
    const out = []; const vistos = new Set();
    for (const r of ROLES) {
      if (!c[r]) continue;
      const cod = codigoDe(c[r]);
      if (SIN_PAGO.includes(cod)) continue; // Cote no se anota (no tiene tarifa)
      const fijo = c.montos && c.montos[r] != null ? c.montos[r] : null;
      const extra = EXTRAS.includes(r);
      // Fer entre paréntesis, en cualquier puesto, es parte de su contrato: no se paga aparte (Cote, 1 dic)
      if (extra && cod === 'FER') continue;
      // El turno extra no usa tarifa: siempre el monto que escribe Cote, salvo una tarifa exacta de esa persona, ese local
      // y ese día (Cote, 11 dic: Nico, DJ de medio turno los jueves en Kennedy, va entre paréntesis y cobra lo mismo siempre)
      const monto = fijo != null ? fijo : extra ? tarifaExacta(cod, ROL_TARIFA[r], l, wd) : tarifa(cod, ROL_TARIFA[r], l, wd);
      // Quien está en entretención y en cámara (Andrés en Tobalaba, que anima y graba) se paga una vez, salvo que su
      // cámara tenga monto o tarifa propia (Guille en Tobalaba: entretención y cámara, Cote, 23 nov)
      if (!extra && r !== 'editor' && vistos.has(cod) && monto == null) continue;
      if (r !== 'editor') vistos.add(cod);
      out.push({ rol: r, nombre: c[r], codigo: cod, monto, falta: monto == null, extra });
    }
    return out;
  }
  // Horarios de la cartelera desde la GLOSA (Cote, 15 dic: los de enero en Programación eran los de noviembre; «la página de
  // programación del sitio se tiene que regir siempre por mis horarios… si no se actualiza solo, hay que hacer que se
  // actualice solo»). Mandan los horarios de la pestaña del mes en la GLOSA (los mismos que muestran la tele y la Sala); se
  // guardan por mes. Si ese mes todavía no tiene horarios en la GLOSA, los del último mes que sí tenga; si nunca se han
  // leído, los de la nota (P.horarios), como antes
  const VENUE_DE = { MK: 'kennedy', FRIDA: 'frida', TOB: 'tobalaba' };
  const DIA_TXT = { DOMINGO: 'Domingo', LUNES: 'Lunes', MARTES: 'Martes', MIERCOLES: 'Miércoles', JUEVES: 'Jueves', VIERNES: 'Viernes', SABADO: 'Sábado' };
  const frase = (t) => (t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t);
  function textoHorarios(lista) {
    const dias = [];
    for (const x of lista) { let d = dias.find((z) => z.dia === x.dia); if (!d) dias.push(d = { dia: x.dia, items: [] }); d.items.push(`${x.hora} ${frase(x.actividad)}`); }
    return ['Horarios:', ...dias.map((d) => `- ${DIA_TXT[d.dia.replace(/S$/, '')] || frase(d.dia)}: ${d.items.join(' / ')}`)].join('\n');
  }
  function horariosDe(y, m) {
    const ym = `${y}-${pad(m)}`; const horarios = {}; const fuente = {};
    for (const l of LOCALES) {
      // Manda la cartelera de ese mes (Cote, 22 dic); si no tiene horarios, la GLOSA; si tampoco, los de la nota
      if ((P.horariosCartelera[ym] || {})[l]) { horarios[l] = P.horariosCartelera[ym][l]; fuente[l] = 'cartelera'; continue; }
      const meses = Object.keys(P.horariosGlosa).filter((k) => k <= ym && P.horariosGlosa[k][l]).sort();
      const k = meses[meses.length - 1];
      if (k) { horarios[l] = P.horariosGlosa[k][l]; fuente[l] = k === ym ? 'glosa' : `glosa ${k}`; } else { horarios[l] = P.horarios[l] || ''; fuente[l] = 'nota'; }
    }
    for (const l of Object.keys(horarios)) horarios[l] = sinFiesta(sinDivas(horarios[l]));
    return { horarios, fuente };
  }
  async function refrescarHorarios(y, m) {
    if (!glosaHorarios) return false;
    const ym = `${y}-${pad(m)}`; let cambio = false;
    await Promise.all(LOCALES.filter((l) => VENUE_DE[l]).map(async (l) => {
      let lista = null;
      try { lista = await glosaHorarios(VENUE_DE[l], y, m); } catch { lista = null; }
      if (!lista || !lista.length) return;
      const txt = textoHorarios(lista);
      if ((P.horariosGlosa[ym] || {})[l] === txt) return;
      (P.horariosGlosa[ym] ||= {})[l] = txt; cambio = true;
    }));
    if (cambio) save();
    return cambio;
  }
  // Antes de entregar la cartelera se mira la GLOSA, pero sin hacer esperar más de 1,5 s (con lo último leído si tarda)
  const conHorarios = (y, m) => Promise.race([refrescarHorarios(y, m).catch(() => false), new Promise((r) => { setTimeout(r, 1500).unref?.(); })]);
  if (glosaHorarios) {
    // Solo, cada 2 minutos: el mes en curso y el siguiente (las pestañas que entrega la GLOSA)
    const alDia = () => {
      const [y, m] = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 7).split('-').map(Number);
      refrescarHorarios(y, m).catch(() => {});
      refrescarHorarios(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1).catch(() => {});
    };
    setTimeout(alDia, 15e3).unref?.(); setInterval(alDia, 2 * 60e3).unref?.();
  }
  function archivos(y, m) {
    const fechas = fechasMes(y, m);
    const delMes = fechas.filter((x) => !x.cortesia);
    const MES = MESES[m - 1]; const Mes = titulo(MES);
    const faltan = [];
    // Cartelera
    const cart = [`${pad(m)} CARTELERA ${MES} ${y}`, ''];
    const H = horariosDe(y, m).horarios;
    const secCart = (local, enc1, enc2) => {
      cart.push(`${enc1} ${MES}`, ...String(H[local] || '').split('\n').map((s) => s.trimEnd()).filter((s, i, a) => s || (i > 0 && i < a.length - 1)), '');
      cart.push(`${enc2} ${MES}`);
      let sem = null;
      for (const { fecha } of delMes) {
        if (!abierto(fecha, local)) continue;
        const c = celda(fecha, local); const x = parse(fecha);
        if (showVacio(c.show)) { faltan.push(`${etiquetaTurno(fecha)} ${ETQ[local]}: falta el show`); continue; }
        const s = semana(fecha);
        if (local !== 'TOB' && sem && s !== sem) cart.push('');
        sem = s;
        const dia = local === 'TOB' ? `Vier ${pad(x.d)}` : `${DIA_CART[x.wd]} ${x.d}`;
        cart.push(`${dia} - ${showCartelera(c.show, local)}`);
      }
      cart.push(`Registros en: ${INSTAGRAM[local]}`, '');
    };
    secCart('MK', 'MERCADO KENNEDY', 'KENNEDY');
    secCart('TOB', 'TOBALABA', 'TOBALABA');
    secCart('FRIDA', 'FRIDA KAHLO', 'FRIDA KAHLO');
    while (cart[cart.length - 1] === '') cart.pop();
    // Lo obligado (Cote, 23 nov): Oscar y Fer, tres días cada semana; Matías, dos viernes al mes
    const semanas = {};
    for (const { fecha } of delMes) ((semanas[semana(fecha)] ||= [])).push(fecha);
    const trabaja = (f, q) => LOCALES.some((l) => abierto(f, l) && ['dj', 'extra', 'cantante', 'animador', 'camH', 'camV'].some((k) => celda(f, l)[k] === q));
    for (const fs of Object.values(semanas)) {
      // Solo semanas completas (jueves, viernes y sábado en el mes) y sin días cerrados: en esas semanas la regla no corre
      if (![4, 5, 6].every((wd) => fs.some((f) => parse(f).wd === wd))) continue;
      if (fs.some((f) => cerrado(f))) continue;
      for (const q of ['Oscar', 'Fer']) { const n = fs.filter((f) => trabaja(f, q)).length; if (n < 3) faltan.push(`Semana del ${parse(fs[0]).d}: ${q} tiene ${n} ${n === 1 ? 'día' : 'días'} (deben ser 3)`); }
    }
    const nMati = delMes.filter(({ fecha }) => parse(fecha).wd === 5 && trabaja(fecha, 'Mati')).length;
    if (nMati !== 2) faltan.push(`Matías tiene ${nMati} ${nMati === 1 ? 'viernes' : 'viernes'} este mes (deben ser 2)`);
    // Turnos
    const ent = [`${pad(m)} Turnos Entretención ${Mes} ${y}`, '', ...porDias(fechas, lineaEnt)];
    const cam = [`${pad(m)} Turnos Cámaras y Editores ${Mes} ${String(y).slice(2)}`, '', ...porDias(fechas, lineaCam), '', `Editores ${Mes}:`, ...porDias(delMes, lineaEdi)];
    // Bloque de la hoja TURNOS de la GLOSA (y las mismas filas ya separadas, para enviarlas por el script)
    const pest = `${MES}${String(y).slice(2)} MASTER TOTAL`;
    const filas = [['MES', String(m), 'AÑO', String(y), 'PESTAÑA', pest], [], ['DIA', 'LOCAL', 'TURNOS']];
    const detalle = [];
    for (const { fecha } of delMes) {
      for (const l of ['MK', 'FRIDA', 'TOB']) {
        if (!abierto(fecha, l)) continue;
        const ps = pagos(fecha, l);
        ps.filter((p) => p.falta).forEach((p) => faltan.push(p.extra ? `${etiquetaTurno(fecha)} ${ETQ[l]}: falta el monto de ${p.nombre} (turno extra entre paréntesis)` : `${etiquetaTurno(fecha)} ${ETQ[l]}: falta la tarifa de ${p.nombre} (${ROL_TARIFA[p.rol] === 'ent' ? 'entretención' : ROL_TARIFA[p.rol] === 'cam' ? 'cámara' : 'edición'})`));
        if (ps.length) filas.push([String(parse(fecha).d), l, ps.map((p) => `${p.codigo} ${p.monto || 0}`).join(', ')]);
        // Lo mismo con el área de cada uno, para que el script lo ponga en su sección de la lista (Cote, 24 nov)
        ps.forEach((p) => detalle.push({ dia: parse(fecha).d, local: l, codigo: p.codigo, monto: p.monto || 0, area: AREA[p.rol] }));
      }
    }
    filas.push([]);
    const shows = [];
    for (const l of ['MK', 'TOB', 'FRIDA']) {
      for (const { fecha } of delMes) {
        const c = celda(fecha, l);
        if (!abierto(fecha, l) || showVacio(c.show)) continue;
        const f = [String(parse(fecha).d), l, 'SHOW', showGlosaPago(c.show, l)];
        if (c.show.banda && c.show.tipo === 'tributo') f.push('BANDA'); // solo «Banda tributo» lleva batería (Cote, 23 nov)
        filas.push(f);
        if (interno(c.show)) continue; // el bingo y los juegos son internos: no se le paga a nadie de afuera (Cote, 23 nov)
        // Sin aviso por el monto que falta: Cote los pone directo en la GLOSA (1 dic)
        if (c.show.monto != null) shows.push({ dia: parse(fecha).d, local: l, monto: c.show.monto });
      }
    }
    const turnos = filas.map((f) => f.join('-')).join('\n');
    // Los 20 bloques de la pestaña del mes: 5 semanas de jueves a domingo (Cote, 23 nov: el domingo 1 de noviembre va en
    // la cuarta celda de la semana 1 y la semana 2 parte el jueves 5)
    const POS = { 4: 0, 5: 1, 6: 2, 0: 3 };
    const bloques = Array(20).fill(null); const jueves = [];
    for (const { fecha } of delMes) {
      const x = parse(fecha);
      const j = addDays(fecha, -(x.wd === 0 ? 3 : x.wd - 4));
      if (!jueves.includes(j)) jueves.push(j);
      const k = (jueves.length - 1) * 4 + POS[x.wd];
      if (k < 20) bloques[k] = { d: x.d, wd: x.wd };
    }
    return {
      mes: `${y}-${pad(m)}`, pestana: pest, anterior: `${MESES[(m + 10) % 12]}${String(m === 1 ? y - 1 : y).slice(2)} MASTER TOTAL`, b8: `${MES}${String(y).slice(2)}`,
      cartelera: cart.join('\n'), entretencion: ent.join('\n'), camaras: cam.join('\n'), turnos, filas, detalle, shows, bloques, mesNum: m, anio: y, faltan: [...new Set(faltan)],
    };
  }

  // ---------- Leer los textos de siempre (para cargar un mes ya hecho) ----------
  const LOC_ETQ = (s) => {
    const t = plain(s);
    if (/^MK|KENNEDY/.test(t)) return 'MK';
    if (/^TOB/.test(t)) return 'TOB';
    if (/^FRI/.test(t)) return 'FRIDA';
    return '';
  };
  const RE_DIA = /^\(?\s*(jue|vie|vier|sab|sáb|dom)[a-zé]*\.?\s+(\d{1,2})(?:\s+([a-zé]{3})[a-zé]*)?\s*\)?\s*$/i;
  const RE_OTRO_DIA = /^\(?\s*(lun|mar|mi[eé])[a-zé]*\.?\s+(\d{1,2})(?:\s+([a-zé]{3})[a-zé]*)?\s*\)?\s*$/i;
  function fechaDe(match, y, m) {
    const d = Number(match[2]);
    let mm = m; let yy = y;
    if (match[3]) {
      const i = MES_CORTO.findIndex((x) => plain(x) === plain(match[3]));
      if (i >= 0) { mm = i + 1; if (mm > m + 6) yy = y - 1; }
    }
    return ymd(yy, mm, d);
  }
  const unLocal = (f) => { const ls = LOCALES.filter((l) => abreDefault(f, l)); return ls.length === 1 ? ls[0] : ''; };
  // Días que la nota marca «Cerrado» (Cote, 11 dic: «Si… dice cerrado, es porque no se va a abrir… hay que borrar el
  // presupuesto de ese día, hay que borrar todas las personas»): «MK: Cerrado» bajo un día cierra ese local; una línea
  // como «‼️ Jue 24 y Vier 25 Cerrado» cierra esos días en todos los locales
  const RE_DIAS = /(jue|vie|vier|sab|sáb|dom)[a-zé]*\.?\s+(\d{1,2})\b/gi;
  function cierresDe(s, fecha, y, m, cerrar) {
    // Una línea que nombra días los cierra en todos los locales (en la nota de diciembre venía bajo «Frida:»)
    const ds = [...s.matchAll(RE_DIAS)].map((d) => Number(d[2])).filter((d) => d >= 1 && d <= 31);
    if (ds.length) { for (const d of ds) cerrar(ymd(y, m, d), null); return; }
    const x = s.match(/^([^:]+):\s*(.+)$/);
    const local = x ? LOC_ETQ(x[1]) : '';
    // «MK: Cerrado» bajo un día; una línea sin día ni local (por ejemplo «Lunes a miércoles cerrado») no cierra nada
    if (local && fecha && /^\W*cerrad/i.test(x[2])) cerrar(fecha, local);
  }
  // Las notas con lista de checks llegan del atajo como «- [x] Frida: Nico - Kony» o «- [ ] Vier 13» (Cote, 11 dic):
  // el check se quita antes de leer la línea
  const sinCheck = (s) => String(s).replace(/^\s*(?:[-*•]\s*)?\[[ xX✓✔]?\]\s*/, '');
  function leerTurnos(texto, y, m, cada, cerrar) {
    let fecha = null;
    for (const raw of String(texto || '').split('\n')) {
      const s = sinCheck(raw).trim();
      if (/cerrad/i.test(s) && cerrar && !RE_DIA.test(s)) { cierresDe(s, fecha, y, m, cerrar); continue; }
      if (!s || /^\d{1,2}\s+turnos/i.test(s)) continue;
      const d = s.match(RE_DIA);
      if (d) { fecha = fechaDe(d, y, m); continue; }
      // Un día de lunes a miércoles (los eventos, como el lunes 7 de diciembre) no es de Programación: sus líneas no se
      // cargan y no quedan pegadas al día anterior (Duet, 11 dic: el evento del lunes 7 cayó en el domingo 6 en Frida)
      if (RE_OTRO_DIA.test(s)) { fecha = null; continue; }
      if (!fecha) continue;
      const x = s.match(/^([^:]+):\s*(.+)$/);
      const local = x ? LOC_ETQ(x[1]) : unLocal(fecha);
      if (!local) continue;
      const t = (x ? x[2] : s).trim();
      // Notas como «‼️ Jue 24 y Vier 25 Cerrado» no son personas (Cote, 1 dic)
      if (/cerrad|^[^\p{L}]/iu.test(t)) continue;
      cada(fecha, local, t, x ? x[1] : '');
    }
  }
  function leerShowCartelera(t, local) {
    t = t.trim();
    if (local === 'TOB') t = t.replace(/^(BINGO|Noche de juegos)\s*\+\s*/i, '').replace(/\s*\+\s*Karaoke\s*$/i, '');
    let x;
    if ((x = t.match(/^Stand Up:\s*(.+)$/i))) return { tipo: 'standup', nombre: x[1].trim() };
    if (/piano man/i.test(t)) return { tipo: 'piano' };
    if (/bingo de frida|^los juegos de|^(tarde|noche) de juegos$/i.test(t)) return { tipo: 'bingo' };
    if ((x = t.match(/^Banda Tributo a\s+(.+)$/i))) return { tipo: 'tributo', nombre: x[1].trim(), banda: true };
    if ((x = t.match(/^Tributo a\s+(.+)$/i))) return { tipo: 'tributo', nombre: x[1].trim() };
    if ((x = t.match(/^Doble de\s+(.+)$/i))) return { tipo: 'doble', nombre: x[1].trim() };
    if ((x = t.match(/^(.+?)\s*\(([^)]+)\)\s*$/))) return { tipo: 'otro', nombre: x[1].trim(), artista: x[2].trim() };
    return { tipo: 'otro', nombre: t };
  }
  function leerShowGlosa(t, banda, local, wd) {
    t = String(t || '').trim();
    let x;
    // Formato nuevo (Cote, 24 nov): «Especial Salsa "Miguel Ángel Caballero" (cuenta a transferir)»
    let persona = '';
    if ((x = t.match(/^(.*?)\s*\(([^()]+)\)\s*$/)) && (/"[^"]+"/.test(x[1]) || local !== 'TOB')) { persona = x[2].trim(); t = x[1].trim(); }
    const q = t.match(/^(.*?)\s*["“”«]([^"“”»]+)["“”»]\s*$/);
    if (q) { const o = { tipo: 'otro', nombre: q[1].trim(), artista: q[2].trim() }; if (persona) o.persona = persona; return o; }
    const con = (o) => (persona ? { ...o, persona } : o);
    if ((x = t.match(/^Stand Up:\s*(.+)$/i))) return con({ tipo: 'standup', nombre: x[1].trim() });
    if (/^piano man$/i.test(t)) return { tipo: 'piano' };
    if (/^(bingo de frida|los juegos de .+|tarde de juegos|noche de juegos)$/i.test(t)) return { tipo: 'bingo' };
    if (banda) return con({ tipo: 'tributo', nombre: t, banda: true });
    if (/^especial/i.test(t) || local === 'TOB') { x = t.match(/^(.+?)\s*\(([^)]+)\)\s*$/); return x ? { tipo: 'otro', nombre: x[1].trim(), artista: x[2].trim() } : { tipo: 'otro', nombre: t }; }
    if (local === 'FRIDA' && (wd === 5 || wd === 6)) return con({ tipo: 'doble', nombre: t });
    if (local === 'MK' && wd === 6) return con({ tipo: 'tributo', nombre: t });
    return con({ tipo: 'otro', nombre: t });
  }
  // Filas de la hoja TURNOS: [día, local, lista | 'SHOW', show, 'BANDA']
  const filasDeBloque = (txt) => String(txt || '').split('\n').map((s) => s.trim()).filter((s) => /^\d{1,2}-/.test(s)).map((s) => {
    const p = s.split('-');
    return p[2] && p[2].trim().toUpperCase() === 'SHOW' ? [p[0], p[1], 'SHOW', p.slice(3, p[p.length - 1].trim().toUpperCase() === 'BANDA' && p.length > 4 ? -1 : undefined).join('-'), p.length > 4 && p[p.length - 1].trim().toUpperCase() === 'BANDA' ? 'BANDA' : ''] : [p[0], p[1], p.slice(2).join('-')];
  });
  function importar(b) {
    const { y, m } = mesDe(b.mes);
    const tocadas = new Set();
    const cel = (f, l) => { P.dias[f] ||= {}; P.dias[f][l] ||= {}; tocadas.add(`${f}|${l}`); return P.dias[f][l]; };
    const cierres = new Set();
    const cierra = (f, l) => { if (f.slice(0, 7) !== `${y}-${pad(m)}`) return; for (const x of l ? [l] : LOCALES) cierres.add(`${f}|${x}`); };
    // Cartelera: horarios y shows
    if (b.cartelera) {
      let local = ''; let horario = null; let enShows = false;
      const cerrar = () => { if (local && horario && horario.some(Boolean)) { const t = horario.join('\n').trim(); P.horarios[local] = t; (P.horariosCartelera[`${y}-${pad(m)}`] ||= {})[local] = t; } horario = null; };
      for (const raw0 of String(b.cartelera).split('\n')) {
        const raw = sinCheck(raw0); const s = raw.trim();
        if (/^\d{1,2}\s+CARTELERA/i.test(s)) continue;
        const enc = s.match(/^(MERCADO KENNEDY|KENNEDY|TOBALABA|FRIDA KAHLO|FRIDA)\s+([A-ZÉ]+)$/);
        if (enc && MESES.includes(plain(enc[2]))) { cerrar(); local = LOC_ETQ(enc[1]); horario = []; enShows = false; continue; }
        if (!local) continue;
        if (/^Registros en:/i.test(s)) continue;
        const sh = s.match(/^(jue|vie|vier|sab|sáb|dom)[a-zé]*\.?\s+(\d{1,2})\s+-\s+(.+)$/i);
        if (sh && /^\W*cerrad/i.test(sh[3].trim())) { cierra(ymd(y, m, Number(sh[2])), local); continue; }
        if (sh) {
          if (!enShows) { horario = null; enShows = true; }
          const f = ymd(y, m, Number(sh[2]));
          const c = cel(f, local); c.show = limpiaShow(leerShowCartelera(sh[3], local)); c.abierto = true;
          continue;
        }
        if (horario) horario.push(raw.trimEnd());
      }
      cerrar();
    }
    if (b.entretencion) {
      leerTurnos(b.entretencion, y, m, (f, l, t) => {
        const c = cel(f, l); c.abierto = true;
        let x = t.match(/\(([^)]+?)\s+Show\)\s*$/i);
        if (x) { c.showPor = x[1].trim(); t = t.slice(0, x.index).trim(); } else delete c.showPor;
        const ps = t.split(/\s+-\s+/).map((s) => s.trim());
        x = (ps[0] || '').match(/^(.+?)\s*\(([^)]+)\)$/);
        c.dj = x ? x[1] : ps[0]; if (x) c.extra = x[2]; else delete c.extra;
        if (ps[1]) c.cantante = ps[1]; else delete c.cantante;
        if (ps[2]) c.animador = ps[2]; else delete c.animador;
      }, cierra);
    }
    if (b.camaras) {
      const [cams, edis] = String(b.camaras).split(/^\s*(?:[-*•]\s*)?(?:\[[ xX✓✔]?\]\s*)?editores[^\n]*$/im);
      leerTurnos(cams, y, m, (f, l, t) => {
        const c = cel(f, l); c.abierto = true;
        const x = t.match(/\(([^)]*\d[^)]*)\)\s*$/); // el horario lleva números; un nombre entre paréntesis es turno extra
        if (x) { c.camNota = x[1].trim(); t = t.slice(0, x.index).trim(); } else delete c.camNota;
        const ps = t.split(/\s+-\s+/).map((s) => s.trim()).filter(Boolean);
        delete c.camHx; delete c.camVx;
        if (ps.length >= 2) { c.camH = ps[0]; c.camV = ps[1]; } else { delete c.camH; c.camV = ps[0]; }
      }, cierra);
      if (edis) leerTurnos(edis, y, m, (f, l, t) => { const c = cel(f, l); c.abierto = true; c.editor = t.trim(); }, cierra);
    }
    // Cerrado gana: sin personas, sin show y sin presupuesto ese día (respuesta de Cote, 11 dic)
    // Días que Cote mandó cerrar (P.cierresFijos, 21 dic): una nota que todavía los trae con turnos no los vuelve a abrir
    // (el consejo, 21 dic: la primera nota de un mes se carga entera). Se reabren a mano en la página
    for (const k of P.cierresFijos) if (tocadas.has(k)) cierres.add(k);
    for (const k of cierres) { const [f, l] = k.split('|'); P.dias[f] ||= {}; P.dias[f][l] = { abierto: false }; tocadas.add(k); }
    for (const k of tocadas) { const [f, l] = k.split('|'); setCelda(f, l, P.dias[f][l]); }
    // Bloque de TURNOS: aprende las tarifas (persona, rol, local y día) y los códigos de la GLOSA
    let aprendidas = 0;
    if (b.turnos) {
      const nuevas = {};
      for (const r of filasDeBloque(b.turnos)) {
        const f = ymd(y, m, Number(r[0])); const l = LOC_ETQ(r[1]);
        if (!l) continue;
        if (r[2] === 'SHOW') {
          const c = cel(f, l);
          if (showVacio(c.show)) { c.show = limpiaShow(leerShowGlosa(r[3], r[4] === 'BANDA', l, parse(f).wd)); c.abierto = true; setCelda(f, l, c); }
          else if (r[4] === 'BANDA') { c.show.banda = true; }
          continue;
        }
        const c = celda(f, l);
        const libres = ROLES.filter((k) => c[k]).map((k) => ({ k, nombre: c[k] }));
        for (const it of r[2].split(',')) {
          const x = it.trim().match(/^(.+?)\s+(\d+)$/);
          if (!x) continue;
          const cod = plain(x[1]);
          // Busca el rol de esa persona en la celda (por nombre o por el comienzo del nombre: Lore → LORETTO)
          let i = libres.findIndex((s) => s && plain(s.nombre) === cod);
          if (i < 0) i = libres.findIndex((s) => s && plain(s.nombre).length >= 3 && cod.startsWith(plain(s.nombre)));
          if (i < 0) continue;
          const s = libres[i]; libres[i] = null;
          // Si el mismo nombre está en entretención y en cámara (anima y graba), el pago queda en el primero
          for (let j = i + 1; j < libres.length; j++) if (libres[j] && plain(libres[j].nombre) === plain(s.nombre) && libres[j].k !== 'editor' && s.k !== 'editor') libres[j] = null;
          const p = P.personas.find((q) => plain(q.nombre) === plain(s.nombre));
          if (p && p.codigo !== cod) p.codigo = cod;
          nuevas[`${cod}|${ROL_TARIFA[s.k]}|${l}|${parse(f).wd}`] = Number(x[2]);
        }
      }
      // Se guardan resumidas: si una persona cobra lo mismo en todo, una sola fila; si no, por local o por día
      const grupos = {};
      for (const [k, v] of Object.entries(nuevas)) { const [cod, rol, l, wd] = k.split('|'); ((grupos[`${cod}|${rol}`] ||= [])).push({ l, wd, v }); }
      for (const [g, xs] of Object.entries(grupos)) {
        const [cod, rol] = g.split('|');
        P.tarifas = P.tarifas.filter((t) => !(t.persona === cod && t.rol === rol));
        const add = (local, dia, monto) => { P.tarifas.push({ persona: cod, rol, local, dia, monto }); aprendidas++; };
        if (new Set(xs.map((x) => x.v)).size === 1) { add('*', '*', xs[0].v); continue; }
        for (const l of new Set(xs.map((x) => x.l))) {
          const ys = xs.filter((x) => x.l === l);
          if (new Set(ys.map((x) => x.v)).size === 1) add(l, '*', ys[0].v);
          else for (const x of ys) add(l, x.wd, x.v);
        }
      }
    }
    save();
    ponerTildes(); ponerBandas(tocadas); showsSinDivas(tocadas);
    return { celdas: tocadas.size, tarifas: aprendidas };
  }

  // ---------- Rutas ----------
  function estadoMes(y, m) {
    const fechas = fechasMes(y, m).map((x) => ({
      ...x, wd: parse(x.fecha).wd, cerrado: cerrado(x.fecha),
      locales: Object.fromEntries(LOCALES.map((l) => [l, { abierto: abierto(x.fecha, l), abreDefault: abreDefault(x.fecha, l), ...celda(x.fecha, l), pagos: pagos(x.fecha, l) }])),
    }));
    // Nombres de shows ya usados, para elegir en vez de escribir
    const usados = {};
    for (const d of Object.values(P.dias)) for (const c of Object.values(d)) if (c.show && c.show.nombre) ((usados[c.show.tipo] ||= new Set())).add(c.show.nombre);
    return {
      mes: `${y}-${pad(m)}`, nombre: `${titulo(MESES[m - 1])} ${y}`, fechas, personas: P.personas, tarifas: P.tarifas, ...horariosDe(y, m), horariosNota: P.horarios,
      pagadores: [...new Set(Object.values(P.dias).flatMap((d) => Object.values(d)).flatMap((c) => (c.show ? [c.show.persona, c.show.artista] : [])).map((v) => clean(v, 60)).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
      tipos: TIPOS, usados: Object.fromEntries(Object.entries(usados).map(([k, v]) => [k, [...v].sort()])), locales: NOMBRE_LOCAL,
      glosa: { url: P.glosa.url || '', ultimo: P.glosa.ultimo || null },
      ajustes: P.ajustes[`${y}-${pad(m)}`] || {}, plantilla: P.plantilla, asist: P.asist[`${y}-${pad(m)}`] || {}, pasos: PASOS,
    };
  }
  app.get('/api/prog/mes', auth, async (req, res) => { const { y, m } = mesDe(req.query.m); await conHorarios(y, m); res.json(estadoMes(y, m)); });

  // ---------- Prellenar el mes (Cote, 23 nov: «que la plataforma le vaya preguntando… y después un prellenado que Cote
  // pueda ir modificando hasta aprobarlo») ----------
  app.post('/api/prog/plantilla', auth, (req, res) => {
    const b = req.body || {};
    if (!/^[0456]\|(MK|TOB|FRIDA)$/.test(String(b.clave))) return fail(res, 400, 'Día o local no válido');
    const c = limpiaCelda(b.celda); delete c.show; delete c.montos; delete c.abierto;
    P.plantilla[b.clave] = c;
    for (const r of ROLES) if (c[r]) persona(c[r], ROL_TARIFA[r]);
    save(); res.json({ ok: true, plantilla: P.plantilla });
  });
  // Respuestas del asistente: días que NO hace cada persona fija, domingos de Oscar, viernes de Matías, días de Priss y Kony
  app.post('/api/prog/asist', auth, (req, res) => {
    const b = req.body || {}; const { y, m } = mesDe(b.mes);
    const lista = (xs) => (Array.isArray(xs) ? xs.map(String).filter((x) => /^\d{4}-\d{2}-\d{2}(\|[A-Z]+\|\w+)?$/.test(x)).slice(0, 200) : []);
    const a = b.asist || {}; const o = {};
    for (const k of Object.keys(a)) if (/^[\w-]{1,20}$/.test(k)) o[k] = lista(a[k]);
    P.asist[`${y}-${pad(m)}`] = o;
    save(); res.json({ ok: true, asist: o });
  });
  app.post('/api/prog/prellenar', auth, (req, res) => {
    const { y, m } = mesDe((req.body || {}).mes);
    res.json({ ok: true, ...prellenar(y, m) });
  });
  function prellenar(y, m) {
    const A = P.asist[`${y}-${pad(m)}`] || {};
    const no = new Set([...(A.noOscar || []), ...(A.noFer || [])]);
    const delMes = fechasMes(y, m).filter((x) => !x.cortesia).map((x) => x.fecha);
    let n = 0;
    for (const f of delMes) {
      const wd = parse(f).wd;
      for (const l of LOCALES) {
        if (!abierto(f, l)) continue;
        const base = P.plantilla[`${wd}|${l}`];
        if (!base) continue;
        const c = { ...celda(f, l) }; let cambio = false;
        for (const k of [...ROLES, 'camNota']) {
          if (c[k] || !base[k]) continue;
          if (no.has(`${f}|${l}|${k}`)) continue; // Cote dijo que ese día no lo hace
          if ((k === 'camHx' && !c.camH && !base.camH) || (k === 'camVx' && !c.camV && !base.camV)) continue;
          c[k] = base[k]; cambio = true;
        }
        // Domingos de Frida: DJ Oscar los domingos que eligió Cote; los otros, el de la semana tipo
        if (l === 'FRIDA' && wd === 0 && (A.domOscar || []).includes(f) && (!celda(f, l).dj)) { c.dj = 'Oscar'; cambio = true; }
        // Viernes de Matías: animador cantante en Mercado Kennedy
        if (l === 'MK' && wd === 5 && (A.mati || []).includes(f) && !c.cantante) { c.cantante = 'Mati'; cambio = true; }
        if (cambio) { setCelda(f, l, c); n++; }
      }
    }
    // Lo que queda de animador cantante (viernes en Kennedy y viernes y sábado en Frida) se reparte entre Priss y Kony
    // según los días que dieron. Reglas: en Frida no repite la misma el viernes y el sábado; nadie en dos locales el mismo
    // día. Se arma cada fin de semana completo (Cote, 23 nov: «hay que usar el criterio»: si el sábado solo puede Kony,
    // Kony queda el sábado y el viernes Priss va a Frida y Kony a Kennedy), llenando la mayor cantidad posible y
    // después lo más parejo entre las dos.
    const QUIEN = ['Priss', 'Kony'];
    const cuenta = { Priss: 0, Kony: 0 };
    for (const f of delMes) for (const l of LOCALES) { const v = celda(f, l).cantante; if (v in cuenta) cuenta[v]++; }
    const ocupado = (f, q, l0) => LOCALES.some((l) => l !== l0 && Object.values(celda(f, l)).includes(q));
    let repartidos = 0; const sinNadie = [];
    const slots = [];
    for (const f of delMes) {
      const wd = parse(f).wd;
      for (const l of ['MK', 'FRIDA']) {
        if (!abierto(f, l) || celda(f, l).cantante) continue;
        if ((l === 'MK' && wd === 5) || (l === 'FRIDA' && (wd === 5 || wd === 6))) slots.push({ f, l, wd, sem: semana(f) });
      }
    }
    for (const sem of [...new Set(slots.map((x) => x.sem))]) {
      const ss = slots.filter((x) => x.sem === sem);
      const opciones = ss.map((x) => [...QUIEN.filter((q) => (A[`disp${q}`] || []).includes(x.f) && !ocupado(x.f, q, x.l)), null]);
      let mejor = null; let mejorNota = -Infinity;
      const prueba = (k, elegidos) => {
        if (k === ss.length) {
          // Reglas dentro del fin de semana (también contra lo que ya estaba marcado)
          for (let a = 0; a < ss.length; a++) {
            const q = elegidos[a]; if (!q) continue;
            for (let b = 0; b < ss.length; b++) if (a !== b && elegidos[b] === q && ss[b].f === ss[a].f) return; // dos locales el mismo día
            if (ss[a].l === 'FRIDA') {
              const otro = ss[a].wd === 5 ? addDays(ss[a].f, 1) : addDays(ss[a].f, -1);
              const b = ss.findIndex((x) => x.l === 'FRIDA' && x.f === otro);
              if ((b >= 0 && elegidos[b] === q) || celda(otro, 'FRIDA').cantante === q) return; // repite viernes y sábado en Frida
            }
          }
          const c = { ...cuenta }; elegidos.forEach((q) => { if (q) c[q]++; });
          const nota = elegidos.filter(Boolean).length * 1000 - Math.abs(c.Priss - c.Kony);
          if (nota > mejorNota) { mejorNota = nota; mejor = elegidos.slice(); }
          return;
        }
        for (const q of opciones[k]) { elegidos.push(q); prueba(k + 1, elegidos); elegidos.pop(); }
      };
      prueba(0, []);
      ss.forEach((x, k) => {
        const q = mejor && mejor[k];
        if (!q) { sinNadie.push(`${etiquetaTurno(x.f)} ${ETQ[x.l]}`); return; }
        cuenta[q]++; repartidos++;
        setCelda(x.f, x.l, { ...celda(x.f, x.l), cantante: q });
      });
    }
    save();
    return { celdas: n, repartidos, sinNadie };
  }
  app.post('/api/prog/celda', auth, (req, res) => {
    const b = req.body || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.fecha)) || !LOCALES.includes(b.local)) return fail(res, 400, 'Fecha o local no válido');
    setCelda(b.fecha, b.local, b.celda);
    if (abierto(b.fecha, b.local)) P.cierresFijos = P.cierresFijos.filter((k) => k !== `${b.fecha}|${b.local}`); // Cote lo reabrió a mano
    save();
    res.json({ ok: true, celda: { abierto: abierto(b.fecha, b.local), ...celda(b.fecha, b.local), pagos: pagos(b.fecha, b.local) } });
  });
  app.post('/api/prog/personas', auth, (req, res) => {
    const xs = Array.isArray((req.body || {}).personas) ? req.body.personas : [];
    const antes = Object.fromEntries(P.personas.map((p) => [plain(p.nombre), p.fijo]));
    P.personas = xs.map((p) => {
      const o = { nombre: clean(p.nombre, 40), codigo: plain(p.codigo || p.nombre).slice(0, 40), roles: (Array.isArray(p.roles) ? p.roles : []).filter((r) => ['ent', 'cam', 'edi'].includes(r)) };
      const f = p.fijo != null ? p.fijo : antes[plain(o.nombre)];
      if (Number(f) > 0) o.fijo = Math.round(Number(f));
      return o;
    }).filter((p) => p.nombre);
    save(); res.json({ ok: true, personas: P.personas });
  });
  // Sueldo fijo mensual (Cote, 23 nov: Oscar y Fer tienen sueldo fijo; los valores por día son solo de referencia)
  app.post('/api/prog/fijo', auth, (req, res) => {
    const b = req.body || {};
    const n = clean(b.nombre, 40); if (!n) return fail(res, 400, 'Falta el nombre');
    persona(n);
    const p = P.personas.find((x) => plain(x.nombre) === plain(n));
    const f = Math.round(Number(String(b.fijo == null ? '' : b.fijo).replace(/[^\d]/g, '')) || 0);
    if (f > 0) p.fijo = f; else delete p.fijo;
    save(); res.json({ ok: true, personas: P.personas });
  });
  // Días que no trabajó alguien con sueldo fijo en el mes y con qué se cubren (Cote, 24 nov: Oscar pide días que
  // después cubre con un domingo; se descuentan de las vacaciones o del turno extra)
  app.post('/api/prog/ajuste', auth, (req, res) => {
    const b = req.body || {}; const { y, m } = mesDe(b.mes); const k = `${y}-${pad(m)}`;
    const n = clean(b.nombre, 40); if (!n) return fail(res, 400, 'Falta el nombre');
    const menos = Math.max(0, Math.min(31, Math.round(Number(b.menos) || 0)));
    P.ajustes[k] ||= {};
    if (menos) P.ajustes[k][n] = { menos, cubre: b.cubre === 'extra' ? 'extra' : 'vacaciones' }; else delete P.ajustes[k][n];
    save(); res.json({ ok: true, ajustes: P.ajustes[k] });
  });
  app.post('/api/prog/tarifas', auth, (req, res) => {
    const xs = Array.isArray((req.body || {}).tarifas) ? req.body.tarifas : [];
    P.tarifas = xs.map((t) => ({
      persona: t.persona === '*' ? '*' : plain(t.persona).slice(0, 40), rol: ['ent', 'cam', 'edi'].includes(t.rol) ? t.rol : 'ent',
      local: LOCALES.includes(t.local) ? t.local : '*', dia: ['0', '4', '5', '6'].includes(String(t.dia)) ? String(t.dia) : '*', monto: Math.max(0, Math.round(Number(t.monto) || 0)),
    })).filter((t) => t.persona);
    save();
    // Al guardar una tarifa, los montos que cambian se envían solos a la GLOSA (Cote, 11 dic: Nico los jueves en Kennedy),
    // del mes en curso en adelante y solo de meses ya enviados; con más de 5 cambios se frena, como el atajo
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' }).slice(0, 7);
    const meses = Object.keys(fotosGlosa()).filter((k) => /^\d{4}-\d{2}$/.test(k) && k >= hoy).sort();
    const cola = []; const txt = [];
    for (const k of meses) {
      const { y, m } = mesDe(k);
      const n = cambiosMes(y, m).lista.length;
      if (!n) continue;
      const nombre = `${titulo(MESES[m - 1])} ${y}`;
      if (n > FRENO) txt.push(`${nombre}: ${n} cambios; como son más de ${FRENO}, no los envié: revísalos en la pestaña GLOSA.`);
      else { cola.push({ y, m, nombre, n }); txt.push(`${nombre}: envío ${n} ${n === 1 ? 'cambio' : 'cambios'} a la GLOSA.`); }
    }
    if (cola.length && GLOSA_URL()) enviarCola(cola);
    res.json({ ok: true, tarifas: P.tarifas, glosa: GLOSA_URL() ? txt.join(' ') : '' });
  });
  app.post('/api/prog/horarios', auth, (req, res) => {
    const b = req.body || {};
    for (const l of LOCALES) if (typeof b[l] === 'string') P.horarios[l] = b[l].slice(0, 2000).replace(/\r/g, '');
    save(); res.json({ ok: true, horarios: P.horarios });
  });
  // ---------- Revisar turnos (orden de Code 0, 28 nov): solo para mirar, sin montos ----------
  const ROL_TXT = { dj: 'DJ', extra: 'capacitación o técnico', cantante: 'animador cantante', cantantex: 'animador cantante (extra)', animador: 'animador', animadorx: 'animador (extra)', editorx: 'editor (extra)', camH: 'cámara en vivo', camHx: 'cámara en vivo (extra)', camV: 'cámara vertical', camVx: 'cámara vertical (extra)', editor: 'editor' };
  const AREA_PAL = { dj: 'DJ', ent: 'entretención', camH: 'cámara en vivo', camV: 'cámara vertical', edi: 'edición' };
  const diaTxt = (f) => { const x = parse(f); return `${['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][x.wd]} ${x.d}`; };
  const nombreDe = (cod) => { const p = P.personas.find((q) => plain(q.codigo) === plain(cod)); return p ? p.nombre : titulo(String(cod || '')); };
  function revisar(y, m) {
    const delMes = fechasMes(y, m);
    const avisos = [];
    const av = (fecha, local, texto) => avisos.push({ fecha, local, dia: fecha ? diaTxt(fecha) : '', etq: local ? NOMBRE_LOCAL[local] : '', texto });
    const quien = {};
    for (const { fecha } of delMes) {
      for (const l of LOCALES) {
        const c = celda(fecha, l);
        const conGente = ROLES.some((r) => c[r]);
        if (cerrado(fecha) && conGente && c.abierto !== true) { av(fecha, l, 'El día está marcado como cerrado pero tiene turnos'); continue; }
        if (!abierto(fecha, l)) continue;
        if (showVacio(c.show)) av(fecha, l, 'Falta el show');
        // Un día sin nadie es un solo aviso (no uno por puesto)
        if (!conGente) { av(fecha, l, 'Abierto y sin nadie en los turnos'); continue; }
        const tipo = P.plantilla[`${parse(fecha).wd}|${l}`] || {};
        for (const r of ['dj', 'cantante', 'animador', 'camH', 'camV', 'editor']) if (tipo[r] && !c[r]) av(fecha, l, `Falta ${ROL_TXT[r]} (la semana tipo tiene a ${tipo[r]})`);
        for (const p of pagos(fecha, l)) if (p.falta) av(fecha, l, p.extra ? `Falta el monto de ${p.nombre} (turno extra entre paréntesis, ${ROL_TXT[p.rol].replace(/ \(extra\)/, '')})` : `${p.nombre} no tiene tarifa como ${ROL_TXT[p.rol]}`);
        for (const r of ROLES) {
          if (!c[r] || r === 'editor') continue; // el editor puede editar más de un local
          const k = `${fecha}|${plain(c[r])}`; (quien[k] ||= new Set()).add(l);
        }
      }
    }
    for (const [k, ls] of Object.entries(quien)) {
      if (ls.size < 2) continue;
      const [fecha] = k.split('|'); const l = [...ls][0];
      // Cámaras con horario (Guille en Kennedy a las 22:30 y en Frida de 21 a 22, como en la semana tipo): no es un error
      if ([...ls].some((x) => celda(fecha, x).camNota)) continue;
      const n = ROLES.map((r) => celda(fecha, l)[r]).find((v) => v && `${fecha}|${plain(v)}` === k);
      av(fecha, l, `${n} está en dos locales: ${[...ls].map((x) => NOMBRE_LOCAL[x]).join(' y ')}`);
    }
    // Reglas del mes (las mismas de Archivos): Oscar y Fer, 3 días por semana completa; Matías, 2 viernes
    for (const t of archivos(y, m).faltan) if (/ tiene \d+ /.test(t)) av('', '', t);
    avisos.sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9') || LOCALES.indexOf(a.local) - LOCALES.indexOf(b.local));
    // Resumen por persona: días y turnos del mes (sin montos; los montos están en «Personas»)
    const pers = {};
    for (const { fecha } of delMes) for (const l of LOCALES) {
      if (!abierto(fecha, l)) continue;
      const c = celda(fecha, l);
      for (const r of ROLES) {
        if (!c[r]) continue;
        const n = c[r]; const q = (pers[plain(n)] ||= { nombre: n, dias: new Set(), turnos: 0, locales: new Set(), roles: new Set() });
        q.dias.add(fecha); q.turnos++; q.locales.add(NOMBRE_LOCAL[l]); q.roles.add(ROL_TXT[r].replace(/ \(extra\)/, ''));
      }
    }
    const personas = Object.values(pers).map((q) => ({ nombre: q.nombre, dias: q.dias.size, turnos: q.turnos, locales: [...q.locales], roles: [...q.roles] })).sort((a, b) => b.dias - a.dias || a.nombre.localeCompare(b.nombre));
    // Qué cambió desde el último envío, en palabras (sin montos)
    const mes = `${y}-${pad(m)}`;
    const antes = fotosGlosa()[mes];
    let cambios = null;
    if (antes) {
      const ahora = fotoMes(y, m); cambios = [];
      const grupos = (fo) => { const g = {}; for (const k of Object.keys(fo.personas)) { const [d, l, cod, area] = k.split('|'); (g[`${d}|${l}|${area}`] ||= []).push(cod); } return g; };
      const g0 = grupos(antes); const g1 = grupos(ahora);
      for (const k of [...new Set([...Object.keys(g0), ...Object.keys(g1)])]) {
        const a0 = (g0[k] || []).filter((x) => !(g1[k] || []).includes(x)); const a1 = (g1[k] || []).filter((x) => !(g0[k] || []).includes(x));
        const [d, l, area] = k.split('|'); const f = ymd(y, m, Number(d));
        if (a0.length || a1.length) cambios.push({ fecha: f, local: l, dia: diaTxt(f), etq: NOMBRE_LOCAL[l], texto: `${AREA_PAL[area] || area}: ${a0.map(nombreDe).join(', ') || '—'} → ${a1.map(nombreDe).join(', ') || 'nadie'}` });
        else {
          const cambio = (g1[k] || []).filter((cod) => (antes.personas[`${k.split('|').slice(0, 2).join('|')}|${cod}|${area}`] || 0) !== (ahora.personas[`${k.split('|').slice(0, 2).join('|')}|${cod}|${area}`] || 0));
          if (cambio.length) cambios.push({ fecha: f, local: l, dia: diaTxt(f), etq: NOMBRE_LOCAL[l], texto: `${AREA_PAL[area] || area}: cambió el monto de ${cambio.map(nombreDe).join(', ')}` });
        }
      }
      for (const k of new Set([...Object.keys(antes.ppto), ...Object.keys(ahora.ppto)])) {
        const p0 = antes.ppto[k] || {}; const p1 = ahora.ppto[k] || {};
        if (Boolean(p0.activo) === Boolean(p1.activo) && Boolean(p0.banda) === Boolean(p1.banda)) continue;
        const [d, l] = k.split('|'); const f = ymd(y, m, Number(d));
        cambios.push({ fecha: f, local: l, dia: diaTxt(f), etq: NOMBRE_LOCAL[l], texto: !p1.activo ? 'el local queda sin actividad ese día' : p1.banda ? 'ahora con banda tributo (batería)' : p0.activo ? 'ya no lleva batería' : 'ahora el local abre ese día' });
      }
      cambios.sort((a, b) => a.fecha.localeCompare(b.fecha) || LOCALES.indexOf(a.local) - LOCALES.indexOf(b.local));
    }
    return { mes, avisos, personas, cambios, sinFoto: !antes };
  }
  function extrasSinMonto(y, m) {
    const out = [];
    for (const { fecha } of fechasMes(y, m)) for (const l of LOCALES) {
      if (!abierto(fecha, l)) continue;
      for (const p of pagos(fecha, l)) if (p.extra && p.falta) out.push({ fecha, local: l, rol: p.rol, nombre: p.nombre, codigo: p.codigo, area: AREA[p.rol], dia: diaTxt(fecha), etq: NOMBRE_LOCAL[l], puesto: ROL_TXT[p.rol].replace(/ \(extra\)/, '') });
    }
    return out;
  }
  app.get('/api/prog/revisar', auth, (req, res) => { const { y, m } = mesDe(req.query.m); res.json(revisar(y, m)); });
  // La hoja TURNOS de la GLOSA contra la plataforma, por día y local, solo con nombres (sin montos)
  app.get('/api/prog/revisar/glosa', auth, async (req, res) => {
    if (!GLOSA_URL()) return fail(res, 400, 'Primero conecta la GLOSA en la pestaña GLOSA');
    const { y, m } = mesDe(req.query.m);
    try {
      const r = await fetch(`${GLOSA_URL()}?clave=${encodeURIComponent(P.glosa.clave)}`, { redirect: 'follow', signal: AbortSignal.timeout(60e3) });
      const j = JSON.parse(await r.text());
      if (j.error) return fail(res, 502, j.error);
      const filas = (j.filas || []).map((f) => f.map((x) => String(x).trim()));
      const mesGlosa = Number((filas[0] || [])[1]); const anioGlosa = Number((filas[0] || [])[3]);
      const quienes = (fs) => {
        const o = {};
        for (const f of fs) {
          if (!/^\d+$/.test(f[0] || '') || !LOCALES.includes(String(f[1]).toUpperCase())) continue;
          const k = `${Number(f[0])}|${String(f[1]).toUpperCase()}`;
          if (String(f[2]).toUpperCase() === 'SHOW') { (o[k] ||= { gente: new Set(), show: '' }).show = String(f[3] || '').replace(/\s*\([^)]*\)\s*$/, '').trim(); continue; }
          const g = (o[k] ||= { gente: new Set(), show: '' }).gente;
          String(f[2] || '').split(',').map((x) => x.trim().replace(/\s+-?\d+(?:[.,]\d+)?$/, '').trim()).filter(Boolean).forEach((x) => g.add(plain(x)));
        }
        return o;
      };
      const g = quienes(filas); const a = quienes(archivos(y, m).filas);
      const dif = [];
      for (const k of [...new Set([...Object.keys(g), ...Object.keys(a)])]) {
        const [d, l] = k.split('|'); const f = ymd(y, m, Number(d));
        const x = g[k] || { gente: new Set(), show: '' }; const z = a[k] || { gente: new Set(), show: '' };
        const soloG = [...x.gente].filter((n) => !z.gente.has(n)); const soloA = [...z.gente].filter((n) => !x.gente.has(n));
        const partes = [];
        if (soloG.length) partes.push(`solo en la GLOSA: ${soloG.map(nombreDe).join(', ')}`);
        if (soloA.length) partes.push(`solo en la plataforma: ${soloA.map(nombreDe).join(', ')}`);
        if (partes.length) dif.push({ fecha: f, local: l, dia: diaTxt(f), etq: NOMBRE_LOCAL[l], texto: partes.join(' · ') });
      }
      dif.sort((p, q) => p.fecha.localeCompare(q.fecha) || LOCALES.indexOf(p.local) - LOCALES.indexOf(q.local));
      res.json({ mismoMes: mesGlosa === m && anioGlosa === y, mesGlosa, anioGlosa, dif });
    } catch (e) { fail(res, 502, `No se pudo leer la GLOSA: ${clean(e && e.message, 200)}`); }
  });

  // Cartelera de solo lectura (orden de Code 0, 28 nov): para que Code 2 haga los flyers sin pedirle a Cote que copie.
  // Pública y solo con lo que ya sale en la cartelera: fecha, local, show, artista y horarios. Nunca montos, personas
  // ni la cuenta a la que se paga.
  app.get('/api/prog/cartelera', async (req, res) => {
    const { y, m } = mesDe(req.query.m);
    await conHorarios(y, m); const HM = horariosDe(y, m).horarios;
    const locales = LOCALES.map((l) => ({
      local: l, nombre: NOMBRE_LOCAL[l], instagram: INSTAGRAM[l], horarios: String(HM[l] || '').trim(),
      dias: fechasMes(y, m).filter(({ fecha }) => abierto(fecha, l) && !showVacio(celda(fecha, l).show)).map(({ fecha }) => {
        const sh = celda(fecha, l).show;
        return { fecha, dia: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][parse(fecha).wd], tipo: TIPOS[sh.tipo] || sh.tipo || '', show: clean(verDivas(sh.nombre), 120), artista: clean(verDivas(sh.artista), 120), cartelera: showCartelera(sh, l) };
      }),
    }));
    const texto = req.query.formato === 'texto';
    res.set('Access-Control-Allow-Origin', '*').set('Cache-Control', 'no-cache');
    if (texto) return res.type('text/plain; charset=utf-8').send(archivos(y, m).cartelera);
    res.json({ mes: `${y}-${pad(m)}`, nombre: `${titulo(MESES[m - 1])} ${y}`, locales });
  });
  // Respaldo (pedido de Cote por Code 0, 28 nov): todos los datos de la plataforma en un archivo para guardar aparte
  app.get('/api/prog/respaldo', auth, (_req, res) => {
    const f = new Date().toISOString().slice(0, 10);
    res.set('Content-Disposition', `attachment; filename="programacion-respaldo-${f}.json"`).set('Cache-Control', 'no-store').json(P);
  });
  app.get('/api/prog/archivos', auth, async (req, res) => { const { y, m } = mesDe(req.query.m); await conHorarios(y, m); res.json(archivos(y, m)); });
  app.post('/api/prog/importar', auth, (req, res) => res.json({ ok: true, ...importar(req.body || {}) }));
  // Antes de cargar (pedido de Cote por Code 0, 1 dic: «que él solo me dijera cuáles son las diferencias con las anteriores»):
  // se carga en una copia, se comparan los días del mes local por local y se vuelve atrás. No cambia nada.
  const CAMPO_TXT = { show: 'show', dj: 'DJ', extra: 'capacitación o técnico', cantante: 'animador cantante', cantantex: 'turno extra del cantante', animador: 'animador', animadorx: 'turno extra del animador', showPor: 'hace el show', camH: 'cámara en vivo', camHx: 'turno extra en vivo', camV: 'cámara vertical', camVx: 'turno extra vertical', camNota: 'horario de cámaras', editor: 'editor', editorx: 'turno extra del editor', abierto: 'abre' };
  const fotoCeldas = (y, m) => {
    const o = {};
    for (const { fecha } of fechasMes(y, m)) for (const l of LOCALES) {
      const c = celda(fecha, l); const ab = abierto(fecha, l);
      const v = { abierto: ab ? 'sí' : 'no', show: ab && !showVacio(c.show) ? showCartelera(c.show, l) : '' };
      for (const k of [...ROLES, 'showPor', 'camNota']) v[k] = ab ? (c[k] || '') : '';
      o[`${fecha}|${l}`] = v;
    }
    return o;
  };
  app.post('/api/prog/importar/previa', auth, (req, res) => {
    const b = req.body || {}; const { y, m } = mesDe(b.mes);
    const copia = JSON.stringify({ dias: P.dias, horarios: P.horarios, horariosCartelera: P.horariosCartelera, tarifas: P.tarifas, personas: P.personas });
    const antes = fotoCeldas(y, m); const horAntes = JSON.stringify(P.horarios);
    let despues; let horDespues; let r;
    try { r = importar(b); despues = fotoCeldas(y, m); horDespues = JSON.stringify(P.horarios); }
    finally { const c = JSON.parse(copia); P.dias = c.dias; P.horarios = c.horarios; P.horariosCartelera = c.horariosCartelera; P.tarifas = c.tarifas; P.personas = c.personas; }
    const lista = [];
    for (const k of Object.keys(antes)) {
      const [fecha, l] = k.split('|'); const a0 = antes[k]; const a1 = despues[k];
      const partes = Object.keys(CAMPO_TXT).filter((c) => (a0[c] || '') !== (a1[c] || '')).map((c) => `${CAMPO_TXT[c]}: ${a0[c] || '—'} → ${a1[c] || '—'}`);
      if (partes.length) lista.push({ fecha, local: l, dia: diaTxt(fecha), etq: NOMBRE_LOCAL[l], texto: partes.join(' · ') });
    }
    const horarios = horAntes !== horDespues ? LOCALES.filter((l) => (JSON.parse(horAntes)[l] || '') !== (JSON.parse(horDespues)[l] || '')).map((l) => NOMBRE_LOCAL[l]) : [];
    res.json({ lista, horarios, tarifas: r ? r.tarifas : 0 });
  });

  // ---------- GLOSA (con un script que Cote pega en la planilla) ----------
  app.get('/api/prog/glosa/script', auth, (_req, res) => res.type('text/plain').send(scriptGlosa(P.glosa.clave)));
  app.post('/api/prog/glosa', auth, (req, res) => {
    const url = String((req.body || {}).url || '').trim();
    if (url && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) return fail(res, 400, 'La dirección debe ser la de la aplicación web del script (termina en /exec)');
    P.glosa.url = url; save(); res.json({ ok: true, url });
  });
  // «GLOSA de prueba» (Cote, 11 dic: probar con la planilla de noviembre): con la prueba activa, todo lo que se envía va a
  // la aplicación web de una COPIA de la GLOSA, con su propia foto del último envío, y el atajo acepta meses pasados (los
  // que se marcaron «al día» en la prueba). La GLOSA de verdad no se toca mientras la prueba esté activa.
  P.glosa.prueba ||= {};
  const enPrueba = () => Boolean(P.glosa.prueba.activa && P.glosa.prueba.url);
  const GLOSA_URL = () => (enPrueba() ? P.glosa.prueba.url : process.env.PROG_GLOSA_TEST_URL || P.glosa.url);
  app.post('/api/prog/glosa/prueba', auth, (req, res) => {
    const b = req.body || {};
    if (b.url != null) {
      const url = String(b.url || '').trim();
      const ok = !url || /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || (process.env.PROG_GLOSA_TEST_URL && /^http:\/\/127\.0\.0\.1:\d+\//.test(url));
      if (!ok) return fail(res, 400, 'La dirección debe ser la de la aplicación web del script de la copia (termina en /exec)');
      if (url && url === P.glosa.url) return fail(res, 400, 'Esa es la dirección de la GLOSA de verdad: para la prueba va la de la copia');
      P.glosa.prueba.url = url;
    }
    if (b.activa != null) P.glosa.prueba.activa = Boolean(b.activa) && Boolean(P.glosa.prueba.url);
    save(); res.json({ ok: true, prueba: { url: P.glosa.prueba.url || '', activa: enPrueba() } });
  });
  let envio = null; // envío en curso o el último
  // ---------- Enviar solo los cambios (Cote, 27 nov: «subir eso y que detecte los cambios que hubo… y simplemente aplique
  // ese cambio sobre la planilla, sin tener que cargarla entera») ----------
  // Foto de lo que quedó en la GLOSA en el último envío: montos por persona y área, shows y días con actividad
  function fotoMes(y, m) {
    const a = archivos(y, m);
    const personas = {};
    for (const d of a.detalle) { const k = `${d.dia}|${d.local}|${d.codigo}|${d.area}`; personas[k] = (personas[k] || 0) + (Number(d.monto) || 0); }
    const shows = {}; const ppto = {};
    for (const f of a.filas) {
      if (!/^\d+$/.test(f[0] || '')) continue;
      const k = `${f[0]}|${f[1]}`;
      ppto[k] ||= { activo: true, banda: false };
      if (f[2] === 'SHOW' && f[4] === 'BANDA') ppto[k].banda = true;
    }
    // Manda la nota (Cote, 11 dic): el nombre de cada show va a la GLOSA y, entre paréntesis, a quién se le transfiere cuando
    // no es el artista (Cote, 11 dic: «la transferencia se realiza a Azúcar Producciones… tendría que estar entre paréntesis»)
    for (const { fecha } of fechasMes(y, m)) for (const l of LOCALES) {
      const c = celda(fecha, l);
      if (abierto(fecha, l) && !showVacio(c.show)) shows[`${parse(fecha).d}|${l}`] = showGlosaPago(c.show, l).toUpperCase();
    }
    return { a, personas, shows, ppto };
  }
  const AREA_TXT = { dj: 'DJ', ent: 'entretención', camH: 'cámara en vivo', camV: 'cámara vertical', edi: 'edición' };
  const plata = (n) => `$${Number(n || 0).toLocaleString('es-CL')}`;
  function cambiosMes(y, m) {
    const mes = `${y}-${pad(m)}`;
    const antes = fotosGlosa()[mes];
    const ahora = fotoMes(y, m);
    if (!antes) return { sinFoto: true, ahora };
    const dia = (d) => { const f = ymd(y, m, Number(d)); return `${DIA_TURNO[parse(f).wd]} ${Number(d)}`; };
    const lista = []; const personas = []; const shows = []; const presupuesto = [];
    // Personas: por cada persona con algún cambio en un día y local, se mandan todos sus montos de ese día y local
    const todasP = [...new Set([...Object.keys(antes.personas), ...Object.keys(ahora.personas)])];
    const grupo = {};
    for (const k of todasP) {
      const v0 = antes.personas[k] || 0; const v1 = ahora.personas[k] || 0;
      if (v0 === v1) continue;
      const [d, l, cod, area] = k.split('|');
      lista.push(`${dia(d)} · ${ETQ[l]} · ${cod} (${AREA_TXT[area] || area}): ${v0 ? plata(v0) : '—'} → ${v1 ? plata(v1) : 'sin turno'}`);
      grupo[`${d}|${l}|${cod}`] = true;
    }
    for (const g of Object.keys(grupo)) {
      const [d, l, cod] = g.split('|');
      const areas = new Set(todasP.filter((k) => k.startsWith(`${g}|`)).map((k) => k.split('|')[3]));
      for (const area of areas) personas.push({ dia: Number(d), local: l, codigo: cod, area, monto: ahora.personas[`${g}|${area}`] || 0, antes: antes.personas[`${g}|${area}`] || 0 });
    }
    // Lo que cambió en una nota del atajo se manda aunque la foto diga que ya estaba (ver soloLoCambiado)
    const fz = (P.atajo && P.atajo.forzar && P.atajo.forzar[mes]) || { personas: [], shows: [] };
    for (const k of fz.personas) {
      const [d, l, cod, area] = k.split('|');
      const g = `${d}|${l}|${cod}`;
      if (grupo[g]) continue;
      grupo[g] = true;
      const v1 = ahora.personas[k] || 0;
      lista.push(`${dia(d)} · ${ETQ[l]} · ${cod} (${AREA_TXT[area] || area}): cambió en la nota → ${v1 ? plata(v1) : 'sin turno'}`);
      const areas = new Set([...todasP, ...fz.personas].filter((x) => x.startsWith(`${g}|`)).map((x) => x.split('|')[3]));
      for (const a2 of areas) personas.push({ dia: Number(d), local: l, codigo: cod, area: a2, monto: ahora.personas[`${g}|${a2}`] || 0, antes: antes.personas[`${g}|${a2}`] || 0 });
    }
    for (const k of new Set([...Object.keys(antes.ppto), ...Object.keys(ahora.ppto)])) {
      const p0 = antes.ppto[k] || { activo: false, banda: false }; const p1 = ahora.ppto[k] || { activo: false, banda: false };
      if (p0.activo === p1.activo && p0.banda === p1.banda) continue;
      const [d, l] = k.split('|');
      lista.push(`${dia(d)} · ${ETQ[l]} · presupuesto: ${!p1.activo ? 'sin actividad (queda en cero)' : p1.banda ? 'con banda tributo (+$35.000)' : 'con actividad'}`);
      presupuesto.push({ dia: Number(d), local: l, activo: p1.activo, banda: p1.banda, antes: { activo: Boolean(p0.activo), banda: Boolean(p0.banda) } });
    }
    for (const k of new Set([...Object.keys(antes.shows || {}), ...Object.keys(ahora.shows), ...fz.shows])) {
      const s0 = (antes.shows || {})[k] || ''; const s1 = ahora.shows[k] || '';
      if (s0 === s1 && !fz.shows.includes(k)) continue;
      const [d, l] = k.split('|');
      lista.push(s0 === s1 ? `${dia(d)} · ${ETQ[l]} · show: cambió en la nota → ${s1 || 'sin show'}` : `${dia(d)} · ${ETQ[l]} · show: ${s0 || '—'} → ${s1 || 'sin show'}`);
      shows.push({ dia: Number(d), local: l, nombre: s1, antes: s0 });
    }
    return { lista, personas, shows, presupuesto, ahora };
  }
  const guardarFoto = (mes, f) => { fotosGlosa()[mes] = { personas: f.personas, shows: f.shows, ppto: f.ppto, conShows: true }; };
  // La GLOSA ya está al día (por ejemplo, Cote la arregló a mano): se toma lo de la plataforma como punto de partida, sin enviar nada
  app.post('/api/prog/glosa/base', auth, (req, res) => {
    const { y, m } = mesDe((req.body || {}).mes);
    guardarFoto(`${y}-${pad(m)}`, fotoMes(y, m));
    if (P.atajo && P.atajo.forzar) delete P.atajo.forzar[`${y}-${pad(m)}`];
    save();
    res.json({ ok: true });
  });
  app.get('/api/prog/glosa/cambios', auth, (req, res) => {
    const { y, m } = mesDe(req.query.m);
    const c = cambiosMes(y, m);
    if (c.sinFoto) return res.json({ sinFoto: true });
    res.json({ lista: c.lista });
  });
  // Envía un mes a la GLOSA (completo o solo los cambios). Lo usan el botón de la pestaña GLOSA y el atajo de las notas.
  // Devuelve { code, body }: con code 200, body es el envío en curso; si no, el motivo.
  // Aviso de los turnos extra que no se enviaron por no tener monto (Cote, 11 dic: «aviso nombrando persona, día y local»)
  const avisoExtras = (xs) => (xs.length ? `No envié ${xs.map((e) => `el turno extra de ${e.nombre}, ${e.dia} en ${e.etq}`).join('; ')}: falta el monto entre paréntesis.` : '');
  function lanzarEnvio(y, m, solo, llenarOpt, origen, saltarExtras) {
    if (!GLOSA_URL()) return { code: 400, body: { error: 'Primero conecta la GLOSA' } };
    if (envio && envio.estado === 'enviando') return { code: 200, body: envio };
    // Ningún turno extra sale a la GLOSA sin su monto (Cote, 28 nov): se detiene y se pregunta. El atajo (Cote, 11 dic:
    // «necesito que esto sea automático») envía igual lo demás y deja fuera solo esos turnos extra, con aviso
    const sinMonto = extrasSinMonto(y, m);
    const saltar = Boolean(saltarExtras && sinMonto.length);
    if (sinMonto.length && !saltar) return { code: 409, body: { error: `Falta el monto de ${sinMonto.length} ${sinMonto.length === 1 ? 'turno extra' : 'turnos extra'} entre paréntesis`, faltanExtras: sinMonto } };
    const c = solo ? cambiosMes(y, m) : null;
    if (solo && c.sinFoto) return { code: 400, body: { error: 'Todavía no hay un envío completo de este mes con la plataforma: primero usa «Enviar y llenar el mes».' } };
    if (saltar && solo) {
      const fuera = new Set(sinMonto.map((e) => `${parse(e.fecha).d}|${e.local}|${e.codigo}|${e.area}`));
      c.personas = c.personas.filter((x) => !fuera.has(`${x.dia}|${x.local}|${x.codigo}|${x.area}`));
      if (!c.personas.length && !c.shows.length && !c.presupuesto.length) c.lista = [];
    }
    const xAviso = saltar ? avisoExtras(sinMonto) : '';
    if (solo && !c.lista.length) return { code: 400, body: { error: 'No hay cambios desde el último envío.', sinCambios: true, avisoExtras: xAviso } };
    const foto = solo ? c.ahora : fotoMes(y, m);
    const a = foto.a;
    const prueba = enPrueba();
    envio = { estado: 'enviando', mes: a.mes, desde: Date.now(), solo, cambios: solo ? c.lista.length : 0, prueba };
    // Manda la nota (Cote, 11 dic): la fila SHOW lleva el nombre del show con quien cobra entre paréntesis (sin el monto,
    // que escribe Cote a mano) y marca el día con actividad y la batería (BANDA)
    const filas = a.filas.map((f) => {
      if (String(f[2]).toUpperCase() !== 'SHOW') return f;
      const l = LOC_ETQ(f[1]); const sh = celda(ymd(y, m, Number(f[0])), l).show;
      return [f[0], f[1], 'SHOW', sh ? showGlosaPago(sh, l).toUpperCase() : '', ...f.slice(4)];
    });
    const datos = { clave: P.glosa.clave, pestana: a.pestana, anterior: a.anterior, b8: a.b8, filas, detalle: a.detalle, shows: [], bloques: a.bloques, mes: a.mesNum, anio: a.anio, llenar: !solo && llenarOpt !== false, origen: origen || 'Programación' };
    if (solo) datos.cambios = { personas: c.personas, shows: c.shows, presupuesto: c.presupuesto };
    // Manda la nota (Cote, 11 dic): solo se envía con el script versión 15, que escribe solo lo que cambió y lo anota en la
    // hoja CAMBIOS. Uno anterior no escribiría los shows o no dejaría el registro: se revisa la versión antes
    const version = fetch(`${GLOSA_URL()}?clave=${encodeURIComponent(P.glosa.clave)}`, { redirect: 'follow', signal: AbortSignal.timeout(60e3) })
      .then((r) => r.text()).then((t) => {
        let j; try { j = JSON.parse(t); } catch { throw new Error('La GLOSA no respondió como se esperaba (revisa que el script esté publicado como aplicación web)'); }
        if (j.error) throw new Error(j.error);
        if (!(Number(j.version) >= 15)) throw new Error(`No se envió nada: el script de la ${prueba ? 'copia de la GLOSA' : 'GLOSA'} es una versión anterior. Actualiza el script (pestaña GLOSA, «Copiar el script», versión 15) y vuelve a intentar.`);
      });
    version.then(() => fetch(GLOSA_URL(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos), redirect: 'follow', signal: AbortSignal.timeout(6 * 60e3) }))
      .then((r) => r.text()).then((t) => {
        let j; try { j = JSON.parse(t); } catch { throw new Error('La GLOSA no respondió como se esperaba (revisa que el script esté publicado como aplicación web)'); }
        if (j.error) throw new Error(j.error);
        const viejo = !(Number(j.version) >= 12);
        if (solo && viejo) throw new Error('El script de la GLOSA es una versión anterior y no sabe aplicar solo los cambios: no se cambió nada. Actualiza el script (pestaña GLOSA, «Actualizar el script») y vuelve a intentar.');
        guardarFoto(a.mes, foto);
        if (P.atajo && P.atajo.forzar) delete P.atajo.forzar[a.mes];
        envio = { estado: 'listo', mes: a.mes, a: Date.now(), solo, prueba, cambios: solo ? c.lista.length : 0, creada: Boolean(j.creada), aviso: [j.aviso || '', xAviso, viejo ? 'El script de la GLOSA es una versión anterior: le faltan los últimos cambios (por ejemplo, enviar solo los cambios). Actualiza el script (pestaña GLOSA, «Actualizar el script»).' : ''].filter(Boolean).join(' ') };
        // La GLOSA de verdad cambió: la Sala la vuelve a leer al tiro para que los GC lo muestren en segundos (Cote, 13 dic:
        // «quiero que los cambios que se hagan en la glosa lleguen al GC inmediatamente»)
        if (!prueba) { try { alEnviarGlosa(); } catch (e) { /* las pantallas igual la releen solas */ } }
      })
      .catch((e) => { envio = { estado: 'error', mes: a.mes, a: Date.now(), solo, prueba, error: clean(e && e.message, 300) || 'No se pudo enviar' }; })
      .finally(() => { P.glosa.ultimo = envio; save(); });
    return { code: 200, body: envio };
  }
  app.post('/api/prog/glosa/enviar', auth, (req, res) => {
    const b = req.body || {};
    const { y, m } = mesDe(b.mes);
    const r = lanzarEnvio(y, m, Boolean(b.soloCambios), b.llenar);
    res.status(r.code).json(r.body);
  });
  // ---------- Atajo del iPhone (pedido de Cote, 10 dic: «si yo cambiara algo en este texto de blog de notas,
  // automáticamente el programa actualiza el script e inmediatamente llega a la glosa y se arregla») ----------
  // El atajo junta las notas de Cote («12 cartelera de diciembre 2026», «12 turnos entretención…», «12 turnos cámara y
  // edición…») y las manda aquí con una clave propia del atajo (se genera sola y se ve en la pestaña GLOSA; nunca va en el
  // repositorio). Se carga lo que cambió (meses de este en adelante) y manda la nota, en turnos y shows (Cote, 11 dic): se
  // envían solo los cambios (script v15, que los anota en la hoja CAMBIOS). Freno (Cote, 11 dic: «si hay más de dos
  // cambios, me tienes que avisar»): con más de 2 cambios en un mes, o un mes nuevo, no se envía solo; queda pendiente
  // y Cote lo confirma en la pestaña GLOSA («Enviar los cambios pendientes»).
  P.atajo ||= {};
  if (!P.atajo.clave) { P.atajo.clave = crypto.randomBytes(16).toString('hex'); save(); }
  function partirNotas(texto) {
    const notas = []; let cur = null;
    for (const raw of String(texto || '').replace(/\r/g, '').split('\n')) {
      const s = sinCheck(raw).trim();
      const t = s.match(/^(\d{1,2})\s+(cartelera|turnos)\b(.*)$/i);
      if (t && Number(t[1]) >= 1 && Number(t[1]) <= 12) {
        const resto = plain(t[3]);
        const tipo = /^CARTELERA$/i.test(t[2]) ? 'cartelera' : /ENTRETEN/.test(resto) ? 'entretencion' : /CAM|EDIT/.test(resto) ? 'camaras' : '';
        const yy = (resto.match(/(\d{4}|\d{2})\s*$/) || [])[1];
        cur = tipo ? { tipo, m: Number(t[1]), y: yy ? (yy.length === 2 ? 2000 + Number(yy) : Number(yy)) : 0, lineas: [raw] } : null;
        if (cur) notas.push(cur);
        continue;
      }
      if (/^textos\s+publicaciones/i.test(s)) { cur = null; continue; } // esa nota no es de turnos
      if (cur) cur.lineas.push(raw);
    }
    return notas;
  }
  const esperarEnvio = async () => { for (let i = 0; i < 400 && envio && envio.estado === 'enviando'; i++) await new Promise((r) => setTimeout(r, 1000)); };
  const diffCeldas = (a0, a1) => Object.keys(a0).filter((k) => Object.keys(CAMPO_TXT).some((c) => (a0[k][c] || '') !== (a1[k][c] || ''))).length;
  // Cuántos cambios hizo Cote en la nota, como él los cuenta (11 dic: «Andrés… lo tuve que cambiar y puse a Dana. Y en
  // vez de Oscar en otro local, puse a Nico» son 2): uno por puesto cambiado; abrir o cerrar un día cuenta como uno
  const contarCambios = (a0, a1) => Object.keys(a0).reduce((n, k) => {
    if ((a0[k].abierto || '') !== (a1[k].abierto || '')) return n + 1;
    return n + Object.keys(CAMPO_TXT).filter((c) => (a0[k][c] || '') !== (a1[k][c] || '')).length;
  }, 0);
  // El cambio concreto, para la notificación del atajo (Cote, 11 dic: «Sería bueno que la notificación dijera cuál es el
  // cambio», por ejemplo «Andrés por Juan»): día, local, puesto, quién sale y quién entra
  const detalleCambios = (a0, a1) => {
    const out = [];
    for (const k of Object.keys(a0)) {
      const [fecha, l] = k.split('|'); const x0 = a0[k]; const x1 = a1[k] || {};
      const lugar = `${diaTxt(fecha)} ${ETQ[l]}`;
      if ((x0.abierto || '') !== (x1.abierto || '')) { out.push(`${lugar}: ${x1.abierto === 'sí' ? 'se abre' : 'cerrado'}`); continue; }
      for (const c of Object.keys(CAMPO_TXT)) {
        const v0 = x0[c] || ''; const v1 = x1[c] || '';
        if (v0 === v1) continue;
        if (c === 'show' || c === 'camNota') out.push(`${lugar} · ${CAMPO_TXT[c]}: ${v0 || '—'} → ${v1 || '—'}`);
        else out.push(`${lugar} · ${CAMPO_TXT[c]}: ${v0 && v1 ? `sale ${v0}, entra ${v1}` : v1 ? `entra ${v1}` : `sale ${v0}`}`);
      }
    }
    return out;
  };
  const FRENO = 5; // Cote, 11 dic: «Subirlo a 5» (antes 2)
  P.atajo.pendientes ||= {};
  P.atajo.creados ||= {}; // meses que creó el atajo (su primera nota los mandó completos a la GLOSA)
  // Solo lo que Cote cambió desde la nota anterior (Cote, 11 dic: «Debería ser la revisión con el último archivo del
  // registro, no con todos»): se guarda cada nota tal como llegó (una por mes y tipo) y la siguiente se compara con esa;
  // solo se carga lo que cambió entre las dos. La primera vez se guarda como punto de partida, sin cargar nada.
  P.atajo.notas ||= {};
  P.atajo.forzar ||= {};
  // Una vez (Cote, 11 dic: «Estos 13 pendientes no se envían»): los cambios de noviembre que cargó el atajo quedan en
  // Programación, sin aviso de pendientes, y la GLOSA de prueba los da por enviados
  if (!P.atajo.limpia1112) {
    P.atajo.limpia1112 = true; delete P.atajo.pendientes['2026-11'];
    if (enPrueba() && fotosGlosa()['2026-11']) guardarFoto('2026-11', fotoMes(2026, 11));
    save();
  }
  const TIPOS_NOTA = { entretencion: 'turnos de entretención', camaras: 'turnos de cámaras', cartelera: 'cartelera' };
  // Horarios de cada local en una nota de cartelera (los mismos que lee importar): { MK: texto, ... }
  function horariosDeNota(txt) {
    const out = {}; let local = ''; let horario = null;
    const cerrar = () => { if (local && horario && horario.some(Boolean)) out[local] = horario.join('\n').trim(); horario = null; };
    for (const raw0 of String(txt || '').split('\n')) {
      const raw = sinCheck(raw0); const s = raw.trim();
      if (/^\d{1,2}\s+CARTELERA/i.test(s)) continue;
      const enc = s.match(/^(MERCADO KENNEDY|KENNEDY|TOBALABA|FRIDA KAHLO|FRIDA)\s+([A-ZÉ]+)$/);
      if (enc && MESES.includes(plain(enc[2]))) { cerrar(); local = LOC_ETQ(enc[1]); horario = []; continue; }
      if (!local || /^Registros en:/i.test(s)) continue;
      if (/^(jue|vie|vier|sab|sáb|dom)[a-zé]*\.?\s+(\d{1,2})\s+-\s+(.+)$/i.test(s)) { cerrar(); continue; }
      if (horario) horario.push(raw.trimEnd());
    }
    cerrar();
    return out;
  }
  function soloLoCambiado(b) {
    const { y, m } = mesDe(b.mes);
    // La cartelera manda (Cote, 22 dic; consejo): sus horarios se guardan para ese mes con cada nota que llega, también la
    // primera y aunque no hayan cambiado
    if (b.cartelera != null) { const hn = horariosDeNota(b.cartelera); if (Object.keys(hn).length) Object.assign((P.horariosCartelera[b.mes] ||= {}), hn); }
    const prev = { mes: b.mes }; const nuevo = { mes: b.mes }; const sinRef = []; let hay = false;
    for (const t of Object.keys(TIPOS_NOTA)) {
      if (b[t] == null) continue;
      const k = `${b.mes}|${t}`;
      if (P.atajo.notas[k] == null) sinRef.push(t); else { prev[t] = P.atajo.notas[k]; nuevo[t] = b[t]; hay = true; }
      P.atajo.notas[k] = b[t];
    }
    // Mes nuevo (Cote, 11 dic: «al momento de crear una nueva se debería cargar completa… un nuevo mes»): la primera nota
    // de un mes que todavía no está en la GLOSA se carga entera en Programación
    // Un mes que creó el propio atajo (Cote, 13 dic: llegó la cartelera de enero, que creó el mes, y después los turnos
    // quedaron solo como «punto de partida»; «debería ser automático»): la primera nota de cada tipo también se carga entera
    const creado = Boolean(fotosGlosa()[b.mes]) && Boolean(P.atajo.creados[b.mes]) && sinRef.length > 0;
    if ((!fotosGlosa()[b.mes] || creado) && sinRef.length) {
      const todo = { mes: b.mes }; for (const t of sinRef) todo[t] = b[t];
      importar(todo);
    }
    if (creado && !hay) { save(); return { sinRef, n: 0, det: [], creado }; }
    if (!hay) { save(); return { sinRef, n: 0, det: [] }; }
    const copia = JSON.stringify({ dias: P.dias, horarios: P.horarios, horariosCartelera: P.horariosCartelera, tarifas: P.tarifas, personas: P.personas });
    const volver = () => { const c = JSON.parse(copia); P.dias = c.dias; P.horarios = c.horarios; P.horariosCartelera = c.horariosCartelera; P.tarifas = c.tarifas; P.personas = c.personas; };
    let fa; let ha; let fb; let hb; let crudo; let pa; let pb;
    try { importar(prev); fa = fotoCeldas(y, m); ha = JSON.parse(JSON.stringify(P.horarios)); pa = fotoMes(y, m); } finally { volver(); }
    try { importar(nuevo); fb = fotoCeldas(y, m); hb = JSON.parse(JSON.stringify(P.horarios)); crudo = JSON.parse(JSON.stringify(P.dias)); pb = fotoMes(y, m); } finally { volver(); }
    // Lo que cambió en la nota va siempre a la GLOSA (Cote, 11 dic: Danna → Kony no se envió porque la plataforma creía
    // que la GLOSA ya tenía a Kony): se anotan esas personas y shows, y el próximo envío los manda aunque la foto del
    // último envío diga que ya estaban; el script escribe solo las celdas que de verdad son distintas
    const fz = (P.atajo.forzar[b.mes] ||= { personas: [], shows: [] });
    for (const k of Object.keys(fa)) {
      const campos = Object.keys(CAMPO_TXT).filter((c) => (fa[k][c] || '') !== (fb[k][c] || ''));
      if (!campos.length) continue;
      const [f, l] = k.split('|');
      const dl = `${parse(f).d}|${l}|`;
      for (const pk of new Set([...Object.keys(pa.personas), ...Object.keys(pb.personas)])) if (pk.startsWith(dl) && (pa.personas[pk] || 0) !== (pb.personas[pk] || 0) && !fz.personas.includes(pk)) fz.personas.push(pk);
      const sk = `${parse(f).d}|${l}`;
      if ((pa.shows[sk] || '') !== (pb.shows[sk] || '') && !fz.shows.includes(sk)) fz.shows.push(sk);
      const nueva = (crudo[f] && crudo[f][l]) || {};
      let c = JSON.parse(JSON.stringify((P.dias[f] && P.dias[f][l]) || {}));
      if (campos.includes('abierto')) c = fb[k].abierto === 'sí' ? { ...JSON.parse(JSON.stringify(nueva)), abierto: true } : { abierto: false };
      else for (const x of campos) { if (nueva[x] != null && nueva[x] !== '') c[x] = JSON.parse(JSON.stringify(nueva[x])); else delete c[x]; if (x === 'dj') { if (nueva.extra) c.extra = nueva.extra; else delete c.extra; } }
      setCelda(f, l, c);
    }
    let hor = false;
    for (const l of LOCALES) if ((ha[l] || '') !== (hb[l] || '')) { hor = true; if (hb[l]) { P.horarios[l] = hb[l]; (P.horariosCartelera[`${y}-${pad(m)}`] ||= {})[l] = hb[l]; } else { delete P.horarios[l]; if (P.horariosCartelera[`${y}-${pad(m)}`]) delete P.horariosCartelera[`${y}-${pad(m)}`][l]; } }
    save();
    // Lo que Cote cambió es la diferencia entre las dos notas (aunque Programación ya lo tuviera)
    const det = detalleCambios(fa, fb);
    if (hor) det.push('horarios de la cartelera');
    return { sinRef, n: contarCambios(fa, fb) + (hor ? 1 : 0), det };
  }
  let atajoCola = Promise.resolve();
  // Copia de cada nota en la hoja NOTAS de la GLOSA (Cote, 11 dic, por Duet: «que Programación guarde sola una copia del
  // texto tal cual llegó, con fecha y hora de llegada… en una pestaña NOTAS»; necesita el script versión 16). Solo las
  // notas de turnos y cartelera que reconoce el atajo, no las demás notas del iPhone. Si la GLOSA no responde, quedan en
  // cola y se reintenta
  P.atajo.notasCola ||= [];
  const horaChile = () => new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago', hour12: false });
  let notasEnvio = Promise.resolve('');
  function guardarNotas() {
    notasEnvio = notasEnvio.then(async () => {
      let r = '';
      while (P.atajo.notasCola.length && GLOSA_URL()) {
        try {
          const resp = await fetch(GLOSA_URL(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clave: P.glosa.clave, nota: P.atajo.notasCola[0] }), redirect: 'follow', signal: AbortSignal.timeout(30e3) });
          let j; try { j = JSON.parse(await resp.text()); } catch { throw new Error('la GLOSA no respondió como se esperaba'); }
          if (!j.nota) throw new Error(/ocupada|Clave/.test(j.error || '') ? j.error : 'el script de la GLOSA es una versión anterior: falta actualizarlo a la versión 16 (pestaña GLOSA, «Copiar el script», pegarlo y crear una Nueva versión)');
          P.atajo.notasCola.shift(); P.atajo.notaError = ''; save();
          r = 'Guardé la nota en la hoja NOTAS de la GLOSA.';
        } catch (e) {
          r = `No pude guardar la nota en la hoja NOTAS de la GLOSA: ${clean(e && e.message, 250)}. Queda guardada y lo vuelvo a intentar.`;
          P.atajo.notaError = r; save();
          break;
        }
      }
      return r;
    }).catch(() => '');
    return notasEnvio;
  }
  const anotarNota = (notas, texto, origen, cuando) => {
    P.atajo.notasCola.push({ cuando: cuando || horaChile(), origen, notas, texto });
    if (P.atajo.notasCola.length > 50) P.atajo.notasCola.splice(0, P.atajo.notasCola.length - 50);
    save();
  };
  // Una vez (11 dic): la nota de diciembre que quedó como punto de partida también va a NOTAS, para compararla con la GLOSA
  if (!P.atajo.notaDic1112) {
    P.atajo.notaDic1112 = true;
    const ks = Object.keys(P.atajo.notas).filter((k) => k.startsWith('2026-12|'));
    if (ks.length) anotarNota(ks.map((k) => TIPOS_NOTA[k.split('|')[1]] || k).join('; '), ks.map((k) => P.atajo.notas[k]).join('\n\n'), 'Punto de partida de diciembre (guardado antes de esta hoja)');
    save();
  }
  setTimeout(() => { if (P.atajo.notasCola.length) guardarNotas(); }, 8000);
  setInterval(() => { if (P.atajo.notasCola.length) guardarNotas(); }, 10 * 60e3).unref();
  app.post('/api/prog/notas', express.text({ type: () => true, limit: '2mb' }), async (req, res) => {
    const k = String(req.query.k || req.get('x-atajo') || '');
    const ok = k.length === P.atajo.clave.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(P.atajo.clave));
    if (!ok) return res.status(401).type('text/plain').send('Clave del atajo incorrecta');
    let texto = typeof req.body === 'string' ? req.body : req.body && typeof req.body.texto === 'string' ? req.body.texto : '';
    try { const j = JSON.parse(texto); if (j && typeof j.texto === 'string') texto = j.texto; } catch { /* texto plano */ }
    const llegadas = partirNotas(texto);
    if (llegadas.length) anotarNota(llegadas.map((n) => clean(n.lineas[0], 60)).join('; '), llegadas.map((n) => n.lineas.join('\n')).join('\n\n'), 'Atajo del iPhone');
    const notaG = llegadas.length ? guardarNotas() : Promise.resolve('');
    const lineaNota = () => Promise.race([notaG, new Promise((r) => setTimeout(() => r(''), 30e3))]);
    const hoy = new Date(Date.now() - 3 * 3600e3); const desde = hoy.getUTCFullYear() * 12 + hoy.getUTCMonth() + 1;
    const prueba = enPrueba();
    const meses = {};
    const leidas = []; const repetidas = [];
    for (const n of partirNotas(texto)) {
      const y = n.y || hoy.getUTCFullYear();
      // Con la GLOSA de prueba: solo los meses marcados «al día» en la prueba (también los que ya pasaron, como noviembre)
      if (prueba ? !fotosGlosa()[`${y}-${pad(n.m)}`] : y * 12 + n.m < desde) continue; // meses que ya pasaron: no se tocan
      const b = (meses[`${y}-${pad(n.m)}`] ||= { mes: `${y}-${pad(n.m)}` });
      // Una sola nota por mes y tipo: la primera que llega, que es la modificada más recientemente (Cote, 11 dic: una
      // nota más antigua con el mismo título tapaba el cambio y el atajo decía «sin cambios»)
      if (b[n.tipo]) { repetidas.push(clean(n.lineas[0], 60)); continue; }
      b[n.tipo] = n.lineas.join('\n');
      leidas.push(clean(n.lineas[0], 60));
    }
    const lista = Object.values(meses).sort((a, b) => a.mes.localeCompare(b.mes));
    if (!lista.length) {
      // Qué llegó (Cote, 11 dic: para saber por qué no se cargó nada): las notas reconocidas o, si no hay, el comienzo del texto
      const vistas = partirNotas(texto);
      const llego = vistas.length
        ? `Llegaron ${vistas.length} ${vistas.length === 1 ? 'nota' : 'notas'}: ${vistas.map((n) => `${clean(n.lineas[0], 60)} (${n.lineas.length - 1} líneas)`).join('; ')}.`
        : `Llegó un texto de ${texto.length} letras sin títulos de notas reconocibles; empieza con «${clean(texto.replace(/\s+/g, ' '), 80)}».`;
      const marcados = Object.keys(fotosGlosa()).sort().join(', ') || 'ninguno';
      const msg = `${prueba ? `GLOSA de prueba: no encontré notas de un mes marcado «al día» en la prueba (marcados: ${marcados}).` : 'No encontré notas de turnos o cartelera de este mes en adelante.'} No cambié nada. ${llego}`;
      const ln = await lineaNota();
      P.atajo.ultimo = { a: Date.now(), resumen: [msg, ln].filter(Boolean).join(' ') }; save();
      return res.type('text/plain').send([msg, ln].filter(Boolean).join('\n'));
    }
    const resumen = [];
    const aEnviar = [];
    for (const b of lista) {
      const { y, m } = mesDe(b.mes);
      const { sinRef, n, det, creado } = soloLoCambiado(b);
      const cuales = det.length ? ` (${det.slice(0, 6).join('; ')}${det.length > 6 ? `; y ${det.length - 6} más` : ''})` : '';
      save();
      const nombre = `${prueba ? '(prueba) ' : ''}${titulo(MESES[m - 1])} ${y}`;
      const c = cambiosMes(y, m);
      const nGlosa = c.sinFoto ? 0 : c.lista.length;
      // Mes nuevo: se envía completo a la GLOSA (crea la pestaña del mes), sin freno
      if (c.sinFoto) {
        delete P.atajo.pendientes[b.mes];
        P.atajo.creados[b.mes] = true;
        resumen.push(`${nombre}: mes nuevo. Lo cargué completo en Programación y lo envío completo a la GLOSA${prueba ? ' de prueba' : ''}.`);
        aEnviar.push({ y, m, nombre, completo: true });
        continue;
      }
      // Primera nota de un tipo en un mes que creó el atajo: se carga entera y se envía sin freno, como un mes nuevo
      if (creado && n <= FRENO) {
        resumen.push(`${nombre}: primera nota de ${sinRef.map((t) => TIPOS_NOTA[t]).join(', ')} de este mes. La cargué completa en Programación${nGlosa ? ` y la envío a la GLOSA${prueba ? ' de prueba' : ''}` : ''}.`);
        if (nGlosa) aEnviar.push({ y, m, nombre, n: nGlosa });
        continue;
      }
      if (sinRef.length && !creado) resumen.push(`${nombre}: guardé esta versión de ${sinRef.map((t) => TIPOS_NOTA[t]).join(', ')} como punto de partida; la próxima vez cargo solo lo que cambies.`);
      // Sin cambios en la nota: no se envía nada (lo que se haya cambiado a mano en Programación va con el botón de la GLOSA)
      if (!n) { if (!sinRef.length) resumen.push(`${nombre}: sin cambios.`); continue; }
      const cuantos = `${n} ${n === 1 ? 'cambio' : 'cambios'}${cuales}`;
      // Freno: más de 5 cambios o cambios que ya estaban esperando la confirmación de Cote. El aviso los dice todos, sin
      // montos (Cote, 11 dic: «los siete cambios yo quiero verlos contigo»)
      if (n > FRENO || P.atajo.pendientes[b.mes]) {
        const ya = P.atajo.pendientes[b.mes];
        P.atajo.pendientes[b.mes] = { a: Date.now(), nuevo: false, prueba };
        const todos = `${n} ${n === 1 ? 'cambio' : 'cambios'}${det.length ? ` (${det.join('; ')})` : ''}`;
        resumen.push(ya && n <= FRENO
          ? `${nombre}: ${todos}, que se suman a los que esperan tu revisión. No envié nada: revísalos en Programación, pestaña GLOSA, y toca «Enviar los cambios pendientes».`
          : `${nombre}: ${todos} esperando tu revisión. Como son más de ${FRENO}, no los envié: revísalos en Programación, pestaña GLOSA, y toca «Enviar los cambios pendientes».`);
        continue;
      }
      if (!nGlosa) { resumen.push(`${nombre}: ${cuantos} cargados en Programación. No cambia ningún monto, presupuesto ni show de la GLOSA, así que no envié nada (si entró alguien nuevo, revisa que tenga tarifa en Equipo).`); continue; }
      resumen.push(`${nombre}: ${cuantos}; los envío a la GLOSA${prueba ? ' de prueba' : ''}.`);
      aEnviar.push({ y, m, nombre, n });
    }
    resumen.push(`Notas leídas: ${leidas.join('; ')}.${repetidas.length ? ` No usé ${repetidas.length === 1 ? 'esta nota repetida, más antigua' : 'estas notas repetidas, más antiguas'}: ${repetidas.join('; ')}.` : ''}`);
    P.atajo.ultimo = { a: Date.now(), resumen: resumen.join(' ') }; save();
    // La notificación del iPhone dice cómo terminó el envío (Cote, 11 dic: «¿de qué manera me notificas?»): se espera
    // hasta 40 s; si la GLOSA tarda más, el resultado queda en Programación, pestaña GLOSA («Última vez»)
    const fin = enviarCola(aEnviar);
    const txts = aEnviar.length ? await Promise.race([fin, new Promise((r) => setTimeout(() => r(null), ATAJO_ESPERA))]) : [];
    if (txts) resumen.push(...txts);
    else {
      resumen.push(`El envío a la GLOSA${prueba ? ' de prueba' : ''} sigue en curso (tarda unos minutos): el resultado queda en Programación, pestaña GLOSA, en «Última vez».`);
      for (const x of aEnviar) { const a2 = avisoExtras(extrasSinMonto(x.y, x.m)); if (a2) resumen.push(`${x.nombre}: ${a2}`); }
    }
    const ln = await lineaNota();
    if (ln) { resumen.push(ln); P.atajo.ultimo = { a: Date.now(), resumen: `${(P.atajo.ultimo && P.atajo.ultimo.resumen) || ''} ${ln}`.trim() }; save(); }
    res.type('text/plain').send(resumen.join('\n'));
  });
  const ATAJO_ESPERA = Number(process.env.PROG_ATAJO_ESPERA) || 40e3;
  // Los envíos van uno tras otro, en segundo plano (la GLOSA puede tardar minutos). Quedan anotados hasta terminar: si el
  // servidor se reinicia en medio (por ejemplo, al publicar), se vuelven a enviar solos al arrancar (Cote, 11 dic: el
  // cambio Danna → Kony no quedó escrito en la GLOSA de prueba porque una publicación cortó el envío)
  P.atajo.enCola ||= [];
  function enviarCola(lista) {
    for (const x of lista) if (!P.atajo.enCola.some((q) => q.y === x.y && q.m === x.m)) P.atajo.enCola.push({ y: x.y, m: x.m, nombre: x.nombre, completo: Boolean(x.completo), n: x.n });
    save();
    const txts = [];
    const tanda = atajoCola.then(async () => {
      for (const x of lista) {
        await esperarEnvio();
        const r = lanzarEnvio(x.y, x.m, !x.completo, undefined, 'Atajo del iPhone', true);
        if (r.code === 200) await esperarEnvio();
        const fin = r.code === 200 ? envio : { estado: 'error', error: r.body.error };
        const txt = fin.estado === 'listo'
          ? `${x.nombre}: enviado a la GLOSA${x.completo ? ' completo' : x.n ? `: ${x.n} ${x.n === 1 ? 'cambio' : 'cambios'}` : ''}.${fin.aviso ? ` ${fin.aviso}` : ''}`
          : r.body.sinCambios ? `${x.nombre}: la GLOSA ya estaba al día.${r.body.avisoExtras ? ` ${r.body.avisoExtras}` : ''}` : `${x.nombre}: no se pudo enviar a la GLOSA: ${fin.error || 'sin respuesta'}`;
        txts.push(txt);
        P.atajo.enCola = P.atajo.enCola.filter((q) => !(q.y === x.y && q.m === x.m));
        P.atajo.ultimo = { a: Date.now(), resumen: `${(P.atajo.ultimo && P.atajo.ultimo.resumen) || ''} ${txt}`.trim() }; save();
      }
    }).catch(() => {});
    atajoCola = tanda;
    return tanda.then(() => txts);
  }
  // Una vez (11 dic): el envío de noviembre a la GLOSA de prueba que cortó la publicación de las 19:07 se reanuda solo
  if (!P.atajo.reenvio1112) {
    P.atajo.reenvio1112 = true;
    if (enPrueba() && fotosGlosa()['2026-11'] && cambiosMes(2026, 11).lista.length && !P.atajo.enCola.some((q) => q.y === 2026 && q.m === 11)) P.atajo.enCola.push({ y: 2026, m: 11, nombre: '(prueba) Noviembre 2026' });
    save();
  }
  // Una vez (11 dic, Duet revisó la copia: sigue Danna el viernes 13 en Frida): se envía a la GLOSA de prueba el cambio
  // Danna → Kony que no salió porque la plataforma creía que la copia ya tenía a Kony; el script escribe solo esas celdas
  if (!P.atajo.kony1112) {
    P.atajo.kony1112 = true;
    if (enPrueba() && fotosGlosa()['2026-11']) {
      const ks = Object.keys(fotoMes(2026, 11).personas).filter((k) => /^13\|FRIDA\|KONY/.test(k));
      if (ks.length) {
        const fz = (P.atajo.forzar['2026-11'] ||= { personas: [], shows: [] });
        for (const k of [...ks, `13|FRIDA|DANNA|${ks[0].split('|')[3]}`]) if (!fz.personas.includes(k)) fz.personas.push(k);
        if (!P.atajo.enCola.some((q) => q.y === 2026 && q.m === 11)) P.atajo.enCola.push({ y: 2026, m: 11, nombre: '(prueba) Noviembre 2026' });
      }
    }
    save();
  }
  // Una vez (11 dic, Cote por Duet: «Los eventos todavía no. El resto sí»): la nota de diciembre que quedó como punto de
  // partida traía diferencias con la GLOSA real. Se carga en Programación y se envían esas diferencias a la GLOSA real,
  // sin los eventos 80s (lunes 7 y sábado 19: el show de 80s y Liza). El resultado queda en la hoja NOTAS de la GLOSA
  if (!P.atajo.dicNota1112) {
    P.atajo.dicNota1112 = true; save();
    const ks = Object.keys(P.atajo.notas).filter((k) => k.startsWith('2026-12|'));
    if (!enPrueba() && ks.length && fotosGlosa()['2026-12']) setTimeout(() => {
      try {
        const nuevo = { mes: '2026-12' }; for (const k of ks) nuevo[k.split('|')[1]] = P.atajo.notas[k];
        const antes = JSON.parse(JSON.stringify(P.dias));
        const fa = fotoCeldas(2026, 12);
        importar(nuevo);
        const liza = (v) => /liza/i.test(JSON.stringify(v || ''));
        const ochentas = (sh) => /80/.test(JSON.stringify((sh && sh.nombre) || sh || ''));
        for (const { fecha } of fechasMes(2026, 12)) {
          const d = parse(fecha).d;
          if (d !== 7 && d !== 19) continue;
          for (const l of LOCALES) {
            const old = antes[fecha] && antes[fecha][l] ? JSON.parse(JSON.stringify(antes[fecha][l])) : null;
            const cur = P.dias[fecha] && P.dias[fecha][l];
            if (!cur) continue;
            if (d === 7) { if (old) P.dias[fecha][l] = old; else delete P.dias[fecha][l]; continue; }
            if (ochentas(cur.show) && !ochentas(old && old.show)) { if (old && old.show) cur.show = old.show; else delete cur.show; }
            for (const x of Object.keys(cur)) if (x !== 'show' && liza(cur[x]) && !liza(old && old[x])) { if (old && old[x] != null) cur[x] = old[x]; else delete cur[x]; }
          }
        }
        save();
        const fb = fotoCeldas(2026, 12);
        const det = detalleCambios(fa, fb); const n = contarCambios(fa, fb);
        const nombre = 'Diciembre 2026 (nota guardada)';
        if (!n) { anotarNota('Resultado de la nota de diciembre', 'La nota de diciembre no trae diferencias con lo que había en Programación: no envié nada.', 'Programación'); guardarNotas(); return; }
        enviarCola([{ y: 2026, m: 12, nombre, n }]).then((txts) => {
          anotarNota('Resultado de la nota de diciembre', `Cargué en Programación y envié a la GLOSA ${n} ${n === 1 ? 'cambio' : 'cambios'} de la nota de diciembre (sin los eventos 80s del lunes 7 y el sábado 19): ${det.join('; ')}.\n\nResultado: ${txts.join(' ')}`, 'Programación');
          guardarNotas();
        });
      } catch (e) {
        anotarNota('Resultado de la nota de diciembre', `No pude cargar la nota de diciembre: ${clean(e && e.message, 200)}`, 'Programación'); guardarNotas();
      }
    }, 15000);
  }
  // Una vez (12 dic, Duet: el evento 80s del lunes 7 cayó en el domingo 6 de Frida en la carga de la tarde del 11): el
  // domingo 6 de Frida vuelve a como estaba en el respaldo del 11 a las 05:00, antes de esa carga. Con DOM6_ENVIAR se envía
  // solo ese día a la GLOSA; sin él, la GLOSA ya está corregida a mano y solo se anota como enviado
  const DOM6_ENVIAR = false;
  if (!P.atajo.dom6Frida1212) {
    P.atajo.dom6Frida1212 = true; save();
    if (!enPrueba() && fotosGlosa()['2026-12']) setTimeout(() => {
      const tit = 'Domingo 6 de Frida';
      try {
        const zlib = require('zlib');
        const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, 'respaldos', 'respaldo-2026-12-11.json.gz'))).toString('utf8'));
        const Q = JSON.parse((j.archivos || {})['programacion.json'] || '{}');
        const old = Q.dias && Q.dias['2026-12-06'] && Q.dias['2026-12-06'].FRIDA;
        if (!old) throw new Error('el respaldo del 11 no tiene el domingo 6 de Frida');
        const fa = fotoCeldas(2026, 12);
        setCelda('2026-12-06', 'FRIDA', old);
        save();
        const fb = fotoCeldas(2026, 12);
        const det = detalleCambios(fa, fb); const n = contarCambios(fa, fb);
        if (!n) { anotarNota(tit, 'El domingo 6 de Frida ya estaba como en el respaldo: no cambié nada.', 'Programación'); guardarNotas(); return; }
        if (DOM6_ENVIAR) {
          enviarCola([{ y: 2026, m: 12, nombre: 'Diciembre 2026 (domingo 6 de Frida)', n }]).then((txts) => {
            anotarNota(tit, `Dejé el domingo 6 de Frida como estaba antes de la carga del 11 (${det.join('; ')}) y lo envié a la GLOSA.\n\nResultado: ${txts.join(' ')}`, 'Programación');
            guardarNotas();
          });
        } else {
          const f0 = fotosGlosa()['2026-12']; const ahora = fotoMes(2026, 12);
          for (const k of Object.keys(f0.personas)) if (k.startsWith('6|FRIDA|')) delete f0.personas[k];
          for (const k of Object.keys(ahora.personas)) if (k.startsWith('6|FRIDA|')) f0.personas[k] = ahora.personas[k];
          save();
          anotarNota(tit, `Dejé el domingo 6 de Frida como estaba antes de la carga del 11 (${det.join('; ')}), igual que la GLOSA corregida a mano. No envié nada.`, 'Programación');
          guardarNotas();
        }
      } catch (e) { anotarNota(tit, `No pude arreglar el domingo 6 de Frida: ${clean(e && e.message, 200)}`, 'Programación'); guardarNotas(); }
    }, 15000);
  }
  // Una vez (11 dic): los shows ya enviados se anotan con quien cobra entre paréntesis (así no se reenvían todos; en la
  // GLOSA Cote ya lo escribía a mano), salvo el viernes 11 en Tobalaba, que se paga a Azúcar Producciones (Cote, 11 dic)
  // y se envía solo a la GLOSA
  if (!P.atajo.pago1112) {
    P.atajo.pago1112 = true;
    const base = (t) => String(t || '').replace(/\([^()]*\)/g, ' ').replace(/["“”«»]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
    const sh11 = (P.dias['2026-12-11'] || {}).TOB;
    if (sh11 && sh11.show && /feli[sz]ola/i.test(JSON.stringify(sh11.show)) && !sh11.show.persona) sh11.show.persona = 'Azúcar Producciones';
    for (const mapa of [P.glosa.enviado, P.glosa.prueba && P.glosa.prueba.enviado]) {
      if (!mapa) continue;
      for (const mes of Object.keys(mapa)) {
        const f0 = mapa[mes]; if (!f0 || !f0.shows) continue;
        const { y, m } = mesDe(mes);
        for (const k of Object.keys(f0.shows)) {
          if (mes === '2026-12' && k === '11|TOB') continue;
          const [d, l] = k.split('|'); const c = celda(ymd(y, m, Number(d)), l);
          if (showVacio(c.show)) continue;
          const v = showGlosaPago(c.show, l).toUpperCase();
          if (base(v) === base(f0.shows[k])) f0.shows[k] = v;
        }
      }
    }
    save();
    const c12 = !enPrueba() && fotosGlosa()['2026-12'] ? cambiosMes(2026, 12) : null;
    if (c12 && c12.shows.some((x) => `${x.dia}|${x.local}` === '11|TOB')) setTimeout(() => {
      const n = cambiosMes(2026, 12).lista.length;
      if (n > FRENO) return;
      enviarCola([{ y: 2026, m: 12, nombre: 'Diciembre 2026 (show del viernes 11 en Tobalaba)', n }]).then((txts) => {
        anotarNota('Show del viernes 11 en Tobalaba', `Envié a la GLOSA el show del viernes 11 en Tobalaba con quien cobra entre paréntesis (Azúcar Producciones).\n\nResultado: ${txts.join(' ')}`, 'Programación');
        guardarNotas();
      });
    }, 15000);
  }
  if (P.atajo.enCola.length) setTimeout(() => {
    const lista = P.atajo.enCola.filter((x) => (enPrueba() ? fotosGlosa()[`${x.y}-${pad(x.m)}`] : true));
    P.atajo.enCola = [];
    if (!lista.length) { save(); return; }
    P.atajo.ultimo = { a: Date.now(), resumen: `${(P.atajo.ultimo && P.atajo.ultimo.resumen) || ''} (Al arrancar había un envío pendiente a la GLOSA: lo envío.)`.trim() };
    enviarCola(lista);
  }, 5000);
  // Una vez (Cote, 13 dic: «debería ser automático»): los turnos de enero 2027 llegaron después de la cartelera, que creó
  // el mes, y quedaron solo como punto de partida. Se cargan enteros en Programación y se envía a la GLOSA lo que falta
  if (!P.atajo.fixEnero27) {
    P.atajo.fixEnero27 = true;
    const todo = { mes: '2027-01' };
    for (const t of ['entretencion', 'camaras']) if (P.atajo.notas[`2027-01|${t}`] != null) todo[t] = P.atajo.notas[`2027-01|${t}`];
    if (fotosGlosa()['2027-01']) P.atajo.creados['2027-01'] = true;
    if (fotosGlosa()['2027-01'] && (todo.entretencion || todo.camaras)) {
      importar(todo); save();
      setTimeout(() => {
        const n = cambiosMes(2027, 1).lista.length;
        const cuales = ['entretencion', 'camaras'].filter((t) => todo[t]).map((t) => TIPOS_NOTA[t]).join(' y ');
        if (!n) { anotarNota('Turnos de enero 2027', `Cargué en Programación los ${cuales} de enero 2027; no había nada nuevo que enviar a la GLOSA.`, 'Programación'); guardarNotas(); return; }
        enviarCola([{ y: 2027, m: 1, nombre: 'Enero 2027 (turnos)', n }]).then((txts) => {
          anotarNota('Turnos de enero 2027', `Cargué en Programación los ${cuales} de enero 2027 y los envié a la GLOSA.\n\nResultado: ${txts.join(' ')}`, 'Programación');
          guardarNotas();
        });
      }, 20000);
    } else save();
  }
  // Cambios que el freno dejó pendientes, con la lista de lo que se enviaría (sin montos de shows)
  const pendientes = () => Object.keys(P.atajo.pendientes).sort().map((mes) => {
    const { y, m } = mesDe(mes); const c = cambiosMes(y, m);
    return { mes, nombre: `${titulo(MESES[m - 1])} ${y}`, nuevo: Boolean(c.sinFoto), lista: c.sinFoto ? [] : c.lista, prueba: Boolean(P.atajo.pendientes[mes].prueba) };
  });
  app.get('/api/prog/atajo', auth, (req, res) => res.json({ url: `${/^(localhost|127\.)/.test(req.get('host')) ? req.protocol : 'https'}://${req.get('host')}/api/prog/notas?k=${P.atajo.clave}`, ultimo: P.atajo.ultimo || null, pendientes: pendientes(), prueba: { url: P.glosa.prueba.url || '', activa: enPrueba() }, freno: FRENO }));
  // Cote confirma los cambios pendientes de un mes: se envían (solo los cambios; un mes nuevo, completo)
  app.post('/api/prog/atajo/enviar', auth, (req, res) => {
    const { y, m } = mesDe((req.body || {}).mes); const mes = `${y}-${pad(m)}`;
    if (envio && envio.estado === 'enviando') return fail(res, 409, 'Hay un envío a la GLOSA en curso: espera un momento y vuelve a tocar el botón');
    const c = cambiosMes(y, m);
    const r = c.sinFoto ? lanzarEnvio(y, m, false, undefined, 'Atajo del iPhone') : lanzarEnvio(y, m, true, undefined, 'Atajo del iPhone', true);
    if (r.code === 200 || r.body.sinCambios) { delete P.atajo.pendientes[mes]; save(); }
    res.status(r.code).json(r.body);
  });
  // Descartar el aviso (los cambios quedan cargados en Programación y salen en el próximo envío)
  app.post('/api/prog/atajo/descartar', auth, (req, res) => {
    const { y, m } = mesDe((req.body || {}).mes);
    delete P.atajo.pendientes[`${y}-${pad(m)}`]; save();
    res.json({ ok: true, pendientes: pendientes() });
  });
  app.get('/api/prog/glosa/estado', auth, (_req, res) => res.json(envio || P.glosa.ultimo || { estado: 'nada' }));
  // Lee la hoja TURNOS de la GLOSA y la compara con lo que hay en la plataforma
  app.get('/api/prog/glosa/leer', auth, async (req, res) => {
    if (!GLOSA_URL()) return fail(res, 400, 'Primero conecta la GLOSA');
    const { y, m } = mesDe(req.query.m);
    try {
      const r = await fetch(`${GLOSA_URL()}?clave=${encodeURIComponent(P.glosa.clave)}`, { redirect: 'follow', signal: AbortSignal.timeout(60e3) });
      const j = JSON.parse(await r.text());
      if (j.error) return fail(res, 502, j.error);
      const filas = (j.filas || []).map((f) => f.map((x) => String(x).trim()));
      const mesGlosa = Number((filas[0] || [])[1]); const anioGlosa = Number((filas[0] || [])[3]);
      const a = archivos(y, m);
      // El nombre del show no se compara: lo pone Cote en la GLOSA (Cote, 4 dic)
      const norm = (f) => f.slice(0, 5).map((x, i) => (i === 3 && String(f[2]).toUpperCase() === 'SHOW' ? '' : String(x || '').trim())).join('-').replace(/-+$/, '');
      const enGlosa = filas.filter((f) => /^\d+$/.test(f[0] || '')).map(norm);
      const aca = a.filas.filter((f) => /^\d+$/.test(f[0] || '')).map(norm);
      res.json({
        mesGlosa, anioGlosa, mismoMes: mesGlosa === m && anioGlosa === y, pestana: (filas[0] || [])[5] || '',
        soloGlosa: enGlosa.filter((x) => !aca.includes(x)), soloAca: aca.filter((x) => !enGlosa.includes(x)), iguales: enGlosa.filter((x) => aca.includes(x)).length,
        bloque: filas.map((f) => f.filter((x, i) => x || i < 2).join('-').replace(/-+$/, '')).join('\n'),
      });
    } catch (e) { fail(res, 502, `No se pudo leer la GLOSA: ${clean(e && e.message, 200)}`); }
  });
  // Trae los shows de la hoja TURNOS de la GLOSA a los días que aún no tienen show
  app.post('/api/prog/glosa/traer', auth, async (req, res) => {
    if (!GLOSA_URL()) return fail(res, 400, 'Primero conecta la GLOSA');
    try {
      const r = await fetch(`${GLOSA_URL()}?clave=${encodeURIComponent(P.glosa.clave)}`, { redirect: 'follow', signal: AbortSignal.timeout(60e3) });
      const j = JSON.parse(await r.text());
      if (j.error) return fail(res, 502, j.error);
      const filas = (j.filas || []).map((f) => f.map((x) => String(x).trim()));
      const m = Number((filas[0] || [])[1]); const y = Number((filas[0] || [])[3]);
      if (!m || !y) return fail(res, 400, 'La hoja TURNOS no tiene el mes y el año en la fila 1');
      const bloque = filas.filter((f) => /^\d+$/.test(f[0] || '') && (f[2] || '').toUpperCase() === 'SHOW').map((f) => f.slice(0, 5).join('-')).join('\n');
      let n = 0;
      for (const f of filasDeBloque(bloque)) {
        const fecha = ymd(y, m, Number(f[0])); const l = LOC_ETQ(f[1]);
        if (!l || !showVacio(celda(fecha, l).show)) continue;
        const c = { ...celda(fecha, l), abierto: true, show: leerShowGlosa(f[3], f[4] === 'BANDA', l, parse(fecha).wd) };
        setCelda(fecha, l, c); n++;
      }
      save(); res.json({ ok: true, mes: `${y}-${pad(m)}`, shows: n });
    } catch (e) { fail(res, 502, `No se pudo leer la GLOSA: ${clean(e && e.message, 200)}`); }
  });

  // Los shows salen de la GLOSA, automático (Cote, 4 dic: «esa parte donde están los shows escritos a mano no debería ir
  // más y debería ser automático»): con lo último que leyó la Sala de la cartelera de cada local (light.js, cada 10 min),
  // si el show de un día es otro que el de la plataforma, la plataforma toma el de la GLOSA. Si es el mismo, se queda con
  // el suyo (sabe si es tributo o doble, para «Tributo a» / «Doble de»). Un día sin show en la GLOSA no se toca.
  const VENUE = { MK: 'kennedy', FRIDA: 'frida', TOB: 'tobalaba' };
  const base = (t) => plain(String(t || '').replace(/\([^()]*\)/g, ' ').replace(/["“”«»]/g, ' '))
    .replace(/^(?:(?:EL\s+)?BINGO(?:\s+DE\s+\S+)?|(?:NOCHE|TARDE)\s+DE\s+JUEGOS|LOS\s+JUEGOS\s+DE\s+[^+]+)\s*\+\s*/, '')
    .replace(/\s*\+\s*KARAOKE\s*$/, '').replace(/^(?:BANDA\s+)?TRIBUTO\s+A\s+|^DOBLE\s+DE\s+|^STAND\s+UP:\s*/, '')
    .replace(/[^A-Z0-9Ñ]+/g, ' ').trim();
  async function desdeGlosa(y, m) {
    if (!glosaShows) return 0;
    let n = 0;
    for (const l of LOCALES) {
      if (!VENUE[l]) continue;
      let dias = null;
      try { dias = await glosaShows(VENUE[l], y, m); } catch { dias = null; }
      if (!dias) continue;
      for (const [d, txt] of Object.entries(dias)) {
        const t = clean(txt, 160); const fecha = ymd(y, m, Number(d));
        if (!t || !Number(d) || fecha.slice(0, 7) !== `${y}-${pad(m)}`) continue;
        const c = celda(fecha, l); const sh = c.show;
        if (sh && [showGlosa(sh, l), showCartelera(sh, l)].some((x) => base(x) === base(t))) continue;
        const nuevo = leerShowGlosa(t, false, l, parse(fecha).wd);
        if (sh && JSON.stringify(limpiaShow(nuevo)) === JSON.stringify(limpiaShow({ ...sh, persona: '', monto: '' }))) continue;
        setCelda(fecha, l, { ...c, abierto: true, show: nuevo }); n++;
      }
    }
    if (n) save();
    return n;
  }
  const alDia = () => { const h = new Date(); const y = h.getFullYear(); const m = h.getMonth() + 1; return [[y, m], m === 12 ? [y + 1, 1] : [y, m + 1]]; };
  const sincronizar = () => alDia().reduce((p, [y, m]) => p.then(() => desdeGlosa(y, m)), Promise.resolve()).catch(() => {});
  // Desde el 11 dic manda la nota (Cote: «el que manda es… la nota… Tanto show como turnos»): la plataforma ya no toma
  // los shows de la GLOSA sola. desdeGlosa queda solo para leerlos a pedido (PROG_SHOWS_DESDE_GLOSA=1 vuelve a lo de antes).
  if (glosaShows && process.env.PROG_SHOWS_DESDE_GLOSA === '1') { setTimeout(sincronizar, 20e3).unref?.(); setInterval(sincronizar, 2 * 60e3).unref?.(); }
  // La página lo pedía al abrir un mes: ya no cambia nada (manda la nota)
  app.post('/api/prog/glosa/shows', auth, (_req, res) => res.json({ ok: true, cambiados: 0 }));

  // Fotos guardadas antes de la versión 15 no tienen los shows: se completan una vez con los shows que hay ahora en la
  // plataforma (los venía copiando de la GLOSA), así el primer envío no los toma a todos como cambios
  for (const fotos of [P.glosa.enviado || {}, P.glosa.prueba.enviado || {}]) for (const [mes, f] of Object.entries(fotos)) {
    if (!f || f.conShows) continue;
    const { y, m } = mesDe(mes);
    try { f.shows = fotoMes(y, m).shows; f.conShows = true; } catch { /* mes sin datos */ }
  }
  save();

  // ---------- Tablero del Smart TV de Cote (11 dic: «quiero dejar cargado en mi Smart TV un link en el cual el fondo de
  // pantalla sea mi calendario… las siguientes semanas… un combinado de toda la programación»): 4 semanas de lunes a
  // domingo con lo de Programación (sin montos), los días que va Cote, la agenda y 3 recuadros de una planilla de Google
  // («Pantalla Cote», pestañas «Agenda» y «Zonas») que Duet llena. El link lleva su propia clave (no la de Programación).
  P.tv ||= {};
  if (!P.tv.clave) P.tv.clave = crypto.randomBytes(12).toString('hex');
  const okTv = (k) => typeof k === 'string' && k.length === P.tv.clave.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(P.tv.clave));
  const hojaId = (u) => (String(u || '').match(/docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})/) || [])[1] || '';
  app.get('/tv', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(__dirname, 'public', 'tv.html')));
  const tvUrl = (req) => `${/^(localhost|127\.)/.test(req.get('host')) ? req.protocol : 'https'}://${req.get('host')}/tv#k=${P.tv.clave}`;
  app.get('/api/prog/tv', auth, (req, res) => res.json({ url: tvUrl(req), hoja: P.tv.hoja || '', lectura: hojaCache.error ? { error: hojaCache.error } : hojaCache.a ? { a: hojaCache.a, agenda: hojaCache.agenda.length, zonas: hojaCache.zonas.length } : null }));
  app.post('/api/prog/tv', auth, (req, res) => {
    const b = req.body || {};
    if (b.hoja != null) {
      const u = String(b.hoja || '').trim();
      if (u && !hojaId(u)) return fail(res, 400, 'Pega el link de la planilla de Google (empieza con https://docs.google.com/spreadsheets/d/…)');
      P.tv.hoja = u; hojaCache.a = 0; hojaCache.am = 0; hojaCache.error = ''; hojaCache.qm = hojaCache.qr = null; hojaCache.leida = '';
    }
    if (b.nuevaClave) P.tv.clave = crypto.randomBytes(12).toString('hex');
    save(); res.json({ ok: true, url: tvUrl(req), hoja: P.tv.hoja || '' });
  });
  // Planilla: se lee por nombre de pestaña (compartida como «Cualquier persona con el enlace: Lector»), cada minuto como máximo
  const hojaCache = { a: 0, am: 0, ap: 0, agenda: [], zonas: [], mostrar: '', libre: '', pres: null, error: '', errorR: '', errorM: '' };
  const csv = (t) => {
    const filas = []; let fila = []; let v = ''; let q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"' && t[i + 1] === '"') { v += '"'; i++; } else if (ch === '"') q = false; else v += ch; continue; }
      if (ch === '"') q = true; else if (ch === ',') { fila.push(v); v = ''; } else if (ch === '\n') { fila.push(v); filas.push(fila); fila = []; v = ''; } else if (ch !== '\r') v += ch;
    }
    if (v || fila.length) { fila.push(v); filas.push(fila); }
    return filas;
  };
  const leerPestana = async (id, nombre, primera) => {
    const base = process.env.PROG_TV_HOJA_TEST || 'https://docs.google.com';
    const r = await fetch(`${base}/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(nombre)}`, { signal: AbortSignal.timeout(15e3) });
    const t = await r.text();
    if (!r.ok || /^\s*</.test(t)) throw new Error('No pude leer la planilla: compártela como «Cualquier persona con el enlace: Lector»');
    const filas = csv(t);
    // Si la pestaña no existe, Google entrega la primera: se reconoce por el título de la primera columna
    if (!filas.length || plain(filas[0][0]) !== primera) return null;
    return filas.slice(1).filter((f) => f.some((x) => String(x).trim()));
  };
  const fechaHoja = (s) => {
    s = String(s || '').trim();
    let x = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (x) return ymd(+x[1], +x[2], +x[3]);
    x = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (x) return ymd(x[3].length === 2 ? 2000 + +x[3] : +x[3], +x[2], +x[1]);
    return '';
  };
  // Más en tiempo real (Cote, 13 dic: «Tiene que ser mucho más en tiempo real»): la pestaña Mostrar se relee cada 2 s
  // mientras alguna tele pregunta; Agenda y Zonas, cada 20 s; la presentación, al cambiar A2 y después cada 4 s
  const MOSTRAR_MS = Number(process.env.PROG_TV_MOSTRAR_MS) || 2e3;
  async function leerMostrarTv(id) {
    try {
      // Si Google no responde (o pide calma), se deja lo que había y se espera 10 s antes de volver a leer (Code 0, 13 dic:
      // no martillar la planilla); así un corte breve no saca a la tele de lo que está mostrando
      let mo;
      try { mo = await leerPestana(id, 'Mostrar', 'MOSTRAR'); } catch (e) { hojaCache.am = Date.now() + 10e3 - MOSTRAR_MS; return; }
      const antes = hojaCache.mostrar;
      hojaCache.mostrar = mo && mo[0] ? clean(mo[0][0], 40) : '';
      // Modo libre (Cote, 12 dic: «que la pantalla quede habilitada para que me puedas mostrar cualquier cosa… Necesito que
      // sea libre»): con «libre» en A2, lo que diga la fila 2 desde B2 (un link de imagen o de página, o HTML/SVG)
      hojaCache.libre = mo && mo[0] ? mo[0].slice(1).join('').replace(/\r/g, '').trim().slice(0, 200000) : '';
      // Modo presentación (Cote, 11 dic): con «presentacion» en Mostrar A2, las láminas de la pestaña «Presentacion»
      // «lamina 3» (Cote por Duet, 12 dic: «que avance solo cuando él diga avanza»): deja fija esa lámina hasta que cambie A2
      const fija = plain(hojaCache.mostrar).match(/^LAMINA\s*(\d+)/);
      if (/^presentaci/.test(plain(hojaCache.mostrar).toLowerCase()) || fija) {
        if (antes !== hojaCache.mostrar || !hojaCache.pres || Date.now() - hojaCache.ap >= 4e3) {
          hojaCache.ap = Date.now();
          const pr = await leerPestana(id, 'Presentacion', 'LAMINA').catch((e) => { throw new Error(`Presentación: ${e.message}`); });
          hojaCache.pres = pr ? laminas(pr) : null;
          hojaCache.errorM = pr ? '' : 'Mostrar dice «presentacion», pero la planilla no tiene la pestaña «Presentacion» (con LAMINA en A1)';
        } else hojaCache.errorM = '';
        if (hojaCache.pres) { if (fija) hojaCache.pres.fija = Number(fija[1]); else delete hojaCache.pres.fija; }
      } else { hojaCache.pres = null; hojaCache.errorM = ''; }
    } catch (e) { hojaCache.errorM = clean(e && e.message, 200) || 'No pude leer la planilla'; }
  }
  async function leerRestoTv(id) {
    try {
      const [ag, zo] = await Promise.all([leerPestana(id, 'Agenda', 'FECHA'), leerPestana(id, 'Zonas', 'ZONA')]);
      // Columna D «LUGAR» (Cote, 12 dic: «Pagar Previred tiene que ser primero… Después viene Frida… cartelera de enero tiene
      // que ir en tercer lugar»): vacía, la nota va antes de los locales; «final», después de ellos
      hojaCache.agenda = (ag || []).map((f) => ({ fecha: fechaHoja(f[0]), que: clean(f[1], 80), color: plain(f[2]).toLowerCase(), ...(/FINAL|DESPUES|ULTIM/.test(plain(f[3])) ? { fin: true } : {}) })).filter((x) => x.fecha && x.que);
      hojaCache.zonas = (zo || []).map((f) => ({ zona: Number(String(f[0]).trim()), titulo: clean(f[1], 60), texto: String(f[2] || '').replace(/\r/g, '').slice(0, 1500).trim() })).filter((z) => z.zona >= 1 && z.zona <= 3);
      hojaCache.errorR = ag || zo ? '' : 'La planilla no tiene las pestañas «Agenda» y «Zonas»';
    } catch (e) { hojaCache.errorR = clean(e && e.message, 200) || 'No pude leer la planilla'; }
  }
  // Una sola lectura de cada cosa a la vez y la tele no espera a Google más de 1,2 s (mantención del 14 dic, Code 0: «detectar
  // cada lugar donde funciona lento»): medido con Google tardando 8 s, cada pedido de la tele esperaba 8 s y se juntaban
  // hasta 5 lecturas de la planilla a la vez. Ahora, si Google tarda, la tele recibe lo último leído y lo nuevo llega en
  // su pregunta siguiente (2 s después). La primera lectura sí se espera entera.
  const ESPERA_TV = 1200;
  async function hojaTv() {
    const id = hojaId(P.tv.hoja);
    if (!id) return { agenda: [], zonas: [] };
    const ahora = Date.now(); const tareas = [];
    const una = (k, f) => { const q = hojaCache[k] = f().finally(() => { if (hojaCache[k] === q) hojaCache[k] = null; }); return q; };
    if (hojaCache.qm) tareas.push(hojaCache.qm);
    else if (ahora - hojaCache.am >= MOSTRAR_MS) { hojaCache.am = ahora; tareas.push(una('qm', () => leerMostrarTv(id))); }
    if (hojaCache.qr) tareas.push(hojaCache.qr);
    else if (ahora - hojaCache.a >= 20e3) { hojaCache.a = ahora; tareas.push(una('qr', () => leerRestoTv(id))); }
    if (tareas.length) {
      const todas = Promise.all(tareas);
      if (hojaCache.leida === id) await Promise.race([todas, new Promise((r) => { setTimeout(r, ESPERA_TV).unref?.(); })]);
      else { await todas; hojaCache.leida = id; }
    }
    hojaCache.error = hojaCache.errorR || hojaCache.errorM || '';
    return hojaCache;
  }
  // Pestaña «Presentacion»: LAMINA | TIPO | TITULO | SUBTITULO | ETIQUETA | VALOR | MARCA | SEGUNDOS (una fila por dato)
  const TIPOS_LAM = ['portada', 'barras', 'columnas', 'torta'];
  function laminas(filas) {
    const por = new Map();
    for (const f of filas) {
      const n = Number(String(f[0] || '').trim());
      if (!Number.isFinite(n) || n <= 0) continue;
      if (!por.has(n)) por.set(n, { n, tipo: '', titulo: '', subtitulo: '', segundos: 0, datos: [] });
      const l = por.get(n);
      const tipo = plain(f[1]).toLowerCase();
      if (!l.tipo && TIPOS_LAM.includes(tipo)) l.tipo = tipo;
      if (!l.titulo && clean(f[2], 80)) l.titulo = clean(f[2], 80);
      if (!l.subtitulo && clean(f[3], 120)) l.subtitulo = clean(f[3], 120);
      if (!l.segundos && Number(f[7]) > 0) l.segundos = Math.min(120, Math.max(4, Math.round(Number(f[7]))));
      const e = clean(f[4], 40); const dig = String(f[5] || '').replace(/[^\d-]/g, '');
      if (e || dig) l.datos.push({ e, v: dig ? Number(dig) : null, p: /proyect/i.test(plain(f[6])) });
    }
    const out = [...por.values()].sort((a, b) => a.n - b.n).slice(0, 30).map((l) => ({ ...l, tipo: l.tipo || (l.datos.length > 1 ? 'barras' : 'portada'), segundos: l.segundos || 12, datos: l.datos.slice(0, 24) }));
    return out.length ? { id: crypto.createHash('sha1').update(JSON.stringify(out)).digest('hex').slice(0, 12), laminas: out } : null;
  }
  // Lo que muestra el modo libre: imagen, video, página o HTML/SVG (el HTML va en un recuadro aislado del sitio, en la tele).
  // Cote, 12 dic: «que puedas ponerme un link de forma rápida, si quiero que me muestres un video, me lo muestra»:
  // YouTube pasa a su reproductor, .mp4/.webm a video, Drive con «video» en Mostrar a su reproductor, y las páginas del
  // sitio se pueden escribir cortas («#/tablero», «/emision»)
  function libreTv(v, modo) {
    v = String(v || '').trim();
    if (!v) return null;
    const m = plain(modo).toLowerCase(), au = /audio|sonido/.test(m) ? { audio: true } : {};
    if (/^[#/]/.test(v) && !/^\/\//.test(v)) v = 'https://cantabingo.onrender.com' + (v[0] === '#' ? '/' : '') + v;
    let x = v.match(/^https?:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
    if (x) return { tipo: 'url', v: `https://www.youtube.com/embed/${x[1]}?autoplay=1&mute=1&playsinline=1&rel=0&loop=1&playlist=${x[1]}`, yt: true, ...au };
    x = v.match(/^https?:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    if (x) return /video/.test(m) || /\/preview/.test(v) ? { tipo: 'url', v: `https://drive.google.com/file/d/${x[1]}/preview`, ...au } : { tipo: 'img', v: `https://lh3.googleusercontent.com/d/${x[1]}` };
    if (/^https:\/\/\S+$/.test(v)) {
      if (/\.(mp4|webm|mov|m4v)(\?\S*)?$/i.test(v)) return { tipo: 'video', v, ...au };
      return { tipo: /\.(png|jpe?g|gif|webp|svg)(\?\S*)?$/i.test(v) || /googleusercontent\.com\//.test(v) ? 'img' : 'url', v, ...au };
    }
    return { tipo: 'html', v };
  }
  // Qué pantalla del sitio pone la tele según lo que diga la celda: «kennedy», «frida», «tobalaba» (la pantalla horizontal
  // del local), con «vertical» la de pie, con «gc» el GC de OBS de la sala light, «sala» el tablero de la sala de juegos;
  // vacío o «calendario»: el tablero
  function pantallaTv(v) {
    const t = plain(v).toLowerCase();
    if (!t || /calendario|tablero|^libre/.test(t)) return null;
    // «con audio» (Cote, 12 dic: «el tablero de la sala de juegos… con audio»): sin ?mudo=1, para que suenen los efectos
    const q = /audio|sonido/.test(t) ? '/' : '/?mudo=1', au = q === '/' ? { audio: true } : {};
    const local = /kennedy|mk/.test(t) ? 'kennedy' : /frida/.test(t) ? 'frida' : /tobalaba|tob/.test(t) ? 'tobalaba' : '';
    if (/sala|juego/.test(t) && !local) return { url: `${q}#/tablero`, tipo: 'h', nombre: 'Sala de juegos', ...au };
    if (!local) return null;
    const NOM = { kennedy: 'Mercado Kennedy', frida: 'Frida Kahlo', tobalaba: 'Tobalaba' };
    if (/vertical|pie/.test(t)) return { url: `/?mudo=1#/vertical-in/${local === 'tobalaba' ? 'tobalaba-v' : local}`, tipo: 'v', nombre: `${NOM[local]} · pantalla vertical` };
    if (/\bgc\b|obs/.test(t)) return { url: `/?mudo=1#/light-gc/${local}`, tipo: 'gc', nombre: `${NOM[local]} · GC` };
    return { url: `${q}#/pantalla/${local === 'tobalaba' ? 'tobalaba' : `${local}-h`}`, tipo: 'h', nombre: `${NOM[local]} · pantalla horizontal`, ...au };
  }
  const ROL_TV = [['dj', 'DJ'], ['extra', 'Técnico'], ['cantante', 'Cantante'], ['cantantex', 'Cantante'], ['animador', 'Animador'], ['animadorx', 'Animador'], ['camH', 'Cámara'], ['camHx', 'Cámara'], ['camV', 'Vertical'], ['camVx', 'Vertical'], ['editor', 'Editor'], ['editorx', 'Editor']];
  // El show en la tele, corto (Cote, 11 dic: «noche de juego, resúmelo en juegos… Doble o tributo o especial… No, hay que
  // poner el nombre del artista nomás… Juegos con mayúsculas. El artista con mayúsculas»)
  const sinMarcas = (t) => String(t || '').replace(/["“”«»()]/g, ' ').replace(/\s+/g, ' ').trim();
  function showTv(s, local) { return (soloDivas(s) ? 'Viernes' : divasArtista(s) || verDivas(showTv0(s, local))).toUpperCase(); } // la tele, en mayúsculas
  function showTv0(s, local) {
    let t;
    if (s.tipo === 'bingo') t = 'JUEGOS';
    else if (s.tipo === 'piano') t = 'PIANO MAN';
    else if (s.tipo === 'otro' && s.artista) t = sinMarcas(s.artista);
    // Sin «Tributo a», «Doble de»… también después de «Juegos +» (Cote, 13 dic: «sigue diciendo tributo a o doble de»)
    else t = sinMarcas(s.nombre).replace(/(^|\+\s*)(especial|banda tributo a|tributo a|doble de|stand up:?)\s+/gi, '$1');
    t = t.toUpperCase();
    return local === 'TOB' && t !== 'JUEGOS' ? `JUEGOS + ${t}` : t;
  }
  const VOY = { 4: 'MK', 5: 'TOB', 0: 'FRIDA' }; // jueves Kennedy, viernes Tobalaba, domingo Frida (Cote, 11 dic)
  app.get('/api/prog/tv/datos', async (req, res) => {
    // Sin clave «por el momento» (Cote, 11 dic: «Tiene que ser sin clave. Por el momento»); con P.tv.conClave vuelve a pedirla
    if (P.tv.conClave && !okTv(String(req.get('x-tv') || req.query.k || ''))) return res.status(401).json({ error: 'Clave del tablero incorrecta' });
    // En las pruebas, KRB_FECHA fija el día (igual que el reloj de las salas en server.js); en Render es la hora real
    const ahoraTv = Date.parse(process.env.KRB_FECHA || '') || Date.now();
    const hoy = new Date(ahoraTv - 3 * 3600e3); const fHoy = ymd(hoy.getUTCFullYear(), hoy.getUTCMonth() + 1, hoy.getUTCDate());
    const lunes = addDays(fHoy, -((parse(fHoy).wd + 6) % 7));
    const h = await hojaTv();
    const dias = [];
    for (let i = 0; i < 28; i++) {
      const f = addDays(lunes, i); const wd = parse(f).wd;
      const ag = h.agenda.filter((a) => a.fecha === f);
      const noVoy = ag.some((a) => /^NO VOY/.test(plain(a.que)));
      const locales = [];
      for (const l of LOCALES) {
        if (!abierto(f, l)) { if (ABRE[l].includes(wd)) locales.push({ local: l, cerrado: true }); continue; }
        const c = celda(f, l);
        const turnos = []; for (const [r, t] of ROL_TV) if (c[r]) turnos.push({ rol: t, nombre: c[r] });
        locales.push({ local: l, show: showVacio(c.show) ? '' : showTv(c.show, l), turnos });
      }
      const vl = VOY[wd]; const voy = !noVoy && vl && abierto(f, vl) ? vl : '';
      dias.push({ fecha: f, d: parse(f).d, m: parse(f).m, wd, hoy: f === fHoy, cerrado: cerrado(f), voy, agenda: ag.filter((a) => !/^NO VOY/.test(plain(a.que))), locales });
    }
    // La presentación lleva montos: Cote (12 dic) la quiere también en el link corto, sin clave («me da lo mismo»); si la
    // tele vuelve a pedir clave (P.tv.conClave), solo con la clave
    const pres = h.pres && (!P.tv.conClave || okTv(String(req.get('x-tv') || req.query.k || ''))) ? { ...h.pres, id: `${h.pres.id}-${plain(h.mostrar).toLowerCase().replace(/\s+/g, '')}` } : null;
    const aviso = h.pres && !pres ? 'La presentación solo se ve con el link de la tele que trae la clave (cópialo desde Programación)' : '';
    const out = { hoy: fHoy, dias, zonas: h.zonas, mostrar: pantallaTv(h.mostrar || ''),
      // Calendario a pantalla completa (Cote, 12 dic: «lo del lado derecho… no es necesario que se vea siempre»); con
      // «pendiente» en Mostrar A2 (p. ej. «calendario con pendientes») vuelven los recuadros de la derecha
      lado: /PENDIENTE/.test(plain(h.mostrar)), libre: /^libre/.test(plain(h.mostrar).toLowerCase()) ? libreTv(h.libre, h.mostrar) : null, pres, aviso: h.error || aviso };
    // Versión (Cote, 13 dic: «mucho más en tiempo real»): la tele pregunta cada 2 s con la versión que tiene; si nada
    // cambió, la respuesta es chiquita y la tele no vuelve a dibujar nada
    const v = crypto.createHash('sha1').update(JSON.stringify(out)).digest('hex').slice(0, 16);
    res.set('Cache-Control', 'no-store');
    if (String(req.query.v || '') === v) return res.json({ v, igual: true });
    res.json({ v, ...out });
  });

  // Para la cartelera de la Sala (light.js): el tipo de show de una fecha y un local (pedido de Cote, 27 nov: que diga
  // «Tributo a» o «Doble de»). Solo lectura.
  return {
    desdeGlosa,
    // Horarios de un día de la semana según la cartelera de ese mes (Cote, 22 dic: «Lo que está en la cartelera es lo
    // oficial. El resto, todo tiene que cambiar en base a eso»; Code 0: la Sala, la tele y la web toman los horarios de la
    // cartelera de Programación). [{ time, label }] o null si ese mes no tiene horarios en la cartelera o no hay de ese día
    horasCartelera(local, y, m, dow) {
      const txt = sinDivas((P.horariosCartelera[`${y}-${pad(m)}`] || {})[local]);
      if (!txt) return null;
      // Mismas reglas que el lector de agenda.js (consejo, 22 dic): días abreviados («Vie», «Sáb.»), varios días en una línea
      // («Viernes y Sábado: …» carga los dos), el día en una línea aparte (Tobalaba) y bloques separados por «/» con o sin espacios
      const DIA_RE = /^(dom(ingo)?s?|lun(es)?|mar(tes)?|mie(rcoles)?|jue(ves)?|vie(rnes)?|vier|sab(ado)?s?)$/;
      const DIA_IX = { dom: 0, lun: 1, mar: 2, mie: 3, jue: 4, vie: 5, sab: 6 };
      const porDia = {}; let dias = [];
      for (const linea of String(txt).split('\n')) {
        const t = linea.replace(/^\s*[-*•]\s*/, '').replace(/["“”]/g, '').trim();
        if (!t) continue;
        const iHora = t.search(/\b\d{1,2}[:.]\d{2}\b/);
        const cab = plain(iHora < 0 ? t : t.slice(0, iHora)).toLowerCase().replace(/[«»(].*$/, '');
        const enCab = cab.split(/[^a-z]+/).filter((w) => DIA_RE.test(w)).map((w) => DIA_IX[w.slice(0, 3)]);
        if (enCab.length) dias = enCab;
        if (iHora < 0 || !dias.length) continue;
        const items = t.slice(iHora).split(/\s*\/\s*/).map((x) => {
          const h = x.match(/(\d{1,2})[:.](\d{2})/);
          if (!h) return null;
          const label = x.replace(h[0], '').replace(/\s+/g, ' ').trim();
          return label ? { time: `${pad(Number(h[1]))}:${h[2]}`, label } : null;
        }).filter(Boolean);
        if (items.length) for (const d of dias) porDia[d] = items;
      }
      const dia = (porDia[dow] || []).filter((x) => !esFiesta(x.label)); // la fiesta no se anuncia (Cote, 22 dic)
      return dia.length ? dia : null;
    },
    showDe(y, m, d, local) {
      const s = celda(ymd(y, m, d), local).show;
      return s ? { tipo: s.tipo, nombre: s.nombre || '', banda: Boolean(s.banda) } : null;
    },
  };
};

// Script para pegar en la GLOSA (archivo «Programacion» en Extensiones → Apps Script): apps-script/Programacion.gs,
// con la clave puesta
function scriptGlosa(clave) {
  return fs.readFileSync(path.join(__dirname, 'apps-script', 'Programacion.gs'), 'utf8').replace('__CLAVE__', clave);
}
