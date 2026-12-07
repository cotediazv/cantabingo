/* LUCES DE EVENTOS KRB · MOTOR DE LUCES EN JAVASCRIPT (Code 4, 6 dic)
   Copia linea por linea de lo que calcula los 512 canales en krb_eventos.ps1 (clase KRB.Dmx y las rutas /api/set, /api/efecto,
   /api/escena, /api/apagar, /api/master y /api/dj de KRB.Web), para el simulador. No tiene logica propia: si cambia el motor
   en krb_eventos.ps1, hay que cambiar esto igual (la prueba prueba-simulador.js compara canal por canal contra el motor real).
   Lo que el show no usa no esta: golpes de la musica (Ritmo), silencio entre canciones, cabezas tomadas, juegos.
   El tiempo es virtual (segundos): paso(t) avanza el motor hasta t. */
(function (raiz) {
  'use strict';
  // Math.Round de C# redondea al par en los .5 (MidpointRounding.ToEven); Math.round de JS no.
  function redondear(v) { var f = Math.floor(v), d = v - f; if (d > 0.5) return f + 1; if (d < 0.5) return f; return f % 2 === 0 ? f : f + 1; }
  function byte(v) { v = redondear(v); return v < 0 ? 0 : v > 255 ? 255 : v; }
  // Arg(query, "x"): los valores del motor vienen sin codificar salvo el nombre de /api/dj
  function args(q) { var o = {}; (q || '').split('&').forEach(function (p) { if (!p) return; var i = p.indexOf('='); var k = i < 0 ? p : p.slice(0, i), v = i < 0 ? '' : p.slice(i + 1);
    try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) {} if (!(k in o)) o[k] = v; }); return o; }
  function num(s, def) { var v = parseFloat(s); return s == null || isNaN(v) ? def : v; }
  function enteros(s) { var r = []; (s || '').split(',').forEach(function (x) { var c = parseInt(x, 10); if (!isNaN(c) && /^\s*-?\d+\s*$/.test(x)) r.push(c); }); return r; }
  function reales(s, n, def) { var p = (s || '').split(','), r = []; for (var i = 0; i < n; i++) r.push(i < p.length ? num(p[i], def) : def); return r; }

  function Motor(conf) {
    var M = this;
    var cur = new Float64Array(513), tgt = new Float64Array(513), rate = new Float64Array(513);
    var efectos = new Map(), ahora = 0, conEfectos = new Uint8Array(513);
    M.frame = new Uint8Array(513);
    M.Master = 1; M.MasterCh = []; M.MinPaso = 0.35;
    M.djEscena = -1; M.djGrupo = ''; M.djUltApagar = false;
    M.SinVerde = !(conf.reglas && conf.reglas.sin_verde === false);
    // ---- CargarCandados (las lineas las arma krb_eventos.ps1 desde luces.json; aqui igual) ----
    var fc = [], fv = [], pc = [], rc = [], frc = [], frv = [], cc = [], cv = [], ca = [];
    // modelos de los equipos (7.o campo en el motor real): off del estrobo, canales de salto, lampara y verde de la rueda
    var Salto = new Uint8Array(513), OffDe = new Uint8Array(513), lc = [], lon = [], loff = [], rv = [];
    M.LamparaApagada = false;
    var bl = [255, 140, 60, 255]; if (conf.colores && conf.colores.blanco_calido) { var b = conf.colores.blanco_calido; bl = [b.r, b.g, b.b, b.w]; }
    var seg = (conf.seguir && conf.seguir.grupos) || [];
    conf.grupos.forEach(function (g) {
      var b0 = g.direccion - 1, ch = g.canales || {};
      Object.keys(g.fijos || {}).forEach(function (c) { fc.push(b0 + parseInt(c, 10)); fv.push(g.fijos[c]); });
      if (g.dimmer_pleno && ch.dimmer) pc.push(b0 + ch.dimmer);
      if (g.estrobo_valores && g.estrobo_valores.off != null && ch.strobe) OffDe[b0 + ch.strobe] = Math.max(0, Math.min(255, g.estrobo_valores.off));
      ['rueda', 'gobo', 'prisma', 'prisma_giro'].forEach(function (k) { if (ch[k]) Salto[b0 + ch[k]] = 1; });
      if (g.lampara && g.lampara.canal) { lc.push(b0 + g.lampara.canal); lon.push(g.lampara.on); loff.push(g.lampara.off); }
      if (g.rueda_verde && ch.rueda) rv.push(b0 + ch.rueda, g.rueda_verde.desde, g.rueda_verde.hasta, g.rueda_verde.cambio);
      if (ch.r && ch.g && ch.b) { rc.push(b0 + ch.r, b0 + ch.g, b0 + ch.b); }
      var col = ['r', 'g', 'b', 'w'];
      if (g.id === 'frontales') { if (ch.dimmer) { frc.push(b0 + ch.dimmer); frv.push(255); } for (var k = 0; k < 4; k++) if (ch[col[k]]) { frc.push(b0 + ch[col[k]]); frv.push(bl[k]); } }
      var si = seg.indexOf(g.id);
      if (si >= 0) { for (var k2 = 0; k2 < 4; k2++) if (ch[col[k2]]) { cc.push(b0 + ch[col[k2]]); cv.push(bl[k2]); } if (si < 2 && ch.dimmer) ca.push(b0 + ch.dimmer); }
    });
    // EstroboCh y PlenoCh: krb_eventos.ps1 los saca de luces.json (canal "strobe" y dimmer de los grupos con dimmer_pleno)
    var EstroboCh = [], PlenoCh = [];
    conf.grupos.forEach(function (g) { if (g.canales.strobe) EstroboCh.push(g.direccion - 1 + g.canales.strobe); if (g.dimmer_pleno && g.canales.dimmer) PlenoCh.push(g.direccion - 1 + g.canales.dimmer); });

    M.Set = function (ch, v, fade) {
      if (ch < 1 || ch > 512) return; if (v < 0) v = 0; if (v > 255) v = 255;
      tgt[ch] = v; if (fade <= 0 || Salto[ch]) { cur[ch] = v; rate[ch] = 0; } else rate[ch] = Math.abs(v - cur[ch]) / fade;
    };
    M.Todo = function (v, fade) { for (var i = 1; i <= 512; i++) M.Set(i, v, fade); };
    function poner(frame, c, v) { if (c < 1 || c > 512) return; if (v < 0) v = 0; if (v > 255) v = 255; frame[c] = redondear(v); }
    function enPrevia() { return M.djGrupo === 'Previa'; }                                   // EnPrevia (sin juegos ni momentos en el show)
    function grupoVerde() { return M.djGrupo === 'Verde'; }
    function modoCandado() { if (M.djEscena < 0 || M.djUltApagar) return ''; return M.djGrupo === 'Previa' || M.djGrupo === 'Show' ? M.djGrupo : ''; }

    function aplicarEfectos(frame) {
      var lento = true;                                      // SinJuego: en el show no hay juegos
      efectos.forEach(function (e0, id) {
        var e = e0, t = ahora - e.Inicio, golpes = -1;       // sin golpes de la musica
        if (t < 0) return;                                   // todavia esperando (luz base: parte despues del fundido)
        if (lento && e.Tipo === 'sec' && id !== 'dj-estrobo' && e.Pasos.length > 1) {
          var paso = e.T; if (paso < M.MinPaso) e = { Tipo: e.Tipo, Pasos: e.Pasos, T: M.MinPaso, Fx: e.Fx, Inicio: e.Inicio };
        }
        if (e.Tipo === 'seno') {
          for (var k = 0; k < e.Ch.length; k++) {
            var fase = t / Math.max(0.5, e.Periodo);
            poner(frame, e.Ch[k], e.Centro[k] + e.Amp[k] * Math.sin(2 * Math.PI * (k + 1) * fase));
          }
        } else if (e.Tipo === 'sec' && e.Pasos.length > 0) {
          var n = e.Pasos.length, pos = t / Math.max(0.03, e.T); if (pos < 0) pos = 0;
          var i = Math.floor(pos) % n, j = (i + 1) % n, frac = pos - Math.floor(pos);
          var w = (e.Fx > 0 && frac > 1 - e.Fx) ? (frac - (1 - e.Fx)) / e.Fx : 0;
          var chs = []; var vistos = {};
          e.Pasos.forEach(function (p) { p.forEach(function (v, c) { if (!vistos[c]) { vistos[c] = 1; chs.push(c); } }); });
          chs.forEach(function (c) {
            if (c < 1 || c > 512) return;
            var a = e.Pasos[i].has(c) ? e.Pasos[i].get(c) : frame[c], bb = e.Pasos[j].has(c) ? e.Pasos[j].get(c) : frame[c];
            poner(frame, c, Salto[c] ? a : a + (bb - a) * w);
          });
        }
      });
    }
    function candados(frame) {
      var k; for (k = 0; k < lc.length; k++) frame[lc[k]] = Math.max(0, Math.min(255, M.LamparaApagada ? loff[k] : lon[k]));
      for (k = 0; k < fc.length; k++) { var c = fc[k]; if (c >= 1 && c <= 512) frame[c] = Math.max(0, Math.min(255, fv[k])); }
      for (k = 0; k < pc.length; k++) { if (frame[pc[k]] > 0) frame[pc[k]] = 255; }
      if (M.SinVerde || !grupoVerde()) for (k = 0; k + 2 < rc.length; k += 3) { var r = rc[k], g = rc[k + 1], bb = rc[k + 2]; var m = Math.max(frame[r], frame[bb]); if (frame[g] > m) frame[g] = m; }
      if (M.SinVerde || !grupoVerde()) for (k = 0; k + 3 < rv.length; k += 4) { var cr = rv[k]; if (frame[cr] >= rv[k + 1] && frame[cr] <= rv[k + 2]) frame[cr] = rv[k + 3]; }
      var modo = modoCandado(); if (modo !== 'Previa' && modo !== 'Show') return;
      for (k = 0; k < frc.length; k++) frame[frc[k]] = frv[k];
      for (k = 0; k < cc.length; k++) frame[cc[k]] = cv[k];
      for (k = 0; k < ca.length; k++) frame[ca[k]] = 255;
    }
    // una vuelta del Loop del motor (dt = segundos desde la vuelta anterior)
    function vuelta(dt) {
      var frame = M.frame;
      for (var i = 1; i <= 512; i++) {
        var d = tgt[i] - cur[i];
        if (d !== 0) { var paso = rate[i] * dt; if (rate[i] <= 0 || Math.abs(d) <= paso) cur[i] = tgt[i]; else cur[i] += Math.sign(d) * paso; }
        frame[i] = redondear(cur[i]);
      }
      aplicarEfectos(frame);
      conEfectos.set(frame);
      candados(frame);
      if (M.Master < 0.999) for (var k = 0; k < M.MasterCh.length; k++) { var c = M.MasterCh[k]; if (c >= 1 && c <= 512) frame[c] = redondear(frame[c] * M.Master); }
      if (enPrevia()) { EstroboCh.forEach(function (c) { frame[c] = OffDe[c]; }); PlenoCh.forEach(function (c) { if (frame[c] > 0) frame[c] = 255; }); }
    }
    // Avanza el reloj virtual hasta t, en vueltas de "cada" segundos como el Loop (20 ms y lo que tarda la vuelta)
    M.paso = function (t, cada) {
      cada = cada || 0.02;
      if (t < ahora) t = ahora;
      if (t - ahora > 3) { ahora = t - 3; }                 // un salto grande: los fundidos duran menos de 3 s
      while (ahora + cada < t) { ahora += cada; vuelta(cada); }
      var dt = t - ahora; ahora = t; vuelta(dt);
      return M.frame;
    };
    M.tiempo = function () { return ahora; };
    M.reiniciar = function (t) { cur.fill(0); tgt.fill(0); rate.fill(0); efectos.clear(); M.frame.fill(0); conEfectos.fill(0); ahora = t || 0; M.Master = 1; M.djEscena = -1; M.djGrupo = ''; M.djUltApagar = false; };

    // Luz base: los canales de los efectos quedan en su valor de salida y se quitan todos los efectos menos el indicado (Dmx.Congelar)
    function fijar(c) { if (c < 1 || c > 512) return; cur[c] = conEfectos[c]; tgt[c] = cur[c]; rate[c] = 0; }
    function congelar(menos) {
      var fuera = [];
      efectos.forEach(function (e, id) { if (id === menos) return; fuera.push(id);
        if (e.Tipo === 'seno' && e.Ch) e.Ch.forEach(fijar); else if (e.Pasos) e.Pasos.forEach(function (p) { p.forEach(function (v, c) { fijar(c); }); }); });
      fuera.forEach(function (id) { efectos.delete(id); });
    }
    // ---- rutas de KRB.Web que tocan la salida ----
    M.accion = function (ruta, query) {
      var a = args(query);
      if (ruta === '/api/set') { var f = num(a.f, 0); if (a.d != null) a.d.split(',').forEach(function (par) { var kv = par.split(':'); if (kv.length === 2) { var c = parseInt(kv[0], 10), v = parseInt(kv[1], 10); if (!isNaN(c) && !isNaN(v)) M.Set(c, v, f); } }); return true; }
      if (ruta === '/api/apagar') { efectos.clear(); M.Todo(0, num(a.f, 0)); M.djUltApagar = true; return true; }
      if (ruta === '/api/efecto') {
        var id = a.id != null ? a.id : 'efecto';
        if (id === 'dj-estrobo' && a.off !== '1' && a.todos !== 'off' && enPrevia()) return true;     // Previa sin estrobo
        if (a.todos === 'off') { if (a.congelar === '1') congelar('dj-estrobo'); else efectos.clear(); }
        else if (a.off === '1') efectos.delete(id);
        else {
          var e = { Tipo: a.tipo || '' };
          if (e.Tipo === 'seno') { e.Ch = enteros(a.ch); e.Centro = reales(a.centro, e.Ch.length, 128); e.Amp = reales(a.amp, e.Ch.length, 40); e.Periodo = num(a.periodo, 8); }
          else {
            e.Tipo = 'sec'; e.Pasos = [];
            (a.pasos || '').split('|').forEach(function (paso) { var d2 = new Map(); paso.split(',').forEach(function (par) { var kv = par.split(':'); if (kv.length === 2) { var c = parseInt(kv[0], 10), v = parseInt(kv[1], 10); if (!isNaN(c) && !isNaN(v)) d2.set(c, v); } }); e.Pasos.push(d2); });
            e.T = num(a.t, 0.5); e.Fx = Math.max(0, Math.min(1, num(a.fx, 0)));
          }
          e.Espera = Math.max(0, num(a.espera, 0));
          e.Inicio = ahora + e.Espera; efectos.set(id, e);      // como Dictionary de C#: reemplazar deja la clave en su lugar
        }
        return true;
      }
      if (ruta === '/api/master') { var v2 = num(a.v, -1); if (a.ch != null) M.MasterCh = enteros(a.ch).filter(function (c) { return c >= 1 && c <= 512; }); if (v2 >= 0) M.Master = Math.min(1, v2 / 100); return true; }
      return false;
    };
    M.escena = function (lineas) {
      (lineas || '').split('\n').forEach(function (linea) { var l = linea.trim(); if (!l.length || l.indexOf('/api/escena') === 0) return;
        var q = l.indexOf('?'); M.accion(q >= 0 ? l.slice(0, q) : l, q >= 0 ? l.slice(q + 1) : ''); });
      M.djUltApagar = false;
    };
    // /api/dj?escena=i&nombre=Grupo · titulo  (y PonerDesdeClick, que hace lo mismo sin tocar la intensidad)
    M.dj = function (escena, nombre, desdeClick) {
      M.djEscena = escena; var ix = nombre.indexOf(' · '); M.djGrupo = ix > 0 ? nombre.slice(0, ix) : nombre;
      if (M.djEscena < 0) M.djGrupo = '';
      if (!desdeClick && nombre.indexOf('Standby') !== 0 && M.Master < 0.999) M.Master = 1;
    };
    M.efectos = function () { return Array.from(efectos.keys()); };
  }
  raiz.KRBMotor = Motor;
  if (typeof module !== 'undefined') module.exports = Motor;
})(typeof window !== 'undefined' ? window : this);
