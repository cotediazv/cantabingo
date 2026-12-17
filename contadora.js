// Informe para la contadora (Cote por Duet, 17 dic: «súbelo… ¿Y cómo lo hago para meterle la contraseña?»).
// /contadora muestra una sola página HTML con el informe del año. El informe trae RUT y montos, por eso:
// - el archivo NO va en el repositorio (que es público): se sube desde /contadora/subir y queda en el disco de Render;
// - todo pide la clave CONTADORA_CLAVE (variable de Render, nunca en el repositorio); sin esa variable, la ruta no abre;
// - nada se indexa (noindex) ni se guarda en caché.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');

module.exports = ({ app, dir }) => {
  const carpeta = path.join(dir, 'contadora');
  const archivo = path.join(carpeta, 'informe.html');
  const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
  const fallos = new Map(); // ip -> { n, hasta }: tras 5 claves malas, 1 minuto de espera

  const cabeceras = (res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
  };
  const pagina = (titulo, cuerpo) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${titulo}</title><style>body{font:16px system-ui,sans-serif;background:#f6f3ee;color:#222;max-width:560px;margin:40px auto;padding:0 16px}h1{font-size:22px}button{font:inherit;padding:10px 18px;border:0;border-radius:8px;background:#7350c8;color:#fff}input{font:inherit}</style></head><body>${cuerpo}</body></html>`;

  const conClave = (req, res, next) => {
    cabeceras(res);
    const clave = process.env.CONTADORA_CLAVE || '';
    if (!clave) return res.status(503).send(pagina('Informe', '<h1>Informe</h1><p>Esta página todavía no tiene clave configurada.</p>'));
    const ip = req.ip || '';
    const f = fallos.get(ip);
    if (f && f.n >= 5 && f.hasta > Date.now()) return res.status(429).send(pagina('Informe', '<h1>Informe</h1><p>Demasiados intentos. Prueba en un minuto.</p>'));
    const m = /^Basic\s+(.+)$/i.exec(req.get('authorization') || '');
    const dada = m ? Buffer.from(m[1], 'base64').toString('utf8').replace(/^[^:]*:/, '') : null;
    if (dada !== null && crypto.timingSafeEqual(sha(dada), sha(clave))) { fallos.delete(ip); return next(); }
    if (dada !== null) { const g = f && f.hasta > Date.now() ? f : { n: 0 }; g.n += 1; g.hasta = Date.now() + 60000; fallos.set(ip, g); }
    res.set('WWW-Authenticate', 'Basic realm="Informe KRB Stage", charset="UTF-8"');
    return res.status(401).send(pagina('Informe', '<h1>Informe</h1><p>Esta página pide clave.</p>'));
  };

  app.get('/contadora', conClave, (_req, res) => {
    if (!fs.existsSync(archivo)) return res.status(404).send(pagina('Informe', '<h1>Informe</h1><p>Todavía no se ha subido el informe.</p><p><a href="/contadora/subir">Subir el informe</a></p>'));
    res.type('html').send(fs.readFileSync(archivo));
  });

  app.get('/contadora/subir', conClave, (_req, res) => {
    const hay = fs.existsSync(archivo);
    res.send(pagina('Subir informe', `<h1>Subir el informe</h1><p>${hay ? 'Ya hay un informe subido; el nuevo lo reemplaza.' : 'Todavía no hay informe.'}</p>
<p><input type="file" id="f"></p><p><button id="b">Subir</button></p><p id="m"></p>
<script>document.getElementById('b').onclick=function(){var f=document.getElementById('f').files[0],m=document.getElementById('m');if(!f){m.textContent='Elige el archivo HTML del informe.';return}
new Promise(function(ok,no){var r=new FileReader();r.onload=function(){ok(r.result)};r.onerror=no;r.readAsText(f)}).then(function(t){return fetch('/contadora/subir',{method:'POST',headers:{'content-type':'text/html'},body:t})}).then(function(r){return r.json()}).then(function(j){m.innerHTML=j.ok?'Listo. <a href="/contadora">Ver el informe</a>':(j.error||'No se pudo subir')}).catch(function(){m.textContent='No se pudo subir'})}</script>`));
  });

  app.post('/contadora/subir', conClave, express.text({ type: ['text/html', 'text/plain'], limit: '15mb' }), (req, res) => {
    const html = typeof req.body === 'string' ? req.body : '';
    if (!/<html|<!doctype/i.test(html)) return res.status(400).json({ ok: false, error: 'El archivo no parece una página HTML' });
    fs.mkdirSync(carpeta, { recursive: true });
    fs.writeFileSync(`${archivo}.tmp`, html);
    fs.renameSync(`${archivo}.tmp`, archivo);
    res.json({ ok: true, size: Buffer.byteLength(html) });
  });
};
