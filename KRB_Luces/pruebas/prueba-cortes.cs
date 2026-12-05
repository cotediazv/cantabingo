// Prueba de los cortes del cable uDMX (Code 0, 5 dic). Sin cable: se llama por reflexion a lo que corre en el Dell.
// Uso (desde KRB_Luces/pruebas): extraer krb.cs, mcs -warnaserror ... -out:krb.dll; mcs -r:krb.dll -out:prueba-cortes.exe prueba-cortes.cs; mono prueba-cortes.exe
using System; using System.IO; using System.Reflection; using System.Threading;
class P {
  static int fallas = 0, n = 0;
  static void Revisa(string que, bool ok, string det) { n++; if (!ok) fallas++; Console.WriteLine((ok ? "OK    " : "FALLA ") + que + (det != "" ? " — " + det : "")); }
  static void Main() {
    BindingFlags F = BindingFlags.NonPublic | BindingFlags.Public | BindingFlags.Static;
    Type D = typeof(KRB.Dmx), U = typeof(KRB.UDmx);
    string dir = Path.Combine(Path.GetTempPath(), "krbcortes" + DateTime.Now.Ticks); Directory.CreateDirectory(dir);
    KRB.Bitacora.Carpeta = dir;
    MethodInfo rev = D.GetMethod("RevisarEstado", F);
    // ---- 1. Al fallar un envio, el siguiente manda todo de nuevo de inmediato (no espera el refresco de 1 s) ----
    byte[] fr = new byte[513]; for (int i = 1; i <= 40; i++) fr[i] = (byte)(i * 5);
    U.GetField("previo", F).SetValue(null, (byte[])fr.Clone()); U.GetField("maxUsado", F).SetValue(null, 40);
    U.GetField("ultimoEnvio", F).SetValue(null, DateTime.UtcNow);
    bool sinEnvio = KRB.UDmx.Enviar(fr);                       // nada cambio: no manda (devuelve true sin tocar el cable)
    byte[] fr2 = (byte[])fr.Clone(); fr2[3] = 1;
    bool f1 = KRB.UDmx.Enviar(fr2);                            // cambio y el cable esta cerrado: falla
    byte[] prev = (byte[])U.GetField("previo", F).GetValue(null);
    bool limpio = true; for (int i = 1; i <= 512; i++) if (prev[i] != 0) limpio = false;
    bool f2 = KRB.UDmx.Enviar(fr2);                            // mismo cuadro: igual intenta mandarlo (no lo da por enviado)
    Revisa("tras un envio fallido, el proximo intento manda el cuadro completo al tiro", sinEnvio && !f1 && limpio && !f2, "sinEnvio=" + sinEnvio + " fallo=" + !f1 + " previo limpio=" + limpio + " reintenta=" + !f2);
    // ---- 2. Resumen de cortes por hora ----
    KRB.Dmx.Tipo = "udmx"; KRB.Dmx.Conectado = true; rev.Invoke(null, null);   // primera vez: fija la hora y "conectado"
    int h = DateTime.Now.Hour;
    KRB.Dmx.Conectado = false; KRB.Dmx.Errores += 23; rev.Invoke(null, null);
    Thread.Sleep(1300);
    KRB.Dmx.Conectado = true; rev.Invoke(null, null);
    KRB.Dmx.Conectado = false; rev.Invoke(null, null); KRB.Dmx.Conectado = true; rev.Invoke(null, null);
    D.GetField("horaResumen", F).SetValue(null, (h + 23) % 24);                // simula que cambio la hora
    rev.Invoke(null, null);
    string reg = KRB.Bitacora.Leer(KRB.Bitacora.Noche(DateTime.Now));
    string linea = ""; foreach (string l in reg.Split('\n')) if (l.Contains("Cable en la hora")) linea = l.Trim();
    Revisa("al cambiar la hora queda una linea con los cortes, el mas largo y los envios fallidos", linea.Contains("2 cortes") && linea.Contains("23 envios fallidos") && linea.Contains("el mas largo 1."), linea);
    rev.Invoke(null, null); D.GetField("horaResumen", F).SetValue(null, (h + 22) % 24); rev.Invoke(null, null);
    int lineas = 0; foreach (string l in KRB.Bitacora.Leer(KRB.Bitacora.Noche(DateTime.Now)).Split('\n')) if (l.Contains("Cable en la hora")) lineas++;
    Revisa("una hora sin cortes ni fallos no deja linea", lineas == 1, lineas + " lineas");
    Revisa("cada corte sigue anotado como antes (DESCONECTADO y conectado)", reg.Contains("CABLE DMX DESCONECTADO") && reg.Contains("Cable DMX conectado"), "");
    Console.WriteLine((n - fallas) + " de " + n + " revisiones OK");
    Environment.Exit(fallas > 0 ? 1 : 0);
  }
}
