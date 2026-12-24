// El conejo que habla en la pantalla (Cote por Code 0, 24 dic: «que este personaje aparezca de cuerpo completo al costado del
// animador para interactuar directamente»; «Quiero probarlo con la pantalla»). Prueba rápida: el celular (/conejo-prueba/)
// manda solo el MOVIMIENTO de la boca, unas 12 veces por segundo; la voz se oye en el celular. La pantalla (/conejo-pantalla/)
// lo recibe por su propio canal (no por /api/live, para no despertar a las demás pantallas con cada movimiento).
// Liviano: todo en memoria, nada en el JSON; un solo celular manda a la vez.
const LIBRE_MS = 3000; // si el celular que manda deja de avisar 3 s (sin soltar bien), otro puede tomar la pantalla
const CALLA_MS = 1200; // sin datos por 1,2 s, la pantalla da por terminado el habla
const MIN_MS = 50; // como máximo unos 20 datos por segundo
const CONEJOS = ['rojo', 'celeste', 'verde', 'amarillo', 'morado'];

module.exports = function conejo(app) {
  let emisor = null; // { id, at }
  let ultimo = { h: 0, n: 0, a: 0.5, c: 'rojo' };
  let callaT = null;
  const pantallas = new Set();
  const enviar = (o) => { const s = `data: ${JSON.stringify(o)}\n\n`; for (const r of pantallas) r.write(s); };
  const num = (x, d) => { const n = Number(x); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : d; };

  app.post('/api/conejo/boca', (req, res) => {
    const b = req.body || {};
    const id = String(b.id || '').replace(/[^\w-]/g, '').slice(0, 40);
    if (!id) return res.status(400).json({ error: 'Falta el celular' });
    const ahora = Date.now();
    if (emisor && emisor.id !== id && ahora - emisor.at < LIBRE_MS) return res.status(409).json({ error: 'Otro celular está mandando a la pantalla', pantallas: pantallas.size });
    const prev = emisor && emisor.id === id ? emisor.at : 0;
    emisor = { id, at: ahora };
    const o = { h: b.habla ? 1 : 0, n: b.habla ? num(b.nivel, 0) : 0, a: num(b.ancho, 0.5), c: CONEJOS.includes(b.conejo) ? b.conejo : 'rojo' };
    // demasiado seguido: se toma como recibido sin repartirlo (salvo el cambio entre hablar y callar)
    if (ahora - prev >= MIN_MS || o.h !== ultimo.h) { ultimo = o; enviar(o); }
    clearTimeout(callaT);
    if (o.h) callaT = setTimeout(() => { ultimo = { ...ultimo, h: 0, n: 0 }; enviar(ultimo); emisor = null; }, CALLA_MS);
    else emisor = null; // al soltar el botón, la pantalla queda libre para otro celular
    res.json({ ok: true, pantallas: pantallas.size });
  });

  app.get('/api/conejo/vivo', (req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ ...ultimo, h: 0, n: 0 })}\n\n`);
    pantallas.add(res);
    const latido = setInterval(() => res.write(': latido\n\n'), 20000);
    req.on('close', () => { clearInterval(latido); pantallas.delete(res); });
  });
};
