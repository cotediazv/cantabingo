// Puerta de ruido + efecto de tono (prueba del conejo que habla). Corre en el hilo de audio.
class Voz extends AudioWorkletProcessor {
  constructor(o) {
    super();
    var p = o.processorOptions;
    this.r = Math.pow(2, p.semitonos / 12); this.umbral = p.umbral; this.efecto = true; this.hablando = false;
    this.N = 8192; this.buf = new Float32Array(this.N); this.w = 0;
    this.V = Math.round(0.030 * sampleRate); this.f = 0; // ventana del cambio de tono: 30 ms (antes 45; Cote por Code 0, 24 dic: menos retraso)
    this.e = 0; this.aE = Math.exp(-1 / (0.005 * sampleRate)); this.gan = 0; this.hold = 0;
    this.aA = 1 - Math.exp(-1 / (0.003 * sampleRate)); this.aR = 1 - Math.exp(-1 / (0.060 * sampleRate));
    // Anti-eco (Cote por Code 0, 24 dic: «se escuchaba mi voz repetida y empezaba a procesarla de nuevo y de nuevo»).
    // Al conectar con la tele, el celular manda un pitido corto (sonda) y de su vuelta se aprende con qué retraso (80 ms a 1 s)
    // y con cuánta fuerza vuelve a entrar lo que se manda (correlación de la potencia que entra con la mandada, por retraso).
    // Lo aprendido queda guardado en el celular (previo) y protege desde el primer momento la vez siguiente. Al hablar se resta
    // el eco esperado a lo que entra y la puerta abre solo si lo que queda (la voz directa) supera al eco esperado en
    // «eco − 20» dB. Sin nada aprendido ni guardado, protección prudente: lo mandado de 80 ms a 1 s antes, 6 dB más bajo.
    this.eco = p.eco != null ? p.eco : 7; // 0 = apagado; Suave 4, Medio 7, Fuerte 10 (lo que queda sin el eco debe superar al eco esperado en eco − 20 dB)
    this.L = Math.ceil(sampleRate / 128) + 2; this.hist = new Float32Array(this.L); this.hi = 0; // nivel mandado por bloque
    this.dMin = Math.round(0.08 * sampleRate / 128); // el eco no vuelve antes de 80 ms (red + búfer + parlante)
    this.dMax = this.L - 2; this.quieto = 0; // bloques con el botón suelto
    // por retraso: sumas para la correlación entre lo que entra (potencia) y lo que se mandó (potencia) en los momentos limpios
    this.sMS = new Float64Array(this.L); this.sSS = new Float64Array(this.L); this.sS = new Float64Array(this.L); this.sMM = 0; this.sM = 0; this.n = 0;
    for (var h = 0; h < this.L; h++) this.hist[h] = -100;
    this.dEco = 0; this.cEco = -60; this.bloqueo = false; this.sonda = 0; this.sondaN = 0; this.sondaVive = 0; this.ecoS = 0; this.caida = Math.exp(-128 / (0.04 * sampleRate)); this.vistos = 0; this.ancho = Math.round(0.02 * sampleRate / 128);
    this.holdN = Math.round(0.15 * sampleRate); this.abierta = false; this.cuenta = 0; this.max = -100;
    var self = this;
    this.port.onmessage = function (m) {
      if (m.data.umbral != null) self.umbral = m.data.umbral;
      if (m.data.eco != null) self.eco = m.data.eco;
      if (m.data.efecto != null) self.efecto = m.data.efecto;
      if (m.data.hablando != null) self.hablando = m.data.hablando;
      if (m.data.previo && m.data.previo.c > -45 && self.cEco <= -45) { self.cEco = Math.min(0, m.data.previo.c); self.dEco = Math.max(self.dMin, Math.min(self.dMax, Math.round(m.data.previo.ms * sampleRate / 128000))); } // lo aprendido la vez anterior
      if (m.data.sonda && !self.hablando) { self.sonda = Math.round(0.6 * sampleRate); self.sondaN = 0; self.sondaVive = Math.ceil(0.6 * sampleRate / 128) + self.L; self.n = 0; self.sM = 0; self.sMM = 0; for (var q = 0; q < self.L; q++) { self.sMS[q] = 0; self.sSS[q] = 0; self.sS[q] = 0; } } // pitido de 0,6 s; se aprende hasta 1 s después
    };
  }
  leer(d) {
    var p = this.w - d; while (p < 0) p += this.N;
    var i = Math.floor(p), t = p - i;
    return this.buf[i % this.N] * (1 - t) + this.buf[(i + 1) % this.N] * t;
  }
  process(ins, outs) {
    var x = ins[0] && ins[0][0], y = outs[0];
    if (!x) return true;
    // eco esperado en este bloque (potencia): lo mandado en el retraso del eco (±20 ms) más el acople
    // ya se sabe cómo vuelve el eco (o que no vuelve) después de 0,3 s de momentos limpios con algo mandado antes
    var sabe = this.vistos > 0.3 * sampleRate / 128;
    var L = this.L, ecoE = 0, c0 = this.cEco, d0 = this.dEco;
    var prudente = !sabe && c0 <= -45; // sin nada aprendido ni guardado
    if (this.eco > 0) {
      var esp = -100, a0 = prudente ? this.dMin : Math.max(this.dMin, d0 - this.ancho), a1 = prudente ? this.dMax : Math.min(this.dMax, d0 + this.ancho);
      if (prudente || c0 > -45) for (var d = a0; d <= a1; d++) { var v0 = this.hist[(this.hi - d + L) % L]; if (v0 > esp) esp = v0; }
      ecoE = esp > -60 ? Math.pow(10, (esp + (prudente ? -6 : c0)) / 10) : 0; // sin nada aprendido: prudente, −6 dB
    }
    // el eco no se corta de golpe (la sala resuena y el retraso aprendido puede errar unos ms): cae en unos 40 ms
    this.ecoS = Math.max(ecoE, this.ecoS * this.caida); if (this.ecoS < 1e-10) this.ecoS = 0; ecoE = this.ecoS;
    var ecoDb = 10 * Math.log10(ecoE + 1e-12), umb = Math.max(this.umbral, ecoE > 0 ? ecoDb + this.eco - 20 : -100);
    this.bloqueo = umb > this.umbral;
    var sumX = 0;
    var sumS = 0;
    for (var n = 0; n < x.length; n++) {
      sumX += x[n] * x[n];
      this.e = this.aE * this.e + (1 - this.aE) * x[n] * x[n];
      var db = 10 * Math.log10(this.e + 1e-12); if (db > this.max) this.max = db;
      var dd = ecoE > 0 ? 10 * Math.log10(Math.max(this.e - ecoE, 1e-12)) : db; // lo que entra, sin el eco esperado
      db = dd;
      if (this.hablando && db > umb) { this.abierta = true; this.hold = this.holdN; }
      else if (!this.hablando || db < umb - 4) { if (this.hold > 0 && this.hablando) this.hold--; else this.abierta = false; }
      this.gan += ((this.abierta ? 1 : 0) - this.gan) * (this.abierta ? this.aA : this.aR);
      var s = x[n] * this.gan;
      this.buf[this.w] = s;
      var v = s;
      if (this.efecto) {
        this.f -= (this.r - 1) / this.V; this.f -= Math.floor(this.f);
        var f2 = (this.f + 0.5) % 1;
        v = this.leer(1 + this.f * this.V) * Math.sin(Math.PI * this.f) + this.leer(1 + f2 * this.V) * Math.sin(Math.PI * f2);
      }
      if (this.sonda > 0) { // pitido de calibración: 10 tramos de 60 ms prendidos o apagados según un patrón fijo (no se
        // confunde con ningún ritmo), tono que sube de 600 a 1800 Hz, con bordes suaves de 5 ms
        var ts = this.sondaN / sampleRate, tramo = Math.floor(ts / 0.06), en = ts - tramo * 0.06;
        var pr = [1, 1, 0, 1, 0, 0, 1, 0, 1, 1][tramo] || 0, borde = Math.min(1, en / 0.005, (0.06 - en) / 0.005);
        v += 0.15 * pr * borde * Math.sin(2 * Math.PI * (600 * ts + 2000 * ts * ts)); this.sonda--; this.sondaN++;
      }
      sumS += v * v; // lo que de verdad sale (con el efecto)
      for (var k = 0; k < y.length; k++) y[k][n] = v;
      this.w = (this.w + 1) % this.N;
    }
    var mic = 10 * Math.log10(sumX / x.length + 1e-12);
    // con el botón apretado no se aprende (si se aprieta durante el pitido, se deja de aprender)
    this.quieto = !this.hablando ? this.quieto + 1 : 0;
    // se aprende solo del pitido (una señal conocida, mandada con el botón suelto): con la voz o con sonidos que se repiten en
    // el local (música, pitidos) la correlación puede engañar
    if (this.sondaVive > 0) this.sondaVive--;
    if (this.sondaVive > 0 && this.quieto > 0) {
      // regresión por retraso: lo que entra = fondo + acople × lo mandado en ese retraso. El retraso con la correlación más
      // alta (ya sin el fondo: música, gente) es el camino del eco y la pendiente es el acople.
      var pm = sumX / x.length, mejor = 0, dm = 0, gm = 0;
      this.n++; this.sM += pm; this.sMM += pm * pm;
      var vm = this.sMM - this.sM * this.sM / this.n;
      for (var d2 = this.dMin; d2 <= this.dMax; d2++) {
        var hd = this.hist[(this.hi - d2 + L) % L], ps = hd > -60 ? Math.pow(10, hd / 10) : 0; // solo lo que de verdad se mandó
        this.sMS[d2] += pm * ps; this.sSS[d2] += ps * ps; this.sS[d2] += ps;
        var vs = this.sSS[d2] - this.sS[d2] * this.sS[d2] / this.n, cv = this.sMS[d2] - this.sM * this.sS[d2] / this.n;
        var c = vs > 0 && vm > 0 ? cv / Math.sqrt(vs * vm) : 0;
        if (c > mejor) { mejor = c; dm = d2; gm = cv / vs; }
      }
      this.vistos++;
      // se cambia lo aprendido solo con una correlación clara; si no, queda lo último claro (o «sin eco» si nunca hubo)
      // (para reemplazar un eco ya aprendido o guardado hace falta más: 0,3 s de datos y una correlación muy clara,
      // porque la voz repite su ritmo y con pocos datos puede parecer eco en otro retraso)
      var basta = this.cEco <= -45 ? 0.7 : (this.vistos > 0.3 * sampleRate / 128 ? 0.8 : 2);
      // un eco no vuelve más fuerte de lo que salió: sobre +1,5 dB es otro sonido del local que coincidió (se descarta)
      if (mejor > basta && gm > 0 && gm < 1.4) { this.cEco = Math.min(0, 10 * Math.log10(gm)); this.dEco = dm; }
    }
    this.hist[this.hi] = 10 * Math.log10(sumS / x.length + 1e-12); this.hi = (this.hi + 1) % L; // nivel de lo mandado
    if (++this.cuenta >= 8) { this.port.postMessage({ db: this.max, aprendido: this.cEco > -45, abierta: this.abierta, eco: this.bloqueo, acople: Math.round(this.cEco), ecoMs: Math.round(this.dEco * 128000 / sampleRate) }); this.cuenta = 0; this.max = -100; }
    return true;
  }
}
registerProcessor('voz', Voz);
