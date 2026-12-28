// Prueba del tope de destellos del Show fuerte (consejo, 28 dic: WCAG 2.3.1 e ITU-R BT.1702, nunca mas de 3 destellos por
// segundo). El panel arma el parpadeo de la pared («-x2») con el BPM que conoce; aqui se arma como a 90 BPM (4 pasos por
// golpe) y el Dell real (simulado, sin cable) lo toca con musica a 128, 140 y 180 BPM, y sin musica (base de 100 BPM).
// En cada caso se cuentan los destellos (paso de luz a oscuridad) en cualquier ventana de 1 s: nunca mas de 3.
// Uso (desde KRB_Luces/pruebas):
//   sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
//   mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
//   mcs -r:krb.dll -out:prueba-destellos.exe prueba-destellos.cs && mono prueba-destellos.exe ..
using System; using System.Collections.Generic; using System.Diagnostics; using System.IO; using System.Net; using System.Threading;
class PruebaDestellos {
  static int fallas = 0;
  static void Ok(bool c, string m) { Console.WriteLine((c ? "OK     " : "FALLA  ") + m); if (!c) fallas++; }
  static Stopwatch sw = Stopwatch.StartNew();
  static double T() { return sw.Elapsed.TotalSeconds; }
  static string B;
  static string Get(string u) { using (WebClient w = new WebClient()) return w.DownloadString(B + u); }
  static double bpmMusica = 0;
  static int MaxPorSegundo(double desde, double hasta) {
    List<double> d = new List<double>(); int prev = KRB.Dmx.Salida()[0];
    while (T() < hasta) { int v = KRB.Dmx.Salida()[0]; if (T() >= desde && prev > 127 && v <= 127) d.Add(T()); prev = v; Thread.Sleep(1); }
    int max = 0; for (int i = 0; i < d.Count; i++) { int n = 0; for (int j = i; j < d.Count && d[j] - d[i] < 1.0; j++) n++; if (n > max) max = n; }
    return max;
  }
  static void Main(string[] args) {
    string dir = Path.Combine(Path.GetTempPath(), "krbdestellos-" + Process.GetCurrentProcess().Id); Directory.CreateDirectory(dir);
    foreach (string f in new[] { "luces.json", "ipad.html" }) { string o = Path.Combine(args.Length > 0 ? args[0] : "..", f); if (File.Exists(o)) File.Copy(o, Path.Combine(dir, f), true); }
    KRB.Web.Root = dir; KRB.Web.ConfigPath = Path.Combine(dir, "luces.json"); KRB.Bitacora.Carpeta = dir; KRB.Obs.Archivo = Path.Combine(dir, "obs.txt");
    KRB.Dmx.Start("simulacion", "auto");
    int puerto = 18000 + Process.GetCurrentProcess().Id % 900; B = "http://127.0.0.1:" + puerto;
    KRB.Web.Start(puerto); Thread.Sleep(500);
    Thread est = new Thread(() => { double prox = T(); while (true) { double b = bpmMusica; if (b > 0 && T() >= prox) { try { Get("/api/pulso"); } catch {} prox = T() + 60.0 / b; } else if (b <= 0) prox = T(); Thread.Sleep(1); } });
    est.IsBackground = true; est.Start();
    // el parpadeo como lo arma el panel a 90 BPM: K = 4 pasos por golpe (ritmo 0,25), luz y oscuridad
    Get("/api/efecto?id=dj-pared-x2&tipo=sec&pasos=" + Uri.EscapeDataString("1:255|1:0") + "&t=0.1&fx=0&ritmo=0.25");
    int m0 = MaxPorSegundo(T() + 1, T() + 7);
    Ok(m0 <= 3 && m0 >= 1, "sin musica (base 100 BPM): " + m0 + " destellos en el peor segundo (maximo 3)");
    foreach (double b in new[] { 128.0, 140.0, 180.0 }) {
      bpmMusica = b; Thread.Sleep(5000);
      int m = MaxPorSegundo(T(), T() + 8);
      Ok(m <= 3 && m >= 1, "musica a " + b + " BPM (detectado " + Math.Round(KRB.Dmx.Bpm) + "): " + m + " destellos en el peor segundo (maximo 3)");
    }
    Console.WriteLine(fallas == 0 ? "TODO OK" : fallas + " FALLAS");
    try { Directory.Delete(dir, true); } catch {}
    Environment.Exit(fallas == 0 ? 0 : 1);
  }
}
