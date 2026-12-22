// Grand Prix: el sonido de la transmisión (frente D, 22 dic). El panel del animador y /cc ponen el volumen general y
// encienden o apagan el sonido de la tele y del GC de OBS; «Probar» hace sonar una campanita en las pantallas.
// Los sonidos mismos se sintetizan en el navegador (public/gp-sonido.js): aquí solo se guarda el ajuste.
//   GET  /api/gp-sonido            → { on, vol, prueba }
//   POST /api/gp-sonido (moderador) { on?, vol?, prueba? } → lo mismo, ya guardado; las pantallas se enteran al tiro
module.exports = function gpSonido({ app, db, save, requireAdmin, aviso = () => {} }) {
  const estado = () => {
    const s = db.gpSonido || {};
    const vol = Number.isFinite(Number(s.vol)) ? Math.max(0, Math.min(100, Math.round(Number(s.vol)))) : 80;
    return { on: s.on !== false, vol, prueba: Number(s.prueba) || 0 };
  };
  app.get('/api/gp-sonido', (_req, res) => res.json(estado()));
  app.post('/api/gp-sonido', requireAdmin, (req, res) => {
    const b = req.body || {}; const s = estado();
    if (b.on != null) s.on = !!b.on;
    if (b.vol != null) {
      const v = Number(b.vol);
      if (!Number.isFinite(v)) return res.status(400).json({ error: 'El volumen va de 0 a 100' });
      s.vol = Math.max(0, Math.min(100, Math.round(v)));
    }
    if (b.prueba) s.prueba = Date.now();
    db.gpSonido = s; save(); aviso();
    res.json(s);
  });
  return { estado };
};
