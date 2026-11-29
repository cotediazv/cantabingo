// ============================================================================================================
// Sala.gs · VERSIÓN 2 (28 nov, orden de Cote por Code 0) — PREPARADA, TODAVÍA NO SE PEGA: lo decide Cote.
// Por qué: cada lectura de «Ya cantaron» y cada «Ya cantó» tomaban el bloqueo de la planilla hasta 10 s, y el
// código que pasa los pedidos del formulario a la lista (alResponderFormulario) se rendía con «Lock timeout».
// Cambios: (1) «Ya cantaron» (solo lee) ya no toma el bloqueo; (2) en «Ya cantó», Subir y Bajar, la lista y la hora
// del pedido se buscan ANTES del bloqueo, y el bloqueo es solo para escribir la fila; (3) espera máxima 5 s
// (tryLock): si la planilla está ocupada, responde «La planilla está ocupada» y la Sala avisa «Vuelve a apretarlo».
// «Volver» (borra una fila) sigue con el bloqueo. No cambia ninguna hoja, columna ni fórmula.
//
// PASO A PASO para pegarlo (en cada planilla de karaoke: Kennedy, Frida y Tobalaba; fuera del horario de karaoke):
//  1) Abrir la planilla → Extensiones → Apps Script.
//  2) A la izquierda, abrir el archivo «Sala». Seleccionar todo (Ctrl+A o Cmd+A) y borrarlo.
//  3) Pegar TODO este archivo (desde esta línea hasta el final) y guardar (ícono del disquete).
//  4) Implementar → Gestionar implementaciones → lápiz de la implementación que ya existe → Versión: «Nueva versión»
//     → Implementar. (NO «Nueva implementación»: la dirección tiene que seguir siendo la misma.)
//  5) Probar desde el panel del karaoke del local: abrir «Ya cantaron», marcar «Ya cantó» a una prueba y «Volver».
// La propiedad SALA_CLAVE no cambia. Si algo falla, volver a la versión anterior en Gestionar implementaciones.
// ============================================================================================================
// Sala de juegos (cantabingo.onrender.com): «Ya cantó», Subir y Bajar desde el panel del animador.
// Hace lo mismo que los botones de AppSheet y nada más:
//   «Ya cantó» → agrega una fila en «Cantados»: Clave = Hora Participante Canción / Artista, Fecha = ahora
//   Subir      → agrega una fila en «Orden»: ID del pedido y -1
//   Bajar      → agrega una fila en «Orden»: ID del pedido y +1
//   Ya cantaron → muestra las marcas de «Cantados» de esta noche (solo lee)
//   Volver     → borra UNA fila de «Cantados», igual que el botón «Volver» de AppSheet (el pedido vuelve a la lista)
// No cambia ni borra ninguna otra hoja, columna ni fórmula.
// Pide una clave guardada en Configuración del proyecto → Propiedades del script → SALA_CLAVE.
// La clave nunca se escribe en este código ni en documentos compartidos.
// Va en un archivo nuevo llamado Sala. Usa getPedidos() del archivo Código.gs, que debe entregar el id.

function doPost(e) {
  let salida;
  const lock = LockService.getScriptLock();
  let conLock = false;
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const clave = PropertiesService.getScriptProperties().getProperty('SALA_CLAVE');
    if (!clave || String(b.clave || '') !== clave) throw new Error('Clave incorrecta');
    const ss = SpreadsheetApp.getActive();
    // «Ya cantaron»: solo lee, sin bloqueo (versión 2)
    if (b.accion === 'cantados') {
      salida = { ok: true, lista: cantadosDeHoy_(ss) };
      return ContentService.createTextOutput(JSON.stringify(salida)).setMimeType(ContentService.MimeType.JSON);
    }
    // «Volver» borra una fila: sigue con el bloqueo, con espera corta
    if (b.accion === 'volver') {
      if (!lock.tryLock(5000)) throw new Error('La planilla está ocupada; vuelve a intentarlo en unos segundos');
      conLock = true;
      salida = volver_(ss, b);
      SpreadsheetApp.flush();
      return ContentService.createTextOutput(JSON.stringify(salida)).setMimeType(ContentService.MimeType.JSON);
    }
    if (['cantado', 'subir', 'bajar'].indexOf(b.accion) < 0) throw new Error('Acción desconocida');
    // Todo lo que solo lee va ANTES del bloqueo (versión 2): la lista de este momento y la hora del pedido
    const p = getPedidos().find(x => String(x.id || '') !== '' && String(x.id) === String(b.id || ''));
    if (!p) throw new Error('Ese pedido ya no está en la lista');
    let fila;
    if (b.accion === 'cantado') {
      if (String(p.nombre) !== String(b.nombre) || String(p.cancion) !== String(b.cancion)) throw new Error('La lista cambió; vuelve a intentarlo');
      const hojaC = ss.getSheetByName('Cantados');
      fila = { hoja: hojaC, valores: [horaDelPedido_(ss, p.id, formatoClave_(hojaC)) + ' ' + p.nombre + ' ' + p.cancion, new Date()] };
    } else {
      fila = { hoja: ss.getSheetByName('Orden'), valores: [p.id, b.accion === 'subir' ? -1 : 1] };
    }
    // El bloqueo, solo para escribir la fila (espera máxima 5 s)
    if (!lock.tryLock(5000)) throw new Error('La planilla está ocupada; vuelve a intentarlo en unos segundos');
    conLock = true;
    fila.hoja.appendRow(fila.valores);
    SpreadsheetApp.flush();
    salida = { ok: true };
  } catch (err) {
    salida = { error: String(err && err.message || err) };
  } finally {
    if (conLock) lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify(salida))
    .setMimeType(ContentService.MimeType.JSON);
}

// Hora del pedido igual que AppSheet: la «Marca temporal» del formulario, con los segundos cortados
// (no redondeados). El ID es «P» + la marca temporal en segundos REDONDEADA, así que se usa para
// encontrar la respuesta: se busca, en las hojas cuyo título de A1 es «Marca temporal» (o Timestamp),
// la fila cuya marca redondeada da ese mismo ID. Si no aparece, se usa la hora que sale del ID.
function horaDelPedido_(ss, id, formato) {
  const buscado = Number(String(id).replace(/^P/, ''));
  const zona = ss.getSpreadsheetTimeZone();
  for (const h of ss.getSheets()) {
    const titulo = String(h.getRange(1, 1).getDisplayValue()).toLowerCase();
    if (!titulo.includes('marca temporal') && !titulo.includes('timestamp')) continue;
    const n = h.getLastRow() - 1;
    if (n < 1) continue;
    const col = h.getRange(2, 1, n, 1).getValues();
    for (let i = col.length - 1; i >= 0; i--) {
      const d = col[i][0];
      if (!(d instanceof Date)) continue;
      // Fecha y hora de la planilla (su zona horaria) → número de serie → segundos, igual que la fórmula del ID
      const local = Utilities.formatDate(d, zona, 'yyyy-MM-dd HH:mm:ss.SSS');
      const ms = Date.parse(local.replace(' ', 'T') + 'Z');
      if (Math.round((ms / 86400000 + 25569) * 86400) === buscado) return Utilities.formatDate(d, zona, formato || 'HH:mm:ss');
    }
  }
  return fechaHoraDeId_(id, formato);
}

// El ID es «P» + la marca temporal en segundos (número de serie de la planilla × 86400),
// así que de ahí sale la fecha y hora del pedido (puede quedar un segundo arriba por el redondeo).
function fechaHoraDeId_(id, formato) {
  const segundos = Number(String(id).replace(/^P/, ''));
  const ms = Math.round((segundos / 86400 - 25569) * 86400000); // 25569 = días entre 30/12/1899 y 1/1/1970
  return Utilities.formatDate(new Date(ms), 'UTC', formato || 'HH:mm:ss');
}

// Marcas de «Cantados» desde el inicio del día de karaoke (corte a las 6 AM), la más reciente primero.
// Cada una lleva su número de fila y su clave tal cual, para poder borrar exactamente esa.
function cantadosDeHoy_(ss) {
  const hoja = ss.getSheetByName('Cantados');
  const filas = hoja.getDataRange().getValues();
  const ahora = new Date();
  const inicio = new Date(ahora);
  inicio.setHours(6, 0, 0, 0);
  if (ahora < inicio) inicio.setDate(inicio.getDate() - 1);
  const out = [];
  for (let i = filas.length - 1; i >= 1 && out.length < 60; i--) {
    const clave = String(filas[i][0] || '').trim();
    if (!clave) continue;
    const f = filas[i][1] instanceof Date ? filas[i][1] : new Date(String(filas[i][1] || ''));
    if (isNaN(f.getTime())) continue;
    if (f < inicio) break; // las filas van en orden: lo que sigue hacia arriba es de días anteriores
    out.push({ fila: i + 1, clave: clave, at: f.getTime() });
  }
  return out;
}

// Borra la fila indicada de «Cantados», solo si todavía tiene exactamente esa clave
function volver_(ss, b) {
  const hoja = ss.getSheetByName('Cantados');
  const fila = Number(b.fila);
  if (!(fila >= 2) || fila > hoja.getLastRow()) throw new Error('Esa marca ya no está');
  if (String(hoja.getRange(fila, 1).getValue()).trim() !== String(b.claveFila || '').trim()) throw new Error('La lista de cantados cambió; vuelve a abrirla');
  hoja.deleteRow(fila);
  return { ok: true };
}
