# Video semilla de la pantalla vertical de Mercado Kennedy: cartelera de diciembre

Orden de Cote por Code 0 (1 dic): «Una vez aprobados empezar a pasar la cartelera vertical por las pantallas de kennedy». **No publicar** hasta que Code 0 avise que Cote aprobó todo (regla «Mientras no este todo aprobado no se sube nada»).

- `semillas/vertical-kennedy-c20261201.mp4`: la historia 1080×1920 de la cartelera mosaico de Kennedy de Code 2 (rama claude/gallant-hopper-3bnslm, 69bf8d3, `public/flyers/2026-12/2026-12_mercado-kennedy_cartelera_historia.jpg`), con un zoom muy lento (hasta 4 % y de vuelta, con curva suave) para que el bucle no tenga salto.
- Regla de videos de Cote: 720×1280, 30 cps, sin audio, H.264 Main 3.1, CRF 27, tope 0,9 Mbps. Son 24 s, ~0,5 Mbps y 1,5 MB.
- Se borró la semilla anterior (`vertical-kennedy-c20261129.mp4`): una sola semilla por pantalla.
- `captura-inicio-y-zoom.jpg`: el primer cuadro y el del segundo 12 (zoom máximo).
- Para rehacerlo con el JPG final: `ffmpeg -loop 1 -framerate 30 -i cart.jpg -vf "scale=2160:3840:flags=lanczos,zoompan=z='1+0.04*(1-cos(2*PI*on/720))/2':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=720x1280:fps=30,format=yuv420p" -frames:v 720 -an -c:v libx264 -profile:v main -level 3.1 -preset slow -crf 27 -maxrate 900k -bufsize 1800k -movflags +faststart vertical-kennedy-c<fecha>.mp4`
