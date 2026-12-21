// Revisión de tomas del video de números de KRB Stage (Cote por Duet, 19 dic: «publica la weá en KR Stage»; la página de
// claude.ai no reproducía los videos en su iPhone). La página es /tomas (public/tomas.html, los clips en public/tomas/);
// las marcas de Cote (Aprobar / No aprobar, desde el segundo, observación) quedan en los datos, en `db.tomas`, y el hilo
// que arma el video las lee en GET /api/tomas. Cuando una instrucción ya se aplicó, ese hilo marca `aplicado` (y una `nota`).
const IDS = [];
for (const g of ['panoramico', 'bandas', 'humor', 'lleno', 'escenarios']) for (let i = 1; i <= 6; i++) IDS.push(`${g}_${i}`);
const clean = (prev, b) => {
  const n = { estado: prev.estado || '', desde: prev.desde || 0, comentario: prev.comentario || '', aplicado: !!prev.aplicado, nota: prev.nota || '' };
  if (b.estado !== undefined) n.estado = b.estado === 'ok' || b.estado === 'no' ? b.estado : '';
  if (b.desde !== undefined) n.desde = Math.max(0, Math.min(4, Math.floor(Number(b.desde) || 0)));
  if (b.comentario !== undefined) n.comentario = String(b.comentario || '').slice(0, 1000);
  if (n.desde !== (prev.desde || 0) || n.comentario !== (prev.comentario || '')) { n.aplicado = false; n.nota = ''; } // otra instrucción: vuelve a quedar pendiente
  if (b.aplicado !== undefined) n.aplicado = !!b.aplicado;
  if (b.nota !== undefined) n.nota = String(b.nota || '').slice(0, 500);
  n.cuando = new Date().toISOString();
  return n;
};
module.exports = function tomas({ app, db, save, fail }) {
  // lo que Cote ya había marcado en la página de claude.ai antes de pasarla aquí (19 dic, 04:35)
  if (!db.tomas) db.tomas = { panoramico_1: { estado: 'no', desde: 0, comentario: '', aplicado: false, nota: '', cuando: '2026-12-19T07:35:55.331Z' } };
  app.get('/tomas', (_req, res) => res.sendFile(require('path').join(__dirname, 'public', 'tomas.html')));
  app.get('/api/tomas', (_req, res) => { res.set('Cache-Control', 'no-store'); res.json({ ids: IDS, marcas: db.tomas || {} }); });
  app.post('/api/tomas/:id', (req, res) => {
    const id = String(req.params.id || ''); if (!IDS.includes(id)) return fail(res, 404, 'Ese clip no está en la lista');
    const all = db.tomas || (db.tomas = {});
    all[id] = clean(all[id] || {}, req.body || {}); save();
    res.json({ ok: true, id, marca: all[id] });
  });
};
module.exports.IDS = IDS;
