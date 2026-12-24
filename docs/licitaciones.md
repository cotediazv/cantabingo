# Licitaciones y Compra Ágil de Mercado Público

Pedido de Cote por Code 0 (24 dic): «Sí, encárgalo y conecta la clave». Lo hace Code 3. Código: `licitaciones.js`; prueba: `test/api/licitaciones.test.js`.

## Lo vigente

- **Página**: `/licitaciones`, con la misma clave de Programación (`PROG_USER`/`PROG_PASS`; si no hay, la del moderador). No se indexa ni se guarda en caché. Los botones solo valen desde la misma página (se revisa el `Origin`).
- **Qué busca**: licitaciones activas (API v1, `api.mercadopublico.cl`) y Compra Ágil publicadas (API v2, `api2.mercadopublico.cl`) del rubro: evento, show, espectáculo, artista, artístico/a, doble, tributo, banda, orquesta, musical, concierto, karaoke, bingo, juego, entretención, animación, animador, sonido, amplificación, iluminación, luces, escenario, streaming, transmisión, en vivo, fiesta, festival, carnaval, aniversario, DJ. Se compara sin tildes y vale también el plural.
  - Las frases que no son del rubro se quitan antes de comparar: «doble cabina», «banda ancha», «iluminación pública», «alumbrado», «luminaria», «juegos infantiles», «juegos modulares», «semáforo», etc. Las palabras y las frases se cambian en la misma página.
  - Licitaciones: la palabra tiene que estar en el nombre (el listado no trae más). Compra Ágil: si la API la encontró solo por la descripción, se pide el detalle para confirmarlo, y queda marcada «Calza por la descripción»; las que no calzan no se vuelven a pedir en 30 días.
- **Cuándo**: una vez al día, desde las 6:00 de Chile (ChileCompra pide las descargas grandes entre 22:00 y 7:00), y con el botón «Buscar ahora», que busca en segundo plano y muestra «Buscando…». Si la búsqueda falla entera, se reintenta en la próxima revisión (cada 15 min, hasta 3 veces al día).
- **Lo nuevo**: va arriba, en verde, con «Nueva», hasta 12 horas después de que Cote la ve por primera vez en la página. «No me sirve» la pasa a «Ocultas», desde donde se puede volver a mostrar. Lo cerrado no se muestra. Las 9 que ya revisó Duet el 24 dic (documento «Licitaciones de Mercado Público para KRB») no se repiten: quedan en «Ocultas».
- **Fechas**: la v1 entrega las horas sin zona; son hora de Chile (no la del servidor, que en Render está en UTC). Se muestra cuánto queda («cierra mañana», en rojo si faltan menos de 48 horas).
- **Montos**: el de la ficha, con su nombre y su moneda: «Presupuesto disponible» o «Precio referencial» (campo `Estimacion`), en $, UF, UTM o US$ (campo `Moneda`); «Monto no publicado» si el organismo lo oculta (`VisibilidadMonto`). Siempre «IVA: ver bases»: la API no dice si es neto o bruto; el IVA y las garantías se confirman en las bases. También se muestra el tipo y tramo por la letra del código (L1 menor a 100 UTM, LE de 100 a 1.000, LP de 1.000 a 2.000, LQ de 2.000 a 5.000, LR mayor a 5.000; Compra Ágil hasta 100 UTM).
- **Límite**: la API da 10.000 consultas al día por ticket; aquí se cortan a las 600, van de a una (la v1 rechaza consultas simultáneas), con pausa y tiempo límite de 20 s cada una. Una búsqueda usa unas 40 a 110. Si Compra Ágil responde 429, o la clave es rechazada (v1 `Codigo` 203, v2 401/403), se deja de consultar.
- **La clave**: `MERCADOPUBLICO_TICKET`. Si no está en las variables del servicio, se lee al buscar desde el Environment Group «licitaciones» de Render con `RENDER_API_KEY` y queda solo en memoria; si Mercado Público la rechaza, se olvida y se vuelve a leer en la búsqueda siguiente. **Nunca** se muestra, se registra ni va al repositorio (que es público); los mensajes de error la tapan. La `RENDER_API_KEY` solo ve los grupos de su propia cuenta de Render: el grupo tiene que estar en la cuenta del servicio cantabingo («Cote Díaz»), o vincularlo al servicio.
- **Datos**: `licitaciones.json` junto a `DATA_FILE` (en Render, `/var/data/`), o `LICIT_FILE`. No va en el respaldo. Se olvidan las cerradas hace más de 30 días.
- **Pruebas**: con las API simuladas (`MP_URL`, `MP2_URL`, `RENDER_API_URL`, `LICIT_PAUSA_MS=0`, `TZ=UTC`). La búsqueda automática no corre en las pruebas (`KRB_FECHA`), salvo con `LICIT_AUTO=1`.
- Enlace de la ficha: licitación `…/DetailsAcquisition.aspx?idlicitacion=<código>`; Compra Ágil `buscador.mercadopublico.cl/ficha?code=<código>` (falta confirmarlo con un código real en el sitio).

## Historia

- 24 dic: primera versión (Code 3); en la misma jornada, correcciones del consejo (hora de Chile, moneda y nombre del monto, IVA, tramo, frases excluidas, Duet en «Ocultas», «Nueva» por lo que Cote no ha visto, búsqueda en segundo plano, reintento, tiempo límite, clave rechazada).
