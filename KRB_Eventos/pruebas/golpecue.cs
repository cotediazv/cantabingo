using System;
// Prueba de los cambios por numero de golpe (CUE|g|N, pistas finales con click, 7 dic): click sintetico a 120 BPM; imprime el
// golpe en que se puso cada cambio. Esperado: A en el golpe 9 (la musica despues de la cuenta de 2 compases) y B en el 13.
class T { static void Main(string[] a){
  KRB.Bitacora.Carpeta = System.IO.Path.GetTempPath(); KRB.Web.Root = System.IO.Path.GetTempPath();
  KRB.Click.CargarPrograma("MIX|m|Prueba|0\nCUE|g|9|0|A\n/api/efecto?todos=off\nCUE|g|13|0|B\n/api/efecto?todos=off\n", false);
  int rate = 44100, fr = 256; double per = 0.5, t = -1, base0 = 9000; short[] buf = new short[fr * 2]; string antes = "";
  for (int b = 0; b < 12 * rate / fr; b++) {
    for (int i = 0; i < fr; i++) { double ts = t + i / (double)rate; double fase = ts - Math.Floor(ts / per) * per;
      double clk = (ts >= 0 && fase < 0.012) ? 0.6 * Math.Sin(2 * Math.PI * 1000 * fase) * (1 - fase / 0.012) : 0;
      buf[i * 2] = (short)(clk * 32767); buf[i * 2 + 1] = 0; }
    t += fr / (double)rate; KRB.Click.Procesar(buf, fr, 2, rate, base0 + t);
    string j = KRB.Click.Json(); int k = j.IndexOf("\"cue\":\"") + 7; string cue = j.Substring(k, j.IndexOf('"', k) - k);
    int g0 = j.IndexOf("\"golpes\":") + 9; string g = j.Substring(g0, j.IndexOf(',', g0) - g0);
    if (cue != antes) { Console.WriteLine(cue + " " + g); antes = cue; }
  }
}}
