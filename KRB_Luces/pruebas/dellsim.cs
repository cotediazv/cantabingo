using System; using System.IO; using System.Threading;
class T { static void Main(string[] a){
  string dir = a[0];
  KRB.Web.Root = dir; KRB.Web.ConfigPath = Path.Combine(dir, "luces.json"); KRB.Bitacora.Carpeta = dir; KRB.Obs.Archivo = Path.Combine(dir, "obs.txt");
  KRB.Dmx.Start("simulacion", "auto"); KRB.Web.CargarMomentos(); KRB.Web.CargarSilencioCanales(); KRB.Web.ReponerUltimo(); KRB.Web.VueltaDjSeg = int.Parse(a[2]); KRB.Web.Start(int.Parse(a[1]));
  Console.WriteLine("listo"); Thread.Sleep(Timeout.Infinite); } }
