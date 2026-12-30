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
const fs = require('fs');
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
const TOPE = Number(process.env.CANAL_TOPE_MB || 600) * 1024 * 1024; // el disco de Render es de 1 GB
const CADA = Number(process.env.CANAL_CADA_MS || 3 * 60 * 1000);
const DESCARGA = process.env.CANAL_DESCARGA || 'https://drive.usercontent.google.com/download?export=download&confirm=t&id=';
const urlValida = (u) => /^https:\/\/script\.google(usercontent)?\.com\//.test(u) || (process.env.CANAL_DRIVE_TEST === '1' && /^http:\/\/localhost:\d+\//.test(u));

module.exports = function canal({ app, db, save, requireAdmin, fail, aviso = () => {}, dir }) {
  const DIR = path.join(dir, 'canal');
  try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) { /* nada */ }
  const st = () => {
    db.canal ||= {};
    const c = db.canal;
    if (!FUENTES.includes(c.global)) c.global = 'carpeta:general';
    c.locales ||= {};
    for (const l of LOCALES) if (!c.locales[l]) c.locales[l] = 'global';
    c.driveUrl ||= '';
    return c;
  };
  // Lo que está bajado: { carpetas: { general: [{ id, nombre, archivo }] }, at, error, faltan }
  let drive = { carpetas: {}, at: 0, error: '', faltan: [] };
  const archivoDe = (f) => `${String(f.id).replace(/[^\w-]/g, '')}-${Number(f.cambio) || 0}.mp4`;
  const listaDe = (rama) => (drive.carpetas[rama] || []).filter((f) => fs.existsSync(path.join(DIR, archivoDe(f))))
    .map((f) => ({ nombre: f.nombre, url: `/canal-video/${archivoDe(f)}` }));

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
      const r = await fetch(c.driveUrl, { signal: AbortSignal.timeout(30000), redirect: 'follow' });
      const j = await r.json();
      if (!j || !j.ok || !j.carpetas) throw new Error('la carpeta de Drive no respondió bien');
      const carpetas = {};
      for (const rama of RAMAS) carpetas[rama] = (j.carpetas[rama] || []).filter((f) => f && f.id).slice(0, 200);
      // Bajar lo que falta, sin pasar el tope del disco
      const quedan = new Set();
      let usado = 0; const faltan = [];
      for (const rama of RAMAS) {
        for (const f of carpetas[rama]) {
          const a = archivoDe(f); const p = path.join(DIR, a);
          if (quedan.has(a)) continue;
          if (usado + (Number(f.bytes) || 0) > TOPE) { faltan.push(`${f.nombre} (no cabe en el disco)`); continue; }
          if (!fs.existsSync(p)) {
            try {
              const d = await fetch(DESCARGA + encodeURIComponent(f.id), { signal: AbortSignal.timeout(10 * 60 * 1000), redirect: 'follow' });
              const tipo = d.headers.get('content-type') || '';
              if (!d.ok || /text\/html/.test(tipo)) throw new Error(`Drive respondió ${d.status}`);
              const buf = Buffer.from(await d.arrayBuffer());
              fs.writeFileSync(`${p}.tmp`, buf); fs.renameSync(`${p}.tmp`, p);
            } catch (e) { faltan.push(`${f.nombre} (${e.message || e})`); continue; }
          }
          usado += fs.statSync(p).size; quedan.add(a);
        }
      }
      // Lo que ya no está en las carpetas se borra del disco (solo lo de esta carpeta del canal)
      for (const a of fs.readdirSync(DIR)) if (!quedan.has(a)) { try { fs.unlinkSync(path.join(DIR, a)); } catch (e) { /* nada */ } }
      const antes = JSON.stringify(RAMAS.map(listaDe));
      drive = { carpetas, at: Date.now(), error: '', faltan };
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
  app.get('/canal-video/:f', (req, res) => {
    const f = path.basename(String(req.params.f));
    const p = path.join(DIR, f);
    if (!/\.mp4$/.test(f) || !fs.existsSync(p)) return res.status(404).end();
    res.set('Cache-Control', 'public, max-age=31536000, immutable'); // cada versión del video lleva otro nombre
    res.sendFile(p);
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
      if (u && !urlValida(u)) return fail(res, 400, 'Pega la dirección del script de Google que termina en /exec');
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
