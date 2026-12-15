// Prueba del Automatico cada 8 compases (Cote, 15 dic: «Los cambios de escena entre luces duran 8 compases (32 tiempos)»;
// opcion 1.1: «Cada ocho compases»). Corre el codigo real del Dell (krb_luces.ps1) en simulacion, sin cable, con su servidor
// web, y hace de panel del DJ: pregunta /api/dj con la lista de escenas del grupo (turno) y, cuando el Dell le da la escena
// nueva (aplicar) con su golpe, la manda con /api/escena como lo hace el panel. Revisa:
//   1) sin musica (ritmo base de 100 BPM): la escena cambia justo en el golpe 1 de cada frase (golpes 1, 33, 65...),
//      cada 19,2 s, y el aviso llega entre 0,5 y 4,5 s antes;
//   2) con musica a 120 BPM (golpes por /api/pulso, como la estacion de ritmo): cada 16 s, en el borde de la frase, y
//      aunque el panel pregunte muy seguido, una sola escena por frase;
//   3) si el DJ toca otra escena mientras la del Automatico espera su golpe, manda el DJ: la del Automatico no se pone;
//   4) si el aparato pide otro grupo (o el Automatico esta apagado), no cambia nada.
// Uso (desde KRB_Luces/pruebas):
//   sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
//   mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
//   mcs -r:krb.dll -out:prueba-frases.exe prueba-frases.cs && mono prueba-frases.exe ..
using System; using System.Collections.Generic; using System.Diagnostics; using System.IO; using System.Net; using System.Threading;
class PruebaFrases {
  static int fallas = 0;
  static void Ok(bool c, string m) { Console.WriteLine((c ? "OK     " : "FALLA  ") + m); if (!c) fallas++; }
  static Stopwatch sw = Stopwatch.StartNew();
  static double T() { return sw.Elapsed.TotalSeconds; }
  static string F(double v) { return v.ToString("0.000", System.Globalization.CultureInfo.InvariantCulture); }
  static string B;
  static string Get(string u) { using (WebClient w = new WebClient()) return w.DownloadString(B + u); }
  static string Post(string u, string cuerpo) { using (WebClient w = new WebClient()) { w.Headers[HttpRequestHeader.ContentType] = "application/x-www-form-urlencoded"; return w.UploadString(B + u, cuerpo); } }
  static string Val(string json, string k) {
    int i = json.IndexOf("\"" + k + "\":"); if (i < 0) return null; i += k.Length + 3;
    int j = i; while (j < json.Length && json[j] != ',' && json[j] != '}') j++;
    return json.Substring(i, j - i);
  }
  // lo que paso: avisos del Dell al panel y cambios de la salida (canal 1)
  class Aviso { public double t; public long golpe, pulsos; public int escena, valor; }
  class Cambio { public double t; public long pulsos; public double frac; public int valor; }
  static readonly object Lk = new object();
  static List<Aviso> avisos = new List<Aviso>();
  static List<Cambio> cambios = new List<Cambio>();
  static volatile int cadaMs = 2500; static volatile string grupoPanel = "Previa"; static volatile bool panelCorre = true, dedoAlAviso = false;
  static int valor = 20;
  static void Panel() {
    while (panelCorre) {
      try {
        string r = Get("/api/dj?turno=1,2,3,4&grupo=" + Uri.EscapeDataString(grupoPanel));
        if (Val(r, "aplicar") == "true") {
          Aviso a = new Aviso { t = T(), golpe = long.Parse(Val(r, "golpe")), pulsos = KRB.Dmx.Pulsos, escena = int.Parse(Val(r, "escena")) };
          valor += 20; if (valor > 240) valor = 40; a.valor = valor;
          lock (Lk) avisos.Add(a);
          Post("/api/escena", "auto=1&escena=" + a.escena + "&golpe=" + a.golpe + "&a=" + Uri.EscapeDataString("/api/set?d=1:" + a.valor + "&f=0"));
          if (dedoAlAviso) { dedoAlAviso = false; Get("/api/dj?escena=6&nombre=" + Uri.EscapeDataString("Previa · Otra") + "&int=100"); }
        }
      } catch (Exception e) { Console.WriteLine("error del panel: " + e.Message); }
      Thread.Sleep(cadaMs);
    }
  }
  static void EsperarCambios(int n, double maxSeg) { double fin = T() + maxSeg; while (T() < fin) { lock (Lk) { if (cambios.Count >= n) return; } Thread.Sleep(50); } }
  // revisa los cambios [desde, hasta) contra sus avisos
  static void Revisar(string fase, int desde, int hasta, double segFrase) {
    List<Cambio> c; List<Aviso> av; lock (Lk) { c = new List<Cambio>(cambios); av = new List<Aviso>(avisos); }
    for (int i = desde; i < hasta && i < c.Count; i++) {
      Aviso a = av.Find(x => x.valor == c[i].valor);
      if (a == null) { Ok(false, fase + ": el cambio " + (i + 1) + " no tiene aviso"); continue; }
      bool enGolpe = c[i].pulsos == a.golpe || (c[i].pulsos == a.golpe - 1 && c[i].frac >= 0.9);
      Ok(enGolpe, fase + ": la escena " + a.escena + " cae en el golpe " + a.golpe + " (al cambiar: golpe " + c[i].pulsos + " + " + F(c[i].frac) + ")");
      double antes = c[i].t - a.t;
      Ok(antes > 0.4 && antes <= 4.6, fase + ": el aviso llego " + F(antes) + " s antes (entre 0,5 y 4,5)");
      Ok((a.golpe - KRB.Dmx.Origen) % KRB.Dmx.GolpesFrase == 0, fase + ": el golpe " + a.golpe + " es el 1 de una frase (origen " + KRB.Dmx.Origen + ")");
      if (i > desde) {
        Aviso p = av.Find(x => x.valor == c[i - 1].valor);
        if (p != null) Ok(a.golpe - p.golpe == 32, fase + ": entre escenas " + (a.golpe - p.golpe) + " golpes (deben ser 32 = 8 compases)");
        double dt = c[i].t - c[i - 1].t;
        Ok(Math.Abs(dt - segFrase) < 0.15, fase + ": entre escenas " + F(dt) + " s (debe ser " + F(segFrase) + ")");
      }
    }
  }
  static void Main(string[] args) {
    string dir = Path.Combine(Path.GetTempPath(), "krbfrases-" + Process.GetCurrentProcess().Id); Directory.CreateDirectory(dir);
    foreach (string f in new[] { "luces.json", "ipad.html" }) { string o = Path.Combine(args.Length > 0 ? args[0] : "..", f); if (File.Exists(o)) File.Copy(o, Path.Combine(dir, f), true); }
    KRB.Web.Root = dir; KRB.Web.ConfigPath = Path.Combine(dir, "luces.json"); KRB.Bitacora.Carpeta = dir; KRB.Obs.Archivo = Path.Combine(dir, "obs.txt");
    KRB.Dmx.Start("simulacion", "auto");
    int puerto = 18000 + Process.GetCurrentProcess().Id % 900; B = "http://127.0.0.1:" + puerto;
    KRB.Web.Start(puerto); Thread.Sleep(500);
    bool corre = true; int prev = KRB.Dmx.Salida()[0];
    Thread mira = new Thread(() => { while (corre) { int v = KRB.Dmx.Salida()[0]; if (v != prev) { lock (Lk) cambios.Add(new Cambio { t = T(), pulsos = KRB.Dmx.Pulsos, frac = KRB.Dmx.Fraccion, valor = v }); prev = v; } Thread.Sleep(1); } });
    mira.IsBackground = true; mira.Start();

    // el DJ elige una escena de la Previa y prende el Automatico
    Get("/api/dj?escena=2&nombre=" + Uri.EscapeDataString("Previa · Prueba") + "&auto=0&int=100");
    Get("/api/dj?auto=1");
    Thread panel = new Thread(Panel); panel.IsBackground = true; panel.Start();

    // 1) sin musica: ritmo base de 100 BPM (32 golpes = 19,2 s)
    Ok(KRB.Dmx.EnBase && Math.Round(KRB.Dmx.Bpm) == 100, "sin musica: ritmo base de " + Math.Round(KRB.Dmx.Bpm) + " BPM");
    EsperarCambios(3, 70);
    Revisar("sin musica", 0, 3, 32 * 0.6);
    int n1; lock (Lk) n1 = cambios.Count;
    Ok(n1 >= 3, "sin musica: " + n1 + " cambios de escena en " + F(T()) + " s");

    // 2) llega la musica a 120 BPM (32 golpes = 16 s); el panel pregunta cada 0,3 s
    cadaMs = 300;
    bool musica = true;
    Thread est = new Thread(() => { double prox = T(); while (musica) { if (T() >= prox) { try { Get("/api/pulso"); } catch {} prox += 0.5; } Thread.Sleep(1); } });
    est.IsBackground = true; est.Start();
    EsperarCambios(n1 + 4, 75);
    Ok(KRB.Dmx.ConRitmo && Math.Round(KRB.Dmx.Bpm) == 120, "con musica: " + Math.Round(KRB.Dmx.Bpm) + " BPM, ConRitmo=" + KRB.Dmx.ConRitmo);
    // el primer cambio con musica puede ser el que se aviso con el ritmo base: se revisan los siguientes
    Revisar("con musica", n1 + 1, n1 + 4, 32 * 0.5);
    int nAv, nCa; lock (Lk) { nAv = avisos.Count; nCa = cambios.Count; }
    Ok(nAv == nCa, "una sola escena por frase aunque el panel pregunte cada 0,3 s (" + nAv + " avisos, " + nCa + " cambios)");

    // 3) el DJ toca otra escena justo despues del aviso: manda el DJ
    int n3; lock (Lk) n3 = cambios.Count;
    dedoAlAviso = true;
    double fin3 = T() + 22; while (T() < fin3 && dedoAlAviso) Thread.Sleep(50);
    Thread.Sleep(5500);
    int n3b; lock (Lk) n3b = cambios.Count;
    string dj3 = Get("/api/dj");
    Ok(!dedoAlAviso && n3b == n3, "el DJ toca otra escena mientras la del Automatico espera: no se pone (" + (n3b - n3) + " cambios)");
    Ok(Val(dj3, "auto") == "false" && Val(dj3, "escena") == "6", "y queda la del DJ con el Automatico apagado (auto " + Val(dj3, "auto") + ", escena " + Val(dj3, "escena") + ")");

    // 4) Automatico encendido pero el aparato pide otro grupo: nada
    Get("/api/dj?auto=1"); grupoPanel = "Fiesta";
    Thread.Sleep(20000);
    int n4; lock (Lk) n4 = cambios.Count;
    Ok(n4 == n3b, "con otro grupo no cambia nada en 20 s (" + (n4 - n3b) + " cambios)");
    // 5) el mismo grupo otra vez y el Automatico apagado: nada
    Get("/api/dj?auto=0"); grupoPanel = "Previa";
    Thread.Sleep(20000);
    int n5; lock (Lk) n5 = cambios.Count;
    Ok(n5 == n4, "con el Automatico apagado no cambia nada en 20 s (" + (n5 - n4) + " cambios)");

    musica = false; panelCorre = false; corre = false;
    Console.WriteLine(fallas == 0 ? "TODO OK" : fallas + " FALLAS");
    try { Directory.Delete(dir, true); } catch {}
    Environment.Exit(fallas == 0 ? 0 : 1);
  }
}
