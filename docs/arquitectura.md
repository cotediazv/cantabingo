# Cómo está armado

> Detalle movido desde `CLAUDE.md` el 14 dic, al ordenar el CLAUDE.md. El texto es el mismo de antes; arriba va lo vigente y, si hay, lo reemplazado va en «Historia» al final.

## Base

- Node.js + Express. Datos en un JSON (`DATA_FILE`, en Render `/var/data/data.json`). Estado en vivo por SSE.
- Interfaz en JavaScript simple, una sola página con rutas por `#` (`views[...]` en `public/app.js`).
- `public/styles.css`: los cambios se agregan al final, sin reescribir lo anterior.
- **Sala principal** (bingo y juegos): una sola abierta a la vez, en `db.sessions`; su escenario (`db.stage`) puede ser `bingo`, `rueda`, `sorteo`, `qr`, `karaoke`, `show`, `voto`, `insta`, `juego` (sorteo de juegos), `desafio` (¿Quién quiere ser ganador?), `votojuego` (votación del juego), `none`.
- **Salas light** (karaoke, show, cartelera y redes): una por local, **siempre activas** (no se crean ni se cierran; QR fijo), al mismo tiempo que la principal y sin tocarla, en `db.lights[<local>]`; su GC puede mostrar `karaoke`, `show`, `cartelera`, `qr`, `none`.
- Muchas partes usan «la primera sala abierta» (`Object.values(db.sessions)[0]`) como la sala del día: por eso las salas light van aparte.

## Rutas y enlaces

- Pantallas: `#/jugar` (celular del público), `#/tablero` (pantalla del local), `#/tablero-v` (pantalla de pie girada, Kennedy), `#/escena` (OBS), `#/control` (Centro de control).
- Sala light: `#/light` (salas light, enlaces y clave del equipo), `#/karaokectl/<local>` (panel: GC + lista del karaoke), `#/light-gc/<local>` (OBS), `#/l/<sala>` (celular), `#/equipo/<local>` (ingreso del equipo con la clave de su local).
  - Consola general: `#/consola`. KRB Kids: `#/kids` (enlace directo, sin iniciar sesión).
  - Pantallas de los locales: `#/verticalctl/<pantalla>` (panel), `#/vertical/<pantalla>` (decodificador de una pantalla vertical, girada: `kennedy`, `frida`, `tobalaba-v`), `#/vertical-in/<pantalla>` (sin girar), `#/pantalla/<pantalla>` (pantallas horizontales: `kennedy-h`, `frida-h`, `tobalaba`; siguen el mismo horario que la vertical de su local).
  - Enlaces cortos (`SHORT_LINKS` en `server.js`): `/vk` (vertical de Kennedy: desde el 23 dic abre la versión liviana `pv.html?p=kennedy&girar=1`, con el video ya girado; también `#/vk`; mantiene lo que va después de «?», ej. `/vk?diag=1`) y `/cc` (Centro de control liviano para el iPad viejo de Cote, iOS 9.3.5: `public/cc.html`, escrito en JavaScript antiguo ES5 con XMLHttpRequest y CSS sin grid; con los mismos pasos, botones y textos que la plataforma completa (pedido de Cote, 21 nov): inicio (Crear sala / Continuar) → nuevo proyecto (local y cartones) → lobby con los 3 botones (Manual, Por sorteo, Por votación) → bingo con figura al empezar (instrucciones, bolitas con letra, QR grande, generar, selección manual, ganador, orden de salida) → menú de juegos abajo (cuántos juegos, sorteo en dos pasos, elegir directo, deshacer, plegado durante el juego) → sorteo de concursantes → El Rosko → Festival/Objeto paso a paso → karaoke → Centro de control; rutas #/ propias dentro de cc.html; no usar el nombre `top` para funciones globales (choca con window.top); las figuras del bingo se eligen dibujadas, como en la plataforma (pedido de Cote, 21 nov: `figPicker()` con `FIGMASK`, sacado de `patterns.js`; si se agrega una figura, sumarla también ahí); lee cada 3 s sin conexiones en vivo, con `GET /api/sessions/:sid/host/state`; no usar ahí nada moderno: al agregar una función a los paneles, sumarla también aquí).
  - `/gps` (22 dic): el Grand Prix nuevo de prueba desde el celular, con la clave del moderador; instancia aparte en `gp-prueba.js` (ver `docs/gran-premio.md`, «/gps»). Tablero y GC de esa carrera: `/gps#/gps-tablero` y `/gps#/gps-gc`.
  - Los demás enlaces no se cambian: los OBS ya están configurados con ellos.
