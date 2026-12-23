// Video ya girado para la pantalla de pie de Kennedy (Cote por Code 0, 23 dic: el Chrome del deco se cerraba a los pocos
// minutos): con semillas/girado/<pantalla>-<bytes>.mp4 del mismo video puesto, /api/vertical da su dirección y pv.html?girar=1
// lo muestra sin girar cada cuadro; si se sube otro video, la dirección desaparece y la pantalla vuelve a girarlo como antes.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { startServer } = require('../helpers');

test('video girado: se ofrece solo mientras siga puesto el mismo video', async () => {
  const semillas = fs.mkdtempSync(path.join(os.tmpdir(), 'krb-girado-'));
  const bytes = Buffer.alloc(4096, 7);
  fs.writeFileSync(path.join(semillas, 'vertical-kennedy-c1.mp4'), bytes);
  fs.mkdirSync(path.join(semillas, 'girado'));
  fs.writeFileSync(path.join(semillas, 'girado', `kennedy-${bytes.length}.mp4`), Buffer.alloc(100, 9));
  const srv = await startServer({ env: { SEMILLAS_DIR: semillas } });
  try {
    let v = await srv.ok('GET', '/api/vertical/kennedy');
    assert.equal(v.size, bytes.length);
    assert.equal(v.girado, `/vertical-girado/kennedy.mp4?v=${v.video}`);
    const r = await fetch(srv.url + v.girado);
    assert.equal(r.status, 200);
    assert.equal(Buffer.from(await r.arrayBuffer()).length, 100);
    // otra pantalla sin video girado: nada
    assert.equal((await srv.ok('GET', '/api/vertical/frida')).girado, '');
    assert.equal((await fetch(`${srv.url}/vertical-girado/frida.mp4`)).status, 404);
    // se sube otro video: deja de ofrecerse el girado
    const up = await fetch(`${srv.url}/api/vertical/kennedy/video`, { method: 'POST', headers: { 'x-admin': srv.adminToken(), 'content-type': 'video/mp4' }, body: Buffer.alloc(5000, 1) });
    assert.equal(up.status, 200);
    v = await srv.ok('GET', '/api/vertical/kennedy');
    assert.equal(v.girado, '');
    assert.equal((await fetch(`${srv.url}/vertical-girado/kennedy.mp4`)).status, 404);
  } finally { await srv.stop(); }
});

test('pv.html: usa el video girado solo con la pantalla girada, y avisa la salud del deco', () => {
  const t = fs.readFileSync(path.join(__dirname, '../../public/pv.html'), 'utf8');
  assert.match(t, /var pre = !!\(ver && vidGirado && \/\(\^\|\\s\)rot\(\\s\|\$\)\/\.test\(cv\.className\)\)/);
  assert.match(t, /vidGirado = st\.girado \|\| ''; vidPlace\(\);/);
  assert.match(t, /pvVida\(false\); setInterval/);
  assert.match(t, /cvw: vid\.videoWidth/);
  // las pantallas del mismo video van en el mismo punto, por la hora del servidor (Cote, 23 dic)
  assert.match(t, /var meta = \(now\(\) \/ 1000\) % d;/);
  assert.match(t, /setInterval\(sincro, 5000\)/);
});
