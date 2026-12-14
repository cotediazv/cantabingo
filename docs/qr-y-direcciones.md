# Dirección de los QR

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Direcciones

- **Dirección de los QR: `juegos.krbstage.cl`** (idea de Cote, 22 nov: llevar el flujo de los juegos a krbstage.cl; eligió la opción A, una dirección propia para la sala).
  - Es **la misma sala**: Cote creó el registro `juegos` en Cloudflare (CNAME a `cantabingo.onrender.com`, nube gris) y agregó el dominio en Render (cantabingo → Settings → Custom Domains).
  - Las direcciones de siempre (`cantabingo.onrender.com/...`) siguen funcionando: OBS, pantallas, decodificadores, «Sala KRB» y la web no se tocan.
  - Lo único que cambia es **a dónde apuntan los QR que ve el público**, y se elige en el Centro de control → «Dirección de los QR» (`db.pubUrl`, `/api/pub`; viaja en `/api/tema` como `pub`; `window.pubBase()` en `index.html`, `setPub` en `tema.js`, `PUB` en `pv.html`).
  - **Quien abre `juegos.krbstage.cl` a secas llega a KRB Kids, sin registro** (pedido de Cote, 22 nov; comienzo de `index.html`); los QR siguen llevando a la sala (`#/jugar`) y el moderador entra por `cantabingo.onrender.com`.
  - Antes de aceptar la dirección nueva el servidor comprueba que responde (si falta el certificado, avisa y los QR quedan como estaban); las pantallas abiertas con QR se recargan solas una vez.
  - Un celular que ya había entrado por la dirección anterior tiene que poner su nombre de nuevo en la nueva (son memorias distintas del navegador): **cambiarla antes de un evento, no durante**.
  - Desde este entorno no se puede abrir `juegos.krbstage.cl` (la red lo bloquea): lo comprueba Cote.
  - Google: entrar por el QR no sube el sitio por sí solo; lo que se gana es marca y poder medir.
  - Google Search Console ya está puesto para krbstage.cl (lo hizo Claude 2 el 18 nov); Google Analytics no.
- **`saladejuegos.krbstage.cl`** (Cote, 23 nov: «es la dirección que quiero que lleve el QR y aloje a los participantes»): es la opción del recuadro «Dirección de los QR» (`PUB_URLS` en `server.js`, `PUBS` en `tema.js`). Para que funcione, Cote tiene que crearla igual que `juegos`: CNAME `saladejuegos` → `cantabingo.onrender.com` en Cloudflare (nube gris) y agregarla en Render (cantabingo → Settings → Custom Domains). `juegos.krbstage.cl` queda solo como entrada a KRB Kids.
