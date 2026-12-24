# Licitaciones y Compra Ágil de Mercado Público

Pedido de Cote por Code 0 (24 dic): «Sí, encárgalo y conecta la clave». Lo hace Code 3. Código: `licitaciones.js`; prueba: `test/api/licitaciones.test.js`.

## Lo vigente

- **Página**: `/licitaciones`, con la misma clave de Programación (`PROG_USER`/`PROG_PASS`; si no hay, la del moderador). No se indexa ni se guarda en caché.
- **Qué busca**: licitaciones activas (API v1, `api.mercadopublico.cl`) y Compra Ágil publicadas (API v2, `api2.mercadopublico.cl`) cuyo **nombre** tenga alguna palabra del rubro: eventos, shows, espectáculos, artistas, dobles, tributos, bandas, karaoke, bingo, juegos, animación, sonido, iluminación, luces, escenario, streaming, fiesta, festival, carnaval, aniversario, DJ. Las palabras se cambian en la misma página («Palabras que se buscan»).
- **Cuándo**: una vez al día, después de las 8:00 de Chile, y con el botón «Buscar ahora».
- **Lo nuevo**: lo que apareció en la última búsqueda va arriba, en verde, con «Nueva». «No me sirve» lo saca de la lista. Lo cerrado no se muestra. Las que ya revisó Duet el 24 dic (documento «Licitaciones de Mercado Público para KRB») salen sin la marca de nueva.
- **Límite**: la API da 10.000 consultas al día por ticket; aquí se cortan a las 600, van de a una (la v1 rechaza consultas simultáneas) y con pausa. Una búsqueda usa unas 40 a 80. Si Compra Ágil responde 429, se deja de consultar ese día.
- **La clave**: `MERCADOPUBLICO_TICKET`. Si no está en las variables del servicio, se lee al buscar desde el Environment Group «licitaciones» de Render con `RENDER_API_KEY` y queda solo en memoria. **Nunca** se muestra, se registra ni va al repositorio (que es público); los mensajes de error la tapan.
- **Datos**: `licitaciones.json` junto a `DATA_FILE` (en Render, `/var/data/`), o `LICIT_FILE`. Se olvidan las cerradas hace más de 30 días.
- **Pruebas**: con las API simuladas (`MP_URL`, `MP2_URL`, `RENDER_API_URL`, `LICIT_PAUSA_MS=0`). La búsqueda automática no corre en las pruebas (`KRB_FECHA`), salvo con `LICIT_AUTO=1`.
- Enlace de la ficha: licitación `…/DetailsAcquisition.aspx?idlicitacion=<código>`; Compra Ágil `buscador.mercadopublico.cl/ficha?code=<código>` (confirmar en el sitio).

## Historia

- 24 dic: primera versión (Code 3).
