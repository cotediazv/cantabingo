using System; using System.Text;
// Prueba del click con voz encima (pistas definitivas, 7 dic: Cote agrego marcas habladas para los musicos en el canal del click).
// Click sintetico de 1230 Hz (como el de las pistas) con pasos de 20 ms entre golpes (0,50 y 0,52 s, como las pistas reales), voz
// sintetica en el mismo canal (tono que sube y baja con su formante cerca del click, silabas y eses) en frases cortas, sobre la
// cuenta y entre medio, y 2 golpes que no suenan (70 y 71). Uso: mono vozgrilla.exe con|sin [frames] [voz]. con = el programa trae GRID| (la hora de
// cada golpe). Imprime: GOLPES <contados> <reales>, GRILLA <1/0>, y por cada cambio CUE <nombre> <golpe esperado> <error en ms>.
class T {
  static double VOZ = 0.15;   // nivel de la voz: con 0,15 el detector sin grilla ya cuenta 30 golpes de mas (como en las pistas reales)
  static void Main(string[] a) {
    bool con = a.Length > 0 && a[0] == "con"; int fr = a.Length > 1 ? int.Parse(a[1]) : 1024; if (a.Length > 2) VOZ = double.Parse(a[2], System.Globalization.CultureInfo.InvariantCulture);
    KRB.Bitacora.Carpeta = System.IO.Path.GetTempPath(); KRB.Web.Root = System.IO.Path.GetTempPath();
    int rate = 44100, N = 128; double[] g = new double[N]; double t = 1.0;
    for (int k = 0; k < N; k++) { g[k] = t; t += k % 3 == 2 ? 0.52 : 0.50; }
    StringBuilder gr = new StringBuilder();
    for (int k = 0; k < N; k++) gr.Append(k > 0 ? "," : "").Append((int)Math.Round((g[k] - g[0]) * 1000));
    string[] nom = { "A", "B", "C" }; int[] cg = { 9, 72, 120 };
    StringBuilder p = new StringBuilder("MIX|m|Prueba|0\n"); if (con) p.Append("GRID|").Append(gr).Append('\n');
    for (int i = 0; i < 3; i++) p.Append("CUE|g|" + cg[i] + "|0|" + nom[i] + "\n/api/efecto?todos=off\n");
    KRB.Click.CargarPrograma(p.ToString(), false);
    double[][] voz = { new double[] { 0.8, 5.6 }, new double[] { 20, 23 }, new double[] { 33, 36.5 }, new double[] { 47, 50 }, new double[] { 58, 61.5 } };
    Random rnd = new Random(11); double base0 = 7000, tt = 0, ph = 0, ruido = 0; short[] buf = new short[fr * 2]; string antes = ""; int kc = 0;
    int total = (int)((g[N - 1] + 2.5) * rate / fr);
    var inv = System.Globalization.CultureInfo.InvariantCulture;
    for (int b = 0; b < total; b++) {
      for (int i = 0; i < fr; i++) {
        double ts = tt + i / (double)rate, x = 0;
        while (kc + 1 < N && g[kc + 1] <= ts) kc++;
        double fa = ts - g[kc];
        if (ts >= g[0] && fa >= 0 && fa < 0.012 && kc != 69 && kc != 70) x += 0.6 * Math.Sin(2 * Math.PI * 1230 * fa) * (1 - fa / 0.012);
        bool hay = false; foreach (double[] v in voz) if (ts >= v[0] && ts < v[1]) hay = true;
        if (hay) {
          double f0 = 190 + 60 * Math.Sin(2 * Math.PI * 0.7 * ts); ph += 2 * Math.PI * f0 / rate;
          double sil = Math.Sin(2 * Math.PI * 4.3 * ts + 1.5 * Math.Sin(2 * Math.PI * 0.9 * ts)), env = sil > 0 ? sil * sil : 0, s = 0, w = 0;
          for (int h = 1; h <= 22; h++) { double fh = h * f0, wh = 1.0 / h + 0.9 * Math.Exp(-Math.Pow((fh - 1200) / 350, 2)); s += wh * Math.Sin(h * ph); w += wh; }
          x += VOZ * env * s / w * 3;
          ruido = 0.6 * ruido + 0.4 * (rnd.NextDouble() * 2 - 1);
          if ((ts * 1.3) % 1 < 0.09) x += 0.5 * VOZ * (rnd.NextDouble() * 2 - 1 - ruido);     // eses
        }
        buf[i * 2] = (short)Math.Max(-32767, Math.Min(32767, x * 32767)); buf[i * 2 + 1] = 0;
      }
      tt += fr / (double)rate; KRB.Click.Procesar(buf, fr, 2, rate, base0 + tt);
      string j = KRB.Click.Json(); int q = j.IndexOf("\"cue\":\"") + 7; string cue = j.Substring(q, j.IndexOf('"', q) - q);
      if (cue != antes) { antes = cue; int c = Array.IndexOf(nom, cue); if (c >= 0) Console.WriteLine("CUE " + cue + " " + cg[c] + " " + Math.Round((tt - g[cg[c] - 1]) * 1000).ToString(inv)); }
    }
    string jf = KRB.Click.Json(); int g0 = jf.IndexOf("\"golpes\":") + 9;
    Console.WriteLine("GOLPES " + jf.Substring(g0, jf.IndexOf(',', g0) - g0) + " " + N);
    Console.WriteLine("GRILLA " + (jf.Contains("\"grilla\":true") ? 1 : 0));
  }
}
