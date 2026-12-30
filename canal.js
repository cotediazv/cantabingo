// Canal 24/7 de KRB (prueba; Cote por Duet, 30 dic: «una señal de televisión y de audio para todos los locales el cual se
// pueda intervenir tanto en lo macro como en lo local», «una especie como de árbol por rama»; un retraso de 10 a 20 s «da lo
// mismo. Mientras llegue continuo y en buena calidad»).
// Página: /canal?l=<local> (public/canal.html). Cada local ve el canal general (la rama «global») o, si se le interviene,
// lo suyo. Fuentes: «vivo» = la transmisión del local en Cloudflare Stream por HLS (lo que sale de OBS; HLS aguanta cortes
// porque guarda unos segundos), o «programacion» = el video del local que ya tienen las pantallas, en bucle y sincronizado
// por la hora, así que todos los aparatos de un local muestran lo mismo al mismo tiempo. Sin señal en vivo, vuelve solo
// a la programación.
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
const FUENTES = ['programacion', ...Object.keys(SENALES).map((s) => `vivo:${s}`)];

module.exports = function canal({ app, db, save, requireAdmin, fail, aviso = () => {} }) {
  const st = () => {
    db.canal ||= { global: 'programacion', locales: {} };
    for (const l of LOCALES) if (!db.canal.locales[l]) db.canal.locales[l] = 'global';
    return db.canal;
  };
  const fuenteDe = (local) => {
    const c = st();
    const propia = c.locales[local];
    const f = propia && propia !== 'global' ? propia : c.global;
    return { fuente: f, rama: propia && propia !== 'global' ? 'local' : 'global' };
  };
  const describe = (local) => {
    const { fuente, rama } = fuenteDe(local);
    const senal = fuente.startsWith('vivo:') ? fuente.slice(5) : '';
    return {
      local,
      rama,
      fuente: senal ? 'vivo' : 'programacion',
      senal,
      hls: senal ? `${CF}/${SENALES[senal]}/manifest/video.m3u8` : '',
      estado: senal ? `${CF}/${SENALES[senal]}/lifecycle` : '',
      video: `/vertical/${PROGRAMA[local]}.mp4`,
    };
  };

  app.get('/canal', (req, res) => res.sendFile(require('path').join(__dirname, 'public', 'canal.html')));

  app.get('/api/canal/:local', (req, res) => {
    const local = String(req.params.local);
    if (!PROGRAMA[local]) return fail(res, 404, 'Local desconocido');
    res.set('Cache-Control', 'no-store');
    res.json({ ...describe(local), config: st(), fuentes: FUENTES });
  });

  // Intervenir el canal: en lo macro (global) o en un local (moderador)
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
    save();
    aviso();
    res.json({ ok: true, config: c });
  });
};
module.exports.SENALES = SENALES;
module.exports.FUENTES = FUENTES;
