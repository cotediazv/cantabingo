// Puerta de ruido + efecto de tono (prueba del conejo que habla). Corre en el hilo de audio.
class Voz extends AudioWorkletProcessor {
  constructor(o) {
    super();
    var p = o.processorOptions;
    this.r = Math.pow(2, p.semitonos / 12); this.umbral = p.umbral; this.efecto = true; this.hablando = false;
    this.N = 8192; this.buf = new Float32Array(this.N); this.w = 0;
    this.V = Math.round(0.045 * sampleRate); this.f = 0;
    this.e = 0; this.aE = Math.exp(-1 / (0.005 * sampleRate)); this.gan = 0; this.hold = 0;
    this.aA = 1 - Math.exp(-1 / (0.003 * sampleRate)); this.aR = 1 - Math.exp(-1 / (0.060 * sampleRate));
    this.holdN = Math.round(0.15 * sampleRate); this.abierta = false; this.cuenta = 0; this.max = -100;
    var self = this;
    this.port.onmessage = function (m) {
      if (m.data.umbral != null) self.umbral = m.data.umbral;
      if (m.data.efecto != null) self.efecto = m.data.efecto;
      if (m.data.hablando != null) self.hablando = m.data.hablando;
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
    for (var n = 0; n < x.length; n++) {
      this.e = this.aE * this.e + (1 - this.aE) * x[n] * x[n];
      var db = 10 * Math.log10(this.e + 1e-12); if (db > this.max) this.max = db;
      if (this.hablando && db > this.umbral) { this.abierta = true; this.hold = this.holdN; }
      else if (!this.hablando || db < this.umbral - 4) { if (this.hold > 0 && this.hablando) this.hold--; else this.abierta = false; }
      this.gan += ((this.abierta ? 1 : 0) - this.gan) * (this.abierta ? this.aA : this.aR);
      var s = x[n] * this.gan;
      this.buf[this.w] = s;
      var v = s;
      if (this.efecto) {
        this.f -= (this.r - 1) / this.V; this.f -= Math.floor(this.f);
        var f2 = (this.f + 0.5) % 1;
        v = this.leer(1 + this.f * this.V) * Math.sin(Math.PI * this.f) + this.leer(1 + f2 * this.V) * Math.sin(Math.PI * f2);
      }
      for (var k = 0; k < y.length; k++) y[k][n] = v;
      this.w = (this.w + 1) % this.N;
    }
    if (++this.cuenta >= 8) { this.port.postMessage({ db: this.max, abierta: this.abierta }); this.cuenta = 0; this.max = -100; }
    return true;
  }
}
registerProcessor('voz', Voz);
