using System; using System.IO; using System.Threading;
// Dell simulado por local (Frida, 9 dic): igual que dellsim.cs, y ademas lee local-sim.txt (lo arma candados.js desde luces.json):
// local, horario y estrobo de la Previa, y repone panico, grupos a mano y posiciones guardadas como al abrir el programa.
class T { static void Main(string[] a){
  string dir = a[0];
  KRB.Web.Root = dir; KRB.Web.ConfigPath = Path.Combine(dir, "luces.json"); KRB.Bitacora.Carpeta = dir; KRB.Obs.Archivo = Path.Combine(dir, "obs.txt");
  string loc = "kennedy", hor = "", est = "NO";
  string pl = Path.Combine(dir, "local-sim.txt");
  if (File.Exists(pl)) foreach (string x in File.ReadAllText(pl).Split('\n')) { int i = x.IndexOf('='); if (i < 0) continue; string k = x.Substring(0, i), v = x.Substring(i + 1).Trim();
    if (k == "local") loc = v; else if (k == "horario") hor = v; else if (k == "estrobo") est = v; }
  KRB.Web.Local = loc; Console.Error.WriteLine("horario: " + KRB.Aviso.CargarHorario(hor));
  // mismo orden que krb_luces.ps1: candados, panico y grupos a mano, y recien ahi lo ultimo que se apreto (sin destello)
  KRB.Dmx.Start("simulacion", "auto"); KRB.Web.CargarMomentos(); KRB.Web.CargarSilencioCanales(); KRB.Web.VueltaDjSeg = int.Parse(a[2]);
  string pc = Path.Combine(dir, "candados.txt");
  if (File.Exists(pc)) { string[] l = File.ReadAllText(pc).Split('\n'); if (l.Length > 2) Console.Error.WriteLine("candados: " + (est == "NO" ? KRB.Dmx.CargarCandados(string.Join("\n", l, 2, l.Length - 2), l[0], l[1]) : KRB.Dmx.CargarCandados(string.Join("\n", l, 2, l.Length - 2), l[0], l[1], est))); }
  KRB.Web.ReponerPanicoMano();
  KRB.Web.ReponerUltimo();
  KRB.Web.Start(int.Parse(a[1]));
  Console.WriteLine("listo"); Thread.Sleep(Timeout.Infinite); } }
