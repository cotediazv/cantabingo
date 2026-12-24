// Licitaciones y Compra Ágil de Mercado Público del rubro de KRB (Cote por Code 0, 24 dic: «Sí, encárgalo y conecta la clave»).
// - Una búsqueda al día (desde las 6:00 de Chile; ChileCompra pide las descargas grandes de noche) y un botón «Buscar ahora»
//   en /licitaciones. Si la búsqueda falla entera, se reintenta en la próxima revisión (hasta 3 veces al día).
// - Licitaciones: API v1 (https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json, ticket en la dirección).
//   Con estado=activas llega solo código, nombre, estado y cierre (sin zona horaria: hora de Chile); a las que calzan por
//   nombre se les pide el detalle, una a la vez (la API rechaza consultas simultáneas).
// - Compra Ágil: API v2 (https://api2.mercadopublico.cl/v2/compra-agil, ticket en el header «ticket»), una búsqueda por
//   palabra. `q` busca en nombre y descripción: si la palabra no está en el nombre, se pide el detalle para confirmarla.
// - Límite oficial: 10.000 consultas al día por ticket. Aquí se cuentan y se cortan mucho antes (TOPE_DIA).
// - La clave (MERCADOPUBLICO_TICKET) NUNCA se muestra, se registra ni va al repositorio (que es público). Si no está en las
//   variables del servicio, se lee al buscar desde el Environment Group «licitaciones» de Render con RENDER_API_KEY, y queda
//   solo en memoria (si la API la rechaza, se olvida y se vuelve a leer en la próxima búsqueda).
// - La página pide la misma clave que Programación (PROG_USER/PROG_PASS; si no hay, la del moderador).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');

const TOPE_DIA = 600; // muy por debajo de las 10.000 del ticket
const PAUSA_MS = Number(process.env.LICIT_PAUSA_MS || 1200); // entre consultas, para no hacerlas simultáneas
const ESPERA_MS = 20000; // tiempo límite de cada consulta
const MAX_DETALLES = 40; // detalles de licitaciones por búsqueda
const MAX_DETALLES_CA = 30; // detalles de Compra Ágil por búsqueda (las que calzan solo por la descripción)
const NUEVA_HORAS = 12; // «Nueva» hasta 12 horas después de que Cote la ve por primera vez
// Palabras del rubro (se compara sin tildes y acepta el plural con -s o -es)
const PALABRAS = ['evento', 'show', 'espectáculo', 'artista', 'artístico', 'artística', 'doble', 'tributo', 'banda', 'orquesta', 'musical',
  'concierto', 'karaoke', 'bingo', 'juego', 'entretención', 'animación', 'animador', 'sonido', 'amplificación', 'iluminación', 'luces',
  'escenario', 'streaming', 'transmisión', 'en vivo', 'fiesta', 'festival', 'carnaval', 'aniversario', 'DJ'];
// Frases que no son del rubro aunque tengan una palabra de arriba: se quitan del texto antes de comparar
const EXCLUIR = ['doble cabina', 'doble tracción', 'banda ancha', 'banda elástica', 'iluminación pública', 'iluminación vial', 'alumbrado',
  'luminaria', 'luces de emergencia', 'luces led', 'semáforo', 'juegos infantiles', 'juego infantil', 'juegos modulares', 'juegos de plaza',
  'juegos de agua', 'juegos de mesa', 'banda de rodadura', 'iluminación led', 'sonido ambiental', 'transmisión de datos', 'transmisión eléctrica'];
// Ya revisadas por Duet el 24 dic (documento «Licitaciones de Mercado Público para KRB»): no se repiten (quedan en «Ocultas»)
const YA_VISTAS = ['3997-73-LE26', '1213301-19-LE26', '2462-54-LE26', '2273-72-LE26', '2345-215-LR26', '3181-65-LE26', '2401-132-LE26', '2564-48-LE26', '3598-28-LP26'];
const TRAMOS = { L1: 'Licitación pública menor a 100 UTM', LE: 'Licitación pública de 100 a 1.000 UTM', LP: 'Licitación pública de 1.000 a 2.000 UTM', LQ: 'Licitación pública de 2.000 a 5.000 UTM', LR: 'Licitación pública mayor a 5.000 UTM', LS: 'Licitación de servicios personales especializados', E2: 'Licitación privada menor a 100 UTM', CO: 'Licitación privada de 100 a 1.000 UTM', B2: 'Licitación privada mayor a 1.000 UTM' };

const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const norm = (s) => ` ${plain(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const partesChile = (ms) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Santiago', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
const hoyChile = (ms = Date.now()) => { const p = partesChile(ms); return `${p.year}-${p.month}-${p.day}`; };
const horaChile = (ms = Date.now()) => Number(partesChile(ms).hour);
const desfaseChile = (ms) => { const p = partesChile(ms); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000; };
// Fecha de la API → ISO en UTC. Sin zona («2026-12-30T15:00:00», como la entrega la v1) es hora de Chile, no la del servidor.
function fechaApi(s) {
  if (!s) return null;
  const t = String(s).trim();
  if (/(?:z|[+-]\d\d:?\d\d)$/i.test(t)) { const v = Date.parse(t); return Number.isFinite(v) ? new Date(v).toISOString() : null; }
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?/.exec(t);
  if (!m) return null;
  const g = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  const u1 = g - desfaseChile(g);
  return new Date(g - desfaseChile(u1)).toISOString();
}

module.exports = ({ app, dir }) => {
  const archivo = process.env.LICIT_FILE || path.join(dir, 'licitaciones.json');
  const MP = (process.env.MP_URL || 'https://api.mercadopublico.cl').replace(/\/$/, '');
  const MP2 = (process.env.MP2_URL || 'https://api2.mercadopublico.cl').replace(/\/$/, '');
  const RENDER = (process.env.RENDER_API_URL || 'https://api.render.com').replace(/\/$/, '');

  let L = { items: {}, rechazadas: {}, palabras: PALABRAS.slice(), excluir: EXCLUIR.slice(), ultima: null, error: null, uso: { dia: '', n: 0 }, intentos: { dia: '', n: 0 } };
  try { L = { ...L, ...JSON.parse(fs.readFileSync(archivo, 'utf8')) }; } catch (_) { /* primera vez */ }
  for (const c of YA_VISTAS) if (!L.items[c]) L.items[c] = { codigo: c, tipo: 'licitacion', duet: true, oculto: true };
  const save = () => { try { fs.mkdirSync(path.dirname(archivo), { recursive: true }); fs.writeFileSync(`${archivo}.tmp`, JSON.stringify(L)); fs.renameSync(`${archivo}.tmp`, archivo); } catch (e) { console.warn('Licitaciones: no se pudo guardar', e.message); } };

  // ---------- La clave (solo en memoria) ----------
  let ticket = process.env.MERCADOPUBLICO_TICKET || '';
  let deRender = false;
  const oculta = (m) => (ticket ? String(m).split(ticket).join('…') : String(m)); // nunca la clave en un mensaje
  const falla = (msg, parar) => Object.assign(new Error(oculta(msg)), { parar: Boolean(parar) });
  const claveMala = (msg) => { const e = falla(msg, true); if (deRender) { ticket = ''; deRender = false; } return e; };
  async function conseguirTicket() {
    if (ticket) return ticket;
    const key = process.env.RENDER_API_KEY;
    if (!key) throw falla('Falta la clave de Mercado Público (MERCADOPUBLICO_TICKET) y no hay RENDER_API_KEY para leerla del grupo «licitaciones»', true);
    const h = { authorization: `Bearer ${key}`, accept: 'application/json' };
    const r = await fetch(`${RENDER}/v1/env-groups?name=licitaciones&limit=20`, { headers: h, signal: AbortSignal.timeout(ESPERA_MS) });
    if (!r.ok) throw falla(`Render no entregó los grupos de variables (HTTP ${r.status})`, true);
    const lista = await r.json();
    const g = (Array.isArray(lista) ? lista : []).map((x) => (x && x.envGroup) || x).find((x) => x && plain(x.name) === 'licitaciones');
    if (!g || !g.id) throw falla('No encontré el grupo «licitaciones» en Render (¿está en otra cuenta de Render?)', true);
    const r2 = await fetch(`${RENDER}/v1/env-groups/${encodeURIComponent(g.id)}`, { headers: h, signal: AbortSignal.timeout(ESPERA_MS) });
    if (!r2.ok) throw falla(`Render no entregó el grupo «licitaciones» (HTTP ${r2.status})`, true);
    const det = await r2.json();
    const vars = (det && (det.envVars || (det.envGroup && det.envGroup.envVars))) || [];
    const v = vars.map((x) => (x && x.envVar) || x).find((x) => x && x.key === 'MERCADOPUBLICO_TICKET');
    if (!v || !v.value) throw falla('El grupo «licitaciones» no tiene MERCADOPUBLICO_TICKET', true);
    ticket = String(v.value).trim();
    deRender = true;
    return ticket;
  }

  // ---------- Consultas (contadas, de a una, con tiempo límite) ----------
  const contar = () => {
    const d = hoyChile();
    if (L.uso.dia !== d) L.uso = { dia: d, n: 0 };
    if (L.uso.n >= TOPE_DIA) throw falla(`Se llegó al tope de ${TOPE_DIA} consultas de hoy`, true);
    L.uso.n += 1;
  };
  async function v1(params) {
    for (let intento = 0; intento < 2; intento += 1) {
      contar();
      const q = new URLSearchParams({ ...params, ticket: await conseguirTicket() });
      let r; try { r = await fetch(`${MP}/servicios/v1/publico/licitaciones.json?${q}`, { signal: AbortSignal.timeout(ESPERA_MS) }); } catch (e) { throw falla(`Licitaciones: la API no respondió (${e.name === 'TimeoutError' ? 'tiempo agotado' : 'sin conexión'})`); }
      let j = null; try { j = await r.json(); } catch (_) { /* sin JSON */ }
      if (j && j.Codigo === 10500 && intento === 0) { await espera(3000); continue; } // «peticiones simultáneas»: una vez más
      if (j && j.Codigo === 203) throw claveMala('Licitaciones: Mercado Público dice que la clave no es válida');
      if (!r.ok || !j || j.Codigo) throw falla(`Licitaciones: ${(j && j.Mensaje) || `HTTP ${r.status}`}`);
      return j;
    }
    throw falla('Licitaciones: la API sigue ocupada');
  }
  async function v2(ruta, params) {
    contar();
    const qs = params ? `?${new URLSearchParams(params)}` : '';
    let r; try { r = await fetch(`${MP2}/v2/compra-agil${ruta}${qs}`, { headers: { ticket: await conseguirTicket(), accept: 'application/json' }, signal: AbortSignal.timeout(ESPERA_MS) }); } catch (e) { if (e.parar) throw e; throw falla(`Compra Ágil: la API no respondió (${e.name === 'TimeoutError' ? 'tiempo agotado' : 'sin conexión'})`); }
    let j = null; try { j = await r.json(); } catch (_) { /* sin JSON */ }
    if (r.status === 429) { L.uso.n = TOPE_DIA; throw falla('Compra Ágil: se acabaron las consultas de hoy', true); }
    if (r.status === 401 || r.status === 403) throw claveMala('Compra Ágil: Mercado Público dice que la clave no es válida');
    if (!r.ok || !j || j.success !== 'OK') {
      const e = j && Array.isArray(j.errors) && j.errors[0];
      throw falla(`Compra Ágil: ${(e && e.mensaje) || `HTTP ${r.status}`}`);
    }
    return j.payload || {};
  }

  // ---------- Filtro del rubro ----------
  const calza = (texto) => {
    let t = norm(texto);
    for (const x of L.excluir) { const n = norm(x).trim(); if (n) t = t.split(` ${n} `).join(' | ').split(` ${n}s `).join(' | ').split(` ${n}es `).join(' | '); }
    return L.palabras.filter((p) => { const n = norm(p).trim(); return n && (t.includes(` ${n} `) || t.includes(` ${n}s `) || t.includes(` ${n}es `)); });
  };
  const guardar = (it) => {
    const viejo = L.items[it.codigo];
    if (viejo) { L.items[it.codigo] = { ...viejo, ...it, encontrada: viejo.encontrada || new Date().toISOString(), oculto: viejo.oculto, vistaCote: viejo.vistaCote, duet: viejo.duet }; return false; }
    L.items[it.codigo] = { ...it, encontrada: new Date().toISOString() };
    return true;
  };
  const tramoDe = (codigo) => { const m = /-([A-Z][A-Z0-9])\d{2}$/.exec(codigo || ''); return m ? (TRAMOS[m[1]] || `Licitación tipo ${m[1]}`) : ''; };
  const ESTIMACION = { 1: 'Presupuesto disponible', 2: 'Precio referencial' };

  // ---------- Búsqueda ----------
  let corriendo = null;
  async function buscar() {
    if (corriendo) return corriendo;
    corriendo = (async () => {
      const hoy = hoyChile();
      const res = { licitaciones: 0, compraAgil: 0, nuevas: 0, errores: [], ok: false };
      let parar = false;
      // Licitaciones activas
      try {
        const j = await v1({ estado: 'activas' });
        res.ok = true;
        const cand = (j.Listado || []).filter((x) => x && x.CodigoExterno && calza(x.Nombre).length);
        let detalles = 0;
        for (const x of cand) {
          const viejo = L.items[x.CodigoExterno];
          const base = { codigo: x.CodigoExterno, tipo: 'licitacion', nombre: x.Nombre, cierre: fechaApi(x.FechaCierre) || (viejo && viejo.cierre) || null, palabras: (viejo && viejo.palabras) || calza(x.Nombre), tramo: tramoDe(x.CodigoExterno) };
          if (!(viejo && viejo.detalle) && detalles < MAX_DETALLES && !parar) {
            detalles += 1;
            await espera(PAUSA_MS);
            try {
              const d = ((await v1({ codigo: x.CodigoExterno })).Listado || [])[0] || {};
              const c = d.Comprador || {};
              const publico = d.VisibilidadMonto === undefined || d.VisibilidadMonto === null || Number(d.VisibilidadMonto) === 1;
              Object.assign(base, {
                detalle: true, descripcion: d.Descripcion || '', organismo: c.NombreOrganismo || '', region: c.RegionUnidad || '', comuna: c.ComunaUnidad || '',
                montoOculto: !publico, monto: publico && Number(d.MontoEstimado) > 0 ? { valor: Number(d.MontoEstimado), moneda: d.Moneda || '', nombre: ESTIMACION[Number(d.Estimacion)] || 'Monto estimado' } : null,
                cierre: fechaApi(d.Fechas && d.Fechas.FechaCierre) || base.cierre, palabras: calza(`${x.Nombre} ${d.Descripcion || ''}`),
              });
            } catch (e) { res.errores.push(e.message); if (e.parar) parar = true; }
          }
          res.licitaciones += 1;
          if (guardar(base)) res.nuevas += 1;
        }
      } catch (e) { res.errores.push(e.message); if (e.parar) parar = true; }
      // Compra Ágil publicadas, una consulta por palabra (y una segunda página si hay más)
      let detallesCa = 0;
      const limiteRech = Date.now() - 30 * 864e5;
      for (const [c, t] of Object.entries(L.rechazadas)) if (t < limiteRech) delete L.rechazadas[c];
      for (const p of L.palabras) {
        if (!p || parar) break;
        try {
          for (let pag = 1; pag <= 2; pag += 1) {
            await espera(PAUSA_MS);
            const pay = await v2('', { estado: 'publicada', q: p, tamano_pagina: 50, numero_pagina: pag, ordenar_por: 'FechaPublicacion' });
            res.ok = true;
            for (const x of pay.items || []) {
              if (!x || !x.codigo || L.rechazadas[x.codigo]) continue;
              let pal = calza(x.nombre || '');
              let desc = '';
              if (!pal.length) {
                // La API la encontró por la descripción: se pide el detalle para confirmar (y no se vuelve a pedir si no calza)
                if (L.items[x.codigo]) { pal = L.items[x.codigo].palabras || []; } else {
                  if (detallesCa >= MAX_DETALLES_CA) continue;
                  detallesCa += 1;
                  await espera(PAUSA_MS);
                  let d;
                  try { d = await v2(`/${encodeURIComponent(x.codigo)}`); } catch (e) { if (e.parar) throw e; res.errores.push(e.message); continue; } // falla una: se sigue con las demás
                  desc = d.descripcion || '';
                  pal = calza(`${desc} ${(d.productos_solicitados || []).map((y) => `${y.nombre || ''} ${y.descripcion || ''}`).join(' ')}`);
                  if (!pal.length) { L.rechazadas[x.codigo] = Date.now(); continue; }
                }
              }
              const f = x.fechas || {}; const i = x.institucion || {}; const m = x.montos || {};
              const clp = Number(m.monto_disponible_clp) > 0;
              res.compraAgil += 1;
              const it = { codigo: x.codigo, tipo: 'compra-agil', nombre: x.nombre, cierre: fechaApi(f.fecha_cierre), publicada: fechaApi(f.fecha_publicacion), organismo: i.organismo_comprador || '', region: i.nombre_region || '', palabras: pal, tramo: 'Compra Ágil (hasta 100 UTM)',
                monto: clp || Number(m.monto_disponible) > 0 ? { valor: clp ? Number(m.monto_disponible_clp) : Number(m.monto_disponible), moneda: clp ? 'CLP' : (m.moneda || ''), nombre: 'Presupuesto disponible' } : null };
              if (desc) { it.descripcion = desc; it.porDescripcion = true; }
              if (guardar(it)) res.nuevas += 1;
            }
            const pg = pay.paginacion || {};
            if (!pg.total_paginas || pag >= pg.total_paginas) break;
          }
        } catch (e) { res.errores.push(e.message); if (e.parar) parar = true; }
      }
      // Se olvidan las cerradas hace más de 30 días
      const limite = Date.now() - 30 * 864e5;
      for (const [c, it] of Object.entries(L.items)) if (!it.duet && it.cierre && Date.parse(it.cierre) < limite) delete L.items[c];
      L.ultima = { at: new Date().toISOString(), dia: hoy, ...res, errores: [...new Set(res.errores)].slice(0, 5) };
      L.error = L.ultima.errores.length ? L.ultima.errores[0] : null;
      save();
      return L.ultima;
    })();
    try { return await corriendo; } finally { corriendo = null; }
  }

  // Una vez al día, desde las 6:00 de Chile. Si falla entera, se reintenta en la próxima revisión (hasta 3 veces al día).
  // No corre en las pruebas (KRB_FECHA) salvo que se pida (LICIT_AUTO=1).
  const auto = process.env.LICIT_AUTO === '1' || (process.env.LICIT_AUTO !== '0' && !process.env.KRB_FECHA);
  if (auto) {
    const revisar = () => {
      if (!(ticket || process.env.RENDER_API_KEY) || corriendo) return;
      const hoy = hoyChile();
      if (L.ultima && L.ultima.dia === hoy && L.ultima.ok) return;
      if (horaChile() < 6) return;
      if (L.intentos.dia !== hoy) L.intentos = { dia: hoy, n: 0 };
      if (L.intentos.n >= 3) return;
      L.intentos.n += 1;
      buscar().catch((e) => console.warn('Licitaciones:', oculta(e.message)));
    };
    setTimeout(revisar, 90e3).unref();
    setInterval(revisar, 15 * 60e3).unref();
  }

  // ---------- Página (con la clave de Programación) ----------
  const USER = process.env.PROG_PASS ? (process.env.PROG_USER || 'cote') : (process.env.ADMIN_USER || '');
  const PASS = process.env.PROG_PASS || process.env.ADMIN_PASS || '';
  const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
  const fallos = new Map();
  const conClave = (req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive'); res.set('Cache-Control', 'no-store'); res.set('Referrer-Policy', 'same-origin'); // con «no-referrer» Chrome manda «Origin: null» y los botones no andarían
    if (!USER || !PASS) return res.status(503).send('Falta configurar la clave en el servidor');
    // Los botones solo valen desde esta misma página (la clave Basic el navegador la manda sola)
    const origen = req.get('origin');
    if (req.method === 'POST' && origen && !(origen === 'null' && req.get('sec-fetch-site') === 'same-origin')) { let h = ''; try { h = new URL(origen).host; } catch (_) { /* mala */ } if (h !== req.get('host')) return res.status(403).send('No permitido'); }
    const ip = req.ip || ''; const f = fallos.get(ip);
    if (f && f.n >= 8 && f.hasta > Date.now()) return res.status(429).send('Demasiados intentos. Espera 10 minutos.');
    const m = /^Basic\s+(.+)$/i.exec(req.get('authorization') || '');
    if (m) {
      const t = Buffer.from(m[1], 'base64').toString('utf8'); const k = t.indexOf(':');
      const u = k < 0 ? '' : t.slice(0, k); const p = k < 0 ? '' : t.slice(k + 1);
      if (crypto.timingSafeEqual(sha(u), sha(USER)) & crypto.timingSafeEqual(sha(p), sha(PASS))) { fallos.delete(ip); return next(); }
      const g = f && f.hasta > Date.now() ? f : { n: 0 }; g.n += 1; g.hasta = Date.now() + 10 * 60e3; fallos.set(ip, g);
    }
    res.set('WWW-Authenticate', 'Basic realm="Licitaciones KRB", charset="UTF-8"');
    return res.status(401).send('Esta página pide la clave de Programación.');
  };

  const fecha = (s) => { const t = Date.parse(s || ''); return Number.isFinite(t) ? new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)) : '—'; };
  const queda = (s) => {
    const t = Date.parse(s || ''); if (!Number.isFinite(t)) return { txt: '', urge: false };
    const ms = t - Date.now(); const dias = Math.round((Date.parse(`${hoyChile(t)}T12:00:00Z`) - Date.parse(`${hoyChile()}T12:00:00Z`)) / 864e5);
    const txt = ms < 6 * 3600e3 ? `cierra en ${Math.max(1, Math.round(ms / 3600e3))} h` : dias === 0 ? 'cierra hoy' : dias === 1 ? 'cierra mañana' : `cierra en ${dias} días`;
    return { txt, urge: ms < 48 * 3600e3 };
  };
  const nf = (n, dec) => Number(n).toLocaleString('es-CL', { maximumFractionDigits: dec });
  const montoTxt = (m, it) => {
    if (!m) return it && it.montoOculto ? 'Monto no publicado' : 'Sin monto en la ficha';
    const mon = String(m.moneda || '').toUpperCase();
    const v = mon === 'CLP' ? `$${nf(m.valor, 0)}` : mon === 'CLF' || mon === 'UF' ? `${nf(m.valor, 2)} UF` : mon === 'UTM' ? `${nf(m.valor, 2)} UTM` : mon === 'USD' ? `US$${nf(m.valor, 0)}` : mon === 'EUR' ? `€${nf(m.valor, 0)}` : `${nf(m.valor, 2)}${mon ? ` ${mon}` : ' (moneda sin informar)'}`;
    return `${m.nombre}: ${v}`;
  };
  const ficha = (it) => (it.tipo === 'compra-agil' ? `https://buscador.mercadopublico.cl/ficha?code=${encodeURIComponent(it.codigo)}` : `https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=${encodeURIComponent(it.codigo)}`);
  const abierta = (it) => it.nombre && (!it.cierre || Date.parse(it.cierre) > Date.now());
  const visibles = () => Object.values(L.items).filter((it) => !it.oculto && abierta(it));
  const ocultas = () => Object.values(L.items).filter((it) => it.oculto && abierta(it)); // las de Duet que no volvieron a salir no se muestran
  const esNueva = (it, ahora) => !it.vistaCote || ahora - Date.parse(it.vistaCote) < NUEVA_HORAS * 3600e3;
  const lugar = (it) => [it.organismo, ...[it.comuna, it.region].filter((x) => x && !plain(it.organismo).includes(plain(x)))].filter(Boolean).join(' · ');

  function vista({ verOcultas = false } = {}) {
    const ahora = Date.now();
    const lista = (verOcultas ? ocultas() : visibles()).map((it) => ({ it, nueva: !verOcultas && esNueva(it, ahora) }))
      .sort((a, b) => (b.nueva - a.nueva) || (Date.parse(a.it.cierre || 0) - Date.parse(b.it.cierre || 0)));
    if (!verOcultas) { let cambio = false; for (const { it } of lista) if (!it.vistaCote) { it.vistaCote = new Date(ahora).toISOString(); cambio = true; } if (cambio) save(); }
    const fila = ({ it, nueva }) => {
      const q = queda(it.cierre);
      const boton = verOcultas ? `<form method="post" action="/licitaciones/mostrar"><input type="hidden" name="codigo" value="${esc(it.codigo)}"><button class="sec">Volver a mostrar</button></form>`
        : `<form method="post" action="/licitaciones/ocultar"><input type="hidden" name="codigo" value="${esc(it.codigo)}"><button class="sec">No me sirve</button></form>`;
      return `<li class="${nueva ? 'nueva' : ''}">${nueva ? '<b class="tag">Nueva</b>' : ''}<div class="t"><a href="${esc(ficha(it))}" target="_blank" rel="noopener">${esc(it.nombre || it.codigo)}</a></div>
<div class="d">${esc(lugar(it))}</div>
<div class="d">${it.cierre ? `Cierra ${esc(fecha(it.cierre))}${q.txt ? ` · <b class="${q.urge ? 'urge' : ''}">${esc(q.txt)}</b>` : ''}` : 'Sin fecha de cierre'}</div>
<div class="d">${esc(montoTxt(it.monto, it))} · IVA: ver bases${it.tramo ? ` · ${esc(it.tramo)}` : ''}</div>
${it.porDescripcion ? '<div class="d chico">Calza por la descripción, no por el nombre.</div>' : ''}${it.duet ? '<div class="d chico">Ya la revisó Duet el 24 dic.</div>' : ''}
<div class="d chico">${esc([it.codigo, (it.palabras || []).join(', ')].filter(Boolean).join(' · '))}</div>${boton}</li>`;
    };
    const grupo = (t, xs) => `<h2>${t} (${xs.length})</h2>${xs.length ? `<ul>${xs.map(fila).join('')}</ul>` : `<p class="muted">${verOcultas ? 'Ninguna.' : 'Nada abierto por ahora.'}</p>`}`;
    const u = L.ultima;
    const estado = corriendo ? '<p class="busca">Buscando… (1 a 2 minutos). Esta página se actualiza sola.</p>'
      : `<p>${u ? `Última búsqueda: ${esc(fecha(u.at))} · ${u.nuevas === 1 ? '1 nueva' : `${u.nuevas} nuevas`} · ${L.uso.dia === hoyChile() ? L.uso.n : 0} de ${TOPE_DIA} consultas hoy` : 'Todavía no se ha buscado.'}</p>`;
    const nOcultas = ocultas().length;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">${corriendo ? '<meta http-equiv="refresh" content="10">' : ''}<title>Licitaciones KRB</title>
<style>body{font:16px system-ui,sans-serif;background:#f6f3ee;color:#222;max-width:760px;margin:24px auto;padding:0 16px}h1{font-size:24px}h2{font-size:19px;margin-top:28px}ul{list-style:none;padding:0}li{background:#fff;border-radius:10px;padding:12px 14px;margin:12px 0;box-shadow:0 1px 3px #0001;border-left:6px solid transparent}li.nueva{border-left-color:#2e9b4f}.t{font-size:17px;font-weight:600;margin-bottom:2px}.t a{color:#222}.d{color:#555;font-size:14px;margin-top:4px}.chico{font-size:12px;color:#888}.tag{display:inline-block;background:#2e9b4f;color:#fff;border-radius:6px;padding:1px 8px;font-size:13px;margin-bottom:6px}.urge{color:#c0392b}.muted{color:#777}.err{background:#fde8e8;color:#8a1c1c;padding:10px;border-radius:8px}.busca{background:#e8f4ec;padding:10px;border-radius:8px}button{font:inherit;min-height:44px;padding:10px 18px;border:0;border-radius:8px;background:#2e9b4f;color:#fff;cursor:pointer}button:disabled{opacity:.6}button.sec{background:#eee;color:#333;margin-top:12px;font-size:15px}textarea{width:100%;box-sizing:border-box;font:inherit;min-height:180px}form{margin:0}a.ver{display:inline-block;margin-top:18px}</style></head><body>
<h1>${verOcultas ? 'Ocultas' : 'Licitaciones y Compra Ágil'}</h1>
${verOcultas ? '<p><a href="/licitaciones">← Volver a la lista</a></p>' : `${estado}${L.error && !corriendo ? `<p class="err">${esc(L.error)}</p>` : ''}
<form method="post" action="/licitaciones/buscar" onsubmit="var b=this.querySelector('button');b.disabled=true;b.textContent='Buscando… (1 a 2 minutos)'"><button${corriendo ? ' disabled' : ''}>${corriendo ? 'Buscando…' : 'Buscar ahora'}</button></form>`}
${grupo('Licitaciones', lista.filter((x) => x.it.tipo === 'licitacion'))}${grupo('Compra Ágil', lista.filter((x) => x.it.tipo === 'compra-agil'))}
${verOcultas ? '' : `<p><a class="ver" href="/licitaciones?ocultas=1">Ver las ocultas (${nOcultas})</a></p>
<h2>Palabras que se buscan</h2><form method="post" action="/licitaciones/palabras"><textarea name="palabras">${esc(L.palabras.join(', '))}</textarea>
<h2>Frases que no son del rubro</h2><textarea name="excluir">${esc(L.excluir.join(', '))}</textarea><p><button class="sec">Guardar palabras</button></p></form>
<p class="muted">Se busca solo una vez al día, temprano en la mañana. Lo nuevo va arriba, en verde, hasta 12 horas después de que lo ves. Los montos son los de la ficha; las garantías también se confirman en las bases.</p>`}</body></html>`;
  }

  const form = express.urlencoded({ extended: false, limit: '20kb' });
  const listaDe = (s) => [...new Set(String(s || '').split(/[,\n]/).map((x) => x.replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean))].slice(0, 80);
  app.get('/licitaciones', conClave, (req, res) => res.type('html').send(vista({ verOcultas: req.query.ocultas === '1' })));
  app.get('/api/licitaciones', conClave, (_req, res) => { const ahora = Date.now(); res.json({ ultima: L.ultima, uso: L.uso, buscando: Boolean(corriendo), palabras: L.palabras, excluir: L.excluir, items: visibles().map((it) => ({ ...it, nueva: esNueva(it, ahora), ficha: ficha(it) })), ocultas: ocultas().map((it) => it.codigo) }); });
  app.post('/licitaciones/buscar', conClave, async (req, res) => {
    if (/json/.test(req.get('accept') || '')) { try { await buscar(); } catch (e) { L.error = oculta(e.message); } return res.json({ ultima: L.ultima, error: L.error }); }
    buscar().catch((e) => { L.error = oculta(e.message); }); // en segundo plano: la página muestra «Buscando…» y se actualiza sola
    res.redirect(303, '/licitaciones');
  });
  const marcar = (oculto) => (req, res) => { const it = L.items[String((req.body && req.body.codigo) || '')]; if (it) { it.oculto = oculto; save(); } res.redirect(303, oculto ? '/licitaciones' : '/licitaciones?ocultas=1'); };
  app.post('/licitaciones/ocultar', conClave, form, marcar(true));
  app.post('/licitaciones/mostrar', conClave, form, marcar(false));
  app.post('/licitaciones/palabras', conClave, form, (req, res) => {
    const ps = listaDe(req.body && req.body.palabras); const ex = listaDe(req.body && req.body.excluir);
    if (ps.length) L.palabras = ps;
    if (req.body && 'excluir' in req.body) L.excluir = ex;
    save();
    res.redirect(303, '/licitaciones');
  });

  return { buscar, _estado: () => L };
};
module.exports.fechaApi = fechaApi;
