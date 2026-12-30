// Canal 24/7 de KRB (prueba; Cote por Duet, 30 dic: «una señal de televisión y de audio para todos los locales el cual se
// pueda intervenir tanto en lo macro como en lo local», «una especie como de árbol por rama»; un retraso de 10 a 20 s «da lo
// mismo. Mientras llegue continuo y en buena calidad»; «tener un reproductor en el cual yo pueda dejar videos puestos en
// una carpeta de Drive y que los vaya reproduciendo»).
// Página: /canal?l=<local> (public/canal.html). Cada local ve el canal general (la rama «global») o, si se le interviene,
// lo suyo. Fuentes:
//  - «carpeta:<rama>»: los videos de la carpeta de Drive «Canal KRB/<General|Kennedy|Frida|Tobalaba>», uno tras otro, en
//    orden alfabético. El servidor los baja UNA vez desde Drive (lista: apps-script/Canal.gs) y los entrega él; así Drive
//    no corta por muchas descargas y los aparatos los guardan. Carpeta vacía o sin configurar → «programación».
//  - «programacion»: el video del local que ya tienen sus pantallas (vertical.js), en bucle y sincronizado por la hora.
//  - «vivo:<local>»: la transmisión del local en Cloudflare Stream por HLS (lo que sale de OBS). Sin señal, la página
//    vuelve sola a lo anterior y reintenta.
const path = require('path');

const CF = 'https://customer-3bznxs0ex4mcn0j1.cloudflarestream.com';
// Entradas en vivo de Cloudflare Stream (las mismas de krbstage.cl y de pv.html)
const SENALES = {
  kennedy: 'c24ccde66ad7d935841dd934d9b3e1cf',
  frida: '2c9c627707b0fbc53e20c611f84235a0',
  tobalaba: '9c4d261a1b6c2fb79842b6d3821b9018',
};
// Video de programación de cada local: el horizontal que ya muestran sus pantallas (vertical.js)
const PROGRAMA = { kennedy: 'kennedy-h', frida: 'frida-h', tobalaba: 'tobalaba' };
const LOCALES = Object.keys(PROGRAMA);
const RAMAS = ['general', ...LOCALES];
const FUENTES = [...RAMAS.map((r) => `carpeta:${r}`), 'programacion', ...Object.keys(SENALES).map((s) => `vivo:${s}`)];
const CADA = Number(process.env.CANAL_CADA_MS || 3 * 60 * 1000);
const DESCARGA = process.env.CANAL_DESCARGA || 'https://drive.usercontent.google.com/download?export=download&confirm=t&id=';
const urlValida = (u) => /^https:\/\/script\.google(usercontent)?\.com\//.test(u) || (process.env.CANAL_DRIVE_TEST === '1' && /^http:\/\/localhost:\d+\//.test(u));

module.exports = function canal({ app, db, save, requireAdmin, fail, aviso = () => {}, dir }) {
  const st = () => {
    db.canal ||= {};
    const c = db.canal;
    if (!FUENTES.includes(c.global)) c.global = 'carpeta:general';
    c.locales ||= {};
    for (const l of LOCALES) if (!c.locales[l]) c.locales[l] = 'global';
    // La carpeta que creó Cote para el canal de Kennedy (Cote por Duet, 30 dic): «KRB TV RADIO ONLINE»
    if (c.driveUrl === undefined) c.driveUrl = process.env.CANAL_CARPETA !== undefined ? process.env.CANAL_CARPETA : 'https://drive.google.com/drive/folders/1u95z27dq7V2WPQGW0Wp76z0YD6lyS2iz';
    return c;
  };
  // La lista de la carpeta de Drive: { carpetas: { general: [{ id, nombre }] }, at, error }
  // Los videos NO se bajan al disco (Cote, 30 dic: un mix largo; «que transmita, tipo streaming»): el servidor los pasa
  // desde Drive por partes, a medida que el aparato los pide (con «Range»), así parten al tiro y no hay tope de tamaño
  let drive = { carpetas: {}, at: 0, error: '', faltan: [] };
  const listaDe = (rama) => (drive.carpetas[rama] || []).map((f) => ({ nombre: f.nombre, url: `/canal-video/${encodeURIComponent(f.id)}` }));
  const conocidos = () => new Set(RAMAS.flatMap((r) => (drive.carpetas[r] || []).map((f) => f.id)));
  // Dos formas de conectar la carpeta: (1) el enlace de la carpeta de Drive (con enlace abierto): se lee su vista pública,
  // sin script ni clave; todos sus videos van a la rama «general»; (2) la URL /exec de apps-script/Canal.gs (una carpeta por rama)
  const carpetaId = (u) => { const m = String(u).match(/(?:folders\/|[?&]id=)([\w-]{20,})/) || String(u).match(/^([\w-]{25,})$/); return m ? m[1] : ''; };
  const VISTA = process.env.CANAL_VISTA || 'https://drive.google.com/embeddedfolderview?id=';
  async function leerCarpeta(id) {
    const r = await fetch(VISTA + encodeURIComponent(id), { signal: AbortSignal.timeout(30000), redirect: 'follow' });
    if (r.status === 401 || r.status === 403) throw new Error('la carpeta no tiene enlace abierto');
    if (!r.ok) throw new Error(`Drive respondió ${r.status}`);
    const html = await r.text();
    const lista = [];
    const re = /id="entry-([\w-]+)"[\s\S]*?<a href="([^"]*)"[\s\S]*?flip-entry-title">([^<]*)</g;
    let m;
    while ((m = re.exec(html))) {
      if (/\/folders\//.test(m[2])) continue; // subcarpetas: no
      const nombre = m[3].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
      if (!/\.(mp4|m4v|mov|webm|mkv)$/i.test(nombre)) continue;
      lista.push({ id: m[1], nombre });
    }
    lista.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es', { numeric: true }));
    return { general: lista };
  }

  let enCurso = null;
  function sincronizar() {
    if (enCurso) return enCurso; // si ya está revisando, se espera esa misma revisión
    enCurso = revisar().finally(() => { enCurso = null; });
    return enCurso;
  }
  async function revisar() {
    const c = st();
    if (!c.driveUrl) return;
    try {
      let carpetas = {};
      const id = urlValida(c.driveUrl) ? '' : carpetaId(c.driveUrl);
      if (id) carpetas = await leerCarpeta(id);
      else {
        const r = await fetch(c.driveUrl, { signal: AbortSignal.timeout(30000), redirect: 'follow' });
        const j = await r.json();
        if (!j || !j.ok || !j.carpetas) throw new Error('la carpeta de Drive no respondió bien');
        for (const rama of RAMAS) carpetas[rama] = (j.carpetas[rama] || []).filter((f) => f && f.id).map((f) => ({ id: String(f.id), nombre: String(f.nombre || '') }));
      }
      for (const rama of RAMAS) carpetas[rama] = (carpetas[rama] || []).slice(0, 200);
      const antes = JSON.stringify(RAMAS.map(listaDe));
      drive = { carpetas, at: Date.now(), error: '', faltan: [] };
      if (JSON.stringify(RAMAS.map(listaDe)) !== antes) aviso();
    } catch (e) {
      drive.error = String(e.message || e); drive.at = Date.now();
    }
  }
  setTimeout(sincronizar, 5000);
  setInterval(sincronizar, CADA);

  const fuenteDe = (local) => {
    const c = st();
    const propia = c.locales[local];
    const local_ = propia && propia !== 'global';
    return { fuente: local_ ? propia : c.global, rama: local_ ? 'local' : 'global' };
  };
  const describe = (local) => {
    const { fuente, rama } = fuenteDe(local);
    const senal = fuente.startsWith('vivo:') ? fuente.slice(5) : '';
    const carpeta = fuente.startsWith('carpeta:') ? fuente.slice(8) : '';
    const lista = carpeta ? listaDe(carpeta) : senal ? listaDe('general') : []; // con el vivo, debajo va la carpeta general
    return {
      local,
      rama,
      fuente: senal ? 'vivo' : lista.length ? 'carpeta' : 'programacion',
      carpeta,
      senal,
      hls: senal ? `${CF}/${SENALES[senal]}/manifest/video.m3u8` : '',
      lista,
      video: `/vertical/${PROGRAMA[local]}.mp4`,
    };
  };

  app.get('/canal', (req, res) => res.sendFile(path.join(__dirname, 'public', 'canal.html')));

  // El video, por partes desde Drive (streaming): se reenvía el «Range» del aparato y se devuelve lo que Drive entrega
  app.get('/canal-video/:id', async (req, res) => {
    const id = String(req.params.id);
    if (!/^[\w-]+$/.test(id) || !conocidos().has(id)) return res.status(404).end(); // solo videos de la carpeta
    const ctrl = new AbortController();
    req.on('close', () => ctrl.abort());
    try {
      const h = {};
      if (req.headers.range) h.range = req.headers.range;
      const d = await fetch(DESCARGA + encodeURIComponent(id), { headers: h, redirect: 'follow', signal: ctrl.signal });
      const tipo = d.headers.get('content-type') || '';
      if (!d.ok || /text\/html/.test(tipo)) return res.status(502).end();
      res.status(d.status);
      for (const k of ['content-range', 'content-length', 'accept-ranges']) { const v = d.headers.get(k); if (v) res.set(k, v); }
      res.set('content-type', /^video\//.test(tipo) ? tipo : 'video/mp4');
      res.set('Cache-Control', 'public, max-age=3600');
      const { Readable } = require('stream');
      Readable.fromWeb(d.body).on('error', () => res.end()).pipe(res);
    } catch (e) { if (!res.headersSent) res.status(502).end(); else res.end(); }
  });

  app.get('/api/canal/:local', (req, res) => {
    const local = String(req.params.local);
    if (!PROGRAMA[local]) return fail(res, 404, 'Local desconocido');
    res.set('Cache-Control', 'no-store');
    const c = st();
    res.json({ ...describe(local), config: { global: c.global, locales: c.locales, drive: !!c.driveUrl }, fuentes: FUENTES,
      drive: { at: drive.at, error: drive.error, faltan: drive.faltan, videos: Object.fromEntries(RAMAS.map((r) => [r, listaDe(r).length])) } });
  });

  // Intervenir el canal: en lo macro (global) o en un local; y la carpeta de Drive (moderador)
  app.post('/api/canal', requireAdmin, (req, res) => {
    const c = st();
    const b = req.body || {};
    if (b.global !== undefined) {
      if (!FUENTES.includes(b.global)) return fail(res, 400, 'Fuente desconocida');
      c.global = b.global;
    }
    if (b.local !== undefined) {
      if (!PROGRAMA[b.local]) return fail(res, 400, 'Local desconocido');
      if (b.fuente !== 'global' && !FUENTES.includes(b.fuente)) return fail(res, 400, 'Fuente desconocida');
      c.locales[b.local] = b.fuente;
    }
    if (b.driveUrl !== undefined) {
      const u = String(b.driveUrl).trim();
      if (u && !urlValida(u) && !carpetaId(u)) return fail(res, 400, 'Pega el enlace de la carpeta de Drive');
      c.driveUrl = u;
      sincronizar();
    }
    save();
    aviso();
    res.json({ ok: true });
  });
  app.post('/api/canal/actualizar', requireAdmin, async (req, res) => { await sincronizar(); res.json({ ok: true, at: drive.at, error: drive.error, faltan: drive.faltan }); });
};
module.exports.SENALES = SENALES;
module.exports.FUENTES = FUENTES;
