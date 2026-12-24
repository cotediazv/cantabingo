// Licitaciones y Compra Ágil de Mercado Público del rubro de KRB (Cote por Code 0, 24 dic: «Sí, encárgalo y conecta la clave»).
// - Una búsqueda al día (después de las 8:00 de Chile) y un botón «Buscar ahora» en /licitaciones.
// - Licitaciones: API v1 (https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json, ticket en la dirección).
//   Con estado=activas llega solo código, nombre, estado y cierre; a las que calzan por nombre se les pide el detalle, una a la vez
//   (la API rechaza consultas simultáneas).
// - Compra Ágil: API v2 (https://api2.mercadopublico.cl/v2/compra-agil, ticket en el header «ticket»), una búsqueda por palabra.
// - Límite oficial: 10.000 consultas al día por ticket. Aquí se cuentan y se cortan mucho antes (TOPE_DIA).
// - La clave (MERCADOPUBLICO_TICKET) NUNCA se muestra, se registra ni va al repositorio (que es público). Si no está en las
//   variables del servicio, se lee al buscar desde el Environment Group «licitaciones» de Render con RENDER_API_KEY, y queda
//   solo en memoria.
// - La página pide la misma clave que Programación (PROG_USER/PROG_PASS; si no hay, la del moderador).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');

const TOPE_DIA = 600; // muy por debajo de las 10.000 del ticket
const PAUSA_MS = Number(process.env.LICIT_PAUSA_MS || 1200); // entre consultas, para no hacerlas simultáneas
const MAX_DETALLES = 40; // detalles de licitaciones nuevas por búsqueda
const PALABRAS = ['evento', 'eventos', 'show', 'shows', 'espectaculo', 'espectaculos', 'artista', 'artistas', 'artistico', 'doble', 'dobles',
  'tributo', 'banda', 'bandas', 'orquesta', 'musical', 'musicales', 'karaoke', 'bingo', 'juegos', 'entretencion', 'animacion', 'animador',
  'sonido', 'amplificacion', 'iluminacion', 'luces', 'escenario', 'streaming', 'fiesta', 'fiestas', 'festival', 'carnaval', 'aniversario', 'dj'];
// Ya revisadas por Duet el 24 dic (documento «Licitaciones de Mercado Público para KRB»): no salen como nuevas
const YA_VISTAS = ['3997-73-LE26', '1213301-19-LE26', '2462-54-LE26', '2273-72-LE26', '2345-215-LR26', '3181-65-LE26', '2401-132-LE26', '2564-48-LE26', '3598-28-LP26'];

const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const hoyChile = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const horaChile = (d = new Date()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', hour: '2-digit', hourCycle: 'h23' }).format(d));

module.exports = ({ app, dir }) => {
  const archivo = process.env.LICIT_FILE || path.join(dir, 'licitaciones.json');
  const MP = (process.env.MP_URL || 'https://api.mercadopublico.cl').replace(/\/$/, '');
  const MP2 = (process.env.MP2_URL || 'https://api2.mercadopublico.cl').replace(/\/$/, '');
  const RENDER = (process.env.RENDER_API_URL || 'https://api.render.com').replace(/\/$/, '');

  let L = { items: {}, palabras: PALABRAS.slice(), ultima: null, error: null, uso: { dia: '', n: 0 } };
  try { L = { ...L, ...JSON.parse(fs.readFileSync(archivo, 'utf8')) }; } catch (_) { /* primera vez */ }
  for (const c of YA_VISTAS) if (!L.items[c]) L.items[c] = { codigo: c, tipo: 'licitacion', visto: 'duet', duet: true }; // se muestran al aparecer, sin marca de nueva
  const save = () => { try { fs.mkdirSync(path.dirname(archivo), { recursive: true }); fs.writeFileSync(`${archivo}.tmp`, JSON.stringify(L)); fs.renameSync(`${archivo}.tmp`, archivo); } catch (e) { console.warn('Licitaciones: no se pudo guardar', e.message); } };

  // ---------- La clave (solo en memoria) ----------
  let ticket = process.env.MERCADOPUBLICO_TICKET || '';
  const oculta = (m) => (ticket ? String(m).split(ticket).join('…') : String(m)); // nunca la clave en un mensaje
  async function conseguirTicket() {
    if (ticket) return ticket;
    const key = process.env.RENDER_API_KEY;
    if (!key) throw new Error('Falta la clave de Mercado Público (MERCADOPUBLICO_TICKET) y no hay RENDER_API_KEY para leerla del grupo «licitaciones»');
    const h = { authorization: `Bearer ${key}`, accept: 'application/json' };
    const r = await fetch(`${RENDER}/v1/env-groups?name=licitaciones&limit=20`, { headers: h });
    if (!r.ok) throw new Error(`Render no entregó los grupos de variables (HTTP ${r.status})`);
    const lista = await r.json();
    const g = (Array.isArray(lista) ? lista : []).map((x) => (x && x.envGroup) || x).find((x) => x && plain(x.name) === 'licitaciones');
    if (!g || !g.id) throw new Error('No encontré el grupo «licitaciones» en Render');
    const r2 = await fetch(`${RENDER}/v1/env-groups/${encodeURIComponent(g.id)}`, { headers: h });
    if (!r2.ok) throw new Error(`Render no entregó el grupo «licitaciones» (HTTP ${r2.status})`);
    const det = await r2.json();
    const vars = (det && (det.envVars || (det.envGroup && det.envGroup.envVars))) || [];
    const v = vars.map((x) => (x && x.envVar) || x).find((x) => x && x.key === 'MERCADOPUBLICO_TICKET');
    if (!v || !v.value) throw new Error('El grupo «licitaciones» no tiene MERCADOPUBLICO_TICKET');
    ticket = String(v.value).trim();
    return ticket;
  }

  // ---------- Consultas (contadas) ----------
  const contar = () => {
    const d = hoyChile();
    if (L.uso.dia !== d) L.uso = { dia: d, n: 0 };
    if (L.uso.n >= TOPE_DIA) throw new Error(`Se llegó al tope de ${TOPE_DIA} consultas de hoy`);
    L.uso.n += 1;
  };
  async function v1(params) {
    for (let intento = 0; intento < 2; intento += 1) {
      contar();
      const q = new URLSearchParams({ ...params, ticket: await conseguirTicket() });
      const r = await fetch(`${MP}/servicios/v1/publico/licitaciones.json?${q}`);
      let j = null; try { j = await r.json(); } catch (_) { /* sin JSON */ }
      if (j && j.Codigo === 10500 && intento === 0) { await espera(3000); continue; } // «peticiones simultáneas»: una vez más
      if (!r.ok || !j || j.Codigo) throw new Error(oculta(`Licitaciones: ${(j && j.Mensaje) || `HTTP ${r.status}`}`));
      return j;
    }
    throw new Error('Licitaciones: la API sigue ocupada');
  }
  async function v2(params) {
    contar();
    const r = await fetch(`${MP2}/v2/compra-agil?${new URLSearchParams(params)}`, { headers: { ticket: await conseguirTicket(), accept: 'application/json' } });
    let j = null; try { j = await r.json(); } catch (_) { /* sin JSON */ }
    if (r.status === 429) { L.uso.n = TOPE_DIA; throw new Error('Compra Ágil: se acabaron las consultas de hoy'); }
    if (!r.ok || !j || j.success !== 'OK') {
      const e = j && Array.isArray(j.errors) && j.errors[0];
      throw new Error(oculta(`Compra Ágil: ${(e && e.mensaje) || `HTTP ${r.status}`}`));
    }
    return j.payload || {};
  }

  const calza = (texto) => {
    const t = ` ${plain(texto).replace(/[^a-z0-9]+/g, ' ')} `;
    return L.palabras.filter((p) => p && t.includes(` ${plain(p).trim()} `));
  };
  const guardar = (it, hoy) => {
    const viejo = L.items[it.codigo];
    if (viejo) { L.items[it.codigo] = { ...viejo, ...it, visto: viejo.visto, oculto: viejo.oculto }; return false; }
    L.items[it.codigo] = { ...it, visto: hoy };
    return true;
  };

  // ---------- Búsqueda ----------
  let corriendo = null;
  async function buscar() {
    if (corriendo) return corriendo;
    corriendo = (async () => {
      const hoy = hoyChile();
      const res = { licitaciones: 0, compraAgil: 0, nuevas: 0, errores: [] };
      // Licitaciones activas
      try {
        const j = await v1({ estado: 'activas' });
        const cand = (j.Listado || []).filter((x) => x && x.CodigoExterno && calza(x.Nombre).length);
        let detalles = 0;
        for (const x of cand) {
          const base = { codigo: x.CodigoExterno, tipo: 'licitacion', nombre: x.Nombre, cierre: x.FechaCierre || null, palabras: calza(x.Nombre) };
          if (!L.items[x.CodigoExterno] && detalles < MAX_DETALLES) {
            detalles += 1;
            await espera(PAUSA_MS);
            try {
              const d = ((await v1({ codigo: x.CodigoExterno })).Listado || [])[0] || {};
              const c = d.Comprador || {};
              Object.assign(base, { descripcion: d.Descripcion || '', organismo: c.NombreOrganismo || '', region: c.RegionUnidad || '', comuna: c.ComunaUnidad || '', monto: d.MontoEstimado || null, cierre: (d.Fechas && d.Fechas.FechaCierre) || base.cierre, palabras: calza(`${x.Nombre} ${d.Descripcion || ''}`) });
            } catch (e) { res.errores.push(e.message); }
          }
          res.licitaciones += 1;
          if (guardar(base, hoy)) res.nuevas += 1;
        }
      } catch (e) { res.errores.push(e.message); }
      // Compra Ágil publicadas, una consulta por palabra (y una segunda página si hay más)
      for (const p of L.palabras) {
        if (!p) continue;
        try {
          for (let pag = 1; pag <= 2; pag += 1) {
            await espera(PAUSA_MS);
            const pay = await v2({ estado: 'publicada', q: p, tamano_pagina: 50, numero_pagina: pag, ordenar_por: 'FechaPublicacion' });
            for (const x of pay.items || []) {
              if (!x || !x.codigo) continue;
              const pal = calza(`${x.nombre || ''}`);
              if (!pal.length) continue; // la búsqueda de la API también mira la descripción; aquí se exige la palabra en el nombre
              const f = x.fechas || {}; const i = x.institucion || {}; const m = x.montos || {};
              res.compraAgil += 1;
              if (guardar({ codigo: x.codigo, tipo: 'compra-agil', nombre: x.nombre, cierre: f.fecha_cierre || null, publicada: f.fecha_publicacion || null, organismo: i.organismo_comprador || '', region: i.nombre_region || '', monto: m.monto_disponible_clp || m.monto_disponible || null, palabras: pal }, hoy)) res.nuevas += 1;
            }
            const pg = pay.paginacion || {};
            if (!pg.total_paginas || pag >= pg.total_paginas) break;
          }
        } catch (e) { res.errores.push(e.message); if (/consultas de hoy|tope/.test(e.message) || /clave|ticket|grupo|Render/i.test(e.message)) break; }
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

  // Una vez al día, después de las 8:00 de Chile. No corre en las pruebas (KRB_FECHA) salvo que se pida (LICIT_AUTO=1).
  const auto = process.env.LICIT_AUTO === '1' || (process.env.LICIT_AUTO !== '0' && !process.env.KRB_FECHA);
  if (auto) {
    const revisar = () => {
      if (!(ticket || process.env.RENDER_API_KEY)) return;
      if (L.ultima && L.ultima.dia === hoyChile()) return;
      if (horaChile() < 8) return;
      buscar().catch((e) => console.warn('Licitaciones:', e.message));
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
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive'); res.set('Cache-Control', 'no-store'); res.set('Referrer-Policy', 'no-referrer');
    if (!USER || !PASS) return res.status(503).send('Falta configurar la clave en el servidor');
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

  const fecha = (s) => { const t = Date.parse(s || ''); return Number.isFinite(t) ? new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(t)) : '—'; };
  const pesos = (n) => (Number(n) > 0 ? `$${Math.round(Number(n)).toLocaleString('es-CL')}` : '');
  const ficha = (it) => (it.tipo === 'compra-agil' ? `https://buscador.mercadopublico.cl/ficha?code=${encodeURIComponent(it.codigo)}` : `https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=${encodeURIComponent(it.codigo)}`);
  const abiertos = () => Object.values(L.items).filter((it) => !it.oculto && it.nombre && (!it.cierre || Date.parse(it.cierre) > Date.now()));
  const esNueva = (it) => L.ultima && it.visto === L.ultima.dia;

  function vista() {
    const lista = abiertos().sort((a, b) => (esNueva(b) - esNueva(a)) || (Date.parse(a.cierre || 0) - Date.parse(b.cierre || 0)));
    const fila = (it) => `<li class="${esNueva(it) ? 'nueva' : ''}"><div class="t">${esNueva(it) ? '<b class="tag">Nueva</b> ' : ''}<a href="${esc(ficha(it))}" target="_blank" rel="noopener">${esc(it.nombre)}</a></div>
<div class="d">${esc([it.organismo, it.comuna, it.region].filter(Boolean).join(' · '))}</div>
<div class="d">Cierra: <b>${esc(fecha(it.cierre))}</b>${pesos(it.monto) ? ` · ${esc(pesos(it.monto))}` : ''} · ${esc(it.codigo)} · <i>${esc((it.palabras || []).join(', '))}</i></div>
<form method="post" action="/licitaciones/ocultar"><input type="hidden" name="codigo" value="${esc(it.codigo)}"><button class="mini">No me sirve</button></form></li>`;
    const grupo = (t, xs) => `<h2>${t} (${xs.length})</h2>${xs.length ? `<ul>${xs.map(fila).join('')}</ul>` : '<p class="muted">Nada abierto por ahora.</p>'}`;
    const u = L.ultima;
    const estado = u ? `Última búsqueda: ${esc(fecha(u.at))}. Nuevas: <b>${u.nuevas}</b>. Consultas hoy: ${L.uso.dia === hoyChile() ? L.uso.n : 0} de ${TOPE_DIA}.` : 'Todavía no se ha buscado.';
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Licitaciones KRB</title>
<style>body{font:16px system-ui,sans-serif;background:#f6f3ee;color:#222;max-width:760px;margin:24px auto;padding:0 16px}h1{font-size:24px}h2{font-size:19px;margin-top:28px}ul{list-style:none;padding:0}li{background:#fff;border-radius:10px;padding:12px 14px;margin:10px 0;box-shadow:0 1px 3px #0001}li.nueva{border-left:6px solid #2e9b4f}.t{font-size:17px;font-weight:600}.t a{color:#222}.d{color:#555;font-size:14px;margin-top:4px}.tag{background:#2e9b4f;color:#fff;border-radius:6px;padding:1px 7px;font-size:13px}.muted{color:#777}.err{background:#fde8e8;color:#8a1c1c;padding:10px;border-radius:8px}button{font:inherit;padding:10px 18px;border:0;border-radius:8px;background:#2e9b4f;color:#fff;cursor:pointer}button.mini{background:#ddd;color:#333;padding:4px 10px;font-size:13px;margin-top:6px}textarea{width:100%;font:inherit;min-height:70px}form{margin:0}</style></head><body>
<h1>Licitaciones y Compra Ágil</h1><p>${estado}</p>${L.error ? `<p class="err">${esc(L.error)}</p>` : ''}
<form method="post" action="/licitaciones/buscar"><button>Buscar ahora</button></form>
${grupo('Licitaciones', lista.filter((x) => x.tipo === 'licitacion'))}${grupo('Compra Ágil', lista.filter((x) => x.tipo === 'compra-agil'))}
<h2>Palabras que se buscan</h2><form method="post" action="/licitaciones/palabras"><textarea name="palabras">${esc(L.palabras.join(', '))}</textarea><p><button class="mini">Guardar palabras</button></p></form>
<p class="muted">Se busca solo una vez al día, después de las 8:00. Lo nuevo de la última búsqueda va arriba, en verde. «No me sirve» la saca de la lista.</p></body></html>`;
  }

  const form = express.urlencoded({ extended: false, limit: '20kb' });
  app.get('/licitaciones', conClave, (_req, res) => res.type('html').send(vista()));
  app.get('/api/licitaciones', conClave, (_req, res) => res.json({ ultima: L.ultima, uso: L.uso, palabras: L.palabras, items: abiertos().map((it) => ({ ...it, nueva: Boolean(esNueva(it)), ficha: ficha(it) })) }));
  app.post('/licitaciones/buscar', conClave, async (req, res) => {
    try { await buscar(); } catch (e) { L.error = e.message; }
    if (/json/.test(req.get('accept') || '')) return res.json({ ultima: L.ultima, error: L.error });
    res.redirect(303, '/licitaciones');
  });
  app.post('/licitaciones/ocultar', conClave, form, (req, res) => {
    const it = L.items[String((req.body && req.body.codigo) || '')];
    if (it) { it.oculto = true; save(); }
    res.redirect(303, '/licitaciones');
  });
  app.post('/licitaciones/palabras', conClave, form, (req, res) => {
    const ps = [...new Set(String((req.body && req.body.palabras) || '').split(/[,\n]/).map((s) => plain(s).replace(/[^a-z0-9 ]+/g, ' ').trim()).filter(Boolean))].slice(0, 80);
    if (ps.length) { L.palabras = ps; save(); }
    res.redirect(303, '/licitaciones');
  });

  return { buscar, _estado: () => L };
};
