// GC en video para los editores de los videos de resumen (pedido de Cote por Duet, 13 dic: «así como ahora la Media
// Manager tiene el link para poder descargar todos los flyers directamente desde la página, necesito lo mismo pero con GC
// con el estilo de cada local, con los logos, y un GC del color que tiene que ser… se despliega, se queda 4 o 5 segundos…
// Tienen que ser videos… Una pestaña para el Meni y otra pestaña para Vero»).
// Vero edita los viernes de Frida y Tobalaba; Meni, todo lo demás. Los shows salen de la cartelera (la GLOSA), escritos
// igual que en las pantallas. La página es public/gc-editores.html; el video lo arma el navegador del editor.
const NAMES = { kennedy: 'Mercado Kennedy', frida: 'Frida Kahlo', tobalaba: 'Tobalaba' };
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const editorOf = (venue, dow) => ((venue === 'frida' || venue === 'tobalaba') && dow === 5 ? 'vero' : 'meni');

// «NOCHE DE JUEGOS + DOBLE DE GEORGE MICHAEL (RAFA DAMIÁN)» → un GC por cada parte: { title, by }
const partsOf = (show) => String(show || '').split(/\s*\+\s*/).map((p) => {
  const m = p.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  return { title: (m ? m[1] : p).trim(), by: m ? m[2].trim() : '' };
}).filter((x) => x.title);

module.exports = function gcEditores({ app, showsDias, hoy = () => new Date() }) {
  const chile = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(hoy()).map((x) => [x.type, x.value]));
    return Number(p.year) * 10000 + Number(p.month) * 100 + Number(p.day);
  };
  app.get('/api/gc-editores', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const today = chile(); const list = [];
    for (const venue of Object.keys(NAMES)) {
      let days = [];
      try { days = await showsDias(venue); } catch (e) { days = []; }
      for (const x of days || []) {
        const key = x.y * 10000 + x.m * 100 + x.d;
        list.push({
          venue, local: NAMES[venue], editor: editorOf(venue, x.dow), key, futuro: key > today,
          fecha: `${DIAS[x.dow]} ${x.d} de ${MESES[x.m - 1]}`, show: x.show, partes: partsOf(x.show),
        });
      }
    }
    list.sort((a, b) => b.key - a.key || a.venue.localeCompare(b.venue));
    res.json({ hoy: today, list });
  });
  return { editorOf, partsOf };
};
