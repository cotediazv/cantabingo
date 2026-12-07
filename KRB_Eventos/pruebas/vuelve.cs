using System; using System.Text; using System.Threading; using System.Reflection;
// Prueba de un corte del click SIN luz base (despues de Apagar, o un programa sin BASE): el click de la pista A suena 4 s, se corta
// 7,5 s (la pista se da por terminada) y vuelve en su golpe. Tiene que seguir la pista A (con su grilla, en el golpe que va) y no
// saltar a la B. Corre en tiempo real (unos 15 s) con el vigilante del motor. Imprime: CORTE <corriendo 0/1> y FIN <mix> <golpes> <grilla 0/1>.
class T {
  static void Main(string[] a) {
    KRB.Bitacora.Carpeta = System.IO.Path.GetTempPath(); KRB.Web.Root = System.IO.Path.GetTempPath();
    StringBuilder gr = new StringBuilder(); for (int k = 0; k < 120; k++) gr.Append(k > 0 ? "," : "").Append(k * 500);
    KRB.Click.CargarPrograma("MIX|a|A|60\nGRID|" + gr + "\nCUE|g|9|0|A1\n/api/efecto?todos=off\nMIX|b|B|60\nCUE|s|0|1|B1\n/api/efecto?todos=off\n", false);
    MethodInfo vig = typeof(KRB.Click).GetMethod("Vigilar", BindingFlags.NonPublic | BindingFlags.Static);
    new Thread(() => { try { vig.Invoke(null, null); } catch {} }) { IsBackground = true }.Start();
    int rate = 44100, fr = 1024; short[] buf = new short[fr * 2]; double base0 = KRB.Click.Reloj.Elapsed.TotalSeconds, tt = 0; bool corte = false;
    while (tt < 14.5) {
      for (int i = 0; i < fr; i++) {
        double ts = tt + i / (double)rate, x = 0;
        bool suena = (ts >= 0.5 && ts < 4.6) || ts >= 12.0;
        double fa = (ts - 0.5) - Math.Floor((ts - 0.5) / 0.5) * 0.5;
        if (suena && fa < 0.012) x = 0.6 * Math.Sin(2 * Math.PI * 1230 * fa) * (1 - fa / 0.012);
        buf[i * 2] = (short)(x * 32767); buf[i * 2 + 1] = 0;
      }
      tt += fr / (double)rate; KRB.Click.Procesar(buf, fr, 2, rate, base0 + tt);
      if (!corte && tt >= 11.8) { corte = true; Console.WriteLine("CORTE " + (KRB.Click.Json().Contains("\"corriendo\":true") ? 1 : 0)); }
      double falta = base0 + tt - KRB.Click.Reloj.Elapsed.TotalSeconds; if (falta > 0) Thread.Sleep((int)(falta * 1000));
    }
    string j = KRB.Click.Json(); int m0 = j.IndexOf("\"mix\":\"") + 7, g0 = j.IndexOf("\"golpes\":") + 9;
    Console.WriteLine("FIN " + j.Substring(m0, j.IndexOf('"', m0) - m0) + " " + j.Substring(g0, j.IndexOf(',', g0) - g0) + " " + (j.Contains("\"grilla\":true") ? 1 : 0));
  }
}
