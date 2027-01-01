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
const ANCLA0 = Date.UTC(2026, 11, 31); // el canal «parte» el 31 dic a las 00:00 UTC con el primer video
const CADA = Number(process.env.CANAL_CADA_MS || 3 * 60 * 1000);
const DESCARGA = process.env.CANAL_DESCARGA || 'https://drive.usercontent.google.com/download?export=download&confirm=t&id=';
// URLs de lista JSON: el script de Google (Canal.gs) o el Worker de Cloudflare con el espacio R2 «krb-tv» (canal-tv/worker.js)
const urlValida = (u) => /^https:\/\/script\.google(usercontent)?\.com\//.test(u) || /^https:\/\/[\w-]+\.krbstage\.workers\.dev\//.test(u) || (process.env.CANAL_DRIVE_TEST === '1' && /^http:\/\/localhost:\d+\//.test(u));

const fs = require('fs');
module.exports = function canal({ app, db, save, requireAdmin, fail, aviso = () => {}, dir }) {
  const st = () => {
    db.canal ||= {};
    const c = db.canal;
    if (!FUENTES.includes(c.global)) c.global = 'carpeta:general';
    c.locales ||= {};
    for (const l of LOCALES) if (!c.locales[l]) c.locales[l] = 'global';
    // Kennedy queda «En vivo: Mercado Kennedy», con la carpeta de respaldo sin transmisión (Cote por Duet, 31 dic). Una sola
    // vez: después se cambia en el panel (/canal?panel=1). Las pruebas lo apagan con CANAL_INICIO_KENNEDY=''
    const inicio = process.env.CANAL_INICIO_KENNEDY !== undefined ? process.env.CANAL_INICIO_KENNEDY : 'vivo:kennedy';
    if (!c.inicioKennedy && FUENTES.includes(inicio)) { c.locales.kennedy = inicio; c.inicioKennedy = '31dic'; save(); }
    // El canal de Kennedy (Cote por Duet, 30 dic): los videos de su carpeta «KRB TV RADIO ONLINE», copiados (preparados
    // para streaming) al espacio R2 «krb-tv» de Cloudflare, que los entrega por partes sin cobrar la salida
    if (c.driveUrl === undefined) c.driveUrl = process.env.CANAL_CARPETA !== undefined ? process.env.CANAL_CARPETA : 'https://krb-tv.krbstage.workers.dev/lista';
    return c;
  };
  // La lista de la carpeta de Drive: { carpetas: { general: [{ id, nombre }] }, at, error }
  // Los videos NO se bajan al disco (Cote, 30 dic: un mix largo; «que transmita, tipo streaming»): el servidor los pasa
  // desde Drive por partes, a medida que el aparato los pide (con «Range»), así parten al tiro y no hay tope de tamaño
  // La última lista se guarda en los datos: al reiniciarse el sitio (una publicación) el canal sigue con su carpeta desde
  // el primer segundo, sin pasar al video del local ni partir de cero (Cote por Duet, 31 dic)
  let drive = { carpetas: (db.canal && db.canal.ultimaLista) || {}, at: 0, error: '', faltan: [] };
  // con «url» (R2) el aparato va directo ahí; sin ella (Drive), por /canal-video/<id>
  const listaDe = (rama) => (drive.carpetas[rama] || []).map((f) => ({ nombre: f.nombre, url: f.url || `/canal-video/${encodeURIComponent(f.id)}`, dur: (st().duraciones || {})[f.url] || 0 }));
  const conocidos = () => new Set(RAMAS.flatMap((r) => (drive.carpetas[r] || []).map((f) => f.id)));
  // Dos formas de conectar la carpeta: (1) el enlace de la carpeta de Drive (con enlace abierto): se lee su vista pública,
  // sin script ni clave; todos sus videos van a la rama «general»; (2) la URL /exec de apps-script/Canal.gs (una carpeta por rama)
  const carpetaId = (u) => { const m = String(u).match(/(?:folders\/|[?&]id=)([\w-]{20,})/) || String(u).match(/^([\w-]{25,})$/); return m ? m[1] : ''; };
  const VISTA = process.env.CANAL_VISTA || 'https://drive.google.com/embeddedfolderview?id=';
  // Lee la carpeta y todas sus subcarpetas (Cote por Duet, 31 dic: «que lea todas las subcarpetas»), hasta 3 niveles.
  // Un video de una subcarpeta se nombra «Subcarpeta/video.mp4» (así queda también en R2)
  async function leerUna(id) {
    const r = await fetch(VISTA + encodeURIComponent(id), { signal: AbortSignal.timeout(30000), redirect: 'follow' });
    if (r.status === 401 || r.status === 403) throw new Error('la carpeta no tiene enlace abierto');
    if (!r.ok) throw new Error(`Drive respondió ${r.status}`);
    const html = await r.text();
    const videos = []; const subs = [];
    const re = /id="entry-([\w-]+)"[\s\S]*?<a href="([^"]*)"[\s\S]*?flip-entry-title">([^<]*)</g;
    let m;
    while ((m = re.exec(html))) {
      const nombre = m[3].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\//g, '-').trim();
      if (/\/folders\//.test(m[2])) subs.push({ id: m[1], nombre });
      else if (/\.(mp4|m4v|mov|webm|mkv)$/i.test(nombre)) videos.push({ id: m[1], nombre });
    }
    return { videos, subs };
  }
  async function leerCarpeta(id) {
    const lista = []; const vistos = new Set(); let incompleta = false;
    const bajar = async (cid, prefijo, nivel) => {
      if (vistos.has(cid) || lista.length >= 200) return;
      vistos.add(cid);
      let r;
      try { r = await leerUna(cid); } catch (e) { if (nivel === 0) throw e; incompleta = true; return; } // una subcarpeta cerrada no frena el resto
      for (const v of r.videos) lista.push({ id: v.id, nombre: prefijo + v.nombre });
      if (nivel < 3) for (const sc of r.subs) await bajar(sc.id, `${prefijo}${sc.nombre}/`, nivel + 1);
    };
    await bajar(id, '', 0);
    lista.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es', { numeric: true }));
    return { general: lista, incompleta };
  }

  // Duración de cada video de R2: del índice al principio del archivo (MP4: caja mvhd; MKV/WebM: Duration de Info). Se lee
  // una vez (los primeros 64 KB) y queda guardada; con todas las duraciones el canal es una sola señal (ver «señal única»)
  const duracionDe = (b) => {
    const i = b.indexOf('mvhd', 0, 'latin1');
    if (i > 0) {
      const o = i + 4; const v = b[o];
      const ts = v === 1 ? b.readUInt32BE(o + 20) : b.readUInt32BE(o + 12);
      const d = v === 1 ? Number(b.readBigUInt64BE(o + 24)) : b.readUInt32BE(o + 16);
      return ts ? d / ts : 0;
    }
    const k = b.indexOf(Buffer.from([0x44, 0x89])); // Duration (EBML)
    if (k > 0) {
      const sz = b[k + 2] & 0x7f; let d = 0;
      if (sz === 4) d = b.readFloatBE(k + 3); else if (sz === 8) d = b.readDoubleBE(k + 3); else return 0;
      const t = b.indexOf(Buffer.from([0x2a, 0xd7, 0xb1])); let esc = 1e6;
      if (t > 0) { const n = b[t + 3] & 0x7f; esc = 0; for (let j = 0; j < n; j++) esc = esc * 256 + b[t + 4 + j]; }
      return (d * esc) / 1e9;
    }
    return 0;
  };
  async function medir() {
    const c = st(); c.duraciones ||= {};
    let cambio = false;
    for (const rama of RAMAS) for (const f of drive.carpetas[rama] || []) {
      if (!f.url || c.duraciones[f.url]) continue;
      try {
        const u = process.env.CANAL_MEDIR_BASE ? f.url.replace(/^https:\/\/[^/]+/, process.env.CANAL_MEDIR_BASE) : f.url; // pruebas: R2 simulado
        const r = await fetch(u, { headers: { range: 'bytes=0-65535' }, signal: AbortSignal.timeout(20000) });
        const d = duracionDe(Buffer.from(await r.arrayBuffer()));
        if (d > 1) { c.duraciones[f.url] = Math.round(d * 1000) / 1000; cambio = true; }
      } catch (e) { /* se reintenta en la próxima revisión */ }
    }
    if (cambio) { save(); aviso(); }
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
      if (id) { const { incompleta, ...leidas } = await leerCarpeta(id); carpetas = leidas; }
      else {
        const r = await fetch(c.driveUrl, { signal: AbortSignal.timeout(30000), redirect: 'follow' });
        const j = await r.json();
        if (!j || !j.ok || !j.carpetas) throw new Error('la carpeta de Drive no respondió bien');
        for (const rama of RAMAS) carpetas[rama] = (j.carpetas[rama] || []).filter((f) => f && f.id).map((f) => ({ id: String(f.id), nombre: String(f.nombre || ''), url: /^https:\/\/[\w-]+\.krbstage\.workers\.dev\//.test(String(f.url || '')) ? String(f.url) : '' }));
      }
      for (const rama of RAMAS) carpetas[rama] = (carpetas[rama] || []).slice(0, 200);
      const antes = JSON.stringify(RAMAS.map(listaDe));
      drive = { carpetas, at: Date.now(), error: '', faltan: [] };
      if (JSON.stringify(RAMAS.map(listaDe)) !== antes) { c.ultimaLista = carpetas; save(); aviso(); }
      await medir();
    } catch (e) {
      drive.error = String(e.message || e); drive.at = Date.now();
    }
  }
  setTimeout(sincronizar, 5000);
  setInterval(sincronizar, CADA);

  // Copia automática Drive → R2 (Cote por Duet, 31 dic: «todo lo que se suba a una carpeta de Drive se copia a R2.
  // Automático»; canal-r2.js). Solo con la clave de subida del Worker en Render (CANAL_R2_CLAVE). Lo nuevo de la carpeta se
  // prepara para streaming y se sube, de a uno; lo que se sacó de la carpeta se saca de R2. El original no se toca.
  const R2_WORKER = process.env.CANAL_R2_WORKER || 'https://krb-tv.krbstage.workers.dev';
  const R2_CARPETA = process.env.CANAL_R2_CARPETA !== undefined ? process.env.CANAL_R2_CARPETA : '1u95z27dq7V2WPQGW0Wp76z0YD6lyS2iz'; // KRB TV RADIO ONLINE
  const R2_CADA = Number(process.env.CANAL_R2_CADA_MS || 10 * 60 * 1000);
  let copia = { at: 0, error: '', ahora: '', hechos: [] };
  let copiando = null;
  const copiarTodo = () => {
    if (copiando || !process.env.CANAL_R2_CLAVE || !R2_CARPETA) return copiando || Promise.resolve();
    copiando = (async () => {
      const R2 = require('./canal-r2.js')({ descarga: DESCARGA, worker: R2_WORKER, clave: process.env.CANAL_R2_CLAVE, log: (m) => { copia.ahora = m; } });
      try {
        const leida = await leerCarpeta(R2_CARPETA); const enDrive = leida.general;
        const lr = await fetch(`${R2_WORKER}/lista`, { signal: AbortSignal.timeout(30000) });
        const enR2 = ((await lr.json()).carpetas || {}).general || [];
        const nombresR2 = new Set(enR2.map((f) => f.nombre));
        const nombresDrive = new Set(enDrive.map((f) => f.nombre));
        // primero se libera lo que salió de la carpeta (solo si se pudo leer entera: una subcarpeta que no respondió no borra nada)
        if (!leida.incompleta) for (const f of enR2) if (!nombresDrive.has(f.nombre)) await R2.borrar(f.nombre);
        const fallas = [];
        // Tope: lo gratis de R2 (10 GB). Lo que no cabe no se copia y se avisa en el panel; no se cobra nada sin el OK de Cote
        const TOPE = Number(process.env.CANAL_R2_TOPE_GB || 10) * 1e9;
        let usado = enR2.filter((f) => nombresDrive.has(f.nombre)).reduce((a, f) => a + (Number(f.bytes) || 0), 0);
        for (const f of enDrive) {
          if (nombresR2.has(f.nombre)) continue;
          const pesa = await R2.tamano(f.id).catch(() => 0);
          if (usado + pesa > TOPE) { fallas.push(`${f.nombre}: no cabe en los ${TOPE / 1e9} GB gratis de R2`); continue; }
          usado += pesa;
          copia.ahora = `copiando ${f.nombre}`;
          try {
            const r = await R2.copiar(f.id, f.nombre);
            copia.hechos.unshift(`${f.nombre}${r.movido ? ' (preparado para streaming)' : ''}`); copia.hechos = copia.hechos.slice(0, 10);
          } catch (e) { fallas.push(`${f.nombre}: ${e.message || e}`); } // uno que falla no frena a los demás
        }
        copia = { ...copia, at: Date.now(), error: fallas.join(' · '), ahora: '' };
        await sincronizar(); aviso();
      } catch (e) {
        copia = { ...copia, at: Date.now(), error: String(e.message || e), ahora: '' };
      }
    })().finally(() => { copiando = null; });
    return copiando;
  };
  setTimeout(copiarTodo, 20000);
  setInterval(copiarTodo, R2_CADA);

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
      // WebRTC (WHEP), menos de 1 s de retraso, cuando se transmite por WHIP (Cote por Duet, 31 dic: «Inmediato»)
      whep: senal ? `${CF}/${SENALES[senal]}/webRTC/play` : '',
      lista,
      video: `/vertical/${PROGRAMA[local]}.mp4`,
      gc: gcDe(local),
      // Señal única (Cote, 31 dic: «que sea una pura señal para todas las pantallas… que la música esté andando, no que
      // cargue cada vez que uno se meta»): todas las pantallas calculan con la misma ancla y la hora del servidor qué video
      // y qué segundo va; el que entra se suma a lo que ya está sonando
      ancla: (st().ancla || {})[local] || { at: ANCLA0, url: '' },
      ahora: Date.now(),
    };
  };

  // Control GC del canal (Cote por Duet, 31 dic: «un control GC para esta pantalla… poner un GC, información… un flyer»,
  // «con la estética de KRB Stage… con un logo de KRB Stage, con Mercado Kennedy»): encima del video, sin cortarlo
  const GC_VACIO = () => ({ logo: true, gc: { on: false, titulo: '', sub: '' }, texto: { on: false, texto: '' }, flyer: { on: false, url: '' }, juego: false, fondo: false, cartelera: false, desde: '' });
  const gcDe = (local) => {
    const c = st(); c.gc ||= {};
    const g = c.gc[local] ||= GC_VACIO();
    const v = GC_VACIO();
    return { logo: g.logo !== false, gc: { ...v.gc, ...g.gc }, texto: { ...v.texto, ...g.texto }, flyer: { ...v.flyer, ...g.flyer }, juego: !!g.juego, fondo: local === 'kennedy' && !!g.fondo, cartelera: !!g.cartelera, desde: PROGRAMA[g.desde] ? g.desde : local };
  };
  const txt = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  app.post('/api/canal/gc', requireAdmin, (req, res) => {
    const b = req.body || {}; const local = String(b.local || '');
    if (!PROGRAMA[local]) return fail(res, 400, 'Local desconocido');
    const g = gcDe(local);
    if (b.logo !== undefined) g.logo = !!b.logo;
    if (b.gc) g.gc = { on: b.gc.on !== undefined ? !!b.gc.on : g.gc.on, titulo: b.gc.titulo !== undefined ? txt(b.gc.titulo, 80) : g.gc.titulo, sub: b.gc.sub !== undefined ? txt(b.gc.sub, 120) : g.gc.sub };
    if (b.texto) g.texto = { on: b.texto.on !== undefined ? !!b.texto.on : g.texto.on, texto: b.texto.texto !== undefined ? txt(b.texto.texto, 300) : g.texto.texto };
    if (b.flyer) {
      const url = b.flyer.url !== undefined ? String(b.flyer.url) : g.flyer.url;
      if (url && !/^\/canal-flyer\/[\w.-]+$/.test(url)) return fail(res, 400, 'Flyer inválido');
      g.flyer = { on: b.flyer.on !== undefined ? !!b.flyer.on && !!url : g.flyer.on && !!url, url };
    }
    // GC de los juegos encima de la cámara (Cote, 31 dic: «poner en la transmisión… de la señal de TV… el GC de los juegos,
    // y yo poder prender la cámara y poder hacer un rosco con la cámara del teléfono en cualquier lado»): el mismo GC de OBS
    // El GC de los juegos ocupa la franja de abajo y el lado derecho (QR): al ponerlo se sacan el GC, la información y el
    // flyer del canal, para que no se tapen (los logos se esconden solos en la pantalla, porque el GC del juego ya los trae)
    if (b.juego !== undefined) { g.juego = !!b.juego; if (g.juego) { g.gc.on = false; g.texto.on = false; g.flyer.on = false; } }
    // Fondo de Kennedy (Cote, 31 dic: «un fondo de Kennedy, el cual cada cierto rato se achicaba, se ponía la pantalla
    // vertical al costado y aparecía la información arriba»; «es algo que ya habíamos hecho, que estaba listo… para que en el
    // día no quede solamente el fondo… Pero eso es Kennedy… Y no pasa para los juegos»): la escena de Kennedy tal cual, solo
    // en Kennedy
    if (b.fondo !== undefined && local === 'kennedy') g.fondo = !!b.fondo;
    // Desde qué local (Cote, 31 dic: «poner desde qué local estamos»; «si yo pongo que es de Frida Kahlo, cambian los logos de
    // Frida Kahlo»): arriba a la izquierda, y el logo del local a la derecha
    if (b.desde !== undefined && PROGRAMA[b.desde]) g.desde = b.desde;
    // Poner cartelera (Cote, 31 dic: «que haya un botón de poner cartelera… toda la cartelera que tenemos en formato historia,
    // con la información llenada de esta manera»; «me empieza a pasar los flyers uno por uno de los días versión historia…
    // Y los GC van cambiando solos también con la información del flyer»): usa la capa del flyer y la del GC, así que al
    // ponerla se sacan el flyer, el GC y el GC del juego puestos a mano (y al revés)
    if (b.cartelera !== undefined) { g.cartelera = !!b.cartelera; if (g.cartelera) { g.gc.on = false; g.flyer.on = false; g.juego = false; } }
    if ((b.gc && b.gc.on) || (b.flyer && b.flyer.on) || b.juego) g.cartelera = false;
    if (g.gc.on && !g.gc.titulo) g.gc.on = false;
    if (g.texto.on && !g.texto.texto) g.texto.on = false;
    st().gc[local] = g; save(); aviso();
    res.json({ ok: true, gc: g });
  });
  // Elegir el video que suena (Cote, 31 dic: «¿Puedes poner el otro mix?»): se mueve el ancla de la señal única: ese
  // video parte ahora, desde el principio, en todas las pantallas, y la lista sigue desde ahí. «siguiente» pasa al que viene
  const enAire = (lista, ancla, ahora) => { // qué video y qué segundo va, según el ancla
    const total = lista.reduce((a, x) => a + (x.dur || 0), 0);
    if (!lista.length || lista.some((x) => !x.dur)) return null;
    let i = Math.max(0, lista.findIndex((x) => x.url === ancla.url));
    let e = (((ahora - ancla.at) / 1000) % total + total) % total;
    while (e >= lista[i].dur) { e -= lista[i].dur; i = (i + 1) % lista.length; }
    return { i, t: e };
  };
  app.post('/api/canal/video', requireAdmin, (req, res) => {
    const b = req.body || {}; const local = String(b.local || '');
    if (!PROGRAMA[local]) return fail(res, 400, 'Local desconocido');
    const d = describe(local); const lista = d.lista;
    let url = String(b.url || '');
    if (b.siguiente) {
      const a = enAire(lista, d.ancla, Date.now());
      if (!a) return fail(res, 400, 'Todavía no se conocen las duraciones de los videos');
      url = lista[(a.i + 1) % lista.length].url;
    } else if (!lista.some((x) => x.url === url)) return fail(res, 400, 'Ese video no está en la carpeta');
    const c = st(); c.ancla ||= {};
    c.ancla[local] = { at: Date.now(), url };
    save(); aviso();
    res.json({ ok: true, ancla: c.ancla[local] });
  });
  // Flyer: la imagen llega tal cual (la achica el teléfono) y se guarda en el disco de datos; quedan las 5 últimas por local
  const FLYERS = path.join(dir || '.', 'canal-flyers');
  const TIPOS_IMG = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  app.post('/api/canal/flyer', requireAdmin, require('express').raw({ type: Object.keys(TIPOS_IMG), limit: '8mb' }), (req, res) => {
    const local = String(req.query.local || '');
    const ext = TIPOS_IMG[String(req.headers['content-type'] || '').split(';')[0]];
    if (!PROGRAMA[local]) return fail(res, 400, 'Local desconocido');
    if (!ext || !Buffer.isBuffer(req.body) || req.body.length < 100) return fail(res, 400, 'Falta la imagen (JPG, PNG o WEBP)');
    fs.mkdirSync(FLYERS, { recursive: true });
    const nombre = `${local}-${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(FLYERS, nombre), req.body);
    const viejos = fs.readdirSync(FLYERS).filter((f) => f.startsWith(`${local}-`)).sort().reverse().slice(5);
    for (const f of viejos) { try { fs.unlinkSync(path.join(FLYERS, f)); } catch (e) { /* nada */ } }
    res.json({ ok: true, url: `/canal-flyer/${nombre}` });
  });
  app.get('/canal-flyer/:f', (req, res) => {
    const f = String(req.params.f);
    if (!/^[a-z]+-\d+\.(jpg|png|webp)$/.test(f) || !fs.existsSync(path.join(FLYERS, f))) return res.status(404).end();
    res.set('Cache-Control', 'public, max-age=86400');
    res.sendFile(path.join(FLYERS, f));
  });

  app.get('/canal', (req, res) => res.sendFile(path.join(__dirname, 'public', 'canal.html')));
  app.get('/canal-gc', (req, res) => res.sendFile(path.join(__dirname, 'public', 'canal-gc.html')));
  // Los flyers en formato historia del local (public/flyers/AAAA-MM/AAAA-MM-DD_<local>_<show>_historia.jpg), para «Poner
  // cartelera»: la señal los cruza con la cartelera del local (/api/light/cartelera). Para cambiar un flyer basta con
  // reemplazar el archivo con el mismo nombre
  const SLUG = { kennedy: 'mercado-kennedy', frida: 'frida-kahlo', tobalaba: 'tobalaba' };
  app.get('/api/canal/flyers', (req, res) => {
    const local = String(req.query.local || ''); if (!SLUG[local]) return fail(res, 400, 'Local desconocido');
    const base = path.join(__dirname, 'public', 'flyers'); const re = new RegExp(`^(\\d{4}-\\d{2}-\\d{2})_${SLUG[local]}_(.+)_historia\\.jpg$`);
    const out = [];
    let meses = []; try { meses = fs.readdirSync(base).filter((m) => /^\d{4}-\d{2}$/.test(m)); } catch { /* sin carpeta */ }
    for (const m of meses) {
      let fs2 = []; try { fs2 = fs.readdirSync(path.join(base, m)); } catch { /* nada */ }
      for (const f of fs2) { const x = re.exec(f); if (x) out.push({ fecha: x[1], show: x[2], url: `/flyers/${m}/${f}` }); }
    }
    out.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
    res.json({ flyers: out });
  });

  // El video: el aparato lo pide directo a Drive (redirección), que lo entrega por partes (streaming). No pasa por el
  // servidor de la Sala: un mix de 2,8 GB repetido todo el día por Render costaría mucho en tráfico
  app.get('/canal-video/:id', (req, res) => {
    const id = String(req.params.id);
    if (!/^[\w-]+$/.test(id) || !conocidos().has(id)) return res.status(404).end(); // solo videos de la carpeta
    res.set('Cache-Control', 'no-store');
    res.redirect(302, DESCARGA + encodeURIComponent(id));
  });

  app.get('/api/canal/:local', (req, res) => {
    const local = String(req.params.local);
    if (!PROGRAMA[local]) return fail(res, 404, 'Local desconocido');
    res.set('Cache-Control', 'no-store');
    const c = st();
    res.json({ ...describe(local), config: { global: c.global, locales: c.locales, drive: !!c.driveUrl }, fuentes: FUENTES,
      copia: { activa: !!process.env.CANAL_R2_CLAVE, at: copia.at, error: copia.error, ahora: copia.ahora, hechos: copia.hechos },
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
  app.post('/api/canal/actualizar', requireAdmin, async (req, res) => { await copiarTodo(); await sincronizar(); res.json({ ok: true, at: drive.at, error: drive.error, faltan: drive.faltan }); });
};
module.exports.SENALES = SENALES;
module.exports.FUENTES = FUENTES;
