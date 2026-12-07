using System; using System.IO;
// Golpes que detecta el motor (KRB.Click.Procesar, el mismo C#) en el canal del click de un archivo s16le estereo 44100.
// Imprime el segundo de cada golpe detectado.
class T { static void Main(string[] a){
  KRB.Bitacora.Carpeta = Path.GetTempPath(); KRB.Web.Root = Path.GetTempPath();
  KRB.Click.CargarPrograma("MIX|m|Prueba|0\n", false);
  if (a.Length > 1) KRB.Click.Canal = a[1];
  byte[] d = File.ReadAllBytes(a[0]); int rate = 44100, fr = 128, n = d.Length / 4; short[] buf = new short[fr * 2]; double base0 = 10000; int antes = 0;
  for (int p = 0; p + fr <= n; p += fr) {
    for (int i = 0; i < fr * 2; i++) buf[i] = BitConverter.ToInt16(d, (p * 2 + i) * 2);
    KRB.Click.Procesar(buf, fr, 2, rate, base0 + (p + fr) / (double)rate);
    if (KRB.Click.Detectados != antes) { antes = KRB.Click.Detectados; Console.WriteLine(((p + fr) / (double)rate).ToString("0.000", System.Globalization.CultureInfo.InvariantCulture)); }
  }
}}
