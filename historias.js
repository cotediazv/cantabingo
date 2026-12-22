// Historias de los shows en las pantallas verticales (pedido de Cote por Code 0, 14 dic: «Me gusta sobre todo la de
// historia… de Kennedy, que se tienen que ver en la pantalla vertical»).
// Las historias (9:16) de cada mes las deja Code 2 en public/flyers/<AAAA-MM>/<fecha>_<local>_<show>_historia.jpg
// (2160×3840, pesadas). Para los decodificadores van copias livianas de 1080×1920 en
// public/historias/<AAAA-MM>/<fecha>_<local>_<show>.jpg (las hace scripts/historias-livianas.sh). Si la historia original
// cambió después de hacer la copia (o no hay copia), se entrega la original: así una historia nueva o corregida se ve
// igual, y la copia liviana se rehace después.
// GET /api/historias?local=<local>: las historias de hoy y los próximos días de ese local, de la más cercana a la más lejana.
// Flyers de varias fechas (Code 0, 14 dic: Piano Man «Viernes 11 · 18», Tarde de juegos «Domingo 06 · 13 · 20 · 27»): el
// archivo lleva solo la primera fecha; las demás se leen del texto de la galería de Code 2 (public/flyers/<mes>/index.html,
// «Historia: Piano Man, Viernes 11 y 18 de diciembre») y la historia sale en cada una de sus fechas. Si ese show ya tiene
// su propio flyer para una de esas fechas, va el suyo.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUB0 = path.join(__dirname, 'public');
const SLUG = { 'mercado-kennedy': 'kennedy', 'frida-kahlo': 'frida', tobalaba: 'tobalaba' };
const NAME_RE = /^(\d{4}-\d{2}-\d{2})_([a-z-]+?)_(.+)_historia\.jpg$/;
const MAX = 8;

// Los días cerrados (sin actividades en la tabla de Cote, como los jueves de enero 2027 en Kennedy, o cerrados en
// Programación) no tienen historia, aunque alguien copie la carpeta entera (abogado, consejo ronda 8): `cerrado(local, n)`
module.exports = ({ app, ahora, cerrado = () => false, pub = PUB0 }) => {
  const PUB = pub; // otra carpeta solo en las pruebas
  const abierto = (local, d) => { const [y, m, dd] = d.split('-').map(Number); try { return !cerrado(local, { y, m, d: dd }); } catch (e) { return true; } };
  const hashes = new Map(); // archivo → { key: tamaño y fecha, sha }
  const sha = (file) => {
    try {
      const st = fs.statSync(file);
      const key = `${st.size}:${st.mtimeMs}`;
      const c = hashes.get(file);
      if (c && c.key === key) return c.sha;
      const h = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex');
      hashes.set(file, { key, sha: h });
      return h;
    } catch (e) { return ''; }
  };
  const fuentes = new Map(); // mes → { key, data } (fuente.json de las copias livianas)
  const fuente = (mes) => {
    const file = path.join(PUB, 'historias', mes, 'fuente.json');
    try {
      const key = String(fs.statSync(file).mtimeMs);
      const c = fuentes.get(mes);
      if (c && c.key === key) return c.data;
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      fuentes.set(mes, { key, data });
      return data;
    } catch (e) { return {}; }
  };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const galerias = new Map(); // mes → { key, data: archivo → [fechas] }
  const fechasDe = (mes) => {
    const file = path.join(PUB, 'flyers', mes, 'index.html');
    try {
      const key = String(fs.statSync(file).mtimeMs);
      const c = galerias.get(mes);
      if (c && c.key === key) return c.data;
      const html = fs.readFileSync(file, 'utf8'); const data = {};
      const [y0, m0] = mes.split('-').map(Number);
      const re = /href="([^"]+_historia\.jpg)"><img [^>]*?alt="Historia: [^"]*?, ([^",]*(?:, [^",]*)*)"/g;
      let a;
      while ((a = re.exec(html))) {
        const out = []; const g = /((?:\d{1,2}(?:, | y )?)+) de ([a-zé]+)/g; let b;
        while ((b = g.exec(a[2]))) {
          const mi = MESES.indexOf(b[2]); if (mi < 0) continue;
          const y = mi + 1 < m0 ? y0 + 1 : y0;
          for (const d of b[1].match(/\d{1,2}/g)) out.push(`${y}-${String(mi + 1).padStart(2, '0')}-${String(Number(d)).padStart(2, '0')}`);
        }
        if (out.length) data[a[1]] = out;
      }
      galerias.set(mes, { key, data });
      return data;
    } catch (e) { return {}; }
  };
  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora());
  const lista = (local) => {
    const today = hoy();
    const [y, m] = today.split('-').map(Number);
    const meses = [today.slice(0, 7), `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}`];
    const out = [];
    for (const mes of meses) {
      let files = [];
      try { files = fs.readdirSync(path.join(PUB, 'flyers', mes)); } catch (e) { continue; }
      const src = fuente(mes); const gal = fechasDe(mes);
      const propios = new Set(); for (const f of files) { const x = NAME_RE.exec(f); if (x) propios.add(`${x[1]}|${x[2]}|${x[3]}`); }
      for (const f of files.sort()) {
        const x = NAME_RE.exec(f);
        if (!x || SLUG[x[2]] !== local) continue;
        const fechas = [x[1], ...(gal[f] || []).filter((d) => d > x[1] && !propios.has(`${d}|${x[2]}|${x[3]}`))].filter((d) => d >= today && abierto(local, d));
        if (!fechas.length) continue;
        const base = `${x[1]}_${x[2]}_${x[3]}`;
        const lite = path.join(PUB, 'historias', mes, `${base}.jpg`);
        const orig = path.join(PUB, 'flyers', mes, f);
        const ok = src[base] && fs.existsSync(lite) && src[base] === sha(orig);
        // una vez en la lista, con su fecha más cercana (las pantallas pasan cada historia una vez por vuelta)
        out.push({ url: ok ? `/historias/${mes}/${base}.jpg` : `/flyers/${mes}/${f}`, fecha: fechas.sort()[0], show: x[3], liviana: !!ok });
      }
    }
    out.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
    return out.slice(0, MAX);
  };
  app.get('/api/historias', (req, res) => {
    const v = String(req.query.local || '').replace(/-v$/, '').replace(/-h$/, '');
    res.set('Cache-Control', 'no-store');
    res.json({ historias: Object.values(SLUG).includes(v) ? lista(v) : [] });
  });
  return { lista };
};
