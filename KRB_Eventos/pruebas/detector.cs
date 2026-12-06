using System;
// Prueba del detector de golpes: un click sintetico (golpes cortos de 1 kHz a 170 BPM) mas ruido y "musica" (graves fuertes)
// en el mismo canal, a distintos niveles, con 15 s de solo musica antes. Imprime: nivel esperados detectados falsos_antes arranco_antes
class T { static void Main(string[] a){
  KRB.Bitacora.Carpeta = System.IO.Path.GetTempPath(); KRB.Web.Root = System.IO.Path.GetTempPath();
  KRB.Click.CargarPrograma("MIX|m|Prueba|0\nCUE|s|0|1|Concierto · x\n/api/efecto?todos=off\n", false);
  Random rnd = new Random(7); int rate = 44100, fr = 1024; double base0 = 5000;
  foreach (double nivel in new double[] { 0.8, 0.2, 0.08 }) {
    int antes = KRB.Click.Detectados, esperados = 0; double per = 60.0 / 170, t = -15; short[] buf = new short[fr * 2]; int falsos = 0; bool arranco = false;   // 15 s de solo musica antes del click
    for (int b = 0; b < 45 * rate / fr; b++) {
      for (int i = 0; i < fr; i++) { double ts = t + i / (double)rate; double fase = ts - Math.Floor((ts - 0.5) / per) * per - 0.5;
        double clk = (ts >= 0.5 && fase >= 0 && fase < 0.012) ? nivel * Math.Sin(2 * Math.PI * 1000 * fase) * (1 - fase / 0.012) : 0;
        double mus = 0.03 * Math.Sin(2 * Math.PI * 60 * ts) * (Math.Sin(2 * Math.PI * 2 * ts) > 0 ? 1 : 0.3) + 0.004 * (rnd.NextDouble() * 2 - 1);
        buf[i * 2] = (short)Math.Max(-32767, Math.Min(32767, (clk + mus) * 32767)); buf[i * 2 + 1] = (short)(0.3 * Math.Sin(2 * Math.PI * 220 * ts) * 32767); }
      t += fr / (double)rate; KRB.Click.Procesar(buf, fr, 2, rate, base0 + t);
      if (t < 0.4) { falsos = KRB.Click.Detectados - antes; arranco = KRB.Click.Json().Contains("\"corriendo\":true"); }
    }
    esperados = (int)Math.Floor((30 - 0.5) / per) + 1; base0 += 50;
    Console.WriteLine(nivel + " " + esperados + " " + (KRB.Click.Detectados - antes) + " " + falsos + " " + (arranco ? 1 : 0));
  }
}}
