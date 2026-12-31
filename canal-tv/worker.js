// Canal KRB TV (Cote por Duet, 30 dic): entrega los videos del espacio R2 «krb-tv» por partes (streaming, con «Range»)
// y recibe subidas por partes (para archivos grandes, como el mix de 2,6 GB). La clave de subida va como secreto
// del Worker (CLAVE), nunca en el repositorio.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'range', 'access-control-expose-headers': 'content-range, content-length, accept-ranges' };
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = decodeURIComponent(url.pathname.slice(1));
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (p.startsWith('subir/')) {
      if (!env.CLAVE || req.headers.get('x-clave') !== env.CLAVE) return new Response('no', { status: 401 });
      const key = url.searchParams.get('k');
      if (p === 'subir/iniciar') { const m = await env.BUCKET.createMultipartUpload(key, { httpMetadata: { contentType: url.searchParams.get('t') || 'video/mp4' } }); return Response.json({ id: m.uploadId }); }
      const m = env.BUCKET.resumeMultipartUpload(key, url.searchParams.get('id'));
      if (p === 'subir/parte') { const r = await m.uploadPart(Number(url.searchParams.get('n')), req.body); return Response.json(r); }
      if (p === 'subir/fin') { const o = await m.complete(await req.json()); return Response.json({ ok: true, size: o.size }); }
      if (p === 'subir/borrar') { await env.BUCKET.delete(key); return Response.json({ ok: true }); }
      return new Response('?', { status: 404 });
    }
    // Lista para el canal: { ok, carpetas: { general: [{ id, nombre, url }] } } en orden alfabético
    if (p === '' || p === 'lista') {
      const l = await env.BUCKET.list({ limit: 1000 });
      const vids = l.objects.filter((o) => /\.(mp4|m4v|mov|webm|mkv)$/i.test(o.key)).sort((a, b) => a.key.localeCompare(b.key, 'es', { numeric: true }));
      const base = `${url.origin}/`;
      return Response.json({ ok: true, carpetas: { general: vids.map((o) => ({ id: o.key, nombre: o.key, url: base + encodeURIComponent(o.key), bytes: o.size })) } }, { headers: { ...CORS, 'cache-control': 'no-store' } });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('no', { status: 405 });
    const range = req.headers.get('range');
    const obj = await env.BUCKET.get(p, range ? { range: req.headers } : {});
    if (!obj) return new Response('no está', { status: 404, headers: CORS });
    const h = new Headers(CORS);
    obj.writeHttpMetadata(h);
    h.set('etag', obj.httpEtag); h.set('accept-ranges', 'bytes'); h.set('cache-control', 'public, max-age=86400');
    if (range && obj.range) {
      const off = obj.range.offset || 0; const len = obj.range.length != null ? obj.range.length : obj.size - off;
      h.set('content-range', `bytes ${off}-${off + len - 1}/${obj.size}`); h.set('content-length', String(len));
      return new Response(req.method === 'HEAD' ? null : obj.body, { status: 206, headers: h });
    }
    h.set('content-length', String(obj.size));
    return new Response(req.method === 'HEAD' ? null : obj.body, { status: 200, headers: h });
  },
};
