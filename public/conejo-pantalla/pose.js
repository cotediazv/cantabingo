// Hacia dónde mira El Turbo (Cote, 27 dic: «botón como de que se ponga de costado al costado derecho, costado izquierdo, que
// mire para abajo, que mire para arriba, que mire para el centro»). Lo usan la pantalla (/conejo-pantalla/) y la vista previa
// del celular (/conejo-prueba/), para que el conejo se vea igual en los dos. Simple, con las capas que ya hay (572x1000):
// - la cabeza (todo lo que está sobre el cuello) se dibuja aparte: de costado se inclina un poco hacia ese lado y se angosta;
// - los ojos y la boca se corren dentro del visor hacia donde mira (se tapan los ojos dibujados y se vuelven a poner corridos);
// - el cuerpo se ladea un poco hacia ese lado.
// Solo JavaScript de 2019 (iPhone y Android antiguos).
(function () {
  var CUELLO = { x: 286, y: 505 }; // base del casco, en píxeles de las capas
  var OJOS = [{ x: 217, y: 365, rx: 34, ry: 40 }, { x: 354, y: 363, rx: 34, ry: 40 }];
  var BOCA = { x: 286, y: 425, rx: 72, ry: 34 };
  var VISOR = 'rgb(9,10,14)';
  // lado: ladeo del cuerpo (grados); cab: inclinación de la cabeza (grados); ax: ancho de la cabeza; fx, fy: ojos y boca (px)
  var POSES = {
    centro: { lado: 0, cab: 0, ax: 1, fx: 0, fy: 0 },
    der: { lado: 2.5, cab: 4, ax: 0.92, fx: 42, fy: 2 },
    izq: { lado: -2.5, cab: -4, ax: 0.92, fx: -42, fy: 2 },
    arriba: { lado: 0, cab: 0, ax: 1, fx: 0, fy: -26 },
    abajo: { lado: 0, cab: 0, ax: 1, fx: 0, fy: 22 }
  };
  function nueva() { return { lado: 0, cab: 0, ax: 1, fx: 0, fy: 0 }; }
  // Acerca la pose actual a la pedida (k entre 0 y 1 por cuadro), para que gire suave
  function acercar(p, mira, k) {
    var o = POSES[mira] || POSES.centro;
    for (var c in o) if (o.hasOwnProperty(c)) p[c] += (o[c] - p[c]) * k;
    return p;
  }
  // Los ojos recortados de la capa del cuerpo, con borde suave, para ponerlos corridos
  var cacheOjos = [];
  function ojosDe(img) {
    for (var i = 0; i < cacheOjos.length; i++) if (cacheOjos[i].img === img) return cacheOjos[i].c;
    var c = null;
    try {
      c = document.createElement('canvas'); c.width = 572; c.height = 1000;
      var g = c.getContext('2d'), s = img.naturalWidth / 572 || 1;
      for (var j = 0; j < OJOS.length; j++) { // cada ojo en su lienzo (el recorte suave borra todo lo de afuera)
        var o = OJOS[j], w = o.rx * 2, h = o.ry * 2, u = document.createElement('canvas'); u.width = w; u.height = h;
        var ug = u.getContext('2d');
        ug.drawImage(img, (o.x - o.rx) * s, (o.y - o.ry) * s, w * s, h * s, 0, 0, w, h);
        ug.globalCompositeOperation = 'destination-in';
        ug.translate(o.rx, o.ry); ug.scale(1, o.ry / o.rx);
        var gr = ug.createRadialGradient(0, 0, 0, 0, 0, o.rx);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.75, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ug.fillStyle = gr; ug.fillRect(-o.rx, -o.rx, o.rx * 2, o.rx * 2);
        g.drawImage(u, o.x - o.rx, o.y - o.ry);
      }
    } catch (x) { c = null; }
    cacheOjos.push({ img: img, c: c });
    return c;
  }
  function tapa(g, x, y, rx, ry) { // mancha del color del visor, con borde suave
    g.save(); g.translate(x, y); g.scale(1, ry / rx);
    var gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, VISOR); gr.addColorStop(0.85, VISOR); gr.addColorStop(1, 'rgba(9,10,14,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // El cuerpo bajo el cuello (g ya está en píxeles de las capas: 572x1000)
  function cuerpo(g, img) {
    g.save(); g.beginPath(); g.moveTo(195, CUELLO.y - 6); g.lineTo(377, CUELLO.y - 6); g.lineTo(480, 530); g.lineTo(672, 530); g.lineTo(672, 1100); g.lineTo(-100, 1100); g.lineTo(-100, 530); g.lineTo(92, 530); g.closePath(); g.clip(); g.drawImage(img, 0, 0, 572, 1000); g.restore();
  }
  // La cabeza con su pose: img es la capa del cuerpo (de ahí sale la cabeza), boca y parpadeo son capas encima (o null)
  function cabeza(g, img, p, boca, parpadeo) {
    g.save();
    g.translate(CUELLO.x, CUELLO.y); g.rotate(p.cab * Math.PI / 180); g.scale(p.ax, 1); g.translate(-CUELLO.x, -CUELLO.y);
    g.beginPath(); g.moveTo(-100, -100); g.lineTo(672, -100); g.lineTo(672, 400); g.lineTo(486, 400); g.lineTo(450, 470); g.lineTo(400, CUELLO.y); g.lineTo(172, CUELLO.y); g.lineTo(122, 470); g.lineTo(86, 400); g.lineTo(-100, 400); g.closePath(); g.clip(); // solo el casco (sin la sombra de los hombros)
    g.drawImage(img, 0, 0, 572, 1000);
    var corre = Math.abs(p.fx) > 0.5 || Math.abs(p.fy) > 0.5, ojos = corre ? ojosDe(img) : null;
    if (ojos) {
      for (var i = 0; i < OJOS.length; i++) tapa(g, OJOS[i].x, OJOS[i].y, OJOS[i].rx + 12, OJOS[i].ry + 10);
      tapa(g, BOCA.x, BOCA.y, BOCA.rx, BOCA.ry);
      g.drawImage(ojos, p.fx, p.fy);
    } else { p = { fx: 0, fy: 0 }; }
    if (boca) g.drawImage(boca, p.fx, p.fy, 572, 1000);
    if (parpadeo) g.drawImage(parpadeo, p.fx, p.fy, 572, 1000);
    g.restore();
  }
  window.ConejoPose = { POSES: POSES, nueva: nueva, acercar: acercar, cuerpo: cuerpo, cabeza: cabeza, MIRAS: ['der', 'izq', 'arriba', 'abajo', 'centro'] };
})();
