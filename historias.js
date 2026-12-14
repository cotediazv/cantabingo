// Historias de los shows en las pantallas verticales (pedido de Cote por Code 0, 14 dic: «Me gusta sobre todo la de
// historia… de Kennedy, que se tienen que ver en la pantalla vertical»).
// Las historias (9:16) de cada mes las deja Code 2 en public/flyers/<AAAA-MM>/<fecha>_<local>_<show>_historia.jpg
// (2160×3840, pesadas). Para los decodificadores van copias livianas de 1080×1920 en
// public/historias/<AAAA-MM>/<fecha>_<local>_<show>.jpg (las hace scripts/historias-livianas.sh). Si la historia original
// cambió después de hacer la copia (o no hay copia), se entrega la original: así una historia nueva o corregida se ve
// igual, y la copia liviana se rehace después.
// GET /api/historias?local=<local>: las historias de hoy y los próximos días de ese local, de la más cercana a la más lejana.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUB = path.join(__dirname, 'public');
const SLUG = { 'mercado-kennedy': 'kennedy', 'frida-kahlo': 'frida', tobalaba: 'tobalaba' };
const NAME_RE = /^(\d{4}-\d{2}-\d{2})_([a-z-]+?)_(.+)_historia\.jpg$/;
const MAX = 8;

module.exports = ({ app, ahora }) => {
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
  const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora());
  const lista = (local) => {
    const today = hoy();
    const [y, m] = today.split('-').map(Number);
    const meses = [today.slice(0, 7), `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}`];
    const out = [];
    for (const mes of meses) {
      let files = [];
      try { files = fs.readdirSync(path.join(PUB, 'flyers', mes)); } catch (e) { continue; }
      const src = fuente(mes);
      for (const f of files.sort()) {
        const x = NAME_RE.exec(f);
        if (!x || SLUG[x[2]] !== local || x[1] < today) continue;
        const base = `${x[1]}_${x[2]}_${x[3]}`;
        const lite = path.join(PUB, 'historias', mes, `${base}.jpg`);
        const orig = path.join(PUB, 'flyers', mes, f);
        const ok = src[base] && fs.existsSync(lite) && src[base] === sha(orig);
        out.push({ url: ok ? `/historias/${mes}/${base}.jpg` : `/flyers/${mes}/${f}`, fecha: x[1], show: x[3], liviana: !!ok });
      }
    }
    return out.slice(0, MAX);
  };
  app.get('/api/historias', (req, res) => {
    const v = String(req.query.local || '').replace(/-v$/, '').replace(/-h$/, '');
    res.set('Cache-Control', 'no-store');
    res.json({ historias: Object.values(SLUG).includes(v) ? lista(v) : [] });
  });
  return { lista };
};
