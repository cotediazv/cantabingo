// El conejo que habla en la pantalla (Cote por Code 0, 24 dic: «que este personaje aparezca de cuerpo completo al costado del
// animador para interactuar directamente»; «Quiero probarlo con la pantalla»). Prueba rápida: el celular (/conejo-prueba/)
// manda solo el MOVIMIENTO de la boca, unas 12 veces por segundo; la voz se oye en el celular. La pantalla (/conejo-pantalla/)
// lo recibe por su propio canal (no por /api/live, para no despertar a las demás pantallas con cada movimiento).
// Liviano: todo en memoria, nada en el JSON; un solo celular manda a la vez.
const crypto = require('crypto');
const LIBRE_MS = 3000; // si el celular que manda deja de avisar 3 s (sin soltar bien), otro puede tomar la pantalla
const CALLA_MS = 1200; // sin datos por 1,2 s, la pantalla da por terminado el habla
const MIN_MS = 50; // como máximo unos 20 datos por segundo
const CONEJOS = ['rojo', 'celeste', 'verde', 'amarillo', 'morado'];

module.exports = function conejo(app, opt = {}) {
  // Con clave (consejo, 24 dic): el repositorio es público y el público está en la sala con el celular en el sitio.
  // - Hacer hablar al conejo (boca, oferta de voz, soltar) pide la sesión del animador o del moderador (x-admin).
  // - La pantalla que suena lleva en su dirección un permiso firmado (?voz=<permiso>, de /api/conejo/enlace): sin él, una
  //   pestaña cualquiera no recibe la voz ni puede responder.
  const valido = opt.validToken || (() => true);
  // Permiso de la pantalla de la voz: firma aparte («conejo-voz:<vence>»), revisada solo aquí; no abre nada más del sitio
  const firma = opt.firma || (() => '');
  const firmar = (ms) => { const exp = Date.now() + ms; const f = firma(String(exp)); return f ? `${exp}.${f}` : ''; };
  const permisoVoz = (tok) => {
    const [exp, f] = String(tok || '').split('.');
    const bien = firma(String(exp));
    if (!bien || !f || !(Number(exp) > Date.now()) || f.length !== bien.length) return false;
    return crypto.timingSafeEqual(Buffer.from(f), Buffer.from(bien));
  };
  const conClave = (req, res) => {
    if (valido(req.get('x-admin'))) return true;
    res.status(401).json({ error: 'Entra con la clave del animador', clave: true });
    return false;
  };
  app.get('/api/conejo/enlace', (req, res) => {
    if (!conClave(req, res)) return;
    const v = firmar(365 * 24 * 3600e3); // el permiso de la pantalla de la voz dura un año (solo sirve para la voz)
    if (!v) return res.status(503).json({ error: 'El servidor no tiene claves configuradas' });
    res.json({ v });
  });
  let emisor = null; // { id, at }
  let ultimo = { h: 0, n: 0, a: 0.5, c: 'rojo' };
  let callaT = null;
  const pantallas = new Set();
  const enviar = (o) => { const s = `data: ${JSON.stringify(o)}\n\n`; for (const r of pantallas) r.write(s); };
  const num = (x, d) => { const n = Number(x); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : d; };

  app.post('/api/conejo/boca', (req, res) => {
    if (!conClave(req, res)) return;
    const b = req.body || {};
    const id = String(b.id || '').replace(/[^\w-]/g, '').slice(0, 40);
    if (!id) return res.status(400).json({ error: 'Falta el celular' });
    const ahora = Date.now();
    if (emisor && emisor.id !== id && ahora - emisor.at < LIBRE_MS) return res.status(409).json({ error: 'Otro celular está mandando a la pantalla', pantallas: pantallas.size });
    if (senal && senal.id !== id && vozViva(ahora)) return res.status(409).json({ error: 'Otro celular tiene la voz de la pantalla', pantallas: pantallas.size });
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

  // Servidores para conectar la voz (Cote por Code 0, 24 dic: «que por el sistema salga mi voz, independiente de dónde yo esté
  // y de con qué red esté conectado»): con CF_TURN_KEY_ID y CF_TURN_KEY_TOKEN (solo en Render, nunca en el repositorio) pide a
  // Cloudflare Realtime TURN credenciales de corta duración y las reusa la mitad de su vida; sin ellas, solo el STUN de Google.
  const STUN = [{ urls: 'stun:stun.l.google.com:19302' }];
  const TURN_TTL = 6 * 3600;
  let turn = null; // { at, ice }
  let turnPidiendo = null;
  const pedirTurn = async () => {
    const kid = process.env.CF_TURN_KEY_ID; const tok = process.env.CF_TURN_KEY_TOKEN;
    if (!kid || !tok) return null;
    if (turn && Date.now() - turn.at < TURN_TTL * 500) return turn.ice;
    if (!turnPidiendo) {
      const base = process.env.CF_TURN_API || 'https://rtc.live.cloudflare.com/v1/turn/keys';
      turnPidiendo = (async () => {
        try {
          const r = await fetch(`${base}/${encodeURIComponent(kid)}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: TURN_TTL }), signal: AbortSignal.timeout(6000) });
          if (!r.ok) throw new Error(`Cloudflare respondió ${r.status}`);
          const j = await r.json();
          const ice = [].concat(j.iceServers || []).filter((s) => s && s.urls);
          if (!ice.length) throw new Error('Cloudflare no dio servidores');
          turn = { at: Date.now(), ice };
          return ice;
        } catch (e) { console.log('Conejo: no se pudo pedir el TURN de Cloudflare:', e.message); return null; } finally { turnPidiendo = null; }
      })();
    }
    return turnPidiendo;
  };
  app.get('/api/conejo/ice', async (_req, res) => {
    const t = await pedirTurn();
    res.set('Cache-Control', 'no-store');
    res.json({ iceServers: t ? STUN.concat(t) : STUN, turn: !!t });
  });

  // ---------- Voz por la pantalla (Cote por Code 0, 24 dic: «No suena en la tele») ----------
  // WebRTC directo del celular a la pantalla; el servidor solo pasa el saludo (oferta y respuesta, con sus candidatos dentro,
  // sin trickle), en memoria y para un par a la vez. El audio no pasa por aquí.
  // Consejo (24 dic): la voz va a UNA pantalla, la marcada para sonar (la de /tv o ?voz=1); el celular que tiene la voz la
  // conserva mientras siga vivo (avisa cada 2,5 s) y otro entra solo cuando ese suelta o se cae; el celular se calla solo
  // cuando la pantalla avisa que de verdad está sonando.
  const VIVO_MS = 8000;
  let senal = null; // { id, n, at, vivoAt, respuesta, pantalla, sonando }
  let pideAt = 0; // la pantalla de la voz se cayó o llegó una nueva sin voz: el celular vuelve a ofrecer
  let nSenal = 0;
  const pantVoz = new Map(); // id de pantalla → res (solo las marcadas para sonar)
  const sdpOk = (s) => typeof s === 'string' && s.length > 20 && s.length < 20000 && /^v=0/.test(s);
  const limpio = (v) => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);
  const vozViva = (ahora) => senal && ahora - senal.vivoAt < VIVO_MS && (!senal.respuesta || pantVoz.has(senal.pantalla));
  app.post('/api/conejo/oferta', (req, res) => {
    if (!conClave(req, res)) return;
    const b = req.body || {};
    const id = limpio(b.id);
    if (!id || !sdpOk(b.sdp)) return res.status(400).json({ error: 'Oferta no válida' });
    const ahora = Date.now();
    if (emisor && emisor.id !== id && ahora - emisor.at < LIBRE_MS) return res.status(409).json({ error: 'Otro celular está mandando a la pantalla' });
    if (senal && senal.id !== id && vozViva(ahora)) return res.status(409).json({ error: 'Otro celular tiene la voz de la pantalla' });
    if (!pantVoz.size) return res.status(409).json({ error: 'No hay ninguna pantalla para la voz', sinPantalla: true });
    senal = { id, n: ++nSenal, at: ahora, vivoAt: ahora, respuesta: null, pantalla: '', sonando: false };
    const s = `data: ${JSON.stringify({ s: 'oferta', n: senal.n, sdp: b.sdp })}\n\n`;
    for (const r of pantVoz.values()) r.write(s);
    res.json({ n: senal.n, pantallas: pantVoz.size });
  });
  app.post('/api/conejo/respuesta', (req, res) => {
    const b = req.body || {};
    const p = limpio(b.p);
    if (!senal || Number(b.n) !== senal.n || !sdpOk(b.sdp) || !pantVoz.has(p) || !permisoVoz(b.v)) return res.status(404).json({ error: 'Esa oferta ya no está' });
    if (senal.respuesta) return res.status(409).json({ error: 'Otra pantalla ya respondió' });
    senal.respuesta = b.sdp; senal.pantalla = p;
    res.json({ ok: true });
  });
  // La pantalla avisa que la voz de verdad está sonando (o que dejó de sonar, p. ej. bloqueada sin un toque)
  app.post('/api/conejo/sonando', (req, res) => {
    const b = req.body || {};
    if (!senal || Number(b.n) !== senal.n || limpio(b.p) !== senal.pantalla || !permisoVoz(b.v)) return res.status(404).json({ error: 'Esa voz ya no está' });
    senal.sonando = !!b.sonando;
    res.json({ ok: true });
  });
  // El celular pregunta por la respuesta y, una vez conectado, avisa cada 2,5 s que sigue vivo
  app.get('/api/conejo/respuesta', (req, res) => {
    const id = limpio(req.query.id); const n = Number(req.query.n) || 0;
    const mia = !!(senal && senal.id === id && senal.n === n);
    if (mia) senal.vivoAt = Date.now();
    res.json({ sdp: mia ? senal.respuesta : null, vigente: mia, sonando: !!(mia && senal.sonando), pide: !!(mia && pideAt > senal.at), pantallas: pantVoz.size });
  });
  // El celular suelta la voz (apagó «Mandar a la pantalla»)
  app.post('/api/conejo/soltar', (req, res) => {
    if (!conClave(req, res)) return;
    const id = limpio((req.body || {}).id);
    if (senal && senal.id === id) senal = null;
    res.json({ ok: true });
  });

  // ---------- Ubicar al conejo desde el celular (Cote por Duet, 27 dic: «yo poder tomar el monito, agrandarlo, achicarlo,
  // tomarlo con el dedo y desplazarlo por la pantalla»; «al lado derecho, botón como de que se ponga de costado al costado
  // derecho, costado izquierdo, que mire para abajo, que mire para arriba, que mire para el centro»; «Una fuente en OBS.
  // Superpuesto a las otras»; «más que estar moviendo, lo quiero como ubicar. De repente en la toma»).
  // La pose va a todas las pantallas del conejo (la tele y la capa de OBS) por el mismo canal; en memoria, como lo demás.
  //   x: centro del conejo (0 = borde izquierdo, 1 = derecho) · y: los pies (0 = arriba, 1 = abajo) · a: alto del conejo
  //   (parte del alto de la pantalla) · m: hacia dónde mira · v: a la vista aunque no hable («Monito en pantalla»)
  const MIRAS = ['centro', 'izq', 'der', 'arriba', 'abajo'];
  let pose = null;
  app.post('/api/conejo/pose', (req, res) => {
    if (!conClave(req, res)) return;
    const b = req.body || {};
    const a = Number(b.a);
    pose = { x: num(b.x, 0.85), y: num(b.y, 1), a: Number.isFinite(a) ? Math.max(0.15, Math.min(1.2, a)) : 0.88, m: MIRAS.includes(b.m) ? b.m : 'centro', v: b.v ? 1 : 0 };
    enviar({ p: pose });
    res.json({ ok: true, pantallas: pantallas.size });
  });
  app.get('/api/conejo/pose', (_req, res) => { res.set('Cache-Control', 'no-store'); res.json({ pose }); });

  app.get('/api/conejo/vivo', (req, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ ...ultimo, h: 0, n: 0 })}\n\n`);
    if (pose) res.write(`data: ${JSON.stringify({ p: pose })}\n\n`);
    pantallas.add(res);
    const p = permisoVoz(req.query.voz) ? limpio(req.query.p) : ''; // solo la pantalla con permiso recibe la voz
    if (p) {
      pantVoz.set(p, res);
      if (senal && senal.respuesta && !pantVoz.has(senal.pantalla)) pideAt = Date.now(); // volvió la pantalla de la voz (recargada)
      else if (senal && senal.respuesta && senal.pantalla === p) pideAt = Date.now();
    }
    const latido = setInterval(() => res.write(': latido\n\n'), 20000);
    req.on('close', () => {
      clearInterval(latido); pantallas.delete(res);
      if (p && pantVoz.get(p) === res) {
        pantVoz.delete(p);
        if (senal && senal.pantalla === p) pideAt = Date.now(); // se cayó la pantalla que sonaba
      }
    });
  });
};
