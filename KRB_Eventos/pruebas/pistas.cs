using System; using System.IO; using System.Text; using System.Collections.Generic;
// Pista equivocada y reinicio (Code 0, 7 dic). Click sintetico de 1230 Hz en la hora de cada golpe de las grillas reales del programa
// (archivo con lineas «id ms,ms,...» en el orden del show; las pistas con su audio no van al repositorio), con voz sintetica sobre las
// cuentas. Uso: mono pistas.exe grillas.txt escenario p [q|hueco] [fr]
//   equivocada p q : se espera q y suena p (desde su cuenta, 25 s)
//   reinicio p h   : suena p 40 s, se para h segundos y p de nuevo desde el comienzo (antes de su cuenta hay 1,3 s sin click, como
//                    en las pistas: la que menos tiene es DSB, 1,26 s)
//   corte p        : suena p 40 s, 3 s sin click (cable) y sigue p donde iba
//   otra p q       : suena p 40 s, se para 3 s y parte q desde el comienzo (1,3 s antes de su cuenta)
//   coincide p     : como reinicio, pero la cuenta nueva cae justo donde iban los golpes (8 ms despues)
//   tecla p        : como coincide y, 4 s antes del final, el operador toca p en el panel
// Variable VOZ: nivel de la voz sobre las cuentas (0,10 por defecto; con 0,15 la voz ya corre los golpes de la cuenta mas de 30 ms).
// Imprime: FIN <pista> <golpes> <grilla 1/0> <aviso> y ESP <pista> <golpes>.
class T {
  static void Main(string[] a) {
    KRB.Bitacora.Carpeta = ""; KRB.Web.Root = Path.GetTempPath();
    string vz = Environment.GetEnvironmentVariable("VOZ"); double VOZ = vz != null ? double.Parse(vz, System.Globalization.CultureInfo.InvariantCulture) : 0.10;
    var inv = System.Globalization.CultureInfo.InvariantCulture;
    List<string> ids = new List<string>(); Dictionary<string, double[]> G = new Dictionary<string, double[]>();
    StringBuilder pr = new StringBuilder();
    foreach (string l0 in File.ReadAllLines(a[0])) { string l = l0.Trim(); if (l == "") continue; string[] q = l.Split(' ');
      List<double> g = new List<double>(); foreach (string z in q[1].Split(',')) g.Add(int.Parse(z) / 1000.0); ids.Add(q[0]); G[q[0]] = g.ToArray();
      pr.Append("MIX|" + q[0] + "|" + q[0] + "|0\nGRID|" + q[1] + "\n");
      foreach (int c in new int[] { 1, 9, 33 }) pr.Append("CUE|g|" + c + "|0|" + q[0] + "@" + c + "\n/api/efecto?todos=off\n"); }
    KRB.Click.CargarPrograma(pr.ToString(), false);
    string esc = a[1], p = a[2]; int fr = a.Length > 4 ? int.Parse(a[4]) : 1024;
    List<double> clk = new List<double>(); string espMix = p; double espT0 = 1.0, tecla = -1; List<double[]> voz = new List<double[]>();
    Func<string, double, double, int> sumar = (id, t0, hasta) => { int n = 0; foreach (double g in G[id]) { if (g > hasta) break; clk.Add(t0 + g); n++; } return n; };
    voz.Add(new double[] { 0.4, 3.2 });
    if (esc == "equivocada") { KRB.Click.Armar(a[3]); sumar(p, 1.0, 25); }
    else {
      KRB.Click.Armar(p); sumar(p, 1.0, 40); double tL = clk[clk.Count - 1], t2;
      if (esc == "corte") { foreach (double g in G[p]) if (1.0 + g > tL + 3 && g <= 65) clk.Add(1.0 + g); espT0 = 1.0; }
      else {
        if (esc == "reinicio") t2 = tL + double.Parse(a[3], inv) + 1.3;
        else if (esc == "otra") { t2 = tL + 3 + 1.3; espMix = a[3]; }
        else { double e = 0; foreach (double g in G[p]) if (1.0 + g > tL + 1.5) { e = 1.0 + g; break; } t2 = e + 0.008; }
        sumar(espMix, t2, 25); espT0 = t2; voz.Add(new double[] { t2 - 0.6, t2 + 2.0 });
        if (esc == "tecla") tecla = t2 + 21;
      }
    }
    double fin = clk[clk.Count - 1] + 0.25; int esp = 0; foreach (double g in G[espMix]) if (espT0 + g <= fin && (esc != "corte" || true)) esp++;
    int rate = 44100; short[] buf = new short[fr * 2]; double base0 = 10000, tt = 0, ph = 0; int kc = 0; Random rnd = new Random(7); bool tocada = false;
    while (tt < fin) {
      for (int i = 0; i < fr; i++) {
        double ts = tt + i / (double)rate, x = 0;
        while (kc + 1 < clk.Count && clk[kc + 1] <= ts) kc++;
        double fa = ts - clk[kc]; if (fa >= 0 && fa < 0.012) x += 0.6 * Math.Sin(2 * Math.PI * 1230 * fa) * (1 - fa / 0.012);
        foreach (double[] v in voz) if (ts >= v[0] && ts < v[1]) {
          double f0 = 190 + 60 * Math.Sin(2 * Math.PI * 0.7 * ts); ph += 2 * Math.PI * f0 / rate;
          double sil = Math.Sin(2 * Math.PI * 4.3 * ts + 1.5 * Math.Sin(2 * Math.PI * 0.9 * ts)), env = sil > 0 ? sil * sil : 0, s = 0, w = 0;
          for (int h = 1; h <= 22; h++) { double fh = h * f0, wh = 1.0 / h + 0.9 * Math.Exp(-Math.Pow((fh - 1200) / 350, 2)); s += wh * Math.Sin(h * ph); w += wh; }
          x += VOZ * env * s / w * 3; if ((ts * 1.3) % 1 < 0.09) x += 0.5 * VOZ * (rnd.NextDouble() * 2 - 1);
        }
        buf[i * 2] = (short)Math.Max(-32767, Math.Min(32767, x * 32767)); buf[i * 2 + 1] = 0;
      }
      tt += fr / (double)rate; KRB.Click.Procesar(buf, fr, 2, rate, base0 + tt);
      if (tecla > 0 && !tocada && tt >= tecla) { tocada = true; KRB.Click.Armar(p); }
    }
    string j = KRB.Click.Json(); int g0 = j.IndexOf("\"golpes\":") + 9, m0 = j.IndexOf("\"mix\":\"") + 7, a0 = j.IndexOf("\"aviso\":\"") + 9;
    string av = j.Substring(a0, j.IndexOf('"', a0) - a0); av = av == "" ? "-" : av.Split('|')[0];
    Console.WriteLine("FIN " + j.Substring(m0, j.IndexOf('"', m0) - m0) + " " + j.Substring(g0, j.IndexOf(',', g0) - g0) + " " + (j.Contains("\"grilla\":true") ? 1 : 0) + " " + av);
    Console.WriteLine("ESP " + espMix + " " + esp);
  }
}
