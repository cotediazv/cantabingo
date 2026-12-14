using System; using System.IO; using System.Threading;
class T { static void Main(string[] a){
  string dir = a[0];
  // SALA_URL: la Sala de juegos simulada (prueba-fluidez.js revisa la hora del Dell contra ella); sin la variable, la de siempre
  string su = Environment.GetEnvironmentVariable("SALA_URL"); if (!string.IsNullOrEmpty(su)) KRB.Web.SalaUrl = su;
  KRB.Web.Root = dir; KRB.Web.ConfigPath = Path.Combine(dir, "luces.json"); KRB.Bitacora.Carpeta = dir; KRB.Obs.Archivo = Path.Combine(dir, "obs.txt");
  KRB.Dmx.Start("simulacion", "auto"); KRB.Web.CargarMomentos(); KRB.Web.CargarSilencioCanales(); KRB.Web.ReponerUltimo(); KRB.Web.VueltaDjSeg = int.Parse(a[2]);
  // candados.txt (lo arma pruebas/candados.js desde luces.json, igual que krb_luces.ps1 al arrancar)
  string pc = Path.Combine(dir, "candados.txt");
  if (File.Exists(pc)) { string[] l = File.ReadAllText(pc).Split('\n'); if (l.Length > 2) Console.Error.WriteLine("candados: " + KRB.Dmx.CargarCandados(string.Join("\n", l, 2, l.Length - 2), l[0], l[1])); }
  KRB.Web.Start(int.Parse(a[1]));
  Console.WriteLine("listo"); Thread.Sleep(Timeout.Infinite); } }
