// Renderiza el GLB aprobado con fondo transparente, cámara ortográfica (sin perspectiva: medidas reales).
// uso: node render.js <glb> <vista lado|frente|arriba> <salida.png> <px por unidad>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [glb, vista, out, ppuArg] = process.argv.slice(2); const PPU = +(ppuArg || 4000);
const dir = path.resolve(process.env.GLB_DIR || "."); // la carpeta con el GLB, three.min.js y GLTFLoader.js (de public/vendor)
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 400, height: 400 } });
  p.on('console', (m) => console.log('[pg]', m.text())); p.on('pageerror', (e) => console.log('[err]', e.message));
  await p.route('http://x/**', (r) => { const f = path.join(dir, new URL(r.request().url()).pathname); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); });
  await p.route('http://x/', (r) => r.fulfill({ body: '<!doctype html><body style="margin:0"></body>', contentType: 'text/html' }));
  await p.goto('http://x/');
  await p.addScriptTag({ url: 'http://x/three.min.js' }); await p.addScriptTag({ url: 'http://x/GLTFLoader.js' });
  const res = await p.evaluate(async ({ glb, vista, PPU }) => {
    const T = window.THREE;
    const gl = await new Promise((ok, ko) => new T.GLTFLoader().load('http://x/' + glb, ok, null, ko));
    const sc = gl.scene; sc.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(sc); const mn = box.min, mx = box.max;
    let W, H, cam, x0, y0;
    if (vista === 'frente') { W = mx.x - mn.x; H = mx.y - mn.y; cam = new T.OrthographicCamera(mn.x, mx.x, mx.y, mn.y, 0.01, 100); cam.position.set(0, 0, mx.z + 10); cam.lookAt(0, 0, -100); }
    else { W = mx.z - mn.z; H = mx.y - mn.y; cam = new T.OrthographicCamera(mn.z, mx.z, mx.y, mn.y, 0.01, 100); cam.position.set(mn.x - 10, 0, 0); cam.up.set(0, 1, 0); cam.lookAt(100, 0, 0); }
    // ojo: cámara en -x mirando +x: la derecha de la pantalla es +z (la nariz). Sus planos left/right son en el espacio de la cámara.
    if (vista === 'arriba') { W = mx.z - mn.z; H = mx.x - mn.x; cam = new T.OrthographicCamera(mn.z, mx.z, mx.x, mn.x, 0.01, 100); cam.position.set(0, mx.y + 10, 0); cam.up.set(1, 0, 0); cam.lookAt(0, -100, 0); }
    else if (vista !== 'frente') { cam.left = mn.z; cam.right = mx.z; }
    cam.updateProjectionMatrix();
    const pw = Math.round(W * PPU), ph = Math.round(H * PPU);
    const r = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
    r.setPixelRatio(1); r.setSize(pw, ph); r.setClearColor(0x000000, 0); r.outputEncoding = T.sRGBEncoding;
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.physicallyCorrectLights = true;
    const s = new T.Scene(); s.add(sc);
    s.add(new T.HemisphereLight(0xffffff, 0x3a3440, 1.6));
    const d1 = new T.DirectionalLight(0xffffff, 2.6); d1.position.set(vista === 'frente' ? 0.6 : -1, vista === 'arriba' ? 2.2 : 1.4, vista === 'frente' ? 1.2 : 0.7); s.add(d1);
    const d2 = new T.DirectionalLight(0xfff2ea, 1.0); d2.position.set(vista === 'frente' ? -1 : -0.4, 0.3, vista === 'frente' ? 0.4 : -1); s.add(d2);
    const d3 = new T.DirectionalLight(0xffffff, 0.8); d3.position.set(0, 1, 0); s.add(d3);
    // reflejos: un entorno de estudio simple (sin él, la pintura metálica queda negra)
    const pm = new T.PMREMGenerator(r); const es = new T.Scene(); es.background = new T.Color(0x8a8a96);
    const lz = new T.Mesh(new T.PlaneGeometry(4, 1), new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })); lz.position.set(0, 3, 0); lz.rotation.x = Math.PI / 2; es.add(lz);
    s.environment = pm.fromScene(es, 0.04).texture;
    r.render(s, cam);
    return { url: r.domElement.toDataURL('image/png'), W, H, pw, ph, min: [mn.x, mn.y, mn.z], max: [mx.x, mx.y, mx.z] };
  }, { glb, vista, PPU });
  fs.writeFileSync(out, Buffer.from(res.url.split(',')[1], 'base64')); delete res.url; console.log(JSON.stringify(res)); await b.close();
})();
