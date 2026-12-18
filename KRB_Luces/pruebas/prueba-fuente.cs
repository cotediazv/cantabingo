// Prueba de una sola fuente de golpes a la vez (Cote, 17 dic: en Kennedy habia dos estaciones de ritmo escuchando y los golpes
// llegaban dobles: el BPM saltaba a ~200). Corre el servidor real del Dell (krb_luces.ps1) en simulacion y hace de dos
// estaciones que mandan golpes a 108 BPM, desfasadas medio tiempo. Revisa:
//   1) con las dos mandando, el Dell cuenta solo los de la primera (108 BPM, no 216) y a la segunda le contesta "otra";
//   2) si la primera se calla, a los 3 s manda la segunda (sigue en 108 BPM);
//   3) el Tap del DJ (f=tap) gana al tiro aunque una estacion este mandando.
// Uso (desde KRB_Luces/pruebas, con krb.dll armado como dice LEEME.md):
//   mcs -r:krb.dll -out:prueba-fuente.exe prueba-fuente.cs && mono prueba-fuente.exe ..
using System; using System.Diagnostics; using System.IO; using System.Net; using System.Threading;
class PruebaFuente {
  static int fallas = 0;
  static void Ok(bool c, string m) { Console.WriteLine((c ? "OK     " : "FALLA  ") + m); if (!c) fallas++; }
  static string B;
  static string Get(string u) { using (WebClient w = new WebClient()) return w.DownloadString(B + u); }
  static volatile bool corre = true;
  static int otras = 0;
  static Thread Estacion(string f, double P, double desfase, Func<bool> activa) {
    Thread t = new Thread(() => { Stopwatch sw = Stopwatch.StartNew(); double prox = desfase;
      while (corre) { if (sw.Elapsed.TotalSeconds >= prox) { if (activa()) { try { if (Get("/api/pulso?f=" + f).Contains("otra")) Interlocked.Increment(ref otras); } catch {} } prox += P; } Thread.Sleep(1); } });
    t.IsBackground = true; t.Start(); return t;
  }
  static double Bpm() { return Math.Round(KRB.Dmx.Bpm); }
  static void Main(string[] args) {
    string dir = Path.Combine(Path.GetTempPath(), "krbfuente-" + Process.GetCurrentProcess().Id); Directory.CreateDirectory(dir);
    foreach (string f in new[] { "luces.json", "ipad.html" }) { string o = Path.Combine(args.Length > 0 ? args[0] : "..", f); if (File.Exists(o)) File.Copy(o, Path.Combine(dir, f), true); }
    KRB.Web.Root = dir; KRB.Web.ConfigPath = Path.Combine(dir, "luces.json"); KRB.Bitacora.Carpeta = dir; KRB.Obs.Archivo = Path.Combine(dir, "obs.txt");
    KRB.Dmx.Start("simulacion", "auto");
    int puerto = 18900 + Process.GetCurrentProcess().Id % 900; B = "http://127.0.0.1:" + puerto;
    KRB.Web.Start(puerto); Thread.Sleep(500);
    double P = 60.0 / 108;
    bool aVive = true, tapVive = false;
    Estacion("eAAAA", P, 0.0, () => aVive);
    Thread.Sleep(1500);
    Estacion("eBBBB", P, P / 2, () => true);
    Thread.Sleep(8000);
    long p0 = KRB.Dmx.Pulsos; Thread.Sleep(5000); long p1 = KRB.Dmx.Pulsos;
    Ok(Math.Abs(Bpm() - 108) <= 2, "1) dos estaciones a la vez: el Dell marca " + Bpm() + " BPM (debe ser 108, no 216)");
    Ok(Math.Abs((p1 - p0) - 5 / P) <= 2, "1) en 5 s cuenta " + (p1 - p0) + " golpes (deben ser unos " + Math.Round(5 / P) + ")");
    Ok(otras > 10, "1) a la segunda estacion le contesta que hay otra mandando (" + otras + " veces)");
    aVive = false; Thread.Sleep(4500);
    p0 = KRB.Dmx.Pulsos; Thread.Sleep(5000); p1 = KRB.Dmx.Pulsos;
    Ok(Math.Abs(Bpm() - 108) <= 2 && Math.Abs((p1 - p0) - 5 / P) <= 2, "2) callada la primera, manda la segunda: " + Bpm() + " BPM, " + (p1 - p0) + " golpes en 5 s");
    tapVive = true; Estacion("tap", 0.5, 0.25, () => tapVive);
    Thread.Sleep(4000);
    p0 = KRB.Dmx.Pulsos; Thread.Sleep(5000); p1 = KRB.Dmx.Pulsos;
    Ok(Math.Abs(Bpm() - 120) <= 2 && Math.Abs((p1 - p0) - 10) <= 2, "3) el Tap del DJ (120 BPM) gana al tiro: " + Bpm() + " BPM, " + (p1 - p0) + " golpes en 5 s");
    corre = false; Thread.Sleep(200);
    try { Directory.Delete(dir, true); } catch {}
    Console.WriteLine(fallas == 0 ? "TODO OK" : fallas + " FALLAS");
    Environment.Exit(fallas == 0 ? 0 : 1);
  }
}
