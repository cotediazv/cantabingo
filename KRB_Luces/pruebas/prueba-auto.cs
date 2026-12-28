// Prueba del Automatico de Kennedy (Cote, 27 dic; consejo, 28 dic), con el codigo real del Dell en simulacion, sin cable:
//   1) con el Auto prendido, tocar una escena no le borra el tiempo: el Automatico no la cambia antes de ~19 s (borde de frase
//      mas cercano a los 30 s) y tocar no apaga el Auto;
//   2) Standby con el Auto apagado: a los 2 minutos no pasa nada;
//   3) Show con el Auto apagado: a los 2 minutos sin cambio de escena el Auto se prende solo (Cote, 28 dic: «En todo, menos
//      en el stand-by y en las cabezas»);
//   4) los botones de base cambian el grupo del Automatico (modo=Standby: ya no vuelve solo);
//   5) Super verde sale verde en la salida (excepcion al candado «sin verde»); otra escena: el candado vuelve.
// Uso (desde KRB_Luces/pruebas; tarda ~7 min):
//   node -e "require('./candados')('..')"   (arma ../candados.txt; borrarlo despues)
//   sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
//   mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
//   mcs -r:krb.dll -out:prueba-auto.exe prueba-auto.cs && mono prueba-auto.exe ..
using System; using System.Diagnostics; using System.IO; using System.Net; using System.Threading;
class PruebaAuto {
  static int fallas = 0;
  static void Ok(bool c, string m) { Console.WriteLine((c ? "OK     " : "FALLA  ") + m); if (!c) fallas++; }
  static string B;
  static string Get(string u) { using (WebClient w = new WebClient()) return w.DownloadString(B + u); }
  static string Val(string json, string k) { int i = json.IndexOf("\"" + k + "\":"); if (i < 0) return null; i += k.Length + 3; int j = i; while (j < json.Length && json[j] != ',' && json[j] != '}') j++; return json.Substring(i, j - i).Trim('"'); }
  static string E(string s) { return Uri.EscapeDataString(s); }
  // pregunta como un panel con el Auto (turno = escenas 1..4 del grupo) durante seg segundos; devuelve a los cuantos s cambio (o -1)
  static double Esperar(string grupo, double seg) {
    Stopwatch sw = Stopwatch.StartNew();
    while (sw.Elapsed.TotalSeconds < seg) { string r = Get("/api/dj?turno=1,2,3,4&grupo=" + E(grupo)); if (Val(r, "aplicar") == "true") return sw.Elapsed.TotalSeconds; Thread.Sleep(400); }
    return -1;
  }
  static void Main(string[] args) {
    string src = args.Length > 0 ? args[0] : "..";
    string dir = Path.Combine(Path.GetTempPath(), "krbauto-" + Process.GetCurrentProcess().Id); Directory.CreateDirectory(dir);
    foreach (string f in new[] { "luces.json", "ipad.html", "candados.txt" }) { string o = Path.Combine(src, f); if (File.Exists(o)) File.Copy(o, Path.Combine(dir, f), true); }
    KRB.Web.Root = dir; KRB.Web.ConfigPath = Path.Combine(dir, "luces.json"); KRB.Bitacora.Carpeta = dir; KRB.Obs.Archivo = Path.Combine(dir, "obs.txt");
    KRB.Dmx.Start("simulacion", "auto");
    string pc = Path.Combine(dir, "candados.txt");
    Ok(File.Exists(pc), "candados.txt armado (node -e \"require('./candados')('..')\")");
    if (File.Exists(pc)) { string[] l = File.ReadAllText(pc).Split('\n'); KRB.Dmx.CargarCandados(string.Join("\n", l, 2, l.Length - 2), l[0], l[1]); }
    int puerto = 18000 + Process.GetCurrentProcess().Id % 900; B = "http://127.0.0.1:" + puerto;
    KRB.Web.Start(puerto); Thread.Sleep(500);

    // 1) Auto prendido (sin musica: base 100 BPM, frase de 19,2 s)
    Get("/api/dj?escena=1&nombre=" + E("Previa · Uno") + "&int=100"); Get("/api/dj?auto=1");
    Esperar("Previa", 45);                                           // el primer cambio del Automatico
    Get("/api/dj?escena=2&nombre=" + E("Previa · Dos") + "&int=100");   // el DJ toca otra
    string r1 = Get("/api/dj");
    Ok(Val(r1, "auto") == "true", "tocar una escena no apaga el Automatico (auto " + Val(r1, "auto") + ")");
    double t1 = Esperar("Previa", 50);
    Ok(t1 >= 18.5, "la escena tocada dura " + t1.ToString("0.0") + " s antes del Automatico (debe ser ~19 a 38 s, nunca poco)");

    // 2) Standby con el Auto apagado: a los 2 minutos no pasa nada (Cote: «menos en el stand-by»)
    Get("/api/dj?escena=3&nombre=" + E("Standby · Tres") + "&int=100"); Get("/api/dj?auto=0");
    Thread.Sleep(125000);
    string r2 = Get("/api/dj?turno=1,2,3,4&grupo=Standby");
    Ok(Val(r2, "auto") == "false", "Standby con el Auto apagado: a los 2 minutos sigue apagado (auto " + Val(r2, "auto") + ")");

    // 3) Show con el Auto apagado: a los 2 minutos sin cambio se prende solo (Cote, 28 dic: «En todo, menos en el stand-by y en las cabezas»)
    Get("/api/dj?escena=4&nombre=" + E("Show · Cuatro") + "&int=100");
    Thread.Sleep(60000);
    Ok(Val(Get("/api/dj"), "auto") == "false", "Show: al minuto sigue apagado");
    Thread.Sleep(62000);
    string r3 = Get("/api/dj");
    Ok(Val(r3, "auto") == "true", "Show: a los 2 minutos sin cambio el Automatico se prende solo (auto " + Val(r3, "auto") + ")");

    // 4) boton de base: modo=Standby cambia el grupo y el Auto apagado ya no vuelve
    Get("/api/dj?modo=Standby"); Get("/api/dj?auto=0");
    Thread.Sleep(125000);
    Ok(Val(Get("/api/dj"), "auto") == "false", "boton de base a Standby (modo): a los 2 minutos sigue apagado");

    // 5) Super verde en la salida: perimetrales (direccion 81: r 82, g 83, b 84)
    Get("/api/dj?escena=5&nombre=" + E("Previa · Súper verde") + "&int=100");
    Get("/api/set?d=81:255,82:0,83:255,84:0&f=0"); Thread.Sleep(400);
    int[] s5 = KRB.Dmx.Salida();
    Ok(s5[82] >= 250, "Super verde: la pared sale verde (g " + s5[82] + ")");
    Get("/api/dj?escena=6&nombre=" + E("Previa · Otra") + "&int=100");
    Get("/api/set?d=81:255,82:0,83:255,84:0&f=0"); Thread.Sleep(400);
    int[] s6 = KRB.Dmx.Salida();
    Ok(s6[82] == 0, "otra escena: el candado sin verde vuelve (g " + s6[82] + ")");

    Console.WriteLine(fallas == 0 ? "TODO OK" : fallas + " FALLAS");
    try { Directory.Delete(dir, true); } catch {}
    Environment.Exit(fallas == 0 ? 0 : 1);
  }
}
