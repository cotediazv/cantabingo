# Respaldo diario y aviso de datos personales

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Reglas

- **Informe para la contadora** (Cote por Duet, 17 dic: «súbelo… ¿Y cómo lo hago para meterle la contraseña?»): `/contadora` muestra una sola página HTML con el informe del año (`contadora.js`). Trae RUT y montos, por eso el archivo **nunca va en el repositorio**: se sube desde `/contadora/subir` y queda en `<carpeta de los datos>/contadora/informe.html` (el disco de Render). Todo pide la clave `CONTADORA_CLAVE`, que Cote pone en Render (el navegador la pide al abrir; el nombre de usuario puede ser cualquiera); sin esa variable la ruta no abre. No se indexa (`noindex`) ni se guarda en caché; tras 5 claves malas, 1 minuto de espera. Prueba en `test/api/contadora.test.js`.
- **Respaldo diario de los datos** (propuesta de Code 1 aprobada por Code 0, 28 nov; capas A y C activas, B lista pero apagada): todos los días a las 05:00 (hora de Chile; si el servicio estaba reiniciándose, apenas vuelve, hasta las 11:00) `respaldo.js` guarda en `<carpeta de los datos>/respaldos/respaldo-AAAA-MM-DD.json.gz` un JSON comprimido con `data.json` (lo de la memoria, sin la sesión de las luces `lucesTk`), `clientes.json` y `programacion.json` (de Code 3, solo se lee; trae la clave del script de la GLOSA: no va a Drive); quedan los últimos 14 días.
  - Si el disco queda con menos de 150 MB libres, no respalda y avisa.
  - Centro de control → «Respaldo de los datos» (`#resp-box` en `tema.js`): último respaldo, copias, espacio libre, «💾 Respaldar ahora» y «⬇ Bajar respaldo ahora» (`/api/respaldo`, `/ahora`, `/bajar`; solo moderador).
  - Sin botón de restaurar (a propósito): se recupera a mano. **Drive (capa B)**: con `RESPALDO_URL` y `RESPALDO_CLAVE` en Render, la misma copia va al Apps Script de Cote (`apps-script/Respaldo.gs`, con el paso a paso dentro), que la guarda en la carpeta privada «Respaldos Sala» por 60 días; sin esas variables no se manda nada.
  - Los videos no van. Prueba en `test/api/respaldo.test.js`.
- **Aviso de datos personales en la entrada** (decisión de Cote, pregunta 9.2: desde diciembre, Ley 21.719; preparado por orden de Code 0, 28 nov; **publicado el 28 nov y APAGADO**: se enciende cuando Cote confirme el texto y la fecha): bajo el botón de entrada de `#/jugar` y de la sala light `#/l/…`, la línea «Al participar aceptas que KRB Stage guarde tu nombre y tu participación» con enlace a la Política de privacidad de krbstage.cl (`window.privLine()` en `app.js`, `.priv-line`).
  - Se enciende o apaga en Centro de control → «Aviso de datos personales» (`#priv-box` en `tema.js`; `/api/privacidad`, `db.privacidad`, `priv` en `/api/tema`).
  - Quien ya entró antes no vuelve a ver el formulario. Prueba en `test/api/privacidad.test.js`.
