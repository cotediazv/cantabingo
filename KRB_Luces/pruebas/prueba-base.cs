// Prueba del tap base (Cote, 15 dic: «Cuando no haya musica, el tap base es 100 BPM, para que las luces sigan ritmicas
// aunque no suene nada»). Corre el codigo real del Dell (krb_luces.ps1) en simulacion, sin cable, con un efecto de 2 pasos
// que avanza un paso por golpe, y mira cuando cambia la salida:
//   1) sin musica: un cambio cada 0,6 s (100 BPM) y el Dell dice "base";
//   2) llega la musica a 120 BPM: un cambio cada 0,5 s, sin golpes de mas, y el Dell dice "ritmo";
//   3) la musica se corta: sin saltos ni pausas largas (como mucho 1,1 s), vuelve a 0,6 s;
//   4) un golpe de la musica que llega tarde (dentro de 2 golpes) no prende el ritmo base;
//   5) la musica vuelve justo despues de un golpe del Dell: no se cuenta dos veces.
// Uso (desde KRB_Luces/pruebas):
//   sed -n "/^\$cs = @'/,/^'@/p" ../krb_luces.ps1 | sed '1d;$d' > krb.cs
//   mcs -langversion:5 -warn:4 -warnaserror -target:library -out:krb.dll krb.cs
//   mcs -r:krb.dll -out:prueba-base.exe prueba-base.cs && mono prueba-base.exe
using System; using System.Collections.Generic; using System.Diagnostics; using System.Threading;
class PruebaBase {
  static int fallas = 0;
  static void Ok(bool c, string m) { Console.WriteLine((c ? "OK     " : "FALLA  ") + m); if (!c) fallas++; }
  static readonly object Lk = new object();
  static List<double> cambios = new List<double>();
  static Stopwatch sw = Stopwatch.StartNew();
  static double T() { return sw.Elapsed.TotalSeconds; }
  // intervalos entre cambios de la salida dentro de [a, b)
  static List<double> Intervalos(double a, double b) {
    List<double> r = new List<double>(); lock (Lk) { for (int i = 1; i < cambios.Count; i++) if (cambios[i - 1] >= a && cambios[i] < b) r.Add(cambios[i] - cambios[i - 1]); }
    return r;
  }
  static double Prom(List<double> x) { double s = 0; foreach (double v in x) s += v; return x.Count > 0 ? s / x.Count : 0; }
  static double Max(List<double> x) { double m = 0; foreach (double v in x) m = Math.Max(m, v); return m; }
  static double Min(List<double> x) { double m = 99; foreach (double v in x) m = Math.Min(m, v); return m; }
  static string F(double v) { return v.ToString("0.000", System.Globalization.CultureInfo.InvariantCulture); }
  static void Golpes(double seg, double p) { double fin = T() + seg, prox = T(); while (T() < fin) { if (T() >= prox) { KRB.Dmx.Pulsar(); prox += p; } Thread.Sleep(1); } }
  static void Main() {
    KRB.Dmx.Start("simulacion", "auto");
    KRB.Efecto e = new KRB.Efecto { Tipo = "sec", T = 5, Fx = 0, Ritmo = 1,
      Pasos = new List<Dictionary<int, int>> { new Dictionary<int, int> { { 1, 0 } }, new Dictionary<int, int> { { 1, 255 } } } };
    KRB.Dmx.PonerEfecto("prueba-base", e);
    bool corre = true; int prev = -1;
    Thread mira = new Thread(() => { while (corre) { int v = KRB.Dmx.Salida()[0]; if (v != prev) { if (prev >= 0) lock (Lk) cambios.Add(T()); prev = v; } Thread.Sleep(2); } });
    mira.IsBackground = true; mira.Start();

    // 1) sin musica
    Thread.Sleep(500); double a1 = T(); long p1 = KRB.Dmx.Pulsos; Thread.Sleep(6000); double b1 = T(); long p1b = KRB.Dmx.Pulsos;
    List<double> i1 = Intervalos(a1, b1);
    Ok(KRB.Dmx.EnBase && !KRB.Dmx.ConRitmo, "sin musica: el Dell dice base (EnBase=" + KRB.Dmx.EnBase + ", ConRitmo=" + KRB.Dmx.ConRitmo + ")");
    Ok(Math.Round(KRB.Dmx.Bpm) == 100, "sin musica: " + Math.Round(KRB.Dmx.Bpm) + " BPM (debe ser 100)");
    Ok(Math.Abs(Prom(i1) - 0.6) < 0.02 && Max(i1) < 0.66 && Min(i1) > 0.54, "sin musica: un cambio cada " + F(Prom(i1)) + " s (min " + F(Min(i1)) + ", max " + F(Max(i1)) + "; debe ser 0,600)");
    Ok(Math.Abs((p1b - p1) - 10) <= 1, "sin musica: " + (p1b - p1) + " golpes del Dell en 6 s (deben ser 10)");

    // 2) llega la musica a 120 BPM
    double a2 = T(); long p2 = KRB.Dmx.Pulsos; Golpes(6, 0.5); double b2 = T(); long p2b = KRB.Dmx.Pulsos;
    List<double> i2 = Intervalos(a2 + 1, b2);
    Ok(KRB.Dmx.ConRitmo && !KRB.Dmx.EnBase, "con musica: el Dell dice ritmo (ConRitmo=" + KRB.Dmx.ConRitmo + ", EnBase=" + KRB.Dmx.EnBase + ")");
    Ok(Math.Round(KRB.Dmx.Bpm) == 120, "con musica: " + Math.Round(KRB.Dmx.Bpm) + " BPM (debe ser 120)");
    Ok(Math.Abs(Prom(i2) - 0.5) < 0.02 && Max(i2) < 0.56, "con musica: un cambio cada " + F(Prom(i2)) + " s (max " + F(Max(i2)) + "; debe ser 0,500)");
    Ok(Math.Abs((p2b - p2) - 12) <= 1, "con musica: " + (p2b - p2) + " golpes en 6 s (deben ser 12: sin golpes de mas)");

    // 3) la musica se corta
    double a3 = T(); Thread.Sleep(5000); double b3 = T();
    List<double> i3 = Intervalos(a3 - 0.6, b3), i3b = Intervalos(a3 + 2, b3);
    Ok(KRB.Dmx.EnBase && Math.Round(KRB.Dmx.Bpm) == 100, "se corta la musica: vuelve el ritmo base (" + Math.Round(KRB.Dmx.Bpm) + " BPM)");
    // el paso que faltaba cae a su hora (0,5 s); el Dell parte al faltar el 2.o golpe (1,0 s) y su primer paso es 0,6 s despues
    Ok(Max(i3) <= 1.15, "se corta la musica: la pausa mas larga es " + F(Max(i3)) + " s (como mucho 1,1 s)");
    Ok(Min(i3) >= 0.45, "se corta la musica: ningun cambio apurado (el mas corto " + F(Min(i3)) + " s)");
    Ok(Math.Abs(Prom(i3b) - 0.6) < 0.02, "se corta la musica: despues, un cambio cada " + F(Prom(i3b)) + " s");

    // 4) un golpe atrasado no prende el ritmo base
    // Golpes() termina medio golpe despues del ultimo: 0,3 s mas = el golpe siguiente llega 0,3 s tarde (0,8 s en total)
    Golpes(3, 0.5); Thread.Sleep(300); bool base4 = KRB.Dmx.EnBase; Golpes(2, 0.5);
    Ok(!base4, "un golpe atrasado (0,8 s con musica a 0,5): no prende el ritmo base (EnBase=" + base4 + ")");
    Thread.Sleep(3000);

    // 5) la musica vuelve justo despues de un golpe del Dell
    long q0 = KRB.Dmx.Pulsos; while (KRB.Dmx.Pulsos == q0) Thread.Sleep(1);
    Thread.Sleep(100); long q1 = KRB.Dmx.Pulsos; KRB.Dmx.Pulsar(); long q2 = KRB.Dmx.Pulsos;
    Ok(q2 == q1, "vuelve la musica 0,1 s despues de un golpe del Dell: el mismo golpe no se cuenta dos veces (" + q1 + " -> " + q2 + ")");
    Golpes(3, 0.5);
    Ok(KRB.Dmx.ConRitmo && !KRB.Dmx.EnBase, "vuelve la musica: manda la musica otra vez");

    corre = false;
    Console.WriteLine(fallas == 0 ? "TODO OK" : fallas + " FALLAS");
    Environment.Exit(fallas == 0 ? 0 : 1);
  }
}
