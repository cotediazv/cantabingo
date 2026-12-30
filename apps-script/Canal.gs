/**
 * Canal KRB 24/7: lista los videos de la carpeta «Canal KRB» del Drive (Cote por Duet, 30 dic: «tener un reproductor en el
 * cual yo pueda dejar videos puestos en una carpeta de Drive y que los vaya reproduciendo»).
 *
 * Carpetas (las crea el paso 4): «Canal KRB» y, dentro, «General» (lo que ven todos los locales) y una por local:
 * «Kennedy», «Frida» y «Tobalaba» (lo que se pone solo en ese local). Se reproducen en orden alfabético: para elegir el
 * orden, empezar el nombre con un número (01 ..., 02 ...). Quedan con enlace abierto, solo ver.
 * Videos livianos (regla de Cote, 20 nov): 1280x720, sin audio si no hace falta, H.264; si llevan música, que sea en el video.
 *
 * No lleva clave: solo entrega los nombres de los videos de esa carpeta, que igual son de enlace abierto.
 *
 * PASO A PASO (unos 5 minutos, una sola vez):
 *  1. Entrar a script.google.com con la cuenta de Google de KRB y tocar «Nuevo proyecto».
 *  2. Ponerle de nombre «Canal KRB». Borrar lo que trae, pegar todo este archivo y guardar.
 *  3. Elegir la función «preparar» y tocar «Ejecutar»; aceptar los permisos de Drive.
 *  4. Aparece en el Drive la carpeta «Canal KRB» con «General», «Kennedy», «Frida» y «Tobalaba».
 *  5. «Implementar» → «Nueva implementación» → «Aplicación web»: Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario.
 *     Copiar la URL que termina en /exec y pegarla en la página del canal: cantabingo.onrender.com/canal?panel=1
 *     → «Carpeta de Drive» (entrando como moderador).
 *  6. Dejar videos en las carpetas. El canal los toma solo en unos minutos.
 */
var RAIZ = 'Canal KRB';
var RAMAS = ['General', 'Kennedy', 'Frida', 'Tobalaba'];

function carpeta_(nombre, dentro) {
  var it = dentro ? dentro.getFoldersByName(nombre) : DriveApp.getFoldersByName(nombre);
  var f = it.hasNext() ? it.next() : (dentro ? dentro.createFolder(nombre) : DriveApp.createFolder(nombre));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return f;
}

function preparar() {
  var raiz = carpeta_(RAIZ);
  RAMAS.forEach(function (r) { carpeta_(r, raiz); });
  Logger.log('Listo: ' + raiz.getUrl());
}

function doGet() {
  var raiz = carpeta_(RAIZ);
  var out = { ok: true, carpetas: {} };
  RAMAS.forEach(function (r) {
    var lista = [];
    var it = carpeta_(r, raiz).getFiles();
    while (it.hasNext()) {
      var f = it.next();
      if (!/^video\//.test(f.getMimeType())) continue;
      if (f.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      lista.push({ id: f.getId(), nombre: f.getName(), bytes: f.getSize(), cambio: f.getLastUpdated().getTime() });
    }
    lista.sort(function (a, b) { return a.nombre < b.nombre ? -1 : a.nombre > b.nombre ? 1 : 0; });
    out.carpetas[r.toLowerCase()] = lista;
  });
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
