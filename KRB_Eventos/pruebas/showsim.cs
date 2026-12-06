using System; using System.IO; using System.Threading; using System.Collections.Generic;
// Notebook simulado para las pruebas de Luces de Eventos: el mismo motor (C# de motor/krb_eventos.ps1) sin cable, con los candados
// y los canales de estrobo y masters plenos del luces.json del evento (como lo hace krb_eventos.ps1 al arrancar).
// Uso: showsim.exe <carpeta del evento> <puerto> [carpeta del panel]
class T { static void Main(string[] a){
  string dir = a[0];
  KRB.Web.Root = dir; if (a.Length > 2) KRB.Web.Panel = a[2]; KRB.Web.ConfigPath = Path.Combine(dir, "luces.json"); KRB.Bitacora.Carpeta = dir; KRB.Web.SalaUrl = ""; KRB.Aviso.Tema = "";
  KRB.Dmx.Start("simulacion", "auto"); KRB.Web.CargarSilencioCanales(); KRB.Web.ReponerUltimo();
  string pc = Path.Combine(dir, "candados.txt");
  string[] l = File.ReadAllText(pc).Split('\n');
  Console.Error.WriteLine("candados: " + KRB.Dmx.CargarCandados(string.Join("\n", l, 2, l.Length - 2), l[0], l[1]));
  List<int> ec = new List<int>(), pl = new List<int>();
  foreach (string x in File.ReadAllText(Path.Combine(dir, "estrobo.txt")).Split('|')[0].Split(',')) { int c; if (int.TryParse(x, out c)) ec.Add(c); }
  foreach (string x in File.ReadAllText(Path.Combine(dir, "estrobo.txt")).Split('|')[1].Split(',')) { int c; if (int.TryParse(x, out c)) pl.Add(c); }
  KRB.Dmx.EstroboCh = ec.ToArray(); KRB.Dmx.PlenoCh = pl.ToArray();
  if (System.Text.RegularExpressions.Regex.IsMatch(File.ReadAllText(KRB.Web.ConfigPath), "\"sin_verde\"\\s*:\\s*false")) KRB.Dmx.SinVerde = false;
  KRB.Click.Iniciar();                 // en Linux no hay entrada de audio (winmm): queda reintentando; los golpes se simulan
  KRB.Web.Start(int.Parse(a[1]));
  Console.WriteLine("listo"); Thread.Sleep(Timeout.Infinite); } }
