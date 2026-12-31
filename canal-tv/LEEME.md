# Canal KRB TV: Worker de Cloudflare con el espacio R2 «krb-tv»

- Pedido: Cote por Duet, 30 dic. El canal de Kennedy pasa los videos de la carpeta de Drive «KRB TV RADIO ONLINE» por streaming; Cote aprobó R2 («Dale», gratis hasta 10 GB) y lo activó él.
- `worker.js` está instalado como Worker `krb-tv` en la cuenta de Cloudflare de KRB (https://krb-tv.krbstage.workers.dev), con el espacio R2 `krb-tv` (binding `BUCKET`) y la clave de subida como secreto `CLAVE` (no está en el repositorio).
- `GET /lista` → lista para el canal (`canal.js` la lee por defecto). `GET /<archivo>` → el video por partes («Range»), sin cobro de salida.
- Subida por partes (archivos grandes): `POST /subir/iniciar?k=<nombre>`, `PUT /subir/parte?k&id&n` (partes iguales de 95 MB; el plan gratis acepta hasta 100 MB por pedido), `POST /subir/fin?k&id` con la lista de partes; todas con `x-clave`.
- El mix de Cote se subió preparado para streaming (`ffmpeg -c copy -movflags +faststart`: misma calidad, el índice al principio) como «01 Mix KRB TV.mp4». El original en Drive no se tocó.
