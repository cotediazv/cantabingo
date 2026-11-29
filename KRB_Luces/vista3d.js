/* =====================================================================
   LUCES KRB - Vista previa 3D realista (three.js, funciona sin internet)
   Usa la misma geometria y la misma punteria que el resto de la suite
   (definidas en ipad.html): deSalon, mesasSalon, colsSalon, posCabeza,
   direccion, choque, colorGrupo... asi el mapa, la 3D y el DMX coinciden.
   Si este archivo o WebGL fallan, la pagina sigue con la vista simple.
   ===================================================================== */
import * as THREE from './lib/three.module.min.js';

let renderer, scene, camera, construido = false;
const focos = [];            // un foco por equipo: { g, tipo, pos, spot, haz, lente, cuerpo }
let anilloMarca, animadorObj, artistaObj, roskoObj, techoObj, desafioObj;
const PANT = { tv:null, vert:[], h42:[] };
// Toma de frente del panel del DJ nuevo (Cote, 29 nov: «Quiero la vista que teníamos mejorada»): el escenario como en la
// transmisión de Kennedy. Solo cambia con ?v2=1 (window.V2_3D); la vista del panel de hoy y la del demo quedan iguales.
const TOMA = !!window.V2_3D;
const MAT_TOMA = {};                     // materiales de la toma que toman algo del color de las luces (columnas, cuerdas)
const TELEFONO = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
let texHalo = null;
// Lo que muestran los televisores de las columnas en la toma (dibujo de Code 2, 29 nov: la transmisión vista en el televisor)
const TV_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAACQCAMAAADQvUWjAAAAkFBMVEXv7ODr1adIuOcy5vA12+9edqcybqoybqkyaqkqZoxtUs1rVKFJTsSCPP19OfNmQPJ2OOxwN+JnOclpMtFUQ+xIQd9MO9JKOLM0N69gLbxQKaVCKZs+JIo4HnksLJQmJX4iH2koGmMkF1ccFDsQEysRDigQDR4ODRgODRYODRUIDRYNChgKCBEICA8ICA4CAgom5a5DAAAPH0lEQVR42u2cZ2PiuhKGffbuOUkMWRKawTYEU5xsKPn//+6OehvJMpi03fmAwEXW+2hGkrHkZCttw2zNreK2UFbqVhS9Xq8Ay0MpObDXy+kZvV5JcyEpybjXW1RrnlbVCnYsVmDwu3wCg+OKJTGeQj4ZSWeQzojp6RKzJ2Urblwck0pUJz4Azfrz9gCKUgBYSOEkLVcVE44BKEwAMxQATmDpI7CRBJLz9NtCc0h4ioFAAIBpABarIIBMpLOlEp5Z6Qyj0EigAYBfPgogz3MURFEqTyAACh4K4AgUBAB4eqLCV6snHwAQ3tNrHgGAIHAIWEGQnK3frHliPLEB0MQMhV4pAEiPoIKlcKsNoF8EgCwEwEXQ4AJJW/2FNEOwSnQgAkBesC8MQC4BlB4A5fJJxf4y4wC40gYADoIgARxAnP4YALl0FNUoUgAQCQXnUPLNNIVyku266xMAMxL8sQCaCFQ6gcTvAGH9hSMYBaAiQgEgIaASAkIHUFqtPgcwawGgiYAXQAv9iOAQANo68pAoOAgBQGskC6h6A4Bw/ZYAbASBIEiaAwCX3xqAcgUGoOAAxHiKthGF1e/PEKW28D4GIEzAA6CdfkNYppI84zsyDwCaasI1AEQ57TZbACCXQQDMIoMg8TiAGwC2/kYAc5Zmlmew1lMTbrQRYLzRpztCAPryZ382iyUQAoA6gFv/eY4AmDOhmRAOv+csnc+d0MhF75BrwwkqvKd5hDfYRdIEII5A0uAADoBcB5BpALhuLpwYT8mn5hGShOVAjCADkRWeEU/frPkwABOBSQABEOcAOQKASZS6LQDilw3AiCBqLJhVTOvCNcmdAJAEkjgHQPQbAHSl4suw1xvqmz0AMgOA5ADKcADC9ft8az8AIMIFkigHwPRzz1c+rwEY+gDMDQDAT+nGAWQsJVKzvgTQtwBkMQRMAFUIQJR+UtB5lru+PgwBmM9FY0BPzxoBsC39LJtS5f1p3wSQBT0AI6DHAAEQGATat3+GOcq4biF8yFL45NuNGLGaDBcAfOlzAEz4lEgXAKYMACjvtwZgxkAS7wB5GICs+BS+EEt7KUl6kAgweiOh/UrhczrNUgVACoean1LFxPq9tC9/RgJocoHE3wQGAyAIAISPRgJACp9GaEgAcnM6p/pSoow7vABAdUNOBoD0MgCGCyRnO4ABgPn6UNb8iAOAZEgxDB0Ac/6DHicADKmnZwJA2uc72Be2IdUATKeNALwuULUD4Og3ABCRrOJHFgAgwD+HzNeNMwUwoZN9gXCgAPpMvwKQQir8QUQCbxK6AxDXAvIRng4gFQBSKnwkUm5MKff6oVBPz3MBTEnsS0tTBiBlAHR34ADAYgggMZCc5QBz01i0M/1KuAVgpADMaUQw1xgxcKBAkbANNE9dAGmquoZpCIHPBcIAWugXzR2X6wdApEoEQ+Ua5GsIwBSkTsB4CACOyUQCSM8GUKEALAcoYgEooQEAtHcYmvpNQFOPTTiAdEL8YIICmLaMARtAFQvA1j80pZJfj2AifXw0qno0tNQ/chv5AEyETTUAExIPExICaV8eeUYMJOEIaNbP27GhUgMle3zUUp2BbeqA8ZicMB2P/fqpaP7BARBP6CsAzT5wHoBQAGhVywWhAFAE2t4B2JhgGI8nPvlEtPigAOhO4+jGnqARwKIRgKvf0uMB4CCw5FMEzCa4/IkFIxWRgRC4tWzmawUTvAnw9wFWACB6vABMBI56nQBXZSge+wBM2gN4MgC0agIa9WPCXQJI9bsEpHTDXAAIgdvb/3S79cZAKwAwPM2N9g/TwwA8KMMQeOQrAhAGE1y/gKADcAmcCwBpAmaZYY36CQFdvw0hrF8iCKhnuw0Ak7MAVF4AUr8VS30DACafqX1wDQsIsj1MYByyyaUADA/AI8BuSzQAiP6HoGHyMf2KwHgcDWByNQBmPv3Mbf+8+n8FCTw0AYgwjIAHwKxjAEPHAQzpmnkQPAQADM4BYBK4PgC//l+OIQTklu4InA1gfQYAY+xrCPqFmk1AO7xzAt0BKAIAPPp/ec1AYB7eVTPwjgDsAGjWrwio48WeQbcE3hNAC/2KgaX/ntj1ASy7bAM8AaBJvWe67u9xF/C1fWfo1wl8FABEv25SVKrZuDtDG4FOAPhCQHQBHv33pg1+XG7tXaDNvUB7AIYDNOgHAD8vNUJgEEPgvTwAcQCvfgLgfxfazx/jYMOAxMA1PQBtAXzyOwXghRAPAPtLrG0jiEWAX3/XAAZxMdAGwOZrARh0B2B9HgAkAn69J4BBTAxcEUBLB7gCgEFEK+gB8OQHsI4DgEZASP81AAzO9gD84aj3T9EQgMevDwDzgOqbAOjjADwTJDoCcP9lAKzsCRJfDsDAA2DaBkAVAiAIIABatoGfCYB3mpy/FWwB4P57AKi+A4DM0wt4Z4p+PQADFICcY4d7AD5XODhH6PMCGJwPwJotHpwm19gLfFYPwELAs2AiOFGyDYCP7AWs56MIgDvUASQAXz8QB+DhkwHIUAD4gpFNEpwt/1UGQpYDhAA4y+aCs8WXGIDhx98LDML6mwFUauGkf8mUD8CoXQx8LgDIytGQC7QD8FF/iFhzZEIAVrYDtAaQtb4fvv5fYo4DNAJYuwBwAsvP+KdojANYAG5v7wIvUOgQwK+P+Fvc0e8F4HmFhn/hIA4g+GTo/R+MWPMkIwA4L1HxDwWWEQ9HHxoIXBkAoh8DsAy9RcbvAsvg4/G4h4PdABgHHghMXQfAAGABsN2G3x+wjJkf0Ph4vCsAkfobAGCv0vK6wPLu8gkSHQHwPBSduvo9ANAAMAAgw0EPANwFPFOErgjAWi7C9QcBVPjr9Hzv0WoCEEPgagBs+boDeAGsQwA20QDaTBO7FgBHvu4APgCO/m0SfJWYAyDL5m0nCl4O4KcLAFtdp+v3AHD1Wy9Ts4PACyAwV9gF8MM38+cnnQEVN0doFFYv9YcArO3XSToANtbrJCMANM6WHqSXzxLrj+ni2pDp+ulCDwuAR3/4hYqLJy8AZL2Eh4A+JzLFrN9gtK9vApBpAAocwBoJgAsAtF8x8mCvHZMrqTEb6hZd/1x/AMBm4wGAEcAA5O6ayTgCyNo5V3+e4wwiq1/oxwDg+l0AOoEVBiAPLJrxI0DWDg5HlnZ3YaIiMB3G6M+Y/GLpA+Dob3ivcBAAvmzyMVL+SPP/wNpkPRAa5WezBgCufh0A8mppF4BRQt/CQY2Cd+moHv95+PUEIf3moka+0HO5tO7ibm6fVrh+DMCmCUCOrZ0cPUbYKEa/i4BDaJIv9CMA7nQAWx8Al4ACcKMDQKNg1Eb/KKgfIcAsIN7ULwDciP9EAQBW/xqAHZg1IFxzADd81eTNf7cztHxeBOYbIkL6g2u0jRW7YotluXzjI3meQQDIYt8QAHr975hYHcCOmzUiBAA3kM8dt1sBIFelL0ooOLqMFlSyY8lm690Bhv6y5P/CYy8qAGX0IV2e6fL5xiJH9VMAerEJAKl/J8VKAPCj3hOrdzudAAFA8qHus4ZO8W5WaKWDoi/YcWXuNIijOewld9/VIp/br0vR9ZOj6BUrQGAHgti9Xi/KIpPyxcZqURRUvqkfCBDhqtgKAGitpdYdB0DkHw7H4/FwgM1bzQUAAOSz2dbPz8/1FjJbSkclZYNSwKl1vdsQBFYdlxWcV5OdaxPB0Oj8F9WG0Qf0gMB6XQcQprtJLnCNjDp/ITZCkQBBrsln+p+elkaxAQEDAFrhPKV1RwHsdmTTidrxsNcJ0DO39Ss543h4hrwWspJIMQAc3QOlN0XO88V6x6+0r4HPHNcPmWxrenV63NoiABB34hJkL6luc+OWnGJVf7l4gjZPL/aKtYFUv5JKqzvRtzkE4MTN9vUo9z3D9QqhnxRD7gGRGoFhvtjUMlfIcs0JmKN/qH8jEzjOIFCuN3s9lw0QIPqNrDer0ta/ALm1UeyN1K+kUua7ZKdKwDfvd7IZWBH92r7DfrtmJYSq22ncYI/uA3OiX7/Sbl3MncF/TtxEP+zICBSq/s3yAseiMDeeYOPC1k980yjcK+nfbP2MX7IzDqVba0VAq3++D9y5oJWz21t7oJaHIv4NYQQqwePc+JSVkwlkX/IesVyYMiCXbbUw0dL6YgSU/EVlnXg6voKzk1i3pIIPJDYU6s9ySOScwoCTwlmOc9rvIAjo0HCeV9u9DXVTOvpzWwzLnhMoFhZF6mZr0/EYXKgTXT/Ev6OUEHDr+nQ4JLYOPQhc/fJyTuFOR64Rwrzc1M6VCB7r3g/LhGTP1mtZAcA5bt0iMWhSPnWAI6LJdQCyPTm4G0/CBbYuMuYCxAHcPcLNoWYdqkcSIdbwb4EUVKlxHYC6rFthAprUv7b9j7k14gBgCbLtJHoCDBk4M5SwQq5BWzqqDin6yWgFWD8CVezJnqpx4oPuR8q731Jo4qE+9JLYifsacXYAgGwj/rKlo6Y9djngjdWOquRyXSPgVAzIRh4r6F4B2J/ijHmN1I9FANG0x9R4AZAbo7YA9puSaiw3+wAArZfHAXB/ruIB1OuFkg/D044AbPGggRIuggByL4DcuPXtEMCmUvoBwL47AKcuAdjj/O4BVB0CIIYBOPoBQPvlbd0JAHUbUfiaecaX7m0JQDzMIaM3vNwtANAbpZ15k6CPvPBrHPa8IqoN0t6Slso0tLUGvvyhBF6RHgDGQ48dVm7oQFv0Agd6x7x/RftIMqbatRw/sdsWy7BM1EAcD0DcYeudZjXadMHN3yHaA05HbjgdMho5Brjhe8VOZYdDKBM8l5OnSIYdPZpO0QDONi82vvf06Sw5/eH2F8AfD+B4gf31gMMnsQvqKKlbmPFEAay+wHaWXZDV3m+vjeySS6bu3L2Rf94/tb002YUAyAV+v7O9dGodAHh5+RJVfU0An6Ed/P2BAJ7r7Udbva1/fxSA50P9T/Lx1nurLwIQD/v1zgaw/QT6k38vBfAaa2/fFUDkqGN7+p4AXt8i7fRNPeAu3v77lgAu6QX+AvizAbz8rnv/frytT89XHQdovb8zEvz99gnsTP3R44C3u/e9GWr9p8Dzy8s1xwF67+8CqDu355f3sshxwCngAa/1P51b7+35nQG06P2/J4ALeoE/HsDv517ntjm8fB0ALy/dd2rHly8F4BP9xfcxAL6y/R8jioQVliMiNAAAAABJRU5ErkJggg==';
function texTv(){ const t = new THREE.TextureLoader().load(TV_PNG); t.colorSpace = THREE.SRGBColorSpace; return t; }
function halo(x, y, z, w, h, color, op){   // resplandor alrededor de algo que brilla (plano aditivo, sin luz real)
  if (!texHalo) texHalo = textura(128, 128, (c, W, H) => { const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texHalo, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.position.set(x, y, z); scene.add(m); return m;
}   // pantallas del escenario (para mostrar las de la Sala en el demo)

/* ---------- utilidades ---------- */
function azar(semilla){ let s = semilla >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function textura(w, h, dibujar, rep){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h, azar(w * 7 + h));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (rep) t.repeat.set(rep[0], rep[1]);
  return t;
}
function grano(ctx, w, h, fuerza, r){
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4){ const n = (r() - 0.5) * fuerza; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
}
const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);

/* ---------- texturas (dibujadas, no se descargan) ---------- */
function texMadera(base, oscura){
  return textura(256, 256, (c, w, h, r) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    const tablas = 6;
    for (let i = 0; i < tablas; i++){
      const y = i * h / tablas, tono = (r() - 0.5) * 30;
      c.fillStyle = `rgba(${tono > 0 ? 255 : 0},${tono > 0 ? 220 : 0},${tono > 0 ? 160 : 0},${Math.abs(tono) / 255})`;
      c.fillRect(0, y, w, h / tablas);
      for (let k = 0; k < 14; k++){                                  // vetas
        c.strokeStyle = `rgba(0,0,0,${0.08 + r() * 0.12})`; c.lineWidth = 1;
        c.beginPath(); const yy = y + r() * h / tablas; c.moveTo(0, yy);
        for (let x = 0; x <= w; x += 16) c.lineTo(x, yy + Math.sin(x / 30 + k) * 2);
        c.stroke();
      }
      c.fillStyle = oscura; c.fillRect(0, y, w, 2);                   // junta entre tablas
    }
    grano(c, w, h, 18, r);
  });
}
const texPiedra = () => textura(256, 256, (c, w, h, r) => {
  c.fillStyle = '#3b3e44'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64){
    const t = 50 + r() * 22; c.fillStyle = `rgb(${t},${t + 2},${t + 6})`; c.fillRect(x + 2, y + 2, 60, 28);
  }
  grano(c, w, h, 34, r);
}, [1, 3]);
const texListones = () => textura(128, 128, (c, w, h, r) => {
  c.fillStyle = '#1f3f6c'; c.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16){ c.fillStyle = '#3468ad'; c.fillRect(x + 2, 0, 11, h); c.fillStyle = '#4a7cc0'; c.fillRect(x + 2, 0, 2, h); }
  grano(c, w, h, 10, r);
}, [2, 6]);
const texParedFondo = () => textura(1024, 512, (c, w, h, r) => {
  c.fillStyle = '#17191e'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#2f6f78'; c.lineWidth = 5;                          // dibujo de X turquesa
  [-0.33, 0, 0.33].forEach(cx => {
    const X = (cx + 0.5) * w;
    [[-160, 330, 160, 0], [160, 330, -160, 0], [-160, 410, 160, 80], [160, 410, -160, 80]].forEach(([x0, y0, x1, y1]) => {
      c.beginPath(); c.moveTo(X + x0, y0 + 60); c.lineTo(X + x1, y1 + 60); c.stroke();
    });
  });
  c.lineWidth = 3; [0.32, 0.335, 0.665, 0.68].forEach(f => { c.beginPath(); c.moveTo(f * w, 40); c.lineTo(f * w, h); c.stroke(); });
  grano(c, w, h, 12, r);
});
const texAzulejos = () => textura(256, 256, (c, w, h, r) => {
  c.fillStyle = '#5b6168'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32){
    const t = 88 + r() * 14; c.fillStyle = `rgb(${t},${t + 6},${t + 12})`; c.fillRect(x + 1, y + 1, 30, 30);
    c.strokeStyle = 'rgba(30,35,45,.55)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + 16, y + 16, 7 + r() * 4, 0, Math.PI * 1.4); c.stroke(); // dibujo de mariscos
  }
}, [4, 2]);
const texPiso = () => textura(512, 512, (c, w, h, r) => {
  c.fillStyle = '#2a2b30'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 2;
  for (let i = 0; i <= w; i += 128){ c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
  grano(c, w, h, 16, r);
}, [12, 40]);
function texLetrero(lineas, color){
  const t = textura(256, 160, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.font = 'bold 62px system-ui, sans-serif'; c.textAlign = 'center';
    c.shadowColor = color; c.shadowBlur = 22; c.fillStyle = '#e8feff';
    lineas.forEach((l, i) => c.fillText(l, w / 2, 66 + i * 64));
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/* ---------- lo que muestran las pantallas: imagenes de muestra de la Sala de juegos ----------
   Solo es decoracion de la vista previa (dibujada aqui); no se conecta ni toca el sistema de Code 1. */
function pantalla(w, h, dibujar){
  const t = textura(w, h, dibujar); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function qrMuestra(c, x, y, tam, r){                         // dibujo con aspecto de QR (no es un codigo real)
  const n = 21, m = tam / n;
  c.fillStyle = '#fff'; c.fillRect(x - m, y - m, tam + 2 * m, tam + 2 * m); c.fillStyle = '#111';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (r() < 0.48) c.fillRect(x + i * m, y + j * m, m, m);
  [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([a, b]) => {
    c.fillStyle = '#111'; c.fillRect(x + a * m, y + b * m, 7 * m, 7 * m); c.fillStyle = '#fff'; c.fillRect(x + (a + 1) * m, y + (b + 1) * m, 5 * m, 5 * m);
    c.fillStyle = '#111'; c.fillRect(x + (a + 2) * m, y + (b + 2) * m, 3 * m, 3 * m);
  });
}
const texBingo = () => pantalla(1024, 560, (c, w, h, r) => {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#13204a'); g.addColorStop(1, '#3a0f4a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f5c542'; c.font = 'bold 44px system-ui'; c.fillText('SALA DE JUEGOS · KRB', 40, 70);
  c.fillStyle = '#fff'; c.font = 'bold 120px system-ui'; c.fillText('BINGO', 40, 200);
  for (let i = 0; i < 75; i++){                               // tablero de numeros, algunos ya cantados
    const x = 46 + (i % 15) * 42, y = 250 + Math.floor(i / 15) * 52, sale = r() < 0.3;
    c.fillStyle = sale ? '#f5c542' : 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(x, y, 18, 0, Math.PI * 2); c.fill();
    c.fillStyle = sale ? '#1a1030' : 'rgba(255,255,255,.6)'; c.font = 'bold 16px system-ui'; c.textAlign = 'center'; c.fillText(i + 1, x, y + 6); c.textAlign = 'left';
  }
  qrMuestra(c, 740, 170, 230, r);
  c.fillStyle = '#fff'; c.font = 'bold 22px system-ui'; c.textAlign = 'center';
  c.fillText('Escanea el código QR', 855, 450); c.fillText('con tu celular', 855, 480); c.textAlign = 'left';
});
const texRosko = () => pantalla(256, 512, (c, w, h) => {
  c.fillStyle = '#0d1a3a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff'; c.font = 'bold 34px system-ui'; c.textAlign = 'center'; c.fillText('EL ROSKO', w / 2, 60);
  const letras = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ';
  [...letras].forEach((l, i) => {
    const a = i / letras.length * Math.PI * 2 - Math.PI / 2, x = w / 2 + Math.cos(a) * 95, y = 250 + Math.sin(a) * 95;
    c.fillStyle = i < 9 ? '#3ecf8e' : (i === 9 ? '#ff5c5c' : '#2b55ff'); c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 14px system-ui'; c.fillText(l, x, y + 5);
  });
  c.font = 'bold 22px system-ui'; c.fillStyle = '#f5c542'; c.fillText('¡Juega en la sala!', w / 2, 420);
  c.font = '16px system-ui'; c.fillStyle = '#cfd8e8'; c.fillText('Escanea el código QR', w / 2, 455); c.fillText('con tu celular', w / 2, 477);
});
const texKaraoke = () => pantalla(512, 288, (c, w, h) => {
  c.fillStyle = '#1b1238'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f5c542'; c.font = 'bold 30px system-ui'; c.textAlign = 'center'; c.fillText('KARAOKE', w / 2, 60);
  c.fillStyle = '#fff'; c.font = 'bold 26px system-ui'; c.fillText('Ahora canta', w / 2, 125);
  c.font = 'bold 36px system-ui'; c.fillStyle = '#7fdcff'; c.fillText('¡Pide tu canción!', w / 2, 180);
  c.font = '20px system-ui'; c.fillStyle = '#cfd8e8'; c.fillText('Desde el celular', w / 2, 230);
});

/* ---------- haz de luz con humo (cono aditivo) ---------- */
const geoHaz = new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0); // punta en 0, base en y = -1
function materialHaz(){
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uI: { value: 0 } },
    vertexShader: `varying float vT; varying vec3 vN; varying vec3 vV;
      void main(){ vT = -position.y; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uI; varying float vT; varying vec3 vN; varying vec3 vV;
      void main(){ float borde = pow(abs(dot(normalize(vN), normalize(-vV))), 1.6);
        float caida = pow(1.0 - vT, 1.4) * 0.8 + 0.2 * (1.0 - vT);
        float a = uI * borde * caida; gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

/* ---------- construccion de la escena (una vez, cuando ya esta la configuracion) ---------- */
function construir(){
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0e12);
  scene.fog = new THREE.FogExp2(0x0c0e12, 0.0045);
  // luz de ambiente del local (tenue, calida) para que se vea el lugar aunque las luces de show esten apagadas
  scene.add(new THREE.HemisphereLight(0x6a7590, 0x2a2016, TOMA ? 0.9 : 1.7));   // en la toma el local es más oscuro (como en la transmisión)
  const amb = new THREE.DirectionalLight(0xffd9a8, 0.6); amb.position.set(-10, 20, 25); scene.add(amb);
  const amb2 = new THREE.DirectionalLight(0xb8c4ff, 0.25); amb2.position.set(15, 12, -10); scene.add(amb2);
  const gs = giroSalon(), L = SALON.largo;

  const mat = {
    piso: new THREE.MeshStandardMaterial({ map: texPiso(), roughness: 0.85 }),
    pasillo: new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.9 }),
    fondo: new THREE.MeshStandardMaterial({ map: texParedFondo(), roughness: 0.9 }),
    madera: new THREE.MeshStandardMaterial({ map: texMadera('#7a5530', '#3a2412'), roughness: 0.7 }),
    tarima: new THREE.MeshStandardMaterial({ map: texMadera('#3a2a1c', '#140c06'), roughness: 0.6 }),
    mesa: new THREE.MeshStandardMaterial({ map: texMadera('#8a6640', '#4a3018'), roughness: 0.55 }),
    piedra: new THREE.MeshStandardMaterial({ map: texPiedra(), roughness: 0.95 }),
    listones: new THREE.MeshStandardMaterial({ map: texListones(), roughness: 0.6 }),
    azul: new THREE.MeshStandardMaterial({ color: 0x3a6fb5, roughness: 0.4, metalness: 0.4 }),
    azulejos: new THREE.MeshStandardMaterial({ map: texAzulejos(), roughness: 0.35 }),
    muro: new THREE.MeshStandardMaterial({ color: 0x3e4048, roughness: 0.9 }),
    negro: new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.5 }),
    gris: new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.6, metalness: 0.3 }),
    amarillo: new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.55 }),
    patas: new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.4, metalness: 0.6 }),
    sillon: new THREE.MeshStandardMaterial({ color: 0x5b3a32, roughness: 0.95 }),
    macetero: new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: 0.9 }),
    planta: new THREE.MeshStandardMaterial({ color: 0x2f5d34, roughness: 0.8 }),
    cuerda: new THREE.LineBasicMaterial({ color: 0xb8a27a }),
    lampara: new THREE.MeshStandardMaterial({ map: texMadera('#b08a52', '#6a4a22'), roughness: 0.7, emissive: 0x5a3a10, emissiveIntensity: 0.35,
      transparent: true, opacity: 0.4, depthWrite: false }),            // lamparas colgantes algo transparentes (Cote)
    piel: new THREE.MeshStandardMaterial({ color: 0xc68e6a, roughness: 0.7 }),
    ropa: new THREE.MeshStandardMaterial({ color: 0x8a1c1c, roughness: 0.8 }),
    ropaPublico: new THREE.MeshStandardMaterial({ color: 0x4a5060, roughness: 0.85 }),
    vela: new THREE.MeshBasicMaterial({ color: 0xffb25a })
  };
  const sombra = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const caja = (w, h, d, m, x, y, z, ry) => { const o = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); o.position.set(x, y, z); if (ry) o.rotation.y = ry; scene.add(o); return o; };
  const enSalon = (o, u, v, y) => { const p = deSalon(u, v, y); o.position.set(p[0], p[1], p[2]); o.rotation.y = gs; return o; };

  // --- piso del salon y pasillo del mall (alineados al salon) ---
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(SALON.cocinas + 0.6 - SALON.pasillo + 6, L + 12), mat.piso);
  piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true;
  const gp = new THREE.Group(); gp.add(piso); enSalon(gp, (SALON.cocinas + 0.6 + SALON.pasillo - 6) / 2, (L - 12) / 2 + 3, 0); scene.add(gp);
  // techo oscuro (7 m): ahi se ve la luz que pintan las cabezas y las mini hacia arriba (Standby del DJ, Cote 25 nov).
  // Se oculta cuando la camara esta por encima (vista del salon desde arriba).
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(SALON.cocinas + 0.6 - SALON.pasillo + 6, L + 12), new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.95 }));
  techo.rotation.x = Math.PI / 2;
  const gt = new THREE.Group(); gt.add(techo); enSalon(gt, (SALON.cocinas + 0.6 + SALON.pasillo - 6) / 2, (L - 12) / 2 + 3, 7); scene.add(gt); techoObj = gt;

  // --- escenario ---
  const forma = new THREE.Shape(TARIMA.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geoT = new THREE.ExtrudeGeometry(forma, { depth: 0.45, bevelEnabled: false }); geoT.rotateX(-Math.PI / 2);
  scene.add(sombra(new THREE.Mesh(geoT, TOMA ? [mat.negro, mat.negro] : [mat.tarima, mat.madera])));
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.6), mat.fondo); fondo.position.set(0, 2.3, -4); fondo.receiveShadow = true; if (!TOMA) scene.add(fondo);
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.25), new THREE.MeshBasicMaterial({ map: texBingo(), color: 0xc8c8c8 }));   // muestra: Bingo
  tv.position.set(0, 1.97, -3.93); if (!TOMA) scene.add(tv); PANT.tv = tv;
  // bateria electronica armada, delante de la pantalla (Cote, 24 nov)
  {
    const bat = new THREE.Group(), cromo = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.3 });
    const pad = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 }), platillo = new THREE.MeshStandardMaterial({ color: 0x26282d, metalness: 0.6, roughness: 0.4 });
    const tubo = (a, b) => { const d = v3(b).sub(v3(a)), m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, d.length(), 8), cromo);
      m.position.copy(v3(a).add(d.clone().multiplyScalar(0.5))); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); bat.add(m); };
    tubo([-0.7, 0, 0], [-0.7, 1.0, 0]); tubo([0.7, 0, 0], [0.7, 1.0, 0]); tubo([-0.7, 0.85, 0], [0.7, 0.85, 0]);   // rack
    const tambor = (x, y, z, r, inc) => { const t = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.07, 24), pad)); t.position.set(x, y, z); t.rotation.x = inc; bat.add(t); };
    tambor(-0.3, 0.92, 0.18, 0.16, 0.35); tambor(0.3, 0.92, 0.18, 0.16, 0.35);   // toms
    tambor(-0.45, 0.62, 0.45, 0.17, 0.2);                                       // caja
    tambor(0.55, 0.55, 0.4, 0.2, 0.25);                                         // tom de piso
    const bombo = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.22), pad)); bombo.position.set(0, 0.19, 0.1); bat.add(bombo);
    [[-0.75, 1.25, 0.05, 0.22], [0.8, 1.3, 0.0, 0.24], [-0.85, 0.95, 0.45, 0.17]].forEach(([x, y, z, r]) => {  // platillos y hi-hat
      const p = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.015, 28), platillo)); p.position.set(x, y, z); p.rotation.x = 0.15; bat.add(p); tubo([x, 0, z], [x, y, z]);
    });
    const modulo = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.05), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x1a3a6a, emissiveIntensity: 0.8 })); modulo.position.set(0.72, 1.0, 0.08); bat.add(modulo);
    const banqueta = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 20), pad)); banqueta.position.set(0, 0.5, 0.75); bat.add(banqueta); tubo([0, 0, 0.75], [0, 0.46, 0.75]);
    bat.position.set(0, 0.45, -3.25); scene.add(bat);
    // alfombra bajo la bateria: unos 1,5 m de profundidad
    const alf = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.5), new THREE.MeshStandardMaterial({ map: textura(128, 96, (c, w, h, r) => {
      c.fillStyle = '#3c3a3e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#55525a'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); grano(c, w, h, 22, r);
    }), roughness: 1 }));
    alf.rotation.x = -Math.PI / 2; alf.position.set(0, 0.452, -2.95); alf.receiveShadow = true; scene.add(alf);
  }
  caja(0.9, 1.3, 0.6, mat.gris, ESC_X - 0.55, 1.1, -2.05);                                    // case: al borde, detras de la columna azul derecha
  caja(0.7, 0.75, 0.5, mat.negro, -2.25, 0.82, -3.15);                               // parlante
  // columnas azules del escenario con su pantalla vertical (y la TV en la derecha)
  // columnas azules del escenario: SIEMPRE visibles (Cote). Las casi invisibles son solo los pilares del salon.
  (TOMA ? [-4.35, 4.35] : [-COL_X, COL_X]).forEach(x => {
    if (TOMA){
      const tex = textura(128, 256, (c, w, h) => { c.fillStyle = '#163558'; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 6; i++){ const g = c.createLinearGradient(i * 21 + 2, 0, i * 21 + 19, 0); g.addColorStop(0, '#2e6fb4'); g.addColorStop(0.5, '#4f93d6'); g.addColorStop(1, '#25609e'); c.fillStyle = g; c.fillRect(i * 21 + 2, 0, 17, h); }
        c.fillStyle = '#123a66'; [40, 140, 230].forEach(y => c.fillRect(0, y, w, 8)); }, [1, 2]);
      MAT_TOMA.col = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0x000000 });
      const izq = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0x3a78b8, emissiveMap: tex, emissiveIntensity: 0.16 });
      MAT_TOMA.col.color.setScalar(0.28); caja(1.35, 5.0, 0.45, x < 0 ? izq : MAT_TOMA.col, x, 2.5, 0.05); } else caja(1.0, 4.3, 1.2, mat.listones, x, 2.15, 0);
    const pant = new THREE.Mesh(TOMA ? new THREE.PlaneGeometry(0.92, 1.68) : new THREE.PlaneGeometry(0.7, 1.4), new THREE.MeshBasicMaterial({ map: TOMA ? pantalla(256, 512, (c, w, h) => {
      c.fillStyle = '#0d1424'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9d6f0'; c.font = 'bold 30px sans-serif'; c.fillText('KENNEDY', 18, 70);
      c.fillStyle = '#f4bf5a'; c.fillRect(18, 130, 190, 40); c.fillRect(18, 300, 160, 40); c.fillStyle = '#c9d6f0'; c.font = 'bold 22px sans-serif';
      ['Esta noche', 'Previa 20:00', 'Show 21:00'].forEach((t, i) => c.fillText(t, 18, 220 + i * 26)); c.fillRect(18, 360, 180, 8); c.fillRect(18, 380, 150, 8);
    }) : texRosko(), color: 0xc8c8c8 }));   // muestra: El Rosko (en la toma, la cartelera)
    pant.position.set(x, TOMA ? 3.05 : 3.0, TOMA ? 0.32 : 0.61); scene.add(pant); PANT.vert.push(pant);
    if (TOMA) caja(0.98, 1.74, 0.04, mat.negro, x, 3.05, 0.29);
    // debajo, en las DOS columnas: pantalla de 42" (unos 93 x 52 cm), del ancho del pilar
    const tw = TOMA ? 1.25 : 0.93, th = TOMA ? 0.74 : 0.52, ty = TOMA ? 1.6 : 1.95, tx = x, tz = TOMA ? 0.36 : 0.652;
    const marco = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.04, th + 0.04, 0.05), mat.negro); marco.position.set(tx, ty, tz - 0.027); scene.add(marco);
    const t2 = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), new THREE.MeshBasicMaterial({ map: TOMA ? texTv() : texKaraoke(), color: 0xc8c8c8, toneMapped: !TOMA }));  // muestra: Karaoke
    t2.position.set(tx, ty, tz); scene.add(t2); PANT.h42.push(t2);
  });
  // marco azul, red de cuerdas y lamparas hexagonales
  const barra = (a, b) => { if (TOMA) return; const d = v3(b).sub(v3(a)), m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, d.length(), 10), mat.azul);
    m.position.copy(v3(a).add(d.clone().multiplyScalar(0.5))); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); scene.add(m); };
  barra([-COL_X, 4.5, 0.3], [COL_X, 4.5, 0.3]); barra([-COL_X, 4.5, 0.3], [-COL_X, 4.5, -3.6]); barra([COL_X, 4.5, 0.3], [COL_X, 4.5, -3.6]); barra([-COL_X, 4.5, -2.6], [COL_X, 4.5, -2.6]);
  const pts = [];
  for (let x = -(COL_X - 0.4); x <= COL_X - 0.4; x += 0.42){
    const largo = 1.0 + 0.5 * Math.abs(Math.sin(x * 1.7));
    pts.push(x, 4.5, 0.3, x + 0.15, 4.5 - largo, -0.6);
    pts.push(x, 4.5, 0.3, x, 4.35, -2.6);
  }
  for (let z = 0; z >= -2.4; z -= 0.6) pts.push(-COL_X, 4.42, z, COL_X, 4.42, z);
  const gc = new THREE.BufferGeometry(); gc.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); if (!TOMA) scene.add(new THREE.LineSegments(gc, mat.cuerda));
  if (!TOMA) [[-1.5, 3.6], [0, 3.45], [1.5, 3.6]].forEach(([x, y]) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 6), mat.lampara); h.rotation.x = Math.PI / 2; h.position.set(x, y, -1.1); scene.add(h); });
  if (!TOMA) [[-2.5, 5], [1.5, 6.5], [-1, 9.5], [3, 11], [-3.5, 13], [1, 15.5]].forEach(([u, v]) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.35, 6), mat.lampara); enSalon(h, u, v, 4.3); scene.add(h); });

  // --- costados: cocinas (azulejos al principio, ventanas) y locales del mall ---
  const uc = SALON.cocinas + 0.6;
  const muro = new THREE.Mesh(new THREE.PlaneGeometry(L, 3.4), mat.muro); const gm = new THREE.Group(); muro.rotation.y = -Math.PI / 2; muro.receiveShadow = true; gm.add(muro); enSalon(gm, uc, L / 2, 1.7); scene.add(gm);
  const az = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.9), mat.azulejos); const ga = new THREE.Group(); az.rotation.y = -Math.PI / 2; ga.add(az); enSalon(ga, uc - 0.02, 4.5, 1.75); scene.add(ga);
  const neon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.06), new THREE.MeshBasicMaterial({ color: 0x6fa8ff })); enSalon(neon, uc - 0.08, 4.5, 2.3); scene.add(neon);
  for (let v = 9; v < L - 1; v += 4.5){ const w = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.2), new THREE.MeshStandardMaterial({ color: 0x2a251c, emissive: 0x6e5a36, emissiveIntensity: 0.45 })); const g = new THREE.Group(); w.rotation.y = -Math.PI / 2; g.add(w); enSalon(g, uc - 0.02, v + 1.8, 1.7); scene.add(g); }
  ['#6d685e', '#7a5f38', '#64666a', '#5c6470', '#73653f'].forEach(() => {});
  for (let i = 0, v = 1; v < L - 4; v += 5.5, i++){
    const col = [0x6d685e, 0x7a5f38, 0x64666a, 0x5c6470, 0x73653f][i % 5];
    const l = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: col, emissiveIntensity: 0.55 }));
    const g = new THREE.Group(); l.rotation.y = Math.PI / 2; g.add(l); enSalon(g, SALON.pasillo - 4, v + 2.1, 1.5); scene.add(g);
  }
  const acceso = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.6), new THREE.MeshStandardMaterial({ color: 0x14181e })); acceso.position.set(-7.3, 1.3, -1.2); scene.add(acceso);

  // --- pilares de piedra (alineados al salon), letrero EAT FISH ---
  // pilares del salon casi invisibles (Cote: para ver bien donde esta parada la persona y seguirla)
  const piedraTransp = mat.piedra.clone(); piedraTransp.transparent = true; piedraTransp.opacity = 0.08; piedraTransp.depthWrite = false;
  const bordePilar = new THREE.LineBasicMaterial({ color: 0x8a8f98, transparent: true, opacity: 0.35 });
  colsSalon().forEach(([u, v], n) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.5, 1.2), piedraTransp); enSalon(p, u, v, 2.75); scene.add(p);
    const borde = new THREE.LineSegments(new THREE.EdgesGeometry(p.geometry), bordePilar); enSalon(borde, u, v, 2.75); scene.add(borde);   // solo el contorno
    if (n === 0){
      const l = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62), new THREE.MeshBasicMaterial({ map: texLetrero(['EAT', 'FISH'], '#7ff6ff'), transparent: true }));
      const g = new THREE.Group(); l.rotation.y = Math.PI / 2; l.position.x = 0.62; g.add(l); enSalon(g, u, v, 3.2); scene.add(g);
    }
  });

  // --- mobiliario con instancias (rapido aunque sean cientos) ---
  const inst = (geo, m, lista) => {
    const im = new THREE.InstancedMesh(geo, m, Math.max(1, lista.length)); im.count = lista.length;
    const o = new THREE.Object3D();
    lista.forEach(([u, v, y], i) => { const p = deSalon(u, v, y); o.position.set(p[0], p[1], p[2]); o.rotation.set(0, gs, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = true; im.receiveShadow = true; if (!TOMA) scene.add(im); return im;
  };
  const { mesas, sillones } = mesasSalon();
  inst(new THREE.BoxGeometry(0.8, 0.05, 0.8), mat.mesa, mesas.map(m => [m.u, m.v, 0.745]));
  inst(new THREE.BoxGeometry(0.08, 0.72, 0.08), mat.patas, mesas.map(m => [m.u, m.v, 0.36]));
  const asientos = [], respaldos = [];
  mesas.forEach(m => m.sillas.forEach(s => { asientos.push([m.u + s * 0.62, m.v, 0.445]); respaldos.push([m.u + s * 0.82, m.v, 0.68]); }));
  inst(new THREE.BoxGeometry(0.4, 0.05, 0.4), mat.amarillo, asientos);
  inst(new THREE.BoxGeometry(0.04, 0.45, 0.4), mat.amarillo, respaldos);
  inst(new THREE.BoxGeometry(0.06, 0.42, 0.06), mat.amarillo, asientos.map(([u, v]) => [u, v, 0.21]));
  inst(new THREE.BoxGeometry(0.6, 0.42, 2.2), mat.sillon, sillones.map(v => [FILAS.sillon - 0.7, v, 0.21]));
  inst(new THREE.BoxGeometry(0.14, 0.55, 2.2), mat.sillon, sillones.map(v => [FILAS.sillon - 0.95, v, 0.69]));
  const velas = inst(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8), mat.vela, mesas.map(m => [m.u, m.v, 0.81])); velas.castShadow = false;
  const macetas = [], plantas = [];
  tramosMaceteros().forEach(([a, b]) => { for (let v = a + 0.3; v <= b; v += 0.6){ macetas.push([U_MACETEROS, v, 0.3]); plantas.push([U_MACETEROS, v, 0.78]); } });
  inst(new THREE.BoxGeometry(0.56, 0.6, 0.6), mat.macetero, macetas);
  inst(new THREE.DodecahedronGeometry(0.33, 0), mat.planta, plantas);

  // --- personas: artista en el escenario y publico sentado (para ver como los ilumina la luz) ---
  const art = new THREE.Group();
  const cuerpo = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.85, 6, 12), mat.ropa)); cuerpo.position.y = 0.45 + 0.62; art.add(cuerpo);
  const cab = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat.piel)); cab.position.y = 0.45 + 1.33; art.add(cab);
  if (TOMA){ art.clear();
    const W = 1.2, H = 2.6, pl = (map, op, bl) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: op,
      color: bl ? 0xffffff : 0x0d0d12, blending: bl ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !bl, toneMapped: false })); m.position.y = H / 2; art.add(m); return m; };
    PERSONA.cuerpo = pl(texSilueta(240, 520, caminoPersona, 0), 1, false);
    PERSONA.bordes = [pl(texSilueta(240, 520, caminoPersona, -1), 0, true), pl(texSilueta(240, 520, caminoPersona, 1), 0, true)];
    PERSONA.bordes.forEach(b => b.position.z = 0.01);
    PERSONA.luz = [0, -1, 1].map(l => { const m = pl(texLuzPersona(240, 520, l), 0, true); m.position.z = 0.005; return m; });   // frente, desde la izquierda, desde la derecha
    art.position.set(-0.3, 0.05, 1.6); }
  else art.position.set(0.3, 0, -1.6);
  scene.add(art); artistaObj = art;
  const rnd = azar(42), sentados = [];
  mesas.filter(m => m.v < 28).forEach(m => m.sillas.forEach(s => { if (rnd() < 0.45) sentados.push([m.u + s * 0.6, m.v]); }));
  inst.personas = true; inst(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10), mat.ropaPublico, sentados.map(([u, v]) => [u, v, 0.85]));
  inst(new THREE.SphereGeometry(0.11, 12, 10), mat.piel, sentados.map(([u, v]) => [u, v, 1.3]));


  // --- Toma de frente (panel del DJ nuevo): fondo con paños y relieve, cuerdas, pantalla LED, costados del local ---
  if (TOMA){
    const carbon = new THREE.MeshStandardMaterial({ color: 0x24232a, roughness: 0.95 });
    PARED.u = { uLuz: { value: new THREE.Color(0, 0, 0) }, uLuzD: { value: new THREE.Color(0, 0, 0) } };
    const luzPorPosicion = (m, k) => { m.onBeforeCompile = sh => { sh.uniforms.uLuz = PARED.u.uLuz; sh.uniforms.uLuzD = PARED.u.uLuzD;   // la luz del fondo: más fuerte detrás de la pantalla, cae parejo a los dos lados
      sh.vertexShader = 'varying vec3 vMundo;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform vec3 uLuz;\nuniform vec3 uLuzD;\nvarying vec3 vMundo;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat dxL = (vMundo.x + 0.2) / 2.6, dyL = (vMundo.y - 3.4) / 2.0;\ntotalEmissiveRadiance += mix(uLuz, uLuzD, smoothstep(-2.6, 2.2, vMundo.x)) * ' + k.toFixed(2) + ' * (0.04 + 0.96 * exp(-(dxL * dxL + dyL * dyL)));'); }; m.customProgramCacheKey = () => 'luzPared' + k; return m; };
    const liston = PARED.liston = luzPorPosicion(new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: 0.85 }), 1.2);   // el listón: lo mismo que la pared en ese punto, un poco más claro
    // El fondo son DOS paredes que se juntan en una esquina, cada una a 45° del frente del escenario; el quiebre queda justo
    // detrás del DJ (Cote, 29 nov: «hay un punto de convergencia… en 45 grados que está justo detrás del DJ… ahí se produce un quiebre»)
    const paño = (x0, z0, x1, z1, alto, lado) => { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ang = -Math.atan2(dz, dx);
      const mt = lado ? luzPorPosicion(new THREE.MeshStandardMaterial({ color: 0x24232a, roughness: 0.95 }), 1) : carbon;
      if (lado) PARED.mats.push(mt);
      const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(L, alto, 0.12), mt)); m.position.set((x0 + x1) / 2, alto / 2, (z0 + z1) / 2); m.rotation.y = ang; scene.add(m);
      return { x0, z0, dx, dz, L, ang }; };
    if (Array.isArray(fondoV().fondo_esquina)) ESQ = fondoV().fondo_esquina.slice(0, 2);
    PARED.mats = []; const P = [paño(-4.4, zPared(-4.4), ESQ[0], ESQ[1], 5.6, -1), paño(ESQ[0], ESQ[1], 4.3, zPared(4.3), 5.6, 1)];
    { const s0 = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 5.0), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }));   // sombra en la esquina
      s0.position.set(ESQ[0], 2.5, ESQ[1] + 0.12); scene.add(s0); }
    { const tn = textura(256, 128, (c, w, h, r) => { for (let i = 0; i < 70; i++){ const x = r() * w, y = h * (0.25 + r() * 0.7), rr = 18 + r() * 40, g = c.createRadialGradient(x, y, 0, x, y, rr);
        g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } });
      PARED.niebla = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.0), new THREE.MeshBasicMaterial({ map: tn, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      PARED.niebla.position.set(0.1, 3.6, -1.9); scene.add(PARED.niebla); }
    // la luz de la pared, pegada a cada una de las dos paredes (el mismo material en las dos)
    const sobre = (m, p, t) => { const q = m.clone(); q.material = m.material; const cx = p.x0 + p.dx * t, cz = p.z0 + p.dz * t; q.position.set(cx + Math.sin(p.ang) * 0.15, m.position.y, cz + Math.cos(p.ang) * 0.15); q.rotation.y = p.ang; scene.add(q); return q; };
    const b0 = halo(0, 2.6, 0, 7.5, 5.6, 0xffffff, 0), n0 = halo(0, 3.4, 0, 6.0, 4.2, 0xffffff, 0); scene.remove(b0); scene.remove(n0);
    b0.material.map = null; b0.material.needsUpdate = true;
    PARED.base = b0; PARED.nube = n0; PARED.base2 = b0; PARED.nube2 = n0; PARED.tramos = [];
    [].forEach(([x, y, k]) => {   // la esquina (1,7) queda más oscura
      const m = new THREE.Mesh(n0.geometry, n0.material.clone()); m.scale.set(0.62, 0.9, 1); m.position.set(x, y, zPared(x) + 0.35); m.userData.k = k; scene.add(m); PARED.tramos.push(m); });
    // equis grandes de listones, separadas 8 cm del muro (la luz rasante marca sus sombras)
    P.forEach(p => { const n = Math.max(1, Math.round(p.L / 2.0)), w = p.L / n;
      for (let i = 0; i < n; i++){ const t = (i + 0.5) / n, cx = p.x0 + p.dx * t, cz = p.z0 + p.dz * t, nx = Math.sin(p.ang) * 0.09, nz = Math.cos(p.ang) * 0.09;
        [1, -1].forEach(sg => { const L2 = Math.hypot(w * 0.92, 3.5), m = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.13, L2, 0.06), liston));
          m.position.set(cx + nx, 2.55, cz + nz); m.rotation.order = 'YXZ'; m.rotation.y = p.ang; m.rotation.z = sg * Math.atan2(w * 0.92, 3.5); scene.add(m); });
        const b = sombra(new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.12, 0.06), liston)); b.position.set(cx + nx, 0.75, cz + nz); b.rotation.y = p.ang; scene.add(b);
        const a = b.clone(); a.position.y = 4.35; scene.add(a); } });
    // techo negro y cuerdas gruesas color crudo en fila pareja, con nudo en la punta
    const techo = new THREE.Mesh(new THREE.PlaneGeometry(13, 6), carbon); techo.rotation.x = Math.PI / 2; techo.position.set(0, 5.6, -1.3); scene.add(techo);
    const crudo = MAT_TOMA.cuerda = new THREE.MeshLambertMaterial({ color: 0xcdb895, emissive: 0x2a2418 }), r2 = azar(7), cu = [];
    for (let x = -5.7; x <= 5.5; x += 0.2){ cu.push([x + (r2() - 0.5) * 0.06, 1.4 + r2() * 0.45, -2.6 + r2() * 3.4]); }
    const gCu = new THREE.CylinderGeometry(0.026, 0.026, 1, 6), gNu = new THREE.SphereGeometry(0.034, 8, 6);
    const ic = new THREE.InstancedMesh(gCu, crudo, cu.length), inn = new THREE.InstancedMesh(gNu, crudo, cu.length), o = new THREE.Object3D();
    cu.forEach(([x, L, z], i) => { o.position.set(x, 5.6 - L / 2, z); o.scale.set(1, L, 1); o.rotation.set(0, 0, 0); o.updateMatrix(); ic.setMatrixAt(i, o.matrix);
      o.position.set(x, 5.6 - L, z); o.scale.set(1, 2.3, 1); o.updateMatrix(); inn.setMatrixAt(i, o.matrix); });
    scene.add(ic); scene.add(inn);
    // mangueras de luz rosada enredadas en el techo, arriba al centro (luz fija del local)
    const rosa = new THREE.MeshBasicMaterial({ color: 0xff4fb0 });
    [[-1.8, 1.6, -2.6], [-1.2, 2.0, -2.9]].forEach(([a, b, z], i) => { const cur = new THREE.CatmullRomCurve3([v3([a, 4.95, z]), v3([(a + b) / 2, 4.82, z + 0.3]), v3([b, 4.93, z - 0.2]), v3([b + 0.6, 4.85, z + 0.1])]);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(cur, 40, 0.025, 6), rosa)); });
    // pantalla LED celeste brillante con la letra del karaoke, sobre un pie, al centro-izquierda
    const led = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.55), new THREE.MeshBasicMaterial({ map: pantalla(512, 294, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2ed2ee'); g.addColorStop(1, '#22bfe0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.textAlign = 'center'; c.font = 'bold 30px sans-serif'; c.fillStyle = '#fff36a'; c.fillText('Que yo nací', w / 2, h * 0.28);
      c.fillStyle = '#ffffff'; c.fillText('El día en que... te conocí', w / 2, h * 0.5); c.fillText('Contigo aprendí', w / 2, h * 0.72); }) }));
    led.material.toneMapped = false; led.position.set(-0.45, 2.3, -1.2); scene.add(led); PANT.led = led;
    halo(-0.45, 2.3, -2.25, 4.2, 2.6, 0x2ed2ee, 0.35);
    caja(2.8, 1.65, 0.08, mat.negro, -0.45, 2.3, -1.25); caja(0.08, 1.6, 0.08, mat.negro, -0.45, 0.9, -1.25); caja(0.9, 0.04, 0.4, mat.negro, -0.55, 0.47, -1.25);
    // izquierda: muro negro con el círculo dorado de la «E»; derecha: neón celeste vertical; parlantes en su atril
    const muroE = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5), new THREE.MeshStandardMaterial({ map: textura(256, 512, (c, w, h) => {
      c.fillStyle = '#0c0c0e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a74e'; c.lineWidth = 12; c.beginPath(); c.arc(w * 0.5, h * 0.11, 46, 0, 7); c.stroke();
      c.fillStyle = '#c9a74e'; c.font = 'bold 56px sans-serif'; c.textAlign = 'center'; c.fillText('E', w * 0.5, h * 0.11 + 20);
      c.fillStyle = 'rgba(201,167,78,.45)'; c.font = '24px sans-serif'; c.textAlign = 'left'; ['ACCESO', 'ESTAC.', 'ASCENS.'].forEach((t, i) => c.fillText(t, 40, h * 0.26 + i * 30)); }), roughness: 0.8 }));
    muroE.scale.set(0.42, 1, 1); muroE.position.set(-5.55, 2.05, -0.3); scene.add(muroE);
    const neon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.06), new THREE.MeshBasicMaterial({ color: 0x9ff0ff, toneMapped: false })); neon.scale.set(1.6, 1.0, 1); neon.position.set(5.6, 3.55, 0.4); scene.add(neon); halo(5.6, 3.55, 0.35, 1.1, 2.6, 0x7fe0ff, 0.8);
    [[-5.35, 0.4, 0.5, 0.75], [4.95, 0.1, 0.36, 0.55]].forEach(([x, z, w, h]) => { caja(w, h, 0.36, mat.negro, x, 2.25, z); caja(0.05, 1.9, 0.05, mat.gris, x, 0.95, z); });
    // instrumentos como siluetas: teclados a la izquierda, guitarra blanca junto a la columna, guitarras y cajones a la derecha
    const atrilX = (x, z, w) => { [-1, 1].forEach(k => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 0.04), mat.gris); m.position.set(x, 0.85, z); m.rotation.z = k * 0.5; scene.add(m); const n = m.clone(); n.position.x = x + w; scene.add(n); }); };
    caja(1.5, 0.09, 0.38, mat.negro, -2.45, 1.32, -0.9); caja(1.45, 0.025, 0.12, new THREE.MeshStandardMaterial({ color: 0x55524c, roughness: 0.7 }), -2.45, 1.37, -0.78); atrilX(-3.0, -0.9, 1.1);
    caja(1.5, 0.09, 0.38, mat.negro, -2.45, 1.05, -1.05); caja(0.6, 0.45, 0.04, mat.negro, -2.45, 1.7, -1.02);
    const blanca = new THREE.MeshStandardMaterial({ color: 0x5a5852, roughness: 0.6 });
    caja(0.32, 0.45, 0.08, blanca, -3.55, 0.85, 0.25); caja(0.06, 0.7, 0.04, blanca, -3.55, 1.4, 0.25);
    [[2.05, -1.6, mat.negro], [2.45, -1.65, blanca]].forEach(([x, z, m]) => { caja(0.3, 0.42, 0.08, m, x, 0.95, z); caja(0.06, 0.7, 0.04, m, x, 1.5, z); caja(0.12, 0.14, 0.05, m, x, 1.9, z);
      const pie = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.7, 0.03), mat.gris); pie.position.set(x, 0.8, z - 0.15); pie.rotation.x = 0.35; scene.add(pie); });
    caja(1.0, 0.8, 0.6, mat.negro, 2.85, 0.85, -2.3);
    // público en primer plano: pocas cabezas y hombros grandes y oscuros, a contraluz (tapan el borde de la tarima)
    const texP = texSilueta(160, 160, caminoPublico, 0), sombraP = new THREE.MeshBasicMaterial({ map: texP, color: 0x08080b, transparent: true, depthWrite: true, alphaTest: 0.5, toneMapped: false });
    [[-5.0, 7.5], [-3.6, 7.8], [-2.3, 7.4], [-1.2, 7.9], [1.0, 7.6], [2.2, 7.9], [3.4, 7.4], [4.8, 7.7]].forEach(([x, z], i) => {
      const t = 0.62 + (i % 3) * 0.06, m = new THREE.Mesh(new THREE.PlaneGeometry(t, t), sombraP); m.position.set(x, 0.9 + (i % 2) * 0.08 + t / 2, z); scene.add(m); });
  }

  // --- los equipos de luz: un foco real + un haz con humo + el lente encendido ---
  conf.grupos.forEach(g => {
    const def = POS3D[g.id] || {};
    const posiciones = g.vista3d || (def.columna != null ? [posCabeza(g.id)] : (def.pos || []));
    posiciones.forEach(pos => {
      const tipo = def.columna != null || g.id === 'mini' || g.igual_que === 'mini' ? 'cabeza' : g.id;
      const spot = new THREE.SpotLight(0xffffff, 0, 0, 0.3, 0.5, 2);
      const real = !TOMA || def.columna != null;
      spot.position.copy(v3(pos)); if (real){ scene.add(spot); scene.add(spot.target); }
      if (!TOMA && (tipo === 'cabeza' && def.columna != null || g.id === 'frontales')){
        spot.castShadow = true; spot.shadow.mapSize.set(512, 512); spot.shadow.bias = -0.0006; spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 80;
      }
      const haz = new THREE.Mesh(geoHaz, materialHaz()); haz.frustumCulled = false; scene.add(haz);
      const cuerpoF = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), mat.gris); cuerpoF.position.copy(v3(pos)); if (!(TOMA && def.columna != null)) scene.add(cuerpoF);
      const lente = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: 0x222222 })); lente.position.copy(v3(pos)); scene.add(lente);
      let mancha = null, brillo = null;
      if (TOMA){ brillo = g.id === 'frontales' || def.columna != null ? null : halo(pos[0], pos[1], pos[2] + 0.2, 0.9, 0.9, 0xffffff, 0);
        if (!real){ mancha = halo(0, 0, 0, 1, 1, 0xffffff, 0); mancha.renderOrder = 2; } }
      let colu = null;
      if (TOMA && g.id === 'mini_columnas'){ brillo.scale.set(1.9, 1.9, 1); brillo.material.depthTest = false; brillo.renderOrder = 6;
        colu = halo(pos[0], 3.0, 0.5, 1.3, 3.6, 0xffffff, 0); colu.material.depthTest = false; colu.renderOrder = 6; }   /* la luz sobre su columna: se ve dónde están */
      focos.push({ g, def, tipo, pos, spot, haz, lente, mancha, brillo, real, colu });
    });
  });

  // animador virtual (para practicar el seguimiento): chaqueta amarilla, aparece solo cuando se activa en Seguir
  animadorObj = new THREE.Group();
  const chaqueta = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.6 });
  const tronco = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.62, 6, 12), chaqueta)); tronco.position.y = 1.1; animadorObj.add(tronco);
  const cabeza = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat.piel)); cabeza.position.y = 1.62; animadorObj.add(cabeza);
  const pierna = (x) => { const p = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.6, 4, 8), mat.negro)); p.position.set(x, 0.42, 0); animadorObj.add(p); return p; };
  animadorObj.userData.piernas = [pierna(-0.1), pierna(0.1)];
  const micro = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), mat.negro); micro.position.set(0.18, 1.45, 0.15); micro.rotation.x = 0.6; animadorObj.add(micro);
  animadorObj.visible = false; scene.add(animadorObj);

  // --- El Rosko en el escenario (Cote, 24 nov): concursante al centro mirando adelante, atril de microfono,
  //     pantalla de 20" en un atril con sus preguntas y piso alto del animador al costado derecho (mirando desde el frente) ---
  roskoObj = new THREE.Group();
  const conc = new THREE.Group();
  const ropaC = new THREE.MeshStandardMaterial({ color: 0x17305a, roughness: 0.9 });
  const cC = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.85, 6, 12), ropaC)); cC.position.y = 0.62; conc.add(cC);
  const hC = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat.piel)); hC.position.y = 1.33; conc.add(hC);
  conc.position.set(0, 0.45, -1.2); roskoObj.add(conc);
  const palo = (x, z, alto, r) => { const m = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r || 0.015, r || 0.015, alto, 10), mat.negro)); m.position.set(x, 0.45 + alto / 2, z); roskoObj.add(m); return m; };
  // atril del microfono: recto y vertical (Cote, rev 196), delante del concursante, con el microfono arriba apuntando a la boca
  palo(0, -0.9, 1.17);
  const tramo = (a, b, r) => { const d = v3(b).sub(v3(a)), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat.negro);
    m.position.copy(v3(a).add(d.clone().multiplyScalar(0.5))); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); roskoObj.add(m); };
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 20), mat.negro); base.position.set(0, 0.46, -0.9); roskoObj.add(base);
  tramo([0, 0.45 + 1.17, -0.9], [0, 0.45 + 1.27, -0.98], 0.021);                          // microfono
  palo(0.55, -0.85, 1.0);                                                                  // atril de la pantalla de 20"
  const p20 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.03), mat.negro);
  // la pantalla de 20" va derecha en su atril recto (Cote, rev 204), mirando al concursante
  p20.position.set(0.55, 0.45 + 1.14, -0.85); p20.rotation.y = Math.atan2(-0.55, -0.35); roskoObj.add(p20);
  const luzP = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), new THREE.MeshBasicMaterial({ color: 0x3b6fd8 }));
  luzP.position.set(0, 0, 0.016); p20.add(luzP);
  const asiento = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 20), mat.negro)); asiento.position.set(3.0, 0.45 + 0.76, -1.3); roskoObj.add(asiento);
  palo(3.0, -1.3, 0.74, 0.03);                                                             // piso alto del animador
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 20), mat.negro); aro.position.set(3.0, 0.45 + 0.3, -1.3); aro.rotation.x = Math.PI / 2; roskoObj.add(aro);
  roskoObj.visible = false; scene.add(roskoObj);

  // --- «¿Quien quiere ser ganador?» (Cote, rev 308): concursante sentado a la izquierda (mirando de frente), en diagonal,
  //     con su pantalla al frente; animador a la derecha en un sillon bajo, con una tablet en un atril vertical ---
  desafioObj = new THREE.Group();
  const dPersona = (ropa, alto) => { const g = new THREE.Group();
    const torso = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 6, 12), ropa)); torso.position.y = alto + 0.42; g.add(torso);
    const cabeza = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat.piel)); cabeza.position.y = alto + 0.88; g.add(cabeza);
    const muslos = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.45), ropa)); muslos.position.set(0, alto + 0.07, 0.2); g.add(muslos);
    const piernas = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.3, alto, 0.12), mat.negro)); piernas.position.set(0, alto / 2, 0.4); g.add(piernas);
    return g; };
  const dSilla = (alto, ancho) => { const g = new THREE.Group();
    const asientoS = sombra(new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.1, 0.5), mat.negro)); asientoS.position.y = alto - 0.05; g.add(asientoS);
    const resp = sombra(new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.6, 0.08), mat.negro)); resp.position.set(0, alto + 0.3, -0.22); g.add(resp);
    const pata = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, alto, 8), mat.negro)); pata.position.y = alto / 2; g.add(pata);
    return g; };
  // concursante: dSilla alta, mirando en diagonal hacia el centro y el publico; pantalla al frente
  const dConc = new THREE.Group(); dConc.add(dSilla(0.65, 0.5)); dConc.add(dPersona(new THREE.MeshStandardMaterial({ color: 0x17305a, roughness: 0.9 }), 0.65));
  const dMonitor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.04), mat.negro); dMonitor.position.set(0, 1.05, 0.85); dMonitor.rotation.y = Math.PI; dConc.add(dMonitor);
  const dBrillo = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), new THREE.MeshBasicMaterial({ color: 0x3b6fd8 })); dBrillo.position.set(0, 0, -0.025); dBrillo.rotation.y = Math.PI; dMonitor.add(dBrillo);
  const dPieM = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 8), mat.negro)); dPieM.position.set(0, 0.43, 0.85); dConc.add(dPieM);
  dConc.position.set(-2.2, 0.45, -1.7); dConc.rotation.y = Math.PI / 4; desafioObj.add(dConc);
  // animador: sillon bajo, mirando en diagonal hacia el concursante y el publico; dTablet en un dAtril vertical
  const dAnim = new THREE.Group(); dAnim.add(dSilla(0.42, 0.7)); dAnim.add(dPersona(new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 }), 0.42));
  const dAtril = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 8), mat.negro)); dAtril.position.set(0.25, 0.5, 0.6); dAnim.add(dAtril);
  const dTablet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.19, 0.015), mat.negro); dTablet.position.set(0.25, 1.02, 0.6); dTablet.rotation.y = Math.PI; dAnim.add(dTablet);
  const dPantT = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.16), new THREE.MeshBasicMaterial({ color: 0x9ec2ff })); dPantT.position.z = -0.009; dPantT.rotation.y = Math.PI; dTablet.add(dPantT);
  dAnim.position.set(2.4, 0.45, -1.7); dAnim.rotation.y = -Math.PI / 4; desafioObj.add(dAnim);
  desafioObj.visible = false; scene.add(desafioObj);
  if (VIVO.activo) prepararPantallasVivo();

  // anillo del punto tocado en el mapa de Seguir
  anilloMarca = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.58, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  anilloMarca.rotation.x = -Math.PI / 2; anilloMarca.visible = false; scene.add(anilloMarca);
  construido = true;
}

/* ---------- cada cuadro: luces segun lo que sale por el cable ---------- */
const BRILLO = TOMA ? { cabeza: 300, frontales: 420, perimetrales: 110, bateria: 110, fondo: 420 } : { cabeza: 1400, frontales: 420, perimetrales: 110, bateria: 110, fondo: 420 };
// la esquina del fondo, detrás del DJ: dato del modelo (luces.json > vista3d > fondo_esquina y fondo_angulo)
const fondoV = () => (typeof conf !== 'undefined' && conf && conf.vista3d) || {};
let ESQ = [1.7, -5.6];
function zPared(x){ const k = Math.tan((fondoV().fondo_angulo || 45) * Math.PI / 180); return ESQ[1] + Math.abs(x - ESQ[0]) * k; }          // profundidad del fondo en la toma: dos paredes a 45°
const PARED = { nube: null, base: null };
// Siluetas para la toma (cámara fija: un plano de frente basta). Quien canta: proporciones reales, micrófono en la boca.
function caminoPersona(c, w, h){
  const u = h / 7.6, cx = w / 2;                                      // u = alto de la cabeza
  c.beginPath(); c.ellipse(cx, u * 0.62, u * 0.4, u * 0.52, 0, 0, 7); c.fill();                  // cabeza
  c.beginPath(); c.moveTo(cx - u * 0.17, u * 1.05); c.lineTo(cx + u * 0.17, u * 1.05); c.lineTo(cx + u * 0.2, u * 1.35); c.lineTo(cx - u * 0.2, u * 1.35); c.fill();   // cuello
  c.beginPath(); c.moveTo(cx - u * 0.95, u * 1.45); c.quadraticCurveTo(cx, u * 1.2, cx + u * 0.95, u * 1.45);                   // hombros
  c.lineTo(cx + u * 0.72, u * 3.0); c.lineTo(cx + u * 0.62, u * 3.85); c.lineTo(cx + u * 0.72, u * 4.1);                         // torso y cadera
  c.lineTo(cx + u * 0.52, u * 7.5); c.lineTo(cx + u * 0.18, u * 7.5); c.lineTo(cx + u * 0.06, u * 4.6);                          // pierna derecha
  c.lineTo(cx - u * 0.06, u * 4.6); c.lineTo(cx - u * 0.18, u * 7.5); c.lineTo(cx - u * 0.52, u * 7.5); c.lineTo(cx - u * 0.72, u * 4.1);
  c.lineTo(cx - u * 0.62, u * 3.85); c.lineTo(cx - u * 0.72, u * 3.0); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(cx - u * 0.9, u * 1.5); c.quadraticCurveTo(cx - u * 1.15, u * 2.6, cx - u * 0.95, u * 3.75);             // brazo libre
  c.lineTo(cx - u * 0.72, u * 3.7); c.quadraticCurveTo(cx - u * 0.85, u * 2.6, cx - u * 0.6, u * 1.7); c.fill();
  c.beginPath(); c.moveTo(cx + u * 0.82, u * 1.5); c.quadraticCurveTo(cx + u * 1.1, u * 2.4, cx + u * 0.55, u * 2.25);              // brazo con el micrófono
  c.lineTo(cx + u * 0.3, u * 1.25); c.lineTo(cx + u * 0.45, u * 1.15); c.lineTo(cx + u * 0.72, u * 2.0); c.quadraticCurveTo(cx + u * 0.85, u * 1.95, cx + u * 0.62, u * 1.55); c.fill();
  c.save(); c.translate(cx + u * 0.36, u * 1.0); c.rotate(-0.5); c.fillRect(-u * 0.07, -u * 0.05, u * 0.14, u * 0.55); c.restore();   // micrófono
}
function caminoPublico(c, w, h){                                       // cabeza y hombros, de espaldas
  const u = h / 2.4, cx = w / 2;
  c.beginPath(); c.ellipse(cx, u * 0.6, u * 0.42, u * 0.56, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(cx - u * 0.2, u * 1.05); c.lineTo(cx + u * 0.2, u * 1.05); c.quadraticCurveTo(cx + u * 1.1, u * 1.25, cx + u * 1.2, h);
  c.lineTo(cx - u * 1.2, h); c.quadraticCurveTo(cx - u * 1.1, u * 1.25, cx - u * 0.2, u * 1.05); c.fill();
}
function texSilueta(w, h, camino, borde){                              // borde: -1 izquierdo, 1 derecho, 0 la silueta entera
  return textura(w, h, (c) => { c.fillStyle = '#fff'; camino(c, w, h);
    if (borde){ c.globalCompositeOperation = 'destination-out'; c.save(); c.translate(-borde * 5, 1); camino(c, w, h); c.restore(); } });
}
function texLuzPersona(w, h, lado){
  return textura(w, h, (c) => { c.fillStyle = '#fff'; caminoPersona(c, w, h); c.globalCompositeOperation = 'source-in';
    const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#fff'); v.addColorStop(0.22, '#d0d0d0'); v.addColorStop(0.4, '#5a5a5a'); v.addColorStop(0.55, '#141414'); v.addColorStop(0.75, '#000'); v.addColorStop(1, '#000');
    c.fillStyle = v; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'multiply';
    const x = c.createLinearGradient(0, 0, w, 0), a = lado < 0 ? 1 : lado > 0 ? 0.03 : 0.35, b = lado > 0 ? 1 : lado < 0 ? 0.03 : 0.35;
    x.addColorStop(0, `rgb(${a * 255 | 0},${a * 255 | 0},${a * 255 | 0})`); x.addColorStop(0.5, lado ? '#4a4a4a' : '#ffffff'); x.addColorStop(1, `rgb(${b * 255 | 0},${b * 255 | 0},${b * 255 | 0})`);
    c.fillStyle = x; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; const mk = document.createElement('canvas'); mk.width = w; mk.height = h; const mc = mk.getContext('2d'); mc.fillStyle = '#fff'; caminoPersona(mc, w, h); c.drawImage(mk, 0, 0); });
}
const PERSONA = { cuerpo: null, bordes: [], luz: [] };
// cuánto verde se deja: en la toma los colores casi no tienen verde, pero un blanco (o casi blanco) tiene que verse blanco (Code 0, 29 nov)
const kVerde = (r, g, b) => { const mx = Math.max(r, g, b) || 1, w = Math.max(0, Math.min(1, (Math.min(r, g, b) / mx - 0.45) / 0.35)), v = Math.max(0, Math.min(1, (g / mx - 0.45) / 0.25));
  return Math.max(0.12 + 0.88 * w, 0.12 + 0.73 * v); };   /* un color con mucho verde (turquesa, cian, lima) se ve verde: el DJ lo eligió así */
const FLASH = { prev: 0, t: -1e9, vivo: false };
const LIVIANO = { sinHaz: false, k: 1, t0: 0, n: 0, malos: 0 };
function actualizarFocos(){
  // Seguir (Code 0, 29 nov: «que se vea a las cabezas seguir»): con el artista en el escenario, la persona va a ese lugar y las
  // cabezas seguidas caen en ella; si el artista baja al salón, los haces van hacia el público, del lado donde está
  let SEGP = null;
  // cuánto manda el frente sobre el resto de la luz (Code 0, 29 nov): con el frente solo la persona se ve iluminada de frente;
  // con el fondo fuerte (Vino, Jazz azul) queda a contraluz, como en la toma
  let kFrente = 0;
  { let F = 0, B = 0; focos.forEach(f => { const c = colorGrupo(f.g); if (!c || c.i < 0.01) return;
      if (f.g.id === 'frontales') F += c.i; else if (['fondo', 'perimetrales', 'bateria'].includes(f.g.id) || f.def.columna != null) B += c.i; });
    if (F > 0.05) kFrente = Math.max(0, Math.min(1, (F / (F + B) - 0.65) / 0.3)); }
  // exposición de la cámara: con poca luz en total (un grupo solo) se abre y cada luz se lee más; con el escenario
  // encendido (Previa: 8 o más) queda como en la toma aprobada
  let T = 0; focos.forEach(f => { const c = colorGrupo(f.g); if (c && c.i > 0.01) T += c.i; });
  const EXPO = Math.max(1, Math.min(1.9, 1 + (5 - T) * 0.3));
  try { if (TOMA && typeof djSeg !== 'undefined' && djSeg.activo && djSeg.punto && typeof deSalon === 'function'){
    const w = deSalon(djSeg.punto.u, djSeg.punto.v); SEGP = { x: w[0], z: w[2], escena: w[2] < 1.8 && Math.abs(w[0]) < 4.5, ids: djSeguidas() }; } } catch(e){}
  PERSONA.kFrente = kFrente;
  if (TOMA && artistaObj){ artistaObj.position.x = SEGP && SEGP.escena ? Math.max(-3.0, Math.min(2.6, SEGP.x)) : -0.3; if (PERSONA.piso) PERSONA.piso.position.x = artistaObj.position.x; PERSONA.enSalon = !!(SEGP && !SEGP.escena); }   /* el artista bajó al salón: ya no está en el escenario */
  focos.forEach(f => {
    const c = colorGrupo(f.g);
    const on = c && c.i > 0.01;
    if (f.colu) f.colu.visible = !!on;
    f.spot.visible = !!on; f.haz.visible = !!on && !LIVIANO.sinHaz; if (f.mancha) f.mancha.visible = !!on; if (f.brillo) f.brillo.visible = !!on;
    f.lente.material.color.setRGB(on ? c.r / 255 : 0.12, on ? c.g / 255 : 0.12, on ? c.b / 255 : 0.12); if (TOMA && f.def.columna != null) f.lente.visible = false;
    if (!on) return;
    const m = Math.max(c.r, c.g, c.b) || 1, col = new THREE.Color(c.r / m, c.g / m, c.b / m);
    let destino, ang, fuerzaHaz;
    if (f.g.id === 'perimetrales' || f.g.id === 'bateria'){ destino = [f.pos[0], 2.8, TOMA ? zPared(f.pos[0]) : -3.95]; ang = 0.42; fuerzaHaz = TOMA ? 0.42 : 0.25; }
    else if (f.g.id === 'fondo'){ fuerzaHaz = 0; destino = TOMA ? [Math.sign(f.pos[0]) * 1.1, 3.6, zPared(Math.sign(f.pos[0]) * 1.1)] : [Math.sign(f.pos[0]) * 2.4, 2.4, -3.97]; ang = 0.45; fuerzaHaz = TOMA ? 0.05 : 0.18; }
    // frontales: cruzados y a la cara de la persona en el escenario (color parejo), no a los pies (Cote, 24 nov)
    else if (f.g.id === 'frontales'){ destino = [-Math.sign(f.pos[0]) * 0.6, 2.0, -1.5]; ang = 0.22; fuerzaHaz = TOMA ? 0.3 : 0.14; }
    else if (c.pan != null && c.tilt != null){
      const d = direccion(f.pos, c.pan, c.tilt, f.def.piso, f.g.id);
      destino = choque(f.pos, d).p;
      if (TOMA && f.def.columna != null && artistaObj && destino[2] < 1.5 && Math.abs(destino[0] - artistaObj.position.x) < 1.6 && destino[2] > -2.6) destino = [artistaObj.position.x, 1.9, artistaObj.position.z];
      if (SEGP && SEGP.ids.includes(f.g.id)) destino = SEGP.escena ? [artistaObj.position.x, 1.9, artistaObj.position.z] : [Math.max(-4.5, Math.min(4.5, SEGP.x * 0.5)), 1.5, 5.5];   // la que mira a quien canta, cae en la persona
      const z = (c.zoom != null ? c.zoom : 50) / 100;                 // foco angosto = mas potente
      ang = 0.05 + 0.22 * z; fuerzaHaz = (0.55 - 0.3 * z) * (TOMA ? 1.8 : 1);
    } else return;
    const k = BRILLO[f.tipo] || BRILLO[f.g.id] || 400;
    const concentracion = f.tipo === 'cabeza' ? 0.12 / Math.max(0.05, ang) : 1;
    f.spot.color.copy(col); f.spot.intensity = k * c.i * Math.min(3, concentracion);
    f.spot.angle = ang; f.spot.penumbra = f.tipo === 'cabeza' ? 0.35 : 0.6;
    f.spot.target.position.copy(v3(destino)); f.spot.target.updateMatrixWorld();
    // haz con humo: cono desde el equipo hasta donde pega la luz
    const b0 = SEGP && SEGP.ids.includes(f.g.id) && !SEGP.escena ? destino : TOMA && f.def.columna != null && destino[2] > 1.2 ? [Math.max(-3.8, Math.min(3.8, -destino[0] * 0.7 + (destino[2] % 4) - 2)), 1.2 + (destino[2] % 3), zPared(0) + 0.3] : destino;   // en la toma, lo que va al salón (detrás de la cámara) se dibuja sobre el borde del escenario
    const a = v3(f.pos), b = v3(b0); if (TOMA && f.def.columna != null && a.z <= 3) a.set(-6.8, 4.5, 2.4); else if (TOMA && f.def.columna != null && a.z > 3) a.set(6.6, f.g.id === 'seguidor2' ? 4.6 : 3.9, f.g.id === 'seguidor2' ? 2.2 : 1.4);   // en la toma: 1 entra por la izquierda y 2 por la derecha (Cote)
    const dir = b.clone().sub(a), largo = Math.min(dir.length(), 60) * (TOMA && f.def.columna != null ? 0.62 : 1);   // en la toma el haz no tapa a quien canta
    f.haz.position.copy(a);
    f.haz.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    const r = Math.tan(ang) * largo; f.haz.scale.set(r, largo, r);
    f.haz.material.uniforms.uColor.value.copy(col);
    f.haz.material.uniforms.uI.value = fuerzaHaz * c.i;
    if (f.brillo){ f.brillo.material.color.copy(col); f.brillo.material.opacity = Math.min(1, 0.9 * c.i); }
    if (f.colu){ f.colu.material.color.copy(col); f.colu.material.opacity = Math.min(0.75, 0.35 * c.i * EXPO); }
    if (f.brillo && f.colu){ const k = 1.1 + 0.9 * (EXPO - 1); f.brillo.scale.set(k, k, 1); }
    if (f.mancha){                                                   // la luz pintada donde pega (pared, piso, persona)
      const tam = { perimetrales: [4.2, 3.6], bateria: [2.4, 1.7], fondo: [5.2, 3.6], frontales: [6.5, 1.2], mini: [1.5, 1.5], mini_columnas: [1.7, 1.7] }[f.g.id] || [1.5, 1.5];
      const jb = f.g.id === 'bateria' ? focos.filter(x => x.g.id === 'bateria').indexOf(f) : -1;
      const d = jb >= 0 ? [jb ? 0.85 : -1.45, 0.6, 1.2] : f.g.id === 'frontales' ? [-0.3, 0.45, 1.2] : f.g.id === 'perimetrales' ? [Math.sign(f.pos[0]) * 3.4, 1.0, zPared(Math.sign(f.pos[0]) * 3.3) + 0.5] : f.g.id === 'bateria' ? [f.pos[0], 1.7, zPared(f.pos[0]) + 0.15] : (TOMA && (f.g.id === 'mini' || f.g.id === 'mini_columnas')) ? (() => { const x = Math.max(-3.8, Math.min(3.8, destino[0])); return [x, Math.max(1.4, Math.min(4.3, destino[1])), zPared(x) + 0.3]; })() : [destino[0], destino[1], destino[2] + 0.15];
      f.mancha.position.set(d[0], d[1], d[2]); f.mancha.scale.set(tam[0], tam[1], 1); if (f.g.id === 'perimetrales'){ f.mancha.material.depthTest = false; f.mancha.renderOrder = 1; }
      if (TOMA && f.def.columna != null && artistaObj && Math.abs(destino[0] - artistaObj.position.x) < 0.01 && Math.abs(destino[2] - artistaObj.position.z) < 0.01){ f.mancha.visible = false; return; }   // la cabeza que cae en la persona: la ilumina su propio volumen, no una mancha plana encima
      if (TOMA && f.g.id === 'fondo'){ f.mancha.visible = false; return; }   /* en la toma la luz del fondo se pinta en la pared misma (sin cantos) */
      if (jb >= 0){ const cc = new THREE.Color(col.r, col.g * kVerde(col.r, col.g, col.b), col.b); f.mancha.material.color.copy(cc); f.mancha.material.opacity = Math.min(1, 1.4 * c.i); return; }
      if (f.g.id === 'frontales') f.mancha.material.color.copy(col); else { const cc = new THREE.Color(col.r, col.g * kVerde(col.r, col.g, col.b), col.b), gr = (cc.r + cc.g + cc.b) / 3; f.mancha.material.color.copy(cc.lerp(new THREE.Color(gr, gr, gr), 0.25 * Math.max(0, Math.min(1, (Math.min(cc.r, cc.b) - 0.3) * 2.5)))); } f.mancha.material.opacity = Math.min(1, (f.g.id === 'frontales' ? 0.1 + 0.35 * kFrente : f.g.id === 'fondo' ? 0.9 : f.g.id === 'bateria' ? 1.1 : f.g.id === 'perimetrales' ? 0.42 * EXPO : 1.0 * EXPO) * c.i);
    }
  });
  if (TOMA){                                                        // Seguir con el artista en el salón: la luz cae sobre el público de adelante, de su lado
    if (!PERSONA.salon) PERSONA.salon = halo(0, 1.25, 5.2, 2.8, 2.0, 0xfff1d6, 0);
    const on = !!(SEGP && !SEGP.escena); PERSONA.salon.visible = on;
    if (on){ PERSONA.salon.position.x = Math.max(-2.4, Math.min(2.4, SEGP.x * 0.4)); PERSONA.salon.material.opacity = 0.6; } }
  if (TOMA && PARED.nube){                                         // la pared entera teñida, más fuerte arriba al centro (como una nube)
    const t = new THREE.Color(0, 0, 0); let n = 0;
    // el tono de un foco del fondo, como se ve en la toma: casi sin verde; con algo de morado, el azul tira a violeta; un poco apagado
    const tono = (c) => { const m = Math.max(c.r, c.g, c.b) || 1, x = new THREE.Color(c.r / m, c.g / m * kVerde(c.r, c.g, c.b), c.b / m); x.r += 0.5 * x.b * Math.min(1, x.r * 4);
      const mm = Math.max(x.r, x.g, x.b) || 1; x.multiplyScalar(1 / mm); const gr = (x.r + x.g + x.b) / 3, cal = Math.max(0, Math.min(1, (Math.min(x.r, x.b) - 0.3) * 2.5)); x.lerp(new THREE.Color(gr, gr, gr), 0.3 * cal);
      const gw = (x.r + x.g + x.b) / 3; return x.lerp(new THREE.Color(gw, gw, gw), 0.25); };
    const lado = [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)];   // cada lado de la pared con su foco: así se ve cuando la luz va y viene
    focos.forEach(f => { if (f.g.id !== 'fondo') return; const c = colorGrupo(f.g); if (!c || c.i < 0.01) return;
      const m = Math.max(c.r, c.g, c.b) || 1, r = c.r / m, g = c.g / m, b = c.b / m; t.r += r * c.i; t.g += g * kVerde(r, g, b) * c.i; t.b += b * c.i; n++;
      const kw = Math.min(1.7, 1.05 * Math.pow(c.i / 0.42, 0.8));   /* al 40-45 % (las Previa) igual que antes; más arriba y más abajo se nota (Respira) */
      lado[f.pos[0] < 0 ? 0 : 1].add(tono(c).multiplyScalar(0.22 * kw)); });
    if (n === 1){ const k = lado[0].r + lado[0].g + lado[0].b > 0 ? 0 : 1; lado[1 - k].copy(lado[k]).multiplyScalar(0.35); }   // un solo foco: el otro lado recibe algo
    t.r += 0.5 * t.b * Math.min(1, t.r * 4);
    const mx = Math.max(t.r, t.g, t.b);
    // destello del estrobo: en la vista dura un poco más y se apaga suave (un brillo, no blanco a pantalla completa)
    { let b = 0; focos.forEach(f => { if (!['fondo', 'perimetrales', 'bateria'].includes(f.g.id)) return; const c = colorGrupo(f.g); if (c) b += c.i * Math.min(c.r, c.g, c.b) / 255; });
      const ahora = performance.now(); if (b > FLASH.prev + 0.8) FLASH.t = ahora; FLASH.prev = b;
      const k = Math.max(0, 1 - (ahora - FLASH.t) / 200);
      if (k > 0){ const w = new THREE.Color(0.1, 0.1, 0.1).multiplyScalar(k); lado[0].add(w); lado[1].add(w);
        if (!FLASH.vivo){ FLASH.vivo = true; (function sigue(){ V.forzar = true; if (performance.now() - FLASH.t < 220) requestAnimationFrame(sigue); else { FLASH.vivo = false; V.forzar = true; } })(); } } }
    if (PARED.u){ PARED.u.uLuz.value.copy(lado[0]); PARED.u.uLuzD.value.copy(lado[1]); }
    if (PARED.niebla) PARED.niebla.visible = mx > 0.02;
    if (mx > 0.02){ t.multiplyScalar(1 / mx); const gr = (t.r + t.g + t.b) / 3, cal = Math.max(0, Math.min(1, (Math.min(t.r, t.b) - 0.3) * 2.5)); t.lerp(new THREE.Color(gr, gr, gr), 0.3 * cal); PARED.color = t.clone(); PARED.nube.material.color.copy(t); PARED.base.material.color.copy(t);
      if (PARED.niebla){ PARED.niebla.material.color.copy(t); PARED.niebla.material.opacity = Math.min(0.16, 0.07 + 0.05 * mx); }
      PARED.base.material.opacity = Math.min(0.12, 0.05 + 0.04 * mx); }
  }
  if (TOMA){                                                        // columnas y cuerdas toman algo del color
    const tinte = ids => { const t = new THREE.Color(0, 0, 0); focos.forEach(f => { if (!ids.includes(f.g.id)) return; const c = colorGrupo(f.g); if (!c || c.i < 0.01) return;
      const m = Math.max(c.r, c.g, c.b) || 1; t.r += c.r / m * c.i; t.g += c.g / m * c.i; t.b += c.b / m * c.i; }); return t; };

    // quien canta: se aclara con lo que le llega de frente (frontales y cabezas que miran al escenario)
    if (PERSONA.cuerpo){
      const izq = tinte([segIds()[0]]), der = tinte(segIds().slice(1)), atras = tinte(['fondo', 'perimetrales', 'bateria']), frente = tinte(['frontales']).add(izq.clone().multiplyScalar(0.8)).add(der.clone().multiplyScalar(0.8));
      const fl = Math.min(1, Math.max(frente.r, frente.g, frente.b)), seg = izq.clone().add(der);
      const sg = Math.min(1, Math.max(seg.r, seg.g, seg.b));
      if (!PERSONA.piso){ PERSONA.piso = halo(-0.3, 0.12, 1.4, 2.6, 0.7, 0xffffff, 0); /* detrás de los pies: no tapa las piernas */ }
      PERSONA.piso.material.color.copy(sg > 0 ? seg.clone().multiplyScalar(1 / Math.max(seg.r, seg.g, seg.b)) : seg); PERSONA.piso.material.opacity = 0.8 * sg;
      PERSONA.cuerpo.material.color.setRGB(0.003, 0.003, 0.005);                       // base casi negra siempre
      const luzP = (m, c, k) => { const x = Math.min(1, Math.max(c.r, c.g, c.b)); m.material.color.copy(x > 0 ? c.clone().multiplyScalar(1 / Math.max(c.r, c.g, c.b)) : c); m.material.opacity = Math.min(0.8, x * k); };
      const dos = Math.max(izq.r, izq.g, izq.b) > 0.05 && Math.max(der.r, der.g, der.b) > 0.05, kc = dos ? 0.2 : 0.8;   // con luz pareja de los dos lados (Previa) apenas iluminada; con un seguidor, fuerte
      const calido = c => dos ? c.clone().lerp(new THREE.Color(1, 0.62, 0.32).multiplyScalar(Math.max(c.r, c.g, c.b)), 0.75) : c;
      luzP(PERSONA.luz[0], calido(tinte(['frontales'])), 0.14 + 0.3 * PERSONA.kFrente); luzP(PERSONA.luz[1], calido(izq), kc); luzP(PERSONA.luz[2], calido(der), kc);
      // REGLA FIJA (Code 0, 29 nov, 4.ª vez): base #0d0d12 siempre; con luz pareja (Previa) la suma de las luces no pasa del 35 %;
      // con un solo lado (seguidor) hasta el 80 %. Ningún otro cambio puede saltarse esto.
      PERSONA.cuerpo.material.color.setRGB(0.0037, 0.0037, 0.006);
      const tope = dos ? 0.35 : 0.8, suma = PERSONA.luz.reduce((a, m) => a + m.material.opacity, 0);
      if (suma > tope) PERSONA.luz.forEach(m => m.material.opacity *= tope / suma);   // color lineal: 0,003 = #0d0d12
      const borde = (b, c) => { const m = Math.max(c.r, c.g, c.b); b.material.color.copy(m > 0 ? c.clone().multiplyScalar(1 / m) : c); b.material.opacity = Math.min(0.7, m * 0.45); };
      const ba = Math.max(atras.r, atras.g, atras.b) > 0.02 ? atras : null;          // el borde toma el color de la escena (lo de atrás)
      const hayI = Math.max(izq.r, izq.g, izq.b) > 0.05, hayD = Math.max(der.r, der.g, der.b) > 0.05;
      const soloI = hayI && !hayD, soloD = hayD && !hayI;   // borde solo del lado de la luz (con luz pareja, del color de atrás, tenue)
      borde(PERSONA.bordes[0], soloI ? izq.clone().multiplyScalar(0.7) : !hayD && ba ? atras.clone().multiplyScalar(0.5) : (hayI && hayD && ba) ? atras.clone().multiplyScalar(0.3) : new THREE.Color(0, 0, 0));
      borde(PERSONA.bordes[1], soloD ? der.clone().multiplyScalar(0.7) : !hayI && ba ? atras.clone().multiplyScalar(0.5) : new THREE.Color(0, 0, 0));
    }
    if (MAT_TOMA.cuerda) MAT_TOMA.cuerda.emissive.copy(tinte(['fondo', 'mini', 'perimetrales'])).multiplyScalar(0.012);
  }
}

/* ---------- API para la pagina ---------- */
function render(){
  const cv = document.getElementById('cv3dgl');
  if (!conf || !cv) return;
  if (!construido) construir();
  const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  const dpr = TOMA ? Math.min(TELEFONO ? 1 : 1.25, window.devicePixelRatio || 1, 640 / Math.max(1, W)) * LIVIANO.k : Math.min(window.devicePixelRatio || 1, 1.5);
  if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
  const s = renderer.getSize(new THREE.Vector2());
  if (s.x !== W || s.y !== H) renderer.setSize(W, H, false);
  // V.aspecto: el salon estirado para llenar el recuadro (pagina Cabezas del DJ, Cote 26 nov)
  const asp = V.aspecto || W / H, fov = V.fov * 180 / Math.PI;
  if (camera.aspect !== asp || camera.fov !== fov){ camera.aspect = asp; camera.fov = fov; camera.updateProjectionMatrix(); }
  // camara: misma orbita que la vista simple (V.yaw, V.pitch, V.dist, V.objetivo)
  const cp = Math.cos(V.pitch), sp = Math.sin(V.pitch);
  camera.position.set(V.objetivo[0] + Math.sin(V.yaw) * cp * V.dist, V.objetivo[1] + sp * V.dist, V.objetivo[2] + Math.cos(V.yaw) * cp * V.dist);
  camera.lookAt(v3(V.objetivo));
  actualizarFocos();
  const enSeguir = document.body.classList.contains('en-seguir') || document.body.classList.contains('dj-cabezas');
  const an = V.animador;
  // mientras camina el animador, la artista fija no se muestra; en el panel del DJ hay alguien en el escenario en Previa y Show
  animadorObj.visible = !TOMA && !!an && !V.escenarioVacio && !V.desafio; artistaObj.visible = (TOMA || !an) && !V.escenarioVacio && !V.desafio && !(TOMA && PERSONA.enSalon);
  roskoObj.visible = !!V.rosko && !V.desafio;
  if (desafioObj) desafioObj.visible = !!V.desafio;
  if (an){                                                     // camina: posicion, rumbo y piernas en movimiento
    animadorObj.position.set(an.p[0], an.p[1] + Math.abs(Math.sin(an.t * 6)) * 0.03, an.p[2]);
    animadorObj.rotation.y = an.rumbo;
    const sw = an.quieto ? 0 : Math.sin(an.t * 6) * 0.4;            // quieto (hablando en una mesa o en el escenario): piernas juntas
    const [pi, pd] = animadorObj.userData.piernas;
    if (an.sentado){                                            // sentado en el piso alto (El Rosko): muslos hacia adelante
      animadorObj.position.y = an.p[1] + 0.19;
      pi.position.set(-0.1, 0.62, 0.26); pd.position.set(0.1, 0.62, 0.26); pi.rotation.x = pd.rotation.x = Math.PI / 2;
    } else {
      pi.position.set(-0.1, 0.42, 0); pd.position.set(0.1, 0.42, 0); pi.rotation.x = sw; pd.rotation.x = -sw;
      if (an.quieto) animadorObj.position.y = an.p[1];
    }
  }
  anilloMarca.visible = !!(V.marca && enSeguir);
  if (anilloMarca.visible) anilloMarca.position.set(V.marca[0], V.marca[1] + 0.02, V.marca[2]);
  if (techoObj) techoObj.visible = camera.position.y < 6.8;
  renderer.render(scene, camera);
  if (TOMA){                                                        // vigilante: menos de 20 cuadros por segundo sostenido -> mas liviano
    const t = performance.now(); if (t - LIVIANO.t0 > 1000){ const cps = LIVIANO.n * 1000 / Math.max(1, t - LIVIANO.t0);
      if (LIVIANO.n > 3 && cps < 20) LIVIANO.malos++; else LIVIANO.malos = 0;
      if (LIVIANO.malos >= 5 && LIVIANO.k > 0.75){ LIVIANO.k = 0.75; LIVIANO.sinHaz = true; } LIVIANO.t0 = t; LIVIANO.n = 0; } LIVIANO.n++;
    return; }
  if (VIVO.activo) moverPantallasVivo(cv);
}

/* ---------- Pantallas de la Sala en vivo dentro de la 3D (solo demo) ----------
   Cote (24 nov): pantalla del fondo = pantalla 2; pantallas verticales de las columnas azules = pantalla 3;
   pantallas de 42" debajo = la transmision (pantalla 1: esta misma vista + el GC encima).
   Las paginas van en iframes detras del lienzo 3D; la pantalla 3D "abre un hueco" transparente donde se ven,
   asi lo que esta delante (personas, columnas) las tapa bien. Las direcciones llegan en la direccion de la pagina:
   ?demo=tv&p2=<pagina pantalla 2>&p3=<pagina pantalla 3>&gc=<pagina del GC> (cada una es opcional). */
const PQ = new URLSearchParams(location.search);
// Dentro de la Sala (/demo-luces/) se usan sus paginas (Code 1, rev 188): pantalla 2 y 3 = /#/tablero, GC = /#/escena.
// "p2=no" (o p3/gc) deja la imagen de muestra.
const EN_SALA = location.pathname.indexOf('/demo-luces/') >= 0;
const pag = (k, def) => { const v = PQ.get(k); return v === 'no' ? null : (v || (EN_SALA ? def : null)); };
const VIVO = { activo: PQ.has('demo') && !TOMA, p2: pag('p2', '/#/tablero'), p3: pag('p3', '/#/tablero'), gc: pag('gc', '/#/escena'), lista: [], cuadro: 0, feeds: [] };
function prepararPantallasVivo(){
  const cv = document.getElementById('cv3dgl');
  const capa = document.createElement('div'); capa.className = 'capa3d'; cv.parentNode.insertBefore(capa, cv);
  const hueco = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending, fog: false, toneMapped: false });
  const marco = (mesh, el, w, h) => {
    el.style.position = 'absolute'; el.style.left = '0'; el.style.top = '0'; el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.transformOrigin = '0 0'; el.style.display = 'none';
    capa.appendChild(el); mesh.material = hueco; VIVO.lista.push({ mesh, el, w, h });
  };
  const iframe = (url, w, h) => { const f = document.createElement('iframe'); f.src = url; f.setAttribute('allowtransparency', 'true'); f.tabIndex = -1;
    f.style.border = '0'; f.style.background = 'transparent'; f.style.width = w + 'px'; f.style.height = h + 'px'; return f; };
  if (VIVO.p2) marco(PANT.tv, iframe(VIVO.p2, 1920, 1043), 1920, 1043);
  if (VIVO.p3) PANT.vert.forEach(m => marco(m, iframe(VIVO.p3, 720, 1280), 720, 1280));      // tablero en vertical (720x1280)
  PANT.h42.forEach(m => {                                     // la transmision: esta vista (copiada cada pocos cuadros) + el GC encima
    const caja = document.createElement('div'); caja.style.background = '#000'; caja.style.overflow = 'hidden';
    const c = document.createElement('canvas'); c.width = 384; c.height = 216; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; caja.appendChild(c);
    if (VIVO.gc){ const f = iframe(VIVO.gc, 1920, 1080); f.style.position = 'absolute'; f.style.left = '0'; f.style.top = '0';
      f.style.transform = 'scale(' + (640 / 1920) + ')'; f.style.transformOrigin = '0 0'; caja.appendChild(f);
      // el GC va ENCIMA de la transmision: su fondo tiene que ser transparente (Cote, rev 198: se veia el GC sobre negro).
      // Ojo: si la pagina del GC dice color-scheme "dark" y esta no, el navegador le pinta un fondo opaco detras;
      // por eso se iguala el color-scheme, ademas de quitarle el fondo a html y body.
      const transparente = () => { try { const d = f.contentDocument; if (!d || !d.body) return;
        const cs = getComputedStyle(document.documentElement).colorScheme || 'normal';
        [d.documentElement, d.body].forEach(e => e.style.setProperty('background', 'transparent', 'important'));
        d.documentElement.style.setProperty('color-scheme', cs, 'important'); } catch (e) {} };
      f.addEventListener('load', () => { transparente(); setTimeout(transparente, 1000); setTimeout(transparente, 4000); }); }
    VIVO.feeds.push(c.getContext('2d')); marco(m, caja, 640, 360);
  });
}
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Vector3();
function moverPantallasVivo(cv){
  if (VIVO.feeds.length && ++VIVO.cuadro % 3 === 0){            // copia de la transmision para las pantallas de 42"
    VIVO.feeds.forEach(x => { x.fillStyle = '#000'; x.fillRect(0, 0, 384, 216); x.drawImage(renderer.domElement, 0, 0, 384, 216); });
  }
  const W = cv.clientWidth, H = cv.clientHeight, ox = cv.offsetLeft, oy = cv.offsetTop;
  VIVO.lista.forEach(v => {
    const g = v.mesh.geometry.parameters, w2 = g.width / 2, h2 = g.height / 2, pts = [];
    _n.set(0, 0, 1).transformDirection(v.mesh.matrixWorld); v.mesh.getWorldPosition(_c);
    let ver = _n.dot(_v.copy(camera.position).sub(_c)) > 0;     // de frente a la camara
    for (const [x, y] of [[-w2, h2], [w2, h2], [w2, -h2], [-w2, -h2]]){
      if (!ver) break;
      _v.set(x, y, 0).applyMatrix4(v.mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      if (_v.z > -0.05){ ver = false; break; }                  // detras de la camara
      _v.applyMatrix4(camera.projectionMatrix);
      pts.push([ox + (_v.x + 1) / 2 * W, oy + (1 - _v.y) / 2 * H]);
    }
    if (!ver){ v.el.style.display = 'none'; return; }
    v.el.style.display = '';
    v.el.style.transform = homografia(v.w, v.h, pts);
  });
}
// Transformacion CSS que lleva el rectangulo (0,0)-(w,h) a los 4 puntos de la pantalla vista por la camara
function homografia(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]){
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return 'matrix3d(' + [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].join(',') + ')';
}

try {
  const cv = document.getElementById('cv3dgl');
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !(TOMA && TELEFONO), alpha: true, preserveDrawingBuffer: VIVO.activo && !TOMA, powerPreference: TOMA ? 'low-power' : 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
  renderer.shadowMap.enabled = !TOMA; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (TOMA){ try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software/i.test(n)){ LIVIANO.k = 0.75; LIVIANO.soft = true; } } catch (e) {} }
  camera = new THREE.PerspectiveCamera(52, 16 / 9, TOMA ? 4.5 : 0.1, 400);   // en la toma, lo que está a menos de 4,5 m de la cámara no se dibuja
  const marcas = [];
  function marcar(ids){                                                // destello suave sobre los focos del grupo elegido en la Mesa
    marcas.forEach(m => { scene.remove(m); }); marcas.length = 0;
    focos.filter(f => ids.includes(f.g.id)).forEach(f => { const p = f.pos, cerca = f.def.columna != null;
      const m = halo(cerca ? Math.max(-5.0, Math.min(5.0, p[0])) : p[0], cerca ? 3.9 : p[1], cerca ? 0.6 : p[2] + 0.3, 2.4, 2.4, 0xffe9a8, 0.95); m.renderOrder = 20; m.material.depthTest = false; marcas.push(m); });
    const t0 = performance.now();
    (function apagar(){ const t = (performance.now() - t0) / 1500, k = 1 - t; marcas.forEach(m => m.material.opacity = Math.max(0, 0.95 * (0.55 + 0.45 * Math.cos(t * Math.PI * 4)) * Math.min(1, k * 3)));   /* dos pulsos en 1,5 s */ V.forzar = true;
      if (k > 0) requestAnimationFrame(apagar); else { marcas.forEach(m => scene.remove(m)); marcas.length = 0; V.forzar = true; } })();
  }
  window.Vista3D = { ok: true, render, focos, PERSONA, marcar };                    // focos: para revisar desde la consola
  document.getElementById('vista').classList.add('gl');
  try { V.sucio = true; } catch (e) {}
} catch (e) {
  console.warn('Vista 3D realista no disponible, se usa la vista simple:', e);
}
