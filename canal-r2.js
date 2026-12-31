// Copia automática de la carpeta de Drive del canal a R2 (Cote por Duet, 31 dic: «todo lo que se suba a una carpeta de
// Drive se copia a R2. Automático»). Cada cierto tiempo se compara la carpeta «KRB TV RADIO ONLINE» (enlace abierto) con lo
// que hay en el espacio R2 «krb-tv» (Worker canal-tv/worker.js): lo nuevo se prepara para streaming y se sube; lo que ya no
// está en la carpeta se saca de R2. Los originales de Drive no se tocan.
// «Preparar para streaming» = poner el índice del video (la caja «moov» de un MP4) al principio, sin recodificar: misma
// calidad. Se hace aquí, sin ffmpeg y sin disco: se lee el índice del final del archivo, se corrigen sus posiciones y el
// video se sube por partes, pidiendo a Drive cada trozo («Range») justo cuando se envía.
const PARTE = 50 * 1024 * 1024; // partes iguales (R2) y livianas para la memoria del servidor (el Worker gratis acepta hasta 100 MB)

const u32 = (b, o) => b.readUInt32BE(o);
// Recorre las cajas de un trozo: [{ tipo, ini, tam, cab }]
function cajas(b, desde = 0, hasta = b.length) {
  const out = [];
  let o = desde;
  while (o + 8 <= hasta) {
    let tam = u32(b, o); const tipo = b.toString('latin1', o + 4, o + 8); let cab = 8;
    if (tam === 1) { tam = Number(b.readBigUInt64BE(o + 8)); cab = 16; } else if (tam === 0) tam = hasta - o;
    if (tam < cab) break;
    out.push({ tipo, ini: o, tam, cab });
    o += tam;
  }
  return out;
}
// Suma «delta» a todas las posiciones de las tablas stco/co64 de una caja moov (en su lugar). false si no cabe en stco
function corregirMoov(moov, delta) {
  const CONT = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'udta']);
  let ok = true;
  const recorrer = (desde, hasta) => {
    for (const c of cajas(moov, desde, hasta)) {
      if (CONT.has(c.tipo)) recorrer(c.ini + c.cab, c.ini + c.tam);
      else if (c.tipo === 'stco') {
        const n = u32(moov, c.ini + 12);
        for (let i = 0; i < n; i++) { const p = c.ini + 16 + i * 4; const v = u32(moov, p) + delta; if (v > 0xffffffff) ok = false; else moov.writeUInt32BE(v, p); }
      } else if (c.tipo === 'co64') {
        const n = u32(moov, c.ini + 12);
        for (let i = 0; i < n; i++) { const p = c.ini + 16 + i * 8; moov.writeBigUInt64BE(moov.readBigUInt64BE(p) + BigInt(delta), p); }
      }
    }
  };
  const raiz = cajas(moov)[0];
  recorrer(raiz.ini + raiz.cab, raiz.ini + raiz.tam);
  return ok;
}

module.exports = function canalR2({ descarga, worker, clave, log = () => {} }) {
  const trozo = async (id, a, b) => { // bytes [a, b] del archivo de Drive
    const r = await fetch(descarga + encodeURIComponent(id), { headers: { range: `bytes=${a}-${b}` }, redirect: 'follow' });
    if (r.status !== 206 && r.status !== 200) throw new Error(`Drive respondió ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (r.status === 200) return buf.subarray(a, b + 1);
    return buf;
  };
  const tamano = async (id) => {
    const r = await fetch(descarga + encodeURIComponent(id), { headers: { range: 'bytes=0-0' }, redirect: 'follow' });
    const cr = r.headers.get('content-range') || '';
    try { await r.arrayBuffer(); } catch (e) { /* nada */ }
    const m = cr.match(/\/(\d+)$/);
    if (!m) throw new Error('Drive no dijo el tamaño del video');
    return Number(m[1]);
  };
  const w = (ruta, opts = {}) => fetch(`${worker}${ruta}`, { ...opts, headers: { 'x-clave': clave, ...(opts.headers || {}) } });

  // Arma el plan del archivo preparado: una lista de piezas [{ buf } | { de, a }] (de/a = bytes del original en Drive)
  async function plan(id) {
    const total = await tamano(id);
    const ini = await trozo(id, 0, Math.min(total, 64 * 1024) - 1);
    const primeras = cajas(ini);
    if (!primeras.length || primeras[0].tipo !== 'ftyp') throw new Error('no es un MP4');
    // ¿el índice ya está al principio?
    const iMoov = primeras.findIndex((c) => c.tipo === 'moov'); const iMdat = primeras.findIndex((c) => c.tipo === 'mdat');
    if (iMoov >= 0 && (iMdat < 0 || iMoov < iMdat)) return { total, piezas: [{ de: 0, a: total - 1 }], movido: false };
    // Buscar la caja moov recorriendo las cajas de primer nivel (pidiendo solo sus cabeceras)
    let o = 0; let moov = null;
    while (o < total) {
      const cab = o + 16 <= total ? await trozo(id, o, Math.min(o + 15, total - 1)) : null;
      if (!cab) break;
      let tam = u32(cab, 0); const tipo = cab.toString('latin1', 4, 8);
      if (tam === 1) tam = Number(cab.readBigUInt64BE(8)); else if (tam === 0) tam = total - o;
      if (tam < 8) throw new Error('MP4 dañado');
      if (tipo === 'moov') { moov = { ini: o, tam }; break; }
      o += tam;
    }
    if (!moov) throw new Error('el MP4 no tiene índice');
    if (moov.ini + moov.tam !== total) throw new Error('el índice no está al final; se deja como está');
    const buf = await trozo(id, moov.ini, moov.ini + moov.tam - 1);
    const ftypFin = primeras[0].ini + primeras[0].tam;
    if (!corregirMoov(buf, moov.tam)) return { total, piezas: [{ de: 0, a: total - 1 }], movido: false }; // >4 GB: tal cual
    // nuevo = ftyp + moov corregido + (lo que había entre ftyp y moov)
    return { total, piezas: [{ de: 0, a: ftypFin - 1 }, { buf }, { de: ftypFin, a: moov.ini - 1 }], movido: true };
  }

  // Bytes [x, y) del archivo nuevo según el plan
  async function bytes(id, piezas, x, y) {
    const out = [];
    let pos = 0;
    for (const p of piezas) {
      const len = p.buf ? p.buf.length : p.a - p.de + 1;
      const a = Math.max(x, pos); const b = Math.min(y, pos + len);
      if (a < b) out.push(p.buf ? p.buf.subarray(a - pos, b - pos) : await trozo(id, p.de + (a - pos), p.de + (b - pos) - 1));
      pos += len;
      if (pos >= y) break;
    }
    return Buffer.concat(out);
  }

  const TIPOS = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska' };
  async function copiar(id, nombre) {
    // Un MP4 se prepara para streaming; otro formato (mkv, webm…) se copia tal cual (el navegador del aparato verá si lo pasa)
    const ext = (String(nombre).match(/\.(\w+)$/) || [])[1] || '';
    const esMp4 = /^(mp4|m4v|mov)$/i.test(ext);
    const { total, piezas, movido } = esMp4 ? await plan(id) : { total: await tamano(id), piezas: null, movido: false };
    const todo = piezas || [{ de: 0, a: total - 1 }];
    const q = (o) => new URLSearchParams(o).toString();
    const r0 = await w(`/subir/iniciar?${q({ k: nombre, t: TIPOS[ext.toLowerCase()] || 'video/mp4' })}`, { method: 'POST' });
    if (!r0.ok) throw new Error(`R2 respondió ${r0.status}`);
    const { id: sube } = await r0.json();
    const partes = [];
    const n = Math.ceil(total / PARTE);
    for (let i = 0; i < n; i++) {
      const buf = await bytes(id, todo, i * PARTE, Math.min(total, (i + 1) * PARTE));
      let r;
      for (let t = 1; t <= 4; t++) {
        try {
          r = await w(`/subir/parte?${q({ k: nombre, id: sube, n: i + 1 })}`, { method: 'PUT', body: buf, headers: { 'content-length': String(buf.length) } });
          if (r.ok) break;
        } catch (e) { r = null; }
        await new Promise((s) => setTimeout(s, 2000 * t));
      }
      if (!r || !r.ok) throw new Error(`no se pudo subir la parte ${i + 1}`);
      partes.push(await r.json());
      log(`canal R2: ${nombre} parte ${i + 1}/${n}`);
    }
    const fin = await w(`/subir/fin?${q({ k: nombre, id: sube })}`, { method: 'POST', body: JSON.stringify(partes), headers: { 'content-type': 'application/json' } });
    if (!fin.ok) throw new Error(`R2 no cerró la subida (${fin.status})`);
    return { total, movido };
  }
  const borrar = (nombre) => w(`/subir/borrar?${new URLSearchParams({ k: nombre })}`, { method: 'POST' });
  return { copiar, borrar, plan, bytes, tamano };
};
module.exports.cajas = cajas;
module.exports.corregirMoov = corregirMoov;
module.exports.PARTE = PARTE;
