# ============================================================
#  LUCES DE EVENTOS KRB - motor DMX para shows fuera de los locales
#  Producto aparte (Cote, 6 dic: "las luces tienen que ser de eventos"). Sin nada de red hacia afuera:
#  sin tunel, sin actualizacion automatica, sin subir registros, sin OBS, sin avisos al celular, sin la Sala.
#  Cada evento es una carpeta en eventos\ (luces.json + programa.js). INICIAR.bat elige el evento y llama:
#     powershell -File motor\krb_eventos.ps1 -Evento eventos\<carpeta>
#  Panel: panel\panel.html (una tecla por cancion; el programa sale de programa.js del evento).
#  El motor (C# de abajo) es el de LUCES KRB, probado; recibe ordenes del panel por WiFi y las envia al cable USB a DMX 512.
# ============================================================
param([string]$Evento = "", [string]$Config = "")

$ErrorActionPreference = "Stop"
$motor = Split-Path -Parent $MyInvocation.MyCommand.Path
$base = Split-Path -Parent $motor                                  # carpeta KRB_Eventos
$configDada = $Config -ne ""
$script:inicioSuite = [DateTime]::UtcNow.Ticks

# Carpeta del evento: la que llega de INICIAR.bat (-Evento) o la de un luces.json dado (-Config, pruebas)
if ($configDada) { $root = Split-Path -Parent (Resolve-Path $Config) }
elseif ($Evento -ne "") { $root = (Resolve-Path $Evento).Path }
else { Write-Host "  Falta elegir el evento: abrir INICIAR.bat" -ForegroundColor Red; Start-Sleep -Seconds 8; exit 1 }

# Si ya habia otra copia abierta, se cierra: dos copias se pelean el cable USB-DMX.
try {
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction Stop | Where-Object {
    $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine -like "*krb_eventos.ps1*"
  } | ForEach-Object {
    Write-Host ("  Se cerro una copia anterior (proceso " + $_.ProcessId + ").") -ForegroundColor DarkYellow
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Milliseconds 800
} catch {}

# Lo que muestra la ventana queda tambien en registro.txt del evento (para revisar si algo falla)
if (-not $configDada) { try { Start-Transcript -Path (Join-Path $root "registro.txt") -Force | Out-Null } catch {} }

if ($Config -eq "") { $Config = Join-Path $root "luces.json" }
$cfg = Get-Content $Config -Raw -Encoding UTF8 | ConvertFrom-Json

$cs = @'
#pragma warning disable
using System;
using System.IO;
using System.IO.Ports;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using Microsoft.Win32;

namespace KRB {

  // ---------- Cable FTDI por su driver propio (ftd2xx.dll), como Freestyler ----------
  // Muchos cables USB-DMX baratos (FTDI) no crean un puerto COM: los programas como Freestyler les hablan
  // directo por el driver de FTDI. Si no hay puerto COM, la suite usa este camino.
  public static class Ftdi {
    [DllImport("ftd2xx.dll")] public static extern uint FT_CreateDeviceInfoList(ref uint n);
    [DllImport("ftd2xx.dll")] public static extern uint FT_Open(int idx, ref IntPtr h);
    [DllImport("ftd2xx.dll")] public static extern uint FT_Close(IntPtr h);
    [DllImport("ftd2xx.dll")] public static extern uint FT_ResetDevice(IntPtr h);
    [DllImport("ftd2xx.dll")] public static extern uint FT_SetBaudRate(IntPtr h, uint baud);
    [DllImport("ftd2xx.dll")] public static extern uint FT_SetDataCharacteristics(IntPtr h, byte bits, byte stop, byte parity);
    [DllImport("ftd2xx.dll")] public static extern uint FT_SetFlowControl(IntPtr h, ushort flow, byte xon, byte xoff);
    [DllImport("ftd2xx.dll")] public static extern uint FT_ClrRts(IntPtr h);
    [DllImport("ftd2xx.dll")] public static extern uint FT_Purge(IntPtr h, uint mask);
    [DllImport("ftd2xx.dll")] public static extern uint FT_SetBreakOn(IntPtr h);
    [DllImport("ftd2xx.dll")] public static extern uint FT_SetBreakOff(IntPtr h);
    [DllImport("ftd2xx.dll")] public static extern uint FT_Write(IntPtr h, byte[] buf, uint len, ref uint escritos);
  }

  // ---------- Cable uDMX (Anyma, USB 16C0:05DC) por WinUSB ----------
  // El uDMX no es FTDI ni crea puerto COM: genera el DMX solo y recibe los canales por "control transfers" USB.
  // Necesita el driver WinUSB (viene con Windows), asignado una vez con la herramienta Zadig.
  public static class UDmx {
    [StructLayout(LayoutKind.Sequential)]
    struct SP_DEVICE_INTERFACE_DATA { public int cbSize; public Guid InterfaceClassGuid; public int Flags; public IntPtr Reserved; }
    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    struct SETUP { public byte RequestType; public byte Request; public ushort Value; public ushort Index; public ushort Length; }
    [DllImport("setupapi.dll", SetLastError = true)] static extern IntPtr SetupDiGetClassDevs(ref Guid g, IntPtr enumerador, IntPtr ventana, int flags);
    [DllImport("setupapi.dll", SetLastError = true)] static extern bool SetupDiEnumDeviceInterfaces(IntPtr set, IntPtr info, ref Guid g, int i, ref SP_DEVICE_INTERFACE_DATA d);
    [DllImport("setupapi.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool SetupDiGetDeviceInterfaceDetailW(IntPtr set, ref SP_DEVICE_INTERFACE_DATA d, IntPtr detalle, int tam, ref int req, IntPtr info);
    [DllImport("setupapi.dll")] static extern bool SetupDiDestroyDeviceInfoList(IntPtr set);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr CreateFileW(string nombre, uint acceso, uint compartir, IntPtr seg, uint disp, uint flags, IntPtr plantilla);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("winusb.dll", SetLastError = true)] static extern bool WinUsb_Initialize(IntPtr dev, ref IntPtr iface);
    [DllImport("winusb.dll")] static extern bool WinUsb_Free(IntPtr iface);
    [DllImport("winusb.dll", SetLastError = true)] static extern bool WinUsb_ControlTransfer(IntPtr iface, SETUP setup, byte[] buf, uint largo, ref uint pasados, IntPtr ov);
    [DllImport("winusb.dll", SetLastError = true)] static extern bool WinUsb_SetPowerPolicy(IntPtr iface, uint tipo, uint largo, ref byte valor);
    // Suspension selectiva del uDMX (Code 0, 5 dic: causa tipica del "WinUSB error 31" intermitente): se apaga para esta conexion.
    public static string Suspension = "";

    // libusb-win32 (libusb0.dll): el driver que recomienda el fabricante del uDMX. Con WinUSB algunos uDMX
    // quedan con "codigo 10" en Windows; con libusb-win32 funcionan. Se instala tambien con Zadig.
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern void usb_init();
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern int usb_find_busses();
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern int usb_find_devices();
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern IntPtr usb_get_busses();
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern IntPtr usb_open(IntPtr dev);
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern int usb_close(IntPtr h);
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern int usb_set_configuration(IntPtr h, int conf);
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern int usb_control_msg(IntPtr h, int tipo, int pedido, int valor, int indice, byte[] datos, int largo, int espera);
    static IntPtr lusb = IntPtr.Zero;

    // Busca el uDMX con libusb-win32. Estructuras de lusb0_usb.h (LIBUSB_PATH_MAX = 512):
    // usb_bus { next, prev, dirname[512], devices, ... }   usb_device { next, prev, filename[512], bus, descriptor{...idVendor en +8, idProduct en +10} }
    static string AbrirLibusb() {
      try {
        usb_init(); usb_find_busses(); usb_find_devices();
        int P = IntPtr.Size, ofDevices = 2 * P + 512, ofDesc = 3 * P + 512;
        int vistos = 0;
        for (IntPtr bus = usb_get_busses(); bus != IntPtr.Zero; bus = Marshal.ReadIntPtr(bus)) {
          for (IntPtr dev = Marshal.ReadIntPtr(bus, ofDevices); dev != IntPtr.Zero; dev = Marshal.ReadIntPtr(dev)) {
            vistos++;
            int vid = (ushort)Marshal.ReadInt16(dev, ofDesc + 8), pid = (ushort)Marshal.ReadInt16(dev, ofDesc + 10);
            if (vid != 0x16C0 || pid != 0x05DC) continue;
            IntPtr h = usb_open(dev);
            if (h == IntPtr.Zero) return "libusb-win32 ve el uDMX pero no lo pudo abrir";
            usb_set_configuration(h, 1);
            lusb = h; return null;
          }
        }
        return "libusb-win32 no ve un uDMX (" + vistos + " dispositivos con ese driver)";
      } catch (DllNotFoundException) { return "libusb-win32 no esta instalado"; }
      catch (Exception e) { return "libusb-win32: " + e.Message; }
    }

    static IntPtr archivo = IntPtr.Zero, iface = IntPtr.Zero;
    public static bool Abierto { get { return iface != IntPtr.Zero || lusb != IntPtr.Zero; } }
    public static string Driver { get { return lusb != IntPtr.Zero ? "libusb-win32" : "WinUSB"; } }

    // Abre el primer uDMX: primero con WinUSB y, si no, con libusb-win32. Devuelve null si quedo listo, o el motivo si no.
    public static string Abrir() {
      string w = AbrirWinUsb();
      if (w == null) return null;
      string l = AbrirLibusb();
      if (l == null) return null;
      return "WinUSB: " + w + " / " + l;
    }
    static string AbrirWinUsb() {
      Cerrar();
      Guid usb = new Guid("A5DCBF10-6530-11D2-901F-00C04FB951ED");     // interfaz de todos los dispositivos USB con driver
      IntPtr set = SetupDiGetClassDevs(ref usb, IntPtr.Zero, IntPtr.Zero, 0x12);   // PRESENT | DEVICEINTERFACE
      if (set == new IntPtr(-1)) return "no se pudo listar los dispositivos USB";
      string ruta = null; int revisados = 0;
      try {
        for (int i = 0; ; i++) {
          SP_DEVICE_INTERFACE_DATA d = new SP_DEVICE_INTERFACE_DATA(); d.cbSize = Marshal.SizeOf(d);
          if (!SetupDiEnumDeviceInterfaces(set, IntPtr.Zero, ref usb, i, ref d)) break;
          revisados++;
          int req = 0; SetupDiGetDeviceInterfaceDetailW(set, ref d, IntPtr.Zero, 0, ref req, IntPtr.Zero);
          if (req <= 0) continue;
          IntPtr buf = Marshal.AllocHGlobal(req);
          try {
            Marshal.WriteInt32(buf, IntPtr.Size == 8 ? 8 : 6);
            if (SetupDiGetDeviceInterfaceDetailW(set, ref d, buf, req, ref req, IntPtr.Zero)) {
              string p = Marshal.PtrToStringUni(new IntPtr(buf.ToInt64() + 4));
              if (p != null && p.ToLower().Contains("vid_16c0&pid_05dc")) { ruta = p; break; }
            }
          } finally { Marshal.FreeHGlobal(buf); }
        }
      } finally { SetupDiDestroyDeviceInfoList(set); }
      if (ruta == null) return VistoSinDriver() ? "no lo usa (el uDMX esta enchufado pero sin WinUSB funcionando)" : "no hay un uDMX (" + revisados + " dispositivos USB revisados)";
      IntPtr h = CreateFileW(ruta, 0xC0000000, 3, IntPtr.Zero, 3, 0x40000080, IntPtr.Zero);   // lectura/escritura, OPEN_EXISTING, OVERLAPPED
      if (h == new IntPtr(-1)) return "no se pudo abrir el uDMX (error " + Marshal.GetLastWin32Error() + "; esta abierto en otro programa?)";
      IntPtr w = IntPtr.Zero;
      if (!WinUsb_Initialize(h, ref w)) { int err = Marshal.GetLastWin32Error(); CloseHandle(h); return "el uDMX no tiene el driver WinUSB (error " + err + "): instalarlo con Zadig"; }
      archivo = h; iface = w;
      try { byte no = 0; Suspension = WinUsb_SetPowerPolicy(w, 0x81, 1, ref no) ? "apagada" : "no se pudo apagar (error " + Marshal.GetLastWin32Error() + ")"; }   // 0x81 = AUTO_SUSPEND
      catch (Exception e) { Suspension = "no se pudo apagar (" + e.Message + ")"; }
      return null;
    }
    // Se enchufo alguna vez un uDMX (aunque no tenga driver)?
    static bool VistoSinDriver() {
      try { using (RegistryKey k = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Enum\USB\VID_16C0&PID_05DC")) { return k != null; } } catch { return false; }
    }
    public static void Cerrar() {
      try { if (iface != IntPtr.Zero) WinUsb_Free(iface); } catch {}
      try { if (archivo != IntPtr.Zero) CloseHandle(archivo); } catch {}
      try { if (lusb != IntPtr.Zero) usb_close(lusb); } catch {}
      iface = IntPtr.Zero; archivo = IntPtr.Zero; lusb = IntPtr.Zero;
      previo = new byte[513]; maxUsado = 0; ultimoEnvio = DateTime.MinValue;   // al volver a abrir, se manda todo de nuevo
    }
    // Envio al uDMX (Kennedy, 24 nov): el uDMX es USB de baja velocidad y no le gustan los paquetes grandes.
    // Se mandan solo los canales en uso (hasta el ultimo distinto de 0), en paquetes de 128, y solo cuando algo
    // cambia (mas un refresco cada 1 s). El uDMX sigue repitiendo solo los ultimos valores que recibio.
    static byte[] previo = new byte[513];
    static int maxUsado = 0;
    static DateTime ultimoEnvio = DateTime.MinValue;
    public static string UltimoError = "";
    [DllImport("libusb0.dll", CallingConvention = CallingConvention.Cdecl)] static extern IntPtr usb_strerror();
    public static bool Enviar(byte[] frame) {
      int hasta = maxUsado;
      for (int i = 512; i > hasta; i--) if (frame[i] != 0) { hasta = i; break; }
      maxUsado = hasta;
      bool cambio = false;
      for (int i = 1; i <= hasta; i++) if (frame[i] != previo[i]) { cambio = true; break; }
      if (!cambio && (DateTime.UtcNow - ultimoEnvio).TotalMilliseconds < 1000) return true;
      int n = Math.Max(hasta, 1);
      for (int ini = 0; ini < n; ini += 128) {
        int c = Math.Min(128, n - ini);
        byte[] datos = new byte[c]; Array.Copy(frame, 1 + ini, datos, 0, c);
        if (!Control(c, ini, datos)) { previo = new byte[513]; ultimoEnvio = DateTime.MinValue; return false; }   // corte: el proximo intento manda todo de nuevo, al tiro
      }
      Array.Copy(frame, previo, 513); ultimoEnvio = DateTime.UtcNow;
      return true;
    }
    // Comando 2 del uDMX (SetChannelRange): Value = cantidad de canales, Index = primer canal (desde 0), datos = valores
    static bool Control(int cant, int inicio, byte[] datos) {
      if (lusb != IntPtr.Zero) {
        int r = usb_control_msg(lusb, 0x40, 2, cant, inicio, datos, cant, 500);
        if (r < 0) { try { UltimoError = "libusb " + r + ": " + Marshal.PtrToStringAnsi(usb_strerror()); } catch { UltimoError = "libusb " + r; } return false; }
        return true;
      }
      if (iface == IntPtr.Zero) { UltimoError = "uDMX cerrado"; return false; }
      SETUP s = new SETUP(); s.RequestType = 0x40; s.Request = 2; s.Value = (ushort)cant; s.Index = (ushort)inicio; s.Length = (ushort)cant;
      uint pasados = 0;
      if (!WinUsb_ControlTransfer(iface, s, datos, (uint)cant, ref pasados, IntPtr.Zero)) { UltimoError = "WinUSB error " + Marshal.GetLastWin32Error(); return false; }
      return true;
    }
  }

  // ---------- Registro de cada noche (Cote, 25 nov): que escenas y momentos se usaron, a que hora y si fallo el cable ----------
  // Un archivo por noche en registro-noches\AAAA-MM-DD.txt. La noche va de las 6 de la manana a las 6 de la manana
  // siguiente: lo que pasa despues de medianoche queda en la noche que empezo el dia anterior.
  public static class Bitacora {
    public static string Carpeta = "";
    static readonly object BL = new object();
    static string ultimo = "";
    public static string Noche(DateTime t) { return t.AddHours(-6).ToString("yyyy-MM-dd"); }
    public static void Anotar(string texto) {
      if (Carpeta == "" || string.IsNullOrEmpty(texto)) return;
      try {
        lock (BL) {
          DateTime ahora = DateTime.Now;
          if (texto == ultimo) return;                       // sin repetir la misma linea seguida
          ultimo = texto;
          string dir = Path.Combine(Carpeta, "registro-noches"); Directory.CreateDirectory(dir);
          File.AppendAllText(Path.Combine(dir, Noche(ahora) + ".txt"), ahora.ToString("HH:mm:ss") + "  " + texto.Replace("\r", " ").Replace("\n", " ") + "\r\n", new UTF8Encoding(false));
        }
      } catch {}
    }
    public static string Leer(string noche) {
      try { string f = Path.Combine(Path.Combine(Carpeta, "registro-noches"), noche + ".txt"); return File.Exists(f) ? File.ReadAllText(f) : ""; } catch { return ""; }
    }
    public static string[] Noches() {
      try { string dir = Path.Combine(Carpeta, "registro-noches"); if (!Directory.Exists(dir)) return new string[0];
        List<string> r = new List<string>(); foreach (string f in Directory.GetFiles(dir, "*.txt")) r.Add(Path.GetFileNameWithoutExtension(f));
        r.Sort(); r.Reverse(); return r.ToArray(); } catch { return new string[0]; }
    }
  }

  // ---------- Aviso al celular (Cote, 25 nov): si se desconecta el cable DMX en horario de funcionamiento ----------
  // Llega como notificacion de la app ntfy (gratis, sin cuenta). El tema (como una clave) se crea al azar en el Dell
  // y queda en aviso-celular.txt, nunca en el repositorio. Horario: jueves, viernes y sabado de 18:30 a 00:30.
  public static class Aviso {
    public static string Tema = "";
    public static int[] Dias = new int[] { 4, 5, 6 };          // dia en que empieza la noche: 4 jueves, 5 viernes, 6 sabado
    public static int Desde = 18 * 60 + 30, Hasta = 24 * 60 + 30; // minutos desde la medianoche del dia de la noche
    public static bool EnHorario(DateTime t) {
      DateTime d = t.AddHours(-6).Date;                        // lo de despues de medianoche es de la noche anterior
      double m = (t - d).TotalMinutes;
      return Array.IndexOf(Dias, (int)d.DayOfWeek) >= 0 && m >= Desde && m < Hasta;
    }
    // Horario de actividades con margen (media hora antes, una hora despues): ahi el Dell no busca actualizaciones ni se reinicia
    public static bool EnActividad(DateTime t) { return EnHorario(t.AddMinutes(30)) || EnHorario(t.AddMinutes(-60)); }
    public static void Mandar(string texto, bool urgente) {
      if (Tema == "") return;
      string tema = Tema;
      new Thread(() => {
        for (int i = 0; i < 4; i++) {
          try {
            ServicePointManager.SecurityProtocol |= (SecurityProtocolType)3072;   // TLS 1.2
            HttpWebRequest r = (HttpWebRequest)WebRequest.Create("https://ntfy.sh/" + tema);
            r.Method = "POST"; r.Timeout = 15000;
            r.Headers["Title"] = "Luces KRB";
            r.Headers["Priority"] = urgente ? "high" : "default";
            r.Headers["Tags"] = urgente ? "warning" : "white_check_mark";
            byte[] b = Encoding.UTF8.GetBytes(texto); r.ContentType = "text/plain; charset=utf-8"; r.ContentLength = b.Length;
            using (Stream o = r.GetRequestStream()) o.Write(b, 0, b.Length);
            using (WebResponse w = r.GetResponse()) {}
            Bitacora.Anotar("Aviso al celular enviado: " + texto); return;
          } catch { Thread.Sleep(20000); }
        }
        Bitacora.Anotar("No se pudo mandar el aviso al celular (sin internet?): " + texto);
      }) { IsBackground = true }.Start();
    }
  }

  // ---------- OBS: transmite solo en su horario (Cote, 27 nov: «jueves a sabado de 20 a 00:30 hrs») ----------
  // El programa de luces le habla a OBS por su servidor WebSocket (viene con OBS 28 o mas nuevo; se activa una vez en
  // OBS > Herramientas > Ajustes del servidor WebSocket). La clave de OBS se escribe en el panel de luces y queda en
  // obs.txt (nunca en el repositorio). A las 20:00 parte y a las 00:30 para. Si OBS se cae y se vuelve a abrir dentro del
  // horario, vuelve a partir; si alguien la detiene a mano dentro del horario, no se vuelve a prender.
  public static class Obs {
    public static string Clave = "", Archivo = "", Estado = "sin configurar";
    public static bool Transmitiendo = false;
    public const string Horario = "jueves, viernes y sabado de 20:00 a 00:30";
    static int previo = -1;             // -1: no se sabe; 0: fuera del horario; 1: dentro
    static bool caido = true;           // la ultima vez OBS no respondio
    static bool transmitiaAlCaer = false;
    static readonly object OL = new object();
    public static bool EnHorario(DateTime t) {
      DateTime d = t.AddHours(-6).Date; double m = (t - d).TotalMinutes; int dw = (int)d.DayOfWeek;
      return (dw == 4 || dw == 5 || dw == 6) && m >= 20 * 60 && m < 24 * 60 + 30;
    }
    static string B64Sha(string x) { using (System.Security.Cryptography.SHA256 h = System.Security.Cryptography.SHA256.Create()) return Convert.ToBase64String(h.ComputeHash(Encoding.UTF8.GetBytes(x))); }
    static string Recibir(System.Net.WebSockets.ClientWebSocket ws) {
      byte[] buf = new byte[65536]; StringBuilder sb = new StringBuilder();
      while (true) {
        var t = ws.ReceiveAsync(new ArraySegment<byte>(buf), CancellationToken.None);
        if (!t.Wait(5000)) throw new Exception("OBS no contesto");
        sb.Append(Encoding.UTF8.GetString(buf, 0, t.Result.Count));
        if (t.Result.EndOfMessage) return sb.ToString();
      }
    }
    static void Mandar(System.Net.WebSockets.ClientWebSocket ws, string j) {
      byte[] b = Encoding.UTF8.GetBytes(j);
      if (!ws.SendAsync(new ArraySegment<byte>(b), System.Net.WebSockets.WebSocketMessageType.Text, true, CancellationToken.None).Wait(5000)) throw new Exception("no se pudo mandar a OBS");
    }
    static string Campo(string j, string k) { var m = System.Text.RegularExpressions.Regex.Match(j, "\"" + k + "\"\\s*:\\s*\"([^\"]*)\""); return m.Success ? m.Groups[1].Value : null; }
    // Una conexion corta por cada pedido (OBS 5: Hello -> Identify -> Identified -> Request -> Response)
    // Consulta libre para el diagnostico del Dell (estadisticas, codificador, etc.). Nunca cambia nada en OBS.
    public static string Consultar(string tipo, string datos) { try { return Pedir(tipo, datos); } catch (Exception e) { return "{\"error\":\"" + (e.InnerException != null ? e.InnerException.Message : e.Message).Replace("\"", "'") + "\"}"; } }
    static string Pedir(string tipo) { return Pedir(tipo, null); }
    static string Pedir(string tipo, string datos) {
      using (System.Net.WebSockets.ClientWebSocket ws = new System.Net.WebSockets.ClientWebSocket()) {
        if (!ws.ConnectAsync(new Uri("ws://127.0.0.1:4455"), CancellationToken.None).Wait(4000)) throw new Exception("OBS no esta abierto o su servidor WebSocket esta apagado");
        string hola = Recibir(ws), auth = "";
        string ch = Campo(hola, "challenge"), sal = Campo(hola, "salt");
        if (ch != null && sal != null) { if (Clave == "") throw new Exception("falta la clave de OBS"); auth = ",\"authentication\":\"" + B64Sha(B64Sha(Clave + sal) + ch) + "\""; }
        Mandar(ws, "{\"op\":1,\"d\":{\"rpcVersion\":1" + auth + "}}");
        string id = Recibir(ws); if (id.IndexOf("\"op\":2") < 0 && id.IndexOf("\"op\": 2") < 0) throw new Exception("OBS no acepto la clave");
        Mandar(ws, "{\"op\":6,\"d\":{\"requestType\":\"" + tipo + "\",\"requestId\":\"krb\"" + (datos != null ? ",\"requestData\":" + datos : "") + "}}");
        string r = Recibir(ws);
        try { ws.CloseAsync(System.Net.WebSockets.WebSocketCloseStatus.NormalClosure, "", CancellationToken.None).Wait(1000); } catch {}
        return r;
      }
    }
    // Cote (28 nov): «OBS no partio solo a las 20:00». Antes, si OBS rechazaba la orden de partir, se daba por hecha y no se
    // volvia a intentar. Ahora: al entrar al horario queda «por partir» y se insiste cada 10 s hasta que OBS confirma que esta
    // transmitiendo (y se anota el motivo si OBS dice que no); igual al terminar el horario, hasta que confirma que paro.
    static bool porPartir = false, porParar = false; static int intentos = 0;
    public static DateTime? Reloj = null;                    // solo para probar (null = la hora real)
    static string Resultado(string r) {                    // null si OBS dijo que si; si no, su motivo
      if (System.Text.RegularExpressions.Regex.IsMatch(r, "\"result\"\\s*:\\s*true")) return null;
      string c = Campo(r, "comment"); var m = System.Text.RegularExpressions.Regex.Match(r, "\"code\"\\s*:\\s*(\\d+)");
      return (c ?? "sin detalle") + (m.Success ? " (codigo " + m.Groups[1].Value + ")" : "");
    }
    public static void Revisar() {
      lock (OL) {
        bool debe = EnHorario(Reloj ?? DateTime.Now); int ahora = debe ? 1 : 0;
        try {
          string r = Pedir("GetStreamStatus");
          Transmitiendo = System.Text.RegularExpressions.Regex.IsMatch(r, "\"outputActive\"\\s*:\\s*true");
          if (debe && previo != 1) { porPartir = true; porParar = false; intentos = 0; }          // entro al horario (o el programa partio dentro)
          if (!debe && previo == 1) { porParar = true; porPartir = false; intentos = 0; }        // termino el horario
          // «si se cierra OBS y se vuelve a abrir, que se ponga a transmitir de nuevo»
          if (caido && !Transmitiendo && (debe || transmitiaAlCaer)) { porPartir = true; intentos = 0; Bitacora.Anotar("OBS: se volvio a abrir; se retoma la transmision"); }
          if (porPartir) {
            if (Transmitiendo) { porPartir = false; Bitacora.Anotar("OBS: transmitiendo (confirmado por OBS)"); }
            else { intentos++; string no = Resultado(Pedir("StartStream"));
              if (no == null) Bitacora.Anotar("OBS: se pidio partir la transmision (intento " + intentos + ")");
              else if (intentos <= 3 || intentos % 30 == 0) Bitacora.Anotar("OBS NO PARTIO la transmision (intento " + intentos + "): " + no); }
          }
          if (porParar) {
            if (!Transmitiendo) { porParar = false; Bitacora.Anotar("OBS: transmision detenida (horario: " + Horario + ")"); }
            else { intentos++; string no = Resultado(Pedir("StopStream"));
              if (no != null && (intentos <= 3 || intentos % 30 == 0)) Bitacora.Anotar("OBS NO PARO la transmision (intento " + intentos + "): " + no); }
          }
          // Cote (28 nov): «que OBS no grabe cuando transmite» (llenaba el disco). Si esta grabando mientras transmite, se detiene
          if (Transmitiendo) { string rg = Pedir("GetRecordStatus");
            if (System.Text.RegularExpressions.Regex.IsMatch(rg, "\"outputActive\"\\s*:\\s*true")) { Pedir("StopRecord"); Bitacora.Anotar("OBS estaba grabando mientras transmitia: se detuvo la grabacion (para no llenar el disco)"); } }
          if (caido) Bitacora.Anotar("OBS: conectado con el programa de luces");
          caido = false; previo = ahora;
          Estado = "conectado" + (porPartir ? " (intentando partir: " + intentos + " intentos)" : "");
        } catch (Exception e) {
          string m = e.InnerException != null ? e.InnerException.Message : e.Message;
          if (!caido) { Bitacora.Anotar("OBS: no responde (" + m + ")"); transmitiaAlCaer = Transmitiendo || porPartir; }
          caido = true; Estado = m;
        }
      }
    }
    // OBS se abre solo si se cerro (Cote, 28 nov: «que todo funcione en el show… que el Dell no se caiga»): si en su horario (o
    // si estaba transmitiendo) OBS lleva 20 s sin responder y no esta abierto, el Dell lo abre de nuevo, sin la pantalla de
    // «modo seguro» que OBS muestra despues de caerse, y pide transmitir. Como mucho un intento por minuto. Avisa al celular.
    static DateTime caidoDesde = DateTime.MinValue, ultimoAbrir = DateTime.MinValue;
    static string RutaObs() {
      string[] c = { @"C:\Program Files\obs-studio\bin\64bit\obs64.exe", @"C:\Program Files (x86)\obs-studio\bin\64bit\obs64.exe" };
      foreach (string x in c) if (File.Exists(x)) return x;
      try { using (RegistryKey k = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\OBS Studio")) { string d = k == null ? null : k.GetValue("") as string; if (d != null && File.Exists(Path.Combine(d, @"bin\64bit\obs64.exe"))) return Path.Combine(d, @"bin\64bit\obs64.exe"); } } catch {}
      return null;
    }
    public static void Vigilar() {
      if (!caido) { caidoDesde = DateTime.MinValue; return; }
      if (caidoDesde == DateTime.MinValue) caidoDesde = DateTime.Now;
      bool debe = EnHorario(Reloj ?? DateTime.Now);
      if (!(debe || transmitiaAlCaer) || Clave == "") return;
      if ((DateTime.Now - caidoDesde).TotalSeconds < 20 || (DateTime.Now - ultimoAbrir).TotalSeconds < 60) return;
      if (Process.GetProcessesByName("obs64").Length > 0) return;          // esta abierto (quizas cargando): no se toca
      string ruta = RutaObs(); if (ruta == null) { Estado = "OBS cerrado y no se encontro obs64.exe para abrirlo"; return; }
      ultimoAbrir = DateTime.Now;
      try {
        ProcessStartInfo pi = new ProcessStartInfo(ruta, "--disable-shutdown-check --startstreaming");
        pi.WorkingDirectory = Path.GetDirectoryName(ruta); pi.UseShellExecute = true; Process.Start(pi);
        Bitacora.Anotar("OBS estaba cerrado: el Dell lo abrio de nuevo y pidio transmitir");
        Aviso.Mandar("OBS se habia cerrado en el show. El Dell lo abrio de nuevo (" + DateTime.Now.ToString("HH:mm") + ").", true);
      } catch (Exception e) { Bitacora.Anotar("OBS: no se pudo abrir (" + e.Message + ")"); }
    }
    public static void Iniciar(string carpeta) {
      new Thread(() => { Thread.Sleep(15000); while (true) { try { RevisarStandby(); } catch {} Thread.Sleep(20000); } }) { IsBackground = true }.Start();
      Archivo = Path.Combine(carpeta, "obs.txt");
      try { if (File.Exists(Archivo)) Clave = File.ReadAllText(Archivo).Trim(); } catch {}
      new Thread(() => { Thread.Sleep(20000); while (true) { if (Clave != "" || File.Exists(Archivo)) { Revisar(); try { Vigilar(); } catch {} } Thread.Sleep(10000); } }) { IsBackground = true }.Start();
    }
    // Luces en Standby solas a las 19:00, jueves a sabado (Cote, 27 nov). Una vez por noche, hasta las 00:30; si el programa
    // parte dentro de ese rato (por ejemplo, despues de un corte de luz), tambien, porque el cable parte con todo apagado.
    static string standbyNoche = null;
    // Interruptor (Cote, 28 nov: «el aviso automatico para que hoy se prendan solas las luces a las 7, desactivenlo… de la
    // proxima semana empezamos con eso»): apagado. Se vuelve a prender con "standby_automatico": true en luces.json.
    public static bool StandbyAuto = false;
    public static void RevisarStandby() {
      if (!StandbyAuto) return;
      DateTime t = Reloj ?? DateTime.Now, d = t.AddHours(-6).Date; double m = (t - d).TotalMinutes; int dw = (int)d.DayOfWeek;
      string noche = d.ToString("yyyy-MM-dd");
      // la noche ya hecha queda en un archivo: si el programa se vuelve a abrir en pleno show, NO repite el Standby
      // (registro del 27 nov: se repitio a las 20:22 y 20:58, despues de que el programa se cerro solo)
      string marca = Path.Combine(Path.GetDirectoryName(Archivo) ?? ".", "standby-noche.txt");
      if (standbyNoche == null) { try { standbyNoche = File.Exists(marca) ? File.ReadAllText(marca).Trim() : ""; } catch { standbyNoche = ""; } }
      if ((dw == 4 || dw == 5 || dw == 6) && m >= 19 * 60 && m < 24 * 60 + 30 && standbyNoche != noche) {
        standbyNoche = noche; try { File.WriteAllText(marca, noche); } catch {}
        string porque = Web.StandbyNoVa();
        if (porque != "") Bitacora.Anotar("Luces: el Standby automatico de las 19:00 no se puso (" + porque + ")");
        else if (Web.MomentoProgramado("standby_inicio")) Bitacora.Anotar("Luces: Standby automatico de las 19:00");
      }
    }
    public static void GuardarClave(string c) {
      Clave = (c ?? "").Trim(); try { File.WriteAllText(Archivo, Clave); } catch {}
      Bitacora.Anotar("OBS: se guardo la clave del servidor WebSocket");
    }
  }

  // ---------- Efectos que corren en el Dell (siguen aunque el iPad se bloquee) ----------
  public class Efecto {
    public string Tipo;                       // "seno" o "sec"
    public int[] Ch; public double[] Centro; public double[] Amp; public double Periodo;
    public List<Dictionary<int, int>> Pasos; public double T; public double Fx;
    public double Inicio;
    public double Ritmo;                      // > 0: avanza con los golpes de la musica (golpes por paso o por vuelta)
    public long PulsoBase;
    public double Espera;                     // > 0: parte despues de tantos segundos (luz base: despues del fundido)
  }

  // ---------- Salida DMX: un universo de 512 canales, con fundidos ----------
  public static class Dmx {
    static double[] cur = new double[513];
    static double[] tgt = new double[513];
    static double[] rate = new double[513];        // unidades DMX por segundo
    static readonly object L = new object();
    static SerialPort port;
    static Thread th;
    public static string Tipo = "simulacion";
    public static string Puerto = "auto";
    public static string PuertoUsado = "";
    public static bool Conectado = false;
    public static string Error = "";
    public static long Tramas = 0;
    public static long Errores = 0;                 // envios fallidos (para ver en Probar canales)
    static Dictionary<string, Efecto> efectos = new Dictionary<string, Efecto>();
    static Stopwatch reloj = Stopwatch.StartNew();

    public static void PonerEfecto(string id, Efecto e) {
      lock (L) { e.Inicio = reloj.Elapsed.TotalSeconds + e.Espera; e.PulsoBase = Pulsos; efectos[id] = e; }
    }
    // Golpes de la musica (panel del DJ, 25 nov): el panel escucha el bombo y la caja y manda cada golpe.
    // Los efectos con Ritmo avanzan con los golpes; si dejan de llegar, siguen solos con su tiempo.
    public static long Pulsos = 0;
    static double ultimoPulso = -100, intervaloPulso = 0.5;
    public static void Pulsar() {
      lock (L) {
        double ahora = reloj.Elapsed.TotalSeconds, d = ahora - ultimoPulso;
        if (d > 0.2 && d < 2.0) intervaloPulso = intervaloPulso * 0.7 + d * 0.3;
        ultimoPulso = ahora; Pulsos++;
      }
    }
    public static double Bpm { get { return 60.0 / intervaloPulso; } }
    public static bool ConRitmo { get { return reloj.Elapsed.TotalSeconds - ultimoPulso < Math.Max(2.5, 3 * intervaloPulso); } }
    public static void QuitarEfecto(string id) { lock (L) { efectos.Remove(id); } }
    public static void QuitarEfectos() { lock (L) { efectos.Clear(); } }
    // Luz base (Cote, 7 dic: el paso a la base con un fundido suave, no seco): los canales que movian los efectos quedan en el
    // valor que tenian en la salida, para que el fundido parta desde ahi. Se quitan todos los efectos menos el indicado (el estrobo a mano).
    static byte[] conEfectos = new byte[513];
    public static void Congelar(string menos) {
      lock (L) {
        List<string> fuera = new List<string>();
        foreach (KeyValuePair<string, Efecto> kv in efectos) {
          if (kv.Key == menos) continue; fuera.Add(kv.Key); Efecto e = kv.Value;
          if (e.Tipo == "seno" && e.Ch != null) { foreach (int c in e.Ch) Fijar(c); }
          else if (e.Pasos != null) { foreach (Dictionary<int, int> p in e.Pasos) foreach (int c in p.Keys) Fijar(c); }
        }
        foreach (string id in fuera) efectos.Remove(id);
      }
    }
    static void Fijar(int c) { if (c < 1 || c > 512) return; cur[c] = conEfectos[c]; tgt[c] = cur[c]; rate[c] = 0; }
    public static string[] Efectos() { lock (L) { return new List<string>(efectos.Keys).ToArray(); } }

    static void AplicarEfectos(byte[] frame) {
      double ahora = reloj.Elapsed.TotalSeconds;
      bool conRitmo = ahora - ultimoPulso < Math.Max(2.5, 3 * intervaloPulso);
      double fraccion = Math.Min(1, Math.Max(0, (ahora - ultimoPulso) / intervaloPulso));
      bool lento = SinJuego;                                  // candado: fuera de los juegos, estroboscopica solo con su boton
      HashSet<int> tomE = TomadasCh;                          // las cabezas tomadas por el operador: ningun efecto que ya estaba corriendo las pisa (5 dic)
      foreach (KeyValuePair<string, Efecto> kv in efectos) {
        Efecto e = kv.Value;
        double t = ahora - e.Inicio;
        if (t < 0) continue;                                   // todavia esperando (luz base: parte despues del fundido)
        // con ritmo: cuantos golpes van desde que partio el efecto (con la fraccion hasta el proximo golpe)
        double golpes = (e.Ritmo > 0 && conRitmo) ? (Pulsos - e.PulsoBase - 1) + fraccion : -1;
        if (lento && e.Tipo == "sec" && kv.Key != "dj-estrobo" && e.Pasos.Count > 1) {
          double paso = golpes >= 0 ? e.Ritmo * intervaloPulso : e.T;
          if (paso < MinPaso) { golpes = -1; e = new Efecto { Tipo = e.Tipo, Pasos = e.Pasos, T = MinPaso, Fx = e.Fx, Inicio = e.Inicio, Ritmo = 0 }; }
        }
        if (e.Tipo == "seno") {
          for (int k = 0; k < e.Ch.Length; k++) {
            double fase = golpes >= 0 ? golpes / e.Ritmo : t / Math.Max(0.5, e.Periodo);
            double v = e.Centro[k] + e.Amp[k] * Math.Sin(2 * Math.PI * (k + 1) * fase);
            if (!tomE.Contains(e.Ch[k])) Poner(frame, e.Ch[k], v);
          }
        } else if (e.Tipo == "sec" && e.Pasos.Count > 0) {
          int n = e.Pasos.Count;
          double pos = golpes >= 0 ? golpes / e.Ritmo : t / Math.Max(0.03, e.T);
          if (pos < 0) pos = 0;
          int i = (int)Math.Floor(pos) % n, j = (i + 1) % n;
          double frac = pos - Math.Floor(pos);
          double w = (e.Fx > 0 && frac > 1 - e.Fx) ? (frac - (1 - e.Fx)) / e.Fx : 0;
          HashSet<int> chs = new HashSet<int>();
          foreach (Dictionary<int, int> p in e.Pasos) foreach (int c in p.Keys) chs.Add(c);
          foreach (int c in chs) {
            if (c < 1 || c > 512 || tomE.Contains(c)) continue;
            int a, b;
            if (!e.Pasos[i].TryGetValue(c, out a)) a = frame[c];
            if (!e.Pasos[j].TryGetValue(c, out b)) b = frame[c];
            Poner(frame, c, Salto[c] ? a : a + (b - a) * w);
          }
        }
      }
    }
    static void Poner(byte[] frame, int c, double v) {
      if (c < 1 || c > 512) return;
      if (v < 0) v = 0; if (v > 255) v = 255;
      frame[c] = (byte)Math.Round(v);
    }

    public static void Start(string tipo, string puerto) {
      Tipo = tipo.ToLower(); Puerto = puerto;
      Abrir();
      th = new Thread(Loop); th.IsBackground = true; th.Start();
    }

    static IntPtr ftdi = IntPtr.Zero;              // cable abierto por el driver de FTDI (sin puerto COM)

    // Puerto COM de un cable USB (FTDI = \Device\VCPn; otros = USBSER). Asi "auto" no toma un COM de Bluetooth o de la placa.
    static string ComUsb() {
      try {
        using (RegistryKey k = Registry.LocalMachine.OpenSubKey(@"HARDWARE\DEVICEMAP\SERIALCOMM")) {
          if (k == null) return null;
          foreach (string n in k.GetValueNames()) {
            string v = k.GetValue(n) as string, u = n.ToUpper();
            if (v != null && (u.Contains("VCP") || u.Contains("USBSER") || u.Contains("SILABSER") || u.Contains("CH341"))) return v;
          }
        }
      } catch {}
      return null;
    }

    // Abre el primer cable FTDI por su driver (ftd2xx.dll): 250000 baudios, 8 bits, 2 de parada, sin paridad.
    static string AbrirFtdi() {
      try {
        uint n = 0; Ftdi.FT_CreateDeviceInfoList(ref n);
        if (n == 0) return "el driver de FTDI no ve ningun cable";
        IntPtr h = IntPtr.Zero;
        uint r = Ftdi.FT_Open(0, ref h);
        if (r != 0 || h == IntPtr.Zero) return "el driver de FTDI no pudo abrir el cable (codigo " + r + "; puede estar abierto en otro programa, como Freestyler)";
        Ftdi.FT_ResetDevice(h);
        Ftdi.FT_SetBaudRate(h, 250000);
        Ftdi.FT_SetDataCharacteristics(h, 8, 2, 0);
        Ftdi.FT_SetFlowControl(h, 0, 0, 0);
        Ftdi.FT_ClrRts(h);
        Ftdi.FT_Purge(h, 3);
        ftdi = h; return null;
      } catch (DllNotFoundException) { return "no esta instalado el driver de FTDI (ftd2xx.dll)"; }
      catch (Exception e) { return "driver de FTDI: " + e.Message; }
    }

    public static void Abrir() {
      lock (L) {
        try { if (port != null) port.Close(); } catch {}
        try { if (ftdi != IntPtr.Zero) Ftdi.FT_Close(ftdi); } catch {}
        try { UDmx.Cerrar(); } catch {}
        port = null; ftdi = IntPtr.Zero; Conectado = false; PuertoUsado = "";
        if (Tipo == "simulacion") { Error = ""; return; }
        try {
          string p = Puerto;
          bool auto = p == null || p == "" || p.ToLower() == "auto";
          // Sin puerto COM de un cable USB: primero un uDMX (el cable de Kennedy, 24 nov) y despues FTDI por su driver
          if (Tipo == "udmx" || Tipo != "enttec" && (p != null && (p.ToLower() == "ftdi" || p.ToLower() == "udmx") || auto && ComUsb() == null)) {
            string errU = (p != null && p.ToLower() == "ftdi") ? "no se busco" : UDmx.Abrir();
            if (errU == null) { PuertoUsado = "uDMX (" + UDmx.Driver + ")"; Conectado = true; Error = ""; return; }
            string err = (Tipo == "udmx" || p != null && p.ToLower() == "udmx") ? "no se busco" : AbrirFtdi();
            if (err == null) { PuertoUsado = "FTDI (driver directo)"; Conectado = true; Error = ""; return; }
            err = "uDMX: " + errU + ". FTDI: " + err;
            // Ya no se toma "el ultimo COM": en muchos computadores es un puerto de Bluetooth y falla con
            // "se agoto el tiempo de espera del semaforo". Se informa lo que hay para poder elegirlo a mano.
            string[] todos = SerialPort.GetPortNames();
            Error = "No se encontro el cable USB-DMX. Puertos COM: " + (todos.Length == 0 ? "ninguno" : string.Join(", ", todos)) +
                    " (ninguno es de un cable USB). " + err + ".";
            return;
          }
          if (auto) p = ComUsb();
          if (p == null) { Error = "No hay ningun puerto COM de un cable USB. Esta enchufado el cable USB-DMX?"; return; }
          SerialPort s;
          if (Tipo == "enttec") s = new SerialPort(p, 115200, Parity.None, 8, StopBits.One);
          else s = new SerialPort(p, 250000, Parity.None, 8, StopBits.Two);
          s.WriteTimeout = 1000;
          s.Open();
          port = s; PuertoUsado = p; Conectado = true; Error = "";
        } catch (Exception e) { Error = e.Message; }
      }
    }

    public static void Set(int ch, int v, double fade) {
      if (ch < 1 || ch > 512) return;
      if (v < 0) v = 0; if (v > 255) v = 255;
      lock (L) {
        tgt[ch] = v;
        if (fade <= 0 || Salto[ch]) { cur[ch] = v; rate[ch] = 0; }
        else rate[ch] = Math.Abs(v - cur[ch]) / fade;
      }
    }

    public static void Todo(int v, double fade) { for (int i = 1; i <= 512; i++) Set(i, v, fade); }

    public static int[] Objetivo() {
      int[] r = new int[512];
      lock (L) { for (int i = 0; i < 512; i++) r[i] = (int)tgt[i + 1]; }
      return r;
    }

    static byte[] ultimo = new byte[513];       // lo ultimo enviado (con efectos)
    public static int[] Salida() {
      int[] r = new int[512];
      lock (L) { for (int i = 0; i < 512; i++) r[i] = ultimo[i + 1]; }
      return r;
    }

    public static volatile float Master = 1f;                  // 0 a 1
    public static int[] FijoCh = new int[0], FijoV = new int[0];   // canales que siempre van en su valor (la estroboscopica de los focos de pared: Cote, 4 dic 12:49)
    /* CANDADOS (Code 0 / Cote, 5 dic: "que no vuelvan a repetirse"). Las reglas de Cote se fuerzan aqui, en la ultima salida del
       Dell, mande lo que mande el panel, una gama o un aparato viejo. Los momentos de los juegos quedan exentos (SinJuego = false).
       - Mini cabezas (dimmer_pleno): su master va en 0 o 255; entre medio hacen estrobo.
       - Sin verde: en cada foco RGB el verde nunca pasa al mayor entre rojo y azul.
       - Previa y Show: frontales en blanco calido pleno; cabezas en blanco calido (salvo las tomadas); la 1 y la 2 prendidas.
       - Estroboscopica solo con su boton: ningun efecto (salvo dj-estrobo) cambia de paso en menos de MinPaso segundos.
       Los canales salen de luces.json (CargarCandados, al arrancar). */
    public static int[] PlenoC = new int[0], RgbC = new int[0], FrenteC = new int[0], FrenteV = new int[0], CabC = new int[0], CabV = new int[0], CaraC = new int[0];
    public static volatile string Modo = "";                     // "Previa" o "Show" (fuera de los juegos y sin Apagar); "" = sin candado de frente
    public static HashSet<int> TomadasCh = new HashSet<int>();
    public static double MinPaso = 0.35;
    /* Modelos de los equipos (Code 0 / Jose, 6 dic). Del 7.o campo de cada grupo (lo arma krb_eventos.ps1 desde luces.json):
       off=v (valor sin estrobo de su canal strobe: 255 = obturador abierto en las Beam), salto=c,c (rueda de color, gobo, prisma:
       cambian de golpe, nunca con fundido, para no pasar por otros colores), lamp=c:on:off (lampara de descarga: siempre en "on";
       solo el boton Lampara la apaga) y verde=c:desde:hasta:cambio (rueda de color: el verde cuenta para la regla sin verde). */
    public static bool[] Salto = new bool[513];
    public static byte[] OffDe = new byte[513];
    public static int[] LampC = new int[0], LampOn = new int[0], LampOff = new int[0];
    public static int[] RuedaV = new int[0];
    public static volatile bool LamparaApagada = false, Prueba = false;
    public static DateTime PruebaHasta = DateTime.MinValue;
    public static bool SinVerde = true;                           // KRB Show (Cote, 6 dic: "Usa todos los colores"): con "reglas": {"sin_verde": false} el verde se permite en las canciones del grupo "Verde"
    public static string CargarCandados(string grupos, string seguir, string blanco) {
      List<int> fc = new List<int>(), fv = new List<int>(), pc = new List<int>(), rc = new List<int>(), frc = new List<int>(), frv = new List<int>(), cc = new List<int>(), cv = new List<int>(), ca = new List<int>();
      List<int> lc = new List<int>(), lon = new List<int>(), loff = new List<int>(), rv = new List<int>(); bool[] sa = new bool[513]; byte[] of = new byte[513];
      int[] bl = new int[] { 255, 140, 60, 255 };
      try { string[] b = blanco.Split(','); if (b.Length >= 4) for (int k = 0; k < 4; k++) bl[k] = int.Parse(b[k].Trim()); } catch {}
      List<string> seg = new List<string>(); foreach (string x in (seguir ?? "").Split(',')) if (x.Trim() != "") seg.Add(x.Trim());
      foreach (string linea in (grupos ?? "").Split('\n')) {
        string[] p = linea.Trim().Split('|'); if (p.Length < 6) continue;
        string id = p[0]; int dir; if (!int.TryParse(p[2], out dir)) continue; int b0 = dir - 1;
        Dictionary<string, int> ch = new Dictionary<string, int>();
        foreach (string kv in p[3].Split(',')) { string[] q = kv.Split('='); int v; if (q.Length == 2 && int.TryParse(q[1], out v)) ch[q[0].Trim()] = v; }
        foreach (string kv in p[4].Split(',')) { string[] q = kv.Split('='); int c, v; if (q.Length == 2 && int.TryParse(q[0], out c) && int.TryParse(q[1], out v)) { fc.Add(b0 + c); fv.Add(v); } }
        if (p[5].Trim().ToLower() == "true" && ch.ContainsKey("dimmer")) pc.Add(b0 + ch["dimmer"]);
        if (p.Length > 6) foreach (string kv in p[6].Split(';')) { string[] q = kv.Split('='); if (q.Length != 2) continue; string[] n = q[1].Split(new char[] { ',', ':' }); int[] x = new int[n.Length]; bool ok = n.Length > 0;
          for (int k = 0; k < n.Length; k++) if (!int.TryParse(n[k].Trim(), out x[k])) ok = false; if (!ok) continue;
          string key = q[0].Trim();
          if (key == "off" && ch.ContainsKey("strobe") && b0 + ch["strobe"] <= 512) of[b0 + ch["strobe"]] = (byte)Math.Max(0, Math.Min(255, x[0]));
          else if (key == "salto") { foreach (int c in x) if (b0 + c >= 1 && b0 + c <= 512) sa[b0 + c] = true; }
          else if (key == "lamp" && x.Length == 3) { lc.Add(b0 + x[0]); lon.Add(x[1]); loff.Add(x[2]); }
          else if (key == "verde" && x.Length == 4) { rv.Add(b0 + x[0]); rv.Add(x[1]); rv.Add(x[2]); rv.Add(x[3]); } }
        if (ch.ContainsKey("r") && ch.ContainsKey("g") && ch.ContainsKey("b")) { rc.Add(b0 + ch["r"]); rc.Add(b0 + ch["g"]); rc.Add(b0 + ch["b"]); }
        string[] col = new string[] { "r", "g", "b", "w" };
        if (id == "frontales") {
          if (ch.ContainsKey("dimmer")) { frc.Add(b0 + ch["dimmer"]); frv.Add(255); }
          for (int k = 0; k < 4; k++) if (ch.ContainsKey(col[k])) { frc.Add(b0 + ch[col[k]]); frv.Add(bl[k]); }
        }
        int si = seg.IndexOf(id);
        if (si >= 0) {
          for (int k = 0; k < 4; k++) if (ch.ContainsKey(col[k])) { cc.Add(b0 + ch[col[k]]); cv.Add(bl[k]); }
          if (si < 2 && ch.ContainsKey("dimmer")) ca.Add(b0 + ch["dimmer"]);
        }
      }
      lock (L) { FijoCh = fc.ToArray(); FijoV = fv.ToArray(); PlenoC = pc.ToArray(); RgbC = rc.ToArray(); FrenteC = frc.ToArray(); FrenteV = frv.ToArray(); CabC = cc.ToArray(); CabV = cv.ToArray(); CaraC = ca.ToArray();
        Salto = sa; OffDe = of; LampC = lc.ToArray(); LampOn = lon.ToArray(); LampOff = loff.ToArray(); RuedaV = rv.ToArray(); }
      return (lc.Count > 0 ? "lamparas " + lc.Count + ", " : "") + "fijos " + fc.Count + ", masters plenos " + pc.Count + ", focos RGB " + (rc.Count / 3) + ", frente " + frc.Count + ", cabezas " + cc.Count + ", cara " + ca.Count;
    }
    static void Candados(byte[] frame) {
      // lampara de las Beam: siempre en "on" (tambien con Apagar, Blackout y la prueba de canales); solo el boton Lampara la apaga
      int[] lc = LampC, lon = LampOn, loff = LampOff; bool la = LamparaApagada;
      for (int k = 0; k < lc.Length && k < lon.Length && k < loff.Length; k++) { int c = lc[k]; if (c >= 1 && c <= 512) frame[c] = (byte)Math.Max(0, Math.Min(255, la ? loff[k] : lon[k])); }
      // Probar canal por canal (Jose, antes del show): sin fijos ni candados, para ver que hace cada canal; se apaga sola a los 15 min
      if (Prueba) { if (DateTime.UtcNow < PruebaHasta) return; Prueba = false; }
      int[] fc = FijoCh, fv = FijoV; for (int k = 0; k < fc.Length && k < fv.Length; k++) { int c = fc[k]; if (c >= 1 && c <= 512) frame[c] = (byte)Math.Max(0, Math.Min(255, fv[k])); }
      if (!SinJuego) return;                                       // momento de juego: exento
      int[] pc = PlenoC; for (int k = 0; k < pc.Length; k++) { int c = pc[k]; if (c >= 1 && c <= 512 && frame[c] > 0) frame[c] = 255; }
      int[] rc = SinVerde || !Web.GrupoVerde() ? RgbC : new int[0]; for (int k = 0; k + 2 < rc.Length; k += 3) { int r = rc[k], g = rc[k + 1], b = rc[k + 2];
        if (r < 1 || g < 1 || b < 1 || r > 512 || g > 512 || b > 512) continue; int m = Math.Max(frame[r], frame[b]); if (frame[g] > m) frame[g] = (byte)m; }
      int[] rv = SinVerde || !Web.GrupoVerde() ? RuedaV : new int[0];
      for (int k = 0; k + 3 < rv.Length; k += 4) { int c = rv[k]; if (c >= 1 && c <= 512 && frame[c] >= rv[k + 1] && frame[c] <= rv[k + 2]) frame[c] = (byte)rv[k + 3]; }
      string modo = Modo; if (modo != "Previa" && modo != "Show") return;
      HashSet<int> tom = TomadasCh;
      int[] frc = FrenteC, frv = FrenteV; for (int k = 0; k < frc.Length && k < frv.Length; k++) { int c = frc[k]; if (c >= 1 && c <= 512) frame[c] = (byte)frv[k]; }
      int[] cc = CabC, cv = CabV; for (int k = 0; k < cc.Length && k < cv.Length; k++) { int c = cc[k]; if (c >= 1 && c <= 512 && !tom.Contains(c)) frame[c] = (byte)cv[k]; }
      int[] ca = CaraC; for (int k = 0; k < ca.Length; k++) { int c = ca[k]; if (c >= 1 && c <= 512 && !tom.Contains(c)) frame[c] = 255; }
    }
    public static int[] MasterCh = new int[0];                 // canales de intensidad (dimmer, o los colores si no hay dimmer)
    // Silencio entre canciones (Cote, regla 9): el frente blanco baja y las de atras quedan un poco mas prendidas; vuelve con la musica.
    // Los canales los avisa el panel (/api/silencio-canales); el Dell decide cuando hay silencio (Web.RevisarSilencio).
    public static int[] FrenteCh = new int[0], AtrasCh = new int[0];
    // Previa sin estroboscopica (Cote, 4 dic, regla 3): se fuerza en la salida. Canal 5 de perimetrales (81) y bateria (113)
    // es la estroboscopica; el master de las mini (65 y 161, canal 6) hace estrobo bajo 255, asi que en la Previa va en 255 si esta prendido.
    public static int[] EstroboCh = new int[] { 85, 117 };
    public static int[] PlenoCh = new int[] { 70, 166 };
    public static volatile bool SinEstrobo = false, SinJuego = false;
    public static volatile bool Silencio = false;
    public static double SilFrente = 0.45, SilAtras = 1.3, SilSeg = 2.0;    // frente al 45 %, atras +30 %, en 2 s de fundido
    static double silK = 0;
    static double ultimaRevision = 0;
    static bool conectadoAntes = false, ritmoAntes = false; static string errorAntes = "";
    static DateTime sinCableDesde = DateTime.MinValue; static bool avisado = false;
    // Resumen de cortes por hora (Code 0, 5 dic): una linea por hora en el registro, solo si hubo algo
    public static int CortesHora = 0; public static long FallosBase = 0; public static double CorteMax = 0;
    static DateTime corteDesde = DateTime.MinValue; static int horaResumen = -1;
    static void ResumenCable() {
      DateTime ahora = DateTime.Now;
      if (horaResumen < 0) { horaResumen = ahora.Hour; FallosBase = Errores; return; }
      if (ahora.Hour == horaResumen) return;
      long fallos = Errores - FallosBase;
      if (CortesHora > 0 || fallos > 0)
        Bitacora.Anotar("Cable en la hora de las " + horaResumen.ToString("00") + ":00: " + CortesHora + (CortesHora == 1 ? " corte" : " cortes") +
          (CortesHora > 0 ? " (el mas largo " + CorteMax.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + " s)" : "") + ", " + fallos + " envios fallidos");
      horaResumen = ahora.Hour; CortesHora = 0; CorteMax = 0; FallosBase = Errores;
    }
    static void RevisarEstado() {
      Web.RevisarNocheMaster();
      Web.RevisarSilencio();
      if (Tipo == "simulacion") return;
      // Aviso al celular: si lleva 20 s sin cable (no por un tiron de un segundo) en horario de funcionamiento
      if (!Conectado) {
        if (sinCableDesde == DateTime.MinValue) sinCableDesde = DateTime.Now;
        if (!avisado && (DateTime.Now - sinCableDesde).TotalSeconds >= 20 && Aviso.EnHorario(DateTime.Now)) {
          avisado = true;
          Aviso.Mandar("Se desconect\u00f3 el cable de las luces (" + sinCableDesde.ToString("HH:mm") + "). Revisa el cable USB del Dell: desench\u00fafalo y vuelve a enchufarlo.", true);
        }
      } else {
        if (avisado) Aviso.Mandar("Volvi\u00f3 el cable de las luces (" + DateTime.Now.ToString("HH:mm") + "). Todo funcionando.", false);
        sinCableDesde = DateTime.MinValue; avisado = false;
      }
      if (Conectado != conectadoAntes) {
        if (!Conectado) { corteDesde = DateTime.Now; CortesHora++; }
        else if (corteDesde != DateTime.MinValue) { CorteMax = Math.Max(CorteMax, (DateTime.Now - corteDesde).TotalSeconds); corteDesde = DateTime.MinValue; }
        Bitacora.Anotar(Conectado ? "Cable DMX conectado (" + PuertoUsado + ")" : "CABLE DMX DESCONECTADO" + (Error != "" ? ": " + Error : "")); conectadoAntes = Conectado; }
      ResumenCable();
      if (Error != errorAntes) { if (Error != "") Bitacora.Anotar("Problema con el cable: " + Error); errorAntes = Error; }
      bool r = ConRitmo;
      if (r != ritmoAntes) { Bitacora.Anotar(r ? "Ritmo: llega la musica (" + Math.Round(Bpm) + " BPM)" : "Ritmo: dejaron de llegar los golpes de la musica"); ritmoAntes = r; }
    }
    static void Loop() {
      byte[] frame = new byte[513];               // frame[0] = codigo de inicio 0
      Stopwatch sw = Stopwatch.StartNew();
      double last = 0, ultimoIntento = 0, cayo = -1;
      int fallos = 0;
      while (true) {
        double now = sw.Elapsed.TotalSeconds, dt = now - last; last = now;
        SerialPort s;
        lock (L) {
          for (int i = 1; i <= 512; i++) {
            double d = tgt[i] - cur[i];
            if (d != 0) {
              double paso = rate[i] * dt;
              if (rate[i] <= 0 || Math.Abs(d) <= paso) cur[i] = tgt[i];
              else cur[i] += Math.Sign(d) * paso;
            }
            frame[i] = (byte)Math.Round(cur[i]);
          }
          AplicarEfectos(frame);
          Array.Copy(frame, conEfectos, 513);
          Candados(frame);
          // Intensidad general (Cote, 26 nov: «no funciona»): se aplica aca, a la salida, para que baje TODO
          // (escenas, momentos de los juegos, efectos y escenas del DJ), no solo lo que manda el iPad directo
          if (Master < 0.999) { int[] mc = MasterCh; for (int k = 0; k < mc.Length; k++) { int c = mc[k]; if (c >= 1 && c <= 512) frame[c] = (byte)Math.Round(frame[c] * Master); } }
          silK += Math.Sign((Silencio ? 1.0 : 0.0) - silK) * Math.Min(Math.Abs((Silencio ? 1.0 : 0.0) - silK), dt / SilSeg);
          if (silK > 0.001) {
            double kf = 1 - (1 - SilFrente) * silK, ka = 1 + (SilAtras - 1) * silK;
            int[] fc = FrenteCh, ac = AtrasCh;
            for (int k = 0; k < fc.Length; k++) { int c = fc[k]; if (c >= 1 && c <= 512) frame[c] = (byte)Math.Round(frame[c] * kf); }
            for (int k = 0; k < ac.Length; k++) { int c = ac[k]; if (c >= 1 && c <= 512) frame[c] = (byte)Math.Min(255, Math.Round(frame[c] * ka)); }
          }
          if (SinEstrobo && !Prueba) {
            int[] ec = EstroboCh; byte[] od = OffDe; for (int k = 0; k < ec.Length; k++) { int c = ec[k]; if (c >= 1 && c <= 512) frame[c] = od[c]; }
            int[] pc = PlenoCh; for (int k = 0; k < pc.Length; k++) { int c = pc[k]; if (c >= 1 && c <= 512 && frame[c] > 0) frame[c] = 255; }
          }
          Array.Copy(frame, ultimo, 513);
          s = port;
        }
        IntPtr fh = ftdi;
        if (now - ultimaRevision > 1) { ultimaRevision = now; RevisarEstado(); try { SinEstrobo = Web.EnPrevia(); SinJuego = Web.SinJuego(); Modo = Web.ModoCandado(); TomadasCh = Web.TomadasAhora(); } catch { } }
        // Si se perdio el cable (o fallo muchas veces), se vuelve a buscar solo: cada 0,3 s los primeros 10 s del corte
        // (los cortes del uDMX duran 1 o 2 s y al volver se manda el cuadro completo de inmediato) y despues cada 3 s
        if (Conectado) cayo = -1; else if (cayo < 0) cayo = now;
        if (!Conectado && Tipo != "simulacion" && now - ultimoIntento > (now - cayo < 10 ? 0.3 : 3)) {
          ultimoIntento = now;
          try { Abrir(); if (Conectado) fallos = 0; } catch {}
        }
        if (UDmx.Abierto && Conectado) {              // uDMX: le manda los canales en uso; el DMX lo genera el cable
          try {
            if (!UDmx.Enviar(frame)) throw new Exception("uDMX: no recibio los canales (" + UDmx.UltimoError + ")");
            Tramas++; fallos = 0;
          } catch (Exception e) {
            Error = e.Message; Errores++;
            if (++fallos > 20) { Conectado = false; }
          }
          Thread.Sleep(20);
        }
        else if (fh != IntPtr.Zero && Conectado) {         // por el driver de FTDI: BREAK, MAB y la trama
          try {
            Ftdi.FT_SetBreakOn(fh); Thread.Sleep(1);
            Ftdi.FT_SetBreakOff(fh);
            uint esc = 0;
            uint r = Ftdi.FT_Write(fh, frame, 513, ref esc);
            if (r != 0) throw new Exception("FTDI: error al enviar (codigo " + r + "); se desenchufo el cable?");
            Tramas++; fallos = 0;
          } catch (Exception e) {
            Error = e.Message;
            if (++fallos > 20) { Conectado = false; }
          }
        }
        else if (s != null && Conectado) {
          try {
            if (Tipo == "enttec") {
              byte[] p = new byte[518];
              p[0] = 0x7E; p[1] = 6; p[2] = (byte)(513 & 0xFF); p[3] = (byte)(513 >> 8);
              Array.Copy(frame, 0, p, 4, 513); p[517] = 0xE7;
              s.Write(p, 0, p.Length);
            } else {
              s.BreakState = true;  Thread.Sleep(1);   // BREAK
              s.BreakState = false;                      // MAB
              s.Write(frame, 0, 513);
            }
            Tramas++; fallos = 0;
          } catch (Exception e) {
            Error = e.Message;
            if (++fallos > 20) { Conectado = false; }
          }
        }
        Thread.Sleep(Tipo == "enttec" ? 25 : 5);
      }
    }
  }

  // ---------- Servidor web minimo (sin permisos de administrador) ----------
  /* ---------- KRB SHOW: luces que avanzan con el click (Cote, 6 dic: «Vamos a poner el que detecte el clic y con eso se gatille») ----------
     El click de las pistas llega por un auxiliar a la entrada de audio del notebook (canal izquierdo = click). Se escucha con
     winmm (viene en Windows), se detecta cada golpe y, desde el primer golpe de cada pista, se cuentan los segundos: cada cancion
     del mix tiene su segundo de partida (programa.txt, lo manda el panel). Si el click se corta, las luces quedan como estan.
     Si vuelve antes de 20 s y la pista no habia terminado (faltaban mas de 15 s; si no se sabe el largo, si duro menos de 150 s),
     sigue la misma (fue un corte del cable); si no, parte la pista siguiente. */
  public class ClickCue { public double Seg = 0; public int Golpe = -1; public int Escena; public string Nombre = "", Lineas = ""; }
  public class ClickMix { public string Id = "", Nombre = ""; public double Dur = 0; public List<ClickCue> Cues = new List<ClickCue>(); public double[] Grilla; }
  public static class Click {
    [StructLayout(LayoutKind.Sequential, Pack = 2)]
    struct WAVEFORMATEX { public ushort wFormatTag, nChannels; public uint nSamplesPerSec, nAvgBytesPerSec; public ushort nBlockAlign, wBitsPerSample, cbSize; }
    [StructLayout(LayoutKind.Sequential)]
    struct WAVEHDR { public IntPtr lpData; public uint dwBufferLength, dwBytesRecorded; public IntPtr dwUser; public uint dwFlags, dwLoops; public IntPtr lpNext, reserved; }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct WAVEINCAPS { public ushort wMid, wPid; public uint vDriverVersion; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szPname; public uint dwFormats; public ushort wChannels, wReserved1; }
    [DllImport("winmm.dll")] static extern int waveInGetNumDevs();
    [DllImport("winmm.dll", CharSet = CharSet.Unicode, EntryPoint = "waveInGetDevCapsW")] static extern int waveInGetDevCaps(IntPtr id, ref WAVEINCAPS c, int size);
    [DllImport("winmm.dll")] static extern int waveInOpen(out IntPtr h, int dev, ref WAVEFORMATEX f, IntPtr cb, IntPtr inst, int flags);
    [DllImport("winmm.dll")] static extern int waveInPrepareHeader(IntPtr h, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInUnprepareHeader(IntPtr h, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInAddBuffer(IntPtr h, IntPtr hdr, int size);
    [DllImport("winmm.dll")] static extern int waveInStart(IntPtr h);
    [DllImport("winmm.dll")] static extern int waveInReset(IntPtr h);
    [DllImport("winmm.dll")] static extern int waveInClose(IntPtr h);

    public static int Dispositivo = -1;             // -1 = la entrada de audio de Windows por defecto
    public static string Canal = "izquierdo";       // izquierdo, derecho o ambos
    public static double SilencioSeg = 3, UmbralMin = 0.04, Refractario = 0.08, VueltaSeg = 20;
    public static volatile bool Siguiendo = true;   // false = Pausa: no cambia las luces (sigue contando)
    public static string Estado = "sin iniciar", NombreEntrada = "";
    public static readonly Stopwatch Reloj = Stopwatch.StartNew();
    static readonly object CL = new object();
    static List<ClickMix> mixes = new List<ClickMix>();
    static int armado = 0, actual = -1, proxCue = 0, golpes = 0;
    // luz base (bloque BASE| del programa): sin pista sonando. BaseActiva: la puso el click y nadie la cambio (tecla, cambio del click, Apagar)
    public static string BaseNombre = "", BaseLineas = ""; public static volatile bool BaseActiva = false; public static int BaseN = 0; static bool basePuesta = false;
    static bool corriendo = false;
    static double t0 = 0, ultGolpe = -100, finRun = -100, tFinRun = 0;
    static double[] interv = new double[8]; static int nInt = 0;
    // detector
    static double pico = 0, piso = 0; static bool armadoDet = true; public static double Nivel = 0;

    public static string Dispositivos() {
      StringBuilder b = new StringBuilder();
      try { int n = waveInGetNumDevs();
        for (int i = 0; i < n; i++) { WAVEINCAPS c = new WAVEINCAPS(); if (waveInGetDevCaps(new IntPtr(i), ref c, Marshal.SizeOf(typeof(WAVEINCAPS))) == 0) b.Append(i).Append(": ").Append(c.szPname).Append("\n"); }
      } catch (Exception e) { b.Append("sin entradas de audio (" + e.GetType().Name + ")"); }
      return b.ToString().Trim();
    }

    public static void Iniciar() { new Thread(Captura) { IsBackground = true }.Start(); new Thread(Vigilar) { IsBackground = true }.Start(); }

    static void Captura() {
      const int RATE = 44100, CH = 2, N = 4, FR = 1024;       // 4 buffers de 23 ms
      while (true) {
        IntPtr h = IntPtr.Zero; IntPtr[] hdr = new IntPtr[N]; IntPtr[] dat = new IntPtr[N];
        int hs = Marshal.SizeOf(typeof(WAVEHDR)); int flagsOff = (int)Marshal.OffsetOf(typeof(WAVEHDR), "dwFlags"), recOff = (int)Marshal.OffsetOf(typeof(WAVEHDR), "dwBytesRecorded");
        try {
          WAVEFORMATEX f = new WAVEFORMATEX(); f.wFormatTag = 1; f.nChannels = CH; f.nSamplesPerSec = RATE; f.wBitsPerSample = 16; f.nBlockAlign = 4; f.nAvgBytesPerSec = RATE * 4; f.cbSize = 0;
          int r = waveInOpen(out h, Dispositivo, ref f, IntPtr.Zero, IntPtr.Zero, 0);
          if (r != 0) { Estado = "no se pudo abrir la entrada de audio (codigo " + r + ")"; Thread.Sleep(5000); continue; }
          for (int i = 0; i < N; i++) {
            dat[i] = Marshal.AllocHGlobal(FR * CH * 2); hdr[i] = Marshal.AllocHGlobal(hs);
            WAVEHDR w = new WAVEHDR(); w.lpData = dat[i]; w.dwBufferLength = (uint)(FR * CH * 2); Marshal.StructureToPtr(w, hdr[i], false);
            waveInPrepareHeader(h, hdr[i], hs); waveInAddBuffer(h, hdr[i], hs);
          }
          waveInStart(h);
          Estado = "escuchando"; Bitacora.Anotar("Click: escuchando la entrada de audio " + (Dispositivo < 0 ? "por defecto" : Dispositivo.ToString()) + " (canal " + Canal + ")");
          short[] buf = new short[FR * CH]; int k = 0; DateTime ultimoDato = DateTime.UtcNow; int dispo = Dispositivo;
          double base0 = Reloj.Elapsed.TotalSeconds; long cuadros = 0;      // hora de cada golpe = cuenta de muestras (sin vaivenes del procesador)
          while (dispo == Dispositivo) {
            uint fl = (uint)Marshal.ReadInt32(hdr[k], flagsOff);
            if ((fl & 1) != 0) {                                // WHDR_DONE
              int bytes = Marshal.ReadInt32(hdr[k], recOff);
              int n = Math.Min(bytes / 2, buf.Length); Marshal.Copy(dat[k], buf, 0, n);
              cuadros += n / CH; double tA = base0 + cuadros / (double)RATE, tR = Reloj.Elapsed.TotalSeconds;
              if (tA < tR - 0.5 || tA > tR + 0.1) { base0 += tR - tA; tA = tR; }   // si se perdieron muestras, se vuelve a la hora del programa
              Procesar(buf, n / CH, CH, RATE, tA);
              Marshal.WriteInt32(hdr[k], flagsOff, (int)(fl & ~1u));
              waveInAddBuffer(h, hdr[k], hs); k = (k + 1) % N; ultimoDato = DateTime.UtcNow;
            } else {
              Thread.Sleep(5);
              if ((DateTime.UtcNow - ultimoDato).TotalSeconds > 5) { Estado = "la entrada de audio dejo de responder: se vuelve a abrir"; break; }
            }
          }
        } catch (Exception e) { Estado = "sin entrada de audio: " + e.Message; }
        try { if (h != IntPtr.Zero) { waveInReset(h); for (int i = 0; i < N; i++) if (hdr[i] != IntPtr.Zero) waveInUnprepareHeader(h, hdr[i], hs); waveInClose(h); } } catch {}
        for (int i = 0; i < N; i++) { if (hdr[i] != IntPtr.Zero) Marshal.FreeHGlobal(hdr[i]); if (dat[i] != IntPtr.Zero) Marshal.FreeHGlobal(dat[i]); }
        Thread.Sleep(2000);
      }
    }

    // Detector de golpes (se prueba aparte con el click del MIX 1): sube rapido sobre su piso y sobre la mitad del pico reciente.
    // Filtro del canal del click (7 dic, pistas definitivas: el canal del click trae tambien la voz de guia de los musicos). El click
    // de las pistas es un tono corto de unos 1.200-1.250 Hz: un pasa-banda ahi deja el click casi entero y le quita a la voz casi todo
    // lo que tiene (su tono va de 100 a 400 Hz y sus "eses" sobre 4 kHz). Filtro = false lo apaga.
    public static bool Filtro = true; public static double FiltroHz = 1230, FiltroQ = 2;
    static double fb0, fb2, fa1, fa2; static int fRate = 0; static double fHz = 0, fQ = 0; static double[] fz = new double[4];
    static double Bq(double x, int k) { double y = fb0 * x + fz[k]; fz[k] = -fa1 * y + fz[k + 1]; fz[k + 1] = fb2 * x - fa2 * y; return y; }
    public static void Procesar(short[] m, int frames, int canales, int rate, double tFin) {
      double caePico = Math.Pow(0.5, 1.0 / (rate * 4.0)), cePiso = 1.0 / (rate * 0.5);
      if (Filtro && (rate != fRate || FiltroHz != fHz || FiltroQ != fQ)) {
        double w = 2 * Math.PI * FiltroHz / rate, al = Math.Sin(w) / (2 * FiltroQ), a0 = 1 + al;
        fb0 = al / a0; fb2 = -al / a0; fa1 = -2 * Math.Cos(w) / a0; fa2 = (1 - al) / a0; fRate = rate; fHz = FiltroHz; fQ = FiltroQ; Array.Clear(fz, 0, 4);
      }
      for (int i = 0; i < frames; i++) {
        double lv = m[i * canales] / 32768.0, rv = canales > 1 ? m[i * canales + 1] / 32768.0 : lv;
        if (Filtro) { lv = Bq(lv, 0); rv = Bq(rv, 2); }
        double l = Math.Abs(lv), r = Math.Abs(rv);
        double x = Canal == "derecho" ? r : Canal == "ambos" ? Math.Max(l, r) : l;
        pico = Math.Max(x, pico * caePico);
        piso += (x - piso) * cePiso;
        if (x > Nivel) Nivel = x; else Nivel *= 0.99995;
        if (medFalta > 0) { medMax = Math.Max(medMax, x); --medFalta;
          if (medFalta == medCorte) lock (CL) { fT.Add(medT); fV.Add(medMax); fW.Add(-1); if (fT.Count > 64) { fT.RemoveAt(0); fV.RemoveAt(0); fW.RemoveAt(0); }
            // fuerza tipica del click (golpes aceptados) y ultimo golpe fuerte (la voz, mas debil, no cuenta para ver si el click se corto)
            if (Math.Abs(medT - ultGolpe) < 0.0005) refClick = refClick <= 0 ? medMax : 0.8 * refClick + 0.2 * medMax;
            if (refClick <= 0 || medMax >= 0.5 * refClick) ultFuerte = Math.Max(ultFuerte, medT); }
          if (medFalta == 0) lock (CL) { int q = fT.Count - 1; if (q >= 0 && Math.Abs(fT[q] - medT) < 0.0005) fW[q] = medMax; } }
        double umbral = Math.Max(UmbralMin, Math.Max(pico * 0.45, piso * 4));
        if (armadoDet && x > umbral) {
          double t = tFin - (frames - i) / (double)rate;
          if (t - ultGolpeDet > Refractario) { ultGolpeDet = t; medT = t; medMax = x; medFalta = (int)(Refractario * rate); medCorte = medFalta - (int)(0.012 * rate); Golpe(t); }
          armadoDet = false;
        } else if (!armadoDet && x < umbral * 0.4) armadoDet = true;
      }
      // con grilla: los golpes que ya pasaron sin oirse (voz encima, silencio corto) cuentan igual, con el reloj del motor
      ClickCue f = null;
      lock (CL) { if (corriendo && grilla != null) { int k0 = grK; AvanzarGrilla(tFin); if (grK != k0) f = SiguienteCue(tFin); } }
      if (f != null) Disparar(f);
    }
    static double ultGolpeDet = -100;
    // fuerza de cada golpe: lo mas alto en sus primeros 12 ms (Fuerza) y hasta que se puede oir el siguiente, 80 ms (FuerzaW: si la voz
    // tapo un click que llego justo despues, ese golpe es el click corrido). Una silaba de la voz justo un tiempo antes del primer golpe
    // de la cuenta es mucho mas debil que el click: no puede ser parte de la cuenta (si no, la cuenta quedaria corrida un golpe)
    static double medT = -1, medMax = 0, refClick = 0, ultFuerte = -100; static int medFalta = 0, medCorte = 0;
    static List<double> fT = new List<double>(), fV = new List<double>(), fW = new List<double>();
    static double Fuerza(double t) { for (int i = fT.Count - 1; i >= 0; i--) if (Math.Abs(fT[i] - t) < 0.002) return fV[i]; return -1; }
    static double FuerzaW(double t) { for (int i = fT.Count - 1; i >= 0; i--) if (Math.Abs(fT[i] - t) < 0.002) return fW[i]; return -1; }
    public static int Detectados = 0;

    // Para partir (o volver) se piden 4 golpes a tempo parejo (entre 40 y 400 golpes por minuto): asi un ruido o un golpe suelto
    // antes de la pista no la hace partir. La cuenta parte desde el primero de esos 4. Con la voz de guia en el canal del click
    // (pistas definitivas, 7 dic) puede haber golpes falsos entre medio: se buscan los 4 entre los candidatos de los ultimos 4 s
    // (si no son seguidos, el tempo tiene que ser mas parejo: 6 %).
    static List<double> candidatos = new List<double>();
    // Enganche a la grilla (Code 0 / Cote, 7 dic): la pista trae en el programa la hora de cada golpe de su click (GRID|, medida en la
    // pista sin voz). Si la cuenta calza con la grilla de la pista que va, el motor sigue su propio reloj: cuenta cada golpe a su hora
    // y con los golpes que oye a +-30 ms de su hora corrige la deriva de a poco; cualquier otro sonido (la voz) se ignora. Si un golpe
    // no se oye (voz encima, silencio corto), cuenta igual.
    public const double Ventana = 0.06, Acepta = 0.03, Adelanto = 0.015, SilencioGrilla = 6;
    static double[] grilla = null; static int grK = 0, grOido = -9; static double grT0 = 0;
    // Pista equivocada y reinicio (Code 0, 7 dic: "si en vivo se salta una, se repite o cambia el orden... si la banda reinicia una
    // pista a la mitad o el operador la para y la vuelve a tocar desde el comienzo, tiene que re-engancharse desde la cuenta"):
    // - la cuenta se compara con las grillas de todas las pistas (primero la que espera, despues las mas cercanas en el orden del show);
    // - las cuentas de algunas pistas se parecen (mismo tempo): con los golpes que siguen (hasta 16) se ve cual calza de verdad y, si
    //   no es la que puso, se cambia sola (hipotesis: pista + hora de su golpe 1; fuera la que pierde 2 golpes o mas);
    // - si el click se corta (mas de 1,2 s sin golpes donde se esperaban 2 o mas) y vuelve: si los golpes caen donde iba la misma
    //   pista, fue un corte del cable y sigue; si vuelve una cuenta, la pista empezo de nuevo (o es otra) y parte desde esa cuenta;
    // - si la pista vuelve al comienzo sin corte (los golpes nuevos no calzan con los esperados), se ve igual: 4 golpes que no calzan
    //   y forman una cuenta.
    // El panel lo avisa en rojo y siempre se puede corregir a mano tocando la pista que suena (se engancha desde su ultima cuenta).
    public const double Hueco = 1.2, IdVentana = 0.04; public const int IdMin = 8, IdMax = 16;
    class Hip { public int Mix; public double T0, Run, Desde; public bool Cont; }   // Desde: desde cuando se compara
    static List<Hip> hips = new List<Hip>(); static int hipAct = -1; static List<int> idPref = new List<int>();
    static List<double> oidos = new List<double>(), rech = new List<double>(), trasHueco = new List<double>(), hist = new List<double>();   // hist: golpes oidos desde la ultima cuenta
    static bool enVuelta = false, perdida = false; static double vueltaT = -100, tInicio = 0;
    public static string AvisoPista = ""; static double avisoT = -1e9;   // tipo|pista|pista anterior (el panel arma el texto)
    static void AvanzarGrilla(double hasta) {
      while (grilla != null && grK < grilla.Length && grT0 + grilla[grK] <= hasta) { grK++; golpes = grK; }
    }
    static bool Parejos(double a, double b, double c, double d, double tol) {
      double a1 = b - a, a2 = c - b, a3 = d - c, mn = Math.Min(a1, Math.Min(a2, a3)), mx = Math.Max(a1, Math.Max(a2, a3));
      return mn >= 0.15 && mx <= 1.5 && mx <= mn * tol;
    }
    static int esperaGrilla = 0;
    static bool Parejos8() {
      int n = candidatos.Count; if (n < 8) return false; double mn = 9, mx = 0;
      for (int i = n - 7; i < n; i++) { double x = candidatos[i] - candidatos[i - 1]; mn = Math.Min(mn, x); mx = Math.Max(mx, x); }
      return mn >= 0.15 && mx <= 1.5 && mx <= mn * 1.18;
    }
    static string NomMix(int i) { return i >= 0 && i < mixes.Count ? mixes[i].Id : ""; }
    static void PonerAviso(string tipo, int mix, int antes) { AvisoPista = tipo + "|" + NomMix(mix) + "|" + NomMix(antes); avisoT = Reloj.Elapsed.TotalSeconds; }
    // la pista a, despues las mas cercanas en el orden del show (a+1, a-1, a+2...)
    static List<int> Preferencia(int a) {
      List<int> l = new List<int>(); int n = mixes.Count; if (n == 0) return l; a = Math.Max(0, Math.Min(a, n - 1)); l.Add(a);
      for (int d = 1; d < n; d++) { if (a + d < n) l.Add(a + d); if (a - d >= 0) l.Add(a - d); }
      return l;
    }
    static int Rango(int mix) { int r = idPref.IndexOf(mix); return r < 0 ? 999 : r; }
    // golpe 1 de una cuenta que calza (+-30 ms) con los 4 primeros golpes de la grilla g y termina en el ultimo de L (entre medio puede
    // haber golpes falsos, p. ej. la voz; gana el que parte mas temprano); -1 si no hay
    static double Patron(List<double> L, double[] g, out double b, out double c) {
      b = c = 0; int n = L.Count; if (g == null || g.Length <= 4 || n < 4) return -1; double d = L[n - 1];
      double g1 = g[1] - g[0], g2 = g[2] - g[0], g3 = g[3] - g[0];
      for (int i = 0; i < n - 3; i++) { if (Math.Abs(d - L[i] - g3) >= Acepta) continue; double fa = Fuerza(L[i]);
        for (int j = i + 1; j < n - 2; j++) { if (Math.Abs(L[j] - L[i] - g1) >= Acepta) continue;
          for (int k = j + 1; k < n - 1; k++) if (Math.Abs(L[k] - L[i] - g2) < Acepta) {
            double fb = Fuerza(L[j]), fc = Fuerza(L[k]);
            if (fa >= 0 && fb >= 0 && fc >= 0) { double mx = Math.Max(fa, Math.Max(fb, fc)); if (fa < 0.35 * mx || fb < 0.35 * mx || fc < 0.35 * mx) continue; }
            b = L[j]; c = L[k]; return L[i]; } } }
      return -1;
    }
    // despues de un silencio, si un tiempo antes del golpe 1 hay un golpe fuerte (la voz lo corrio mas de 30 ms y la cuenta calzo desde
    // el golpe 2), el golpe 1 es ese: la cuenta parte un tiempo antes (a lo mas 2)
    static double Golpe1(List<double> L, double[] g, double a) {
      double g1 = g[1] - g[0];
      for (int v = 0; v < 2; v++) { double fa = FuerzaW(a), e = a - g1; bool hay = false;
        foreach (double x in L) if (x >= e - Refractario - 0.01 && x <= e + Acepta) { double fx = FuerzaW(x); if (fx >= 0 && fa >= 0 && fx >= 0.5 * fa) hay = true; }
        if (!hay) break; a = e; }
      return a;
    }
    static int PatronDe(List<double> L, List<int> pref, out double a, out double b, out double c) {
      a = b = c = 0;
      foreach (int i in pref) { double x = Patron(L, mixes[i].Grilla, out b, out c); if (x >= 0) { a = x; return i; } }
      return -1;
    }
    static int Esperados(double desde, double hasta) {
      int n = 0; if (grilla == null) return 0;
      foreach (double x in grilla) { double e = grT0 + x; if (e > desde + Acepta && e < hasta - Acepta) n++; }
      return n;
    }
    // corte del cable: el ultimo golpe y los 3 esperados antes que el caen (+-30 ms) en golpes oidos de L. Devuelve el indice del ultimo o -1
    static int Alineados(List<double> L, double t) {
      if (grilla == null) return -1; int k = -1;
      for (int q = 0; q < grilla.Length; q++) if (Math.Abs(t - grT0 - grilla[q]) <= Acepta) { k = q; break; }
      if (k < 3) return -1;
      for (int q = k - 3; q < k; q++) { bool hay = false; foreach (double x in L) if (Math.Abs(x - grT0 - grilla[q]) <= Acepta) { hay = true; break; } if (!hay) return -1; }
      return k;
    }
    // parte la pista i con su cuenta en a (t: el golpe que la completo)
    static ClickCue Partir(int i, double a, double t) {
      actual = i; armado = i + 1 < mixes.Count ? i + 1 : i; t0 = a; tInicio = a; proxCue = 0; nInt = 0; perdida = false;
      grilla = mixes[i].Grilla; corriendo = true; ultGolpe = t;
      if (grilla == null) { golpes = 3; return null; }
      grT0 = a - grilla[0]; grK = 0; while (grK < grilla.Length && grT0 + grilla[grK] <= t + Acepta) grK++;
      golpes = grK; grOido = grK - 1;
      return SiguienteCue(t);
    }
    // abre la identificacion desde la cuenta en a: todas las pistas con grilla con su golpe 1 en a, y la que va (si conCont, donde iba)
    static void AbrirId(double a, bool conCont, List<double> L, List<int> pref) {
      hips.Clear(); hipAct = -1; idPref = pref; oidos.Clear(); hist.Clear();
      foreach (double x in L) if (x >= a - 0.05) { oidos.Add(x); hist.Add(x); }
      if (conCont) { Hip h = new Hip(); h.Mix = actual; h.T0 = grT0; h.Run = t0; h.Desde = a; h.Cont = true; hips.Add(h); hipAct = 0; }
      for (int i = 0; i < mixes.Count; i++) { double[] g = mixes[i].Grilla; if (g == null) continue;
        Hip h = new Hip(); h.Mix = i; h.T0 = a - g[0]; h.Run = a; h.Desde = a; hips.Add(h);
        if (!conCont && i == actual) hipAct = hips.Count - 1; }
      if (hipAct < 0) hips.Clear();
    }
    static ClickCue Identificar(double t) {
      if (hips.Count == 0 || hipAct < 0) return null;
      int n = hips.Count; int[] K = new int[n], miss = new int[n];
      for (int h = 0; h < n; h++) { double[] g = mixes[hips[h].Mix].Grilla;
        for (int k = 0; k < g.Length; k++) { double e = hips[h].T0 + g[k]; if (e < hips[h].Desde - Acepta) continue; if (e > t - 0.06) break;
          K[h]++; bool hay = false; foreach (double x in oidos) if (Math.Abs(x - e) <= IdVentana) { hay = true; break; } if (!hay) miss[h]++; } }
      int c = hipAct; if (K[c] < IdMin) return null;
      // vale la que no pierde mas de 1 de cada 5 golpes (al menos 1: la voz puede tapar o correr alguno); se cambia a otra solo si
      // vale y pierde al menos 2 golpes menos que la que va
      Func<int, bool> vale = h => miss[h] <= Math.Max(1, K[h] / 5);
      int mejor = -1;
      for (int h = 0; h < n; h++) { if (h == c || K[h] < IdMin - 2 || !vale(h)) continue;
        if (mejor < 0 || miss[h] < miss[mejor] || (miss[h] == miss[mejor] && Rango(hips[h].Mix) < Rango(hips[mejor].Mix))) mejor = h; }
      if (mejor >= 0 && vale(c) && miss[mejor] + 2 > miss[c]) { if (K[c] >= IdMax) hips.Clear(); return null; }
      if (mejor < 0 && vale(c)) { hips.Clear(); return null; }   // confirmada
      if (mejor < 0) { if (K[c] >= IdMax) { hips.Clear(); PonerAviso("nocalza", actual, -1); Bitacora.Anotar("Click: el click no calza con la grilla de " + NomMix(actual)); } return null; }
      Hip x0 = hips[mejor]; int antes = actual; bool otra = x0.Mix != actual, venia = hips[c].Cont;
      actual = x0.Mix; armado = actual + 1 < mixes.Count ? actual + 1 : actual; grilla = mixes[actual].Grilla; grT0 = x0.T0; t0 = x0.Run;
      if (!x0.Cont) tInicio = x0.Run;
      grK = 0; AvanzarGrilla(t); golpes = grK; grOido = grK - 1; ultGolpe = t; proxCue = 0; hipAct = mejor;
      if (x0.Cont) { PonerAviso("corte", actual, -1); Bitacora.Anotar("Click: era un corte; sigue " + NomMix(actual) + " donde iba (golpe " + grK + ")"); }
      else if (otra) { PonerAviso("otra", actual, antes); Bitacora.Anotar("Click: suena " + NomMix(actual) + ", no " + NomMix(antes) + ": se engancha a " + NomMix(actual) + " (golpe " + grK + ")"); }
      else { PonerAviso("reinicio", actual, -1); Bitacora.Anotar("Click: " + NomMix(actual) + (venia ? " empezo de nuevo" : " sigue desde su cuenta") + " (golpe " + grK + ")"); }
      return SiguienteCue(t);
    }
    // la pista (con su golpe 1 en la ultima cuenta, tInicio) que calza con los golpes de los ultimos 6 s (falta 1 a lo mas); si la hay y
    // no es como va, se cambia a esa
    static bool Reanclar(double t, out ClickCue fuego, ref string nota) {
      fuego = null; int mejor = -1, mMiss = 99;
      foreach (int i in Preferencia(actual)) { double[] g = mixes[i].Grilla; if (g == null) continue; double T0 = tInicio - g[0]; int K = 0, miss = 0;
        for (int k = 0; k < g.Length; k++) { double e = T0 + g[k]; if (e < t - 6) continue; if (e > t - 0.06) break;
          K++; bool hay = false; foreach (double x in hist) if (Math.Abs(x - e) <= IdVentana) { hay = true; break; } if (!hay) miss++; }
        if (K >= IdMin && miss <= 1 && miss < mMiss) { mejor = i; mMiss = miss; } }
      if (mejor < 0) return false;
      double[] gm = mixes[mejor].Grilla;
      if (mejor == actual && grilla == gm && Math.Abs(grT0 - (tInicio - gm[0])) < Acepta) return false;
      int antes = actual; actual = mejor; armado = actual + 1 < mixes.Count ? actual + 1 : actual; grilla = gm; grT0 = tInicio - gm[0]; t0 = tInicio;
      grK = 0; AvanzarGrilla(t); golpes = grK; grOido = grK - 1; ultGolpe = t; proxCue = 0; perdida = false; hips.Clear(); rech.Clear();
      if (actual == antes) { PonerAviso("reinicio", actual, -1); nota = "Click: " + NomMix(actual) + " habia empezado de nuevo: vuelve a su comienzo (golpe " + grK + ")"; }
      else { PonerAviso("otra", actual, antes); nota = "Click: suena " + NomMix(actual) + " desde la ultima cuenta (golpe " + grK + ")"; }
      fuego = SiguienteCue(t); return true;
    }
    // Los 4 golpes de la partida, terminando en el ultimo candidato. 2: calzan con los 4 primeros de la grilla de alguna pista (mixG;
    // primero la que espera). 1: los ultimos 4 seguidos a tempo parejo (como antes; si el tempo es el de alguna grilla, se esperan unos
    // golpes a que calce; si es otro tempo, se piden 8 golpes parejos seguidos: silabas de la voz antes de la cuenta). 0: nada.
    static int Cuatro(List<int> pref, out int mixG, out double a, out double b, out double c) {
      a = b = c = 0; mixG = PatronDe(candidatos, pref, out a, out b, out c); if (mixG >= 0) return 2;
      int n = candidatos.Count; if (n < 4) return 0; double d = candidatos[n - 1];
      if (!Parejos(candidatos[n - 4], candidatos[n - 3], candidatos[n - 2], d, 1.18)) return 0;
      bool hay = false, tempo = false;
      foreach (int i in pref) { double[] g = mixes[i].Grilla; if (g == null || g.Length <= 4) continue; hay = true;
        if (Math.Abs((d - candidatos[n - 4]) / (g[3] - g[0]) - 1) < 0.08) tempo = true; }
      if (hay) { if (tempo) { if (++esperaGrilla <= 6) return 0; } else if (!Parejos8()) return 0; }
      a = candidatos[n - 4]; b = candidatos[n - 3]; c = candidatos[n - 2]; return 1;
    }
    public static void Golpe(double t) {
      ClickCue fuego = null, reFuego = null; string nomMix = null, nota = null;
      lock (CL) {
        Detectados++;
        if (corriendo && grilla != null) {
          // enganchado: el golpe esperado mas cercano (el que ya conto el reloj o el que viene); si no esta a +-30 ms, no cuenta
          // hueco: 1,2 s o mas sin un golpe fuerte (la voz no cuenta) donde se esperaban 2 golpes o mas: el click se corto
          double uf = Math.Max(ultGolpe, ultFuerte);
          if (!enVuelta && t - uf >= Hueco && Esperados(uf, t) >= 2) { enVuelta = true; vueltaT = t; trasHueco.Clear(); }
          hist.Add(t); { double lim = Math.Max(tInicio - 0.1, t - 300); int nq = 0; while (nq < hist.Count && hist[nq] < lim) nq++; if (nq > 0) hist.RemoveRange(0, nq); }
          int jb = -1; double mejor = 1e9;
          for (int q = Math.Max(0, grK - 1); q < Math.Min(grilla.Length, grK + 2); q++) { double e = Math.Abs(t - grT0 - grilla[q]); if (e < mejor) { mejor = e; jb = q; } }
          bool acepta = jb >= 0 && mejor <= Acepta;
          if (hips.Count > 0) oidos.Add(t);
          if (acepta) {
            double err = t - grT0 - grilla[jb]; grT0 += Math.Max(-0.01, Math.Min(0.01, err * 0.5));
            if (jb == grOido + 1) { interv[nInt % interv.Length] = t - ultGolpe; nInt++; }
            grOido = jb; ultGolpe = t; rech.Clear();
            // un sonido que llega mas de 15 ms antes de la hora (la voz justo antes del golpe) no adelanta la cuenta: ese golpe lo cuenta el reloj
            if (jb + 1 > grK && err >= -Adelanto) { grK = jb + 1; golpes = grK; fuego = SiguienteCue(t); }
          } else { rech.Add(t); rech.RemoveAll(x => t - x > 4.0); }
          if (enVuelta) { trasHueco.Add(t); trasHueco.RemoveAll(x => t - x > 4.0); if (t - vueltaT > 8) enVuelta = false; }
          // una cuenta nueva: despues de un hueco del click, o 4 golpes que no calzan con los esperados (y los esperados no se oyen; no
          // mientras se esta viendo cual pista es: eso lo resuelve la identificacion). Tiene que ser el comienzo de esos golpes (sin un
          // golpe parejo antes): si no, el click va parejo pero no donde se esperaba y se avisa (se corrige tocando la pista)
          List<double> L = enVuelta ? trasHueco : (acepta || hips.Count > 0 ? null : rech);
          if (L != null && L.Count >= 4) {
            List<int> pref = Preferencia(actual); double a, b, c; int mg = PatronDe(L, pref, out a, out b, out c);
            if (mg >= 0 && enVuelta) a = Golpe1(L, mixes[mg].Grilla, a);
            bool previo = false;
            if (mg >= 0) { double g1 = mixes[mg].Grilla[1] - mixes[mg].Grilla[0], fa = Fuerza(a);
              foreach (double x in (enVuelta ? L : hist)) if (x > a - 1.5 * g1 && x < a - 0.6 * g1) { double fx = Fuerza(x); if (fx < 0 || fa < 0 || fx >= 0.35 * fa) previo = true; } }
            if (mg >= 0 && previo && !enVuelta) {
              // el click sigue parejo pero se salio de la grilla: se busca la pista que calce desde la ultima cuenta (p. ej. volvio a
              // empezar justo en el mismo pie del compas y al principio parecia que seguia); si ninguna calza, se avisa
              ClickCue f3; if (Reanclar(t, out f3, ref nota)) { if (f3 != null) fuego = f3; }
              else if (!perdida) { perdida = true; PonerAviso("perdida", actual, -1); nota = "Click: el click va parejo pero no calza con la grilla de " + NomMix(actual); }
            } else if (mg >= 0 && (enVuelta || Esperados(a - Acepta, t) >= 2)) {
              List<double> L2 = new List<double>(L); bool cont = enVuelta && Alineados(L2, t) >= 0;
              enVuelta = false; trasHueco.Clear(); rech.Clear();
              if (cont) { tInicio = a; AbrirId(a, true, L2, pref); PonerAviso("corte", actual, -1); nota = "Click: volvio el click; sigue " + NomMix(actual) + " donde iba (golpe " + grK + ")"; }
              else {
                int antes = actual; fuego = Partir(mg, a, t); AbrirId(a, false, L2, pref);
                if (mg == antes) { PonerAviso("reinicio", mg, -1); nota = "Click: " + NomMix(mg) + " empezo de nuevo: vuelve a su comienzo"; }
                else { PonerAviso("otra", mg, antes); nota = "Click: cambio la pista: suena " + NomMix(mg) + " (iba " + NomMix(antes) + ")"; }
              }
            }
          }
          if (hips.Count > 0) { ClickCue f2 = Identificar(t); if (f2 != null) fuego = f2; }
        } else {
        if (!corriendo) {
          candidatos.Add(t); candidatos.RemoveAll(x => t - x > 4.0);
          bool sigue = actual >= 0 && actual < mixes.Count && t - finRun < VueltaSeg && (mixes[actual].Dur <= 0 ? tFinRun < 150 : tFinRun < mixes[actual].Dur - 15);
          int kc = sigue && grilla != null ? Alineados(candidatos, t) : -1;
          if (kc >= 0) {
            // con grilla: los golpes caen donde iba la misma pista (fue un corte del cable): sigue desde ahi
            List<double> L2 = new List<double>(candidatos); double a0 = grT0 + grilla[kc - 3];
            candidatos.Clear(); esperaGrilla = 0; enVuelta = false; rech.Clear();
            grT0 = t - grilla[kc]; grK = kc + 1; golpes = grK; grOido = kc; ultGolpe = t; corriendo = true; tInicio = a0;
            AbrirId(a0, true, L2, Preferencia(actual)); PonerAviso("corte", actual, -1);
            Bitacora.Anotar("Click: volvio despues de " + (t - finRun).ToString("0.0") + " s; sigue " + mixes[actual].Nombre);
            nota = "Click: sigue enganchado a la grilla en el golpe " + grK;
            if (BaseActiva && Siguiendo && proxCue > 0 && proxCue <= mixes[actual].Cues.Count) reFuego = mixes[actual].Cues[proxCue - 1];
            fuego = SiguienteCue(t); if (fuego == null) fuego = reFuego;
          } else {
          List<int> pref = Preferencia(sigue ? actual : armado);
          int mg; double tp, tb, tc; int como = Cuatro(pref, out mg, out tp, out tb, out tc); if (como == 0) return;
          if (como == 2) tp = Golpe1(candidatos, mixes[mg].Grilla, tp);
          List<double> L2 = new List<double>(candidatos);
          candidatos.Clear(); esperaGrilla = 0; enVuelta = false; rech.Clear();
          ultGolpe = tc;
          if (mixes.Count == 0) { ultGolpe = t; return; }
          if (sigue && (como == 2 || grilla != null)) {
            Bitacora.Anotar("Click: volvio despues de " + (t - finRun).ToString("0.0") + " s");
            if (como == 2) {
              // vuelve una cuenta: la pista empezo de nuevo (o es otra): parte desde esa cuenta
              int antes = actual; fuego = Partir(mg, tp, t); AbrirId(tp, false, L2, pref); nomMix = mixes[mg].Nombre;
              if (mg == antes) { PonerAviso("reinicio", mg, -1); nota = "Click: " + NomMix(mg) + " empezo de nuevo: vuelve a su comienzo"; }
              else { PonerAviso("otra", mg, antes); nota = "Click: al volver suena " + NomMix(mg) + " (iba " + NomMix(antes) + ")"; }
            } else {
              // no calza con la grilla ni con una cuenta: cuenta cada golpe desde donde iba
              grilla = null; corriendo = true; PonerAviso("nocalza", actual, -1); nota = "Click: al volver no calza con la grilla: cuenta cada golpe";
            }
          } else if (sigue) {
            Bitacora.Anotar("Click: volvio despues de " + (t - finRun).ToString("0.0") + " s; sigue " + mixes[actual].Nombre);
            // si mientras tanto entro la luz base, vuelve la parte que iba
            if (BaseActiva && Siguiendo && proxCue > 0 && proxCue <= mixes[actual].Cues.Count) reFuego = mixes[actual].Cues[proxCue - 1];
            corriendo = true;
          } else {
            int esp = Math.Max(0, Math.Min(armado, mixes.Count - 1)), i = como == 2 ? mg : esp;
            AvisoPista = "";
            if (como == 2) {
              fuego = Partir(i, tp, t); AbrirId(tp, false, L2, pref);
              nota = "Click: enganchado a la grilla de " + mixes[i].Nombre + " (" + grilla.Length + " golpes)";
              if (i != esp) { PonerAviso("otra", i, esp); nota += "; se esperaba " + NomMix(esp); }
            } else {
              actual = i; t0 = tp; tInicio = tp; proxCue = 0; golpes = 3; nInt = 0; grilla = null; hips.Clear(); corriendo = true;
              armado = actual + 1 < mixes.Count ? actual + 1 : actual;
              if (HayGrillas()) { PonerAviso("nocalza", i, -1); nota = "Click: la cuenta no calza con ninguna grilla: parte " + mixes[i].Nombre + " contando cada golpe"; }
            }
            nomMix = mixes[i].Nombre;
          }
          if (grilla != null && fuego == null) fuego = reFuego;
          }
        }
        if (grilla == null) {
          if (golpes > 0) { interv[nInt % interv.Length] = t - ultGolpe; nInt++; }
          golpes++; ultGolpe = t;
          fuego = SiguienteCue(t); if (fuego == null) fuego = reFuego;
        }
        }
      }
      if (nomMix != null) Bitacora.Anotar("Click: parte " + nomMix);
      if (nota != null) Bitacora.Anotar(nota);
      if (fuego != null) Disparar(fuego);
    }
    static bool HayGrillas() { foreach (ClickMix m in mixes) if (m.Grilla != null) return true; return false; }
    // la ultima cue que ya debio partir (si hay varias atrasadas, solo la ultima)
    static ClickCue SiguienteCue(double t) {
      if (actual < 0 || actual >= mixes.Count || !Siguiendo) return null;
      List<ClickCue> cs = mixes[actual].Cues; ClickCue f = null; double ts = t - t0;
      while (proxCue < cs.Count && (cs[proxCue].Golpe >= 0 ? golpes >= cs[proxCue].Golpe : ts >= cs[proxCue].Seg)) { f = cs[proxCue]; proxCue++; }
      return f;
    }
    static void Disparar(ClickCue c) {
      Bitacora.Anotar("Click: " + c.Nombre);
      try { Web.PonerDesdeClick(c.Escena, c.Nombre, c.Lineas); } catch (Exception e) { Bitacora.Anotar("Click: no se pudo poner " + c.Nombre + " (" + e.Message + ")"); }
    }
    static void Vigilar() {
      while (true) {
        Thread.Sleep(50); ClickCue f = null; double t = Reloj.Elapsed.TotalSeconds; bool termino = false; string nom = "";
        lock (CL) {
          if (corriendo && t - ultGolpe > (grilla != null && grK < grilla.Length ? SilencioGrilla : SilencioSeg)) { corriendo = false; finRun = ultGolpe; tFinRun = ultGolpe - t0; termino = true; hips.Clear(); enVuelta = false; nom = actual >= 0 && actual < mixes.Count ? mixes[actual].Nombre : ""; }
          else if (corriendo) f = SiguienteCue(t);
        }
        if (termino) { Bitacora.Anotar("Click: se detuvo (" + nom + ", a los " + tFinRun.ToString("0") + " s)."); if (!PonerBase("termino la pista")) Bitacora.Anotar("Click: las luces quedan como estan."); }
        if (f != null) Disparar(f);
      }
    }

    // Tocar una pista: sin pista sonando, es la que viene; con una sonando, es la que suena: se engancha desde la ultima cuenta (o desde
    // donde volvio el click), tambien si es la misma (empezo de nuevo)
    public static void Armar(string id) {
      ClickCue f = null; double t = Reloj.Elapsed.TotalSeconds;
      lock (CL) { int i = mixes.FindIndex(x => x.Id == id); if (i < 0) return;
        AvisoPista = ""; hips.Clear(); enVuelta = false; rech.Clear(); perdida = false;
        if (corriendo) { actual = i; proxCue = 0; armado = i + 1 < mixes.Count ? i + 1 : i;
          double[] g = mixes[i].Grilla;
          if (g != null) { grilla = g; grT0 = tInicio - g[0]; t0 = tInicio; grK = 0; AvanzarGrilla(t); golpes = grK; grOido = grK - 1; ultGolpe = t; }
          else grilla = null;
          f = SiguienteCue(t); }
        else armado = i; }
      Bitacora.Anotar("Click: " + (f != null || corriendo ? "ahora corre " : "la proxima pista sera ") + id);
      if (f != null) Disparar(f);
    }
    public static void Seguir(bool si) {
      ClickCue f = null; bool vuelveBase;
      lock (CL) { vuelveBase = si && !Siguiendo && !corriendo; Siguiendo = si; if (si && corriendo && actual >= 0 && actual < mixes.Count) { proxCue = 0; f = SiguienteCue(Reloj.Elapsed.TotalSeconds); } }
      Bitacora.Anotar(si ? "Click: las luces vuelven a seguir el click" : "Click: en pausa (las luces no siguen el click)");
      if (f != null) Disparar(f);
      if (vuelveBase) PonerBase("vuelve a seguir el click sin pista sonando");
    }
    // Pone la luz base si hay (bloque BASE| del programa), si no hay pista sonando y si las luces siguen el click (en Pausa manda el operador)
    public static bool PonerBase(string porque) {
      string l, n; lock (CL) { l = BaseLineas; n = BaseNombre; if (l == "" || !Siguiendo || corriendo) return false; }
      bool ok = false;
      try { ok = Web.PonerBase(n, l); } catch (Exception e) { Bitacora.Anotar("Luz base: no se pudo poner (" + e.Message + ")"); return false; }
      if (!ok) { Bitacora.Anotar("Luz base: no se pone (lo ultimo fue Apagar)"); return false; }
      BaseActiva = true; BaseN++; Bitacora.Anotar("Luz base (" + porque + "): fondo suave y frente blanco");
      return true;
    }
    public static int CargarPrograma(string p, bool guardar) {
      List<ClickMix> l = new List<ClickMix>(); ClickMix m = null; ClickCue c = null; StringBuilder lin = new StringBuilder();
      string bNom = ""; StringBuilder bLin = new StringBuilder(); bool enBase = false;
      foreach (string x0 in (p ?? "").Replace("\r", "").Split('\n')) {
        string x = x0.Trim(); if (x.Length == 0) continue;
        if (x.StartsWith("BASE|")) { if (c != null) { c.Lineas = lin.ToString(); lin.Length = 0; c = null; } m = null; enBase = true; bNom = x.Substring(5); bLin.Length = 0; continue; }
        if (enBase && x.StartsWith("/api/")) { bLin.Append(x).Append('\n'); continue; }
        if (x.StartsWith("MIX|")) { enBase = false; if (c != null) { c.Lineas = lin.ToString(); lin.Length = 0; c = null; }
          string[] q = x.Split('|'); m = new ClickMix(); m.Id = q.Length > 1 ? q[1] : ""; m.Nombre = q.Length > 2 ? q[2] : m.Id;
          double d; if (q.Length > 3 && double.TryParse(q[3], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out d)) m.Dur = d; l.Add(m); continue; }
        if (x.StartsWith("GRID|") && m != null) {   // hora de cada golpe del click (ms desde el primero), medida en la pista sin voz
          string[] q = x.Substring(5).Split(','); List<double> g = new List<double>(); int v;
          foreach (string z in q) if (int.TryParse(z, out v)) g.Add(v / 1000.0);
          m.Grilla = g.Count > 4 ? g.ToArray() : null; continue; }
        if (x.StartsWith("CUE|") && m != null) { if (c != null) { c.Lineas = lin.ToString(); lin.Length = 0; }
          string[] q = x.Split(new char[] { '|' }, 5); c = new ClickCue(); double v; int e;
          if (q.Length > 2 && double.TryParse(q[2], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out v)) { if (q[1] == "g") c.Golpe = (int)v; else c.Seg = v; }
          if (q.Length > 3 && int.TryParse(q[3], out e)) c.Escena = e; c.Nombre = q.Length > 4 ? q[4] : ""; m.Cues.Add(c); continue; }
        if (c != null && x.StartsWith("/api/")) lin.Append(x).Append('\n');
      }
      if (c != null) c.Lineas = lin.ToString();
      bool primera = false;
      lock (CL) { mixes = l; if (armado >= l.Count) armado = 0; if (actual >= l.Count) { actual = -1; corriendo = false; }
        if (grilla != null) grilla = actual >= 0 && actual < l.Count ? l[actual].Grilla : null;
        hips.Clear(); enVuelta = false;
        BaseNombre = bNom; BaseLineas = bLin.ToString(); if (BaseLineas != "" && !basePuesta) { basePuesta = true; primera = true; } }
      if (guardar) try { File.WriteAllText(Path.Combine(Web.Root, "programa.txt"), p); } catch {}
      if (primera) PonerBase("al abrir el programa");
      return l.Count;
    }
    public static string Json() {
      lock (CL) {
        double t = Reloj.Elapsed.TotalSeconds, ts = corriendo ? t - t0 : (actual >= 0 ? tFinRun : 0);
        double bpm = 0; int n = Math.Min(nInt, interv.Length); if (n >= 3) { double[] a = new double[n]; Array.Copy(interv, a, n); Array.Sort(a); if (a[n / 2] > 0) bpm = 60 / a[n / 2]; }
        ClickMix ma = actual >= 0 && actual < mixes.Count ? mixes[actual] : null;
        string cueAct = ma != null && proxCue > 0 && proxCue <= ma.Cues.Count ? ma.Cues[proxCue - 1].Nombre : "";
        double prox = ma != null && proxCue < ma.Cues.Count && ma.Cues[proxCue].Golpe < 0 ? ma.Cues[proxCue].Seg - ts : -1;
        StringBuilder b = new StringBuilder("{");
        b.Append("\"estado\":\"").Append(Esc(Estado)).Append("\",\"canal\":\"").Append(Canal).Append("\",\"dispositivo\":").Append(Dispositivo);
        b.Append(",\"nivel\":").Append(Math.Round(Nivel * 100)).Append(",\"corriendo\":").Append(corriendo ? "true" : "false").Append(",\"siguiendo\":").Append(Siguiendo ? "true" : "false");
        b.Append(",\"golpes\":").Append(golpes).Append(",\"detectados\":").Append(Detectados).Append(",\"bpm\":").Append(Math.Round(bpm).ToString(System.Globalization.CultureInfo.InvariantCulture));
        b.Append(",\"seg\":").Append(Math.Round(ts, 1).ToString(System.Globalization.CultureInfo.InvariantCulture));
        b.Append(",\"mix\":\"").Append(ma != null ? Esc(ma.Id) : "").Append("\",\"mixNombre\":\"").Append(ma != null ? Esc(ma.Nombre) : "").Append("\"");
        b.Append(",\"armado\":\"").Append(armado < mixes.Count ? Esc(mixes[armado].Id) : "").Append("\",\"cue\":\"").Append(Esc(cueAct)).Append("\"");
        b.Append(",\"proximaEn\":").Append(Math.Round(prox).ToString(System.Globalization.CultureInfo.InvariantCulture)).Append(",\"programas\":").Append(mixes.Count);
        b.Append(",\"conBase\":").Append(BaseLineas != "" ? "true" : "false").Append(",\"base\":").Append(BaseActiva && !corriendo ? "true" : "false").Append(",\"baseN\":").Append(BaseN);
        b.Append(",\"grilla\":").Append(corriendo && grilla != null ? "true" : "false");
        b.Append(",\"aviso\":\"").Append(t - avisoT < 120 ? Esc(AvisoPista) : "").Append("\"}");
        return b.ToString();
      }
    }
    static string Esc(string t) { return (t ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", " ").Replace("\n", " "); }
  }

  public static class Web {
    public static string Root;
    public static string Panel = null;             // carpeta del panel (Luces de Eventos: panel\\panel.html); Root es la carpeta del evento
    public static volatile bool PedirDiagnostico = false;
    public static string ConfigPath;
    public static string Clave = "";               // vacia = sin clave
    public static bool PedirEnWifiLocal = false;    // false = en el WiFi del local no se pide clave
    public static string Sala = "kennedy";          // los momentos que traen &sala= solo se aceptan si es esta sala (Mercado Kennedy)
    // Show del dia (3 dic): el panel pregunta aqui que GC tiene puesta la sala light de Kennedy (la Sala no deja leerlo desde otra pagina)
    public static string SalaUrl = "https://cantabingo.onrender.com";
    static string gcStage = ""; static DateTime gcT = DateTime.MinValue; static bool gcPidiendo = false; static readonly object GCL = new object();
    static string GcShow() {
      if (SalaUrl == "") return "";                     // KRB SHOW: sin Sala (nada hacia internet)
      bool pedir = false;
      lock (GCL) { if ((DateTime.UtcNow - gcT).TotalSeconds > 8 && !gcPidiendo) { gcPidiendo = true; pedir = true; } }
      if (pedir) new Thread(() => {
        string st = null;
        try {
          ServicePointManager.SecurityProtocol |= (SecurityProtocolType)3072;   // TLS 1.2
          HttpWebRequest r = (HttpWebRequest)WebRequest.Create(SalaUrl.TrimEnd('/') + "/api/light?local=" + Sala);
          r.Timeout = 5000; r.ReadWriteTimeout = 5000;
          using (WebResponse w = r.GetResponse()) using (StreamReader rd = new StreamReader(w.GetResponseStream(), Encoding.UTF8)) {
            var m = System.Text.RegularExpressions.Regex.Match(rd.ReadToEnd(), "\"stage\"\\s*:\\s*\"([a-z]*)\"");
            st = m.Success ? m.Groups[1].Value : "";
          }
        } catch {}
        lock (GCL) { if (st != null) gcStage = st; gcT = DateTime.UtcNow; gcPidiendo = false; }
      }) { IsBackground = true }.Start();
      lock (GCL) { return gcStage; }
    }
    // Actualizacion automatica (Cote, 25 nov): version instalada, pedido de buscar ya, y ultima vez que alguien uso las luces
    public static string Version = "";
    public static bool PedirActualizar = false;
    public static DateTime UltimaActividad = DateTime.UtcNow;
    static HashSet<string> sesiones = new HashSet<string>();
    static readonly object SL = new object();
    static int fallosLogin = 0;

    static string ArchivoSesiones() { return Path.Combine(Root, "sesiones.txt"); }
    public static void CargarSesiones() {
      try { if (File.Exists(ArchivoSesiones())) foreach (string l in File.ReadAllLines(ArchivoSesiones())) if (l.Trim().Length > 0) sesiones.Add(l.Trim()); } catch {}
    }
    static void GuardarSesiones() {
      try { File.WriteAllLines(ArchivoSesiones(), new List<string>(sesiones).ToArray()); } catch {}
    }

    // Solo las IP de la red local (WiFi) cuentan como "local". 127.0.0.1 NO cuenta,
    // porque un tunel hacia internet entrega las conexiones desde 127.0.0.1.
    static bool EsRedLocal(IPAddress ip) {
      if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
      byte[] b = ip.GetAddressBytes();
      if (b.Length != 4) return false;
      return b[0] == 10 || (b[0] == 172 && b[1] >= 16 && b[1] <= 31) || (b[0] == 192 && b[1] == 168);
    }

    static string Cookie(string cookies, string nombre) {
      if (cookies == null) return null;
      foreach (string c in cookies.Split(';')) {
        string t = c.Trim(); int i = t.IndexOf('=');
        if (i > 0 && t.Substring(0, i) == nombre) return t.Substring(i + 1);
      }
      return null;
    }

    static string NuevoToken() {
      byte[] b = new byte[24];
      using (System.Security.Cryptography.RNGCryptoServiceProvider r = new System.Security.Cryptography.RNGCryptoServiceProvider()) r.GetBytes(b);
      return BitConverter.ToString(b).Replace("-", "").ToLower();
    }

    static bool IgualSeguro(string a, string b) {
      if (a == null || b == null) return false;
      int d = a.Length ^ b.Length;
      for (int i = 0; i < Math.Min(a.Length, b.Length); i++) d |= a[i] ^ b[i];
      return d == 0;
    }

    public static void Start(int puerto) {
      // Tiempo real (Cote, 27 nov: «las luces de correcto, incorrecto y pasa salen con casi un segundo de desfase»):
      // cada pedido se atiende con un hilo de reserva. Las conexiones que los navegadores y el tunel dejan abiertas sin pedir
      // nada ocupan un hilo hasta 5 s y, si se acaban, Windows agrega hilos de a poco (unos 2 por segundo): el aviso del
      // juego quedaba esperando. Se dejan 64 hilos listos desde el principio.
      { int w, io; ThreadPool.GetMinThreads(out w, out io); ThreadPool.SetMinThreads(Math.Max(w, 64), Math.Max(io, 64)); }
      TcpListener l = new TcpListener(IPAddress.Any, puerto);
      l.Start();
      Thread t = new Thread(delegate() {
        while (true) {
          try { TcpClient c = l.AcceptTcpClient(); ThreadPool.QueueUserWorkItem(Atender, c); } catch {}
        }
      });
      t.IsBackground = true; t.Start();
    }

    static void Atender(object o) {
      TcpClient c = (TcpClient)o;
      renovar = null;
      try {
        NetworkStream s = c.GetStream();
        s.ReadTimeout = 3000;
        StreamReader r = new StreamReader(s, Encoding.ASCII);
        string linea = r.ReadLine();
        if (linea == null) return;
        string h, cookies = null, autorizacion = null, sesionCab = null; int largo = 0; bool porTunel = false;
        while (!string.IsNullOrEmpty(h = r.ReadLine())) {
          int i = h.IndexOf(':'); if (i < 0) continue;
          string k = h.Substring(0, i).Trim().ToLower(), v = h.Substring(i + 1).Trim();
          if (k == "cookie") cookies = v;
          if (k == "x-krb") sesionCab = v;                                  // sesion sin cookie: el panel del DJ dentro de otra pagina (GC Light del karaoke)
          if (k == "authorization") autorizacion = v;                      // Authorization: Bearer <clave> (la Sala de juegos en Render)
          if (k == "cf-connecting-ip") porTunel = true;                    // viene de internet por el tunel de Cloudflare
          if (k == "content-length") int.TryParse(v, out largo);
        }
        string cuerpo = "";
        /* cuerpo de hasta ~8 MB (programas grabados) */
        if (largo > 0 && largo < 8000000) { char[] buf = new char[largo]; int n = 0; while (n < largo) { int x = r.Read(buf, n, largo - n); if (x <= 0) break; n += x; } cuerpo = new string(buf, 0, n); }
        string[] partes = linea.Split(' ');
        string url = partes.Length > 1 ? partes[1] : "/";
        string ruta = url, query = "";
        int q = url.IndexOf('?');
        if (q >= 0) { ruta = url.Substring(0, q); query = url.Substring(q + 1); }
        // POST: los parametros pueden venir en el cuerpo (secuencias largas, datos guardados)
        if (partes[0] == "POST" && cuerpo.Length > 0 && ruta != "/api/login") query = query.Length > 0 ? query + "&" + cuerpo : cuerpo;

        // ---- Clave ----
        if (ruta == "/api/login") { Login(s, cuerpo, query); return; }
        if (ruta == "/api/salir") {
          string tk = Cookie(cookies, "krb");
          lock (SL) { if (tk != null && sesiones.Remove(tk)) GuardarSesiones(); }
          Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true}"), "krb=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax");
          return;
        }
        IPAddress ip = ((IPEndPoint)c.Client.RemoteEndPoint).Address;
        bool libre = Clave == "" || (!PedirEnWifiLocal && !porTunel && EsRedLocal(ip));
        if (!libre) {
          string tk = Cookie(cookies, "krb");
          bool ok; lock (SL) { ok = tk != null && sesiones.Contains(tk); if (!ok && sesionCab != null && sesiones.Contains(sesionCab)) { ok = true; tk = null; } }
          // los archivos del panel que ya son publicos (estan en el repositorio) se entregan sin clave: dentro de otra pagina no viaja la cookie
          if (ruta == "/vista3d.js" || ruta == "/lib/three.module.min.js") ok = true;
          // Sesion de por vida (Cote, 25 nov: la estacion de ritmo queda fija): cada vez que se abre la pagina se renueva
          if (ok && tk != null && (ruta == "/" || ruta == "/index.html" || ruta == "/dj")) renovar = CookieSesion(tk);
          // el aviso de un juego tambien puede venir directo desde un aparato del local con la sesion en la direccion (&tk=),
          // sin pasar por Render: llega antes
          if (!ok && ruta == "/api/momento") { string tq = Arg(query, "tk"); lock (SL) { ok = tq != null && sesiones.Contains(tq); } }
          // o con firma (Code 1, 27 nov): el tablero del local es una pagina publica, asi que no lleva la sesion sino una firma
          // que sirve solo para ese aviso: HMAC-SHA256(clave, "<id>|<nombre>") en hexadecimal, los 32 primeros caracteres
          if (!ok && ruta == "/api/momento" && Clave != "") {
            string fi = Arg(query, "firma"), idf = Arg(query, "id"), nf = Arg(query, "nombre");
            if (fi != null && idf != null && nf != null) {
              using (System.Security.Cryptography.HMACSHA256 hm = new System.Security.Cryptography.HMACSHA256(Encoding.UTF8.GetBytes(Clave))) {
                byte[] hb = hm.ComputeHash(Encoding.UTF8.GetBytes(idf + "|" + nf)); StringBuilder hx = new StringBuilder();
                foreach (byte bx in hb) hx.Append(bx.ToString("x2"));
                ok = IgualSeguro(fi.ToLower(), hx.ToString().Substring(0, 32));
              }
            }
          }
          if (!ok && autorizacion != null && autorizacion.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            ok = IgualSeguro(autorizacion.Substring(7).Trim(), Clave);
          if (!ok && ruta != "/" && ruta != "/index.html" && ruta != "/dj") {
            Enviar(s, "401 Unauthorized", "application/json", Encoding.UTF8.GetBytes("{\"login\":true}"));
            return;
          }
        }
        Responder(s, ruta, query);
      } catch {}
      finally { try { c.Close(); } catch {} }
    }

    static string Arg(string query, string nombre) {
      foreach (string par in query.Split('&')) {
        int i = par.IndexOf('=');
        if (i > 0 && par.Substring(0, i) == nombre) return Uri.UnescapeDataString(par.Substring(i + 1).Replace('+', ' '));
      }
      return null;
    }

    static double Num(string v, double def) {
      double d;
      if (v != null && double.TryParse(v, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out d)) return d;
      return def;
    }

    static void Responder(NetworkStream s, string ruta, string query) {
      if (ruta == "/" || ruta == "/index.html") { Archivo(s, Path.Combine(Panel ?? Root, "panel.html"), "text/html; charset=utf-8"); return; }
      if (ruta == "/programa.js") { Archivo(s, Path.Combine(Root, "programa.js"), "text/javascript; charset=utf-8"); return; }
      if (ruta == "/luces.json") { Archivo(s, ConfigPath, "application/json; charset=utf-8"); return; }
      // Vista 3D realista (three.js). Solo estos archivos, nada mas de la carpeta.
      if (ruta == "/vista3d.js") { Archivo(s, Path.Combine(Root, "vista3d.js"), "text/javascript; charset=utf-8"); return; }
      if (ruta == "/lib/three.module.min.js") { Archivo(s, Path.Combine(Root, "lib", "three.module.min.js"), "text/javascript; charset=utf-8"); return; }
      // Show del dia: el plan de cada noche y el GC de la sala light de Kennedy
      if (ruta == "/show-del-dia.json") { Archivo(s, Path.Combine(Root, "show-del-dia.json"), "application/json; charset=utf-8"); return; }
      if (ruta == "/api/gcshow") { Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"stage\":\"" + GcShow() + "\"}")); return; }

      // Golpe de la musica (panel del DJ): respuesta minima, llega varias veces por segundo
      if (ruta == "/api/pulso") { Dmx.Pulsar(); lock (DJL) { djEstacion = DateTime.UtcNow; } Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true}")); return; }
      // Estado del panel del DJ, el mismo para todos los aparatos (celular del DJ, estacion que escucha la musica)
      if (ruta == "/api/dj") { if (Arg(query, "escena") != null) Click.BaseActiva = false; Dj(s, query); return; }
      // Fuerza de la musica (la mide la estacion de ritmo cada 5 s): suave, medio o fuerte, para Auto musica
      if (ruta == "/api/energia") { string c = Arg(query, "c") ?? "";
        if (c == "suave" || c == "medio" || c == "fuerte" || c == "silencio") lock (DJL) { djClase = c; djClaseT = DateTime.UtcNow; }
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true}")); return; }
      // Cabezas TOMADAS (Cote, 01:22: «cuando uno estuviera manipulandola, por mas que los programas cambiaran, estas no deberian
      // cambiar… el unico que te puede quitar la cabeza movil es… los juegos»): el panel avisa los canales de las cabezas que esta
      // moviendo; ninguna escena, Automatico, nivel ni Standby de ningun equipo los toca. Solo un juego (o soltarlas) las libera.
      if (ruta == "/api/tomar") { int[] chs = Enteros(Arg(query, "ch")); int antes;
        lock (DJL) { antes = tomadas.Count; tomadas = new HashSet<int>(chs); tomadasQuien = chs.Length > 0 ? (Arg(query, "quien") ?? "") : ""; }
        if ((chs.Length > 0) != (antes > 0)) Bitacora.Anotar(chs.Length > 0 ? "Cabezas tomadas por el operador (ninguna escena las cambia)" : "Cabezas soltadas: vuelven a la escena");
        GuardarTomadas();
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true,\"tomadas\":" + chs.Length + "}")); return; }
      // Posicion de las cabezas en el escenario (la calcula el panel con la calibracion): al terminar un juego quedan ahi (Cote, 01:27)
      if (ruta == "/api/cabezas-escenario") { string d = Arg(query, "d") ?? ""; lock (DJL) { cabEscenario = d; }
        try { File.WriteAllText(Path.Combine(Root, "cabezas-escenario.txt"), d); } catch {}
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true}")); return; }
      // Canales del frente (frontales y cabezas 1 y 2) y de atras, para el silencio entre canciones: los avisa el panel al abrir
      if (ruta == "/api/silencio-canales") { Dmx.FrenteCh = Enteros(Arg(query, "f")); Dmx.AtrasCh = Enteros(Arg(query, "a"));
        try { File.WriteAllText(Path.Combine(Root, "silencio-canales.txt"), (Arg(query, "f") ?? "") + "|" + (Arg(query, "a") ?? "")); } catch {}
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true,\"frente\":" + Dmx.FrenteCh.Length + ",\"atras\":" + Dmx.AtrasCh.Length + "}")); return; }
      // Nota del iPad para el registro de la noche (por ejemplo, la escena que se eligio)
      if (ruta == "/api/anotar") { string t = Arg(query, "t") ?? ""; if (t.Length > 200) t = t.Substring(0, 200); Bitacora.Anotar("iPad: " + t);
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true}")); return; }
      // Registro de una noche (texto) y lista de noches guardadas
      if (ruta == "/api/registro") {
        string n = Arg(query, "noche") ?? Bitacora.Noche(DateTime.Now);
        StringBuilder b = new StringBuilder("{\"noche\":\"").Append(Esc(n)).Append("\",\"noches\":[");
        string[] ns = Bitacora.Noches(); for (int i = 0; i < ns.Length && i < 60; i++) { if (i > 0) b.Append(','); b.Append('"').Append(Esc(ns[i])).Append('"'); }
        string tx = Bitacora.Leer(n).Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", "").Replace("\n", "\\n").Replace("\t", " ");
        b.Append("],\"texto\":\"").Append(tx).Append("\"}");
        Enviar(s, "200 OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(b.ToString())); return;
      }
      if (ruta == "/dj") { Archivo(s, Path.Combine(Panel ?? Root, "panel.html"), "text/html; charset=utf-8"); return; }
      if (Accion(ruta, query)) { Estado(s); return; }

      // ---- Momentos de los juegos (los dispara el iPad o, mas adelante, el GC Master / la Sala de juegos) ----
      if (ruta == "/api/momentos") {                       // guardar la lista de momentos (texto)
        string d = Arg(query, "d");
        if (d != null) { File.WriteAllText(Path.Combine(Root, "momentos.txt"), d, new UTF8Encoding(false)); ParseMomentos(d); }
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true,\"momentos\":" + ContarMomentos() + "}"));
        return;
      }
      if (ruta == "/api/momento") {                        // ejecutar un momento: /api/momento?nombre=base_juegos
        string n = Arg(query, "nombre") ?? "";
        // Escalon de la pregunta («¿Quien quiere ser ganador?», 12 preguntas): nivel 1 (1-4), 2 (5-8) o 3 (9-12), si existe ese momento
        int esc; if (int.TryParse(Arg(query, "escalon") ?? "", out esc) && esc > 0) {
          string alt = n + "_" + (esc <= 4 ? 1 : esc <= 8 ? 2 : 3); bool hay; lock (ML) { hay = momentos.ContainsKey(alt); } if (hay) n = alt; }
        // Solo la Sala de juegos de Mercado Kennedy (Cote, 24 nov): si el aviso dice de que sala viene y no es esta, no se toca nada
        string sala = Arg(query, "sala");
        if (sala != null && sala.ToLower().IndexOf(Sala.ToLower()) < 0) {
          Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":false,\"ignorado\":\"otra sala\",\"sala\":\"" + Esc(sala) + "\"}")); return;
        }
        // El mismo aviso puede llegar dos veces (desde Render y directo desde el local, con el mismo id): vale el primero
        string idAviso = Arg(query, "id");
        // se recuerdan solo 30 s (la Sala vuelve a contar desde 1 cada vez que se reinicia)
        if (idAviso != null) { string claveAviso = idAviso + "|" + (Arg(query, "nombre") ?? ""); DateTime ahoraA = DateTime.UtcNow;
          lock (ML) {
            List<string> viejos = new List<string>(); foreach (KeyValuePair<string, DateTime> kv in avisosVistos) if ((ahoraA - kv.Value).TotalSeconds > 30) viejos.Add(kv.Key);
            foreach (string kx in viejos) avisosVistos.Remove(kx);
            if (avisosVistos.ContainsKey(claveAviso)) { Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true,\"repetido\":true}")); return; }
            avisosVistos[claveAviso] = ahoraA; } }
        // Cuanto tardo en llegar (si el que avisa manda su hora en milisegundos, &t=): queda en el registro de la noche
        double tEnv = Num(Arg(query, "t"), 0);
        if (tEnv > 0) { double ms = (DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds - tEnv;
          if (ms > -5000 && ms < 60000) Bitacora.Anotar("Aviso " + n + " llego en " + Math.Round(ms) + " ms" + (Arg(query, "desde") != null ? " (desde " + Arg(query, "desde") + ")" : "")); }
        // Fin del juego (Code 1, 4 dic): la Sala avisa juego_fin (la pantalla deja un juego) y sala_cerrada. Con cualquiera de los
        // dos el Dell vuelve a lo ultimo que se apreto (regla 2 de Cote). sala_abierta llega en plena Previa: se ignora (regla 3).
        if (n == "juego_fin" || n == "sala_cerrada") { FinDelJuego(n + (Arg(query, "juego") != null ? " (" + Arg(query, "juego") + ")" : "")); Estado(s); return; }
        if (n == "sala_abierta") { Bitacora.Anotar("Aviso sala_abierta: no cambia las luces"); Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true,\"ignorado\":\"sala_abierta\"}")); return; }
        if (!EjecutarMomento(n)) { Bitacora.Anotar("Momento desconocido (sin luces): " + n); Enviar(s, "404 Not Found", "application/json", Encoding.UTF8.GetBytes("{\"error\":\"momento desconocido\",\"nombre\":\"" + Esc(n) + "\"}")); return; }
        Estado(s); return;
      }
      if (ruta == "/api/lista-momentos") {                 // nombres disponibles (para Code 1 / GC Master)
        StringBuilder b = new StringBuilder("[");
        lock (ML) { int i = 0; foreach (string k in momentos.Keys) { if (i++ > 0) b.Append(','); b.Append('"').Append(Esc(k)).Append('"'); } }
        b.Append(']');
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes(b.ToString()));
        return;
      }

      // Datos guardados en el Dell (calibracion de las cabezas, etc.)
      if (ruta == "/api/datos") {
        string p = Path.Combine(Root, "datos.json");
        Enviar(s, "200 OK", "application/json; charset=utf-8", File.Exists(p) ? File.ReadAllBytes(p) : Encoding.UTF8.GetBytes("{}"));
        return;
      }
      if (ruta == "/api/guardar") {
        string d = Arg(query, "d");
        string p = Path.Combine(Root, "datos.json");
        if (d == null || !d.StartsWith("{")) { Enviar(s, "400 Bad Request", "application/json", Encoding.UTF8.GetBytes("{\"error\":\"datos\"}")); return; }
        lock (DL) {
          string viejo = File.Exists(p) ? File.ReadAllText(p) : "";
          // Proteccion (Kennedy, 25 nov): nunca borrar la calibracion sin querer (un aparato que no alcanzo a leerla
          // guardaria todo vacio). Solo "Borrar calibracion" manda borrar=1.
          if (Marcas(viejo) > Marcas(d) && Arg(query, "borrar") != "1") {
            Enviar(s, "409 Conflict", "application/json", Encoding.UTF8.GetBytes("{\"error\":\"perderia la calibracion\"}")); return;
          }
          // Respaldo de lo anterior en la carpeta respaldos (se guardan los ultimos 60)
          try {
            if (viejo.Length > 2 && viejo != d) {
              string dir = Path.Combine(Root, "respaldos"); Directory.CreateDirectory(dir);
              File.WriteAllText(Path.Combine(dir, "datos-" + DateTime.Now.ToString("yyyyMMdd-HHmmss-fff") + ".json"), viejo, new UTF8Encoding(false));
              string[] fs = Directory.GetFiles(dir, "datos-*.json"); Array.Sort(fs);
              for (int i = 0; i < fs.Length - 60; i++) File.Delete(fs[i]);
            }
          } catch {}
          string tmp = p + ".tmp";
          File.WriteAllText(tmp, d, new UTF8Encoding(false));
          if (File.Exists(p)) File.Replace(tmp, p, null); else File.Move(tmp, p);
        }
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true}"));
        return;
      }
      if (ruta == "/api/reconectar") { Dmx.Abrir(); Estado(s); return; }
      if (ruta == "/api/actualizar") { PedirActualizar = true; Bitacora.Anotar("Pidieron buscar actualizacion ahora");
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true}")); return; }
      if (ruta == "/api/master") {                                    // intensidad general: ?v=0-100&ch=1,17,... (los canales los da el iPad)
        double v = Num(Arg(query, "v"), -1); string chs = Arg(query, "ch");
        if (chs != null) { List<int> l = new List<int>(); foreach (string x in chs.Split(',')) { int c; if (int.TryParse(x, out c) && c >= 1 && c <= 512) l.Add(c); } Dmx.MasterCh = l.ToArray(); }
        if (v >= 0) { Dmx.Master = (float)Math.Min(1, v / 100); GuardarMaster(); }
        Estado(s); return; }
      // Diagnostico del Dell (Cote, 28 nov: «revisar por que fallaron las luces y por que se apaga OBS»): lo arma el programa
      // cada 10 minutos (y al pedirlo) en diagnostico.txt; el panel lo muestra para copiarlo al registro
      if (ruta == "/api/diagnostico") {
        if (Arg(query, "nuevo") != null) PedirDiagnostico = true;
        string f = Path.Combine(Root, "diagnostico.txt"), tx = "";
        try { if (File.Exists(f)) tx = File.ReadAllText(f); } catch {}
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"pedido\":" + (PedirDiagnostico ? "true" : "false") + ",\"texto\":\"" + tx.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", "").Replace("\n", "\\n").Replace("\t", " ") + "\"}"));
        return; }
      // OBS (transmision automatica): estado, guardar la clave y probar
      if (ruta == "/api/obs") {
        string c = Arg(query, "clave"); if (c != null) Obs.GuardarClave(c);
        if (c != null || Arg(query, "probar") != null) Obs.Revisar();
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"clave\":" + (Obs.Clave != "" ? "true" : "false") + ",\"estado\":\"" + Esc(Obs.Estado) +
          "\",\"transmitiendo\":" + (Obs.Transmitiendo ? "true" : "false") + ",\"enHorario\":" + (Obs.EnHorario(DateTime.Now) ? "true" : "false") + ",\"horario\":\"" + Obs.Horario + "\"}"));
        return; }
      if (ruta == "/api/aviso-prueba") { Aviso.Mandar("Aviso de prueba de las luces KRB. Si te lleg\u00f3, qued\u00f3 listo.", false);
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":" + (Aviso.Tema != "" ? "true" : "false") + "}")); return; }
      // Lampara de las Beam (Code 0, 6 dic): encendida desde el inicio; el programa nunca la apaga, solo este boton (?on=0 / ?on=1)
      if (ruta == "/api/lampara") { string on = Arg(query, "on"); if (on == "0" || on == "1") { Dmx.LamparaApagada = on == "0"; Bitacora.Anotar(on == "0" ? "Lamparas de las cabezas: APAGAR" : "Lamparas de las cabezas: encender"); } Estado(s); return; }
      // Probar canal por canal (Jose): ?on=1 quita fijos y candados por 15 min para ver que hace cada canal; ?on=0 los devuelve
      if (ruta == "/api/prueba") { bool on = Arg(query, "on") == "1"; Dmx.PruebaHasta = DateTime.UtcNow.AddMinutes(15); Dmx.Prueba = on; Bitacora.Anotar(on ? "Probar canal por canal: inicio" : "Probar canal por canal: fin"); Estado(s); return; }
      if (ruta == "/api/estado") { Estado(s); return; }
      // KRB SHOW: el click (estado, armar la pista que sigue, pausa, canal, entrada de audio) y el programa de las pistas
      if (ruta == "/api/click") {
        string v;
        if ((v = Arg(query, "armar")) != null) Click.Armar(v);
        if ((v = Arg(query, "seguir")) != null) Click.Seguir(v == "1");
        if ((v = Arg(query, "canal")) != null && (v == "izquierdo" || v == "derecho" || v == "ambos")) { Click.Canal = v; Bitacora.Anotar("Click: canal " + v); }
        if ((v = Arg(query, "dispositivo")) != null) { int d; if (int.TryParse(v, out d)) Click.Dispositivo = d; }
        if (Arg(query, "simular") == "1") Click.Golpe(Click.Reloj.Elapsed.TotalSeconds);           // para la prueba automatica
        if (Arg(query, "lista") == "1") { Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"lista\":\"" + Esc(Click.Dispositivos()).Replace("\n", " | ") + "\"}")); return; }
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes(Click.Json())); return; }
      if (ruta == "/api/programa") { int n = Click.CargarPrograma(Arg(query, "p"), true); Bitacora.Anotar("Programa del click: " + n + " pistas");
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true,\"pistas\":" + n + "}")); return; }
      Enviar(s, "404 Not Found", "text/plain", Encoding.UTF8.GetBytes("No encontrado"));
    }

    /* Acciones sobre las luces: las usa la red (/api/...) y tambien los momentos guardados */
    static readonly object EL = new object();
    static bool Accion(string ruta, string query) {
      if (ruta == "/api/set" || ruta == "/api/apagar" || ruta == "/api/efecto") UltimaActividad = DateTime.UtcNow;
      if (ruta == "/api/set") {
        // d=canal:valor,canal:valor   f=segundos de fundido
        double f = Num(Arg(query, "f"), 0);
        string d = Arg(query, "d");
        // cabezas tomadas (Code 2, T3e): una orden suelta /api/set de otro aparato o pestana tampoco las mueve; solo quien las tomo
        // (su marca «quien») o el propio programa (quien=dell). Los juegos las sueltan antes de tocarlas.
        HashSet<int> tom = Tomadas(); string qn = Arg(query, "quien") ?? "", duenio; lock (DJL) { duenio = tomadasQuien; }
        if (tom.Count > 0 && (qn == "dell" || qn == duenio)) tom.Clear();
        if (d != null) {
          foreach (string par in d.Split(',')) {
            string[] kv = par.Split(':');
            int ch, v;
            if (kv.Length == 2 && int.TryParse(kv[0], out ch) && int.TryParse(kv[1], out v) && !tom.Contains(ch)) Dmx.Set(ch, v, f);
          }
        }
        return true;
      }
      // Paso 2 del retraso (29 nov): una escena entera en una sola orden (el primer paso y sus efectos), aplicada de una vez
      if (ruta == "/api/escena") {
        UltimaActividad = DateTime.UtcNow;
        // auto=1: la escena la puso el Automatico o el Auto de intensidad, no un dedo: nunca pisa un juego y no cuenta como boton
        bool porAuto = Arg(query, "auto") == "1";
        Rechazo = null;
        if (EsShowDia()) { Bitacora.Anotar("Escena del Show del dia (panel viejo): se ignora"); return true; }
        if (porAuto) { bool jm; lock (DJL) { jm = juegoManda; } if (jm) { Bitacora.Anotar("Automatico: no cambia nada mientras hay un juego"); return true; } }
        // Carreras (Code 2, 4 dic): un aparato puede mandar algo con lo que leyo del Dell segundos antes. El Dell revisa con lo suyo:
        // una orden automatica (auto=1) o un boton de base (solonivel=1) trae la escena; si aqui ya hay otra o se apago, se ignora.
        // nivauto=1 (paso del Auto de intensidad o del Coro): ademas se ignora si el Auto esta apagado (solo su boton lo prende).
        bool soloNivel = Arg(query, "solonivel") == "1", nivAuto = Arg(query, "nivauto") == "1"; string escArg = Arg(query, "escena");
        if ((porAuto || soloNivel) && escArg != null) {
          int ei; int.TryParse(escArg, out ei); int cur, ni; lock (DJL) { cur = djEscena; ni = djInt; }
          if (cur < 0 || ei != cur) { Bitacora.Anotar("Escena " + ei + " ignorada: en el Dell ya esta " + (cur < 0 ? "apagado" : "la escena " + cur)); Rechazo = "escena"; return true; }
          if (nivAuto && ni < 300) { Bitacora.Anotar("Paso del Auto ignorado: el Auto esta apagado"); Rechazo = "auto"; return true; }
        }
        lock (EL) {
          HashSet<int> tom = Tomadas();
          foreach (string linea in (Arg(query, "a") ?? "").Split('\n')) {
            string l = linea.Trim(); if (l.Length == 0 || l.StartsWith("/api/escena")) continue;
            if (tom.Count > 0) l = SinCanales(l, tom);                         // las cabezas que alguien esta moviendo no se tocan
            int q = l.IndexOf('?'); try { Accion(q >= 0 ? l.Substring(0, q) : l, q >= 0 ? l.Substring(q + 1) : ""); } catch {}
          }
        }
        if (porAuto) { lock (DJL) { djUltLineas = Arg(query, "a"); djUltApagar = false; djUltLuzT = DateTime.UtcNow; } GuardarUltimo(); }
        else RecordarDj(Arg(query, "a"), false);
        return true;
      }
      if (ruta == "/api/apagar") { Bitacora.Anotar("APAGAR TODO"); Dmx.QuitarEfectos(); Click.BaseActiva = false;
        // ¿Apagar suelta las cabezas tomadas? (pregunta P11 a Cote; por ahora si). Con false, Apagar deja las tomadas como estan.
        HashSet<int> tom = Tomadas(); int[] obj = Dmx.Objetivo();
        Dmx.Todo(0, Num(Arg(query, "f"), 0));
        if (tom.Count > 0) { if (ApagarSueltaCabezas) { lock (DJL) { tomadas = new HashSet<int>(); tomadasQuien = ""; } GuardarTomadas(); Bitacora.Anotar("Apagar: las cabezas tomadas se sueltan"); }
          else foreach (int c in tom) if (c >= 1 && c <= obj.Length) Dmx.Set(c, obj[c - 1], 0); }
        RecordarDj(null, true); return true; }
      if (ruta == "/api/efecto") {
        // id=nombre  off=1 | todos=off
        // tipo=seno&ch=113,115&centro=128,100&amp=60,30&periodo=8
        // tipo=sec&pasos=129:255,130:0|129:0,130:0&t=0.15&fx=0
        string id = Arg(query, "id") ?? "efecto";
        // KRB SHOW: Previa sin estrobo (regla de Cote): en la Previa el Dell no acepta prender la estroboscopica
        if (id == "dj-estrobo" && Arg(query, "off") != "1" && Arg(query, "todos") != "off" && EnPrevia()) { Bitacora.Anotar("Estrobo rechazado: estamos en la Previa"); return true; }
        if (Arg(query, "todos") == "off") { if (Arg(query, "congelar") == "1") Dmx.Congelar("dj-estrobo"); else Dmx.QuitarEfectos(); }
        else if (Arg(query, "off") == "1") Dmx.QuitarEfecto(id);
        else {
          Efecto e = new Efecto();
          e.Tipo = Arg(query, "tipo") ?? "";
          if (e.Tipo == "seno") {
            e.Ch = Enteros(Arg(query, "ch"));
            e.Centro = Reales(Arg(query, "centro"), e.Ch.Length, 128);
            e.Amp = Reales(Arg(query, "amp"), e.Ch.Length, 40);
            e.Periodo = Num(Arg(query, "periodo"), 8);
          } else {
            e.Tipo = "sec";
            e.Pasos = new List<Dictionary<int, int>>();
            foreach (string paso in (Arg(query, "pasos") ?? "").Split('|')) {
              Dictionary<int, int> d2 = new Dictionary<int, int>();
              foreach (string par in paso.Split(',')) {
                string[] kv = par.Split(':'); int ch, v;
                if (kv.Length == 2 && int.TryParse(kv[0], out ch) && int.TryParse(kv[1], out v)) d2[ch] = v;
              }
              e.Pasos.Add(d2);
            }
            e.T = Num(Arg(query, "t"), 0.5);
            e.Fx = Math.Max(0, Math.Min(1, Num(Arg(query, "fx"), 0)));
          }
          e.Ritmo = Math.Max(0, Num(Arg(query, "ritmo"), 0));
          e.Espera = Math.Max(0, Num(Arg(query, "espera"), 0));
          Dmx.PonerEfecto(id, e);
        }
        return true;
      }
      return false;
    }

    /* Momentos: momentos.txt tiene bloques "#nombre" seguidos de acciones ("/api/set?...", "/api/efecto?...", "espera:2").
       Un momento nuevo cancela lo que quedaba pendiente del anterior (por ejemplo, la vuelta a la base despues de 2 s). */
    static Dictionary<string, List<string>> momentos = new Dictionary<string, List<string>>();
    static readonly object ML = new object();
    static int genMomento = 0;
    public static string MomentoActual = "";
    public static bool SinJuego() { return !juegoManda && MomentoActual == ""; }
    // Modo para los candados del frente: solo con una escena del DJ puesta, sin Apagar y fuera de los juegos
    public static string ModoCandado() { lock (DJL) { if (juegoManda || MomentoActual != "" || djEscena < 0 || djUltApagar) return ""; return djGrupo == "Previa" || djGrupo == "Show" ? djGrupo : ""; } }
    public static HashSet<int> TomadasAhora() { return Tomadas(); }
    // KRB SHOW: el click pone la escena de la cancion igual que un dedo en su tecla (pero no toca la intensidad: un Blackout manual se respeta)
    public static void PonerDesdeClick(int escena, string nombre, string lineas) {
      lock (DJL) { djEscena = escena; djCambio = DateTime.UtcNow; int ix = nombre.IndexOf(" \u00b7 "); djGrupo = ix > 0 ? nombre.Substring(0, ix) : nombre;
        djAuto = false; djUltEscena = djEscena; djUltGrupo = djGrupo; djUltAuto = false; ClickEscena = escena; ClickN++; }
      Click.BaseActiva = false;
      Accion("/api/escena", "a=" + Uri.EscapeDataString(lineas ?? ""));
    }
    // Luz base (Cote, 7 dic: «Cuando no haya cancion tiene que haber un programa con luz tipo previa como base, luces suaves de fondo y
    // blanco de frente»): la pone el click al abrir el programa, al terminar cada pista y al volver de la pausa. No es una cancion del
    // programa (escena -1, grupo Base): no tiene el candado de la Previa, asi que el Estrobo a mano funciona. Despues de Apagar no se pone.
    public static bool PonerBase(string nombre, string lineas) {
      lock (DJL) { if (djUltApagar) return false; djEscena = -1; djCambio = DateTime.UtcNow; int ix = nombre.IndexOf(" \u00b7 "); djGrupo = ix > 0 ? nombre.Substring(0, ix) : nombre;
        djAuto = false; djUltEscena = -1; djUltGrupo = djGrupo; djUltAuto = false; }
      Accion("/api/escena", "a=" + Uri.EscapeDataString(lineas ?? ""));
      return true;
    }
    public static int ClickEscena = -1, ClickN = 0;
    public static bool GrupoVerde() { return !juegoManda && MomentoActual == "" && djGrupo == "Verde"; }
    public static bool EnPrevia() { return !juegoManda && MomentoActual == "" && djGrupo == "Previa"; }
    public static int MomentoN = 0;
    static string MomentoEstable = "";
    public static void CargarMomentos() {
      try { string p = Path.Combine(Root, "momentos.txt"); if (File.Exists(p)) ParseMomentos(File.ReadAllText(p)); } catch {}
    }
    static void ParseMomentos(string txt) {
      Dictionary<string, List<string>> d = new Dictionary<string, List<string>>();
      List<string> cur = null;
      foreach (string linea in txt.Split('\n')) {
        string l = linea.Trim(); if (l.Length == 0) continue;
        if (l.StartsWith("#")) { cur = new List<string>(); d[l.Substring(1).Trim()] = cur; }
        else if (cur != null) cur.Add(l);
      }
      lock (ML) { momentos = d; }
    }
    static int ContarMomentos() { lock (ML) { return momentos.Count; } }
    public static bool MomentoProgramado(string n) { return EjecutarMomento(n); }
    static Dictionary<string, DateTime> avisosVistos = new Dictionary<string, DateTime>();
    static bool EjecutarMomento(string nombre) {
      List<string> acc;
      lock (ML) { if (!momentos.TryGetValue(nombre, out acc)) return false; }
      if (acc.Count == 0) return true;                                     // momento sin acciones (p. ej. bingo_numero): no cambia nada
      // Regla 2 de Cote (4 dic): «siempre tiene la preferencia el juego». El momento gana sobre lo que este puesto; lo ultimo que
      // apreto el DJ queda guardado (djUlt*) y vuelve solo cuando termina el juego (premio_entrega + VueltaDjSeg sin otro momento).
      bool esJuego = nombre != "standby_inicio";                           // el Standby de las 19:00 no es un juego
      int genV = 0;
      lock (DJL) { if (esJuego) { if (!juegoManda) Bitacora.Anotar("Juego: el juego toma las luces (lo ultimo del DJ queda guardado para despues)"); juegoManda = true; genV = ++genVuelta; } }
      if (esJuego) SoltarPorJuego();                                      // solo los juegos le quitan las cabezas al operador
      HashSet<int> tomM = esJuego ? new HashSet<int>() : Tomadas();
      if (esJuego && Array.IndexOf(FIN_JUEGO, nombre) >= 0) {
        Thread tv = new Thread(() => { Thread.Sleep(VueltaDjSeg * 1000); VolverDj(genV); }); tv.IsBackground = true; tv.Start();
      }
      // Mandan los juegos (Cote, 26 nov): si el DJ apago, cambio o bajo las luces, el momento nuevo del juego deja atras lo del DJ:
      // se apaga su Automatico (si no, a los 3 minutos volveria su escena), su escena queda sin marcar y la intensidad general vuelve al 100 %
      lock (DJL) { if (djAuto || djMusica) Bitacora.Anotar("DJ: Automatico / Auto musica apagado (llego un momento de los juegos)"); djAuto = false; djMusica = false; djEscena = -1; djGrupo = ""; }
      if (Dmx.Master < 0.999) { Dmx.Master = 1f; GuardarMaster(); Bitacora.Anotar("Intensidad general de vuelta al 100 % (momento de los juegos)"); }
      // "@previo" = volver al ultimo momento estable (p. ej. despues del verde de una correcta, al rojo del reloj).
      // Los momentos que terminan en "@previo" son de paso y no cuentan como estables.
      bool dePaso = acc.Contains("@previo") || acc.Contains("paso");      // "paso": destellos que despues vuelven a donde estaba
      int gen = Interlocked.Increment(ref genMomento);
      MomentoActual = nombre; MomentoN++; UltimaActividad = DateTime.UtcNow;
      Bitacora.Anotar("Momento de los juegos: " + nombre + " (" + DateTime.Now.ToString("HH:mm:ss.fff") + ")");
      if (!dePaso) MomentoEstable = nombre;
      Thread t = new Thread(() => {
        foreach (string l in acc) {
          if (gen != genMomento) return;                                   // llego otro momento: se cancela este
          if (l == "paso") continue;
          if (l.StartsWith("espera:")) { Thread.Sleep((int)(Num(l.Substring(7), 0) * 1000)); continue; }
          if (l == "@previo") { if (gen == genMomento && MomentoEstable != "") EjecutarMomento(MomentoEstable); return; }
          if (l.StartsWith("@")) { if (gen == genMomento) EjecutarMomento(l.Substring(1).Trim()); return; }   // pasar a otro momento
          string lx = tomM.Count > 0 ? SinCanales(l, tomM) : l;
          int q = lx.IndexOf('?');
          try { Accion(q >= 0 ? lx.Substring(0, q) : lx, q >= 0 ? lx.Substring(q + 1) : ""); } catch {}
        }
      });
      t.IsBackground = true; t.Start();
      return true;
    }

    // ---- Lo ultimo que se apreto (Cote, 4 dic: reglas 1 y 2) ----
    static string djUltLineas = null, djUltGrupo = ""; static bool djUltApagar = false, djUltAuto = false, djUltMusica = false;
    static int djUltEscena = -1; static DateTime djUltLuzT = DateTime.MinValue;
    static bool juegoManda = false; static int genVuelta = 0;
    public static int VueltaDjSeg = 60;                                    // cuanto se queda la luz del premio antes de volver a lo del DJ
    static readonly string[] FIN_JUEGO = { "premio_entrega" };          // la Sala lo manda 9 s despues de cada ganador
    static void RecordarDj(string lineas, bool apagar) {
      lock (DJL) {
        djUltLineas = apagar ? null : lineas; djUltApagar = apagar; djUltLuzT = DateTime.UtcNow;
        if (juegoManda) { juegoManda = false; Bitacora.Anotar("DJ: se apreto un boton de las luces en medio del juego: desde ahora manda ese boton"); }
      }
      Interlocked.Increment(ref genMomento); MomentoActual = "";           // corta los momentos encadenados y la vuelta pendiente
      GuardarUltimo();
    }
    // juego_fin / sala_cerrada: vuelve YA a lo ultimo que se apreto (si el juego tenia las luces)
    // El Standby de las 19:00 no pisa un juego en curso (los jueves parten 18:30) ni lo que el DJ apreto en las ultimas 4 horas (regla 1)
    public static string StandbyNoVa() {
      lock (DJL) {
        if (juegoManda && (DateTime.UtcNow - UltimaActividad).TotalMinutes < 30) return "hay un juego en curso";
        if (djUltLuzT != DateTime.MinValue && (DateTime.UtcNow - djUltLuzT).TotalHours < 4) return "el DJ ya eligio las luces";
      }
      return "";
    }
    static void FinDelJuego(string que) {
      int genV; lock (DJL) { genV = genVuelta; if (!juegoManda) { Bitacora.Anotar("Fin del juego (" + que + "): las luces ya son las del ultimo boton"); return; } }
      Bitacora.Anotar("Fin del juego: " + que); VolverDj(genV);
    }
    // Lo ultimo que se apreto queda en un archivo: si el programa se reinicia, se repone (Code 0, 4 dic)
    static void GuardarUltimo() {
      try { string l, g; bool ap, au; int e; DateTime t;
        lock (DJL) { l = djUltLineas ?? ""; ap = djUltApagar; e = djUltEscena; g = djUltGrupo ?? ""; au = djUltAuto; t = djUltLuzT; }
        if (t == DateTime.MinValue && e < 0) return;
        File.WriteAllText(Path.Combine(Root, "ultimo-boton.txt"), Bitacora.Noche(DateTime.Now) + "\n" + (ap ? "1" : "0") + "\n" + e + "\n" + g + "\n" + (au ? "1" : "0") + "\n" + l.Replace("\r", "")); } catch {}
    }
    public static void ReponerUltimo() {
      ReponerTomadas();
      try { string f = Path.Combine(Root, "ultimo-boton.txt"); if (!File.Exists(f)) return;
        string[] p = File.ReadAllText(f).Split(new char[] { '\n' }, 6);
        if (p.Length < 6 || p[0] != Bitacora.Noche(DateTime.Now)) return;          // solo si es de esta misma noche
        bool ap = p[1] == "1"; int e; int.TryParse(p[2], out e);
        lock (DJL) { djUltApagar = ap; djUltLineas = ap || p[5].Trim() == "" ? null : p[5]; djUltEscena = e; djUltGrupo = p[3]; djUltAuto = p[4] == "1";
          djEscena = e; djGrupo = p[3]; djAuto = djUltAuto; djUltLuzT = DateTime.UtcNow; djCambio = DateTime.UtcNow; }
        if (ap) { Bitacora.Anotar("Al abrir el programa: lo ultimo que se apreto fue Apagar (queda apagado)"); return; }
        if (djUltLineas == null) return;
        HashSet<int> tomR = Tomadas();
        lock (EL) { foreach (string linea in djUltLineas.Split('\n')) { string l = linea.Trim(); if (l.Length == 0 || l.StartsWith("/api/escena")) continue; if (tomR.Count > 0) l = SinCanales(l, tomR);
          int q = l.IndexOf('?'); try { Accion(q >= 0 ? l.Substring(0, q) : l, q >= 0 ? l.Substring(q + 1) : ""); } catch {} } }
        Bitacora.Anotar("Al abrir el programa: vuelve lo ultimo que se apreto (escena " + e + (p[3] != "" ? ", " + p[3] : "") + (djUltAuto ? ", con Automatico" : "") + ")");
      } catch {}
    }
    static readonly bool ApagarSueltaCabezas = true;                                   // P11 a Cote: cambiar a false si Apagar no debe soltarlas
    static HashSet<int> tomadas = new HashSet<int>(); static string cabEscenario = "", tomadasQuien = "";
    static HashSet<int> Tomadas() { lock (DJL) { return new HashSet<int>(tomadas); } }
    static void SoltarPorJuego() { bool habia; lock (DJL) { habia = tomadas.Count > 0; tomadas = new HashSet<int>(); } if (habia) { Bitacora.Anotar("El juego toma las cabezas (el operador las tenia tomadas)"); GuardarTomadas(); } }
    // Saca de una linea (/api/set?d=... o /api/efecto?...pasos=...) los canales indicados
    static string SinCanales(string l, HashSet<int> chs) {
      int q = l.IndexOf('?'); if (q < 0 || chs.Count == 0) return l;
      string ruta = l.Substring(0, q); if (ruta != "/api/set" && ruta != "/api/efecto") return l;
      string[] partes = l.Substring(q + 1).Split('&');
      for (int i = 0; i < partes.Length; i++) {
        int e = partes[i].IndexOf('='); if (e < 0) continue; string k = partes[i].Substring(0, e);
        if (k != "d" && k != "pasos") continue;
        string v = Uri.UnescapeDataString(partes[i].Substring(e + 1).Replace('+', ' '));
        List<string> pasos = new List<string>();
        foreach (string paso in v.Split('|')) { List<string> kv = new List<string>();
          foreach (string par in paso.Split(',')) { int c; int dp = par.IndexOf(':'); if (dp > 0 && int.TryParse(par.Substring(0, dp), out c) && chs.Contains(c)) continue; if (par.Length > 0) kv.Add(par); }
          pasos.Add(string.Join(",", kv.ToArray())); }
        partes[i] = k + "=" + Uri.EscapeDataString(string.Join("|", pasos.ToArray()));
      }
      return ruta + "?" + string.Join("&", partes);
    }
    static void GuardarTomadas() {
      try { HashSet<int> t = Tomadas(); int[] o = Dmx.Objetivo(); List<string> kv = new List<string>();
        foreach (int c in t) if (c >= 1 && c <= o.Length) kv.Add(c + ":" + o[c - 1]);
        string qn; lock (DJL) { qn = tomadasQuien; }
        File.WriteAllText(Path.Combine(Root, "cabezas-tomadas.txt"), Bitacora.Noche(DateTime.Now) + "\n" + string.Join(",", kv.ToArray()) + "\n" + qn); } catch {}
    }
    static void ReponerTomadas() {
      try { string f = Path.Combine(Root, "cabezas-tomadas.txt"); if (File.Exists(f)) { string[] p = File.ReadAllText(f).Split('\n');
          if (p.Length > 1 && p[0] == Bitacora.Noche(DateTime.Now) && p[1].Trim() != "") { HashSet<int> t = new HashSet<int>();
            foreach (string par in p[1].Split(',')) { int c; if (int.TryParse(par.Split(':')[0], out c)) t.Add(c); }
            lock (DJL) { tomadas = t; tomadasQuien = p.Length > 2 ? p[2].Trim() : ""; } lock (EL) { try { Accion("/api/set", "d=" + p[1].Trim() + "&f=0&quien=dell"); } catch {} }
            Bitacora.Anotar("Al abrir el programa: las cabezas siguen tomadas por el operador"); } }
        string g = Path.Combine(Root, "cabezas-escenario.txt"); if (File.Exists(g)) lock (DJL) { cabEscenario = File.ReadAllText(g).Trim(); }
      } catch {}
    }
    // Silencio entre canciones (regla 9): solo con la estacion viva, una escena del DJ con artista (Previa, Show, Animado) y sin juego
    static DateTime tomGuardadas = DateTime.MinValue;
    public static void RevisarSilencio() {
      // de paso (cada segundo): la posicion de las cabezas tomadas queda guardada cada 10 s, por si el programa se reinicia
      if ((DateTime.UtcNow - tomGuardadas).TotalSeconds > 10) { tomGuardadas = DateTime.UtcNow; bool hay; lock (DJL) { hay = tomadas.Count > 0; } if (hay) GuardarTomadas(); }
      bool sil; lock (DJL) {
        sil = djClase == "silencio" && (DateTime.UtcNow - djClaseT).TotalSeconds < 12 && (DateTime.UtcNow - djEstacion).TotalSeconds < 10 &&
          !juegoManda && MomentoActual == "" && djEscena >= 0 && (djGrupo == "Previa" || djGrupo == "Show" || djGrupo == "Animado"); }
      if (sil != Dmx.Silencio) { Dmx.Silencio = sil; Bitacora.Anotar(sil ? "Silencio entre canciones: el frente baja un poco y atras sube" : "Vuelve la musica: luces como estaban"); }
    }
    public static void CargarSilencioCanales() {
      try { string f = Path.Combine(Root, "silencio-canales.txt"); if (!File.Exists(f)) return; string[] p = File.ReadAllText(f).Trim().Split('|');
        Dmx.FrenteCh = Enteros(p[0]); if (p.Length > 1) Dmx.AtrasCh = Enteros(p[1]); } catch {}
    }
    static void VolverDj(int genV) {
      string lineas; bool apagar;
      lock (DJL) {
        if (genV != genVuelta || !juegoManda) return;                      // llego otro momento o el DJ ya apreto algo
        juegoManda = false;
        if ((DateTime.UtcNow - djUltLuzT).TotalHours > 10 || (djUltLineas == null && !djUltApagar)) { Bitacora.Anotar("Juego terminado: el DJ no ha apretado nada esta noche, las luces quedan como en el juego"); return; }
        lineas = djUltLineas; apagar = djUltApagar;
        djEscena = djUltEscena; djGrupo = djUltGrupo; djAuto = djUltAuto; djMusica = djUltMusica; djCambio = DateTime.UtcNow;
      }
      Interlocked.Increment(ref genMomento);                                // corta lo que quede corriendo del momento
      MomentoActual = "";
      if (apagar) { Dmx.QuitarEfectos(); Dmx.Todo(0, 1); Bitacora.Anotar("Juego terminado: vuelve lo ultimo que se apreto (luces apagadas)"); return; }
      // Al volver, las cabezas quedan EN EL ESCENARIO (Cote, 01:27: «termina el juego… quedan en el escenario nomas»): de la escena
      // del DJ no se repite la posicion de las cabezas; van a la posicion del escenario que registro el panel.
      string ce; lock (DJL) { ce = cabEscenario; }
      HashSet<int> posCab = new HashSet<int>(); foreach (string par in ce.Split(',')) { int c; if (int.TryParse(par.Split(':')[0], out c)) posCab.Add(c); }
      lock (EL) {
        Dmx.QuitarEfectos();                                                // fuera los movimientos del momento (mover:...) antes de la escena
        foreach (string linea in lineas.Split('\n')) {
          string l = linea.Trim(); if (l.Length == 0 || l.StartsWith("/api/escena")) continue;
          if (posCab.Count > 0) l = SinCanales(l, posCab);
          int q = l.IndexOf('?'); try { Accion(q >= 0 ? l.Substring(0, q) : l, q >= 0 ? l.Substring(q + 1) : ""); } catch {}
        }
        if (ce != "") try { Accion("/api/set", "d=" + ce + "&f=1&quien=dell"); } catch {}
      }
      Bitacora.Anotar("Juego terminado: vuelve lo ultimo que se apreto (escena " + djEscena + (djGrupo != "" ? ", " + djGrupo : "") + (djAuto ? ", con Automatico" : "") + ")");
    }

    static int[] Enteros(string t) {
      List<int> r = new List<int>();
      foreach (string x in (t ?? "").Split(',')) { int v; if (int.TryParse(x, out v)) r.Add(v); }
      return r.ToArray();
    }
    static double[] Reales(string t, int n, double def) {
      double[] r = new double[n];
      string[] xs = (t ?? "").Split(',');
      for (int i = 0; i < n; i++) r[i] = i < xs.Length ? Num(xs[i], def) : def;
      return r;
    }

    static readonly object DL = new object();
    // ---- Panel del DJ (Cote, 25 nov): escena, automatico e intensidad compartidos; la estacion de ritmo avisa que esta viva ----
    static readonly object DJL = new object();
    static int djEscena = -1, djInt = 100; static bool djAuto = false, djMusica = false;
    static string djClase = "", djClaseUsada = "", djGrupo = ""; static DateTime djClaseT = DateTime.MinValue;
    static DateTime djCambio = DateTime.MinValue, djEstacion = DateTime.MinValue;
    static Random djAzar = new Random();
    // Rosko del 3 dic (Cote: «no se respeto la luz base entre preguntas, era un desmadre»): un panel viejo abierto ponia el
    // «Show del dia» cada minuto encima del juego. El Show del dia ya no existe (regla 1): si un panel viejo lo manda, se
    // ignora, y tambien la escena que ese panel manda justo despues (llega en los 3 s siguientes).
    static DateTime showDiaT = DateTime.MinValue;
    public static bool EsShowDia() { lock (DJL) { return (DateTime.UtcNow - showDiaT).TotalSeconds < 3; } }
    static void Dj(NetworkStream s, string query) {
      bool aplicar = false;
      if ((Arg(query, "nombre") ?? "").StartsWith("Show del d")) {
        lock (DJL) { showDiaT = DateTime.UtcNow; }
        Bitacora.Anotar("DJ: un panel viejo pidio el Show del dia (ya no existe): se ignora");
        query = "";
      }
      lock (DJL) {
        string v;
        if ((v = Arg(query, "escena")) != null) { int.TryParse(v, out djEscena); djCambio = DateTime.UtcNow;
          string nom = Arg(query, "nombre") ?? v; Bitacora.Anotar("DJ: escena " + nom);
          // grupo que eligio el DJ («Previa · Piano bar» -> «Previa»): el Automatico no puede salir de el (Cote, 28 nov)
          if (Arg(query, "nombre") != null) { int ix = nom.IndexOf(" \u00b7 "); djGrupo = ix > 0 ? nom.Substring(0, ix) : nom; }
          if (djEscena < 0) djGrupo = "";
          // Cote, 26 nov: la intensidad general baja se mantiene en Standby; al pasar a Previa, Show, Fiesta o Locura vuelve al 100 %
          if (Arg(query, "nombre") != null && !nom.StartsWith("Standby") && Dmx.Master < 0.999) {
            Dmx.Master = 1f; GuardarMaster(); Bitacora.Anotar("Intensidad general de vuelta al 100 % (" + nom + ")"); } }
        // Code 0 (4 dic): tocar una escena = ultimo boton: la escena queda fija y el Automatico se apaga (solo su boton lo prende)
        if (Arg(query, "escena") != null && Arg(query, "auto") == null && djAuto) { djAuto = false; Bitacora.Anotar("DJ: Automatico apagado (se toco una escena)"); }
        if ((v = Arg(query, "auto")) != null) { bool a = v == "1"; if (a != djAuto) Bitacora.Anotar("DJ: Automatico " + (a ? "encendido" : "apagado")); djAuto = a; if (djAuto) djCambio = DateTime.MinValue; }
        // «Auto musica» ya no existe: un aparato viejo que mande musica=1 ya NO prende el Automatico (Cote: la musica no manda nada)
        if (Arg(query, "musica") == "1") Bitacora.Anotar("DJ: un aparato pidio Auto musica (ya no existe; no se cambia nada)");
        djMusica = false;
        if ((v = Arg(query, "int")) != null) { int ni; int.TryParse(v, out ni);
          // un paso del Auto (porAuto=1) no cambia nada si el Auto esta apagado en el Dell, ni puede apagarlo (Code 2, 4 dic)
          if (Arg(query, "porAuto") == "1" && (djInt < 300 || ni < 300)) Bitacora.Anotar("Paso del Auto ignorado: el Auto esta apagado (nivel " + djInt + ")");
          else djInt = ni; }
        if (Arg(query, "estacion") == "1") djEstacion = DateTime.UtcNow;
        // Automatico: el primer aparato que pregunta cuando ya pasaron 3 minutos recibe la escena nueva y la aplica
        string lista = Arg(query, "turno");
        // Auto musica: cambia cuando la musica pasa a otra fuerza (con 40 s minimo entre cambios) o cada 3 minutos
        string clase = Arg(query, "clase");
        bool cambioClase = clase != null && clase != "" && clase != djClaseUsada && (DateTime.UtcNow - djCambio).TotalSeconds >= 40;
        // solo dentro del grupo que eligio el DJ: si el aparato no dice el grupo (version vieja) o dice otro, no se cambia nada
        string grupoPedido = Arg(query, "grupo");
        bool mismoGrupo = grupoPedido != null && djGrupo != "" && grupoPedido == djGrupo;
        if (lista != null && djAuto && mismoGrupo && !juegoManda && ((DateTime.UtcNow - djCambio).TotalSeconds >= 180 || cambioClase)) {
          if (clase != null && clase != "" && clase != djClaseUsada) { Bitacora.Anotar("DJ: la musica esta " + clase + " (" + djGrupo + ")"); djClaseUsada = clase; }
          List<int> op = new List<int>();
          foreach (string x in lista.Split(',')) { int k; if (int.TryParse(x, out k) && k != djEscena) op.Add(k); }
          if (op.Count > 0) { djEscena = op[djAzar.Next(op.Count)]; djCambio = DateTime.UtcNow; aplicar = true; Bitacora.Anotar("DJ: el Automatico cambio a la escena " + djEscena + " (" + djGrupo + ")"); }
        }
        // Regla 1 de Cote (4 dic): «siempre manda el ultimo que aprieta el boton». Se recuerda lo ultimo que se apreto (escena,
        // Automatico) para devolverlo cuando termine el juego; si el DJ aprieta algo en medio de un juego, desde ahi manda el.
        if (aplicar || Arg(query, "escena") != null || Arg(query, "auto") != null || Arg(query, "musica") != null) {
          djUltEscena = djEscena; djUltGrupo = djGrupo; djUltAuto = djAuto; djUltMusica = djMusica;
          if (!aplicar && juegoManda) { juegoManda = false; Bitacora.Anotar("DJ: se apreto un boton de las luces en medio del juego: desde ahora manda ese boton"); }
          if (!aplicar) { Interlocked.Increment(ref genMomento); MomentoActual = ""; }   // una sola marca del ultimo toque: corta lo encadenado del juego
          GuardarUltimo();
        }
      }
      string cl; lock (DJL) { cl = (DateTime.UtcNow - djClaseT).TotalSeconds < 30 ? djClase : ""; }
      string j = "{\"escena\":" + djEscena + ",\"auto\":" + (djAuto ? "true" : "false") + ",\"musica\":" + (djMusica ? "true" : "false") + ",\"clase\":\"" + cl + "\",\"int\":" + djInt +
        ",\"aplicar\":" + (aplicar ? "true" : "false") + ",\"estacion\":" + ((DateTime.UtcNow - djEstacion).TotalSeconds < 10 ? "true" : "false") +
        ",\"ritmo\":" + (Dmx.ConRitmo ? "true" : "false") + ",\"bpm\":" + Math.Round(Dmx.Bpm).ToString(System.Globalization.CultureInfo.InvariantCulture) +
        ",\"pulsos\":" + Dmx.Pulsos + ",\"juego\":" + (juegoManda ? "true" : "false") + "}";
      Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes(j));
    }
    // Cuantas marcas de calibracion hay en un datos.json (las marcas se llaman abajo, ei, ed, fi y fd)
    static int Marcas(string t) {
      if (string.IsNullOrEmpty(t)) return 0;
      return System.Text.RegularExpressions.Regex.Matches(t, "\"(abajo|ei|ed|fi|fd)\"\\s*:").Count;
    }

    // La intensidad general queda guardada (si el Dell se reinicia o se actualiza, sigue igual)
    static void GuardarMaster() {
      try { File.WriteAllText(Path.Combine(Root, "intensidad.txt"), Math.Round(Dmx.Master * 100) + "|" + string.Join(",", Array.ConvertAll(Dmx.MasterCh, x => x.ToString()))); } catch {}
    }
    // Al terminar la noche (6 de la manana) vuelve al 100 % (Cote, 26 nov). Lo revisa el Dell cada segundo.
    static string nocheMaster = "";
    public static void RevisarNocheMaster() {
      string n = Bitacora.Noche(DateTime.Now);
      if (nocheMaster != "" && n != nocheMaster && Dmx.Master < 0.999) { Dmx.Master = 1f; GuardarMaster(); Bitacora.Anotar("Intensidad general de vuelta al 100 % (termino la noche)"); }
      nocheMaster = n;
    }
    public static void CargarMaster() {
      try { string f = Path.Combine(Root, "intensidad.txt"); if (!File.Exists(f)) return;
        string[] p = File.ReadAllText(f).Trim().Split('|'); double v = Num(p[0], 100);
        if (Bitacora.Noche(File.GetLastWriteTime(f)) != Bitacora.Noche(DateTime.Now)) v = 100;   // quedo de una noche anterior
        if (p.Length > 1 && p[1] != "") { List<int> l = new List<int>(); foreach (string x in p[1].Split(',')) { int c; if (int.TryParse(x, out c)) l.Add(c); } Dmx.MasterCh = l.ToArray(); }
        Dmx.Master = (float)Math.Max(0, Math.Min(1, v / 100)); } catch {}
    }
    static string Esc(string t) { return (t ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", " ").Replace("\n", " "); }

    [ThreadStatic] static string Rechazo;                                 // la orden que se acaba de ignorar (va en la respuesta)
    static void Estado(NetworkStream s) {
      StringBuilder b = new StringBuilder();
      if (Rechazo != null) { b.Append("{\"rechazo\":\"").Append(Rechazo).Append("\","); Rechazo = null; } else b.Append("{");
      b.Append("\"tipo\":\"").Append(Esc(Dmx.Tipo)).Append("\"");
      b.Append(",\"puerto\":\"").Append(Esc(Dmx.PuertoUsado)).Append("\"");
      b.Append(",\"conectado\":").Append(Dmx.Conectado ? "true" : "false");
      b.Append(",\"error\":\"").Append(Esc(Dmx.Error)).Append("\"");
      b.Append(",\"carpeta\":\"").Append(Esc(Root)).Append("\"");
      b.Append(",\"version\":\"").Append(Esc(Version)).Append("\"");
      b.Append(",\"aviso\":\"").Append(Esc(Aviso.Tema)).Append("\"");
      b.Append(",\"master\":").Append(Math.Round(Dmx.Master * 100));
      b.Append(",\"lampara\":").Append(Dmx.LamparaApagada ? "false" : "true").Append(",\"lamparas\":").Append(Dmx.LampC.Length).Append(",\"prueba\":").Append(Dmx.Prueba ? "true" : "false");
      b.Append(",\"djEscena\":").Append(djEscena).Append(",\"clickN\":").Append(ClickN);
      b.Append(",\"ritmo\":").Append(Dmx.ConRitmo ? "true" : "false").Append(",\"bpm\":").Append(Math.Round(Dmx.Bpm).ToString(System.Globalization.CultureInfo.InvariantCulture));
      b.Append(",\"tramas\":").Append(Dmx.Tramas).Append(",\"errores\":").Append(Dmx.Errores);
      b.Append(",\"momento\":\"").Append(Esc(MomentoActual)).Append("\",\"momentoN\":").Append(MomentoN);
      b.Append(",\"tomadas\":").Append(Tomadas().Count).Append(",\"silencio\":").Append(Dmx.Silencio ? "true" : "false");
      b.Append(",\"efectos\":[");
      string[] ef = Dmx.Efectos();
      for (int i = 0; i < ef.Length; i++) { if (i > 0) b.Append(','); b.Append('"').Append(Esc(ef[i])).Append('"'); }
      b.Append("],\"canales\":[");
      int[] v = Dmx.Objetivo();
      for (int i = 0; i < v.Length; i++) { if (i > 0) b.Append(','); b.Append(v[i]); }
      b.Append("],\"salida\":[");
      int[] o = Dmx.Salida();
      for (int i = 0; i < o.Length; i++) { if (i > 0) b.Append(','); b.Append(o[i]); }
      b.Append("]}");
      Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes(b.ToString()));
    }

    static void Archivo(NetworkStream s, string path, string tipo) {
      if (!File.Exists(path)) { Enviar(s, "404 Not Found", "text/plain", Encoding.UTF8.GetBytes("Falta " + Path.GetFileName(path))); return; }
      Enviar(s, "200 OK", tipo, File.ReadAllBytes(path));
    }

    static void Login(NetworkStream s, string cuerpo, string query) {
      // El navegador envia la clave en el cuerpo (POST), nunca en la direccion.
      // Con ?ir=/... (la estacion de ritmo entra sola al prender): la clave viene como formulario y se vuelve a esa pagina.
      string ir = Arg(query, "ir"); if (ir != null && (!ir.StartsWith("/") || ir.StartsWith("//"))) ir = null;
      string clave = cuerpo.Trim();
      if (ir != null) { string f = Arg(cuerpo, "clave"); if (f != null) clave = f; }
      if (Clave == "") { if (ir != null) Redirigir(s, ir, null); else Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true}")); return; }
      if (fallosLogin >= 5) Thread.Sleep(5000);           // freno contra adivinar la clave
      if (IgualSeguro(clave, Clave)) {
        string tk = NuevoToken();
        lock (SL) { sesiones.Add(tk); GuardarSesiones(); }
        fallosLogin = 0;
        if (ir != null) { Redirigir(s, ir, CookieSesion(tk)); return; }
        // tk tambien en la respuesta: el panel dentro de otra pagina lo guarda y lo manda en X-KRB (ahi no hay cookie)
        Enviar(s, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"ok\":true,\"tk\":\"" + tk + "\"}"),
               CookieSesion(tk));
      } else {
        fallosLogin++;
        Bitacora.Anotar("Clave incorrecta (intento " + fallosLogin + ")");
        Thread.Sleep(1500);
        if (ir != null) { Redirigir(s, ir, null); return; }
        Enviar(s, "401 Unauthorized", "application/json", Encoding.UTF8.GetBytes("{\"login\":true,\"error\":\"Clave incorrecta\"}"));
      }
    }
    static void Redirigir(NetworkStream s, string a, string setCookie) {
      string cab = "HTTP/1.1 303 See Other\r\nLocation: " + a.Replace("\r", "").Replace("\n", "") + "\r\nContent-Length: 0\r\nCache-Control: no-store\r\n" +
                   (setCookie != null ? "Set-Cookie: " + setCookie + "\r\n" : "") + "Connection: close\r\n\r\n";
      byte[] c = Encoding.ASCII.GetBytes(cab); s.Write(c, 0, c.Length);
    }

    static void Enviar(NetworkStream s, string estado, string tipo, byte[] cuerpo) { Enviar(s, estado, tipo, cuerpo, null); }
    [ThreadStatic] static string renovar;
    // 400 dias es lo maximo que guardan los navegadores; como se renueva en cada visita, no vence nunca
    static string CookieSesion(string tk) { return "krb=" + tk + "; Max-Age=34560000; Path=/; HttpOnly; SameSite=Lax"; }
    static void Enviar(NetworkStream s, string estado, string tipo, byte[] cuerpo, string setCookie) {
      if (setCookie == null) setCookie = renovar;
      string cab = "HTTP/1.1 " + estado + "\r\nContent-Type: " + tipo + "\r\nContent-Length: " + cuerpo.Length +
                   "\r\nCache-Control: no-store\r\n" + (setCookie != null ? "Set-Cookie: " + setCookie + "\r\n" : "") +
                   "X-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
      byte[] c = Encoding.ASCII.GetBytes(cab);
      s.Write(c, 0, c.Length);
      s.Write(cuerpo, 0, cuerpo.Length);
    }
  }
}
'@

Add-Type -TypeDefinition $cs -ReferencedAssemblies System -IgnoreWarnings

$puertoWeb = 8080
if ($cfg.servidor -and $cfg.servidor.puerto) { $puertoWeb = [int]$cfg.servidor.puerto }

# Suspension selectiva de USB (Code 0, 5 dic, regla 4 de Cote: nada puede depender de ir al local). Windows apaga los USB
# que cree inactivos y eso da el "WinUSB error 31" intermitente del uDMX. Se apaga en el plan de energia (enchufado y bateria)
# y, si se puede (requiere administrador), tambien "permitir que el equipo apague este dispositivo" del uDMX.
function Apagar-SuspensionUsb {
  $sub = "2a737441-1930-4402-8d77-b2bebba308a3"; $set = "48e6b7a6-50f5-4782-a5d4-53bb8f07e226"; $res = @()
  try {
    & powercfg /SETACVALUEINDEX SCHEME_CURRENT $sub $set 0 2>&1 | Out-Null; $ac = $LASTEXITCODE
    & powercfg /SETDCVALUEINDEX SCHEME_CURRENT $sub $set 0 2>&1 | Out-Null; $dc = $LASTEXITCODE
    & powercfg /SETACTIVE SCHEME_CURRENT 2>&1 | Out-Null; $ak = $LASTEXITCODE
    $q = (& powercfg /QUERY SCHEME_CURRENT $sub $set 2>&1) -join "`n"
    $vals = @([regex]::Matches($q, ":\s*0x([0-9a-fA-F]{8})") | ForEach-Object { $_.Groups[1].Value })
    if ($vals.Count -ge 2 -and @($vals | Where-Object { $_ -ne "00000000" }).Count -eq 0) { $res += "plan de energia: apagada (enchufado y bateria)" }
    else { $res += "plan de energia: NO quedo aplicada (codigos " + $ac + "/" + $dc + "/" + $ak + ", valores " + ($vals -join ",") + ")" }
  } catch { $res += "plan de energia: no se pudo (" + $_.Exception.Message + ")" }
  try {
    $base = "HKLM:\SYSTEM\CurrentControlSet\Enum\USB\VID_16C0&PID_05DC"
    if (Test-Path $base) {
      $n = 0; $err = ""
      foreach ($inst in @(Get-ChildItem $base -ErrorAction Stop)) {
        $dp = Join-Path $inst.PSPath "Device Parameters"
        try {
          if (-not (Test-Path $dp)) { New-Item -Path $dp -Force -ErrorAction Stop | Out-Null }
          foreach ($v in @("SelectiveSuspendEnabled", "DeviceSelectiveSuspended", "EnhancedPowerManagementEnabled", "AllowIdleIrpInD3")) {
            New-ItemProperty -Path $dp -Name $v -Value 0 -PropertyType DWord -Force -ErrorAction Stop | Out-Null }
          $n++
        } catch { $err = $_.Exception.Message }
      }
      if ($n -gt 0) { $res += "dispositivo uDMX: apagado en " + $n + " entrada(s) (vale desde que se vuelva a enchufar o se reinicie Windows)" }
      else { $res += "dispositivo uDMX: no se pudo (requiere administrador: " + $err + ")" }
    } else { $res += "dispositivo uDMX: no aparece en el registro de Windows" }
  } catch { $res += "dispositivo uDMX: no se pudo (" + $_.Exception.Message + ")" }
  return ($res -join "; ")
}
[KRB.Bitacora]::Carpeta = $root
try { [KRB.Bitacora]::Anotar("Suspension de USB: " + (Apagar-SuspensionUsb)) } catch {}
[KRB.Dmx]::Start([string]$cfg.salida.tipo, [string]$cfg.salida.puerto)
try { if ([KRB.UDmx]::Suspension -ne "") { [KRB.Bitacora]::Anotar("Suspension de USB: conexion del uDMX: " + [KRB.UDmx]::Suspension) } } catch {}
[KRB.Web]::Root = $root
[KRB.Web]::Panel = (Join-Path $base "panel")
[KRB.Web]::ConfigPath = $Config
# Candados (Code 0 / Cote, 5 dic): el Dell fuerza las reglas en su salida. Se le pasan los grupos de luces.json tal cual,
# una linea por grupo: id|tipo|direccion|canales (k=v,...)|fijos (c=v,...)|dimmer_pleno. La logica esta en Dmx.CargarCandados.
try {
  $lg = New-Object System.Collections.Generic.List[string]
  foreach ($g in $cfg.grupos) {
    $chs = @(); if ($g.canales) { foreach ($p in $g.canales.PSObject.Properties) { $chs += ($p.Name + "=" + $p.Value) } }
    $fjs = @(); if ($g.fijos) { foreach ($p in $g.fijos.PSObject.Properties) { $fjs += ($p.Name + "=" + $p.Value) } }
    # 7.o campo: modelo del equipo (off del estrobo, canales de salto, lampara, verde de la rueda); lo lee Dmx.CargarCandados
    $ex = @()
    if ($g.estrobo_valores -and ($g.estrobo_valores.off -ne $null)) { $ex += ("off=" + [string]$g.estrobo_valores.off) }
    $sl = @(); if ($g.canales) { foreach ($k in @("rueda", "gobo", "prisma", "prisma_giro")) { if ($g.canales.$k) { $sl += [string]$g.canales.$k } } }
    if ($sl.Count -gt 0) { $ex += ("salto=" + ($sl -join ",")) }
    if ($g.lampara -and $g.lampara.canal) { $ex += ("lamp=" + [string]$g.lampara.canal + ":" + [string]$g.lampara.on + ":" + [string]$g.lampara.off) }
    if ($g.rueda_verde -and $g.canales -and $g.canales.rueda) { $ex += ("verde=" + [string]$g.canales.rueda + ":" + [string]$g.rueda_verde.desde + ":" + [string]$g.rueda_verde.hasta + ":" + [string]$g.rueda_verde.cambio) }
    $lg.Add(([string]$g.id) + "|" + ([string]$g.tipo) + "|" + ([string]$g.direccion) + "|" + ($chs -join ",") + "|" + ($fjs -join ",") + "|" + ([string][bool]$g.dimmer_pleno) + "|" + ($ex -join ";"))
  }
  $seg = ""; if ($cfg.seguir -and $cfg.seguir.grupos) { $seg = (@($cfg.seguir.grupos) -join ",") }
  $bc = "255,140,60,255"; if ($cfg.colores -and $cfg.colores.blanco_calido) { $b = $cfg.colores.blanco_calido; $bc = ([string]$b.r) + "," + ([string]$b.g) + "," + ([string]$b.b) + "," + ([string]$b.w) }
  [KRB.Bitacora]::Carpeta = $root
  [KRB.Bitacora]::Anotar("Candados de las reglas: " + [KRB.Dmx]::CargarCandados(($lg -join "`n"), $seg, $bc))
} catch { try { [KRB.Bitacora]::Anotar("No se pudieron cargar los candados: " + $_.Exception.Message) } catch {} }
# Verde: con "reglas": {"sin_verde": false} en luces.json el verde queda permitido en las canciones marcadas verde:true (grupo Verde).
try { if ($cfg.reglas -and ($cfg.reglas.sin_verde -eq $false)) { [KRB.Dmx]::SinVerde = $false; [KRB.Bitacora]::Anotar("Verde permitido en las canciones marcadas verde:true") } } catch {}
# Canales de estrobo y masters plenos: salen de luces.json (el canal "strobe" de cada grupo y el dimmer de los grupos con dimmer_pleno).
$ec = @(); $pc = @()
foreach ($g in $cfg.grupos) {
  $d0 = [int]$g.direccion - 1
  if ($g.canales -and $g.canales.strobe) { $ec += ($d0 + [int]$g.canales.strobe) }
  if ($g.dimmer_pleno -and $g.canales -and $g.canales.dimmer) { $pc += ($d0 + [int]$g.canales.dimmer) }
}
[KRB.Dmx]::EstroboCh = [int[]]$ec
[KRB.Dmx]::PlenoCh = [int[]]$pc
[KRB.Bitacora]::Anotar("Estrobo de los focos (se apaga en la Previa): " + ($ec -join ",") + "; masters plenos: " + ($pc -join ","))
if ($cfg.acceso) {
  if ($cfg.acceso.clave) { [KRB.Web]::Clave = [string]$cfg.acceso.clave }
  [KRB.Web]::PedirEnWifiLocal = [bool]$cfg.acceso.pedir_en_wifi_local
}
if ($cfg.momentos -and $cfg.momentos.sala) { [KRB.Web]::Sala = [string]$cfg.momentos.sala
}
[KRB.Bitacora]::Carpeta = $root
# sin avisos al celular
[KRB.Aviso]::Tema = ""
$estadoCable = if ([KRB.Dmx]::Conectado) { "cable conectado (" + [KRB.Dmx]::PuertoUsado + ")" } elseif ([KRB.Dmx]::Tipo -eq "simulacion") { "modo simulacion" } else { "SIN CABLE: " + [KRB.Dmx]::Error }
[KRB.Bitacora]::Anotar("Se abrio Luces de Eventos: " + (Split-Path -Leaf $root) + " (" + $estadoCable + ")")
# Standby automatico de las 19:00 (jue a sab): solo si luces.json lo pide (Cote, 28 nov: desactivado hasta la proxima semana)
[KRB.Obs]::StandbyAuto = $false
# Show del dia: de donde se lee el GC SHOW de la sala light (la misma Sala de siempre)
[KRB.Web]::SalaUrl = ""          # nada hacia la Sala
[KRB.Web]::CargarSilencioCanales()
[KRB.Web]::ReponerUltimo()          # lo ultimo que se apreto esta noche, si el programa se reinicio
# sin OBS
[KRB.Web]::CargarMaster()
[KRB.Web]::CargarSesiones()
[KRB.Web]::CargarMomentos()
[KRB.Web]::Start($puertoWeb)
# el click. Entrada de audio y canal en luces.json (click). El programa de las pistas lo manda el panel y queda en programa.txt
try {
  if ($cfg.click) {
    if ($cfg.click.dispositivo -ne $null) { [KRB.Click]::Dispositivo = [int]$cfg.click.dispositivo }
    if ($cfg.click.canal) { [KRB.Click]::Canal = [string]$cfg.click.canal }
    if ($cfg.click.silencio_seg) { [KRB.Click]::SilencioSeg = [double]$cfg.click.silencio_seg }
    if ($cfg.click.umbral_min) { [KRB.Click]::UmbralMin = [double]$cfg.click.umbral_min }
  }
  $pProg = Join-Path $root "programa.txt"
  if (Test-Path $pProg) { [void][KRB.Click]::CargarPrograma([IO.File]::ReadAllText($pProg), $false) }
  [KRB.Bitacora]::Anotar("Entradas de audio: " + ([KRB.Click]::Dispositivos() -replace "`n", " | "))
  [KRB.Click]::Iniciar()
} catch { try { [KRB.Bitacora]::Anotar("Click: no se pudo iniciar (" + $_.Exception.Message + ")") } catch {} }

Write-Host ""
Write-Host "=============================================" -ForegroundColor Yellow
Write-Host "  LUCES DE EVENTOS KRB - luces encendidas" -ForegroundColor Yellow
Write-Host "=============================================" -ForegroundColor Yellow
if ([KRB.Dmx]::Conectado) {
  Write-Host ("  Cable DMX: " + [KRB.Dmx]::PuertoUsado + " (" + [KRB.Dmx]::Tipo + ")") -ForegroundColor Green
} elseif ([KRB.Dmx]::Tipo -eq "simulacion") {
  Write-Host "  Cable DMX: modo simulacion (no se envia nada)" -ForegroundColor Cyan
} else {
  Write-Host ("  Cable DMX: NO CONECTADO - " + [KRB.Dmx]::Error) -ForegroundColor Red
}
Write-Host ""
Write-Host "  En el celular o iPad (mismo WiFi), abrir el navegador y escribir:" -ForegroundColor White
try {
  Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
    Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
    ForEach-Object { Write-Host ("     http://" + $_.IPAddress + ":" + $puertoWeb) -ForegroundColor Green }
} catch {}
Write-Host ("  En este computador: http://localhost:" + $puertoWeb)
Write-Host ("  Evento: " + (Split-Path -Leaf $root)) -ForegroundColor Yellow
if ([KRB.Web]::Clave -eq "") {
  Write-Host "  Clave: NO configurada (cualquiera en el WiFi puede usarlo)." -ForegroundColor DarkYellow
} elseif ([KRB.Web]::PedirEnWifiLocal) {
  Write-Host "  Clave: se pide siempre." -ForegroundColor Green
} else {
  Write-Host "  Clave: se pide solo fuera del WiFi." -ForegroundColor Green
}

Write-Host ""
Write-Host "  Para apagar el servidor, cerrar esta ventana." -ForegroundColor DarkGray
Write-Host ""

# sin actualizacion automatica, sin subir registros, sin tunel. Solo queda encendido.
# Abre el panel en este computador (si se puede).
if ($env:KRB_EVENTOS_NAVEGADOR -ne "no") { try { Start-Process ("http://localhost:" + $puertoWeb) } catch {} }
while ($true) { Start-Sleep -Seconds 5 }
